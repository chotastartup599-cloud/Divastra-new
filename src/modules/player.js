import * as THREE from 'three';
import { registry } from '../core/Registry.js';

const lerpAngle = (a, b, t) => {
  const d = ((((b - a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
  return a + d * t;
};

class PlayerEntity {
  constructor(game) {
    this.game = game;
    this.group = new THREE.Group();
    this.velocity = new THREE.Vector3();
    this.impulse = new THREE.Vector3();
    this._center = new THREE.Vector3();
    this.colorId = null;
    this._build();
    game.scene.add(this.group);
    this.group.visible = false;
    this.reset();
  }

  _build() {
    const body = new THREE.MeshStandardMaterial({ color: 0xe6eef2, metalness: 0.5, roughness: 0.35 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1d2430, metalness: 0.5, roughness: 0.5 });
    this.accent = new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00e5ff, emissiveIntensity: 2.2 });
    const box = (w, h, d, mat, x, y, z, parent = this.group) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      parent.add(m);
      return m;
    };
    this.torso = box(0.75, 0.9, 0.45, body, 0, 1.25, 0);
    box(0.45, 0.45, 0.45, dark, 0, 1.95, 0);
    box(0.38, 0.12, 0.06, this.accent, 0, 1.96, 0.23);
    box(0.4, 0.55, 0.22, this.accent, 0, 1.3, -0.32);
    box(0.2, 0.2, 0.55, dark, 0.5, 1.3, 0.3);
    box(0.14, 0.14, 0.08, this.accent, 0.5, 1.3, 0.6);

    this.legs = [-0.2, 0.2].map((x) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, 0.8, 0);
      box(0.25, 0.8, 0.25, dark, 0, -0.4, 0, pivot);
      this.group.add(pivot);
      return pivot;
    });
  }

  reset() {
    const m = this.game.mods;
    this.group.position.set(0, 0, 0);
    this.group.rotation.y = 0;
    this.velocity.set(0, 0, 0);
    this.impulse.set(0, 0, 0);
    this.maxHp = m.maxHp;
    this.maxEnergy = m.maxEnergy;
    this.hp = this.maxHp;
    this.energy = this.maxEnergy;
    this.alive = true;
    this.grounded = true;
    this.airJumps = m.airJumps;
    this.iFrames = 0;
    this.hitCd = 0;
    this.charge = 0;
    this.slow = 1;
    this.faceTimer = 0;
    this.walk = 0;
  }

  get position() { return this.group.position; }

  get center() {
    return this._center.set(this.group.position.x, this.group.position.y + 1.1, this.group.position.z);
  }

  handPos(out) {
    const th = this.group.rotation.y;
    const x = 0.5, y = 1.3, z = 0.75;
    return out.set(
      this.group.position.x + x * Math.cos(th) + z * Math.sin(th),
      this.group.position.y + y,
      this.group.position.z - x * Math.sin(th) + z * Math.cos(th)
    );
  }

  faceAim() { this.faceTimer = 0.5; }

  addImpulse(v) { this.impulse.x += v.x; this.impulse.z += v.z; }

  teleportTo(pos) {
    this.group.position.copy(pos);
    this.group.position.y = Math.max(0, pos.y);
    this.velocity.set(0, 0, 0);
    this.impulse.set(0, 0, 0);
    this.iFrames = 0.3;
  }

  heal(n) { this.hp = Math.min(this.maxHp, this.hp + n); }

  takeDamage(amount) {
    if (!this.alive || this.iFrames > 0 || this.hitCd > 0) return false;
    this.hp = Math.max(0, this.hp - amount);
    this.hitCd = 0.5;
    const g = this.game;
    g.addShake(0.35);
    g.flash('#ff4d6d', 130, 0.3);
    g.particles.burst({ pos: this.center, color: 0xff4d6d, count: 10, speed: 5, size: 0.35, life: 0.3 });
    g.bus.emit('player:damage', { amount, hp: this.hp });
    return true;
  }
}

