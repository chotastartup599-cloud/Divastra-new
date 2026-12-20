// Tejas + koi bhi element => chain lightning. '*' = wildcard.
export default {
  id: 'overload', name: 'OVERLOAD', elements: ['tejas', '*'], color: 0xffe066, order: 9,
  apply(c) {
    c.hurt(c.enemy, c.dmg(40));
    let from = c.pos;
    const hit = new Set([c.enemy]);
    for (let i = 0; i < 3; i++) {
      let best = null, bd = 144;
      for (const e of c.near(12, from)) {
        if (hit.has(e)) continue;
        const d = e.position.distanceToSquared(from);
        if (d < bd) { bd = d; best = e; }
      }
      if (!best) break;
      hit.add(best);
      const to = best.getAimCenter();
      c.game.particles.trail({ from, to, color: 0xffe066, count: 16, size: 0.35, life: 0.25, jitter: 0.5 });
      c.hurt(best, c.dmg(30));
      from = to;
    }
    c.fx.ring(c.pos, 0xffe066, 3);
  }
};
