// Levels 13–18, "Air Shift": Santa flies the sleigh through a sky full of
// planes, helicopters, goblins, meteors, UFOs and finally the Bill Zeppelin.
// One button: hold = climb, release = sink, every press throws a melomakarono.
// Chimneys below (or docking rings in orbit) get a gift when you fly low over them.

import { POWERUPS, AIR_POWERUPS, TRAPS } from './data.js';
import { t } from './i18n.js';
import { drawGift, drawIcon } from './icons.js';

const VH = 540;
const THRUST = 2350;
const FGRAV = 1250;
const VY_UP = -440;
const VY_DOWN = 480;
const TOP = 40;
const SEA_Y = 500;
const ORBIT_FLOOR = 494;
const FIRE_CD = 0.3;
const DROP_RANGE = 230; // how far above a chimney a gift can still be dropped
const BOSS_HP = 16;
const MAX_LIVES = 5;
const GIFT_COLORS = [['#e53935', '#ffd54f'], ['#1e88e5', '#ffffff'], ['#43a047', '#ffd54f'], ['#8e24aa', '#ffd54f'], ['#fdd835', '#e53935']];
const LIGHTS = ['#ff4d4d', '#ffd84d', '#4dff88', '#4dc3ff', '#ff7ae0'];

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

function rng32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let q = Math.imul(a ^ (a >>> 15), 1 | a);
    q = (q + Math.imul(q ^ (q >>> 7), 61 | q)) ^ q;
    return ((q ^ (q >>> 14)) >>> 0) / 4294967296;
  };
}
function hsh(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}
function ell(ctx, x, y, rx, ry, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.abs(rx), Math.abs(ry), rot, 0, Math.PI * 2);
  ctx.fill();
}
function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// ---------------------------------------------------------------------------
// Hazards. Positions are world coordinates (x grows to the right, Santa flies right).
// vx is in world units/s: a negative vx flies towards Santa.
// ---------------------------------------------------------------------------
const HZ = {
  plane: { w: 150, h: 40, kill: false, warn: true, lead: 620,
    init: (h, R) => { h.y0 = R(90, 330); h.vx = -230; } },
  drone: { w: 38, h: 18, kill: true, hp: 1,
    init: (h, R) => { h.y0 = R(90, 380); h.vx = -30; },
    move: (h, dt, g) => { h.y0 += clamp((g.s.y - h.y0) * 0.7, -70, 70) * dt; h.y = h.y0 + Math.sin(h.t * 3 + h.ph) * 8; } },
  firework: { w: 34, h: 12, kill: true, hp: 1, warn: true, lead: 520,
    init: (h, R) => { h.y0 = R(110, 400); h.vx = -380; } },
  gull: { w: 30, h: 18, kill: true, hp: 1, bag: true, amp: 30,
    init: (h, R) => { h.y0 = R(90, 380); h.vx = -140; },
    move: (h) => { h.y = h.y0 + Math.sin(h.t * 3 + h.ph) * 30; } },
  heli: { w: 92, h: 40, kill: true, hp: 3, score: 150, amp: 70,
    init: (h, R) => { h.y0 = R(150, 320); h.vx = -70; },
    move: (h) => { h.y = h.y0 + Math.sin(h.t * 1.2 + h.ph) * 70; } },
  canadair: { w: 120, h: 34, kill: false, lead: 260, // fly over it to dodge the water
    init: (h, R) => { h.y0 = R(160, 230); h.vx = -150; } },
  flamingo: { w: 66, h: 70, kill: true, hp: 2, score: 120, amp: 26,
    init: (h, R) => { h.y0 = R(150, 360); h.vx = -40; },
    move: (h) => { h.y = h.y0 + Math.sin(h.t * 1.6 + h.ph) * 26; } },
  gust: { w: 280, h: VH, kill: false, harmless: true, lead: 0,
    init: (h, R) => { h.y0 = VH / 2; h.vx = 0; h.dir = R(0, 1) < 0.5 ? -1 : 1; } },
  lightning: { w: 46, h: 0, kill: false, lead: -9999,
    init: (h, R) => { h.yEnd = R(210, 350); h.vx = 0; h.y0 = 40; } },
  eagle: { w: 46, h: 22, kill: true, hp: 1, bag: true, amp: 0,
    init: (h, R) => { h.y0 = R(80, 260); h.vx = -200; },
    move: (h, dt, g) => {
      const dx = h.x - g.s.x;
      if (dx < 430 && dx > 60) h.y0 += clamp(g.s.y - h.y0, -190, 190) * dt * 1.6;
      h.y = h.y0;
    } },
  glider: { w: 76, h: 26, kill: true, hp: 2, score: 100, amp: 24,
    init: (h, R) => { h.y0 = R(120, 330); h.vx = -50; },
    move: (h) => { h.y = h.y0 + Math.sin(h.t * 0.9 + h.ph) * 24; } },
  goblin: { w: 42, h: 34, kill: true, hp: 1, bag: true, amp: 46,
    init: (h, R) => { h.y0 = R(100, 360); h.vx = -170; h.behind = R(0, 1) < 0.3; },
    move: (h, dt, g) => {
      if (h.behind) { h.y = h.y0 + Math.sin(h.t * 2.4 + h.ph) * 16; return; }
      h.y0 += clamp(g.s.y - h.y0, -60, 60) * dt * 0.4;
      h.y = h.y0 + Math.sin(h.t * 2.4 + h.ph) * 46;
    } },
  souvlaki: { w: 62, h: 18, kill: true, hp: 1,
    init: (h, R) => { h.y0 = R(100, 380); h.vx = -260; } },
  broom: { w: 58, h: 38, kill: true, hp: 2, bag: true, score: 120,
    init: (h, R) => { h.y0 = R(100, 340); h.vx = -200; },
    move: (h, dt, g) => { h.y0 += clamp(g.s.y - h.y0, -110, 110) * dt * 0.9; h.y = h.y0 + Math.sin(h.t * 4) * 6; } },
  satellite: { w: 104, h: 34, kill: false,
    init: (h, R) => { h.y0 = R(90, 360); h.vx = -20; } },
  meteor: { w: 34, h: 34, kill: true, hp: 2, score: 100, lead: 760,
    init: (h, R) => { h.y0 = -40; h.vx = -260; h.vy = R(170, 240); },
    move: (h, dt) => { h.y0 += h.vy * dt; h.y = h.y0; } },
  ufo: { w: 72, h: 28, kill: true, hp: 3, score: 200, amp: 30,
    init: (h, R) => { h.y0 = R(70, 150); h.vx = -10; },
    move: (h) => { h.y = h.y0 + Math.sin(h.t * 1.3 + h.ph) * 30; } },
  junk: { w: 30, h: 26, kill: true, hp: 1, amp: 0,
    init: (h, R) => { h.y0 = R(90, 400); h.vx = -120; h.vy = R(-40, 40); h.shape = Math.floor(R(0, 3)); },
    move: (h, dt) => { h.y0 = clamp(h.y0 + h.vy * dt, 60, 440); h.y = h.y0; } },
  missile: { w: 52, h: 16, kill: true, hp: 1, lead: 0,
    init: (h) => { h.y0 = 200; h.vx = 0; h.phase = 'wait'; } },
  bill: { w: 26, h: 30, kill: true, hp: 1,
    init: () => {} },
};

// ---------------------------------------------------------------------------
// Level generation — deterministic per level, so everyone gets the same sky.
// ---------------------------------------------------------------------------
export function genFlight(def, idx, ny) {
  const rng = rng32(9001 + idx * 7919 + (ny ? 31337 : 0));
  const R = (a, b) => a + rng() * (b - a);
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  const th = def.theme;
  const kind = th.kind;
  const end = def.length + (def.boss ? 40000 : 2500);

  // ground below
  const ground = [];
  if (kind !== 'orbit') {
    let x = -800;
    while (x < end) {
      let w, y, gap;
      if (kind === 'sea') { w = R(220, 520); y = R(430, 470); gap = R(160, 420); }
      else if (kind === 'mountain') { w = R(260, 560); y = R(395, 475); gap = R(0, 30); }
      else { w = R(160, 420); y = R(420, 480); gap = R(0, 36); }
      if (x < 600) y = Math.max(y, 450);
      ground.push({ x, w, y, color: pick(th.ground.length ? th.ground : ['#222']), seed: Math.floor(rng() * 1e9), tower: kind === 'city' && rng() < 0.14 });
      x += w + gap;
    }
  }
  const segAt = (x) => ground.find((g) => g.x <= x && x <= g.x + g.w);

  // delivery targets
  const targets = [];
  const stopAt = def.length - 420;
  let tx = 900;
  while (tx < stopAt) {
    if (kind === 'orbit') targets.push({ kind: 'ring', x: tx, y: R(140, 380), done: false, crossed: false });
    else {
      let sg = segAt(tx);
      if (!sg || sg.x + sg.w - tx < 50) sg = ground.find((q) => q.x > tx);
      if (!sg) break;
      if (tx - sg.x < 50) tx = sg.x + 50 + Math.min(80, sg.w * 0.3);
      if (tx > stopAt) break;
      if (!sg.tower) targets.push({ kind: 'chimney', x: tx, y: sg.y, done: false, crossed: false });
    }
    tx += R(def.targetEvery[0], def.targetEvery[1]);
  }

  // hazards
  const hazards = [];
  const types = Object.keys(def.hazards);
  const hzTypes = ny && !types.includes('firework') ? [...types, 'firework'] : types;
  const weight = (k) => def.hazards[k] ?? 1.5;
  let hx = 1150;
  const hzEnd = def.boss ? def.length - 700 : def.length - 380;
  while (hx < hzEnd) {
    let tot = 0;
    for (const k of hzTypes) tot += weight(k);
    let r = rng() * tot, type = hzTypes[hzTypes.length - 1];
    for (const k of hzTypes) { r -= weight(k); if (r <= 0) { type = k; break; } }
    const n = type === 'gull' || type === 'junk' ? 3 : 1;
    for (let i = 0; i < n; i++) {
      const h = { type, x: hx + i * 46, y: 0, t: 0, ph: rng() * 6, hp: HZ[type].hp || 1, active: false, dead: false, gone: false, deadAt: 0 };
      HZ[type].init(h, R);
      if (n > 1 && i > 0) h.y0 = hazards[hazards.length - 1].y0 + R(-40, 40);
      const floor = kind === 'orbit' ? ORBIT_FLOOR : kind === 'sea' ? 470 : (segAt(h.x) || { y: 460 }).y;
      if (type !== 'lightning' && type !== 'meteor' && type !== 'gust') h.y0 = clamp(h.y0, 70, floor - 70);
      h.y = h.y0;
      hazards.push(h);
    }
    hx += (1000 / def.density) * R(0.55, 1.35);
  }

  // gifts & power-ups
  const pickups = [];
  let gx = 700;
  while (gx < stopAt) {
    const floor = kind === 'orbit' ? ORBIT_FLOOR : (segAt(gx) || { y: 470 }).y;
    const y0 = R(110, Math.max(130, floor - 110));
    const n = 4 + Math.floor(rng() * 3);
    const shape = rng();
    for (let j = 0; j < n; j++) {
      const yy = shape < 0.5 ? y0 + Math.sin((j / (n - 1)) * Math.PI) * -40 : y0 + j * (shape < 0.75 ? 14 : -14);
      pickups.push({ kind: 'gift', x: gx + j * 38, y: clamp(yy, 70, floor - 60), c: Math.floor(rng() * 5) });
    }
    gx += R(520, 900);
  }
  let px = R(1000, 1400);
  while (px < stopAt) {
    const floor = kind === 'orbit' ? ORBIT_FLOOR : (segAt(px) || { y: 470 }).y;
    const trap = rng() < def.trapChance;
    let type;
    if (trap) type = pick(TRAPS);
    else {
      let tot = 0;
      for (const k of AIR_POWERUPS) tot += POWERUPS[k].weight * (ny && k === 'flouri' ? 2.5 : 1);
      let r = rng() * tot;
      type = AIR_POWERUPS[AIR_POWERUPS.length - 1];
      for (const k of AIR_POWERUPS) { r -= POWERUPS[k].weight * (ny && k === 'flouri' ? 2.5 : 1); if (r <= 0) { type = k; break; } }
    }
    pickups.push({ kind: 'power', type, x: px, y: R(100, Math.max(120, floor - 100)) });
    px += R(def.powerEvery[0], def.powerEvery[1]);
  }

  hazards.sort((a, b) => a.x - b.x);
  pickups.sort((a, b) => a.x - b.x);
  return {
    flight: true,
    kind,
    ground,
    targets,
    hazards,
    pickups,
    finishX: def.length,
    finishY: 220,
    boss: def.boss ? { phase: 'wait', hp: BOSS_HP, max: BOSS_HP, t: 0, atk: 2, n: 0, x: 0, y: 220, flash: 0 } : null,
  };
}

