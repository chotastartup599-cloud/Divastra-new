// Perk = permanent upgrade (◆ se kharido, har run me apply). cost(level) = agle level ka daam.
export default [
  { id: 'hp', name: 'Tough Body', max: 5, cost: (l) => 40 * (l + 1), desc: (l) => `+${10 * (l + 1)} max HP`, apply(g, l) { g.mods.maxHp += 10 * l; } },
  { id: 'power', name: 'Sharp Mind', max: 5, cost: (l) => 50 * (l + 1), desc: (l) => `+${4 * (l + 1)}% damage`, apply(g, l) { g.mods.damage *= 1 + 0.04 * l; } },
  { id: 'energy', name: 'Deep Well', max: 5, cost: (l) => 35 * (l + 1), desc: (l) => `+${10 * (l + 1)} max energy`, apply(g, l) { g.mods.maxEnergy += 10 * l; } },
  { id: 'regen', name: 'Calm Breath', max: 4, cost: (l) => 45 * (l + 1), desc: (l) => `+${8 * (l + 1)}% energy regen`, apply(g, l) { g.mods.energyRegen *= 1 + 0.08 * l; } },
  { id: 'fortune', name: 'Fortune', max: 4, cost: (l) => 60 * (l + 1), desc: (l) => `Start each run with +${2 * (l + 1)} ◆`, apply(g, l) { g.addCurrencyBonus(2 * l); } }
];
