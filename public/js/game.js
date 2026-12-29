// Santa Claws: Night Shift — game engine (canvas, no external assets).

import { LEVELS, POWERUPS, GROUND_POWERUPS, TRAPS, OBSTACLES, FLYERS, GROUND_COUNT, nightDef } from './data.js';
import { t, tl, fmt } from './i18n.js';
import { drawIcon, drawHeart, drawGift } from './icons.js';
import { genFlight, genNight, FlightMixin, WAVE_LEN } from './flight.js';

export const VIEW_H = 540;
const GRAV = 2400;
const JUMP_V = 860;
const DJUMP_V = 760;
const GLIDE_VY = 165;
const GLIDE_MAX = 1.4;
const HW = 15; // santa half width
const SH = 58; // santa height
const ROCKET_Y = 175;
const MAX_LIVES = 5;
const START_GIFTS = 4; // every level starts with gifts in the sack, so the first chimneys can be served
const GIFT_COLORS = [['#e53935', '#ffd54f'], ['#1e88e5', '#ffffff'], ['#43a047', '#ffd54f'], ['#8e24aa', '#ffd54f'], ['#fdd835', '#e53935']];
const LIGHT_COLORS = ['#ff4d4d', '#ffd84d', '#4dff88', '#4dc3ff', '#ff7ae0'];

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// Legend of the Shift: OneCode pink & navy instead of the classic red & white.
const LOOK = {
  classic: { main: '#d32f2f', dark: '#c62828', trim: '#fafafa', legs: '#b71c1c' },
  legend: { main: '#cc3675', dark: '#a3285c', trim: '#1d2259', legs: '#1d2259' },
};

export function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function weighted(rng, keys, weightFn) {
  let total = 0;
  for (const k of keys) total += weightFn(k);
  let r = rng() * total;
  for (const k of keys) {
    r -= weightFn(k);
    if (r <= 0) return k;
  }
  return keys[keys.length - 1];
}

// ---------------------------------------------------------------------------
// Level generation (deterministic per level, so the leaderboard is fair)
// ---------------------------------------------------------------------------
export function genLevel(def, idx, ny) {
  const rng = mulberry32(9001 + idx * 7919 + (ny ? 31337 : 0));
  const R = (a, b) => a + rng() * (b - a);
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  const pal = def.theme;
  const roofs = [], obstacles = [], pickups = [], flyers = [], chimneys = [];
  const mkRoof = (x, w, y) => ({ x, w, y, color: pick(pal.walls), seed: Math.floor(rng() * 1e9), lights: rng() < 0.65 });

  let x = -600;
  let y = 400;
  roofs.push(mkRoof(x, 1500, y));
  x += 1500;
  while (x < def.length) {
    const hasGap = rng() < def.gapChance;
    let gap = 0;
    let dy;
    if (hasGap) {
      gap = R(def.gapMin, def.gapMax);
      dy = R(-def.heightVar, def.heightVar);
      if (dy < -50) dy = -50;
    } else {
      dy = rng() < 0.45 ? R(-20, -6) : R(8, def.heightVar);
    }
    y = clamp(y + dy, 300, 450);
    x += gap;
    const w = R(420, 1000);
    roofs.push(mkRoof(x, w, y));
    x += w;
  }
  const fin = mkRoof(x, 1800, roofs[roofs.length - 1].y);
  fin.final = true;
  roofs.push(fin);
  const finishX = fin.x + 520;

  let signCount = 0;
  roofs.forEach((r, i) => {
    const startX = Math.max(r.x + 100, 520);
    const endX = r.final ? Math.min(r.x + r.w - 100, finishX - 320) : r.x + r.w - 100;
    // gift arc over the gap before this roof
    if (i > 0) {
      const p = roofs[i - 1];
      const gap = r.x - (p.x + p.w);
      if (gap > 40 && rng() < 0.75) {
        const cx = r.x - gap / 2;
        const top = Math.min(r.y, p.y) - 70;
        for (let j = 0; j < 3; j++) pickups.push({ kind: 'gift', x: cx - 40 + j * 40, y: top - Math.sin(((j + 0.5) / 3) * Math.PI) * 45, c: Math.floor(rng() * 5) });
      }
    }
    if (endX - startX < 120) return;
    const occ = [];
    const free = (cx, half) => cx - half >= startX - 60 && cx + half <= endX + 60 && occ.every(([a, b]) => cx + half < a || cx - half > b);
    const take = (cx, half) => occ.push([cx - half, cx + half]);
    const place = (half, tries = 8) => {
      for (let k = 0; k < tries; k++) {
        const cx = R(startX, endX);
        if (free(cx, half)) {
          take(cx, half);
          return cx;
        }
      }
      return null;
    };

    if (!r.final && r.w > 650 && ++signCount % 3 === 2) {
      // Former billboard spot: still reserved so every level keeps the same layout.
      place(95);
    }
    const nCh = r.w > 800 ? (rng() < 0.5 ? 2 : 1) : rng() < 0.75 ? 1 : 0;
    for (let k = 0; k < nCh; k++) {
      const cx = place(105);
      if (cx !== null) chimneys.push({ x: cx, y: r.y, done: false, crossed: false });
    }
    const nOb = Math.floor((r.w / 1000) * def.obstacleDensity + rng());
    for (let k = 0; k < nOb; k++) {
      const cx = place(135);
      if (cx === null) continue;
      const type = pick(def.obstacleTypes);
      const o = OBSTACLES[type];
      obstacles.push({ type, x: cx, y: r.y, w: o.w, h: o.h, dead: false, deadAt: 0 });
      if (rng() < 0.55) {
        for (let j = 0; j < 4; j++) {
          pickups.push({ kind: 'gift', x: cx - 60 + j * 40, y: r.y - o.h - 45 - Math.sin(((j + 0.5) / 4) * Math.PI) * 45, c: Math.floor(rng() * 5) });
        }
      }
    }
    if (rng() < 0.7) {
      const cx = place(95);
      if (cx !== null) {
        const n = 3 + Math.floor(rng() * 3);
        for (let j = 0; j < n; j++) pickups.push({ kind: 'gift', x: cx - (n - 1) * 18 + j * 36, y: r.y - 28, c: Math.floor(rng() * 5) });
      }
    }
    if (i > 0 && def.flyerDensity > 0) {
      const nF = Math.floor((r.w / 1000) * def.flyerDensity + rng() * 0.8);
      const types = ny && idx >= 2 && !def.flyerTypes.includes('firework') ? [...def.flyerTypes, 'firework'] : def.flyerTypes;
      for (let k = 0; k < nF; k++) {
        const type = pick(types);
        const fy = type === 'firework' ? r.y - R(30, 46) : r.y - R(100, 170);
        // spawn further ahead so it reaches the roof around the time Santa does
        const lead = (FLYERS[type].vx / def.speed) * (r.x + r.w / 2);
        flyers.push({ type, x0: R(r.x + 100, r.x + r.w) + lead * 0.9, y0: fy, ph: rng() * 6, dead: false, deadAt: 0, w: FLYERS[type].w, h: FLYERS[type].h, vx: FLYERS[type].vx });
      }
    }
  });

  // Power-ups along the route
  let px = R(900, 1300);
  while (px < finishX - 400) {
    const r = roofs.find((q) => q.x <= px && px <= q.x + q.w) || roofs.find((q) => q.x > px);
    const py = (r ? r.y : 400) - R(75, 150);
    const trap = idx >= 3 && rng() < def.trapChance;
    const type = trap
      ? pick(TRAPS)
      : weighted(rng, GROUND_POWERUPS, (k) => POWERUPS[k].weight * (ny && (k === 'champagne' || k === 'flouri') ? 2.5 : 1) * (idx === 0 && (k === 'rudolph' || k === 'champagne') ? 0.3 : 1));
    pickups.push({ kind: 'power', type, x: px, y: py });
    px += R(def.powerEvery[0], def.powerEvery[1]);
  }

  obstacles.sort((a, b) => a.x - b.x);
  chimneys.sort((a, b) => a.x - b.x);
  pickups.sort((a, b) => a.x - b.x);
  return { roofs, obstacles, pickups, flyers, chimneys, finishX, finishY: fin.y };
}

// ---------------------------------------------------------------------------
// Game
// ---------------------------------------------------------------------------
export class Game {
  constructor(canvas, sfx, hooks) {
    this.c = canvas;
    this.ctx = canvas.getContext('2d');
    this.sfx = sfx;
    this.hooks = hooks;
    this.ny = false;
    this.legend = false;
    this.assist = false;
    this.time = 0;
    this.holding = false;
    this.state = 'demo';
    this.run = null;
    this.snow = Array.from({ length: 90 }, () => ({ x: Math.random() * 1200, y: Math.random() * VIEW_H, r: 1 + Math.random() * 2.2, s: 20 + Math.random() * 45, d: Math.random() * 6 }));
    this.stars = Array.from({ length: 120 }, () => ({ x: Math.random(), y: Math.random() * 0.62, r: Math.random() * 1.4 + 0.3, p: Math.random() * 6 }));
    this.fw = [];
    this.fwT = 0;
    this.demoIdx = Math.floor(Math.random() * GROUND_COUNT);
    this.resize();
    addEventListener('resize', () => this.resize());
    this.last = performance.now();
    this.startDemo();
    requestAnimationFrame(this.frame);
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = this.c.clientWidth || innerWidth;
    const ch = this.c.clientHeight || innerHeight;
    this.c.width = Math.round(cw * dpr);
    this.c.height = Math.round(ch * dpr);
    this.dpr = dpr;
    this.viewW = clamp((VIEW_H * cw) / ch, cw < ch ? 480 : 600, 1200);
    this.scale = Math.min(cw / this.viewW, ch / VIEW_H);
    this.ox = (cw - this.viewW * this.scale) / 2;
    this.oy = (ch - VIEW_H * this.scale) / 2;
  }

  setLegend(v) {
    this.legend = !!v;
  }

  toggleAssist() {
    this.assist = !this.assist;
    if (this.assist && this.run) this.run.assisted = true;
    this.sfx.play(this.assist ? 'power' : 'trap');
    return this.assist;
  }

  setNewYear(ny) {
    this.ny = ny;
    if (this.state === 'demo') this.startDemo();
  }

  // ---- lifecycle ----------------------------------------------------------
  startDemo() {
    this.run = null;
    this.demoIdx = (this.demoIdx + 1) % GROUND_COUNT;
    this.loadLevel(this.demoIdx);
    this.state = 'demo';
    this.effects.rudolph = Infinity;
  }

