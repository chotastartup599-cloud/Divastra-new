// Reaction data. elements: [a, b] (order matter nahi). apply(ctx) chalta hai.
// ctx: game, enemy, pos, dmg(n), hurt(e,n), near(r), status(e,name,dur,val), fx
export default {
  id: 'steam', name: 'STEAM', elements: ['agni', 'jal'], color: 0xdff6ff, order: 1,
  apply(c) {
    c.fx.ring(c.pos, 0xdff6ff, 4.2);
    for (const e of c.near(4.2)) { c.hurt(e, c.dmg(34)); c.status(e, 'slow', 3, 0.45); }
  }
};
