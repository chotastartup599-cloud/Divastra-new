// Boon = run ke beech milne wala upgrade. Ek file me array bhi chalta hai (ya ek file = ek boon).
// Fields: id, name, desc, icon, rarity (common|rare|epic), max, cost (0 = shuru se unlocked, >0 = Unlocks screen se kharido),
//         minWave, available(game), apply(game, stacks)
const mod = (k, f) => (g) => { g.mods[k] = f(g.mods[k] ?? 1); };

export default [
  { id: 'power', name: 'Power Surge', desc: '+15% damage', icon: '⚔', rarity: 'common', max: 5, apply: mod('damage', (v) => v * 1.15) },
  { id: 'quick', name: 'Quick Hands', desc: '-10% cooldowns', icon: '⏱', rarity: 'common', max: 4, apply: mod('cooldown', (v) => v * 0.9) },
  {
    id: 'reserve', name: 'Deep Reserve', desc: '+20 max energy', icon: '◈', rarity: 'common', max: 4,
    apply(g) { g.mods.maxEnergy += 20; g.player.maxEnergy += 20; g.player.energy += 20; }
  },
  {
    id: 'vital', name: 'Vitality', desc: '+20 max HP, heal 20', icon: '♥', rarity: 'common', max: 5,
    apply(g) { g.mods.maxHp += 20; g.player.maxHp += 20; g.player.hp += 20; }
  },
  { id: 'swift', name: 'Swift Step', desc: '+8% move speed', icon: '»', rarity: 'common', max: 4, apply: mod('speed', (v) => v * 1.08) },
  { id: 'flow', name: 'Energy Flow', desc: '+25% energy regen', icon: '≈', rarity: 'common', max: 4, apply: mod('energyRegen', (v) => v * 1.25) },
  { id: 'magnet', name: 'Magnet', desc: '+50% pickup range', icon: '⊙', rarity: 'common', max: 3, apply(g) { g.mods.pickupRange = (g.mods.pickupRange || 1) + 0.5; } },
  { id: 'spark', name: 'Lucky Spark', desc: '+8% crit chance', icon: '✦', rarity: 'common', max: 4, apply(g) { g.mods.crit += 0.08; } }
];
