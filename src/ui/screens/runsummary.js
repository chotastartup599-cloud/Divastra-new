import '../../styles/boons.css';
import { registry } from '../../core/Registry.js';
import { fmtTime } from '../dom.js';

let refs = null;

// Game over ke baad: is run me kya hua (boons, reactions, kills).
export default {
  id: 'runsummary',
  layer: 'modal',
  gameoverEntry: { label: 'RUN SUMMARY', order: 5 },

  build({ ui, h }) {
    refs = { list: h('div', { class: 'bn-sum' }), owned: h('div', { class: 'bn-owned' }) };
    return h('div', { class: 'card' }, h('h2', null, 'RUN SUMMARY'), refs.list, h('h3', null, 'BOONS'), refs.owned,
      h('div', { class: 'btn-row' }, ui.button('BACK', () => ui.hide('runsummary'))));
  },

  show({ game, ui, h }) {
    const r = game.lastResult || {};
    ui.clear(refs.list);
    const row = (a, b) => h('div', null, h('span', null, a), h('b', null, String(b)));
    refs.list.append(
      row('Wave reached', r.wave ?? 0), row('Score', r.score ?? 0), row('Kills', r.kills ?? 0),
      row('Reactions', r.stats?.reactions ?? 0), row('Time', fmtTime(r.time)), row('◆ earned', r.currencyEarned ?? 0)
    );
    ui.clear(refs.owned);
    const seen = new Map();
    for (const id of r.boons || []) seen.set(id, (seen.get(id) || 0) + 1);
    if (!seen.size) refs.owned.appendChild(h('span', null, 'Koi boon nahi liya'));
    for (const [id, n] of seen) {
      const d = registry.get('boons', id);
      if (d) refs.owned.appendChild(h('div', { class: `bn-chip r-${d.rarity}`, title: d.name }, `${d.icon || '+'} ${d.name}`, n > 1 ? h('small', null, `x${n}`) : null));
    }
  }
};
