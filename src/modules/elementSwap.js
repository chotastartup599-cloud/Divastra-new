import { registry } from '../core/Registry.js';
import { h } from '../ui/dom.js';

const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;

// R / SPL button: run ke beech element badlo (sirf unlocked elements). Chemistry combos isi se bante hain.
export default {
  id: 'elementSwap',
  order: 22,
  updateIn: ['playing'],

  init(game) {
    this.cd = 0;
    this.label = h('b');
    this.hint = h('div', { class: 'swap-hint' }, h('kbd', null, 'R'), this.label);
    game.ui.addHud(this.hint);
    game.input.setActionVisible('special', true);
    game.touch.setLabel('special', 'ELM');
    game.touch.refresh();
  },

  list(game) {
    return registry.all('elements').filter((e) => (e.cost || 0) === 0 || game.save.isUnlocked(`elements:${e.id}`));
  },

  _text(game) {
    const L = this.list(game);
    const i = L.findIndex((e) => e.id === game.loadout.element);
    const next = L[(i + 1) % L.length];
    if (!next || L.length < 2) return 'ELEMENT';
    this.label.textContent = `SWAP → ${next.name.toUpperCase()}`;
    this.label.style.color = hex(next.color);
  },

  onRunStart(game) { this.cd = 0; this._text(game); },

  update(dt, game) {
    this.cd = Math.max(0, this.cd - dt);
    if (!game.input.pressed('special') || this.cd > 0) return;
    const L = this.list(game);
    if (L.length < 2) { game.ui.toast('Aur elements unlock karo (LOADOUT)'); return; }
    const i = L.findIndex((e) => e.id === game.loadout.element);
    const next = L[(i + 1) % L.length];
    game.loadout.element = next.id;
    this.cd = 0.35;
    this._text(game);
    const p = game.player;
    game.particles.ring({ pos: p.position, color: next.color, count: 24, radius: 0.5, speed: 7, size: 0.4, life: 0.4 });
    game.particles.column({ pos: p.position, color: next.color, count: 16, radius: 0.5, height: 2.4, size: 0.4, life: 0.45 });
    game.bus.emit('element:swap', { id: next.id });
  }
};