// ---------------------------------------------------------------------------
// Endless Night (legends only): the sky is generated chunk by chunk ahead of
// Santa. Every WAVE_LEN px is a new wave (faster, denser, more kinds of
// trouble) and every BOSS_EVERY waves a new bill comes to collect.
// ---------------------------------------------------------------------------
export const WAVE_LEN = 6000;
const BOSS_EVERY = 4;
const AHEAD = 4200;
const NIGHT_POOL = [
  ['gull', 'drone', 'plane'],
  ['goblin', 'eagle', 'firework'],
  ['broom', 'heli', 'souvlaki', 'glider', 'gust'],
  ['meteor', 'ufo', 'junk'],
  ['missile', 'lightning', 'flamingo', 'canadair'],
];
const NIGHT_BOSSES = ['nightBoss1', 'nightBoss2', 'nightBoss3'];

function nightBoss(n, at) {
  const key = NIGHT_BOSSES[n % NIGHT_BOSSES.length];
  const hp = BOSS_HP + n * 6;
  return { phase: 'wait', at, hp, max: hp, t: 0, atk: 2, n: 0, x: 0, y: 220, flash: 0, rate: Math.max(0.6, 1 - n * 0.1), nameKey: key, labelKey: key + 'Label' };
}

export function genNight(def, ny) {
  const L = {
    flight: true,
    endless: true,
    kind: 'city',
    ground: [],
    targets: [],
    hazards: [],
    pickups: [],
    finishX: Infinity,
    finishY: 220,
    boss: nightBoss(0, BOSS_EVERY * WAVE_LEN - 300),
    gen: { rng: rng32(424242 + (ny ? 31337 : 0)), ny, gx: -800, tx: 900, hx: 1150, gfx: 700, px: 1100, ahead: 0, wave: 1, bosses: 0 },
  };
  nightExtend(L, def, AHEAD);
  return L;
}

function nightExtend(L, def, upto) {
  const g = L.gen;
  const rng = g.rng;
  const R = (a, b) => a + rng() * (b - a);
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  const th = def.theme;
  const G = L.ground;
  const segAt = (x) => {
    for (let i = G.length - 1; i >= 0; i--) if (G[i].x <= x) return x <= G[i].x + G[i].w ? G[i] : null;
    return null;
  };
  // ground runs a bit further, so everything else has a roof under it
  while (g.gx < upto + 900) {
    const w = R(160, 420), y = g.gx < 600 ? R(450, 480) : R(420, 480), gap = R(0, 36);
    G.push({ x: g.gx, w, y, color: pick(th.ground), seed: Math.floor(rng() * 1e9), tower: g.gx > 600 && rng() < 0.12 });
    g.gx += w + gap;
  }
  while (g.tx < upto) {
    let sg = segAt(g.tx);
    if (!sg || sg.x + sg.w - g.tx < 50) sg = G.find((q) => q.x > g.tx);
    if (!sg) break;
    if (g.tx - sg.x < 50) g.tx = sg.x + 50 + Math.min(80, sg.w * 0.3);
    if (!sg.tower) L.targets.push({ kind: 'chimney', x: g.tx, y: sg.y, done: false, crossed: false });
    g.tx += R(def.targetEvery[0], def.targetEvery[1]);
  }
  const boss = L.boss;
  while (g.hx < upto) {
    if (boss.phase !== 'wait' || g.hx > boss.at - 700) break; // clear skies for the boss fight
    const wave = 1 + Math.floor(g.hx / WAVE_LEN);
    const types = NIGHT_POOL.slice(0, Math.min(NIGHT_POOL.length, wave)).flat();
    if (g.ny) types.push('firework');
    const type = pick(types);
    const n = type === 'gull' || type === 'junk' ? 3 : 1;
    const first = L.hazards.length;
    for (let i = 0; i < n; i++) {
      const h = { type, x: g.hx + i * 46, y: 0, t: 0, ph: rng() * 6, hp: HZ[type].hp || 1, active: false, dead: false, gone: false, deadAt: 0 };
      HZ[type].init(h, R);
      if (i > 0) h.y0 = L.hazards[first + i - 1].y0 + R(-40, 40);
      const floor = (segAt(h.x) || { y: 460 }).y;
      if (type !== 'lightning' && type !== 'meteor' && type !== 'gust') h.y0 = clamp(h.y0, 70, floor - 70);
      h.y = h.y0;
      L.hazards.push(h);
    }
    const density = Math.min(5.2, def.density + (wave - 1) * 0.28);
    g.hx += (1000 / density) * R(0.55, 1.35);
  }
  while (g.gfx < upto) {
    const floor = (segAt(g.gfx) || { y: 470 }).y;
    const y0 = R(110, Math.max(130, floor - 110));
    const n = 4 + Math.floor(rng() * 3);
    const shape = rng();
    for (let j = 0; j < n; j++) {
      const yy = shape < 0.5 ? y0 + Math.sin((j / (n - 1)) * Math.PI) * -40 : y0 + j * (shape < 0.75 ? 14 : -14);
      L.pickups.push({ kind: 'gift', x: g.gfx + j * 38, y: clamp(yy, 70, floor - 60), c: Math.floor(rng() * 5) });
    }
    g.gfx += R(520, 900);
  }
  while (g.px < upto) {
    const floor = (segAt(g.px) || { y: 470 }).y;
    let type;
    if (rng() < def.trapChance) type = pick(TRAPS);
    else {
      let tot = 0;
      for (const k of AIR_POWERUPS) tot += POWERUPS[k].weight;
      let r = rng() * tot;
      type = AIR_POWERUPS[AIR_POWERUPS.length - 1];
      for (const k of AIR_POWERUPS) { r -= POWERUPS[k].weight; if (r <= 0) { type = k; break; } }
    }
    L.pickups.push({ kind: 'power', type, x: g.px, y: R(100, Math.max(120, floor - 100)) });
    g.px += R(def.powerEvery[0], def.powerEvery[1]);
  }
  L.hazards.sort((a, b) => a.x - b.x);
  L.pickups.sort((a, b) => a.x - b.x);
  g.ahead = upto;
}

