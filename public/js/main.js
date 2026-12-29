import { Game, nyYear } from './game.js';
import { Sfx } from './audio.js';
import { t, tl, getLang, setLang, applyI18n, fmt } from './i18n.js';
import { LEVELS, POWERUPS, GOOD_POWERUPS, TRAPS } from './data.js';
import { drawIcon } from './icons.js';
import * as api from './api.js';
import { renderCard, cardBlob, GAME_URL } from './share.js';

const SITE_URL = 'https://santanight.onecode.win/';
const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);

const sfx = new Sfx();
const params = new URLSearchParams(location.search);
let ny = params.has('ny') ? params.get('ny') !== '0' : isNyPeriod();
let current = 'menu';
let lastScreen = 'menu';
let runToken = null;
let lastResult = null;
let boardScope = 'all';
let boardMode = 'story';
let legend = localStorage.getItem('scn_legend') === '1';
let preview = false; // typing "onecode" on the menu: try the legend extras (this tab only, nothing ranked)
let typed = '';

const game = new Game($('#game'), sfx, { onLevelClear, onGameOver });
game.setNewYear(ny);
game.setLegend(legend);

// ---------------------------------------------------------------------------
function isNyPeriod(d = new Date()) {
  const m = d.getMonth(), day = d.getDate();
  return (m === 11 && day >= 31) || (m === 0 && day <= 7);
}

function xmasYear() {
  const d = new Date();
  return d.getMonth() === 0 ? d.getFullYear() - 1 : d.getFullYear();
}

function season(endless = false) {
  if (endless) return `night-${xmasYear()}`;
  return ny ? `ny-${nyYear()}` : `xmas-${xmasYear()}`;
}

function seasonLabel(endless = false) {
  const [kind, y] = season(endless).split('-');
  return t(kind === 'night' ? 'seasonNight' : kind === 'ny' ? 'seasonNy' : 'seasonXmas', { y });
}

// ---------------------------------------------------------------------------
// Legend of the Shift: finished levels 1–18 in one ranked run.
function setLegendState(v) {
  legend = !!v;
  if (legend) localStorage.setItem('scn_legend', '1');
  game.setLegend(legend || preview);
  updateLegendUI();
}

function updateLegendUI() {
  const on = legend || preview;
  $('#legendBadge').classList.toggle('hidden', !on);
  $('#btnNight').classList.toggle('hidden', !on);
  $('#btnGold').classList.toggle('hidden', !on);
  $('#boardModes').classList.toggle('hidden', !on);
  if (!on) boardMode = 'story';
}

function togglePreview() {
  preview = !preview;
  game.setLegend(legend || preview);
  updateLegendUI();
  sfx.play(preview ? 'power' : 'click');
  toast(t(preview ? 'previewOn' : 'previewOff'));
}

api.legendStatus().then((v) => { if (v) setLegendState(true); });

function show(id) {
  if (id && id !== current) lastScreen = current;
  current = id;
  $$('.screen').forEach((el) => el.classList.toggle('active', el.id === id));
  document.body.classList.toggle('playing', id === null);
}

function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.add('hidden'), 2200);
}

// ---------------------------------------------------------------------------
// Menu & static texts
function refreshTexts() {
  applyI18n();
  $('#btnLang').textContent = getLang() === 'el' ? 'EN' : 'ΕΛ';
  $('#btnMode').textContent = ny ? t('modeXmas') : t('modeNy');
  const muteLabel = sfx.muted ? t('soundOff') : t('soundOn');
  $('#btnMute').textContent = muteLabel;
  $('#btnMute2').textContent = muteLabel;
  $('#seasonBanner').textContent = ny ? `🎆 ${t('nyBanner', { y: nyYear() })} 🥂` : `🎄 ${t('xmasBanner')} 🎅`;
  $('#year').textContent = new Date().getFullYear();
  document.body.classList.toggle('ny', ny);
  buildHowto();
  buildLevels();
  updateCountdown();
  updateLegendUI();
}