  newRun({ startLevel = 0, practice = false, endless = false } = {}) {
    this.run = { score: 0, lives: endless ? MAX_LIVES : 3, practice, startLevel, maxLevel: startLevel, endless, assisted: this.assist, wall: 0, lost: 0, pauses: 0, untrusted: 0 };
    if (endless) this.loadLevel(LEVELS.length - 1, nightDef());
    else this.loadLevel(startLevel);
    this.state = 'playing';
    if (endless) this.hint = { text: t('nightIntro'), t: 5 };
    else this.hint = this.L.flight ? { text: t('hintFlight'), t: 5 } : { text: t('hintControls'), t: 4 };
  }

  loadLevel(idx, def = LEVELS[idx]) {
    this.levelIdx = idx;
    this.def = def;
    this.L = def.endless ? genNight(def, this.ny) : def.flight ? genFlight(def, idx, this.ny) : genLevel(def, idx, this.ny);
    const r0 = this.L.flight ? { y: 230 } : this.L.roofs[0];
    this.s = { x: 0, y: r0.y, px: 0, py: r0.y, vy: 0, onGround: true, jumps: 0, coyote: 0, buffer: 0, glide: 0, gliding: false, invuln: 0, scale: 1, rocket: false };
    this.effects = {};
    this.sack = START_GIFTS;
    this.parts = [];
    this.floaters = [];
    this.toast = null;
    this.hint = null;
    this.levelTime = 0;
    this.shake = 0;
    this.clearT = 0;
    this.clearFired = false;
    this.chimneyHinted = idx !== 0;
    this.stats = { delivered: 0, chimneys: (this.L.chimneys || this.L.targets).length, gifts: 0, stomps: 0 };
    this.camX = this.s.x - this.viewW * 0.26;
    if (this.L.flight) this.flyLoad();
    if (this.run) this.run.maxLevel = Math.max(this.run.maxLevel, idx);
  }

  nextLevel() {
    if (this.levelIdx + 1 < LEVELS.length) {
      this.loadLevel(this.levelIdx + 1);
      this.state = 'playing';
      return true;
    }
    return false;
  }

  pause() {
    if (this.state === 'playing' || this.state === 'clearing') {
      this.prevState = this.state;
      this.state = 'paused';
      if (this.run) this.run.pauses++;
      return true;
    }
    return false;
  }

  resume() {
    if (this.state === 'paused') this.state = this.prevState || 'playing';
    this.holding = false;
  }

  // Signs of an automated player: '' (none), 'input', 'slow' or 'pauses'. Such a run is
  // still submitted, but the server puts it on the bots board.
  // The frame loop caps a frame at 50 ms of game time, so a browser that draws only a few
  // frames a second plays in slow motion; that and pause-and-think are how automated
  // players get through. A slow phone loses a little time too, hence the generous limits.
  suspect() {
    const r = this.run;
    if (r.untrusted > 0) return 'input';
    if (r.lost > 15 && r.lost > r.wall * 0.3) return 'slow';
    if (r.pauses > 12 + Math.floor(r.wall / 60)) return 'pauses';
    return '';
  }

  // A press that a script dispatched rather than a finger or a key.
  untrustedInput() {
    if (this.run && this.state === 'playing') this.run.untrusted++;
  }

  result(won) {
    return {
      won,
      score: Math.floor(this.run.score),
      level: this.run.endless ? this.L.gen.wave : this.levelIdx + 1,
      practice: this.run.practice,
      startLevel: this.run.startLevel,
      endless: !!this.run.endless,
      assisted: !!(this.run.assisted || this.assist),
      flag: this.suspect(),
    };
  }

  // ---- input --------------------------------------------------------------
  press() {
    this.holding = true;
    if (this.state !== 'playing') return;
    if (this.L.flight) {
      this.flyPress();
      return;
    }
    const s = this.s;
    if (s.rocket) return;
    if (s.onGround || s.coyote > 0) this.jump(JUMP_V, 1);
    else if (s.jumps < 2) this.jump(DJUMP_V, 2);
    else s.buffer = 0.13;
  }

  release() {
    this.holding = false;
    const s = this.s;
    if (this.L && this.L.flight) return;
    if (this.state === 'playing' && s && !s.rocket && s.vy < -380) s.vy *= 0.6;
  }

  jump(v, n) {
    const s = this.s;
    s.vy = -v;
    s.onGround = false;
    s.coyote = 0;
    s.jumps = n;
    s.glide = 0;
    this.sfx.play(n === 1 ? 'jump' : 'djump');
    for (let i = 0; i < 6; i++) this.puff(s.x + (Math.random() - 0.5) * 20, s.y, '#ffffff', 0.4);
  }

  // ---- update -------------------------------------------------------------
  frame = (now) => {
    let dt = (now - this.last) / 1000;
    this.last = now;
    const real = Math.min(Math.max(dt, 0), 1);
    if (dt > 0.05) dt = 0.05;
    if (dt < 0) dt = 0;
    if (this.state === 'playing' && this.run) {
      this.run.wall += real;
      this.run.lost += real - dt;
    }
    this.time += dt;
    try {
      this.update(dt);
      this.render();
    } catch (err) {
      console.error(err);
    }
    requestAnimationFrame(this.frame);
  };

  update(dt) {
    this.updateAmbient(dt);
    if (this.state === 'dying') {
      this.dieT += dt;
      this.s.vy += GRAV * dt;
      this.s.y += this.s.vy * dt;
      this.updateParticles(dt);
      if (this.dieT > 1.3) {
        this.state = 'over';
        this.hooks.onGameOver?.(this.result(false));
      }
      return;
    }
    if (!(this.state === 'playing' || this.state === 'demo' || this.state === 'clearing')) return;

    for (const k in this.effects) {
      const v = this.effects[k];
      if (v === Infinity || v === -1) continue;
      this.effects[k] = v - dt;
      if (this.effects[k] <= 0) {
        delete this.effects[k];
        this.onEffectEnd(k);
      }
    }
    if (this.toast && (this.toast.t -= dt) <= 0) this.toast = null;
    if (this.hint && (this.hint.t -= dt) <= 0) this.hint = null;

    const gdt = dt * (this.effects.mistletoe ? 0.55 : 1);
    this.levelTime += gdt;
    const steps = Math.max(1, Math.ceil(gdt / (1 / 120)));
    const h = gdt / steps;
    for (let i = 0; i < steps; i++) {
      this.step(h);
      if (!(this.state === 'playing' || this.state === 'demo' || this.state === 'clearing')) break;
    }
    this.camX = this.s.x - this.viewW * 0.26;
    this.updateParticles(gdt);
    this.shake = Math.max(0, this.shake - dt * 30);
    if (this.s.invuln > 0) this.s.invuln -= dt;
  }

  speed() {
    const e = this.effects;
    let v = this.def.speed;
    if (e.freddo) v *= 1.3;
    if (e.mrsclaus) v *= 1.65;
    if (e.pethera) v *= 0.72;
    if (e.champagne) v *= 1.15;
    return v;
  }

  mult() {
    const e = this.effects;
    return (e.freddo ? 2 : 1) * (e.flouri ? 3 : 1) * (e.pethera ? 0.5 : 1);
  }

  invincible() {
    const e = this.effects;
    return this.state === 'demo' || this.assist || !!(e.tsipouro || e.mrsclaus || e.souvlaki || e.rudolph || e.champagne);
  }

  supportAt(x, hw) {
    let best = null;
    for (const r of this.L.roofs) {
      if (r.x > x + hw) break;
      if (r.x < x + hw * 0.6 && x - hw * 0.6 < r.x + r.w) {
        if (!best || r.y < best.y) best = r;
      }
    }
    return best;
  }

