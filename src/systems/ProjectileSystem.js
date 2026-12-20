import * as THREE from 'three';

const _tmp = new THREE.Vector3();

// Shared projectiles (player + enemy). Koi PointLight nahi, sirf glow mesh + particle trail.
// spawn({ pos, dir, speed, gravity, life, radius, color, damage, element, explosion, homing,
//         pierce, owner:'player'|'enemy', knockback, trailSize, onHit(enemy), onExplode(pos, p) })
export class ProjectileSystem {
  constructor(game) {
    this.game = game;
    this.list = [];
    this.geo = new THREE.SphereGeometry(1, 10, 8);
    this.cache = new Map();
  }

  _mats(color) {
    let m = this.cache.get(color);
    if (!m) {
      const c = new THREE.Color(color);
      m = {
        core: new THREE.MeshBasicMaterial({ color: c.clone().multiplyScalar(2.4) }),
        glow: new THREE.MeshBasicMaterial({
          color: c, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false
        })
      };
      this.cache.set(color, m);
    }
    return m;
  }

  spawn(o) {
    const radius = o.radius ?? 0.3;
    const m = this._mats(o.color ?? 0xffffff);
    const group = new THREE.Group();
    const core = new THREE.Mesh(this.geo, m.core);
    core.scale.setScalar(radius * 0.7);
    const glow = new THREE.Mesh(this.geo, m.glow);
    glow.scale.setScalar(radius * 1.5);
    group.add(core, glow);
    group.position.copy(o.pos);
    this.game.scene.add(group);

    const p = {
      mesh: group, glow, radius, pos: group.position, vy: 0, trailT: 0, hit: new Set(), glowBase: radius * 1.5,
      dir: o.dir.clone().normalize(),
      speed: o.speed ?? 30, gravity: o.gravity ?? 0, life: o.life ?? 3,
      color: o.color ?? 0xffffff, damage: o.damage ?? 10, element: o.element,
      explosion: o.explosion ?? 0, homing: o.homing ?? 0, pierce: o.pierce ?? 0,
      owner: o.owner ?? 'player', knockback: o.knockback ?? 0, trailSize: o.trailSize ?? radius * 0.8,
      onHit: o.onHit, onExplode: o.onExplode
    };
    this.list.push(p);
    return p;
  }

  clear() {
    for (const p of this.list) this.game.scene.remove(p.mesh);
    this.list.length = 0;
  }

  _remove(i) {
    this.game.scene.remove(this.list[i].mesh);
    this.list.splice(i, 1);
  }

  update(dt) {
    const game = this.game;
    const enemies = game.enemies || [];
    const R = (game.arena?.radius ?? 45) + 25;

    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.life -= dt;

      if (p.homing > 0 && p.owner === 'player') {
        let best = null;
        let bd = Infinity;
        for (const e of enemies) {
          if (!e.alive) continue;
          const d = e.position.distanceToSquared(p.pos);
          if (d < bd) { bd = d; best = e; }
        }
        if (best) {
          _tmp.copy(best.getAimCenter()).sub(p.pos).normalize();
          p.dir.lerp(_tmp, Math.min(1, p.homing * dt)).normalize();
        }
      }

      p.pos.addScaledVector(p.dir, p.speed * dt);
      p.vy -= p.gravity * dt;
      p.pos.y += p.vy * dt;

      p.trailT -= dt;
      if (p.trailT <= 0) {
        p.trailT = 0.02;
        game.particles.emit({
          pos: p.pos, vel: { x: (Math.random() - 0.5) * 0.6, y: (Math.random() - 0.5) * 0.6, z: (Math.random() - 0.5) * 0.6 },
          color: p.color, size: p.trailSize, life: 0.25, alpha: 0.8
        });
      }
      p.glow.scale.setScalar(p.glowBase * (1 + Math.sin(game.elapsed * 30 + i) * 0.12));

      let done = false;

      if (p.owner === 'player') {
        for (const e of enemies) {
          if (!e.alive || p.hit.has(e)) continue;
          if (p.pos.distanceTo(e.getAimCenter()) < p.radius + e.getHitRadius()) {
            if (p.explosion > 0) {
              this._explode(p);
              done = true;
            } else {
              game.dealDamage(e, p.damage, {
                element: p.element, pos: p.pos.clone(), knockback: p.dir.clone().multiplyScalar(p.knockback)
              });
              p.hit.add(e);
              p.onHit?.(e);
              game.particles.burst({ pos: p.pos, color: p.color, count: 6, speed: 4, size: 0.3, life: 0.25 });
              if (p.pierce > 0) p.pierce--;
              else done = true;
            }
            break;
          }
        }
      } else {
        const pl = game.player;
        if (pl && pl.alive && p.pos.distanceTo(pl.center) < p.radius + 0.7) {
          pl.takeDamage(p.damage, p);
          game.particles.burst({ pos: p.pos, color: p.color, count: 8, speed: 4, size: 0.3, life: 0.25 });
          done = true;
        }
      }

      if (!done && p.pos.y <= 0.12) {
        if (p.explosion > 0) this._explode(p);
        else game.particles.burst({ pos: p.pos, color: p.color, count: 5, speed: 3, size: 0.25, life: 0.2 });
        done = true;
      }
      if (!done && p.life <= 0) {
        if (p.explosion > 0) this._explode(p);
        done = true;
      }
      if (!done && Math.hypot(p.pos.x, p.pos.z) > R) done = true;

      if (done) this._remove(i);
    }
  }

  _explode(p) {
    const game = this.game;
    const pos = p.pos.clone();
    const r = p.explosion;
    const P = game.particles;
    P.burst({ pos, color: p.color, count: Math.min(60, 20 + Math.floor(r * 8)), speed: r * 2.4, size: 0.55, life: 0.6, gravity: 3, drag: 1.5 });
    P.burst({ pos, color: 0xffffff, count: 10, speed: r * 1.2, size: 0.5, life: 0.25 });
    P.ring({ pos, color: p.color, count: 36, radius: 0.5, speed: r * 4, size: 0.5, life: 0.5 });
    game.addShake(0.12 + r * 0.06);
    if (r > 3) {
      game.hitStop(0.05, 0.05);
      game.flash(`#${new THREE.Color(p.color).getHexString()}`, 90, 0.16);
    }

    if (p.owner === 'player') {
      for (const e of game.enemies || []) {
        if (!e.alive) continue;
        const hr = e.getHitRadius();
        const d = e.getAimCenter().distanceTo(pos);
        if (d < r + hr) {
          const falloff = 1 - (d / (r + hr)) * 0.5;
          const push = e.position.clone().sub(pos).setY(0);
          if (push.lengthSq() < 0.01) push.set(0, 0, 1);
          push.normalize().multiplyScalar(p.knockback * falloff);
          game.dealDamage(e, p.damage * falloff, { element: p.element, pos: e.getAimCenter(), knockback: push });
        }
      }
    }
    p.onExplode?.(pos, p);
    game.bus.emit('explosion', { pos, radius: r, element: p.element, owner: p.owner });
  }
}
