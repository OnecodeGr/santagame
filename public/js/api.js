// Leaderboard client with an offline/local fallback (e.g. when opened from static hosting).

const LS_KEY = 'scn_local_scores';

function localLoad() {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY)) || {};
  } catch {
    return {};
  }
}

function localSave(data) {
  localStorage.setItem(LS_KEY, JSON.stringify(data));
}

export function playerId() {
  let id = localStorage.getItem('scn_pid');
  if (!id) {
    id = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2)).replace(/[^A-Za-z0-9-]/g, '');
    localStorage.setItem('scn_pid', id);
  }
  return id;
}

export async function startRun(season) {
  try {
    const r = await fetch('/api/run', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ season }),
    });
    if (!r.ok) return null;
    return await r.json();
  } catch {
    return null;
  }
}

function localSubmit(p) {
  const all = localLoad();
  const list = all[p.season] || [];
  list.push({ name: p.name, score: p.score, level: p.level, at: Date.now(), me: true });
  list.sort((a, b) => b.score - a.score);
  all[p.season] = list.slice(0, 50);
  localSave(all);
  const rank = list.findIndex((x) => x.score <= p.score) + 1;
  return { rank, offline: true };
}

export async function submitScore(p, run) {
  if (!run) return localSubmit(p);
  try {
    const r = await fetch('/api/score', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ...p, runId: run.runId, ts: run.ts, sig: run.sig, playerId: playerId() }),
    });
    let j = {};
    try {
      j = await r.json();
    } catch {}
    if (r.ok) return j;
    if (r.status === 429) return { error: 'rate' };
    if (r.status >= 500 || r.status === 404) return localSubmit(p);
    return { error: j.error || 'error' };
  } catch {
    return localSubmit(p);
  }
}

export async function leaderboard(season, scope) {
  try {
    const r = await fetch(`/api/leaderboard?season=${encodeURIComponent(season)}&scope=${scope}&pid=${encodeURIComponent(playerId())}`);
    if (!r.ok) throw new Error('http');
    const j = await r.json();
    return { rows: j.rows || [], offline: false };
  } catch {
    if (scope === 'bots') return { rows: [], offline: true };
    const list = localLoad()[season] || [];
    const since = scope === 'today' ? new Date().setHours(0, 0, 0, 0) : 0;
    const rows = list.filter((x) => x.at >= since).map((x, i) => ({ rank: i + 1, name: x.name, score: x.score, level: x.level, me: true }));
    return { rows, offline: true };
  }
}

// ---- Legend of the Shift (finished levels 1–18 in one ranked run) ----------
export async function legendStatus() {
  try {
    const r = await fetch(`/api/legend?pid=${encodeURIComponent(playerId())}`);
    if (!r.ok) return null;
    const j = await r.json();
    return !!j.legend;
  } catch {
    return null;
  }
}

export async function claimLegend(season, run) {
  if (!run) return false;
  try {
    const r = await fetch('/api/legend', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ season, level: 18, won: true, runId: run.runId, ts: run.ts, sig: run.sig, playerId: playerId() }),
    });
    return r.ok;
  } catch {
    return false;
  }
}