// ---------------------------------------------------------------------------
// Game methods mixed into Game.prototype (see game.js). `this` is the Game.
// ---------------------------------------------------------------------------
export const FlightMixin = {
  flyLoad() {
    this.s = { x: 0, y: 230, px: 0, py: 230, vy: 0, onGround: false, jumps: 0, invuln: 1.5, scale: 1, rocket: false, tilt: 0 };
    this.shots = [];
    this.fly = { cd: 0, seg: 0, stolenT: 0 };
    this.chimneyHinted = this.levelIdx !== 12;
    this.stats.chimneys = this.L.targets.length;
    this.hint = { text: t('hintFlight'), t: 5 };
    // a fresh reindeer team: every Air Shift level starts with at least 3
    if (this.run && this.run.lives < 3) this.run.lives = 3;
  },

  flyPress() {
    if (this.state !== 'playing') return;
    this.flyFire();
  },

  flyFire() {
    if (this.fly.cd > 0) return;
    this.fly.cd = FIRE_CD;
    const s = this.s;
    const sp = this.speed();
    const spread = this.effects.koulouri ? [-170, 0, 170] : [0];
    for (const vy of spread) this.shots.push({ x: s.x + 46, y: s.y - 8, vx: sp + 640, vy: vy - 40, life: 1.5, rot: 0 });
    this.sfx.play('djump');
  },

  flyFloor(x) {
    const L = this.L;
    if (L.kind === 'orbit') return ORBIT_FLOOR;
    const G = L.ground;
    let i = this.fly.seg;
    while (i > 0 && G[i].x > x) i--;
    while (i < G.length - 1 && G[i].x + G[i].w < x) i++;
    this.fly.seg = i;
    const g = G[i];
    if (g && g.x <= x + 26 && x - 26 <= g.x + g.w) return g.tower ? g.y - 60 : g.y;
    return L.kind === 'sea' ? SEA_Y : VH - 10;
  },

  flyBox() {
    const s = this.s;
    return { l: s.x - 30, r: s.x + 46, t: s.y - 20, b: s.y + 12 };
  },

  flyStep(dt) {
    const s = this.s;
    const L = this.L;
    const e = this.effects;
    let speed = this.speed();
    if (this.state === 'clearing') {
      this.clearT += dt;
      speed *= Math.max(0.35, 1 - this.clearT / 1.4);
      if (this.clearT > 1.6 && !this.clearFired) {
        this.clearFired = true;
        this.finishLevel();
        return;
      }
    }
    this.fly.cd -= dt;
    if (L.endless) this.nightStep();
    s.px = s.x;
    s.py = s.y;
    if ((e.rudolph || this.autoplay) && this.state === 'playing') this.flyAuto();

    s.x += speed * dt;
    const g = FGRAV * (e.ouzo ? 0.55 : 1);
    if (this.state === 'clearing') s.vy += ((230 - s.y) * 4 - s.vy) * Math.min(1, dt * 3);
    else {
      if (this.holding) s.vy -= THRUST * dt;
      s.vy += g * dt;
    }
    s.vy = clamp(s.vy, VY_UP, VY_DOWN);
    s.y += s.vy * dt;
    if (s.y < TOP) { s.y = TOP; if (s.vy < 0) s.vy = 0; }
    s.tilt += (clamp(s.vy / 1600, -0.22, 0.22) - s.tilt) * Math.min(1, dt * 8);

    const fl = this.flyFloor(s.x + 10);
    if (s.y + 14 > fl) {
      s.y = fl - 14;
      s.vy = -520;
      if (this.state === 'playing') this.flyContact(null);
      if (this.state !== 'playing' && this.state !== 'clearing') return;
    }

    this.flyShots(dt);
    this.flyHazards(dt);
    if (!(this.state === 'playing' || this.state === 'clearing')) return;
    if (L.boss) this.flyBoss(dt);
    if (!(this.state === 'playing' || this.state === 'clearing')) return;
    this.flyPickups();
    this.flyTargets();

    if (!L.boss && s.x >= L.finishX && this.state === 'playing') {
      this.state = 'clearing';
      this.clearT = 0;
      this.sfx.play('clear');
      for (let i = 0; i < 40; i++) this.parts.push({ x: s.x + 120, y: s.y - 40, vx: (Math.random() - 0.5) * 500, vy: -Math.random() * 400, life: 1.2, max: 1.2, color: LIGHTS[i % 5], size: 4, g: 500 });
    }
    if (this.run && this.state === 'playing') this.run.score += ((speed * dt) / 10) * this.mult();
  },

  nightStep() {
    const L = this.L;
    const g = L.gen;
    const s = this.s;
    if (s.x + AHEAD - 1000 > g.ahead) {
      nightExtend(L, this.def, s.x + AHEAD);
      // forget what is far behind
      const cut = this.camX - 1200;
      L.hazards = L.hazards.filter((h) => !h.gone && h.x > cut);
      L.pickups = L.pickups.filter((p) => !p.taken && p.x > cut);
      L.targets = L.targets.filter((c) => c.x > cut);
      L.ground = L.ground.filter((q) => q.x + q.w > cut - 400);
      this.fly.seg = 0;
    }
    const wave = 1 + Math.floor(s.x / WAVE_LEN);
    if (wave > g.wave && this.state === 'playing') {
      g.wave = wave;
      this.def.speed = Math.min(430, 310 + (wave - 1) * 9);
      this.hint = { text: t('waveUp', { n: wave }), t: 2.5 };
      this.addScore(500, s.x + 40, s.y - 60, true);
      this.sfx.play('clear');
      if (this.run) this.run.maxLevel = wave;
    }
  },

  nightBossDone() {
    const L = this.L;
    const g = L.gen;
    g.bosses++;
    const next = Math.max(this.s.x + 2 * WAVE_LEN, (g.bosses + 1) * BOSS_EVERY * WAVE_LEN - 300);
    L.boss = nightBoss(g.bosses, next);
    g.hx = Math.max(g.hx, this.s.x + this.viewW + 250);
    g.ahead = 0; // refill the sky right away
    this.hint = { text: t('nightBossDown'), t: 2.5 };
    if (this.run && this.run.lives < MAX_LIVES) {
      this.run.lives++;
      this.floaters.push({ x: this.s.x, y: this.s.y - 50, text: '+1 🦌', color: '#ffd08a', t: 1.3 });
    }
  },

  flyShots(dt) {
    for (const p of this.shots) {
      p.life -= dt;
      p.vy += 380 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += dt * 12;
      if (p.y > this.flyFloor(p.x) || p.y < 0) p.life = 0;
    }
    this.shots = this.shots.filter((p) => p.life > 0);
  },

  flyActive(h) {
    const def = HZ[h.type];
    if (h.active) return true;
    if (h.type === 'lightning') {
      if (h.x - this.camX < this.viewW * 0.86) { h.active = true; h.phase = 'charge'; h.t = 0; this.sfx.play('trap'); }
      return h.active;
    }
    if (h.type === 'missile') {
      if (h.x - this.camX < this.viewW) { h.active = true; h.phase = 'lock'; h.t = 0; h.y0 = this.s.y; h.y = this.s.y; }
      return h.active;
    }
    if (h.type === 'goblin' && h.behind) {
      if (h.x - this.camX < this.viewW * 0.6) {
        h.active = true;
        h.t = 0;
        h.x = this.camX - 70;
        h.vx = this.speed() + 150;
        h.y0 = clamp(this.s.y + (Math.random() < 0.5 ? -60 : 60), 80, 400);
      }
      return h.active;
    }
    if (h.x - this.camX < this.viewW + (def.lead ?? 60)) { h.active = true; h.t = 0; }
    return h.active;
  },

  flyHazards(dt) {
    const L = this.L;
    const s = this.s;
    const box = this.flyBox();
    const sp = this.speed();
    for (const h of L.hazards) {
      if (h.gone) continue;
      if (h.x > this.camX + this.viewW + 900) break;
      if (!this.flyActive(h)) continue;
      const def = HZ[h.type];
      h.t += dt;
      if (h.flash > 0) h.flash -= dt;
      if (h.dead) {
        if (this.levelTime - h.deadAt > 0.6) h.gone = true;
        continue;
      }
      // movement
      switch (h.type) {
        case 'lightning':
          if (h.phase === 'charge' && h.t > 1.15) { h.phase = 'strike'; h.t = 0; this.shake = 8; this.sfx.play('smash'); }
          else if (h.phase === 'strike' && h.t > 0.55) { h.phase = 'done'; }
          break;
        case 'missile':
          if (h.phase === 'lock') {
            if (h.t < 0.65) h.y0 += (s.y - h.y0) * Math.min(1, dt * 6);
            h.y = h.y0;
            h.x = this.camX + this.viewW + 40;
            if (h.t > 1.1) { h.phase = 'fly'; h.vx = sp - 560; this.sfx.play('firework'); }
          } else h.x += h.vx * dt;
          break;
        case 'canadair':
          h.x += h.vx * dt;
          h.y = h.y0;
          h.drop = h.t > 0.9 && h.t < 3.2;
          break;
        case 'bill':
          h.x += h.vx * dt;
          h.y += h.vy * dt;
          break;
        default:
          h.x += h.vx * dt;
          if (def.move) def.move(h, dt, this);
          else h.y = h.y0;
      }
      if (h.x < this.camX - 400 || h.y > VH + 80) { h.gone = true; continue; }

      // effects that do no damage
      if (h.type === 'gust') {
        if (s.x > h.x && s.x < h.x + def.w) s.vy += h.dir * 1150 * dt;
        continue;
      }
      if (h.type === 'ufo' && Math.sin(h.t * 2.3) > 0) {
        h.beam = true;
        if (Math.abs(s.x - h.x) < 30 && s.y > h.y) {
          s.vy -= 900 * dt;
          this.fly.stolenT -= dt;
          if (this.fly.stolenT <= 0 && this.sack > 0 && !this.invincible()) {
            this.fly.stolenT = 0.45;
            this.sack--;
            this.floaters.push({ x: s.x, y: s.y - 40, text: '−1 🎁', color: '#9fffb0', t: 1 });
            this.sfx.play('trap');
          }
        }
      } else h.beam = false;

      // shots
      if (def.kill || !def.harmless) {
        for (const p of this.shots) {
          if (p.life <= 0) continue;
          if (this.flyHitTest(h, { l: p.x - 9, r: p.x + 9, t: p.y - 9, b: p.y + 9 })) {
            p.life = 0;
            if (def.kill) this.flyDamage(h, 1);
            else for (let i = 0; i < 6; i++) this.puff(p.x, p.y, '#e0a060', 0.4);
            if (h.dead) break;
          }
        }
        if (h.dead) continue;
      }
      // Santa
      if (this.state === 'playing' && this.flyHitTest(h, box)) {
        if (def.bag && this.flyFromAbove(h)) {
          this.flyBag(h);
          continue;
        }
        this.flyContact(h);
        if (this.state !== 'playing') return;
      }
    }
  },

  flyHitTest(h, b) {
    const def = HZ[h.type];
    if (h.type === 'lightning') {
      if (h.phase !== 'strike') return false;
      return b.r > h.x - 22 && b.l < h.x + 22 && b.t < h.yEnd;
    }
    if (h.type === 'missile' && h.phase !== 'fly') return false;
    if (h.type === 'canadair' && h.drop && b.r > h.x - 26 && b.l < h.x + 26 && b.b > h.y + 10) return true;
    const w = def.w / 2 - 4, hh = def.h / 2 - 3;
    return b.r > h.x - w && b.l < h.x + w && b.b > h.y - hh && b.t < h.y + hh;
  },

  flyDamage(h, n) {
    const def = HZ[h.type];
    h.hp -= n;
    h.flash = 0.12;
    if (h.hp > 0) {
      this.sfx.play('stomp');
      return;
    }
    h.dead = true;
    h.deadAt = this.levelTime;
    this.stats.stomps++;
    this.addScore(def.score || 50, h.x, h.y - 20);
    this.sfx.play('stomp');
    for (let i = 0; i < 14; i++) this.parts.push({ x: h.x, y: h.y, vx: (Math.random() - 0.5) * 420, vy: (Math.random() - 0.7) * 380, life: 0.8, max: 0.8, color: i % 2 ? '#ffd54f' : '#ffffff', size: 3.5, g: 700 });
  },

  // Landing on a bird, a kallikantzaros or the witch from above puts them in the sack.
  flyFromAbove(h) {
    const s = this.s;
    const top = h.y - HZ[h.type].h / 2;
    return s.py + 12 <= top + 10 || s.y - 4 < top;
  },

  flyBag(h) {
    const s = this.s;
    h.dead = true;
    h.bagged = true;
    h.deadAt = this.levelTime;
    this.stats.stomps++;
    this.addScore(150, h.x, h.y - 24);
    this.floaters.push({ x: s.x - 20, y: s.y - 56, text: t('bagged'), color: '#ffd54f', t: 1.1 });
    this.sfx.play('stomp');
    this.sfx.play('gift');
    s.vy = Math.min(s.vy, -260);
    this.parts.push({ kind: 'bagfly', type: h.type, x: h.x, y: h.y, tx: s.x - 22, ty: s.y - 18, life: 0.45, max: 0.45 });
    for (let i = 0; i < 10; i++) this.puff(s.x - 22 + (Math.random() - 0.5) * 20, s.y - 18, '#ffffff', 0.5);
  },

  flyContact(h) {
    const s = this.s;
    const e = this.effects;
    const def = h ? HZ[h.type] : null;
    if (this.invincible()) {
      if (h && def.kill) this.flyDamage(h, 99);
      return;
    }
    if (s.invuln > 0) return;
    if (e.kourabies) {
      delete e.kourabies;
      s.invuln = 1;
      this.sfx.play('shield');
      if (h && def.kill) this.flyDamage(h, 99);
      for (let i = 0; i < 30; i++) this.parts.push({ x: s.x, y: s.y - 10, vx: (Math.random() - 0.5) * 400, vy: (Math.random() - 0.7) * 400, life: 0.9, max: 0.9, color: '#ffffff', size: 2.5, g: 300 });
      return;
    }
    if (h && def.kill) this.flyDamage(h, 99);
    const lost = clamp(this.run.lives, 1, MAX_LIVES) - 1;
    this.hurt();
    s.vy = h ? -300 : -520;
    this.parts.push({ kind: 'deer', x: s.x + 54 + lost * 32, y: s.y - 6, vx: 160, vy: -280, life: 1.6, max: 1.6, g: 520, rot: 0 });
  },

  // "Vegglaiko" (sparkler): fireworks wipe everything on screen.
  flyClearScreen() {
    if (!this.L.flight) return;
    for (const h of this.L.hazards) {
      if (!h.active || h.dead || h.gone || HZ[h.type].harmless) continue;
      if (h.x < this.camX - 40 || h.x > this.camX + this.viewW + 40) continue;
      h.dead = true;
      h.deadAt = this.levelTime;
      this.addScore(50, h.x, h.y - 20);
      for (let i = 0; i < 10; i++) this.parts.push({ x: h.x, y: h.y, vx: (Math.random() - 0.5) * 400, vy: (Math.random() - 0.7) * 400, life: 0.9, max: 0.9, color: LIGHTS[i % 5], size: 3.5, g: 400 });
    }
    const b = this.L.boss;
    if (b && b.phase === 'fight') { b.hp = Math.max(1, b.hp - 2); b.flash = 0.2; }
    this.shake = 10;
    this.sfx.play('firework');
  },

  flyPickups() {
    const s = this.s;
    const magnet = this.effects.meli || this.effects.rakomelo;
    const cx = s.x + 8, cy = s.y - 6;
    for (const p of this.L.pickups) {
      if (p.x > s.x + (magnet ? 340 : 80)) break;
      if (p.taken || p.x < s.x - 340) continue;
      if (magnet && p.kind === 'gift') {
        const dx = cx - p.x, dy = cy - p.y;
        if (dx * dx + dy * dy < 320 * 320) { p.x += dx * 0.12; p.y += dy * 0.12; }
      }
      if (Math.abs(p.x - cx) < 48 && Math.abs(p.y - cy) < 34) {
        p.taken = true;
        if (p.kind === 'gift') {
          this.sack++;
          this.stats.gifts++;
          this.addScore(10, p.x, p.y, false, true);
          this.sfx.play('gift');
          this.puff(p.x, p.y, '#ffd54f', 0.4);
        } else this.applyPower(p.type, p.x, p.y);
      }
    }
  },

  flyTargets() {
    const s = this.s;
    for (const c of this.L.targets) {
      if (c.crossed) continue;
      if (c.x > s.x + 700) break;
      if (!this.chimneyHinted && this.state === 'playing' && c.x - s.x < 560 && c.x > s.x) {
        this.chimneyHinted = true;
        this.hint = { text: t('hintFlyLow'), t: 3 };
      }
      if (!(s.px < c.x && s.x >= c.x)) continue;
      c.crossed = true;
      const ok = c.kind === 'ring' ? Math.abs(s.y - c.y) < 48 : s.y >= c.y - DROP_RANGE;
      if (!ok) {
        if (this.state === 'playing') this.floaters.push({ x: s.x, y: s.y - 40, text: c.kind === 'ring' ? t('flyThrough') : t('flyLower'), color: '#ffb3b3', t: 1.2 });
        continue;
      }
      if (this.sack <= 0) {
        if (this.state === 'playing') this.floaters.push({ x: c.x, y: s.y - 40, text: t('emptySack'), color: '#ffb3b3', t: 1.2 });
        continue;
      }
      this.sack--;
      c.done = true;
      this.stats.delivered++;
      const ty = c.kind === 'ring' ? c.y : c.y - 46;
      this.addScore(100, c.x, ty - 30);
      this.sfx.play('deliver');
      this.parts.push({ x: s.x, y: s.y, vx: 0, vy: 0, life: 0.6, max: 0.6, kind: 'gift', tx: c.x + 40, ty, g: 0 });
      for (let i = 0; i < 10; i++) this.parts.push({ x: c.x + 40, y: ty, vx: (Math.random() - 0.5) * 200, vy: -Math.random() * 260, life: 0.8, max: 0.8, color: LIGHTS[i % 5], size: 3, g: 600 });
    }
  },

  flyBoss(dt) {
    const b = this.L.boss;
    const s = this.s;
    b.t += dt;
    b.flash = Math.max(0, b.flash - dt);
    if (b.phase === 'wait') {
      if (s.x >= (b.at ?? this.L.finishX - 260)) {
        b.phase = 'enter';
        b.t = 0;
        this.hint = { text: t(b.nameKey ? 'nightBossIntro' : 'bossIntro', { b: t(b.nameKey || 'bossName') }), t: 3.5 };
        this.sfx.play('trap');
        this.shake = 10;
      }
      return;
    }
    const sx = b.phase === 'enter' ? this.viewW + 220 - Math.min(1, b.t / 2.2) * 400 : this.viewW - 180;
    b.x = this.camX + sx;
    const floor = this.flyFloor(b.x) - 90;
    b.y = clamp(230 + Math.sin(this.levelTime * 0.8) * 120, 110, floor);
    if (b.phase === 'enter') {
      if (b.t > 2.2) { b.phase = 'fight'; b.t = 0; }
      return;
    }
    if (b.phase === 'down') {
      if (Math.random() < 0.6) this.parts.push({ kind: 'bill', x: b.x + (Math.random() - 0.5) * 200, y: b.y, vx: (Math.random() - 0.5) * 300, vy: -Math.random() * 300, life: 1.6, max: 1.6, g: 400, rot: Math.random() * 6 });
      b.y += b.t * 60;
      if (b.t > 2.4 && this.state === 'playing') {
        if (this.L.endless) this.nightBossDone();
        else {
          this.state = 'clearing';
          this.clearT = 0;
        }
      }
      return;
    }
    // fight
    b.atk -= dt;
    if (b.atk <= 0) {
      b.n++;
      b.atk = Math.max(1.05, 1.7 - (b.max - b.hp) * 0.03) * (b.rate || 1);
      const sp = this.speed();
      if (b.n % 3 === 0) {
        const dx = Math.max(200, b.x - 120 - s.x);
        const vy = clamp(((s.y - b.y) * 620) / dx, -260, 260);
        this.L.hazards.push({ type: 'missile', phase: 'fly', active: true, x: b.x - 120, y: b.y + 20, y0: b.y, vx: sp - 620, vy, t: 0, ph: 0, hp: 1, dead: false, gone: false, boss: true });
        this.sfx.play('firework');
      } else {
        for (const vy of [-130, 0, 130]) this.L.hazards.push({ type: 'bill', active: true, x: b.x - 110, y: b.y + 24, vx: sp - 380, vy, t: 0, ph: Math.random() * 6, hp: 1, dead: false, gone: false });
        this.sfx.play('trap');
      }
      this.L.hazards.sort((a, c) => a.x - c.x);
    }
    // missiles from the boss also curve
    for (const h of this.L.hazards) if (h.boss && h.type === 'missile' && !h.dead) h.y += (h.vy || 0) * dt;
    // shots hit the boss
    for (const p of this.shots) {
      if (p.life <= 0) continue;
      if (Math.abs(p.x - b.x) < 125 && Math.abs(p.y - b.y) < 55) {
        p.life = 0;
        b.hp--;
        b.flash = 0.12;
        this.addScore(100, p.x, p.y - 20);
        this.sfx.play('stomp');
        for (let i = 0; i < 8; i++) this.parts.push({ x: p.x, y: p.y, vx: (Math.random() - 0.5) * 300, vy: (Math.random() - 0.7) * 300, life: 0.6, max: 0.6, color: '#c98b4a', size: 3.5, g: 600 });
        if (b.hp <= 0) {
          b.phase = 'down';
          b.t = 0;
          this.addScore(3000, b.x, b.y - 70, true);
          this.sfx.play('clear');
          this.shake = 14;
          for (const h of this.L.hazards) if (h.active && !h.dead) { h.dead = true; h.deadAt = this.levelTime; }
          break;
        }
      }
    }
    // body contact
    if (this.state === 'playing' && b.phase === 'fight') {
      const box = this.flyBox();
      if (box.r > b.x - 120 && box.l < b.x + 120 && box.b > b.y - 50 && box.t < b.y + 60) this.flyContact(null);
    }
  },

  // ---- autopilot (Rudolph power-up, and used by the tests) ----------------
  flyDanger(h) {
    if (h.dead || h.gone || !h.active) return null;
    const def = HZ[h.type];
    if (def.harmless) return null;
    switch (h.type) {
      case 'lightning':
        return h.phase === 'done' ? null : [0, h.yEnd + 10];
      case 'canadair':
        return [h.y - 20, VH];
      case 'missile':
        return [h.y - 14, h.y + 14];
      case 'ufo':
        return [h.y - 20, h.beam ? VH : h.y + 22];
      default: {
        const a = def.amp || 0;
        return [h.y - def.h / 2 - a * 0.3, h.y + def.h / 2 + a * 0.3];
      }
    }
  },

  flyAuto() {
    const s = this.s;
    const L = this.L;
    const sp = this.speed();
    const floor = Math.min(this.flyFloor(s.x + 60), this.flyFloor(s.x + 200), this.flyFloor(s.x + 340)) - 40;
    let target = null;
    for (const c of L.targets) {
      if (c.crossed) continue;
      if (c.x - s.x > 560) break;
      if (c.x > s.x) { target = c; break; }
    }
    let best = s.y, bestCost = Infinity;
    for (let y = TOP + 26; y <= floor; y += 12) {
      let c = Math.abs(y - s.y) * 0.03;
      for (const h of L.hazards) {
        if (h.x - s.x > 640) break;
        const dx = h.x - s.x;
        if (h.type !== 'goblin' && dx < -80) continue;
        if (dx < -200) continue;
        const r = this.flyDanger(h);
        if (!r) continue;
        // where will the hazard be when it reaches Santa?
        const rel = sp - (h.vx || 0);
        const tt = rel > 1 ? Math.max(0, dx) / rel : 0;
        if (tt > 1.6) continue;
        let shift = 0;
        if (h.type === 'meteor') shift = (h.vy || 0) * tt;
        if (h.type === 'bill' || (h.type === 'missile' && h.boss)) shift = (h.vy || 0) * tt;
        if (y > r[0] + shift - 30 && y < r[1] + shift + 26) c += 1000 / (1 + tt * 2);
      }
      if (L.boss && L.boss.phase !== 'wait' && L.boss.phase !== 'down') {
        if (Math.abs(y - L.boss.y) < 40) c -= 6;
      }
      if (target) {
        const want = target.kind === 'ring' ? target.y : target.y - 140;
        if (Math.abs(y - want) < 40) c -= 8;
      }
      for (const p of L.pickups) {
        if (p.x - s.x > 360) break;
        if (p.taken || p.x < s.x) continue;
        if (Math.abs(p.y - y) < 26) c -= p.kind === 'gift' ? 1 : POWERUPS[p.type].good ? 2 : -30;
      }
      if (c < bestCost) { bestCost = c; best = y; }
    }
    const want = clamp((best - s.y) * 5, VY_UP, VY_DOWN);
    this.holding = s.vy > want;
    // throw at anything in line
    for (const h of L.hazards) {
      if (h.x - s.x > 470) break;
      if (h.dead || !h.active || h.x < s.x || !HZ[h.type].kill) continue;
      if (Math.abs(h.y - s.y) < 46) { this.flyFire(); break; }
    }
    if (L.boss && L.boss.phase === 'fight' && Math.abs(L.boss.y - s.y) < 70) this.flyFire();
  },

  // ---- render ------------------------------------------------------------
  flyDrawBack(ctx, th) {
    const L = this.L;
    const W = this.viewW;
    if (L.kind === 'orbit') {
      // Earth below
      const g = ctx.createRadialGradient(W / 2, VH + 1500, 1450, W / 2, VH + 1500, 1620);
      g.addColorStop(0, '#1d5fa8');
      g.addColorStop(0.86, '#4fa3e8');
      g.addColorStop(0.9, 'rgba(140,210,255,0.55)');
      g.addColorStop(1, 'rgba(140,210,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(W / 2, VH + 1500, 1620, 0, Math.PI * 2); ctx.fill();
      // city lights on the night side
      const off = this.camX * 0.05;
      ctx.fillStyle = 'rgba(255,220,140,0.7)';
      for (let i = 0; i < 70; i++) {
        const x = ((i * 97.3 - off) % (W + 40) + W + 40) % (W + 40) - 20;
        const y = VH - 18 - hsh(i) * 30 + Math.pow((x - W / 2) / W, 2) * 140;
        ctx.fillRect(x, y, 1.6, 1.6);
      }
      return;
    }
    // far scenery
    const off = this.camX * 0.15;
    if (L.kind === 'sea') {
      ctx.fillStyle = th.far;
      for (let k = Math.floor(off / 520) - 1; k < Math.floor(off / 520) + 4; k++) {
        const x = k * 520 - off + hsh(k) * 200;
        const w = 160 + hsh(k + 4) * 220, h = 30 + hsh(k + 8) * 50;
        ctx.beginPath(); ctx.moveTo(x, 440); ctx.quadraticCurveTo(x + w / 2, 440 - h * 2, x + w, 440); ctx.fill();
      }
    } else if (L.kind === 'mountain') {
      for (let k = Math.floor(off / 700) - 1; k < Math.floor(off / 700) + 3; k++) {
        this.drawLandmark(ctx, 'mountains', k * 700 - off + 300, 420, { land: '#e8f2ff', far: th.far });
      }
    } else if (L.kind === 'village') {
      ctx.fillStyle = th.far;
      ctx.beginPath(); ctx.moveTo(0, VH);
      for (let x = 0; x <= W + 20; x += 20) ctx.lineTo(x, 400 - Math.sin((x + off) * 0.006) * 40 - Math.sin((x + off) * 0.017) * 12);
      ctx.lineTo(W, VH); ctx.fill();
      for (let k = Math.floor(off / 60) - 1; k < Math.floor(off / 60) + W / 60 + 2; k++) {
        const x = k * 60 - off;
        const y = 400 - Math.sin((x + off) * 0.006) * 40 - Math.sin((x + off) * 0.017) * 12;
        const h = 20 + hsh(k) * 26;
        ctx.beginPath(); ctx.moveTo(x - 9, y + 4); ctx.lineTo(x, y - h); ctx.lineTo(x + 9, y + 4); ctx.fill();
      }
    } else {
      // city skyline with lights
      for (let k = Math.floor(off / 70) - 1; k < Math.floor(off / 70) + W / 70 + 2; k++) {
        const x = k * 70 - off;
        const h = 50 + hsh(k) * 110;
        ctx.fillStyle = th.far;
        ctx.fillRect(x, 440 - h, 62, h + 100);
        ctx.fillStyle = th.win;
        ctx.globalAlpha = 0.35;
        for (let r = 0; r < 5; r++) if (hsh(k * 13 + r) > 0.55) ctx.fillRect(x + 8 + (r % 3) * 18, 450 - h + r * 20, 5, 7);
        ctx.globalAlpha = 1;
      }
      if (this.def.key === 'boss' || this.def.key === 'night') {
        const p2 = this.camX * 0.08;
        for (let k = Math.floor(p2 / 900) - 1; k < Math.floor(p2 / 900) + 3; k++) {
          this.drawLandmark(ctx, k % 2 ? 'lycabettus' : 'parthenon', k * 900 - p2 + 400, 380, { land: '#f3d9a0', far: '#1a0d26' });
        }
      }
      if (this.def.key === 'airport') {
        // approach lights
        for (let i = 0; i < 18; i++) {
          const x = ((i * 60 - this.camX * 0.3) % (W + 60) + W + 60) % (W + 60) - 30;
          const on = Math.floor(this.time * 8) % 18 === i;
          ctx.fillStyle = on ? '#ffffff' : 'rgba(255,230,140,0.55)';
          ctx.fillRect(x, 452, on ? 4 : 2.5, on ? 4 : 2.5);
        }
      }
    }
    // clouds
    const co = this.camX * 0.35;
    ctx.fillStyle = th.cloud;
    for (let k = Math.floor(co / 380) - 1; k < Math.floor(co / 380) + W / 380 + 2; k++) {
      const x = k * 380 - co + hsh(k + 2) * 160;
      const y = 70 + hsh(k + 5) * 260;
      const s = 0.6 + hsh(k + 7) * 0.9;
      ell(ctx, x, y, 80 * s, 22 * s);
      ell(ctx, x + 40 * s, y - 14 * s, 50 * s, 22 * s);
      ell(ctx, x - 44 * s, y - 6 * s, 40 * s, 16 * s);
    }
  },

  flyDrawWorld(ctx, th) {
    const L = this.L;
    const x0 = this.camX - 160, x1 = this.camX + this.viewW + 160;
    if (L.kind === 'sea') {
      ctx.fillStyle = th.sea;
      ctx.fillRect(this.camX - 10, SEA_Y - 6, this.viewW + 20, VH - SEA_Y + 20);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      for (let i = 0; i < 26; i++) {
        const x = this.camX + ((i * 83 - this.time * 30) % (this.viewW + 60) + this.viewW + 60) % (this.viewW + 60) - 30;
        ctx.fillRect(x, SEA_Y + 6 + (i % 4) * 9, 22, 2);
      }
    }
    for (const g of L.ground) {
      if (g.x + g.w < x0) continue;
      if (g.x > x1) break;
      this.flyDrawGround(ctx, g, th);
    }
    for (const c of L.targets) {
      if (c.x < x0 || c.x > x1) continue;
      if (c.kind === 'ring') this.flyDrawRing(ctx, c);
      else this.drawChimney(ctx, c);
    }
    if (!L.boss) this.flyDrawFinish(ctx);
    for (const p of L.pickups) {
      if (p.taken || p.x < x0 || p.x > x1) continue;
      const bob = Math.sin(this.time * 4 + p.x * 0.05) * 3;
      if (p.kind === 'gift') {
        const [c1, c2] = GIFT_COLORS[p.c % GIFT_COLORS.length];
        drawGift(ctx, p.x, p.y + bob, 20, c1, c2);
      } else this.drawPowerBubble(ctx, p.type, p.x, p.y + bob);
    }
    for (const h of L.hazards) {
      if (h.gone || !h.active) continue;
      if (h.x > x1 + 700) break;
      if (h.dead) {
        if (h.bagged) continue;
        const k = (this.levelTime - h.deadAt) / 0.5;
        if (k >= 1) continue;
        ctx.globalAlpha = 1 - k;
        ctx.save(); ctx.translate(h.x, h.y + k * 60); ctx.rotate(k * 3); ctx.translate(-h.x, -h.y);
        this.flyDrawHazard(ctx, h);
        ctx.restore();
        ctx.globalAlpha = 1;
        continue;
      }
      if (HZ[h.type].warn && h.x - HZ[h.type].w / 2 > this.camX + this.viewW && this.state === 'playing') this.drawWarning(ctx, this.camX + this.viewW - 22, clamp(h.y, 30, VH - 30));
      if (h.type === 'missile' && h.phase === 'lock') {
        this.drawWarning(ctx, this.camX + this.viewW - 22, h.y);
        ctx.strokeStyle = 'rgba(255,40,70,0.35)'; ctx.setLineDash([8, 8]); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(this.s.x + 60, h.y); ctx.lineTo(this.camX + this.viewW - 40, h.y); ctx.stroke(); ctx.setLineDash([]);
        continue;
      }
      if (h.type === 'goblin' && h.behind && h.x < this.camX) { this.drawWarning(ctx, this.camX + 22, h.y); continue; }
      if (h.type === 'meteor' && h.y < 0) { this.drawWarning(ctx, clamp(h.x, this.camX + 30, this.camX + this.viewW - 30), 24); continue; }
      this.flyDrawHazard(ctx, h);
    }
    if (L.boss && L.boss.phase !== 'wait') this.flyDrawBoss(ctx, L.boss);
    for (const p of this.shots) {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      drawIcon(ctx, 'melomakarono', 0, 0, 9);
      ctx.restore();
    }
    this.flyDrawSleigh(ctx);
    this.drawFx(ctx);
  },

  flyDrawGround(ctx, g, th) {
    const kind = this.L.kind;
    const rng = rng32(g.seed);
    if (kind === 'sea') {
      // island with white Cycladic houses
      ctx.fillStyle = '#5a4a3c';
      ctx.beginPath(); ctx.moveTo(g.x - 30, SEA_Y); ctx.quadraticCurveTo(g.x + g.w / 2, g.y - 10, g.x + g.w + 30, SEA_Y); ctx.fill();
      ctx.fillRect(g.x, g.y + 30, g.w, SEA_Y - g.y - 30);
      let hx = g.x + 6;
      while (hx < g.x + g.w - 40) {
        const w = 34 + rng() * 30, hh = 26 + rng() * 22;
        ctx.fillStyle = g.color;
        ctx.fillRect(hx, g.y + (40 - hh) + 4, w, hh + 30);
        ctx.fillStyle = '#2b6cc4';
        ctx.fillRect(hx + w / 2 - 4, g.y + 44 - 14 + 4, 8, 14);
        if (rng() < 0.3) { ctx.beginPath(); ctx.arc(hx + w / 2, g.y + (40 - hh) + 4, w / 3, Math.PI, 0); ctx.fill(); }
        else if (rng() < 0.5) { ctx.fillStyle = th.win; ctx.fillRect(hx + 6, g.y + (40 - hh) + 10, 6, 7); }
        hx += w + 2;
      }
      return;
    }
    if (kind === 'mountain') {
      ctx.fillStyle = g.color;
      ctx.beginPath(); ctx.moveTo(g.x - 20, VH + 10); ctx.lineTo(g.x + 10, g.y + 6); ctx.lineTo(g.x + g.w * 0.5, g.y - 8); ctx.lineTo(g.x + g.w - 10, g.y + 6); ctx.lineTo(g.x + g.w + 20, VH + 10); ctx.fill();
      ctx.fillStyle = '#f4f8ff';
      ctx.beginPath(); ctx.moveTo(g.x + 10, g.y + 6); ctx.lineTo(g.x + g.w * 0.5, g.y - 8); ctx.lineTo(g.x + g.w - 10, g.y + 6); ctx.lineTo(g.x + g.w * 0.7, g.y + 14); ctx.lineTo(g.x + g.w * 0.5, g.y + 6); ctx.lineTo(g.x + g.w * 0.3, g.y + 16); ctx.fill();
      ctx.fillStyle = '#163a26';
      for (let i = 0; i < 4; i++) {
        const tx = g.x + 30 + rng() * (g.w - 60), ty = g.y + 40 + rng() * 40;
        ctx.beginPath(); ctx.moveTo(tx - 10, ty + 20); ctx.lineTo(tx, ty - 10); ctx.lineTo(tx + 10, ty + 20); ctx.fill();
      }
      return;
    }
    // city / village blocks
    const top = g.tower ? g.y - 60 : g.y;
    ctx.fillStyle = g.color;
    ctx.fillRect(g.x, top, g.w, VH - top + 20);
    if (g.tower) {
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(g.x, g.y, g.w, 4);
      ctx.fillStyle = Math.sin(this.time * 4 + g.x) > 0 ? '#ff2a2a' : '#5a0000';
      ctx.beginPath(); ctx.arc(g.x + g.w / 2, top - 4, 3.5, 0, Math.PI * 2); ctx.fill();
    }
    const cols = Math.floor((g.w - 20) / 30);
    for (let r = 0; r < 4; r++) for (let c = 0; c < cols; c++) {
      const lit = rng() < 0.42;
      ctx.fillStyle = lit ? th.win : 'rgba(0,0,0,0.3)';
      ctx.fillRect(g.x + 14 + c * 30, top + 18 + r * 34, kind === 'village' ? 12 : 14, 18);
    }
    if (kind === 'village') {
      ctx.fillStyle = '#5e2f25';
      ctx.fillRect(g.x - 4, top - 6, g.w + 8, 8);
    }
    ctx.fillStyle = '#f4f8ff';
    ctx.fillRect(g.x - 2, top - 4, g.w + 4, 6);
  },

  flyDrawRing(ctx, c) {
    const x = c.x, y = c.y;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#8a93a8';
    ctx.fillRect(-6, -78, 12, 30);
    ctx.fillStyle = '#2c5aa0';
    ctx.fillRect(-46, -74, 32, 14); ctx.fillRect(14, -74, 32, 14);
    ctx.lineWidth = 7;
    ctx.strokeStyle = c.done ? '#7CFC9A' : `rgba(120,230,255,${0.7 + Math.sin(this.time * 6) * 0.3})`;
    ctx.beginPath(); ctx.ellipse(0, 0, 14, 46, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.beginPath(); ctx.ellipse(0, 0, 9, 40, 0, 0, Math.PI * 2); ctx.stroke();
    if (c.done) {
      ctx.fillStyle = '#7CFC9A';
      ctx.font = 'bold 18px Manrope, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('✓', 0, -86);
    }
    ctx.restore();
  },

  flyDrawFinish(ctx) {
    const x = this.L.finishX + 120;
    if (x < this.camX - 200 || x > this.camX + this.viewW + 300) return;
    const y = 150 + Math.sin(this.time * 2) * 6;
    ctx.fillStyle = '#e53935';
    ell(ctx, x, y - 70, 34, 42);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ell(ctx, x - 10, y - 84, 8, 12);
    ctx.strokeStyle = '#ddd'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x, y - 28); ctx.lineTo(x, y + 10); ctx.stroke();
    ctx.fillStyle = '#c62828';
    ctx.fillRect(x - 80, y + 10, 160, 38);
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 10; i++) ctx.fillRect(x - 80 + i * 16.5, y + 10, 8, 4);
    ctx.font = '800 15px Manrope, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(t('shiftOver'), x, y + 36);
  },

  flyDrawSleigh(ctx) {
    const s = this.s;
    if (!s) return;
    if (s.invuln > 0 && this.state !== 'dying' && Math.floor(this.time * 16) % 2 === 0) return;
    const n = clamp(this.run ? this.run.lives : 3, 1, MAX_LIVES);
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(this.state === 'dying' ? this.dieT * 5 : s.tilt);
    // reindeer team (Rudolph leads)
    for (let i = n - 1; i >= 0; i--) {
      const rx = 56 + i * 32;
      const ry = -6 + Math.sin(this.time * 9 + i) * 3;
      ctx.strokeStyle = 'rgba(255,214,79,0.8)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(30, -10); ctx.lineTo(rx - 10, ry - 4); ctx.stroke();
      this.flyDrawDeer(ctx, rx, ry, i === n - 1, i);
    }
    // shield
    if (this.effects.kourabies) {
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ell(ctx, 10, -8, 58, 34);
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2; ctx.setLineDash([4, 5]);
      ctx.beginPath(); ctx.ellipse(10, -8, 58, 34, 0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    }
    const lg = this.legend;
    if (lg) this.flyDrawRacerBack(ctx);
    if (this.assist && this.state !== 'demo') this.drawHalo(ctx, 8, -48);
    // sack
    const sackR = 10 + Math.min(this.sack, 12) * 0.7;
    ctx.fillStyle = '#7b5233';
    ctx.beginPath(); ctx.arc(-22, -18, sackR, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5d3d26'; ctx.fillRect(-25, -20 - sackR, 6, 6);
    drawGift(ctx, -14, -26, 12, '#1e88e5', '#fff');
    // Santa (upper body)
    ctx.fillStyle = lg ? '#cc3675' : '#d32f2f';
    ctx.beginPath(); ctx.moveTo(-6, -4); ctx.lineTo(-4, -26); ctx.quadraticCurveTo(6, -32, 16, -26); ctx.lineTo(18, -4); ctx.fill();
    ctx.fillStyle = lg ? '#1d2259' : '#fafafa'; ctx.fillRect(-6, -8, 24, 4);
    ctx.fillStyle = '#f5c6a5'; ctx.beginPath(); ctx.arc(8, -34, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fafafa';
    ctx.beginPath(); ctx.moveTo(0, -34); ctx.quadraticCurveTo(0, -18, 9, -19); ctx.quadraticCurveTo(18, -20, 16, -34); ctx.quadraticCurveTo(8, -29, 0, -34); ctx.fill();
    if (lg) this.drawShades(ctx, 4, -41);
    else { ctx.fillStyle = '#1b1b1b'; ctx.fillRect(10, -38, 2, 3); }
    ctx.fillStyle = this.effects.tsipouro ? '#ff3b3b' : '#e57373';
    ctx.beginPath(); ctx.arc(14, -34, 2.4, 0, Math.PI * 2); ctx.fill();
    if (this.ny) {
      ctx.fillStyle = '#ffd54f';
      ctx.beginPath(); ctx.moveTo(1, -40); ctx.lineTo(9, -62); ctx.lineTo(17, -40); ctx.fill();
      ctx.fillStyle = '#e040fb'; ctx.fillRect(3, -48, 12, 3);
      ctx.fillStyle = '#fafafa'; ctx.fillRect(0, -43, 18, 4);
    } else {
      const flop = Math.sin(this.time * 6) * 2;
      ctx.fillStyle = lg ? '#cc3675' : '#d32f2f';
      ctx.beginPath(); ctx.moveTo(0, -40); ctx.quadraticCurveTo(2, -56, -12 + flop, -50); ctx.lineTo(17, -40); ctx.fill();
      ctx.fillStyle = lg ? '#1d2259' : '#fafafa'; ctx.fillRect(-1, -43, 20, 4);
      ctx.fillStyle = '#fafafa';
      ctx.beginPath(); ctx.arc(-13 + flop, -49, 3.6, 0, Math.PI * 2); ctx.fill();
    }
    // arm with the reins
    ctx.fillStyle = lg ? '#a3285c' : '#c62828'; ctx.fillRect(14, -22, 14, 6);
    ctx.fillStyle = '#1b1b1b'; ctx.beginPath(); ctx.arc(29, -19, 3.5, 0, Math.PI * 2); ctx.fill();
    if (lg) {
      this.flyDrawRacer(ctx);
      ctx.restore();
      return;
    }
    // sleigh body
    ctx.fillStyle = '#b71c1c';
    ctx.beginPath(); ctx.moveTo(-40, -14); ctx.lineTo(28, -12); ctx.quadraticCurveTo(40, -10, 34, 6); ctx.lineTo(-30, 6); ctx.quadraticCurveTo(-46, 2, -40, -14); ctx.fill();
    ctx.fillStyle = '#ffd54f'; ctx.fillRect(-36, -6, 64, 3);
    ctx.strokeStyle = '#ffd54f'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-40, 14); ctx.lineTo(34, 14); ctx.quadraticCurveTo(48, 14, 44, 2); ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-22, 6); ctx.lineTo(-22, 14); ctx.moveTo(20, 6); ctx.lineTo(20, 14); ctx.stroke();
    // sparkle trail
    if (Math.random() < 0.5 && this.state !== 'dying') this.parts.push({ x: s.x - 40, y: s.y + 10 + (Math.random() - 0.5) * 8, vx: -60, vy: 10, life: 0.6, max: 0.6, color: Math.random() < 0.5 ? '#fff6c8' : '#ffd54f', size: 2.5, g: 0 });
    ctx.restore();
  },

  // Legend sleigh, part 1 (behind Santa): neon underglow, rear wing, exhaust flames.
  flyDrawRacerBack(ctx) {
    const T = this.time;
    const ug = ctx.createRadialGradient(0, 20, 4, 0, 20, 64);
    ug.addColorStop(0, 'rgba(255,80,170,0.55)');
    ug.addColorStop(1, 'rgba(255,80,170,0)');
    ctx.fillStyle = ug;
    ell(ctx, 0, 20, 64, 14);
    // rear wing
    ctx.fillStyle = '#1d2259';
    ctx.fillRect(-47, -20, 4, 12);
    ctx.fillRect(-39, -20, 4, 12);
    rrect(ctx, -58, -27, 28, 7, 2); ctx.fill();
    ctx.fillStyle = '#cc3675'; ctx.fillRect(-58, -27, 5, 7);
    // twin exhaust flames
    if (this.state !== 'dying') {
      for (const ey of [-2, 4]) {
        const f = 14 + Math.sin(T * 40 + ey) * 5 + Math.random() * 4;
        ctx.fillStyle = 'rgba(77,195,255,0.85)';
        ctx.beginPath(); ctx.moveTo(-46, ey - 3); ctx.lineTo(-46 - f, ey); ctx.lineTo(-46, ey + 3); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.moveTo(-46, ey - 1.5); ctx.lineTo(-46 - f * 0.5, ey); ctx.lineTo(-46, ey + 1.5); ctx.fill();
      }
    }
  },

  // Legend sleigh, part 2 (in front): a low, tuned racing body.
  flyDrawRacer(ctx) {
    const s = this.s;
    // body
    const body = ctx.createLinearGradient(0, -16, 0, 8);
    body.addColorStop(0, '#ff5fa2');
    body.addColorStop(0.5, '#cc3675');
    body.addColorStop(1, '#8e1f4f');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-46, -12); ctx.lineTo(-8, -15); ctx.lineTo(28, -11); ctx.quadraticCurveTo(50, -7, 48, 3);
    ctx.lineTo(-40, 8); ctx.quadraticCurveTo(-50, 4, -46, -12);
    ctx.fill();
    // racing stripes
    ctx.fillStyle = '#1d2259';
    ctx.beginPath(); ctx.moveTo(-46, -6); ctx.lineTo(47, -3); ctx.lineTo(47, 0); ctx.lineTo(-46, -2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(-46, -1); ctx.lineTo(47, 1.5); ctx.lineTo(47, 2.5); ctx.lineTo(-46, 0.5); ctx.fill();
    // number roundel
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(-14, -4, 7.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1d2259';
    ctx.font = '900 9px Manrope, system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('18', -14, -3.5);
    ctx.textBaseline = 'alphabetic';
    // side exhaust pipes
    ctx.fillStyle = '#cfd8dc';
    ctx.fillRect(-49, -4, 6, 3); ctx.fillRect(-49, 2, 6, 3);
    // headlight
    ctx.fillStyle = '#e8fbff';
    ell(ctx, 44, -3, 3, 2);
    // chrome runners
    ctx.strokeStyle = '#d9e3ea'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-40, 15); ctx.lineTo(36, 15); ctx.quadraticCurveTo(52, 15, 48, 3); ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-24, 7); ctx.lineTo(-24, 15); ctx.moveTo(22, 5); ctx.lineTo(22, 15); ctx.stroke();
    // pink & blue sparks
    if (Math.random() < 0.6 && this.state !== 'dying') this.parts.push({ x: s.x - 60, y: s.y + (Math.random() - 0.5) * 10, vx: -90, vy: 0, life: 0.5, max: 0.5, color: Math.random() < 0.5 ? '#ff6ba4' : '#4dc3ff', size: 2.5, g: 0 });
  },

  flyDrawDeer(ctx, x, y, lead, i) {
    const gal = Math.sin(this.time * 14 + i * 1.3);
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#8b5a2b';
    ell(ctx, 0, 0, 15, 7);
    // legs
    ctx.strokeStyle = '#6d4520'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-9, 4); ctx.lineTo(-15 - gal * 4, 12);
    ctx.moveTo(-5, 4); ctx.lineTo(-10 + gal * 4, 13);
    ctx.moveTo(8, 4); ctx.lineTo(14 + gal * 5, 10);
    ctx.moveTo(11, 3); ctx.lineTo(18 - gal * 3, 9);
    ctx.stroke();
    // neck & head
    ctx.fillStyle = '#8b5a2b';
    ctx.beginPath(); ctx.moveTo(10, -4); ctx.lineTo(16, -14); ctx.lineTo(21, -12); ctx.lineTo(16, -1); ctx.fill();
    ell(ctx, 21, -15, 7, 4.5, -0.2);
    ctx.fillStyle = '#f2e0c2'; ell(ctx, -14, -2, 3.5, 3);
    // antlers
    ctx.strokeStyle = '#d2b48c'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(18, -19); ctx.lineTo(14, -28); ctx.lineTo(10, -30); ctx.moveTo(15, -25); ctx.lineTo(19, -30); ctx.moveTo(20, -19); ctx.lineTo(22, -29); ctx.stroke();
    ctx.fillStyle = '#1b1b1b'; ctx.fillRect(21, -17, 2, 2);
    // nose
    if (lead) {
      const gl = ctx.createRadialGradient(28, -15, 1, 28, -15, 14);
      gl.addColorStop(0, 'rgba(255,40,40,0.7)'); gl.addColorStop(1, 'rgba(255,40,40,0)');
      ctx.fillStyle = gl; ctx.fillRect(14, -29, 28, 28);
      ctx.fillStyle = '#ff2a2a';
    } else ctx.fillStyle = '#3e2723';
    ctx.beginPath(); ctx.arc(28, -15, lead ? 3.4 : 2.4, 0, Math.PI * 2); ctx.fill();
    // harness
    ctx.fillStyle = '#c62828'; ctx.fillRect(-2, -6, 4, 12);
    ctx.fillStyle = '#ffd54f'; ctx.beginPath(); ctx.arc(0, 6, 2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  },

  flyDrawHazard(ctx, h) {
    const x = h.x, y = h.y;
    const T = this.time;
    ctx.save();
    if (h.flash > 0) ctx.globalAlpha *= 0.55;
    switch (h.type) {
      case 'plane': {
        // generic airliner flying left
        ctx.fillStyle = '#eef2f7';
        ell(ctx, x, y, 72, 13);
        ctx.beginPath(); ctx.moveTo(x - 72, y); ctx.quadraticCurveTo(x - 82, y - 2, x - 70, y - 9); ctx.fill();
        ctx.beginPath(); ctx.moveTo(x + 46, y - 8); ctx.lineTo(x + 66, y - 36); ctx.lineTo(x + 76, y - 36); ctx.lineTo(x + 70, y - 6); ctx.fill();
        ctx.fillStyle = '#c9d2de';
        ctx.beginPath(); ctx.moveTo(x - 6, y + 2); ctx.lineTo(x + 30, y + 22); ctx.lineTo(x + 42, y + 22); ctx.lineTo(x + 22, y + 2); ctx.fill();
        ctx.fillStyle = '#9aa6b6'; ell(ctx, x + 20, y + 14, 10, 5);
        ctx.fillStyle = '#2d6cdf'; ctx.fillRect(x - 60, y + 3, 124, 3);
        ctx.fillStyle = '#2d6cdf'; ctx.beginPath(); ctx.moveTo(x + 60, y - 10); ctx.lineTo(x + 68, y - 34); ctx.lineTo(x + 75, y - 34); ctx.lineTo(x + 70, y - 8); ctx.fill();
        ctx.fillStyle = '#26324a';
        for (let i = 0; i < 12; i++) ctx.fillRect(x - 50 + i * 8, y - 5, 4, 4);
        ctx.fillRect(x - 70, y - 6, 8, 4);
        ctx.fillStyle = Math.sin(T * 9) > 0 ? '#ff2a2a' : '#550000'; ctx.fillRect(x + 72, y - 38, 3, 3);
        ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(x + 76, y - 3, 140, 3);
        break;
      }
      case 'heli': {
        ctx.fillStyle = '#e53935';
        ell(ctx, x - 6, y, 30, 16);
        ctx.fillRect(x + 14, y - 5, 46, 7);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 20, y + 2, 34, 4);
        ctx.fillStyle = '#9fd3ff'; ell(ctx, x - 22, y - 4, 10, 8);
        ctx.fillStyle = '#333';
        ctx.fillRect(x - 30, y + 18, 44, 3); ctx.fillRect(x - 20, y + 13, 3, 6); ctx.fillRect(x + 4, y + 13, 3, 6);
        ctx.fillRect(x - 8, y - 22, 4, 8);
        const sp = Math.sin(T * 50) * 46;
        ctx.fillRect(x - 6 - Math.abs(sp), y - 24, Math.abs(sp) * 2, 3);
        ctx.save(); ctx.translate(x + 60, y - 2); ctx.rotate(T * 30); ctx.fillRect(-12, -1.5, 24, 3); ctx.restore();
        break;
      }
      case 'canadair': {
        ctx.fillStyle = '#ffd21f';
        ell(ctx, x, y, 56, 13);
        ctx.fillStyle = '#d32f2f'; ctx.fillRect(x - 50, y + 1, 104, 4);
        ctx.fillStyle = '#ffd21f';
        ctx.fillRect(x - 30, y - 18, 80, 5);
        ctx.beginPath(); ctx.moveTo(x + 40, y - 6); ctx.lineTo(x + 54, y - 30); ctx.lineTo(x + 62, y - 30); ctx.lineTo(x + 58, y - 4); ctx.fill();
        ctx.fillStyle = '#26324a'; ctx.fillRect(x - 50, y - 6, 9, 4);
        if (h.drop) {
          const floor = this.flyFloor(x);
          const gw = ctx.createLinearGradient(0, y + 10, 0, floor);
          gw.addColorStop(0, 'rgba(120,190,255,0.85)'); gw.addColorStop(1, 'rgba(120,190,255,0.25)');
          ctx.fillStyle = gw;
          ctx.fillRect(x - 24, y + 10, 48, floor - y - 10);
          ctx.fillStyle = 'rgba(255,255,255,0.7)';
          for (let i = 0; i < 10; i++) ctx.fillRect(x - 22 + ((i * 7 + T * 40) % 44), y + 12 + ((i * 53 + T * 600) % (floor - y)), 2, 8);
        } else if (h.t > 0.3) {
          ctx.fillStyle = 'rgba(120,190,255,0.5)';
          ctx.fillRect(x - 20, y + 12, 40, 4);
        }
        break;
      }
      case 'gull': {
        const f = Math.sin(T * 14 + h.ph) * 9;
        ctx.strokeStyle = '#f4f6fa'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x - 15, y - f); ctx.quadraticCurveTo(x - 7, y - 8, x, y); ctx.quadraticCurveTo(x + 7, y - 8, x + 15, y - f); ctx.stroke();
        ctx.fillStyle = '#f4f6fa'; ell(ctx, x, y + 2, 7, 4);
        ctx.fillStyle = '#ffb300'; ctx.fillRect(x - 10, y + 1, 4, 2);
        break;
      }
      case 'flamingo': {
        ctx.fillStyle = '#ff7ab8';
        ell(ctx, x + 6, y + 12, 30, 20);
        ctx.strokeStyle = '#ff7ab8'; ctx.lineWidth = 10; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x - 14, y + 4); ctx.quadraticCurveTo(x - 30, y - 16, x - 14, y - 26); ctx.quadraticCurveTo(x - 2, y - 34, x - 14, y - 40); ctx.stroke();
        ctx.fillStyle = '#ff7ab8'; ell(ctx, x - 18, y - 40, 8, 7);
        ctx.fillStyle = '#222'; ctx.beginPath(); ctx.moveTo(x - 25, y - 40); ctx.lineTo(x - 34, y - 34); ctx.lineTo(x - 24, y - 36); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.fillRect(x - 20, y - 43, 3, 3);
        ctx.fillStyle = 'rgba(255,255,255,0.45)'; ell(ctx, x + 2, y + 4, 10, 5, -0.4);
        break;
      }
      case 'gust': {
        ctx.strokeStyle = 'rgba(220,235,255,0.28)'; ctx.lineWidth = 2;
        for (let i = 0; i < 16; i++) {
          const lx = x + ((i * 61 + T * 220) % 280);
          const ly = 60 + ((i * 97) % 400) - ((T * 120 * h.dir * -1 + i * 40) % 60);
          ctx.beginPath(); ctx.moveTo(lx, ly); ctx.quadraticCurveTo(lx + 20, ly + h.dir * 12, lx + 40, ly + h.dir * 4); ctx.stroke();
        }
        ctx.fillStyle = 'rgba(220,235,255,0.35)';
        ctx.font = '900 26px Manrope, system-ui, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(h.dir > 0 ? '⇩' : '⇧', x + 140, 90);
        break;
      }
      case 'lightning': {
        // Zeus on his cloud
        ctx.fillStyle = 'rgba(90,95,130,0.95)';
        ell(ctx, x, 40, 60, 22); ell(ctx, x - 34, 48, 30, 16); ell(ctx, x + 36, 48, 30, 16);
        ctx.fillStyle = '#f5c6a5'; ctx.beginPath(); ctx.arc(x, 24, 11, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f0f0f0';
        ctx.beginPath(); ctx.moveTo(x - 11, 24); ctx.quadraticCurveTo(x, 48, x + 11, 24); ctx.fill();
        ctx.fillRect(x - 12, 12, 24, 5);
        ctx.strokeStyle = '#222'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x - 7, 19); ctx.lineTo(x - 2, 22); ctx.moveTo(x + 7, 19); ctx.lineTo(x + 2, 22); ctx.stroke();
        if (h.phase === 'charge') {
          ctx.strokeStyle = `rgba(255,230,90,${0.35 + Math.abs(Math.sin(T * 18)) * 0.5})`;
          ctx.setLineDash([10, 8]); ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(x, 62); ctx.lineTo(x, h.yEnd); ctx.stroke(); ctx.setLineDash([]);
          ctx.fillStyle = 'rgba(255,230,90,0.12)'; ctx.fillRect(x - 22, 62, 44, h.yEnd - 62);
        } else if (h.phase === 'strike') {
          ctx.fillStyle = 'rgba(255,250,200,0.25)'; ctx.fillRect(x - 26, 60, 52, h.yEnd - 60);
          for (const [w, c] of [[9, 'rgba(255,230,90,0.6)'], [3.5, '#ffffff']]) {
            ctx.strokeStyle = c; ctx.lineWidth = w;
            ctx.beginPath(); ctx.moveTo(x, 60);
            for (let yy = 60, k = 0; yy < h.yEnd; yy += 28, k++) ctx.lineTo(x + (k % 2 ? 14 : -14) * (0.6 + hsh(k + Math.floor(T * 20)) * 0.6), yy + 28);
            ctx.stroke();
          }
        }
        break;
      }
      case 'eagle': {
        const f = Math.sin(T * 10 + h.ph) * 14;
        ctx.fillStyle = '#5d3a1a';
        ctx.beginPath(); ctx.moveTo(x - 4, y); ctx.lineTo(x + 10, y - 6 - f); ctx.lineTo(x + 30, y - 12 - f); ctx.lineTo(x + 14, y + 2); ctx.fill();
        ell(ctx, x, y, 18, 7);
        ctx.fillStyle = '#fafafa'; ell(ctx, x - 17, y - 3, 7, 6);
        ctx.fillStyle = '#ffb300'; ctx.beginPath(); ctx.moveTo(x - 23, y - 4); ctx.lineTo(x - 30, y); ctx.lineTo(x - 22, y); ctx.fill();
        ctx.fillStyle = '#000'; ctx.fillRect(x - 20, y - 5, 2, 2);
        ctx.fillStyle = '#4a2d14'; ctx.beginPath(); ctx.moveTo(x + 16, y); ctx.lineTo(x + 28, y - 3); ctx.lineTo(x + 28, y + 5); ctx.fill();
        break;
      }
      case 'glider': {
        ctx.fillStyle = '#ff9800';
        ctx.beginPath(); ctx.moveTo(x - 38, y - 4); ctx.lineTo(x + 6, y - 14); ctx.lineTo(x + 38, y - 2); ctx.lineTo(x + 2, y - 8); ctx.fill();
        ctx.fillStyle = '#1e88e5'; ctx.beginPath(); ctx.moveTo(x + 6, y - 14); ctx.lineTo(x + 38, y - 2); ctx.lineTo(x + 18, y - 6); ctx.fill();
        ctx.strokeStyle = '#ddd'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x - 20, y - 6); ctx.lineTo(x, y + 8); ctx.lineTo(x + 20, y - 4); ctx.stroke();
        ctx.fillStyle = '#37474f'; ctx.fillRect(x - 8, y + 6, 18, 5);
        ctx.fillStyle = '#f5c6a5'; ctx.beginPath(); ctx.arc(x - 10, y + 7, 3.5, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'goblin': {
        const flip = h.behind ? -1 : 1;
        ctx.save(); ctx.translate(x, y); ctx.scale(flip, 1);
        ctx.strokeStyle = '#8d6e63'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-22, 8); ctx.lineTo(24, 4); ctx.stroke();
        ctx.fillStyle = '#c9a15a';
        ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(36, -4); ctx.lineTo(38, 12); ctx.lineTo(22, 8); ctx.fill();
        ctx.fillStyle = '#4b6b2f';
        ell(ctx, 2, -2, 11, 10);
        ctx.beginPath(); ctx.arc(-4, -14, 9, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-12, -16); ctx.lineTo(-22, -24); ctx.lineTo(-10, -11); ctx.fill();
        ctx.beginPath(); ctx.moveTo(4, -18); ctx.lineTo(10, -28); ctx.lineTo(6, -12); ctx.fill();
        ctx.fillStyle = '#ff3d00';
        ctx.fillRect(-9, -16, 3, 3); ctx.fillRect(-3, -16, 3, 3);
        ctx.fillStyle = '#fff'; ctx.fillRect(-9, -9, 2, 3); ctx.fillRect(-5, -9, 2, 3); ctx.fillRect(-1, -9, 2, 3);
        ctx.fillStyle = '#3b2a1a'; ctx.fillRect(-2, 6, 6, 8);
        ctx.restore();
        break;
      }
      case 'souvlaki': {
        ctx.save(); ctx.translate(x, y); ctx.rotate(T * 5 + h.ph);
        ctx.fillStyle = '#c8a26a'; ctx.fillRect(-32, -1.5, 64, 3);
        const cs = ['#7a3e1d', '#e53935', '#8b4513', '#f5f5dc', '#7a3e1d', '#43a047', '#8b4513'];
        cs.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(-24 + i * 7, -6, 6, 12); });
        ctx.restore();
        break;
      }
      case 'broom': {
        ctx.strokeStyle = '#8d6e63'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x - 30, y + 12); ctx.lineTo(x + 24, y + 6); ctx.stroke();
        ctx.fillStyle = '#c9a15a';
        ctx.beginPath(); ctx.moveTo(x + 22, y + 2); ctx.lineTo(x + 38, y - 2); ctx.lineTo(x + 40, y + 16); ctx.lineTo(x + 22, y + 10); ctx.fill();
        ctx.fillStyle = '#212121';
        ctx.beginPath(); ctx.moveTo(x - 8, y + 10); ctx.lineTo(x - 4, y - 12); ctx.lineTo(x + 10, y - 12); ctx.lineTo(x + 16, y + 10); ctx.fill();
        ctx.fillStyle = '#f1c27d'; ctx.beginPath(); ctx.arc(x + 2, y - 20, 8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#bdbdbd'; ctx.beginPath(); ctx.arc(x + 4, y - 30, 6, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#333'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(x - 2, y - 20, 2.4, 0, Math.PI * 2); ctx.arc(x + 4, y - 20, 2.4, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#f1c27d'; ctx.beginPath(); ctx.arc(x - 12 + Math.sin(T * 10) * 2, y - 14, 3.5, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'satellite': {
        ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(T * 0.6 + h.ph) * 0.25);
        ctx.fillStyle = '#1e4fa0';
        ctx.fillRect(-52, -10, 34, 20); ctx.fillRect(18, -10, 34, 20);
        ctx.strokeStyle = 'rgba(160,200,255,0.7)'; ctx.lineWidth = 1;
        for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-52 + i * 8.5, -10); ctx.lineTo(-52 + i * 8.5, 10); ctx.moveTo(18 + i * 8.5, -10); ctx.lineTo(18 + i * 8.5, 10); ctx.stroke(); }
        ctx.fillStyle = '#d4a017'; ctx.fillRect(-16, -14, 32, 28);
        ctx.fillStyle = '#e8e8e8'; ctx.beginPath(); ctx.arc(0, -20, 8, Math.PI, 0); ctx.fill();
        ctx.fillStyle = Math.sin(T * 6) > 0 ? '#4dff88' : '#0a3'; ctx.fillRect(-3, 2, 6, 6);
        ctx.restore();
        break;
      }
      case 'meteor': {
        const g = ctx.createLinearGradient(x, y, x + 70, y - 60);
        g.addColorStop(0, 'rgba(255,150,40,0.9)'); g.addColorStop(1, 'rgba(255,80,20,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(x - 12, y - 10); ctx.lineTo(x + 80, y - 66); ctx.lineTo(x + 12, y + 10); ctx.fill();
        ctx.fillStyle = '#6d5a4e'; ctx.beginPath(); ctx.arc(x, y, 16, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#4e4038'; ctx.beginPath(); ctx.arc(x - 5, y - 4, 4, 0, Math.PI * 2); ctx.arc(x + 6, y + 5, 3, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'ufo': {
        if (h.beam) {
          const floor = this.flyFloor(x);
          const g = ctx.createLinearGradient(0, y, 0, floor);
          g.addColorStop(0, 'rgba(120,255,150,0.45)'); g.addColorStop(1, 'rgba(120,255,150,0.05)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.moveTo(x - 16, y + 8); ctx.lineTo(x + 16, y + 8); ctx.lineTo(x + 38, floor); ctx.lineTo(x - 38, floor); ctx.fill();
        }
        ctx.fillStyle = 'rgba(170,230,255,0.7)'; ctx.beginPath(); ctx.arc(x, y - 6, 16, Math.PI, 0); ctx.fill();
        ctx.fillStyle = '#7cdf5a'; ctx.beginPath(); ctx.arc(x, y - 8, 7, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#000'; ell(ctx, x - 3, y - 9, 2, 3); ell(ctx, x + 3, y - 9, 2, 3);
        ctx.fillStyle = '#9aa3b5'; ell(ctx, x, y, 36, 10);
        ctx.fillStyle = '#6b7385'; ell(ctx, x, y + 4, 24, 5);
        for (let i = 0; i < 6; i++) { ctx.fillStyle = LIGHTS[(i + Math.floor(T * 8)) % 5]; ctx.fillRect(x - 27 + i * 10, y - 1, 4, 3); }
        break;
      }
      case 'junk': {
        ctx.save(); ctx.translate(x, y); ctx.rotate(T * 2 + h.ph);
        if (h.shape === 0) { ctx.fillStyle = '#9e9e9e'; ctx.fillRect(-12, -8, 24, 16); ctx.fillStyle = '#1e4fa0'; ctx.fillRect(-10, -6, 9, 12); }
        else if (h.shape === 1) { ctx.fillStyle = '#e0e0e0'; ctx.fillRect(-4, -12, 8, 24); ctx.fillRect(-10, -12, 20, 5); }
        else { ctx.fillStyle = '#263238'; rrect(ctx, -8, -13, 16, 26, 3); ctx.fill(); ctx.fillStyle = '#4fc3f7'; ctx.fillRect(-6, -10, 12, 18); }
        ctx.restore();
        break;
      }
      case 'missile': {
        ctx.save(); ctx.translate(x, y);
        ctx.fillStyle = '#d32f2f'; rrect(ctx, -20, -7, 42, 14, 6); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.fillRect(-6, -7, 4, 14); ctx.fillRect(4, -7, 4, 14);
        ctx.fillStyle = '#ffd54f'; ctx.beginPath(); ctx.moveTo(-20, -6); ctx.lineTo(-30, 0); ctx.lineTo(-20, 6); ctx.fill();
        ctx.fillStyle = '#8e0000'; ctx.beginPath(); ctx.moveTo(14, -7); ctx.lineTo(24, -14); ctx.lineTo(22, -6); ctx.moveTo(14, 7); ctx.lineTo(24, 14); ctx.lineTo(22, 6); ctx.fill();
        for (let i = 0; i < 4; i++) { ctx.fillStyle = LIGHTS[(i + Math.floor(T * 20)) % 5]; ctx.fillRect(24 + Math.random() * 20, -4 + Math.random() * 8, 3, 3); }
        ctx.fillStyle = '#fff'; ctx.fillRect(-14, -3, 3, 3);
        ctx.restore();
        break;
      }
      case 'bill': {
        ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(T * 6 + h.ph) * 0.4);
        drawIcon(ctx, 'logariasmos', 0, 0, 14);
        ctx.restore();
        break;
      }
      case 'drone':
      case 'firework':
        this.drawFlyer(ctx, { type: h.type, ph: h.ph }, x, y);
        break;
    }
    ctx.restore();
  },

  flyDrawBoss(ctx, b) {
    const x = b.x, y = b.y, T = this.time;
    ctx.save();
    if (b.phase === 'down') { ctx.translate(x, y); ctx.rotate(b.t * 0.3); ctx.translate(-x, -y); ctx.globalAlpha = Math.max(0, 1 - b.t / 2.4); }
    if (b.flash > 0) ctx.globalAlpha *= 0.6;
    // propellers & fins (back = right side)
    ctx.fillStyle = '#7d8597';
    ctx.beginPath(); ctx.moveTo(x + 100, y - 10); ctx.lineTo(x + 150, y - 54); ctx.lineTo(x + 156, y - 8); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x + 100, y + 10); ctx.lineTo(x + 150, y + 54); ctx.lineTo(x + 156, y + 8); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ell(ctx, x, y, 132, 52);
    ctx.fillStyle = '#e8ebf1'; ell(ctx, x, y + 18, 124, 26);
    ctx.fillStyle = '#f7c600';
    ctx.fillRect(x - 118, y - 8, 236, 6);
    ctx.fillStyle = '#d32f2f';
    ctx.font = '900 22px Manrope, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(t(b.labelKey || 'bossLabel'), x + 12, y + 30, 210);
    ctx.font = '900 18px Manrope, system-ui, sans-serif';
    ctx.fillText('€€€ !!!', x + 30, y - 16);
    // angry face at the front
    ctx.fillStyle = '#fff'; ell(ctx, x - 92, y - 14, 12, 10); ell(ctx, x - 66, y - 14, 12, 10);
    ctx.fillStyle = '#111'; ell(ctx, x - 95, y - 12, 5, 5); ell(ctx, x - 69, y - 12, 5, 5);
    ctx.strokeStyle = '#111'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x - 104, y - 30); ctx.lineTo(x - 82, y - 22); ctx.moveTo(x - 54, y - 30); ctx.lineTo(x - 76, y - 22); ctx.stroke();
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x - 82, y + 16, 12, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    // lightning bolt logo
    ctx.fillStyle = '#f7c600';
    ctx.beginPath(); ctx.moveTo(x + 70, y - 30); ctx.lineTo(x + 56, y - 2); ctx.lineTo(x + 66, y - 2); ctx.lineTo(x + 58, y + 22); ctx.lineTo(x + 80, y - 10); ctx.lineTo(x + 70, y - 10); ctx.closePath(); ctx.fill();
    // gondola
    ctx.fillStyle = '#4a4f63'; rrect(ctx, x - 40, y + 48, 80, 18, 6); ctx.fill();
    ctx.fillStyle = '#ffe39a';
    for (let i = 0; i < 4; i++) ctx.fillRect(x - 32 + i * 18, y + 52, 10, 8);
    // propeller
    ctx.fillStyle = '#333'; ctx.fillRect(x + 154, y - 4, 6, 8);
    const sp = Math.sin(T * 40) * 26;
    ctx.fillRect(x + 158, y - Math.abs(sp), 3, Math.abs(sp) * 2);
    ctx.restore();
    // health bar
    if (b.phase === 'fight' || b.phase === 'enter') {
      const W = 280, X = this.camX + this.viewW / 2 - W / 2, Y = 18;
      ctx.fillStyle = 'rgba(5,8,25,0.6)'; rrect(ctx, X - 8, Y - 6, W + 16, 34, 10); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.15)'; rrect(ctx, X, Y + 14, W, 8, 4); ctx.fill();
      ctx.fillStyle = '#f7c600'; rrect(ctx, X, Y + 14, Math.max(8, (W * b.hp) / b.max), 8, 4); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = '800 12px Manrope, system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(t(b.nameKey || 'bossName'), X + W / 2, Y + 9);
    }
  },
};
