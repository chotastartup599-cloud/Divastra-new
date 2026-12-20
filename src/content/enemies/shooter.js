export default {
  id: 'shooter', name: 'Ember Archer', order: 3,
  ai: 'ranged', element: 'agni', weak: ['jal'], resist: ['agni'],
  hp: 70, speed: 3.8, radius: 0.7, height: 2.1, damage: 9,
  prefDist: 15, attackCd: 2.0, windup: 0.5, projSpeed: 17,
  color: 0xff6b35, model: 'cone', scale: 1,
  minWave: 3, cost: 2, weight: 6, score: 18,
  drop: { hp: 0.18, en: 0.18, shard: 0.3 }
};
