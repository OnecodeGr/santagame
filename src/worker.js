// Santa Claws: Night Shift — Cloudflare Worker
// Serves the static game (./public) and a small leaderboard API backed by D1.
//
//   POST /api/run          -> { runId, ts, sig }   signed token issued when a run starts
//   POST /api/score        -> { rank, best }       submit a finished run
//   GET  /api/leaderboard  -> { rows: [...] }      ?season=xmas-2026&scope=all|today|bots&pid=<player id>
//   GET  /api/legend       -> { legend }           ?pid=<player id>
//   POST /api/legend       -> { legend }           claim legend status after finishing levels 1–18
//
// Seasons: xmas-YYYY, ny-YYYY (levels 1–18) and night-YYYY (Endless Night, legends only,
// where "level" is the wave reached).
//
// Automated runs are kept off the normal boards and shown on their own one (scope=bots):
//   - every run of a player listed in the `bots` table. To move a player there:
//       INSERT INTO bots (player_id, created_at, note) VALUES ('<player id>', <ms>, '<why>');
//   - single runs the game flagged itself (scores.flag: scripted input, slow motion,
//     pause-and-think). To move one run by hand: UPDATE scores SET flag = 'manual' WHERE id = <id>;

const SEASON_RE = /^(xmas|ny|night)-20\d\d$/;
const STORY_RE = /^(xmas|ny)-20\d\d$/;
const MAX_WAVE = 999;
const LEGEND_MIN_SECONDS = 300; // nobody clears 18 levels faster than this
const PID_RE = /^[A-Za-z0-9-]{8,64}$/;
const MAX_LEVEL = 18;
const DAY = 86_400_000;
const FLAGS = new Set(['input', 'slow', 'pauses']);
// True for a row that belongs on the bots board.
const BOT_ROW = `(flag IS NOT NULL OR player_id IN (SELECT player_id FROM bots))`;
const ATHENS_OFFSET = 2 * 3_600_000; // EET (winter) — the season is Dec/Jan

const BAD_WORDS = [
  'fuck', 'shit', 'cunt', 'nigg', 'fagg', 'whore', 'bitch', 'dick', 'pussy',
  'μαλακ', 'πουτ', 'γαμ', 'αρχιδ', 'καριολ', 'πουστ', 'σκατ', 'μουν', 'πουτσ', 'κωλ',
];

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      try {
        return await handleApi(request, env, url);
      } catch (err) {
        console.error('api error', err);
        return json({ error: 'server' }, 500);
      }
    }
    if (url.pathname.startsWith('/audio/')) return serveRanged(request, env);
    return env.ASSETS.fetch(request);
  },
};

// Static assets don't answer Range requests, but Safari needs them to play media at all
// and other browsers need them to seek/loop. Serve the soundtrack with byte ranges.
async function serveRanged(request, env) {
  const range = request.headers.get('range');
  const res = await env.ASSETS.fetch(new Request(request.url, { method: request.method === 'HEAD' ? 'HEAD' : 'GET' }));
  const headers = new Headers(res.headers);
  headers.set('accept-ranges', 'bytes');
  if (!range || res.status !== 200 || request.method === 'HEAD') {
    return new Response(res.body, { status: res.status, headers });
  }
  const buf = await res.arrayBuffer();
  const size = buf.byteLength;
  const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
  let start;
  let end;
  if (m && m[1] === '' && m[2] !== '') {
    start = Math.max(0, size - Number(m[2]));
    end = size - 1;
  } else if (m && m[1] !== '') {
    start = Number(m[1]);
    end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1);
  }
  if (start === undefined || start > end || start >= size) {
    headers.set('content-range', `bytes */${size}`);
    headers.delete('content-length');
    return new Response(null, { status: 416, headers });
  }
  headers.set('content-range', `bytes ${start}-${end}/${size}`);
  headers.set('content-length', String(end - start + 1));
  return new Response(buf.slice(start, end + 1), { status: 206, headers });
}