function updateCountdown() {
  const el = $('#countdown');
  const now = new Date();
  const target = new Date(nyYear(), 0, 1, 0, 0, 0);
  const diff = target - now;
  const show = (ny || (now.getMonth() === 11 && now.getDate() >= 24)) && diff > 0 && diff < 8 * 86400000;
  el.classList.toggle('hidden', !show);
  if (!show) return;
  const s = Math.floor(diff / 1000);
  const d = Math.floor(s / 86400);
  const hh = String(Math.floor((s % 86400) / 3600)).padStart(2, '0');
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  el.textContent = '⏳ ' + t('countdown', { y: nyYear(), t: (d > 0 ? `${d}d ` : '') + `${hh}:${mm}:${ss}` });
}
setInterval(updateCountdown, 1000);

function iconCanvas(type, size = 44) {
  const c = document.createElement('canvas');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  c.width = c.height = size * dpr;
  c.style.width = c.style.height = size + 'px';
  const ctx = c.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2 - 2, 0, Math.PI * 2);
  ctx.fillStyle = POWERUPS[type].good ? '#141e46' : '#460a14';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = POWERUPS[type].good ? '#ffd54f' : '#ff5252';
  ctx.stroke();
  drawIcon(ctx, type, size / 2, size / 2, size * 0.34);
  return c;
}

function buildHowto() {
  const fill = (el, keys) => {
    el.innerHTML = '';
    for (const k of keys) {
      const card = document.createElement('div');
      card.className = 'pu-card' + (POWERUPS[k].good ? '' : ' bad');
      card.appendChild(iconCanvas(k));
      const txt = document.createElement('div');
      txt.innerHTML = `<b></b><i></i><span></span>`;
      txt.querySelector('b').textContent = t(`pu.${k}.name`);
      txt.querySelector('i').textContent = t(`pu.${k}.tip`);
      txt.querySelector('span').textContent = t(`pu.${k}.desc`);
      card.appendChild(txt);
      el.appendChild(card);
    }
  };
  fill($('#puGood'), GOOD_POWERUPS);
  fill($('#puBad'), TRAPS);
}

function unlocked() {
  return Math.max(1, Math.min(LEVELS.length, Number(localStorage.getItem('scn_unlocked')) || 1));
}

function buildLevels() {
  const grid = $('#levelGrid');
  grid.innerHTML = '';
  const u = unlocked();
  LEVELS.forEach((lv, i) => {
    if (lv.flight && !LEVELS[i - 1].flight) {
      const sep = document.createElement('div');
      sep.className = 'level-sep';
      sep.innerHTML = '<b></b><span></span>';
      sep.querySelector('b').textContent = t('airShift');
      sep.querySelector('span').textContent = i < u ? '' : t('airShiftNote');
      grid.appendChild(sep);
    }
    const b = document.createElement('button');
    b.className = 'level-btn';
    const open = i < u;
    b.disabled = !open;
    b.innerHTML = `<b>${i + 1}</b><span></span>`;
    b.querySelector('span').textContent = open ? tl(lv.name) : '🔒 ' + t('locked');
    b.style.setProperty('--c1', lv.theme.sky[0]);
    b.style.setProperty('--c2', lv.theme.sky[1]);
    if (open) b.addEventListener('click', () => startRun(i, true));
    grid.appendChild(b);
  });
}

// ---------------------------------------------------------------------------
// Flow
async function startRun(startLevel = 0, practice = false, endless = false) {
  if (endless && !legend && !preview) return;
  if (endless && !legend) practice = true; // preview: plays, but nothing is submitted
  sfx.unlock();
  sfx.play('click');
  show(null);
  game.newRun({ startLevel, practice, endless });
  sfx.playMusic('game', ny);
  runToken = null;
  if (!practice) runToken = await api.startRun(season(endless));
}

