import * as THREE from 'three';

const _dir = new THREE.Vector3();
const _end = new THREE.Vector3();
const _oc = new THREE.Vector3();
const _r = new THREE.Vector3();

// Attack def contract: update(ctx, dt) har frame chalta hai.
// ctx: game, player, aim, element, mods, held, pressed, released, state (persistent),
//      spend(energy) -> bool, damage(enemy, amount, opts)
// state.cd / state.cdMax HUD cooldown ke liye.
export default {
  id: 'stream', name: 'Gale Stream', desc: 'Hold to rapid-fire. Steady and easy.', order: 1, cost: 0,
  energy: 1.5, cooldown: 0.075, damage: 9, range: 70, spread: 0.014,

  update(ctx, dt) {
    const { game, player, aim, element, state } = ctx;
    state.cd = Math.max(0, (state.cd || 0) - dt);
    if (!ctx.held || state.cd > 0 || !ctx.spend(this.energy)) return;
    state.cd = state.cdMax = this.cooldown * ctx.mods.cooldown;
    player.faceAim();

    _dir.copy(aim.dir);
    if (!aim.target) {
      _r.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(this.spread * 2);
      _dir.add(_r).normalize();
    }

    let best = null;
    let bestT = this.range;
    for (const e of game.enemies) {
      if (!e.alive) continue;
      _oc.copy(e.getAimCenter()).sub(aim.origin);
      const t = _oc.dot(_dir);
      if (t < 0 || t > bestT) continue;
      const perp = _oc.addScaledVector(_dir, -t).length();
      if (perp <= e.getHitRadius() + 0.15) {
        bestT = t;
        best = e;
      }
    }

    _end.copy(aim.origin).addScaledVector(_dir, bestT);
    game.particles.trail({
      from: aim.origin, to: _end, color: element.color,
      count: Math.max(2, Math.min(20, Math.floor(bestT / 2.5))), size: 0.18, life: 0.09, jitter: 0.04
    });
    game.particles.burst({ pos: aim.origin, color: element.color2, count: 2, speed: 3, size: 0.3, life: 0.08 });

    if (best) {
      ctx.damage(best, this.damage * element.damageMul, {
        pos: _end.clone(),
        knockback: _dir.clone().multiplyScalar(1.2 * element.knockbackMul)
      });
    }
  }
};