async function handleApi(request, env, url) {
  const path = url.pathname;
  const secret = env.SCORE_SECRET || 'dev-secret-change-me';

  if (path === '/api/run' && request.method === 'POST') {
    const body = await readJson(request);
    const season = String(body.season || '');
    if (!SEASON_RE.test(season)) return json({ error: 'season' }, 400);
    const runId = crypto.randomUUID();
    const ts = Date.now();
    const sig = await hmac(secret, `${runId}.${ts}.${season}`);
    return json({ runId, ts, sig });
  }

  if (path === '/api/score' && request.method === 'POST') {
    if (!env.DB) return json({ error: 'nodb' }, 503);
    const b = await readJson(request);
    const season = String(b.season || '');
    const runId = String(b.runId || '');
    const ts = Number(b.ts);
    const sig = String(b.sig || '');
    const playerId = String(b.playerId || '');
    const score = Math.floor(Number(b.score));
    const level = Math.floor(Number(b.level));

    if (!SEASON_RE.test(season) || !PID_RE.test(playerId)) return json({ error: 'invalid' }, 400);
    if (!Number.isFinite(score) || score < 0 || score > 5_000_000) return json({ error: 'invalid' }, 400);
    const night = season.startsWith('night-');
    if (!Number.isFinite(level) || level < 1 || level > (night ? MAX_WAVE : MAX_LEVEL)) return json({ error: 'invalid' }, 400);
    if (!(await hmacVerify(secret, `${runId}.${ts}.${season}`, sig))) return json({ error: 'token' }, 403);
    if (night && !(await isLegend(env, playerId))) return json({ error: 'legend' }, 403);

    const now = Date.now();
    const elapsed = (now - ts) / 1000;
    if (elapsed < 3 || elapsed > 4 * 3600) return json({ error: 'token' }, 403);
    // Generous plausibility cap: nobody scores faster than this.
    const cap = 5000 + elapsed * 650 + level * 2000;
    if (score > cap) return json({ error: 'implausible' }, 403);

    const name = cleanName(b.name);
    if (!name) return json({ error: 'name' }, 400);
    const flag = FLAGS.has(b.flag) ? b.flag : null;

    const ip = request.headers.get('cf-connecting-ip') || '0.0.0.0';
    const ipHash = (await sha256(`${ip}.${secret}`)).slice(0, 20);
    const recent = await env.DB
      .prepare('SELECT COUNT(*) AS c FROM scores WHERE ip_hash = ?1 AND created_at > ?2')
      .bind(ipHash, now - 3_600_000)
      .first();
    if (recent && recent.c >= 60) return json({ error: 'rate' }, 429);

    const ins = await env.DB
      .prepare(
        `INSERT OR IGNORE INTO scores (run_id, player_id, name, score, level, season, ip_hash, created_at, flag)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)`
      )
      .bind(runId, playerId, name, score, level, season, ipHash, now, flag)
      .run();
    if (!ins.meta || ins.meta.changes === 0) return json({ error: 'duplicate' }, 409);

    // Keep the player's display name consistent across their entries.
    await env.DB
      .prepare('UPDATE scores SET name = ?1 WHERE season = ?2 AND player_id = ?3')
      .bind(name, season, playerId)
      .run();

    // The run is ranked on the board it lands on: bots among the bots, people among the people.
    const bots = flag !== null || !!(await env.DB.prepare('SELECT 1 AS ok FROM bots WHERE player_id = ?1').bind(playerId).first());
    const board = `${BOT_ROW} = ${bots ? 1 : 0}`;
    const bestRow = await env.DB
      .prepare(`SELECT MAX(score) AS best FROM scores WHERE season = ?1 AND player_id = ?2 AND ${board}`)
      .bind(season, playerId)
      .first();
    const best = bestRow && bestRow.best != null ? bestRow.best : score;
    const above = await env.DB
      .prepare(
        `SELECT COUNT(*) AS c FROM (
           SELECT MAX(score) AS m FROM scores WHERE season = ?1 AND ${board} GROUP BY player_id
         ) WHERE m > ?2`
      )
      .bind(season, best)
      .first();
    return json({ rank: (above ? above.c : 0) + 1, best, name, bots });
  }

  if (path === '/api/leaderboard' && request.method === 'GET') {
    if (!env.DB) return json({ error: 'nodb' }, 503);
    const season = url.searchParams.get('season') || '';
    if (!SEASON_RE.test(season)) return json({ error: 'season' }, 400);
    const want = url.searchParams.get('scope');
    const scope = want === 'today' || want === 'bots' ? want : 'all';
    const pid = url.searchParams.get('pid') || '';
    const now = Date.now();
    const since = scope === 'today' ? Math.floor((now + ATHENS_OFFSET) / DAY) * DAY - ATHENS_OFFSET : 0;
    const { results } = await env.DB
      .prepare(
        `SELECT player_id, name, MAX(score) AS score, level FROM scores
         WHERE season = ?1 AND created_at >= ?2
           AND ${BOT_ROW} = ${scope === 'bots' ? 1 : 0}
         GROUP BY player_id ORDER BY score DESC LIMIT 50`
      )
      .bind(season, since)
      .all();
    const rows = (results || []).map((r, i) => ({
      rank: i + 1,
      name: r.name,
      score: r.score,
      level: r.level,
      me: pid !== '' && r.player_id === pid,
    }));
    return json({ rows, season, scope }, 200, { 'cache-control': 'no-store' });
  }

  if (path === '/api/legend' && request.method === 'GET') {
    if (!env.DB) return json({ error: 'nodb' }, 503);
    const pid = url.searchParams.get('pid') || '';
    if (!PID_RE.test(pid)) return json({ error: 'invalid' }, 400);
    return json({ legend: await isLegend(env, pid) }, 200, { 'cache-control': 'no-store' });
  }

  if (path === '/api/legend' && request.method === 'POST') {
    if (!env.DB) return json({ error: 'nodb' }, 503);
    const b = await readJson(request);
    const season = String(b.season || '');
    const runId = String(b.runId || '');
    const ts = Number(b.ts);
    const sig = String(b.sig || '');
    const playerId = String(b.playerId || '');
    if (!STORY_RE.test(season) || !PID_RE.test(playerId)) return json({ error: 'invalid' }, 400);
    if (Number(b.level) !== MAX_LEVEL || b.won !== true) return json({ error: 'invalid' }, 400);
    if (!(await hmacVerify(secret, `${runId}.${ts}.${season}`, sig))) return json({ error: 'token' }, 403);
    const elapsed = (Date.now() - ts) / 1000;
    if (elapsed < LEGEND_MIN_SECONDS || elapsed > 6 * 3600) return json({ error: 'token' }, 403);
    await env.DB
      .prepare('INSERT OR IGNORE INTO legends (player_id, created_at, source) VALUES (?1, ?2, ?3)')
      .bind(playerId, Date.now(), `run:${runId}`)
      .run();
    return json({ legend: true });
  }

  return json({ error: 'not_found' }, 404);
}

