export default {
  id: 'mud', name: 'MUD TRAP', elements: ['jal', 'prithvi'], color: 0x8d6e4a, order: 5,
  apply(c) {
    c.fx.ring(c.pos, 0x8d6e4a, 4.6);
    for (const e of c.near(4.6)) { c.hurt(e, c.dmg(16)); c.status(e, 'slow', 4.5, 0.25); }
  }
};
