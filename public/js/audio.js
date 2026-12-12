// Tiny WebAudio synth: sound effects + public-domain melodies (Jingle Bells, Auld Lang Syne).

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

// [midi, beats]
const JINGLE = [
  [64, 1], [64, 1], [64, 2], [64, 1], [64, 1], [64, 2], [64, 1], [67, 1], [60, 1.5], [62, 0.5], [64, 4],
  [65, 1], [65, 1], [65, 1.5], [65, 0.5], [65, 1], [64, 1], [64, 1], [64, 0.5], [64, 0.5],
  [64, 1], [62, 1], [62, 1], [64, 1], [62, 2], [67, 2],
  [64, 1], [64, 1], [64, 2], [64, 1], [64, 1], [64, 2], [64, 1], [67, 1], [60, 1.5], [62, 0.5], [64, 4],
  [65, 1], [65, 1], [65, 1.5], [65, 0.5], [65, 1], [64, 1], [64, 1], [64, 0.5], [64, 0.5],
  [67, 1], [67, 1], [65, 1], [62, 1], [60, 4],
];

const AULD = [
  [60, 1], [65, 1.5], [65, 0.5], [65, 1], [69, 1], [67, 1.5], [65, 0.5], [67, 1], [69, 1],
  [65, 1.5], [65, 0.5], [69, 1], [72, 1], [74, 3], [74, 1],
  [72, 1.5], [69, 0.5], [69, 1], [65, 1], [67, 1.5], [65, 0.5], [67, 1], [69, 1],
  [65, 1.5], [62, 0.5], [62, 1], [60, 1], [65, 4],
];

export class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = localStorage.getItem('scn_mute') === '1';
    this.musicTimer = null;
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
      this.music.gain.value = 0.16;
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

  startMusic(ny) {
    this.stopMusic();
    if (!this.ctx) return;
    const song = ny ? AULD : JINGLE;
    const bpm = ny ? 96 : 168;
    const beat = 60 / bpm;
    let i = 0;
    let next = this.ctx.currentTime + 0.15;
    const sched = () => {
      while (next < this.ctx.currentTime + 0.4) {
        const [m, b] = song[i];
        const d = b * beat;
        this.tone(mtof(m), Math.max(0.08, d * 0.9), { type: 'square', vol: 0.1, when: next - this.ctx.currentTime, out: this.music });
        this.tone(mtof(m - 12), Math.max(0.08, d * 0.9), { type: 'triangle', vol: 0.12, when: next - this.ctx.currentTime, out: this.music });
        next += d;
        i = (i + 1) % song.length;
        if (i === 0) next += beat * 2;
      }
    };
    sched();
    this.musicTimer = setInterval(sched, 100);
  }

  stopMusic() {
    if (this.musicTimer) clearInterval(this.musicTimer);
    this.musicTimer = null;
  }
}
