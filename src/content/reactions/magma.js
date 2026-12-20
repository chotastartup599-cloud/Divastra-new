export default {
  id: 'magma', name: 'MAGMA', elements: ['agni', 'prithvi'], color: 0xff3d00, order: 3,
  apply(c) {
    c.fx.ring(c.pos, 0xff3d00, 3.2);
    c.hurt(c.enemy, c.dmg(85));
    c.status(c.enemy, 'burn', 5, c.dmg(12));
    for (const e of c.near(3.2)) if (e !== c.enemy) c.hurt(e, c.dmg(25));
  }
};
