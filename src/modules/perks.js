import { registry } from '../core/Registry.js';

// Permanent perks har run ki shuruaat me apply hote hain (player reset se pehle, isliye order chhota).
export default {
  id: 'perks',
  order: 2,

  init(game) {
    game.perkLevel = (id) => game.save.get('meta.perks', {})[id] || 0;
  },

  onRunStart(game) {
    for (const def of registry.all('perks')) {
      const lvl = game.perkLevel(def.id);
      if (lvl > 0) def.apply(game, lvl);
    }
  }
};