  step(dt) {
    if (this.L.flight) {
      this.flyStep(dt);
      return;
    }
    const s = this.s;
    const L = this.L;
    const e = this.effects;
    let speed = this.speed();
    if (this.state === 'clearing') {
      this.clearT += dt;
      speed *= Math.max(0, 1 - this.clearT / 1.0);
      if (this.clearT > 1.4 && !this.clearFired) {
        this.clearFired = true;
        this.finishLevel();
        return;
      }
    }
    s.px = s.x;
    s.py = s.y;
    const targetScale = e.souvlaki ? 1.55 : 1;
    s.scale += (targetScale - s.scale) * Math.min(1, dt * 8);
    const hw = HW * s.scale;

    if (e.rudolph && !s.rocket) this.autopilot(speed, hw);

    // horizontal movement with wall checks
    let nx = s.x + speed * dt;
    for (const r of L.roofs) {
      if (r.x > nx + hw + 2) break;
      if (s.x + hw <= r.x + 0.01 && nx + hw > r.x && s.y > r.y + 1) {
        if (s.onGround && s.y - r.y <= 24) s.y = r.y;
        else if (!s.rocket) nx = r.x - hw;
      }
    }
    s.x = nx;

    // vertical movement
    if (s.rocket) {
      s.vy = 0;
      s.y += (ROCKET_Y - s.y) * Math.min(1, dt * 3);
      s.onGround = false;
      if (Math.random() < 0.6) this.parts.push({ x: s.x - 10, y: s.y + 6, vx: -120 - Math.random() * 80, vy: 60 + Math.random() * 80, life: 0.5, max: 0.5, color: '#fff6c8', size: 3, g: 0 });
    } else {
      const g = GRAV * (e.ouzo ? 0.5 : 1);
      s.vy += g * dt;
      s.gliding = false;
      if (this.holding && s.vy > 0 && !s.onGround && s.glide < GLIDE_MAX && this.state === 'playing') {
        if (s.vy > GLIDE_VY) s.vy = GLIDE_VY;
        s.glide += dt;
        s.gliding = true;
      }
      if (s.vy > 1400) s.vy = 1400;
      s.y += s.vy * dt;
    }
    if (s.coyote > 0) s.coyote -= dt;
    if (s.buffer > 0) s.buffer -= dt;

    const sup = this.supportAt(s.x, hw);
    if (s.onGround) {
      if (!sup || sup.y > s.y + 1.5) {
        s.onGround = false;
        s.coyote = 0.1;
      } else {
        s.y = sup.y;
        s.vy = 0;
      }
    }
    if (!s.onGround && !s.rocket && sup && s.vy >= 0 && s.py <= sup.y + 0.5 && s.y >= sup.y) {
      s.y = sup.y;
      s.vy = 0;
      s.onGround = true;
      s.jumps = 0;
      s.glide = 0;
      for (let i = 0; i < 4; i++) this.puff(s.x + (Math.random() - 0.5) * 24, s.y, '#ffffff', 0.35);
      if (s.buffer > 0 && this.state === 'playing') {
        s.buffer = 0;
        this.jump(JUMP_V, 1);
      }
    }

    // Rudolph never lets you fall
    if (e.rudolph && !s.onGround && s.vy > 0 && s.y > 505) {
      s.vy = -JUMP_V * 1.05;
      s.jumps = 1;
    }
    if (s.y > VIEW_H + 140) {
      this.fall();
      return;
    }

    this.collide(hw);
    if (!(this.state === 'playing' || this.state === 'demo' || this.state === 'clearing')) return;

    // chimneys: crossing above a chimney delivers a gift
    for (const c of L.chimneys) {
      if (c.crossed) continue;
      if (c.x > s.x + 600) break;
      if (!this.chimneyHinted && this.state === 'playing' && c.x - s.x < 520 && c.x > s.x) {
        this.chimneyHinted = true;
        this.hint = { text: t('hintChimney'), t: 3 };
      }
      if (s.px < c.x && s.x >= c.x) {
        c.crossed = true;
        const ctop = c.y - 46;
        if (s.y <= ctop + 8) {
          if (this.sack > 0) {
            this.sack--;
            c.done = true;
            this.stats.delivered++;
            this.addScore(100, c.x, ctop - 30);
            this.sfx.play('deliver');
            this.parts.push({ x: s.x, y: s.y - 20, vx: 0, vy: 0, life: 0.5, max: 0.5, kind: 'gift', tx: c.x, ty: ctop, g: 0 });
            for (let i = 0; i < 10; i++) this.parts.push({ x: c.x, y: ctop, vx: (Math.random() - 0.5) * 200, vy: -Math.random() * 260, life: 0.8, max: 0.8, color: LIGHT_COLORS[i % 5], size: 3, g: 600 });
          } else if (this.state === 'playing') {
            this.floaters.push({ x: c.x, y: ctop - 30, text: t('emptySack'), color: '#ffb3b3', t: 1.2 });
          }
        }
      }
    }

    // finish line
    if (s.x >= L.finishX) {
      if (this.state === 'playing') {
        this.state = 'clearing';
        this.clearT = 0;
        this.sfx.play('clear');
        for (let i = 0; i < 40; i++) this.parts.push({ x: L.finishX, y: L.finishY - 140, vx: (Math.random() - 0.5) * 500, vy: -Math.random() * 400, life: 1.2, max: 1.2, color: LIGHT_COLORS[i % 5], size: 4, g: 500 });
      } else if (this.state === 'demo' && s.x > L.finishX + 200) {
        this.startDemo();
      }
    }

    // distance points
    if (this.run && this.state === 'playing') this.run.score += ((speed * dt) / 10) * this.mult();
  }

  autopilot(speed, hw) {
    const s = this.s;
    if (s.onGround) {
      const look = hw + 30 + speed * 0.1;
      const ahead = this.supportAt(s.x + look, hw);
      if (!ahead || ahead.y < s.y - 20) {
        this.autoJump(JUMP_V, 1);
        return;
      }
      for (const o of this.L.obstacles) {
        if (o.dead) continue;
        const d = o.x - o.w / 2 - (s.x + hw);
        if (d > 0 && d < speed * 0.22 && this.state === 'demo') {
          this.autoJump(JUMP_V, 1);
          return;
        }
        if (d > speed) break;
      }
    } else if (s.jumps === 1 && s.vy > 120) {
      const below = this.supportAt(s.x + speed * 0.15, hw);
      if (!below || below.y < s.y - 10) this.autoJump(DJUMP_V, 2);
    }
  }

  autoJump(v, n) {
    const s = this.s;
    s.vy = -v;
    s.onGround = false;
    s.jumps = n;
    s.glide = 0;
    if (this.state !== 'demo') this.sfx.play(n === 1 ? 'jump' : 'djump');
  }

  collide(hw) {
    const s = this.s;
    const L = this.L;
    const top = s.y - SH * s.scale + 8;
    const bot = s.y;
    const left = s.x - hw + 2;
    const right = s.x + hw - 2;
    for (const o of L.obstacles) {
      if (o.x - o.w > right + 10) break;
      if (o.dead) continue;
      const ol = o.x - o.w / 2 + 4, or = o.x + o.w / 2 - 4, ot = o.y - o.h + 4, ob = o.y;
      if (right < ol || left > or || bot < ot || top > ob) continue;
      this.hitThing(o, ot);
      if (this.state === 'dying') return;
    }
    for (const f of L.flyers) {
      if (f.dead) continue;
      const fx = f.x0 - f.vx * this.levelTime;
      if (Math.abs(fx - s.x) > 80) continue;
      const fy = f.type === 'firework' ? f.y0 : f.y0 + Math.sin(this.levelTime * 3 + f.ph) * 14;
      const fl = fx - f.w / 2 + 3, fr = fx + f.w / 2 - 3, ft = fy - f.h / 2 + 2, fb = fy + f.h / 2;
      if (right < fl || left > fr || bot < ft || top > fb) continue;
      f.fx = fx;
      this.hitThing(f, ft, fx);
      if (this.state === 'dying') return;
    }
    // pickups
    const cy = s.y - 30 * s.scale;
    const magnet = this.effects.rakomelo;
    for (const p of L.pickups) {
      if (p.x > s.x + (magnet ? 320 : 60)) break;
      if (p.taken) continue;
      if (p.x < s.x - 320) continue;
      if (magnet && p.kind === 'gift') {
        const dx = s.x - p.x, dy = cy - p.y;
        if (dx * dx + dy * dy < 300 * 300) {
          p.x += dx * 0.12;
          p.y += dy * 0.12;
        }
      }
      if (Math.abs(p.x - s.x) < 22 * s.scale + 12 && Math.abs(p.y - cy) < 34 * s.scale + 6) {
        p.taken = true;
        if (p.kind === 'gift') {
          this.sack++;
          this.stats.gifts++;
          this.addScore(10, p.x, p.y, false, true);
          this.sfx.play('gift');
          this.puff(p.x, p.y, '#ffd54f', 0.4);
        } else {
          this.applyPower(p.type, p.x, p.y);
        }
      }
    }
  }

  hitThing(o, otop, fx) {
    const s = this.s;
    const x = fx ?? o.x;
    if (s.vy > 0 && s.py <= otop + 14 && !s.rocket) {
      o.dead = true;
      o.deadAt = this.levelTime;
      s.vy = -640;
      s.jumps = 1;
      s.glide = 0;
      this.stats.stomps++;
      this.addScore(50, x, otop - 10);
      this.sfx.play('stomp');
      for (let i = 0; i < 8; i++) this.puff(x, otop, '#ffffff', 0.5);
      return;
    }
    if (this.invincible()) {
      o.dead = true;
      o.deadAt = this.levelTime;
      if (this.state !== 'demo') {
        this.addScore(50, x, otop - 10);
        this.sfx.play('smash');
        this.shake = 6;
      }
      for (let i = 0; i < 12; i++) this.parts.push({ x, y: otop + 10, vx: (Math.random() - 0.3) * 500, vy: -Math.random() * 400, life: 0.8, max: 0.8, color: '#cfd8dc', size: 4, g: 1200 });
      return;
    }
    if (this.effects.kourabies) {
      delete this.effects.kourabies;
      o.dead = true;
      o.deadAt = this.levelTime;
      s.invuln = 1;
      this.sfx.play('shield');
      for (let i = 0; i < 30; i++) this.parts.push({ x: s.x, y: s.y - 30, vx: (Math.random() - 0.5) * 400, vy: (Math.random() - 0.7) * 400, life: 0.9, max: 0.9, color: '#ffffff', size: 2.5, g: 300 });
      return;
    }
    if (s.invuln > 0) return;
    o.dead = true;
    o.deadAt = this.levelTime;
    this.hurt();
  }

  hurt() {
    const s = this.s;
    this.run.lives--;
    s.invuln = 2;
    s.vy = -450;
    s.onGround = false;
    this.shake = 12;
    this.sfx.play('hurt');
    this.floaters.push({ x: s.x, y: s.y - 70, text: '−1 ❤', color: '#ff6b81', t: 1.2 });
    if (this.run.lives <= 0) this.die();
  }

  fall() {
    if (this.state === 'demo') {
      this.respawn();
      return;
    }
    if (this.state === 'clearing' || this.assist) {
      this.respawn();
      return;
    }
    this.run.lives--;
    this.sfx.play('hurt');
    this.shake = 10;
    if (this.run.lives <= 0) {
      this.die();
      return;
    }
    this.respawn();
  }

  respawn() {
    const s = this.s;
    const r = this.L.roofs.find((q) => q.x + q.w > s.x + 320) || this.L.roofs[this.L.roofs.length - 1];
    s.x = Math.max(s.x, r.x + 40);
    s.y = r.y - 220;
    s.vy = 0;
    s.onGround = false;
    s.jumps = 1;
    s.invuln = 2.2;
    s.rocket = false;
    // clear nearby obstacles so the respawn is fair
    for (const o of this.L.obstacles) if (Math.abs(o.x - s.x) < 160) { o.dead = true; o.deadAt = -10; }
  }

  die() {
    this.state = 'dying';
    this.dieT = 0;
    this.s.vy = -700;
    this.s.rocket = false;
    this.sfx.play('over');
  }

  finishLevel() {
    const st = this.stats;
    const clearBonus = 500 * (this.levelIdx + 1);
    const perfect = st.chimneys > 0 && st.delivered >= st.chimneys ? 1000 : 0;
    const leftover = this.sack * 5;
    this.run.score += clearBonus + perfect + leftover;
    this.state = 'levelclear';
    this.hooks.onLevelClear?.({
      idx: this.levelIdx,
      delivered: st.delivered,
      chimneys: st.chimneys,
      clearBonus,
      perfect,
      leftover,
      lives: this.run.lives,
      score: Math.floor(this.run.score),
      last: this.levelIdx === LEVELS.length - 1,
      practice: this.run.practice,
    });
  }

  addScore(base, x, y, raw = false, quiet = false) {
    if (!this.run || this.state === 'demo') return;
    const m = raw ? 1 : this.mult();
    const v = base * m;
    this.run.score = Math.max(0, this.run.score + v);
    if (!quiet || m > 1) this.floaters.push({ x, y, text: (v >= 0 ? '+' : '') + Math.round(v), color: m > 1 ? '#ffd54f' : '#ffffff', t: 1 });
  }

