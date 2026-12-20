import { fmtTime } from '../dom.js';

let refs = null;

export default {
  id: 'gameover',
  layer: 'main',
  state: 'gameover',

  build({ game, ui, h }) {
    refs = {
      title: h('h2', { class: 'bad' }, 'FALLEN'),
      stats: h('div', { class: 'stat-grid' }),
      badges: h('div', { class: 'badges' }),
      earned: h('p', { class: 'earned' }),
      total: h('p', null),
      list: h('div', { class: 'menu-list' })
    };
    return h('div', { class: 'card' }, refs.title, refs.stats, refs.badges, refs.earned, refs.total, refs.list);
  },

  show({ game, ui, h }, result) {
    const r = result || {};
    const win = r.reason === 'victory';
    refs.title.textContent = win ? 'VICTORY' : 'FALLEN';
    refs.title.className = win ? '' : 'bad';

    ui.clear(refs.stats);
    const stat = (label, val) => h('div', { class: 'stat' }, h('b', null, String(val)), h('span', null, label));
    refs.stats.append(
      stat('Wave', r.wave ?? 0),
      stat('Score', r.score ?? 0),
      stat('Kills', r.kills ?? 0),
      stat('Time', fmtTime(r.time))
    );

    ui.clear(refs.badges);
    if (r.newBestScore) refs.badges.appendChild(h('span', { class: 'badge' }, 'NEW BEST SCORE'));
    if (r.newBestWave) refs.badges.appendChild(h('span', { class: 'badge' }, 'NEW BEST WAVE'));

    refs.earned.textContent = `+${r.currencyEarned ?? 0} ◆ earned`;
    refs.total.textContent = `Total: ◆ ${game.save.currency}`;

    ui.clear(refs.list);
    refs.list.appendChild(ui.button('PLAY AGAIN', () => game.startRun(), 'primary'));
    for (const e of ui.entries('gameoverEntry')) {
      refs.list.appendChild(ui.button(e.label, () => ui.show(e.id)));
    }
    refs.list.appendChild(ui.button('MAIN MENU', () => game.toMenu()));
  }
};
