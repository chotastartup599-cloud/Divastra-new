export default {
  id: 'inferno', name: 'INFERNO', elements: ['agni', 'vayu'], color: 0xff7b00, order: 2,
  apply(c) {
    c.fx.ring(c.pos, 0xff7b00, 5.2);
    for (const e of c.near(5.2)) { c.hurt(e, c.dmg(22)); c.status(e, 'burn', 4, c.dmg(9)); }
  }
};