function onLevelClear(st) {
  sfx.playMusic('victory', ny);
  const next = st.idx + 2;
  if (next > unlocked()) localStorage.setItem('scn_unlocked', String(Math.min(next, LEVELS.length)));
  $('#lcName').textContent = `${t('level')} ${st.idx + 1} · ${tl(LEVELS[st.idx].name)}`;
  const rows = [
    [t('delivered'), `${st.delivered} / ${st.chimneys}`],
    [t('clearBonus'), '+' + fmt(st.clearBonus)],
  ];
  if (st.perfect) rows.push([t('perfect') + ' ⭐', '+' + fmt(st.perfect)]);
  if (st.leftover) rows.push([t('leftover'), '+' + fmt(st.leftover)]);
  rows.push([t('lives'), '❤'.repeat(Math.max(0, st.lives))]);
  rows.push([t('total'), fmt(st.score)]);
  const tbl = $('#lcStats');
  tbl.innerHTML = '';
  rows.forEach(([a, b], i) => {
    const tr = document.createElement('tr');
    if (i === rows.length - 1) tr.className = 'total';
    tr.innerHTML = '<td></td><td></td>';
    tr.children[0].textContent = a;
    tr.children[1].textContent = b;
    tbl.appendChild(tr);
  });
  if (st.last) {
    $('#lcNext').textContent = '';
    $('#btnNext').textContent = t('finish');
  } else {
    const n = LEVELS[st.idx + 1];
    $('#lcNext').textContent = `${t('level')} ${st.idx + 2}: ${tl(n.name)} · ${tl(n.tag)}`;
    $('#btnNext').textContent = n.flight && !LEVELS[st.idx].flight ? t('takeoff') : t('next');
  }
  show('levelclear');
}

$('#btnNext').addEventListener('click', () => {
  sfx.play('click');
  if (game.nextLevel()) {
    sfx.playMusic('game', ny);
    show(null);
  } else {
    game.state = 'over';
    onGameOver(game.result(true));
  }
});

function onGameOver(res) {
  lastResult = res;
  sfx.playMusic(res.won ? 'victory' : 'menu', ny);
  if (res.endless) {
    $('#goTitle').textContent = t('nightOver');
    $('#goSub').textContent = t('nightOverSub');
    $('#goMeta').textContent = `${t('reachedWave', { n: res.level })} · ${seasonLabel(true)}`;
    if (!res.assisted) localStorage.setItem('scn_night_wave', String(Math.max(res.level, Number(localStorage.getItem('scn_night_wave')) || 0)));
  } else {
    $('#goTitle').textContent = res.won ? t('victory') : t('gameOver');
    $('#goSub').textContent = res.won ? t('victorySub') : t('gameOverSub');
    $('#goMeta').textContent = `${t('reached', { n: res.level })} · ${seasonLabel()}`;
  }
  $('#goScore').textContent = fmt(res.score);
  // Finishing all 18 levels in one ranked run makes you a Legend of the Shift.
  const madeIt = res.won && !res.practice && !res.endless && !res.assisted && !res.flag && res.startLevel === 0 && res.level === LEVELS.length;
  $('#goLegend').classList.toggle('hidden', !madeIt);
  if (madeIt) {
    if (runToken) api.claimLegend(season(), runToken);
    setLegendState(true);
  }
  const bestKey = `scn_best_${season(res.endless)}`;
  const best = Number(localStorage.getItem(bestKey)) || 0;
  const isBest = !res.practice && !res.flag && res.score > best;
  if (isBest) localStorage.setItem(bestKey, String(res.score));
  $('#goBest').classList.toggle('hidden', !isBest);
  const form = $('#submitForm');
  const msg = $('#submitMsg');
  msg.textContent = '';
  if (res.practice) {
    form.classList.add('hidden');
    msg.textContent = res.endless ? t('previewNote') : t('practiceNote');
  } else {
    form.classList.remove('hidden');
    $('#btnSubmit').disabled = res.score <= 0;
    $('#nameInput').value = localStorage.getItem('scn_name') || '';
  }
  show('gameover');
}

