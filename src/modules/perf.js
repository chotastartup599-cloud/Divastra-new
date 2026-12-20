import { CONFIG } from '../core/Config.js';

// Adaptive quality: FPS gir jaaye to render-scale (aur zarurat pade to bloom/particles) khud kam hota hai.
// Sirf tab jab Settings me quality = auto. FPS wapas theek ho to dheere dheere upar jaata hai.
const LEVELS = [
  { scale: 1, bloom: true, part: 1 },
  { scale: 0.85, bloom: true, part: 0.85 },
  { scale: 0.7, bloom: false, part: 0.65 },
  { scale: 0.58, bloom: false, part: 0.45 }
];

export default {
  id: 'perf',
  order: 90,
  updateIn: ['playing'],

  init(game) {
    this.level = 0;
    this.acc = 0;
    this.n = 0;
    this.hold = 0;
    this.good = 0;
    game.bus.on('settings', ({ key }) => { if (key === 'quality') { this.level = 0; this.acc = this.n = 0; } });
  },

  onRunStart() { this.acc = 0; this.n = 0; this.hold = 3; },

  _apply(game) {
    const base = CONFIG.QUALITY[game.quality];
    const L = LEVELS[this.level];
    game.sceneSetup.setQuality({ ...base, renderScale: base.renderScale * L.scale, bloom: base.bloom && L.bloom });
    game.particles.setBudget(Math.round(base.particles * L.part));
    game._onResize();
    game.bus.emit('perf:level', { level: this.level });
  },

  update(dt, game, raw) {
    if (game.settings.quality !== 'auto') return;
    if (this.hold > 0) { this.hold -= raw; return; }
    this.acc += raw;
    this.n++;
    if (this.n < 90) return;
    const avg = this.acc / this.n;
    this.acc = this.n = 0;
    if (avg > 0.026 && this.level < LEVELS.length - 1) {
      this.level++;
      this.good = 0;
      this.hold = 2;
      this._apply(game);
    } else if (avg < 0.0185) {
      if (++this.good >= 4 && this.level > 0) {
        this.level--;
        this.good = 0;
        this.hold = 4;
        this._apply(game);
      }
    } else this.good = 0;
  }
};
