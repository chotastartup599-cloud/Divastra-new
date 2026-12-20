// "How to Play" (modal). Device ke hisaab se PC ya Touch controls dikhata hai.
let body = null;

const PC = [
  ['Move', 'W A S D / Arrows'],
  ['Look / Aim', 'Mouse'],
  ['Attack (hold)', 'Left Click / F'],
  ['Shadow Clones', 'Right Click / Q'],
  ['Teleport', 'T / Shift'],
  ['Jump', 'Space'],
  ['Special / Use', 'R / E'],
  ['Pause', 'Esc / P']
];

const TOUCH = [
  ['Move', 'Left thumb joystick'],
  ['Look / Aim', 'Drag on right side'],
  ['Attack', 'ATK button (hold)'],
  ['Shadow Clones', 'SHD button'],
  ['Teleport', 'TP button'],
  ['Jump', 'JMP button'],
  ['Pause', 'II button (top right)']
];

export default {
  id: 'controls',
  layer: 'modal',
  menuEntry: { label: 'HOW TO PLAY', order: 30 },
  pauseEntry: { label: 'HOW TO PLAY', order: 20 },

  build({ game, ui, h }) {
    body = h('div');
    return h(
      'div',
      { class: 'card wide' },
      h('h2', null, 'HOW TO PLAY'),
      body,
      h('div', { class: 'btn-row' }, ui.button('BACK', () => ui.hide('controls')))
    );
  },

  show({ game, ui, h }) {
    ui.clear(body);
    const list = game.input.touchMode ? TOUCH : PC;
    body.append(
      h('h3', null, game.input.touchMode ? 'TOUCH CONTROLS' : 'KEYBOARD + MOUSE'),
      h(
        'div',
        { class: 'help-list' },
        list.map(([k, v]) => h('div', { class: 'help-item' }, h('span', null, k), h('b', null, v)))
      ),
      h('h3', null, 'GOAL'),
      h(
        'p',
        null,
        'Waves se bacho aur enemies ko hatao. Har wave ke baad ek boon choose karo. Do alag elements ek enemy pe jaldi lagao to chemistry reaction trigger hota hai.'
      )
    );
  }
};
