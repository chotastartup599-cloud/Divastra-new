const flag = (k) => (g, n) => { g.run.flags[k] = n; };

export default [
  { id: 'twin', name: 'Twin Shadows', desc: '+1 shadow clone', icon: '☯', rarity: 'rare', max: 3, apply(g) { g.mods.cloneCount += 1; } },
  { id: 'echo', name: 'Echo Life', desc: 'Clones last 40% longer', icon: '∞', rarity: 'rare', max: 3, apply(g) { g.mods.cloneLife *= 1.4; } },
  { id: 'wide', name: 'Wide Orbs', desc: '+30% projectile size', icon: '◎', rarity: 'rare', max: 3, apply(g) { g.mods.projSize *= 1.3; } },
  { id: 'phase', name: 'Phase Step', desc: '-25% teleport cooldown', icon: '⌁', rarity: 'rare', max: 3, apply(g) { g.mods.teleportCd *= 0.75; } },
  { id: 'wind', name: 'Second Wind', desc: '+1 air jump', icon: '⇡', rarity: 'rare', max: 2, apply(g) { g.mods.airJumps += 1; g.player.airJumps += 1; } },
  { id: 'alchemist', name: 'Alchemist', desc: 'Reactions deal +40% damage', icon: '⚗', rarity: 'rare', max: 3, apply: flag('react') },
  { id: 'drinker', name: 'Soul Drinker', desc: 'Heal 2 HP per kill', icon: '☠', rarity: 'rare', max: 3, apply: flag('drink') },
  { id: 'gilded', name: 'Gilded Hands', desc: '+3 ◆ at every wave clear', icon: '◆', rarity: 'rare', max: 3, apply: flag('gilded') }
];
