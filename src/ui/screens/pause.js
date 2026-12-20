// Pause menu: game.pause() se khulta hai (Esc / P / II button / tab switch / pointer-lock loss)
let refs = null;

export default {
  id: 'pause',
  layer: 'main',
  state: 'paused',

  build({ game, ui, h }) {
    refs = { list: h('div', { class: 'menu-list' }), stats: h('p', null) };
    return h('div', { class: 'card' }, h('h2', null, 'PAUSED'), refs.stats, refs.list);
  },

  show({ game, ui }) {
    const r = game.run;
    refs.stats.textContent = `Wave ${r.wave}  •  Score ${r.score}  •  Kills ${r.kills}`;

    ui.clear(refs.list);
    refs.list.appendChild(ui.button('RESUME', () => game.resume(), 'primary'));
    for (const e of ui.entries('pauseEntry')) {
      refs.list.appendChild(ui.button(e.label, () => ui.show(e.id)));
    }
    refs.list.appendChild(ui.button('RESTART RUN', () => game.startRun()));
    refs.list.appendChild(ui.button('QUIT TO MENU', () => game.toMenu(), 'danger'));
  }
};
