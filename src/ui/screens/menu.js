import { CONFIG } from '../../core/Config.js';

let refs = null;

export default {
  id: 'menu',
  layer: 'main',
  state: 'menu',

  build({ game, ui, h }) {
    refs = {
      best: h('p', { class: 'menu-best' }),
      currency: h('p', { class: 'menu-currency' }),
      list: h('div', { class: 'menu-list' })
    };
    return h(
      'div',
      { class: 'card' },
      h('h1', { class: 'logo' }, CONFIG.GAME.TITLE),
      h('p', { class: 'tagline' }, CONFIG.GAME.TAGLINE),
      refs.best,
      refs.currency,
      refs.list,
      h('p', { class: 'version' }, `v${CONFIG.GAME.VERSION}`)
    );
  },

  show({ game, ui }) {
    const d = game.save.data;
    refs.best.textContent = `Best Wave ${d.bestWave}  •  Best Score ${d.bestScore}`;
    refs.currency.textContent = `◆ ${d.currency}`;

    ui.clear(refs.list);
    refs.list.appendChild(ui.button('PLAY', () => game.startRun(), 'primary'));
    for (const e of ui.entries('menuEntry')) {
      refs.list.appendChild(ui.button(e.label, () => ui.show(e.id)));
    }
  }
};
