import '../loadout.css';
import { registry } from '../../core/Registry.js';

const SECTIONS = [
  { slot: 'attack', kind: 'attacks', title: 'ATTACK' },
  { slot: 'element', kind: 'elements', title: 'ELEMENT' },
  { slot: 'shadow', kind: 'shadows', title: 'SHADOW' },
  { slot: 'move', kind: 'moves', title: 'TELEPORT' }
];

const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;
let body = null;
let curLabel = null;

// Loadout + unlock store. def.cost > 0 => ◆ se unlock hota hai. Naye content files automatically yahan aa jate hain.
export default {
  id: 'loadout',
  layer: 'modal',
  menuEntry: { label: 'LOADOUT', order: 10 },
  gameoverEntry: { label: 'LOADOUT', order: 10 },

  build({ game, ui, h }) {
    body = h('div');
    curLabel = h('p', { class: 'lo-cur' });
    return h(
      'div',
      { class: 'card lo-card' },
      h('h2', null, 'LOADOUT'),
      curLabel,
      body,
      h('div', { class: 'btn-row' }, ui.button('BACK', () => ui.hide('loadout')))
    );
  },

  show(ctx) {
    this.render(ctx);
  },

  render({ game, ui, h }) {
    const save = game.save;
    curLabel.textContent = `◆ ${save.currency}`;
    ui.clear(body);
    const chosen = save.get('meta.loadout', {});

    for (const s of SECTIONS) {
      const grid = h('div', { class: 'lo-grid' });
      for (const def of registry.all(s.kind)) {
        const key = `${s.kind}:${def.id}`;
        const cost = def.cost || 0;
        const unlocked = cost === 0 || save.isUnlocked(key);
        const sel = chosen[s.slot] === def.id;
        const item = h(
          'button',
          {
            class: `lo-item${sel ? ' sel' : ''}${unlocked ? '' : ' locked'}`,
            style: def.color ? { borderColor: sel ? hex(def.color) : undefined } : null,
            onclick: () => {
              game.bus.emit('ui:click', def.id);
              if (!unlocked) {
                if (save.spend(cost)) {
                  save.unlock(key);
                  game.setLoadout({ [s.slot]: def.id });
                } else {
                  ui.toast(`Need ◆ ${cost}`);
                }
              } else {
                game.setLoadout({ [s.slot]: def.id });
              }
              this.render({ game, ui, h });
            }
          },
          h('b', null, def.name),
          h('span', null, def.desc || ''),
          unlocked ? null : h('div', { class: 'tag' }, `🔒 ◆ ${cost}`)
        );
        grid.appendChild(item);
      }
      body.append(h('h3', null, s.title), grid);
    }
  }
};
