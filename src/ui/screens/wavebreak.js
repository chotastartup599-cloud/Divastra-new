import '../../styles/boons.css';
import { registry } from '../../core/Registry.js';

let refs = null;
let keyHandler = null;

// Wave khatam => 3 boons me se 1 chuno (1/2/3 key ya tap).
export default {
  id: 'wavebreak',
  layer: 'main',
  state: 'wavebreak',

  build({ h }) {
    refs = {
      title: h('h2'),
      sub: h('p'),
      grid: h('div', { class: 'bn-grid' }),
      owned: h('div', { class: 'bn-owned' }),
      row: h('div', { class: 'btn-row' })
    };
    return h('div', { class: 'card bn-wrap' }, refs.title, refs.sub, refs.grid, refs.owned, refs.row);
  },

  show(ctx, payload) {
    const { game } = ctx;
    this.wave = payload?.wave ?? game.run.wave;
    this.rolled = game.rollBoons(3, this.wave);
    this.render(ctx);
    keyHandler = (e) => {
      const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code);
      if (i >= 0 && this.rolled[i]) this.pick(ctx, this.rolled[i]);
    };
    window.addEventListener('keydown', keyHandler);
  },

  hide() {
    if (keyHandler) window.removeEventListener('keydown', keyHandler);
    keyHandler = null;
  },

  pick({ game }, def) {
    game.addBoon(def.id);
    game.closeWaveBreak();
  },

  render(ctx) {
    const { game, ui, h } = ctx;
    refs.title.textContent = `WAVE ${this.wave} CLEAR`;
    refs.sub.textContent = this.rolled.length ? 'Ek boon chuno' : 'Sab boons le liye. Aage badho!';

    ui.clear(refs.grid);
    this.rolled.forEach((d, i) => {
      const st = game.boonStacks(d.id);
      refs.grid.appendChild(
        h('button', { class: `bn-card r-${d.rarity}`, onclick: () => { game.bus.emit('ui:click', d.id); this.pick(ctx, d); } },
          h('em', null, d.rarity.toUpperCase()),
          h('kbd', null, String(i + 1)),
          h('i', { class: 'ic' }, d.icon || '+'),
          h('b', null, st > 0 ? `${d.name} (Lv ${st + 1})` : d.name),
          h('span', null, d.desc))
      );
    });

    ui.clear(refs.owned);
    const seen = new Map();
    for (const id of game.run.boons) seen.set(id, (seen.get(id) || 0) + 1);
    for (const [id, n] of seen) {
      const d = registry.get('boons', id);
      if (d) refs.owned.appendChild(h('div', { class: `bn-chip r-${d.rarity}`, title: d.name }, d.icon || '+', n > 1 ? h('small', null, `x${n}`) : null));
    }

    ui.clear(refs.row);
    refs.row.append(
      ui.button('REROLL  ◆5', () => {
        if (game.save.spend(5)) { this.rolled = game.rollBoons(3, this.wave); this.render(ctx); } else ui.toast('Need ◆ 5');
      }, 'small'),
      ui.button(this.rolled.length ? 'SKIP  +3 ◆' : 'CONTINUE', () => {
        if (this.rolled.length) game.addCurrencyBonus(3);
        game.closeWaveBreak();
      }, 'small')
    );
  }
};
