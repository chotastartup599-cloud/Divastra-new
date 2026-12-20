import * as THREE from 'three';

const _hand = new THREE.Vector3();
const _away = new THREE.Vector3();

// Rocket-style AoE. Apne paas explode karo to rocket-jump milta hai.
export default {
  id: 'burst', name: 'Nova Burst', desc: 'Explosive rocket. Blast near your feet to rocket-jump.', order: 3, cost: 0,
  energy: 16, cooldown: 0.75, damage: 70, explosion: 4.2, speed: 36, gravity: 2.5,

  update(ctx, dt) {
    const { game, player, aim, element, state } = ctx;
    state.cd = Math.max(0, (state.cd || 0) - dt);
    if (!ctx.held || state.cd > 0 || !ctx.spend(this.energy)) return;
    state.cd = state.cdMax = this.cooldown * ctx.mods.cooldown;
    player.faceAim();

    const hand = player.handPos(_hand);
    const radius = this.explosion;
    game.projectiles.spawn({
      pos: hand.clone(), dir: aim.dir, speed: this.speed * element.speedMul, gravity: this.gravity,
      radius: 0.35 * ctx.mods.projSize, damage: this.damage * element.damageMul, explosion: radius,
      color: element.color, element: element.id, life: 2.5, knockback: 14 * element.knockbackMul, trailSize: 0.35,
      onExplode: (pos) => {
        if (player.center.distanceTo(pos) < radius + 1.2) {
          _away.copy(player.position).sub(pos);
          _away.y = 0;
          if (_away.lengthSq() < 0.01) _away.set(0, 0, 1);
          _away.normalize();
          player.addImpulse(_away.multiplyScalar(11));
          player.velocity.y = Math.max(player.velocity.y, 11.5);
          player.grounded = false;
        }
      }
    });
    game.particles.burst({ pos: hand, color: element.color2, count: 10, speed: 6, size: 0.4, life: 0.25 });
    game.addShake(0.18);
  }
};
