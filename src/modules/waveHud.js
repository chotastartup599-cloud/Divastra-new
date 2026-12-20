import '../styles/enemies.css';
import { h } from '../ui/dom.js';

// Enemies-left pill + boss health bar.
export default {
  id: 'waveHud',
  order: 61,
  updateIn: ['playing', 'paused', 'wavebreak'],

  init(game) {
    this.left = h('div', { class: 'wh-left' });
    this.bossName = h('span');
    this.bossFill = h('i');
    this.boss = h('div', { class: 'wh-boss hidden' }, this.bossName, h('div', { class: 'wh-bar' }, this.bossFill));
    game.ui.addHud(h('div', { class: 'wh-root' }, this.left, this.boss));
    this.last = '';
  },

  update(dt, game) {
    const en = game.get('enemies');
    const waves = game.waves;
    if (!en || !waves) return;
    let txt = 'GET READY';
    if (game.run.wave > 0 && waves.phase === 'fight') txt = `ENEMIES ${waves.remaining}`;
    else if (waves.phase === 'break' && game.run.wave > 0) txt = 'WAVE CLEAR';
    if (txt !== this.last) { this.left.textContent = txt; this.last = txt; }

    const b = en.boss;
    if (b && b.alive) {
      this.boss.classList.remove('hidden');
      if (this.bossName.textContent !== b.def.name) this.bossName.textContent = b.def.name.toUpperCase();
      this.bossFill.style.transform = `scaleX(${Math.max(0, b.hp / b.maxHp)})`;
    } else this.boss.classList.add('hidden');
  }
};