async function isLegend(env, pid) {
  try {
    const row = await env.DB.prepare('SELECT 1 AS ok FROM legends WHERE player_id = ?1').bind(pid).first();
    return !!row;
  } catch {
    return false; // table not created yet
  }
}

function cleanName(raw) {
  let n = String(raw || '')
    .normalize('NFC')
    .replace(/[\u0000-\u001f\u007f-\u009f<>"'`\\]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 18);
  if (!n) return '';
  const flat = n.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  if (BAD_WORDS.some((w) => flat.includes(w))) n = 'Ξωτικό ' + Math.floor(100 + Math.random() * 900);
  return n;
}

async function readJson(request) {
  try {
    const text = await request.text();
    if (text.length > 4096) return {};
    return JSON.parse(text);
  } catch {
    return {};
  }
}

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...headers },
  });
}

const enc = new TextEncoder();

async function hmacKey(secret) {
  return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

async function hmac(secret, msg) {
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(secret), enc.encode(msg));
  return b64url(new Uint8Array(sig));
}

async function hmacVerify(secret, msg, sig) {
  try {
    const bytes = fromB64url(sig);
    return await crypto.subtle.verify('HMAC', await hmacKey(secret), bytes, enc.encode(msg));
  } catch {
    return false;
  }
}

async function sha256(s) {
  const d = await crypto.subtle.digest('SHA-256', enc.encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function b64url(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64url(str) {
  const s = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
