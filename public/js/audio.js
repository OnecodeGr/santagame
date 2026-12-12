// Tiny WebAudio synth: sound effects + public-domain melodies (Jingle Bells, Auld Lang Syne).

// Music tracks (provided by OneCode). Each mode is a playlist; a single track loops,
// several tracks alternate.
const TRACKS = {
  menu: '/audio/menu-xmas.mp3',
  run1: '/audio/jumper-jingle-1.mp3',
  run2: '/audio/jumper-jingle-2.mp3',
  ny: '/audio/new-year-run.mp3',
  victory: '/audio/sleigh-bell-victory.mp3',
};

const PLAYLISTS = {
  menu: (ny) => (ny ? ['ny'] : ['menu']),
  game: (ny) => (ny ? ['ny'] : ['run1', 'run2']),
  victory: () => ['victory'],
};

const MUSIC_VOL = 0.55;
const FADE = 0.45;

export class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = localStorage.getItem('scn_mute') === '1';
    this.tracks = {};
    this.mode = null;
    this.ny = false;
    this.list = [];
    this.idx = 0;
    this.current = null;
    this.paused = false;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.55;
      this.master.connect(this.ctx.destination);
      this.music = this.ctx.createGain();
      this.music.gain.value = MUSIC_VOL;
      this.music.connect(this.master);
      this.fx = this.ctx.createGain();
      this.fx.gain.value = 0.9;
      this.fx.connect(this.master);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  setMuted(m) {
    this.muted = m;
    localStorage.setItem('scn_mute', m ? '1' : '0');
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.55, this.ctx.currentTime, 0.05);
  }

  tone(freq, dur, { type = 'square', vol = 0.18, to = null, when = 0, out = null } = {}) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(out || this.fx);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }

  noise(dur, vol = 0.2, when = 0, hp = 800) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + when;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = hp;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    src.connect(f).connect(g).connect(this.fx);
    src.start(t0);
  }

  play(name) {
    if (!this.ctx || this.muted) return;
    switch (name) {
      case 'jump': this.tone(380, 0.14, { to: 720, vol: 0.12 }); break;
      case 'djump': this.tone(560, 0.14, { to: 1100, vol: 0.12 }); break;
      case 'gift': this.tone(1320, 0.07, { type: 'triangle', vol: 0.15 }); this.tone(1760, 0.08, { type: 'triangle', vol: 0.12, when: 0.05 }); break;
      case 'deliver':
        [1047, 1319, 1568, 2093].forEach((f, i) => this.tone(f, 0.18, { type: 'triangle', vol: 0.14, when: i * 0.05 }));
        this.noise(0.15, 0.05, 0, 6000);
        break;
      case 'stomp': this.tone(300, 0.12, { to: 120, vol: 0.2 }); break;
      case 'smash': this.noise(0.18, 0.25, 0, 400); this.tone(200, 0.15, { to: 60, vol: 0.15 }); break;
      case 'hurt': this.tone(300, 0.35, { type: 'sawtooth', to: 70, vol: 0.18 }); this.noise(0.2, 0.15, 0, 300); break;
      case 'shield': this.noise(0.25, 0.2, 0, 3000); this.tone(900, 0.2, { type: 'sine', to: 300, vol: 0.15 }); break;
      case 'power':
        [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.12, { vol: 0.12, when: i * 0.05 }));
        break;
      case 'trap': [400, 330, 262, 196].forEach((f, i) => this.tone(f, 0.16, { type: 'sawtooth', vol: 0.12, when: i * 0.09 })); break;
      case 'clear':
        [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.2, { type: 'triangle', vol: 0.16, when: i * 0.1 }));
        break;
      case 'over': [392, 330, 262, 196, 131].forEach((f, i) => this.tone(f, 0.3, { type: 'triangle', vol: 0.16, when: i * 0.16 })); break;
      case 'firework': this.noise(0.5, 0.12, 0, 200); break;
      case 'click': this.tone(880, 0.05, { type: 'triangle', vol: 0.1 }); break;
    }
  }

  // ---- music ------------------------------------------------------------
  track(key) {
    if (this.tracks[key]) return this.tracks[key];
    const el = new Audio(TRACKS[key]);
    el.preload = 'auto';
    el.loop = false;
    const g = this.ctx.createGain();
    g.gain.value = 0;
    this.ctx.createMediaElementSource(el).connect(g).connect(this.music);
    el.addEventListener('ended', () => this.onEnded(key));
    return (this.tracks[key] = { el, g, key });
  }

  fadeTo(t, v, then) {
    const now = this.ctx.currentTime;
    t.g.gain.cancelScheduledValues(now);
    t.g.gain.setValueAtTime(t.g.gain.value, now);
    t.g.gain.linearRampToValueAtTime(v, now + FADE);
    clearTimeout(t.timer);
    if (then) t.timer = setTimeout(then, FADE * 1000 + 30);
  }

  start(t, fromStart) {
    if (fromStart) t.el.currentTime = 0;
    t.el.loop = this.list.length === 1;
    const p = t.el.play();
    if (p && p.catch) p.catch(() => {});
    this.fadeTo(t, 1);
  }

  // mode: 'menu' | 'game' | 'victory'
  playMusic(mode, ny = this.ny) {
    if (!this.ctx) return;
    const list = PLAYLISTS[mode](ny);
    const same = this.mode === mode && this.list.join() === list.join();
    this.paused = false;
    if (same && this.current) {
      if (this.current.el.paused) this.start(this.current, false);
      return;
    }
    const prev = this.current;
    this.mode = mode;
    this.ny = ny;
    this.list = list;
    // the in-game playlist carries on where it left off (e.g. after a level-clear screen)
    if (mode === 'game') {
      const keep = this.lastGame && list.includes(this.lastGame.key) ? this.lastGame : null;
      this.idx = keep ? list.indexOf(keep.key) : 0;
    } else this.idx = 0;
    const next = this.track(list[this.idx]);
    if (prev && prev !== next) {
      if (this.mode !== 'game' && prev.key.startsWith('run')) this.lastGame = prev;
      this.fadeTo(prev, 0, () => prev.el.pause());
    }
    if (mode === 'game') this.lastGame = next;
    this.current = next;
    this.start(next, mode !== 'game' && !(next.el.currentTime > 0 && mode === 'menu'));
  }

  onEnded(key) {
    if (!this.current || this.current.key !== key || this.list.length < 2) return;
    this.idx = (this.idx + 1) % this.list.length;
    const next = this.track(this.list[this.idx]);
    this.current = next;
    if (this.mode === 'game') this.lastGame = next;
    this.start(next, true);
  }

  pauseMusic() {
    const t = this.current;
    if (!t || !this.ctx) return;
    this.paused = true;
    this.fadeTo(t, 0, () => { if (this.paused) t.el.pause(); });
  }

  resumeMusic() {
    if (this.current && this.ctx) {
      this.paused = false;
      this.start(this.current, false);
    }
  }

  stopMusic() {
    this.pauseMusic();
  }
}