$('#submitForm').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  if (!lastResult || lastResult.practice) return;
  const name = $('#nameInput').value.trim();
  const msg = $('#submitMsg');
  if (!name) {
    msg.textContent = t('nameRequired');
    return;
  }
  localStorage.setItem('scn_name', name);
  $('#btnSubmit').disabled = true;
  msg.textContent = t('submitting');
  const r = await api.submitScore({ name, score: lastResult.score, level: lastResult.level, season: season(lastResult.endless), flag: lastResult.flag || undefined }, runToken);
  if (r.error) {
    msg.textContent = r.error === 'rate' ? t('rateError') : t('submitError');
    $('#btnSubmit').disabled = false;
    return;
  }
  runToken = null;
  $('#submitForm').classList.add('hidden');
  msg.textContent = (r.bots ? '🤖 ' + t('submittedBots', { n: r.rank }) : '🏆 ' + t('submitted', { n: r.rank })) + (r.offline ? ` (${t('offline')})` : '');
});

// ---------------------------------------------------------------------------
// Share card with QR
let shareFrom = 'menu';
let shareOpts = {};

function shareText() {
  if (shareOpts.gold) return t('goldText');
  return shareOpts.score != null ? t('shareText', { s: fmt(shareOpts.score) }) : t('inviteText');
}

async function openShare(withScore) {
  sfx.unlock();
  sfx.play('click');
  shareFrom = current || 'menu';
  const r = lastResult;
  shareOpts = withScore && r && r.score > 0
    ? { score: r.score, level: r.level, season: seasonLabel(r.endless), name: localStorage.getItem('scn_name') || '', ny }
    : { ny };
  show('share');
  await renderCard($('#shareCard'), shareOpts);
}

async function openGold() {
  if (!legend && !preview) return;
  sfx.unlock();
  sfx.play('click');
  shareFrom = current || 'menu';
  const best = Object.keys(localStorage)
    .filter((k) => /^scn_best_(xmas|ny)-/.test(k))
    .reduce((m, k) => Math.max(m, Number(localStorage.getItem(k)) || 0), 0);
  shareOpts = { gold: true, ny, name: localStorage.getItem('scn_name') || '', best, wave: Number(localStorage.getItem('scn_night_wave')) || 0 };
  show('share');
  await renderCard($('#shareCard'), shareOpts);
}

async function copyLink() {
  try {
    await navigator.clipboard.writeText(`${shareText()} ${SITE_URL}`);
    toast(t('copied'));
  } catch {
    window.open(`https://wa.me/?text=${encodeURIComponent(shareText() + ' ' + SITE_URL)}`, '_blank', 'noopener');
  }
}

$('#btnShare').addEventListener('click', () => openShare(true));
$('#btnQr').addEventListener('click', () => openShare(false));
$('#btnGold').addEventListener('click', openGold);
$('#btnGoGold').addEventListener('click', openGold);
$('#btnShareBack').addEventListener('click', () => { sfx.play('click'); show(shareFrom); });
$('#btnCopy').addEventListener('click', copyLink);
$('#btnShareImg').addEventListener('click', async () => {
  const text = `${shareText()} ${GAME_URL}`;
  try {
    const blob = await cardBlob($('#shareCard'));
    const file = blob && new File([blob], 'santa-claws.png', { type: 'image/png' });
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: 'Santa Claws: Night Shift', text });
      return;
    }
    if (navigator.share) {
      await navigator.share({ title: 'Santa Claws: Night Shift', text: shareText(), url: SITE_URL });
      return;
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return;
  }
  copyLink();
});
$('#btnDownload').addEventListener('click', async () => {
  const blob = await cardBlob($('#shareCard'));
  if (!blob) return;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = shareOpts.gold ? 'santa-claws-legend.png' : shareOpts.score != null ? `santa-claws-${shareOpts.score}.png` : 'santa-claws.png';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast(t('saved'));
});

// ---------------------------------------------------------------------------
// Install as a web app
let installPrompt = null;
const isStandalone = () =>
  matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true;
const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isTouch = matchMedia('(pointer: coarse)').matches;

