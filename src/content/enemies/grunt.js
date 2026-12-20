// Enemy data. Naya enemy = nayi file. ai: melee | ranged | slam | boss
export default {
  id: 'grunt', name: 'Stone Husk', order: 1,
  ai: 'melee', element: 'prithvi', weak: ['vayu'], resist: ['prithvi'],
  hp: 90, speed: 4.6, radius: 0.8, height: 2.2, damage: 12,
  attackRange: 2.2, attackCd: 1.4, windup: 0.45, lunge: 11,
  color: 0xc28e5c, model: 'box', scale: 1,
  minWave: 1, cost: 1, weight: 10, score: 10,
  drop: { hp: 0.14, en: 0.14, shard: 0.25 }
};
