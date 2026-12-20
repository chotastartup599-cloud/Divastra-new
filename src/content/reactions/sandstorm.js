export default {
  id: 'sandstorm', name: 'SANDSTORM', elements: ['vayu', 'prithvi'], color: 0xe9c28f, order: 6,
  apply(c) {
    c.fx.ring(c.pos, 0xe9c28f, 5.5);
    for (const e of c.near(5.5)) {
      c.hurt(e, c.dmg(20));
      c.pull(e, 7);
    }
  }
};
