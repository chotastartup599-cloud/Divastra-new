export default {
  id: 'frost', name: 'FROST', elements: ['jal', 'vayu'], color: 0x9ae6ff, order: 4,
  apply(c) {
    c.fx.ring(c.pos, 0x9ae6ff, 3.8);
    for (const e of c.near(3.8)) { c.hurt(e, c.dmg(18)); c.status(e, 'freeze', e.def.boss ? 0.7 : 1.8, 1); }
  }
};