function updateInstall() {
  $('#btnInstall').classList.toggle('hidden', isStandalone() || !(installPrompt || isIos || isTouch));
}
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installPrompt = e;
  updateInstall();
});
addEventListener('appinstalled', () => {
  installPrompt = null;
  updateInstall();
  toast(t('installed'));
});
$('#btnInstall').addEventListener('click', async () => {
  sfx.unlock();
  sfx.play('click');
  if (installPrompt) {
    const p = installPrompt;
    installPrompt = null;
    p.prompt();
    try { await p.userChoice; } catch {}
    updateInstall();
    return;
  }
  $('#installIos').classList.toggle('hidden', !isIos);
  $('#installOther').classList.toggle('hidden', isIos);
  show('install');
});
updateInstall();
if ('serviceWorker' in navigator) {
  addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}

$('#btnAgain').addEventListener('click', () => {
  const r = lastResult;
  startRun(r && r.practice ? r.startLevel : 0, !!(r && r.practice), !!(r && r.endless));
});
$('#btnMenu').addEventListener('click', toMenu);
$('#btnGoBoard').addEventListener('click', () => {
  if (legend || preview) boardMode = lastResult && lastResult.endless ? 'night' : 'story';
  openBoard();
});

function toMenu() {
  sfx.playMusic('menu', ny);
  game.startDemo();
  refreshTexts();
  show('menu');
}

// ---------------------------------------------------------------------------
// Leaderboard
async function openBoard() {
  sfx.play('click');
  show('board');
  const night = boardMode === 'night';
  $('#boardSeason').textContent = seasonLabel(night);
  $$('#board .tab[data-scope]').forEach((b) => b.classList.toggle('active', b.dataset.scope === boardScope));
  $$('#board .tab[data-mode]').forEach((b) => b.classList.toggle('active', b.dataset.mode === boardMode));
  const list = $('#boardList');
  list.innerHTML = `<li class="muted">${t('loading')}</li>`;
  const { rows, offline } = await api.leaderboard(season(night), boardScope);
  $('#boardOffline').classList.toggle('hidden', !offline);
  list.innerHTML = '';
  if (!rows.length) {
    list.innerHTML = `<li class="muted">${t('empty')}</li>`;
    return;
  }
  for (const r of rows) {
    const li = document.createElement('li');
    if (r.me && !offline) li.classList.add('me');
    const medal = r.rank === 1 ? '🥇' : r.rank === 2 ? '🥈' : r.rank === 3 ? '🥉' : r.rank;
    li.innerHTML = '<span class="rk"></span><span class="nm"></span><span class="lv"></span><span class="sc"></span>';
    li.querySelector('.rk').textContent = medal;
    li.querySelector('.nm').textContent = r.name;
    li.querySelector('.lv').textContent = night ? t('waveShort', { n: r.level }) : t('levelShort', { n: r.level });
    li.querySelector('.sc').textContent = fmt(r.score);
    list.appendChild(li);
  }
}

$$('#board .tab[data-scope]').forEach((b) =>
  b.addEventListener('click', () => {
    boardScope = b.dataset.scope;
    openBoard();
  })
);
$$('#board .tab[data-mode]').forEach((b) =>
  b.addEventListener('click', () => {
    boardMode = b.dataset.mode;
    openBoard();
  })
);

// ---------------------------------------------------------------------------
// Buttons
$('#btnPlay').addEventListener('click', () => startRun(0, false));
$('#btnNight').addEventListener('click', () => startRun(0, false, true));
$('#btnLevels').addEventListener('click', () => { sfx.unlock(); sfx.play('click'); buildLevels(); show('levels'); });
$('#btnHowto').addEventListener('click', () => { sfx.unlock(); sfx.play('click'); show('howto'); });
$('#btnBoard').addEventListener('click', () => { sfx.unlock(); openBoard(); });
$$('[data-back]').forEach((b) => b.addEventListener('click', () => {
  sfx.play('click');
  show(current === 'board' && lastScreen === 'gameover' ? 'gameover' : 'menu');
}));

