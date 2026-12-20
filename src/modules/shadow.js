import * as THREE from 'three';
import { registry } from '../core/Registry.js';

const MAX_CLONES = 8;

// Shadow clones: har clone apna nearest enemy khud chunta hai aur player ke element se fire karta hai.
export default {
  id: 'shadow',
  order: 35,

  init(game) {
    this.clones = [];
    this.cd = 0;
    this.cdMax = 1;
    this.bodyGeo = new THREE.BoxGeometry(0.65, 1.45, 0.45);
    this.headGeo = new THREE.BoxGeometry(0.4, 0.4, 0.4);
    this.mats = new Map();
  },

  _mat(color) {
    let m = this.mats.get(color);
    if (!m) {
      m = new THREE.MeshStandardMaterial({
        color: 0x2a0a3d, emissive: color, emissiveIntensity: 1.6, transparent: true, opacity: 0.85, roughness: 0.3
      });
      this.mats.set(color, m);
    }
    return m;
  },

  _clear(game) {
    for (const c of this.clones) game.scene.remove(c.mesh);
    this.clones.length = 0;
  },

  onReset(game) { this._clear(game); this.cd = 0; },
  onRunStart(game) { this._clear(game); this.cd = 0; },

  _poof(game, pos, color) {
    game.particles.burst({ pos: { x: pos.x, y: pos.y + 0.9, z: pos.z }, color: 0x4a1d6d, count: 16, speed: 3, size: 0.8, life: 0.5, drag: 3 });
    game.particles.ring({ pos, color, count: 20, radius: 0.4, speed: 6, size: 0.35, life: 0.4 });
  },

  _spawn(game, def, el, i, n) {
    const mesh = new THREE.Group();
    const mat = this._mat(el.color);
    const body = new THREE.Mesh(this.bodyGeo, mat);
    body.position.y = 0.85;
    const head = new THREE.Mesh(this.headGeo, mat);
    head.position.y = 1.8;
    mesh.add(body, head);

    const p = game.player.position;
    const a = (i / n) * Math.PI * 2 + Math.random();
    mesh.position.set(p.x + Math.cos(a) * 2, 0, p.z + Math.sin(a) * 2);
    game.arena?.clamp(mesh.position, 1.5);
    game.scene.add(mesh);
    this._poof(game, mesh.position, el.color);

    this.clones.push({
      mesh, life: def.life * game.mods.cloneLife, cd: 0.15 + Math.random() * 0.3,
      target: null, retarget: 0, phase: Math.random() * Math.PI * 2, offset: a
    });
  },

  update(dt, game) {
    const def = registry.get('shadows', game.loadout.shadow);
    if (!def) return;
    const el = registry.get('elements', game.loadout.element);
    const color = el ? el.color : 0xffffff;
    const player = game.player;

    this.cd = Math.max(0, this.cd - dt);
    game.cd.shadow.t = this.cd;
    game.cd.shadow.max = this.cdMax;

    if (game.input.pressed('shadow') && this.cd <= 0 && game.spendEnergy(def.energy)) {
      this.cd = this.cdMax = def.cooldown * game.mods.cooldown;
      const n = def.count + game.mods.cloneCount;
      for (let i = 0; i < n && this.clones.length < MAX_CLONES; i++) this._spawn(game, def, el, i, n);
      game.flash('#9b5de5', 130, 0.22);
      game.addShake(0.12);
      game.bus.emit('shadow:cast', { count: n });
    }

    const enemies = game.enemies;
    for (let i = this.clones.length - 1; i >= 0; i--) {
      const c = this.clones[i];
      c.life -= dt;
      if (c.life <= 0) {
        this._poof(game, c.mesh.position, color);
        game.scene.remove(c.mesh);
        this.clones.splice(i, 1);
        continue;
      }

      c.retarget -= dt;
      if (c.retarget <= 0 || !c.target || !c.target.alive) {
        c.retarget = 0.8;
        c.target = null;
        let bd = Infinity;
        for (const e of enemies) {
          if (!e.alive) continue;
          const d = e.position.distanceToSquared(c.mesh.position);
          if (d < bd) { bd = d; c.target = e; }
        }
      }

      const pos = c.mesh.position;
      const t = c.target;
      let desiredX, desiredZ;
      if (t) {
        const dx = t.position.x - pos.x, dz = t.position.z - pos.z;
        const len = Math.hypot(dx, dz) || 1;
        const ux = dx / len, uz = dz / len;
        c.phase += dt * 1.2;
        const flank = Math.sin(c.phase) * 1.8;
        desiredX = t.position.x - ux * 4 + -uz * flank;
        desiredZ = t.position.z - uz * 4 + ux * flank;
        c.mesh.rotation.y = Math.atan2(dx, dz);
      } else {
        c.offset += dt * 0.8;
        desiredX = player.position.x + Math.cos(c.offset) * 2.2;
        desiredZ = player.position.z + Math.sin(c.offset) * 2.2;
      }
      const k = 1 - Math.exp(-dt * 5);
      pos.x += (desiredX - pos.x) * k;
      pos.z += (desiredZ - pos.z) * k;
      game.arena?.clamp(pos, 1.5);

      c.cd -= dt;
      if (t && c.cd <= 0) {
        c.cd = def.interval * game.mods.cooldown * (0.85 + Math.random() * 0.3);
        const origin = new THREE.Vector3(pos.x, 1.3, pos.z);
        const dir = t.getAimCenter().sub(origin);
        game.projectiles.spawn({
          pos: origin, dir, speed: def.speed * (el ? el.speedMul : 1), radius: 0.3,
          damage: def.damage * (el ? el.damageMul : 1), color, element: el ? el.id : undefined,
          homing: def.homing, life: 2, knockback: 2
        });
      }
    }
  }
};
