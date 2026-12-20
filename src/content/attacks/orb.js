import * as THREE from 'three';

const _hand = new THREE.Vector3();

// Hold = charge (aura + converging ring), release = orb phenko. Anime-feel hero attack.
export default {
  id: 'orb', name: 'Radiant Orb', desc: 'Hold to charge a swirling orb, release to hurl it.', order: 2, cost: 0,
  chargeTime: 0.9, minEnergy: 10, baseEnergy: 10, chargeEnergy: 20,
  cooldown: 0.35, damage: 26, chargeDamage: 120, speed: 24,

  update(ctx, dt) {
    const { game, player, aim, element, state: s } = ctx;
    s.cd = Math.max(0, (s.cd || 0) - dt);

    if (!s.charging) {
      if (ctx.pressed && s.cd <= 0 && player.energy >= this.minEnergy) {
        s.charging = true;
        s.charge = 0;
        s.ringT = 0;
        s.full = false;
      } else {
        return;
      }
    }

    if (ctx.held) {
      s.charge = Math.min(1, s.charge + dt / (this.chargeTime * ctx.mods.cooldown));
      player.charge = s.charge;
      player.slow = Math.min(player.slow, 0.45);
      player.faceAim();

      const hand = player.handPos(_hand);
      const P = game.particles;
      for (let i = 0; i < 2; i++) {
        const a = Math.random() * Math.PI * 2;
        const b = (Math.random() - 0.5) * Math.PI;
        const r = 1.1 - s.charge * 0.3;
        const dx = Math.cos(a) * Math.cos(b) * r;
        const dy = Math.sin(b) * r;
        const dz = Math.sin(a) * Math.cos(b) * r;
        P.emit({
          pos: { x: hand.x + dx, y: hand.y + dy, z: hand.z + dz },
          vel: { x: -dx / 0.25, y: -dy / 0.25, z: -dz / 0.25 },
          color: i ? element.color2 : element.color, size: 0.25 + s.charge * 0.25, life: 0.25
        });
      }
      P.emit({ pos: hand, vel: null, color: element.color, size: 0.6 + s.charge * 1.3, life: 0.06, alpha: 0.9 });

      s.ringT -= dt;
      if (s.ringT <= 0) {
        s.ringT = 0.24;
        const r = 2.4 + s.charge * 1.6;
        P.ring({ pos: player.position, color: element.color, count: 20, radius: r, speed: -r / 0.35, size: 0.3, life: 0.35, drag: 0, y: 0.08 });
      }
      if (s.charge >= 1 && !s.full) {
        s.full = true;
        game.flash(`#${element.color.toString(16).padStart(6, '0')}`, 90, 0.22);
        P.burst({ pos: hand, color: element.color2, count: 22, speed: 6, size: 0.4, life: 0.35, drag: 2 });
        game.addShake(0.12);
      }
      return;
    }

    this._release(ctx);
  },

  _release(ctx) {
    const { game, player, aim, element, state: s } = ctx;
    const c = s.charge;
    s.charging = false;
    player.charge = 0;
    s.cd = s.cdMax = this.cooldown * ctx.mods.cooldown;
    const hand = player.handPos(_hand);

    if (!ctx.spend(this.baseEnergy + this.chargeEnergy * c)) {
      game.particles.burst({ pos: hand, color: 0x888888, count: 8, speed: 2, size: 0.3, life: 0.3 });
      return;
    }

    player.faceAim();
    game.projectiles.spawn({
      pos: hand.clone(), dir: aim.dir, speed: this.speed * element.speedMul,
      radius: (0.4 + 0.9 * c) * ctx.mods.projSize,
      damage: (this.damage + this.chargeDamage * c) * element.damageMul,
      explosion: 2 + 3.6 * c, color: element.color, element: element.id, life: 3,
      knockback: (8 + 14 * c) * element.knockbackMul, trailSize: 0.3 + 0.5 * c
    });
    game.particles.burst({ pos: hand, color: element.color2, count: 14 + Math.floor(c * 20), speed: 7, size: 0.4, life: 0.35, drag: 2 });
    game.addShake(0.15 + 0.4 * c);
    if (c > 0.6) {
      game.hitStop(0.05, 0.05);
      game.flash(`#${element.color.toString(16).padStart(6, '0')}`, 110, 0.2);
    }
  }
};
