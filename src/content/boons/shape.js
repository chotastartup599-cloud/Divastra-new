// Epic boons: attack ka shape / behaviour badalte hain. Locked hain, Unlocks screen se kharido.
const flag = (k, per = 1) => (g, n) => { g.run.flags[k] = n * per; };
const soul = (id, name, attack, icon, cost) => ({
  id, name, desc: `Your attack becomes ${attack.toUpperCase()}`, icon, rarity: 'epic', max: 1, cost, minWave: 2,
  available: (g) => g.loadout.attack !== attack,
  apply(g) { g.loadout.attack = attack; }
});

export default [
  { id: 'multi', name: 'Multishot', desc: '+2 side projectiles per shot (55% dmg)', icon: '⋔', rarity: 'epic', max: 2, cost: 80, minWave: 2, apply: flag('multi') },
  { id: 'pierce', name: 'Piercing Light', desc: 'Projectiles pierce +1 enemy', icon: '➤', rarity: 'epic', max: 3, cost: 50, minWave: 2, apply: flag('pierce') },
  { id: 'volatile', name: 'Volatile Shots', desc: 'Projectiles explode on hit', icon: '✺', rarity: 'epic', max: 1, cost: 120, minWave: 3, apply: flag('volatile') },
  { id: 'homing', name: 'Seeking Hearts', desc: 'Projectiles home in on enemies', icon: '❂', rarity: 'epic', max: 2, cost: 70, minWave: 2, apply: flag('homing', 3) },
  soul('soul_burst', 'Rocket Soul', 'burst', '🚀', 60),
  soul('soul_orb', 'Orb Soul', 'orb', '●', 60),
  soul('soul_stream', 'Stream Soul', 'stream', '≋', 60)
];
