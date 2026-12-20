// Settings (modal). Menu aur Pause dono se khulti hai.
const syncers = [];

export default {
  id: 'settings',
  layer: 'modal',
  menuEntry: { label: 'SETTINGS', order: 90 },
  pauseEntry: { label: 'SETTINGS', order: 10 },

  build({ game, ui, h }) {
    const slider = (label, key, min, max, step, fmt) => {
      const val = h('span', { class: 'val' });
      const input = h('input', { type: 'range', min, max, step });
      input.addEventListener('input', () => {
        const v = parseFloat(input.value);
        val.textContent = fmt(v);
        game.setSetting(key, v);
      });
      syncers.push(() => {
        input.value = game.settings[key];
        val.textContent = fmt(game.settings[key]);
      });
      return h('label', { class: 'row' }, h('span', { class: 'lbl' }, label), input, val);
    };

    const select = (label, key, options) => {
      const sel = h('select', null, options.map(([v, t]) => h('option', { value: v }, t)));
      sel.addEventListener('change', () => game.setSetting(key, sel.value));
      syncers.push(() => {
        sel.value = game.settings[key];
      });
      return h('label', { class: 'row' }, h('span', { class: 'lbl' }, label), sel);
    };

    const toggle = (label, key) => {
      const cb = h('input', { type: 'checkbox' });
      cb.addEventListener('change', () => game.setSetting(key, cb.checked));
      syncers.push(() => {
        cb.checked = !!game.settings[key];
      });
      return h('label', { class: 'row' }, h('span', { class: 'lbl grow' }, label), cb);
    };

    const pct = (v) => `${Math.round(v * 100)}%`;
    const mult = (v) => `${v.toFixed(2)}x`;

    const rows = h(
      'div',
      { class: 'rows' },
      slider('Volume', 'volume', 0, 1, 0.05, pct),
      toggle('Mute', 'muted'),
      slider('Look Sensitivity', 'sensitivity', 0.4, 2.5, 0.05, mult),
      select('Graphics', 'quality', [
        ['auto', 'Auto'],
        ['low', 'Low (mobile)'],
        ['medium', 'Medium'],
        ['high', 'High']
      ]),
      select('Controls', 'controlMode', [
        ['auto', 'Auto detect'],
        ['touch', 'Touch (mobile)'],
        ['keyboard', 'Keyboard + Mouse']
      ]),
      slider('Touch Button Size', 'touchScale', 0.7, 1.4, 0.05, mult),
      toggle('Screen Shake', 'screenShake'),
      toggle('Auto Fullscreen (touch)', 'autoFullscreen')
    );

    return h(
      'div',
      { class: 'card' },
      h('h2', null, 'SETTINGS'),
      rows,
      h(
        'div',
        { class: 'btn-row' },
        ui.button('FULLSCREEN', () => game.toggleFullscreen(), 'small'),
        ui.button(
          'RESET PROGRESS',
          () => {
            if (window.confirm('Saari progress delete ho jayegi. Pakka?')) {
              game.save.reset();
              window.location.reload();
            }
          },
          'small danger'
        )
      ),
      h('div', { class: 'btn-row' }, ui.button('BACK', () => ui.hide('settings')))
    );
  },

  show() {
    for (const s of syncers) s();
  }
};
