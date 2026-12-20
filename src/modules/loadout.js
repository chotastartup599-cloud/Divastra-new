import { registry } from '../core/Registry.js';

export const DEFAULT_LOADOUT = { attack: 'stream', element: 'agni', shadow: 'clone', move: 'behind' };
const KINDS = { attack: 'attacks', element: 'elements', shadow: 'shadows', move: 'moves' };

// Run ke stat modifiers. Boons (Step 4) inhe badlenge: game.mods.damage *= 1.2 etc.
export function defaultMods() {
  return {
    damage: 1, cooldown: 1, energyCost: 1, energyRegen: 1, speed: 1,
    maxHp: 100, maxEnergy: 100, hpRegen: 1,
    cloneCount: 0, cloneLife: 1, teleportCd: 1, projSize: 1, crit: 0.05, airJumps: 1
  };
}

function resolve(game) {
  const saved = game.save.get('meta.loadout', {});
  const lo = {};
  for (const [slot, kind] of Object.entries(KINDS)) {
    lo[slot] = registry.has(kind, saved[slot]) ? saved[slot] : DEFAULT_LOADOUT[slot];
  }
  game.loadout = lo;
  game.bus.emit('loadout', lo);
}

export default {
  id: 'loadout',
  order: 1,

  init(game) {
    game.save.registerDefaults({ meta: { loadout: { ...DEFAULT_LOADOUT } } });
    game.enemies = game.enemies || [];
    game.cd = { attack: { t: 0, max: 1 }, shadow: { t: 0, max: 1 }, teleport: { t: 0, max: 1 } };
    game.mods = defaultMods();
    resolve(game);

    game.spendEnergy = (n) => {
      const p = game.player;
      if (!p) return false;
      const c = n * game.mods.energyCost;
      if (p.energy < c) return false;
      p.energy -= c;
      return true;
    };

    // Menu me chuna hua loadout save hota hai; run start pe apply hota hai
    game.setLoadout = (patch) => {
      game.save.set('meta.loadout', { ...game.save.get('meta.loadout', {}), ...patch });
      resolve(game);
    };
  },

  onRunStart(game) {
    game.mods = defaultMods();
    resolve(game);
    for (const k of Object.keys(game.cd)) game.cd[k].t = 0;
  }
};
