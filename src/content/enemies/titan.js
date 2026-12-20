// Boss: har 5vi wave. phases: hp ratio se neeche jaane par naye moves.
// moves: ring (gol goliyan) | volley (3 aimed) | slam | summon
export default {
  id: 'titan', name: 'Sage Titan', order: 10, boss: true,
  ai: 'boss', element: 'tejas', weak: [], resist: ['tejas'], resistMul: 0.85,
  hp: 2600, speed: 3.2, radius: 2.2, height: 5, damage: 22,
  attackCd: 2.4, windup: 0.9, slamRadius: 7, projSpeed: 15, summon: 'grunt',
  color: 0xffe066, model: 'box', scale: 2.6,
  minWave: 5, cost: 0, weight: 0, score: 400,
  phases: [
    { hp: 1.0, moves: ['volley', 'slam'], speedMul: 1 },
    { hp: 0.66, moves: ['ring', 'volley', 'summon'], speedMul: 1.15 },
    { hp: 0.33, moves: ['ring', 'slam', 'volley', 'ring'], speedMul: 1.35 }
  ],
  drop: { hp: 1, en: 1, shard: 1 }
};