// ---------------------------------------------------------------------------
// Browser / Android back button: move back inside the game instead of leaving it.
// A guard entry sits on top of the history; every back press lands on it, we
// handle it in the game and put the guard back.
function backAction() {
  switch (current) {
    case null: pauseGame(); break;
    case 'pause': resumeGame(); break;
    case 'share': show(shareFrom); break;
    case 'board': show(lastScreen === 'gameover' ? 'gameover' : 'menu'); break;
    case 'howto': case 'levels': case 'install': show('menu'); break;
    case 'gameover': toMenu(); break;
    default: break; // menu & level-clear: stay put
  }
}
function armBackGuard() {
  if (!history.state || !history.state.scnGuard) history.pushState({ scnGuard: true }, '');
}
addEventListener('popstate', () => {
  backAction();
  armBackGuard();
});
history.replaceState({ scnBase: true }, '');
$('#btnLang').addEventListener('click', () => {
  setLang(getLang() === 'el' ? 'en' : 'el');
  refreshTexts();
});
$('#btnMode').addEventListener('click', () => {
  ny = !ny;
  game.setNewYear(ny);
  if (current === 'menu' || current === 'levels' || current === 'howto' || current === 'board') sfx.playMusic('menu', ny);
  refreshTexts();
});
const toggleMute = () => {
  sfx.unlock();
  sfx.setMuted(!sfx.muted);
  refreshTexts();
};
$('#btnMute').addEventListener('click', toggleMute);
$('#btnMute2').addEventListener('click', toggleMute);

function pauseGame() {
  if (game.pause()) {
    sfx.pauseMusic();
    show('pause');
  }
}
function resumeGame() {
  show(null);
  game.resume();
  sfx.resumeMusic();
}
$('#btnPause').addEventListener('click', (e) => { e.stopPropagation(); pauseGame(); });
$('#btnPause').addEventListener('pointerdown', (e) => e.stopPropagation());
$('#btnResume').addEventListener('click', resumeGame);
$('#btnQuit').addEventListener('click', toMenu);

// ---------------------------------------------------------------------------
// Input
const canvas = $('#game');
// Only real input plays the game: events a script dispatches are not trusted.
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (!e.isTrusted) return game.untrustedInput();
  sfx.unlock();
  game.press();
});
addEventListener('pointerup', () => game.release());
addEventListener('pointercancel', () => game.release());
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('touchmove', (e) => { if (current === null) e.preventDefault(); }, { passive: false });

const JUMP_KEYS = new Set(['Space', 'ArrowUp', 'KeyW', 'Enter']);
addEventListener('keydown', (e) => {
  if (e.target && e.target.tagName === 'INPUT') return;
  if (!e.isTrusted) {
    if (JUMP_KEYS.has(e.code) && current === null) game.untrustedInput();
    return;
  }
  if (current === 'menu' && /^Key[A-Z]$/.test(e.code)) {
    typed = (typed + e.code.slice(3).toLowerCase()).slice(-7);
    if (typed === 'onecode') {
      typed = '';
      togglePreview();
    }
  }
  if (JUMP_KEYS.has(e.code)) {
    if (current === null) {
      e.preventDefault();
      if (!e.repeat) game.press();
    }
  } else if (e.code === 'NumpadAdd') {
    e.preventDefault();
    game.toggleAssist();
  } else if (e.code === 'Escape' || e.code === 'KeyP') {
    if (current === null) pauseGame();
    else if (current === 'pause') resumeGame();
  }
});
addEventListener('keyup', (e) => {
  if (JUMP_KEYS.has(e.code)) game.release();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && current === null) pauseGame();
  else if (document.hidden) sfx.pauseMusic();
  else if (current !== null && current !== 'pause') sfx.resumeMusic();
});

// ---------------------------------------------------------------------------
const firstGesture = () => {
  sfx.unlock();
  armBackGuard(); // needs a user gesture, or Chrome skips the entry
  if (current !== null && !sfx.mode) sfx.playMusic(current === 'gameover' || current === 'levelclear' ? 'victory' : 'menu', ny);
  removeEventListener('pointerdown', firstGesture, true);
  removeEventListener('keydown', firstGesture, true);
};
addEventListener('pointerdown', firstGesture, true);
addEventListener('keydown', firstGesture, true);

setLang(getLang());
refreshTexts();
show('menu');