export default {
  id: 'player',
  order: 20,

  init(game) {
    this.player = new PlayerEntity(game);
    game.player = this.player;
  },

  onReset() { this.player.group.visible = false; },

  onRunStart(game) {
    this.player.reset();
    this.player.group.visible = true;
    this.syncColor(game, true);
  },

  onRunEnd() { this.player.group.visible = false; },

  syncColor(game, force = false) {
    const id = game.loadout?.element;
    if (!force && id === this.player.colorId) return;
    const el = registry.get('elements', id);
    if (el) this.player.accent.color.setHex(el.color), this.player.accent.emissive.setHex(el.color);
    this.player.colorId = id;
  },

  update(dt, game) {
    const p = this.player;
    const m = game.mods;
    const rig = game.camRig;
    this.syncColor(game);

    p.iFrames = Math.max(0, p.iFrames - dt);
    p.hitCd = Math.max(0, p.hitCd - dt);
    p.faceTimer = Math.max(0, p.faceTimer - dt);
    p.energy = Math.min(p.maxEnergy, p.energy + 16 * m.energyRegen * dt);
    p.hp = Math.min(p.maxHp, p.hp + 1 * m.hpRegen * dt);

    // movement camera ke hisaab se
    const mv = game.input.move;
    const fx = -Math.sin(rig.yaw), fz = -Math.cos(rig.yaw);
    const rx = Math.cos(rig.yaw), rz = -Math.sin(rig.yaw);
    const wx = fx * mv.y + rx * mv.x;
    const wz = fz * mv.y + rz * mv.x;
    const speed = 9 * m.speed * p.slow;
    p.slow = 1;

    const k = 1 - Math.exp(-dt * 14);
    p.velocity.x += (wx * speed - p.velocity.x) * k;
    p.velocity.z += (wz * speed - p.velocity.z) * k;

    if (game.input.pressed('jump')) {
      if (p.grounded) {
        p.velocity.y = 9.5;
        p.grounded = false;
        game.particles.ring({ pos: p.position, color: 0xffffff, count: 10, radius: 0.3, speed: 4, size: 0.25, life: 0.25 });
      } else if (p.airJumps > 0) {
        p.airJumps--;
        p.velocity.y = 8.5;
        game.particles.burst({ pos: p.position, color: 0xa8dadc, count: 10, speed: 3, size: 0.3, life: 0.3, dir: { x: 0, y: -1, z: 0 }, spread: 0.8 });
      }
    }

    p.velocity.y -= 26 * dt;
    p.impulse.multiplyScalar(Math.pow(0.02, dt));
    p.group.position.x += (p.velocity.x + p.impulse.x) * dt;
    p.group.position.z += (p.velocity.z + p.impulse.z) * dt;
    p.group.position.y += p.velocity.y * dt;
    if (p.group.position.y <= 0) {
      p.group.position.y = 0;
      if (p.velocity.y < 0) p.velocity.y = 0;
      if (!p.grounded) p.airJumps = m.airJumps;
      p.grounded = true;
    }
    game.arena?.clamp(p.group.position, 0.8);

    // facing
    const moving = Math.hypot(wx, wz) > 0.05;
    let target = p.group.rotation.y;
    if (p.faceTimer > 0 && game.aim) target = Math.atan2(game.aim.camDir.x, game.aim.camDir.z);
    else if (moving) target = Math.atan2(wx, wz);
    p.group.rotation.y = lerpAngle(p.group.rotation.y, target, 1 - Math.exp(-dt * 16));

    // walk animation
    const mag = Math.min(1, Math.hypot(p.velocity.x, p.velocity.z) / 9) * (p.grounded ? 1 : 0.3);
    p.walk += dt * 12 * mag;
    p.legs[0].rotation.x = Math.sin(p.walk) * 0.8 * mag;
    p.legs[1].rotation.x = -Math.sin(p.walk) * 0.8 * mag;
    p.torso.position.y = 1.25 + Math.abs(Math.sin(p.walk)) * 0.05 * mag;

    if (p.hp <= 0 && p.alive) {
      p.alive = false;
      game.particles.burst({ pos: p.center, color: 0xff4d6d, count: 40, speed: 8, size: 0.6, life: 0.7, gravity: 4 });
      game.addShake(0.8);
      game.endRun('dead');
    }
  }
};
