// Procedural audio (koi asset file nahi): WebAudio se SFX + halka ambient drone.
// Volume/mute Settings se judta hai. Browser rules ke liye pehle click/key pe start hota hai.
export default {
  id: 'audio',
  order: 70,
  updateIn: ['playing'],

  init(game) {
    this.game = game;
    this.ctx = null;
    this.last = {};
    this.adMuted = false;
    this.drone = null;
    const unlock = () => {
      this._ensure();
      this.ctx?.resume?.();
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);

    const on = (ev, fn) => game.bus.on(ev, fn);
    on('settings', ({ key }) => { if (key === 'volume' || key === 'muted') this._vol(); });
    on('platform:mute', (m) => { this.adMuted = !!m; this._vol(); });
    on('ui:click', () => this.tone(520, 0.06, 'square', 0.12, 1.4, 'ui'));
    on('damage', (e) => {
      if (e.source === 'status') return;
      this.tone(e.crit ? 340 : 220, 0.07, 'triangle', e.crit ? 0.22 : 0.11, 0.6, 'hit', 0.09);
    });
    on('enemy:die', ({ def }) => {
      this.noise(def.boss ? 0.9 : 0.22, def.boss ? 0.5 : 0.22, 900);
      this.tone(def.boss ? 70 : 160, def.boss ? 0.8 : 0.25, 'sawtooth', 0.2, 0.3, 'die');
    });
    on('reaction', () => { this.tone(660, 0.25, 'sine', 0.22, 2.2, 'react'); this.tone(990, 0.2, 'triangle', 0.12, 1.5, 'react2'); });
    on('shadow:cast', () => { this.tone(300, 0.35, 'sine', 0.2, 0.4, 'shadow'); this.noise(0.18, 0.15, 600); });
    on('mega:cast', () => { this.tone(120, 0.7, 'sawtooth', 0.28, 3, 'mega'); this.noise(0.7, 0.3, 500); });
    on('teleport', () => { this.tone(900, 0.18, 'sine', 0.2, 0.3, 'tp'); this.noise(0.12, 0.12, 2400); });
    on('pickup', () => this.tone(880, 0.1, 'sine', 0.14, 1.6, 'pick', 0.03));
    on('player:damage', () => { this.tone(110, 0.25, 'sawtooth', 0.3, 0.5, 'hurt'); this.noise(0.15, 0.2, 700); });
    on('wave:start', () => { this.tone(220, 0.5, 'square', 0.14, 1.5, 'wave'); });
    on('wave:clear', () => { this.tone(523, 0.18, 'triangle', 0.18, 1, 'clear'); setTimeout(() => this.tone(784, 0.3, 'triangle', 0.18, 1, 'clear2'), 140); });
    on('boon:add', () => { this.tone(660, 0.12, 'triangle', 0.16, 1.5, 'boon'); setTimeout(() => this.tone(990, 0.2, 'triangle', 0.16, 1, 'boon2'), 90); });
    on('element:swap', () => this.tone(480, 0.12, 'square', 0.1, 1.8, 'swap'));
    on('run:end', () => { this._droneStop(); this.tone(160, 0.9, 'sawtooth', 0.25, 0.25, 'over'); });
    on('state:menu', () => this._droneStop());
  },

  _ensure() {
    if (this.ctx) return this.ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination);
      this._vol();
    } catch (_) { this.ctx = null; }
    return this.ctx;
  },

  _vol() {
    if (!this.master) return;
    const s = this.game.settings;
    this.master.gain.value = s.muted || this.adMuted ? 0 : Math.pow(s.volume ?? 0.8, 1.6) * 0.8;
  },

  _gate(key, gap) {
    const now = performance.now() / 1000;
    if (now - (this.last[key] || 0) < gap) return false;
    this.last[key] = now;
    return true;
  },

  // freq se freq*slide tak glide karti hui awaaz
  tone(freq, dur, type = 'sine', vol = 0.15, slide = 1, key = 'x', gap = 0.02) {
    const c = this.ctx;
    if (!c || c.state === 'suspended' || !this._gate(key, gap)) return;
    const t = c.currentTime;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  },

  noise(dur, vol = 0.2, cutoff = 1200) {
    const c = this.ctx;
    if (!c || c.state === 'suspended' || !this._gate('noise', 0.03)) return;
    if (!this.nbuf) {
      this.nbuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const d = this.nbuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t = c.currentTime;
    const s = c.createBufferSource();
    s.buffer = this.nbuf;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = cutoff;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.master);
    s.start(t);
    s.stop(t + dur + 0.02);
  },

  _droneStart() {
    const c = this.ctx;
    if (!c || this.drone) return;
    const g = c.createGain();
    g.gain.value = 0.0001;
    g.gain.exponentialRampToValueAtTime(0.05, c.currentTime + 2);
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 380;
    const oscs = [55, 55.4, 82.5].map((fr) => {
      const o = c.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = fr;
      o.connect(f);
      o.start();
      return o;
    });
    f.connect(g).connect(this.master);
    this.drone = { g, f, oscs };
  },

  _droneStop() {
    const d = this.drone;
    if (!d || !this.ctx) return;
    const t = this.ctx.currentTime;
    d.g.gain.cancelScheduledValues(t);
    d.g.gain.setTargetAtTime(0.0001, t, 0.3);
    setTimeout(() => d.oscs.forEach((o) => { try { o.stop(); } catch (_) {} }), 1200);
    this.drone = null;
  },

  onRunStart() { this._ensure(); this._droneStart(); },
  onReset() { this._droneStop(); },

  update() {
    // wave badhne par drone thoda tez/tanav wala
    const d = this.drone;
    if (!d) return;
    const wave = this.game.run.wave;
    const boss = wave > 0 && wave % 5 === 0;
    d.f.frequency.value += ((380 + wave * 25 + (boss ? 250 : 0)) - d.f.frequency.value) * 0.02;
  }
};