  applyPower(type, x, y) {
    const def = POWERUPS[type];
    const e = this.effects;
    const s = this.s;
    switch (type) {
      case 'melomakarono':
        if (this.run.lives < MAX_LIVES) {
          this.run.lives++;
          this.floaters.push({ x, y: y - 20, text: '+1 ❤', color: '#ff8fa3', t: 1.3 });
        } else this.addScore(500, x, y, true);
        break;
      case 'bonus':
        this.addScore(1000, x, y, true);
        break;
      case 'sano':
        if (this.run.lives < MAX_LIVES) {
          this.run.lives++;
          this.floaters.push({ x, y: y - 20, text: '+1 🦌', color: '#ffd08a', t: 1.3 });
        } else this.addScore(500, x, y, true);
        break;
      case 'vegglaiko':
        this.flyClearScreen();
        break;
      case 'logariasmos':
        this.run.score = Math.max(0, this.run.score - 300);
        this.floaters.push({ x, y: y - 20, text: '−300', color: '#ff5252', t: 1.3 });
        this.shake = 6;
        break;
      case 'kourabies':
        e.kourabies = -1;
        break;
      case 'champagne':
        e.champagne = def.dur;
        s.rocket = true;
        s.onGround = false;
        for (let i = 0; i < 14; i++) this.L.pickups.push({ kind: 'gift', x: s.x + 220 + i * 70, y: ROCKET_Y - 25 + Math.sin(i * 0.8) * 22, c: i % 5 });
        this.L.pickups.sort((a, b) => a.x - b.x);
        this.sfx.play('firework');
        break;
      default:
        e[type] = Math.max(e[type] || 0, def.dur); // picking it up again never shortens it
    }
    this.sfx.play(def.good ? 'power' : 'trap');
    this.toast = { type, t: 2.8, good: def.good };
    const col = def.good ? '#ffd54f' : '#ff5252';
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      this.parts.push({ x, y, vx: Math.cos(a) * 220, vy: Math.sin(a) * 220, life: 0.6, max: 0.6, color: col, size: 3, g: 0 });
    }
  }

  onEffectEnd(k) {
    const s = this.s;
    if (k === 'champagne') {
      s.rocket = false;
      s.vy = 0;
      s.jumps = 1;
      s.invuln = Math.max(s.invuln, 1.2);
    }
  }

  puff(x, y, color, life) {
    this.parts.push({ x, y, vx: (Math.random() - 0.5) * 80, vy: -Math.random() * 60, life, max: life, color, size: 2 + Math.random() * 2, g: 0 });
  }

  updateParticles(dt) {
    const s = this.s;
    for (const p of this.parts) {
      p.life -= dt;
      if (p.kind === 'bagfly') {
        p.tx = s.x - 22;
        p.ty = s.y - 18;
        p.x += (p.tx - p.x) * Math.min(1, dt * 12);
        p.y += (p.ty - p.y) * Math.min(1, dt * 12);
        continue;
      }
      if (p.kind === 'gift') {
        const k = 1 - p.life / p.max;
        p.x = p.x + (p.tx - p.x) * Math.min(1, k * 0.4 + dt * 8);
        p.y = p.y + (p.ty - p.y) * Math.min(1, k * 0.4 + dt * 8);
        continue;
      }
      p.vy += (p.g || 0) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.parts = this.parts.filter((p) => p.life > 0);
    for (const f of this.floaters) {
      f.t -= dt;
      f.y -= 45 * dt;
    }
    this.floaters = this.floaters.filter((f) => f.t > 0);
    // effect particles
    if (this.state === 'playing' || this.state === 'demo') {
      if (this.effects.mrsclaus && Math.random() < 0.3) this.parts.push({ x: s.x - 10, y: s.y - 40, vx: -80, vy: -60, life: 1, max: 1, kind: 'heart', size: 10, g: 0 });
      if (this.effects.kourabies && Math.random() < 0.3) this.parts.push({ x: s.x + (Math.random() - 0.5) * 40, y: s.y - Math.random() * 60, vx: -60, vy: 30, life: 0.7, max: 0.7, color: '#ffffff', size: 2, g: 0 });
      if (this.effects.tsipouro && Math.random() < 0.05) this.parts.push({ x: s.x + 8, y: s.y - 60, vx: 10, vy: -40, life: 1.2, max: 1.2, kind: 'bubble', size: 5, g: 0 });
    }
  }

  updateAmbient(dt) {
    for (const f of this.snow) {
      f.y += f.s * dt;
      f.x += Math.sin(this.time + f.d) * 12 * dt - (this.state === 'playing' ? 40 : 15) * dt;
      if (f.y > VIEW_H + 5) { f.y = -5; f.x = Math.random() * this.viewW; }
      if (f.x < -5) f.x += this.viewW + 10;
    }
    if (this.ny) {
      this.fwT -= dt;
      if (this.fwT <= 0) {
        this.fwT = 0.5 + Math.random() * 1.1;
        const x = 60 + Math.random() * (this.viewW - 120);
        const y = 50 + Math.random() * 170;
        const col = LIGHT_COLORS[Math.floor(Math.random() * LIGHT_COLORS.length)];
        const n = 36;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2;
          const sp = 90 + Math.random() * 60;
          this.fw.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1.4, color: col });
        }
      }
    }
    for (const p of this.fw) {
      p.life -= dt;
      p.vy += 60 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.985;
      p.vy *= 0.985;
    }
    this.fw = this.fw.filter((p) => p.life > 0);
  }

  // ---- render -------------------------------------------------------------
  render() {
    const ctx = this.ctx;
    const d = this.dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#19162e';
    ctx.fillRect(0, 0, this.c.width, this.c.height);
    ctx.setTransform(d * this.scale, 0, 0, d * this.scale, d * this.ox, d * this.oy);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, this.viewW, VIEW_H);
    ctx.clip();

    const th = this.def.theme;
    this.drawSky(ctx, th);
    ctx.save();
    if (this.shake > 0) ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    if (this.effects.tsipouro) {
      const a = Math.sin(this.time * 2.2) * 0.03;
      ctx.translate(this.viewW / 2, VIEW_H / 2);
      ctx.rotate(a);
      ctx.scale(1.04, 1.04);
      ctx.translate(-this.viewW / 2, -VIEW_H / 2);
    }
    if (this.L.flight) this.flyDrawBack(ctx, th);
    else {
      this.drawFar(ctx, th);
      this.drawMid(ctx, th);
    }
    ctx.save();
    ctx.translate(-Math.round(this.camX), 0);
    if (this.L.flight) this.flyDrawWorld(ctx, th);
    else this.drawWorld(ctx, th);
    ctx.restore();
    ctx.restore();
    this.drawSnow(ctx);

    if (this.effects.mistletoe) {
      const g = ctx.createRadialGradient(this.viewW / 2, VIEW_H / 2, VIEW_H * 0.3, this.viewW / 2, VIEW_H / 2, this.viewW * 0.7);
      g.addColorStop(0, 'rgba(255,120,180,0)');
      g.addColorStop(1, 'rgba(255,90,160,0.35)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, this.viewW, VIEW_H);
    }
    if (this.effects.pethera) {
      ctx.fillStyle = 'rgba(60,60,60,0.25)';
      ctx.fillRect(0, 0, this.viewW, VIEW_H);
    }
    if (this.state !== 'demo') this.drawHUD(ctx);
    ctx.restore();
  }

  drawSky(ctx, th) {
    const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    g.addColorStop(0, th.sky[0]);
    g.addColorStop(1, th.sky[1]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.viewW, VIEW_H);
    for (const s of this.stars) {
      const a = 0.4 + 0.6 * Math.abs(Math.sin(this.time * 1.5 + s.p));
      ctx.fillStyle = `rgba(255,255,255,${a})`;
      ctx.fillRect(s.x * this.viewW, s.y * VIEW_H, s.r, s.r);
    }
    // moon
    const mx = this.viewW * 0.82, my = 82;
    const mg = ctx.createRadialGradient(mx, my, 10, mx, my, 90);
    mg.addColorStop(0, 'rgba(255,250,220,0.35)');
    mg.addColorStop(1, 'rgba(255,250,220,0)');
    ctx.fillStyle = mg;
    ctx.fillRect(mx - 90, my - 90, 180, 180);
    ctx.beginPath();
    ctx.arc(mx, my, 30, 0, Math.PI * 2);
    ctx.fillStyle = '#fff8dc';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(mx + 12, my - 6, 26, 0, Math.PI * 2);
    ctx.fillStyle = th.sky[0];
    ctx.globalAlpha = 0.25;
    ctx.fill();
    ctx.globalAlpha = 1;
    // fireworks
    for (const p of this.fw) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
    }
    ctx.globalAlpha = 1;
  }

  drawFar(ctx, th) {
    const p = 0.12;
    const off = this.camX * p;
    ctx.fillStyle = th.far;
    ctx.beginPath();
    ctx.moveTo(0, VIEW_H);
    for (let x = 0; x <= this.viewW + 20; x += 20) {
      const wx = x + off;
      ctx.lineTo(x, 395 - (Math.sin(wx * 0.004) * 30 + Math.sin(wx * 0.011) * 14 + 20));
    }
    ctx.lineTo(this.viewW, VIEW_H);
    ctx.closePath();
    ctx.fill();
    const spacing = 950;
    const k0 = Math.floor((off - 400) / spacing);
    for (let k = k0; k < k0 + 4; k++) {
      const lx = k * spacing + 640 - off;
      if (lx < -300 || lx > this.viewW + 300) continue;
      const wx = lx + off;
      const gy = 395 - (Math.sin(wx * 0.004) * 30 + Math.sin(wx * 0.011) * 14 + 20);
      this.drawLandmark(ctx, this.def.landmark, lx, gy, th);
    }
  }

  drawLandmark(ctx, type, x, gy, th) {
    ctx.save();
    ctx.translate(x, gy);
    const land = th.land;
    const dark = th.far;
    switch (type) {
      case 'parthenon': {
        ctx.fillStyle = dark;
        ctx.beginPath(); ctx.moveTo(-170, 10); ctx.quadraticCurveTo(-120, -70, -60, -78); ctx.lineTo(70, -80); ctx.quadraticCurveTo(140, -70, 180, 10); ctx.fill();
        const g = ctx.createRadialGradient(0, -110, 10, 0, -110, 120);
        g.addColorStop(0, 'rgba(255,214,140,0.35)'); g.addColorStop(1, 'rgba(255,214,140,0)');
        ctx.fillStyle = g; ctx.fillRect(-130, -230, 260, 180);
        ctx.fillStyle = land;
        ctx.fillRect(-62, -86, 124, 6);
        for (let i = 0; i < 9; i++) ctx.fillRect(-58 + i * 14, -122, 6, 36);
        ctx.fillRect(-64, -128, 128, 7);
        ctx.beginPath(); ctx.moveTo(-64, -128); ctx.lineTo(0, -146); ctx.lineTo(64, -128); ctx.fill();
        break;
      }
      case 'lycabettus': {
        ctx.fillStyle = dark;
        ctx.beginPath(); ctx.moveTo(-150, 10); ctx.quadraticCurveTo(-40, -150, -8, -165); ctx.lineTo(8, -165); ctx.quadraticCurveTo(40, -150, 150, 10); ctx.fill();
        ctx.fillStyle = land;
        ctx.fillRect(-10, -182, 20, 17);
        ctx.beginPath(); ctx.moveTo(-12, -182); ctx.lineTo(0, -192); ctx.lineTo(12, -182); ctx.fill();
        ctx.fillRect(-1, -200, 2, 8); ctx.fillRect(-4, -197, 8, 2);
        ctx.fillStyle = 'rgba(255,220,150,0.6)';
        for (let i = 0; i < 8; i++) ctx.fillRect(-60 + i * 15 + Math.sin(i) * 5, -40 - Math.abs(i - 4) * -8 - 30, 2, 2);
        break;
      }
      case 'whitetower': {
        const g = ctx.createRadialGradient(0, -80, 10, 0, -80, 110);
        g.addColorStop(0, 'rgba(255,240,200,0.3)'); g.addColorStop(1, 'rgba(255,240,200,0)');
        ctx.fillStyle = g; ctx.fillRect(-110, -200, 220, 200);
        ctx.fillStyle = land;
        ctx.fillRect(-32, -140, 64, 150);
        ctx.fillRect(-16, -162, 32, 24);
        for (let i = 0; i < 6; i++) ctx.fillRect(-32 + i * 12, -146, 7, 6);
        ctx.fillStyle = dark;
        for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) ctx.fillRect(-20 + c * 16, -120 + r * 30, 5, 9);
        break;
      }
      case 'port': {
        ctx.strokeStyle = land; ctx.lineWidth = 4;
        for (let i = 0; i < 2; i++) {
          const cx = -90 + i * 120;
          ctx.beginPath(); ctx.moveTo(cx, 10); ctx.lineTo(cx, -120); ctx.lineTo(cx + 80, -120); ctx.moveTo(cx - 30, -120); ctx.lineTo(cx, -120); ctx.moveTo(cx, -150); ctx.lineTo(cx, -120); ctx.stroke();
          ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(cx + 70, -120); ctx.lineTo(cx + 70, -70); ctx.stroke(); ctx.lineWidth = 4;
          ctx.fillStyle = '#ff4d4d'; ctx.fillRect(cx - 3, -156, 6, 6);
        }
        ctx.fillStyle = dark;
        ctx.beginPath(); ctx.moveTo(40, -10); ctx.lineTo(200, -10); ctx.lineTo(185, 10); ctx.lineTo(55, 10); ctx.fill();
        ctx.fillRect(90, -40, 60, 30); ctx.fillRect(110, -60, 18, 20);
        ctx.fillStyle = land;
        for (let i = 0; i < 6; i++) ctx.fillRect(96 + i * 9, -30, 4, 4);
        break;
      }
      case 'bridge': {
        ctx.strokeStyle = land; ctx.lineWidth = 1;
        ctx.fillStyle = land;
        ctx.fillRect(-260, -40, 520, 4);
        for (let i = 0; i < 4; i++) {
          const px = -195 + i * 130;
          ctx.fillRect(px - 3, -120, 6, 130);
          for (let c = 1; c <= 5; c++) {
            ctx.beginPath(); ctx.moveTo(px, -118 + c * 6); ctx.lineTo(px - c * 12, -38); ctx.moveTo(px, -118 + c * 6); ctx.lineTo(px + c * 12, -38); ctx.stroke();
          }
          ctx.fillStyle = '#ff4d4d'; ctx.fillRect(px - 2, -126, 4, 4); ctx.fillStyle = land;
        }
        break;
      }
      case 'castle': {
        ctx.fillStyle = dark;
        ctx.beginPath(); ctx.moveTo(-200, 10); ctx.quadraticCurveTo(-120, -110, 0, -120); ctx.quadraticCurveTo(120, -110, 200, 10); ctx.fill();
        ctx.fillStyle = land;
        ctx.fillRect(-110, -132, 220, 14);
        for (let i = 0; i < 12; i++) ctx.fillRect(-110 + i * 19, -140, 10, 8);
        ctx.fillRect(-30, -160, 36, 30);
        for (let i = 0; i < 4; i++) ctx.fillRect(-30 + i * 10, -166, 6, 6);
        break;
      }
      case 'windmill': {
        ctx.fillStyle = land;
        ctx.beginPath(); ctx.moveTo(-26, 10); ctx.lineTo(-20, -90); ctx.lineTo(20, -90); ctx.lineTo(26, 10); ctx.fill();
        ctx.fillStyle = '#5b3a29';
        ctx.beginPath(); ctx.moveTo(-24, -90); ctx.lineTo(0, -112); ctx.lineTo(24, -90); ctx.fill();
        ctx.fillStyle = '#2b5fa8'; ctx.fillRect(-7, -16, 14, 26);
        ctx.save(); ctx.translate(0, -96); ctx.rotate(this.time * 0.6);
        ctx.strokeStyle = land; ctx.lineWidth = 2;
        for (let i = 0; i < 6; i++) {
          ctx.rotate(Math.PI / 3);
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -62); ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.75)';
          ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(14, -24); ctx.lineTo(10, -60); ctx.lineTo(0, -62); ctx.fill();
        }
        ctx.restore();
        break;
      }
      case 'mountains': {
        const peaks = [[-220, 150], [-90, 210], [60, 170], [200, 130]];
        for (const [px, ph] of peaks) {
          ctx.fillStyle = dark;
          ctx.beginPath(); ctx.moveTo(px - 140, 10); ctx.lineTo(px, -ph); ctx.lineTo(px + 140, 10); ctx.fill();
          ctx.fillStyle = land;
          ctx.beginPath(); ctx.moveTo(px - 38, -ph + 38 * (ph / 140)); ctx.lineTo(px, -ph); ctx.lineTo(px + 38, -ph + 38 * (ph / 140));
          ctx.lineTo(px + 14, -ph + 30); ctx.lineTo(px, -ph + 44); ctx.lineTo(px - 16, -ph + 28); ctx.fill();
        }
        break;
      }
      case 'lighthouse': {
        ctx.save(); ctx.translate(0, -120);
        const a = Math.sin(this.time * 0.9) * 0.8;
        ctx.rotate(a);
        const g = ctx.createLinearGradient(0, 0, 260, 0);
        g.addColorStop(0, 'rgba(255,240,180,0.45)'); g.addColorStop(1, 'rgba(255,240,180,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(260, -40); ctx.lineTo(260, 40); ctx.fill();
        ctx.restore();
        ctx.fillStyle = dark;
        ctx.fillRect(-160, -6, 320, 16);
        ctx.fillStyle = land;
        ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(-12, -110); ctx.lineTo(12, -110); ctx.lineTo(18, 0); ctx.fill();
        ctx.fillStyle = '#ffe9a0'; ctx.fillRect(-9, -128, 18, 18);
        ctx.fillStyle = land; ctx.beginPath(); ctx.moveTo(-12, -128); ctx.lineTo(0, -140); ctx.lineTo(12, -128); ctx.fill();
        break;
      }
      case 'tree': {
        ctx.fillStyle = dark;
        ctx.fillRect(-200, -70, 120, 80);
        for (let i = 0; i < 8; i++) { ctx.fillStyle = land; ctx.globalAlpha = 0.4; ctx.fillRect(-195 + i * 15, -62, 5, 60); }
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#123d22';
        for (let i = 0; i < 5; i++) {
          const w = 90 - i * 16, y0 = -20 - i * 34;
          ctx.beginPath(); ctx.moveTo(-w, y0); ctx.lineTo(0, y0 - 60); ctx.lineTo(w, y0); ctx.fill();
        }
        for (let i = 0; i < 36; i++) {
          const yy = -30 - (i / 36) * 170;
          const ww = ((yy + 200) / 200) * 80;
          const xx = Math.sin(i * 2.4) * ww;
          ctx.fillStyle = LIGHT_COLORS[(i + Math.floor(this.time * 3)) % 5];
          ctx.fillRect(xx - 1.5, yy - 1.5, 3, 3);
        }
        ctx.fillStyle = '#ffd54f';
        this.star(ctx, 0, -230, 12);
        break;
      }
    }
    ctx.restore();
  }

  star(ctx, x, y, r) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const rr = i % 2 ? r * 0.45 : r;
      ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
  }

  drawMid(ctx, th) {
    const p = 0.4;
    const off = this.camX * p;
    const bw = 110;
    const first = Math.floor(off / bw) - 1;
    const n = Math.ceil(this.viewW / bw) + 3;
    for (let i = first; i < first + n; i++) {
      const h = 110 + hash(i) * 150;
      const x = i * bw - off;
      const w = bw - 8 - hash(i + 9) * 20;
      ctx.fillStyle = th.mid;
      ctx.fillRect(x, VIEW_H - h + 10, w, h);
      if (hash(i + 3) > 0.6) ctx.fillRect(x + w * 0.3, VIEW_H - h - 8, 6, 18);
      ctx.fillStyle = th.win;
      for (let r = 0; r < 6; r++) {
        for (let c = 0; c < 3; c++) {
          if (hash(i * 31 + r * 7 + c) > 0.72) {
            ctx.globalAlpha = 0.35;
            ctx.fillRect(x + 12 + c * 26, VIEW_H - h + 28 + r * 34, 10, 14);
          }
        }
      }
      ctx.globalAlpha = 1;
    }
  }

  drawWorld(ctx, th) {
    const L = this.L;
    const x0 = this.camX - 120;
    const x1 = this.camX + this.viewW + 120;
    for (const r of L.roofs) {
      if (r.x + r.w < x0 || r.x > x1) continue;
      this.drawRoof(ctx, r, th);
    }
    this.drawFinish(ctx);
    for (const c of L.chimneys) if (c.x > x0 && c.x < x1) this.drawChimney(ctx, c);
    for (const o of L.obstacles) {
      if (o.x < x0 || o.x > x1) continue;
      if (o.dead) {
        const k = (this.levelTime - o.deadAt) / 0.35;
        if (k >= 1 || k < 0) continue;
        ctx.save();
        ctx.globalAlpha = 1 - k;
        ctx.translate(o.x, o.y);
        ctx.scale(1 + k * 0.3, 1 - k * 0.8);
        ctx.translate(-o.x, -o.y);
        this.drawObstacle(ctx, o);
        ctx.restore();
      } else this.drawObstacle(ctx, o);
    }
    for (const p of L.pickups) {
      if (p.taken || p.x < x0 || p.x > x1) continue;
      const bob = Math.sin(this.time * 4 + p.x * 0.05) * 3;
      if (p.kind === 'gift') {
        const [c1, c2] = GIFT_COLORS[p.c % GIFT_COLORS.length];
        drawGift(ctx, p.x, p.y + bob, 20, c1, c2);
      } else this.drawPowerBubble(ctx, p.type, p.x, p.y + bob);
    }
    for (const f of L.flyers) {
      const fx = f.x0 - f.vx * this.levelTime;
      if (fx < x0 || fx > x1 + 800) continue;
      const fy = f.type === 'firework' ? f.y0 : f.y0 + Math.sin(this.levelTime * 3 + f.ph) * 14;
      if (f.dead) {
        const k = (this.levelTime - f.deadAt) / 0.4;
        if (k >= 1) continue;
        ctx.globalAlpha = 1 - k;
        this.drawFlyer(ctx, f, fx, fy + k * 60);
        ctx.globalAlpha = 1;
        continue;
      }
      if (fx > x1) {
        if (f.type === 'firework' && this.state === 'playing') this.drawWarning(ctx, this.camX + this.viewW - 22, fy);
        continue;
      }
      this.drawFlyer(ctx, f, fx, fy);
    }
    this.drawSanta(ctx);
    this.drawFx(ctx);
  }

  // particles & floating texts (shared by rooftop and flight levels)
  drawFx(ctx) {
    for (const p of this.parts) {
      const a = Math.max(0, p.life / p.max);
      ctx.globalAlpha = a;
      if (p.kind === 'gift') drawGift(ctx, p.x, p.y, 16);
      else if (p.kind === 'heart') drawHeart(ctx, p.x, p.y, p.size, '#ff4d88');
      else if (p.kind === 'deer') {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate((1 - a) * 4);
        this.flyDrawDeer(ctx, 0, 0, false, 0);
        ctx.restore();
      } else if (p.kind === 'bill') drawIcon(ctx, 'logariasmos', p.x, p.y, 10);
      else if (p.kind === 'bagfly') {
        const k = Math.max(0.15, a);
        ctx.save(); ctx.translate(p.x, p.y); ctx.scale(k, k); ctx.rotate((1 - a) * 6); ctx.translate(-p.x, -p.y);
        this.flyDrawHazard(ctx, { type: p.type, x: p.x, y: p.y, ph: 0, t: 0 });
        ctx.restore();
      }
      else if (p.kind === 'bubble') {
        ctx.strokeStyle = 'rgba(255,255,255,0.8)';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.font = 'bold 18px Manrope, system-ui, sans-serif';
    for (const f of this.floaters) {
      ctx.globalAlpha = Math.min(1, f.t * 1.5);
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillText(f.text, f.x + 1, f.y + 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  drawRoof(ctx, r, th) {
    ctx.fillStyle = r.color;
    ctx.fillRect(r.x, r.y, r.w, VIEW_H - r.y + 80);
    const rng = mulberry32(r.seed);
    const cols = Math.floor((r.w - 30) / 46);
    const rows = Math.ceil((VIEW_H - r.y) / 56) + 1;
    const light = th.light;
    for (let row = 0; row < rows; row++) {
      for (let c = 0; c < cols; c++) {
        const lit = rng() < 0.45;
        const wx = r.x + 22 + c * 46;
        if (wx < this.camX - 40 || wx > this.camX + this.viewW + 40) continue;
        const wy = r.y + 32 + row * 56;
        ctx.fillStyle = lit ? th.win : light ? '#2b5fa8' : 'rgba(0,0,0,0.35)';
        ctx.fillRect(wx, wy, 22, 30);
        if (lit) {
          ctx.fillStyle = 'rgba(0,0,0,0.15)';
          ctx.fillRect(wx + 10, wy, 2, 30);
        }
      }
    }
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(r.x, r.y + 4, r.w, 6);
    // snow cap
    ctx.fillStyle = '#f4f8ff';
    ctx.fillRect(r.x - 2, r.y - 4, r.w + 4, 7);
    for (let sx = r.x + 6; sx < r.x + r.w; sx += 34) {
      ctx.beginPath();
      ctx.arc(sx, r.y + 3, 4 + hash(sx) * 3, 0, Math.PI);
      ctx.fill();
    }
    // fairy lights
    if (r.lights) {
      let i = 0;
      const blink = Math.floor(this.time * 2);
      for (let lx = r.x + 12; lx < r.x + r.w - 6; lx += 26, i++) {
        if (lx < this.camX - 20 || lx > this.camX + this.viewW + 20) continue;
        const ly = r.y + 14 + Math.sin(i * 1.3) * 2;
        const col = LIGHT_COLORS[(i + blink) % LIGHT_COLORS.length];
        ctx.globalAlpha = 0.25;
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(lx, ly, 7, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.beginPath(); ctx.arc(lx, ly, 3, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  drawChimney(ctx, c) {
    const x = c.x - 18, y = c.y - 46;
    ctx.fillStyle = '#8a3b2e';
    ctx.fillRect(x, y, 36, 46);
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    for (let r = 0; r < 5; r++) for (let k = 0; k < 3; k++) ctx.fillRect(x + ((r % 2) * 6) + k * 12, y + 6 + r * 8, 10, 1.5);
    ctx.fillStyle = '#5e241b';
    ctx.fillRect(x - 4, y - 6, 44, 8);
    ctx.fillStyle = '#f4f8ff';
    ctx.fillRect(x - 4, y - 9, 44, 4);
    if (c.done) {
      for (let i = 0; i < 3; i++) {
        const k = (this.time * 0.6 + i / 3) % 1;
        ctx.globalAlpha = 0.5 * (1 - k);
        ctx.fillStyle = '#dfe6f0';
        ctx.beginPath(); ctx.arc(c.x + Math.sin(k * 6) * 6 - k * 20, y - 14 - k * 60, 6 + k * 12, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#7CFC9A';
      ctx.font = 'bold 16px Manrope, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('✓', c.x, y - 16);
    } else if (!c.crossed) {
      const b = Math.sin(this.time * 5) * 4;
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = '#ffd54f';
      ctx.beginPath(); ctx.moveTo(c.x - 8, y - 34 + b); ctx.lineTo(c.x + 8, y - 34 + b); ctx.lineTo(c.x, y - 22 + b); ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  drawFinish(ctx) {
    const x = this.L.finishX, y = this.L.finishY;
    if (x < this.camX - 300 || x > this.camX + this.viewW + 400) return;
    ctx.fillStyle = '#8d6e63';
    ctx.fillRect(x - 70, y - 160, 6, 160);
    ctx.fillRect(x + 64, y - 160, 6, 160);
    ctx.fillStyle = '#c62828';
    ctx.fillRect(x - 74, y - 170, 148, 40);
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 9; i++) ctx.fillRect(x - 74 + i * 16.5, y - 170, 8, 5);
    ctx.font = '800 16px Manrope, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(t('shiftOver'), x, y - 143);
    // sleigh + reindeer
    const sx = x + 180;
    ctx.fillStyle = '#b71c1c';
    ctx.beginPath(); ctx.moveTo(sx - 50, y - 50); ctx.lineTo(sx + 40, y - 50); ctx.quadraticCurveTo(sx + 50, y - 20, sx + 30, y - 14); ctx.lineTo(sx - 40, y - 14); ctx.quadraticCurveTo(sx - 60, y - 30, sx - 50, y - 50); ctx.fill();
    ctx.strokeStyle = '#ffd54f'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(sx - 55, y - 4); ctx.lineTo(sx + 50, y - 4); ctx.quadraticCurveTo(sx + 66, y - 4, sx + 62, y - 18); ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(sx - 30, y - 14); ctx.lineTo(sx - 30, y - 4); ctx.moveTo(sx + 20, y - 14); ctx.lineTo(sx + 20, y - 4); ctx.stroke();
    drawGift(ctx, sx - 25, y - 60, 22, '#43a047', '#ffd54f');
    drawGift(ctx, sx, y - 62, 26, '#1e88e5', '#fff');
    for (let i = 0; i < 2; i++) {
      const rx = sx + 110 + i * 70;
      ctx.fillStyle = '#8b5a2b';
      ctx.fillRect(rx - 22, y - 44, 44, 18);
      ctx.fillRect(rx - 20, y - 26, 5, 26); ctx.fillRect(rx + 14, y - 26, 5, 26);
      ctx.fillRect(rx + 16, y - 62, 10, 22);
      ctx.fillRect(rx + 16, y - 66, 18, 10);
      ctx.strokeStyle = '#d2b48c'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(rx + 20, y - 66); ctx.lineTo(rx + 14, y - 80); ctx.moveTo(rx + 24, y - 66); ctx.lineTo(rx + 30, y - 80); ctx.stroke();
      ctx.fillStyle = i === 1 ? '#ff2a2a' : '#3e2723';
      ctx.beginPath(); ctx.arc(rx + 35, y - 61, 3.5, 0, Math.PI * 2); ctx.fill();
    }
  }

  drawObstacle(ctx, o) {
    const x = o.x, y = o.y;
    switch (o.type) {
      case 'antenna': {
        ctx.strokeStyle = '#b0bec5';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 78); ctx.stroke();
        ctx.lineWidth = 2;
        [[-14, 14, -70], [-11, 11, -58], [-8, 8, -46]].forEach(([a, b, h]) => { ctx.beginPath(); ctx.moveTo(x + a, y + h); ctx.lineTo(x + b, y + h); ctx.stroke(); });
        ctx.beginPath(); ctx.moveTo(x - 10, y); ctx.lineTo(x, y - 18); ctx.lineTo(x + 10, y); ctx.stroke();
        break;
      }
      case 'heater': {
        // Greek solar water heater: tilted panel + tank
        ctx.fillStyle = '#90a4ae';
        ctx.fillRect(x - 30, y - 24, 4, 24); ctx.fillRect(x + 26, y - 40, 4, 40);
        ctx.fillStyle = '#eceff1';
        ctx.beginPath(); ctx.ellipse(x + 4, y - 46, 34, 9, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#cfd8dc';
        ctx.fillRect(x - 30, y - 48, 68, 6);
        ctx.fillStyle = '#1a3a6b';
        ctx.beginPath(); ctx.moveTo(x - 36, y - 6); ctx.lineTo(x + 30, y - 34); ctx.lineTo(x + 36, y - 24); ctx.lineTo(x - 30, y + 2); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(120,170,255,0.6)'; ctx.lineWidth = 1;
        for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.moveTo(x - 36 + i * 13, y - 6 - i * 5.6); ctx.lineTo(x - 30 + i * 13, y + 2 - i * 5.6); ctx.stroke(); }
        break;
      }
      case 'dish': {
        ctx.fillStyle = '#78909c';
        ctx.fillRect(x - 2, y - 24, 4, 24);
        ctx.fillRect(x - 10, y - 3, 20, 3);
        ctx.save(); ctx.translate(x, y - 30); ctx.rotate(-0.5);
        ctx.fillStyle = '#eceff1';
        ctx.beginPath(); ctx.ellipse(0, 0, 18, 12, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#b0bec5';
        ctx.beginPath(); ctx.ellipse(2, 0, 12, 8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#78909c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(16, -6); ctx.stroke();
        ctx.restore();
        break;
      }
      case 'cat': {
        ctx.fillStyle = '#15151c';
        ctx.beginPath(); ctx.ellipse(x, y - 10, 13, 10, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(x - 10, y - 22, 8, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(x - 17, y - 26); ctx.lineTo(x - 16, y - 34); ctx.lineTo(x - 11, y - 28); ctx.fill();
        ctx.beginPath(); ctx.moveTo(x - 9, y - 28); ctx.lineTo(x - 4, y - 34); ctx.lineTo(x - 4, y - 25); ctx.fill();
        ctx.strokeStyle = '#15151c'; ctx.lineWidth = 4;
        const tw = Math.sin(this.time * 4 + x) * 6;
        ctx.beginPath(); ctx.moveTo(x + 12, y - 8); ctx.quadraticCurveTo(x + 24, y - 16, x + 20 + tw * 0.3, y - 28 + tw); ctx.stroke();
        ctx.fillStyle = '#ffeb3b';
        ctx.beginPath(); ctx.ellipse(x - 13, y - 23, 2, 2.6, 0, 0, Math.PI * 2); ctx.ellipse(x - 7, y - 23, 2, 2.6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#c62828'; ctx.fillRect(x - 15, y - 16, 10, 3);
        break;
      }
      case 'snowman': {
        ctx.fillStyle = '#f5f9ff';
        ctx.beginPath(); ctx.arc(x, y - 14, 15, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(x, y - 38, 11, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#222';
        ctx.fillRect(x - 9, y - 52, 18, 3); ctx.fillRect(x - 6, y - 62, 12, 11);
        ctx.fillRect(x - 4, y - 41, 2, 2); ctx.fillRect(x + 3, y - 41, 2, 2);
        ctx.fillStyle = '#ff8f00';
        ctx.beginPath(); ctx.moveTo(x, y - 37); ctx.lineTo(x - 10, y - 35); ctx.lineTo(x, y - 34); ctx.fill();
        ctx.fillStyle = '#c62828'; ctx.fillRect(x - 10, y - 29, 20, 4); ctx.fillRect(x + 4, y - 29, 4, 12);
        break;
      }
    }
  }

  drawFlyer(ctx, f, x, y) {
    switch (f.type) {
      case 'pigeon': {
        ctx.fillStyle = '#8e99a8';
        ctx.beginPath(); ctx.ellipse(x, y, 13, 7, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(x - 12, y - 4, 5.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffb74d'; ctx.beginPath(); ctx.moveTo(x - 17, y - 4); ctx.lineTo(x - 22, y - 2); ctx.lineTo(x - 17, y - 1); ctx.fill();
        ctx.fillStyle = '#000'; ctx.fillRect(x - 14, y - 6, 2, 2);
        const wf = Math.sin(this.time * 18 + f.ph) * 10;
        ctx.fillStyle = '#6b7685';
        ctx.beginPath(); ctx.moveTo(x - 4, y - 2); ctx.lineTo(x + 6, y - 2); ctx.lineTo(x + 4, y - 4 - wf); ctx.fill();
        ctx.beginPath(); ctx.moveTo(x + 12, y); ctx.lineTo(x + 20, y - 4); ctx.lineTo(x + 20, y + 4); ctx.fill();
        break;
      }
      case 'drone': {
        ctx.fillStyle = '#263238';
        ctx.fillRect(x - 10, y - 4, 20, 8);
        ctx.fillRect(x - 19, y - 6, 38, 2);
        ctx.fillStyle = 'rgba(200,220,255,0.55)';
        const sp = Math.sin(this.time * 40) * 7;
        ctx.fillRect(x - 19 - sp, y - 8, 14 + sp, 2); ctx.fillRect(x + 5, y - 8, 14 - sp, 2);
        ctx.fillStyle = Math.sin(this.time * 8) > 0 ? '#ff1744' : '#550000';
        ctx.beginPath(); ctx.arc(x, y + 5, 2.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#90caf9'; ctx.fillRect(x - 3, y - 2, 6, 3);
        break;
      }
      case 'firework': {
        ctx.fillStyle = '#d32f2f';
        ctx.fillRect(x - 12, y - 4, 22, 8);
        ctx.fillStyle = '#ffd54f';
        ctx.beginPath(); ctx.moveTo(x - 12, y - 5); ctx.lineTo(x - 20, y); ctx.lineTo(x - 12, y + 5); ctx.fill();
        ctx.fillStyle = '#795548'; ctx.fillRect(x + 10, y - 1, 14, 2);
        for (let i = 0; i < 4; i++) {
          ctx.fillStyle = LIGHT_COLORS[(i + Math.floor(this.time * 20)) % 5];
          ctx.fillRect(x + 12 + Math.random() * 18, y - 4 + Math.random() * 8, 3, 3);
        }
        break;
      }
    }
  }

  drawWarning(ctx, x, y) {
    if (Math.sin(this.time * 14) < 0) return;
    ctx.fillStyle = '#ff1744';
    ctx.beginPath(); ctx.moveTo(x, y - 14); ctx.lineTo(x + 14, y + 10); ctx.lineTo(x - 14, y + 10); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '900 15px Manrope, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', x, y + 8);
  }

  drawPowerBubble(ctx, type, x, y) {
    const good = POWERUPS[type].good;
    const g = ctx.createRadialGradient(x, y, 4, x, y, 30);
    g.addColorStop(0, good ? 'rgba(255,230,140,0.55)' : 'rgba(255,80,80,0.5)');
    g.addColorStop(1, 'rgba(255,230,140,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 30, y - 30, 60, 60);
    ctx.beginPath();
    ctx.arc(x, y, 21, 0, Math.PI * 2);
    ctx.fillStyle = good ? 'rgba(20,30,70,0.75)' : 'rgba(70,10,20,0.8)';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = good ? '#ffd54f' : '#ff5252';
    ctx.stroke();
    drawIcon(ctx, type, x, y, 15, this.time);
  }

  drawSanta(ctx) {
    const s = this.s;
    if (!s) return;
    if (s.invuln > 0 && this.state !== 'dying' && Math.floor(this.time * 16) % 2 === 0) return;
    const sc = s.scale;
    ctx.save();
    ctx.translate(s.x, s.y);
    if (this.state === 'dying') ctx.rotate(this.dieT * 6);
    ctx.scale(sc, sc);
    const e = this.effects;
    const run = s.onGround ? Math.sin(s.x / 14) : 0;
    const look = this.legend ? LOOK.legend : LOOK.classic;
    if (this.assist && this.state !== 'demo') this.drawHalo(ctx, 3, -66);

    // rocket bottle
    if (s.rocket) {
      ctx.save(); ctx.translate(-2, 10); ctx.rotate(-1.2);
      ctx.fillStyle = '#1f5a32'; ctx.fillRect(-7, -6, 30, 14); ctx.fillRect(22, -3, 10, 8);
      ctx.fillStyle = '#e8c547'; ctx.fillRect(30, -4, 6, 10);
      ctx.restore();
    }
    // glide sack parachute
    if (s.gliding) {
      ctx.strokeStyle = '#6d4c41'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-10, -44); ctx.lineTo(-22, -82); ctx.moveTo(10, -44); ctx.lineTo(22, -82); ctx.stroke();
      ctx.fillStyle = '#8d6e63';
      ctx.beginPath(); ctx.moveTo(-28, -80); ctx.quadraticCurveTo(0, -110, 28, -80); ctx.quadraticCurveTo(0, -88, -28, -80); ctx.fill();
      ctx.fillStyle = '#ffd54f'; ctx.fillRect(-3, -96, 6, 8);
    }
    // shield
    if (e.kourabies) {
      ctx.beginPath(); ctx.arc(0, -30, 40, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2; ctx.setLineDash([4, 5]); ctx.stroke(); ctx.setLineDash([]);
    }
    // Rudolph aura
    if (e.rudolph && this.state !== 'demo') {
      ctx.beginPath(); ctx.arc(26, -30, 6, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,40,40,0.8)'; ctx.fill();
    }
    // sack (on back)
    const sackR = 9 + Math.min(this.sack, 12) * 0.7;
    ctx.fillStyle = '#7b5233';
    ctx.beginPath(); ctx.arc(-17, -36, sackR, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5d3d26'; ctx.fillRect(-20, -38 - sackR, 6, 6);
    // legs / boots
    ctx.fillStyle = look.legs;
    if (s.onGround) {
      ctx.fillRect(-9 + run * 6, -20, 8, 12);
      ctx.fillRect(1 - run * 6, -20, 8, 12);
      ctx.fillStyle = '#1b1b1b';
      ctx.fillRect(-11 + run * 6, -8, 12, 8);
      ctx.fillRect(-1 - run * 6, -8, 12, 8);
    } else {
      ctx.fillRect(-9, -20, 8, 10); ctx.fillRect(2, -22, 8, 10);
      ctx.fillStyle = '#1b1b1b';
      ctx.fillRect(-12, -12, 12, 7); ctx.fillRect(0, -14, 12, 7);
    }
    // body
    ctx.fillStyle = look.main;
    ctx.beginPath();
    ctx.moveTo(-16, -20); ctx.lineTo(-14, -42); ctx.quadraticCurveTo(0, -50, 14, -42); ctx.lineTo(17, -20); ctx.closePath(); ctx.fill();
    ctx.fillStyle = look.trim; ctx.fillRect(-17, -23, 34, 5);
    if (this.legend) { ctx.fillStyle = '#1d2259'; ctx.fillRect(-4, -44, 3, 21); ctx.fillRect(3, -44, 3, 21); }
    ctx.fillStyle = '#1b1b1b'; ctx.fillRect(-16, -31, 33, 5);
    ctx.fillStyle = '#ffd54f'; ctx.fillRect(-3, -32, 8, 7);
    ctx.fillStyle = '#1b1b1b'; ctx.fillRect(-1, -30, 4, 3);
    // arm
    const arm = s.onGround ? Math.sin(s.x / 14) * 0.6 : -1.2;
    ctx.save(); ctx.translate(6, -38); ctx.rotate(arm);
    ctx.fillStyle = look.dark; ctx.fillRect(-3, 0, 7, 15);
    ctx.fillStyle = look.trim; ctx.fillRect(-3, 13, 7, 3);
    ctx.fillStyle = '#1b1b1b'; ctx.beginPath(); ctx.arc(0.5, 19, 4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // head
    ctx.fillStyle = '#f5c6a5';
    ctx.beginPath(); ctx.arc(3, -51, 9, 0, Math.PI * 2); ctx.fill();
    if (e.tsipouro || e.ouzo) {
      ctx.fillStyle = 'rgba(255,80,80,0.55)';
      ctx.beginPath(); ctx.arc(8, -48, 3.5, 0, Math.PI * 2); ctx.fill();
    }
    // beard
    ctx.fillStyle = '#fafafa';
    ctx.beginPath(); ctx.moveTo(-6, -50); ctx.quadraticCurveTo(-6, -32, 5, -33); ctx.quadraticCurveTo(15, -34, 13, -50); ctx.quadraticCurveTo(4, -44, -6, -50); ctx.fill();
    ctx.fillStyle = '#e0e0e0'; ctx.fillRect(2, -46, 9, 3);
    // eye & nose
    ctx.fillStyle = '#1b1b1b';
    if (this.legend) this.drawShades(ctx, 0, -58);
    else if (e.tsipouro) { ctx.fillRect(6, -54, 4, 1.5); } else { ctx.fillRect(7, -55, 2, 3); }
    ctx.fillStyle = e.tsipouro || e.rudolph ? '#ff3b3b' : '#e57373';
    ctx.beginPath(); ctx.arc(11, -50, 2.6, 0, Math.PI * 2); ctx.fill();
    // hat
    if (this.ny) {
      ctx.fillStyle = '#ffd54f';
      ctx.beginPath(); ctx.moveTo(-6, -58); ctx.lineTo(4, -84); ctx.lineTo(13, -58); ctx.fill();
      ctx.fillStyle = '#e040fb';
      ctx.fillRect(-3, -66, 13, 3); ctx.fillRect(0, -74, 8, 3);
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(4, -85, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fafafa'; ctx.fillRect(-7, -61, 21, 4);
    } else {
      ctx.fillStyle = look.main;
      const flop = Math.sin(this.time * 6) * 2;
      ctx.beginPath(); ctx.moveTo(-7, -58); ctx.quadraticCurveTo(-4, -76, -16 + flop, -70); ctx.lineTo(13, -58); ctx.fill();
      ctx.fillStyle = look.trim;
      ctx.fillRect(-8, -61, 23, 5);
      ctx.fillStyle = '#fafafa';
      ctx.beginPath(); ctx.arc(-17 + flop, -69, 4.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // Black sunglasses for the Legend look. (x, y) = top-left of the frame.
  drawShades(ctx, x, y) {
    ctx.fillStyle = '#0b0b10';
    roundRect(ctx, x, y, 15, 6, 2); ctx.fill();
    ctx.fillRect(x - 6, y + 1, 7, 2);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillRect(x + 3, y + 1, 3, 1.5);
    ctx.fillRect(x + 10, y + 1, 2, 1.5);
  }

  drawHalo(ctx, x, y) {
    ctx.strokeStyle = `rgba(255,214,79,${0.55 + Math.sin(this.time * 5) * 0.2})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(x, y, 11, 3.5, 0, 0, Math.PI * 2); ctx.stroke();
  }

  drawSnow(ctx) {
    if (this.L && this.L.kind === 'orbit') return;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const f of this.snow) {
      if (f.x > this.viewW) continue;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawHUD(ctx) {
    if (!this.run) return;
    const pad = 14;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    // panel
    ctx.fillStyle = 'rgba(5,8,25,0.45)';
    roundRect(ctx, pad - 6, pad - 6, 236, 120, 12);
    ctx.fill();
    ctx.font = '800 28px Manrope, system-ui, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText(fmt(this.run.score), pad, pad + 24);
    const m = this.mult();
    if (m !== 1) {
      ctx.font = '800 16px Manrope, system-ui, sans-serif';
      ctx.fillStyle = m > 1 ? '#ffd54f' : '#ff8a80';
      ctx.fillText(`×${m}`, pad + 14 + measure(ctx, fmt(this.run.score), '800 28px Manrope, system-ui, sans-serif'), pad + 22);
    }
    ctx.font = '600 13px Manrope, system-ui, sans-serif';
    ctx.fillStyle = '#cfd8ff';
    const lvText = this.L.endless ? t('waveShort', { n: this.L.gen.wave }) : t('levelShort', { n: this.levelIdx + 1 });
    ctx.fillText(`${lvText} · ${tl(this.def.name)}`, pad, pad + 44, 214);
    const prog = this.L.endless ? (this.s.x % WAVE_LEN) / WAVE_LEN : clamp(this.s.x / this.L.finishX, 0, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    roundRect(ctx, pad, pad + 51, 210, 7, 4); ctx.fill();
    ctx.fillStyle = '#ffd54f';
    roundRect(ctx, pad, pad + 51, Math.max(7, 210 * prog), 7, 4); ctx.fill();
    // santa marker
    ctx.fillStyle = this.legend ? '#cc3675' : '#d32f2f';
    ctx.beginPath(); ctx.arc(pad + 210 * prog, pad + 54.5, 5, 0, Math.PI * 2); ctx.fill();
    // lives & sack
    for (let i = 0; i < clamp(this.run.lives, 0, MAX_LIVES); i++) drawHeart(ctx, pad + 9 + i * 22, pad + 78, 18);
    drawGift(ctx, pad + 136, pad + 76, 18);
    ctx.font = '800 16px Manrope, system-ui, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText(`×${this.sack}`, pad + 150, pad + 82);
    // active effects
    let ex = pad + 12;
    for (const k in this.effects) {
      const v = this.effects[k];
      if (v === Infinity) continue;
      ctx.beginPath(); ctx.arc(ex, pad + 104, 13, 0, Math.PI * 2);
      ctx.fillStyle = POWERUPS[k].good ? 'rgba(20,30,70,0.9)' : 'rgba(80,10,20,0.9)'; ctx.fill();
      if (v > 0) {
        const frac = v / POWERUPS[k].dur;
        ctx.beginPath(); ctx.arc(ex, pad + 104, 13, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
        ctx.strokeStyle = POWERUPS[k].good ? '#ffd54f' : '#ff5252'; ctx.lineWidth = 2.5; ctx.stroke();
      } else {
        ctx.beginPath(); ctx.arc(ex, pad + 104, 13, 0, Math.PI * 2);
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
      }
      drawIcon(ctx, k, ex, pad + 104, 9, this.time);
      ex += 32;
    }
    // toast
    if (this.toast) {
      const tt = this.toast;
      const a = Math.min(1, tt.t * 2, (2.8 - tt.t) * 6);
      ctx.globalAlpha = a;
      const name = t(`pu.${tt.type}.name`);
      const tip = t(`pu.${tt.type}.tip`);
      ctx.font = '800 20px Manrope, system-ui, sans-serif';
      const w1 = ctx.measureText(name).width;
      ctx.font = '600 14px Manrope, system-ui, sans-serif';
      const w2 = ctx.measureText(tip).width;
      const w = Math.min(this.viewW - 40, Math.max(w1, w2) + 90);
      const x = this.viewW / 2 - w / 2;
      const y = 20 + (1 - a) * -20;
      ctx.fillStyle = tt.good ? 'rgba(12,18,50,0.88)' : 'rgba(60,8,16,0.9)';
      roundRect(ctx, x, y, w, 62, 14); ctx.fill();
      ctx.strokeStyle = tt.good ? '#ffd54f' : '#ff5252'; ctx.lineWidth = 2; ctx.stroke();
      drawIcon(ctx, tt.type, x + 36, y + 31, 20, this.time);
      ctx.textAlign = 'left';
      ctx.fillStyle = tt.good ? '#ffd54f' : '#ff8a80';
      ctx.font = '800 20px Manrope, system-ui, sans-serif';
      ctx.fillText(name, x + 66, y + 27, w - 76);
      ctx.fillStyle = '#ffffff';
      ctx.font = '600 14px Manrope, system-ui, sans-serif';
      ctx.fillText(tip, x + 66, y + 48, w - 76);
      ctx.globalAlpha = 1;
    }
    if (this.hint) {
      ctx.globalAlpha = Math.min(1, this.hint.t * 2);
      ctx.font = '700 17px Manrope, system-ui, sans-serif';
      ctx.textAlign = 'center';
      const w = ctx.measureText(this.hint.text).width + 32;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      roundRect(ctx, this.viewW / 2 - w / 2, VIEW_H - 74, w, 36, 18); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.fillText(this.hint.text, this.viewW / 2, VIEW_H - 50);
      ctx.globalAlpha = 1;
    }
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function measure(ctx, text, font) {
  const f = ctx.font;
  ctx.font = font;
  const w = ctx.measureText(text).width;
  ctx.font = f;
  return w;
}

Object.assign(Game.prototype, FlightMixin);

export function nyYear() {
  const d = new Date();
  return d.getMonth() === 0 ? d.getFullYear() : d.getFullYear() + 1;
}
