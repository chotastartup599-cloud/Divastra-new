import * as THREE from 'three';

const TYPES = {
  hp:    { color: 0x3ddc84, heal: 14 },
  en:    { color: 0x00e5ff, energy: 28 },
  shard: { color: 0xffd166, shard: 2 }
};
const MAX = 24;

// Enemy marne par orbs girte hain: HP (green), Energy (cyan), Shard (gold = extra ◆).
export default {
  id: 'pickups',
  order: 47,

  init(game) {
    this.list = [];
    this.geo = new THREE.OctahedronGeometry(0.32, 0);
    this.mats = {};
    for (const [k, t] of Object.entries(TYPES)) this.mats[k] = new THREE.MeshBasicMaterial({ color: new THREE.Color(t.color).multiplyScalar(1.6) });

    game.bus.on('enemy:die', ({ def, pos }) => {
      const d = def.drop;
      if (!d || !game.player) return;
      const lowHp = game.player.hp / game.player.maxHp < 0.5;
      const boss = !!def.boss;
      const n = boss ? 4 : 1;
      for (let i = 0; i < n; i++) {
        if (Math.random() < (d.hp ?? 0) * (lowHp ? 1.6 : 1)) this.drop(game, 'hp', pos);
        if (Math.random() < (d.en ?? 0)) this.drop(game, 'en', pos);
        if (Math.random() < (d.shard ?? 0)) this.drop(game, 'shard', pos);
      }
    });
  },

  drop(game, type, pos) {
    if (this.list.length >= MAX) this._remove(game, 0);
    const mesh = new THREE.Mesh(this.geo, this.mats[type]);
    const a = Math.random() * 6.28;
    const r = 0.5 + Math.random() * 1.3;
    mesh.position.set(pos.x + Math.cos(a) * r, 0.7, pos.z + Math.sin(a) * r);
    game.arena?.clamp(mesh.position, 1);
    game.scene.add(mesh);
    this.list.push({ mesh, type, life: 14, t: Math.random() * 6, vy: 5 });
  },

  _remove(game, i) {
    game.scene.remove(this.list[i].mesh);
    this.list.splice(i, 1);
  },

  _clear(game) {
    for (const p of this.list) game.scene.remove(p.mesh);
    this.list.length = 0;
  },

  onReset(game) { this._clear(game); },
  onRunStart(game) { this._clear(game); },

  update(dt, game) {
    const pl = game.player;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.life -= dt;
      p.t += dt;
      if (p.life <= 0) { this._remove(game, i); continue; }
      p.mesh.visible = p.life > 3 || Math.sin(p.life * 18) > 0;
      p.mesh.rotation.y += dt * 3;

      const dx = pl.position.x - p.mesh.position.x;
      const dz = pl.position.z - p.mesh.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 7 * (game.mods.pickupRange || 1) && pl.alive) {
        const sp = 14 * (1 - dist / 9);
        p.mesh.position.x += (dx / (dist || 1)) * Math.max(4, sp) * dt;
        p.mesh.position.z += (dz / (dist || 1)) * Math.max(4, sp) * dt;
        p.mesh.position.y += (1.0 - p.mesh.position.y) * Math.min(1, dt * 6);
      } else {
        p.vy -= 18 * dt;
        p.mesh.position.y = Math.max(0.6 + Math.sin(p.t * 3) * 0.1, p.mesh.position.y + p.vy * dt);
        if (p.mesh.position.y <= 0.7) p.vy = 0;
      }

      if (dist < 1.3 && pl.alive) {
        const t = TYPES[p.type];
        if (t.heal) pl.heal(t.heal);
        if (t.energy) pl.energy = Math.min(pl.maxEnergy, pl.energy + t.energy);
        if (t.shard) { game.addCurrencyBonus(t.shard); game.addScore(5); }
        game.particles.burst({ pos: p.mesh.position, color: t.color, count: 8, speed: 3, size: 0.3, life: 0.3 });
        game.bus.emit('pickup', { type: p.type });
        this._remove(game, i);
      }
    }
  }
};
