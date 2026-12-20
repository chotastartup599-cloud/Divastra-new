import '../loadout.css';
import '../../styles/boons.css';
import { registry } from '../../core/Registry.js';

let body = null;
let cur = null;

// Permanent perks + locked boons ko ◆ se kharido.
export default {
  id: 'unlocks',
  layer: 'modal',
  menuEntry: { label: 'UNLOCKS', order: 12 },
  gameoverEntry: { label: 'UNLOCKS', order: 12 },

  build({ ui, h }) {
    body = h('div');
    cur = h('p', { class: 'lo-cur' });
    return h('div', { class: 'card lo-card' }, h('h2', null, 'UNLOCKS'), cur, body,
      h('div', { class: 'btn-row' }, ui.button('BACK', () => ui.hide('unlocks'))));
  },

  show(ctx) { this.render(ctx); },

  render(ctx) {
    const { game, ui, h } = ctx;
    const save = game.save;
    cur.textContent = `◆ ${save.currency}`;
    ui.clear(body);

    const perks = h('div', { class: 'lo-grid' });
    for (const p of registry.all('perks')) {
      const lvl = game.perkLevel(p.id);
      const maxed = lvl >= p.max;
      const cost = maxed ? 0 : p.cost(lvl);
      perks.appendChild(h('button', {
        class: `lo-item${maxed ? ' sel' : ''}`,
        onclick: () => {
          if (maxed) return;
          if (save.spend(cost)) {
            save.set('meta.perks', { ...save.get('meta.perks', {}), [p.id]: lvl + 1 });
            game.bus.emit('ui:click', p.id);
            this.render(ctx);
          } else ui.toast(`Need ◆ ${cost}`);
        }
      }, h('b', null, `${p.name}  ${lvl}/${p.max}`), h('span', null, maxed ? 'MAX' : p.desc(lvl)),
      maxed ? null : h('div', { class: 'tag' }, `◆ ${cost}`)));
    }

    const boons = h('div', { class: 'lo-grid' });
    const locked = registry.all('boons').filter((d) => d.cost > 0);
    for (const d of locked) {
      const key = `boons:${d.id}`;
      const own = save.isUnlocked(key);
      boons.appendChild(h('button', {
        class: `lo-item${own ? ' sel' : ' locked'}`,
        onclick: () => {
          if (own) return;
          if (save.spend(d.cost)) { save.unlock(key); game.bus.emit('ui:click', d.id); this.render(ctx); } else ui.toast(`Need ◆ ${d.cost}`);
        }
      }, h('b', null, `${d.icon || ''} ${d.name}`), h('span', null, d.desc), own ? null : h('div', { class: 'tag' }, `🔒 ◆ ${d.cost}`)));
    }

    body.append(h('h3', null, 'PERKS (permanent)'), perks, h('h3', null, 'BOON POOL'), boons);
  }
};
