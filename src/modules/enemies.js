import * as THREE from 'three';
import { registry } from '../core/Registry.js';

const _a = new THREE.Vector3();
const GEO = {};
const geo = (k, f) => GEO[k] || (GEO[k] = f());
const hex = (n) => new THREE.Color(n);

// Enemy interface (player attacks / targeting / shadows yahi use karte hain):
//   alive, position, getAimCenter(), getHitRadius(), takeDamage(), applyKnockback(), getFacing()
class Enemy {
  constructor(game, def, pos, opts = {}) {
    this.game = game;
    this.def = def;
    this.alive = true;
    this.maxHp = def.hp * (opts.hpMul ?? 1);
    this.hp = this.maxHp;
    this.dmgMul = opts.dmgMul ?? 1;
    this.kb = new THREE.Vector3();
    this.yaw = Math.random() * 6.28;
    this.st = 'move';
    this.stT = 0;
    this.cd = 0.6 + Math.random() * 0.8;
    this.hitDone = false;
    this.lungeDir = new THREE.Vector3();
    this.moveIdx = 0;
    this.phaseIdx = -1;
    this.pendingMove = null;
    this.telT = 0;
    this.side = Math.random() < 0.5 ? 1 : -1;
    this.t = Math.random() * 10;
    // chemistry
    this.aura = def.element || null;
    this.auraT = 0;       // 0 = innate (khatam nahi hota)
    this.innateT = 0;
    this.reactCd = 0;
    // status
    this.slowT = 0; this.slowMul = 1; this.freezeT = 0;
    this.burnT = 0; this.burnDps = 0; this.burnAcc = 0;
    this.flash = 0;
    this._build(pos);
  }

  _build(pos) {
    const d = this.def;
    const c = hex(d.color);
    this.mat = new THREE.MeshStandardMaterial({
      color: c.clone().multiplyScalar(0.55), emissive: c, emissiveIntensity: 0.45, roughness: 0.55, flatShading: true
    });
    this.eyeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const g = new THREE.Group();
    const add = (geom, mat, x, y, z) => {
      const m = new THREE.Mesh(geom, mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      g.add(m);
      return m;
    };
    if (d.model === 'octa') {
      this.body = add(geo('octa', () => new THREE.OctahedronGeometry(0.8, 0)), this.mat, 0, 1.0, 0);
      add(geo('eye', () => new THREE.BoxGeometry(0.4, 0.1, 0.1)), this.eyeMat, 0, 1.05, 0.6);
    } else if (d.model === 'cone') {
      this.body = add(geo('cone', () => new THREE.ConeGeometry(0.65, 1.7, 6)), this.mat, 0, 0.85, 0);
      add(geo('head', () => new THREE.IcosahedronGeometry(0.38, 0)), this.mat, 0, 1.95, 0);
      add(geo('eye', () => new THREE.BoxGeometry(0.4, 0.1, 0.1)), this.eyeMat, 0, 1.95, 0.3);
    } else {
      this.body = add(geo('box', () => new THREE.BoxGeometry(1.1, 1.35, 0.8)), this.mat, 0, 0.95, 0);
      add(geo('head', () => new THREE.BoxGeometry(0.6, 0.55, 0.6)), this.mat, 0, 1.9, 0);
      add(geo('eye', () => new THREE.BoxGeometry(0.4, 0.1, 0.1)), this.eyeMat, 0, 1.92, 0.31);
      add(geo('arm', () => new THREE.BoxGeometry(0.3, 1.0, 0.3)), this.mat, -0.75, 1.0, 0);
      add(geo('arm', () => new THREE.BoxGeometry(0.3, 1.0, 0.3)), this.mat, 0.75, 1.0, 0);
    }
    g.scale.setScalar(d.scale || 1);
    this.model = g;

    this.group = new THREE.Group();
    this.group.add(g);

    // hp bar (boss ka bar HUD me hota hai)
    const top = d.height + 0.7;
    this.bar = new THREE.Group();
    this.bar.position.y = top;
    this.barFill = new THREE.Mesh(
      geo('barfill', () => new THREE.PlaneGeometry(1.26, 0.1)),
      new THREE.MeshBasicMaterial({ color: 0x3ddc84, side: THREE.DoubleSide })
    );
    this.barFill.position.z = 0.01;
    this.bar.add(
      new THREE.Mesh(geo('barbg', () => new THREE.PlaneGeometry(1.3, 0.14)), new THREE.MeshBasicMaterial({ color: 0x111111, side: THREE.DoubleSide })),
      this.barFill
    );
    this.bar.visible = false;
    this.group.add(this.bar);

    // aura orb
    this.auraMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.auraOrb = new THREE.Mesh(geo('aura', () => new THREE.OctahedronGeometry(0.2, 0)), this.auraMat);
    this.auraOrb.position.y = top + 0.35;
    this.group.add(this.auraOrb);
    this._syncAura();

    this.group.position.copy(pos);
    this.group.position.y = d.hover || 0;
    this.game.scene.add(this.group);
  }

  get position() { return this.group.position; }
  getAimCenter() { return new THREE.Vector3(this.group.position.x, this.group.position.y + this.def.height * 0.5, this.group.position.z); }
  getHitRadius() { return this.def.radius; }
  getFacing() { return new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }
  applyKnockback(v) { this.kb.addScaledVector(v, this.def.boss ? 0.15 : this.def.radius > 1.2 ? 0.45 : 1); }

  // ---------- chemistry hooks ----------
  setAura(id, t = 6) {
    this.aura = id;
    this.auraT = id ? t : 0;
    if (!id) this.innateT = 7;
    this._syncAura();
  }

  _syncAura() {
    this.auraOrb.visible = !!this.aura;
    if (this.aura) {
      const el = registry.get('elements', this.aura);
      this.auraMat.color.setHex(el ? el.color : 0xffffff);
    }
  }

  addStatus(name, dur, val = 1) {
    if (name === 'slow') {
      if (this.slowT <= 0 || val <= this.slowMul) this.slowMul = val;
      this.slowT = Math.max(this.slowT, dur);
    } else if (name === 'freeze') {
      this.freezeT = Math.max(this.freezeT, dur);
    } else if (name === 'burn') {
      this.burnT = Math.max(this.burnT, dur);
      this.burnDps = Math.max(this.burnDps, val);
    }
  }

  // ---------- damage ----------
  takeDamage(amount, info = {}) {
    if (!this.alive) return;
    const d = this.def;
    let m = 1;
    if (info.element && info.source !== 'reaction' && info.source !== 'status') {
      if (d.weak?.includes(info.element)) m = 1.5;
      else if (d.resist?.includes(info.element)) m = d.resistMul ?? 0.6;
    }
    this._hurt(amount * m);
    this.flash = 1;
    if (m > 1 && this.alive && Math.random() < 0.35) {
      this.game.particles.burst({ pos: this.getAimCenter(), color: 0xffffff, count: 4, speed: 3, size: 0.25, life: 0.2 });
    }
  }

  _hurt(n) {
    this.hp -= n;
    if (!d_isBoss(this)) this.bar.visible = true;
    const r = Math.max(0, this.hp / this.maxHp);
    this.barFill.scale.x = Math.max(0.001, r);
    this.barFill.position.x = -(1 - r) * 0.63;
    if (this.hp <= 0) this.die();
  }

  die() {
    if (!this.alive) return;
    this.alive = false;
    const g = this.game;
    const d = this.def;
    const pos = this.getAimCenter();
    g.particles.burst({ pos, color: d.color, count: d.boss ? 80 : 26, speed: d.boss ? 11 : 7, size: d.boss ? 0.9 : 0.5, life: 0.7, gravity: 4 });
    g.particles.burst({ pos, color: 0xffffff, count: 8, speed: 4, size: 0.4, life: 0.25 });
    g.addScore(d.score || 10);
    g.addKill({ type: d.id });
    g.addShake(d.boss ? 1 : 0.15);
    g.hitStop(d.boss ? 0.2 : 0.04, 0.05);
    if (d.boss) {
      g.slowMo(0.25, 1.2);
      g.flash('#ffe066', 400, 0.5);
      g.banner('BOSS DOWN', d.name.toUpperCase(), 2000);
    }
    g.bus.emit('enemy:die', { enemy: this, def: d, pos: pos.clone() });
    this.dispose();
  }

  dispose() {
    this.game.scene.remove(this.group);
    this.mat.dispose();
    this.eyeMat.dispose();
    this.auraMat.dispose();
    this.barFill.material.dispose();
    this.bar.children[0].material.dispose();
  }

  // ---------- AI helpers ----------
  _toPlayer() {
    const p = this.game.player.position;
    const dx = p.x - this.group.position.x;
    const dz = p.z - this.group.position.z;
    const dist = Math.hypot(dx, dz) || 0.001;
    return { dx, dz, dist, nx: dx / dist, nz: dz / dist };
  }

  _face(nx, nz, dt, rate = 10) {
    const target = Math.atan2(nx, nz);
    let diff = ((target - this.yaw + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    this.yaw += diff * (1 - Math.exp(-dt * rate));
    this.group.rotation.y = this.yaw;
  }

  _move(nx, nz, speed, dt) {
    const p = this.group.position;
    p.x += nx * speed * dt;
    p.z += nz * speed * dt;
  }

  _damage() { return this.def.damage * this.dmgMul; }

  _fire(dir, speed, dmgMul = 1) {
    const d = this.def;
    const origin = this.getAimCenter();
    origin.y = this.group.position.y + d.height * 0.6;
    this.game.projectiles.spawn({
      pos: origin, dir, speed, radius: 0.4, color: d.color, damage: this._damage() * dmgMul,
      owner: 'enemy', life: 4, trailSize: 0.35
    });
  }

  _aimDir(spread = 0) {
    const pl = this.game.player;
    const origin = this.getAimCenter();
    const dir = pl.center.clone().sub(origin);
    dir.y *= 0.4;
    dir.normalize();
    if (spread) {
      const c = Math.cos(spread), s = Math.sin(spread);
      const x = dir.x * c - dir.z * s;
      const z = dir.x * s + dir.z * c;
      dir.x = x; dir.z = z;
    }
    return dir;
  }

  _telegraph(radius, dt, color) {
    this.telT -= dt;
    if (this.telT > 0) return;
    this.telT = 0.14;
    this.game.particles.ring({
      pos: { x: this.group.position.x, y: 0, z: this.group.position.z }, color,
      count: Math.min(28, Math.round(radius * 4)), radius, speed: 0, size: 0.3, life: 0.16, alpha: 0.9
    });
  }

  _slam(radius, mul = 1) {
    const g = this.game;
    const pos = this.group.position;
    g.particles.ring({ pos: { x: pos.x, y: 0, z: pos.z }, color: this.def.color, count: 40, radius: 0.6, speed: radius * 3.2, size: 0.6, life: 0.5 });
    g.particles.burst({ pos: { x: pos.x, y: 0.4, z: pos.z }, color: 0xffffff, count: 14, speed: 6, size: 0.5, life: 0.35, gravity: 6 });
    g.addShake(0.35);
    const pl = g.player;
    if (pl.alive && pl.position.y < 1.6) {
      const d = Math.hypot(pl.position.x - pos.x, pl.position.z - pos.z);
      if (d < radius + 0.4) {
        if (pl.takeDamage(this._damage() * mul)) {
          _a.set(pl.position.x - pos.x, 0, pl.position.z - pos.z).normalize();
          pl.addImpulse(_a.multiplyScalar(10));
        }
      }
    }
  }

  // ---------- update ----------
  update(dt, game) {
    const d = this.def;
    this.t += dt;
    this.reactCd = Math.max(0, this.reactCd - dt);
    this.flash = Math.max(0, this.flash - dt * 6);

    // aura timers
    if (this.auraT > 0) {
      this.auraT -= dt;
      if (this.auraT <= 0) { this.aura = null; this.innateT = 5; this._syncAura(); }
    } else if (!this.aura && d.element) {
      this.innateT -= dt;
      if (this.innateT <= 0) { this.aura = d.element; this._syncAura(); }
    }
    this.auraOrb.rotation.y += dt * 3;
    this.auraOrb.position.y = d.height + 1.05 + Math.sin(this.t * 3) * 0.08;

    // statuses
    if (this.burnT > 0) {
      this.burnT -= dt;
      this.burnAcc += dt;
      if (this.burnAcc >= 0.5) {
        this.burnAcc = 0;
        const dmg = this.burnDps * 0.5;
        const pos = this.getAimCenter();
        game.bus.emit('damage', { enemy: this, amount: dmg, element: 'agni', pos, crit: false, color: 0xff7b00, source: 'status' });
        game.particles.burst({ pos, color: 0xff7b00, count: 4, speed: 2, size: 0.3, life: 0.3, gravity: -2 });
        this._hurt(dmg);
        if (!this.alive) return;
      }
      if (this.burnT <= 0) this.burnDps = 0;
    }
    this.slowT = Math.max(0, this.slowT - dt);
    const frozen = this.freezeT > 0;
    if (frozen) this.freezeT -= dt;

    // visuals
    let em = 0.45 + this.flash * 2.5;
    if (this.st === 'windup') em += 1.2 + Math.sin(this.t * 40) * 0.6;
    this.mat.emissiveIntensity = em;
    if (frozen) this.mat.emissive.setHex(0x9ae6ff);
    else this.mat.emissive.setHex(d.color);
    const squash = this.st === 'windup' ? 0.9 : 1;
    this.model.scale.set((d.scale || 1) / squash, (d.scale || 1) * squash, (d.scale || 1) / squash);
    this.bar.quaternion.copy(game.camera.quaternion);

    // knockback
    const pos = this.group.position;
    if (this.kb.lengthSq() > 0.01) {
      pos.x += this.kb.x * dt;
      pos.z += this.kb.z * dt;
      this.kb.multiplyScalar(Math.pow(0.04, dt));
    }

    if (!frozen && game.player.alive) {
      const sp = d.speed * (this.slowT > 0 ? this.slowMul : 1) * (d.phases ? d.phases[Math.max(0, this.phaseIdx)].speedMul : 1);
      const ai = d.ai;
      if (ai === 'melee') this._aiMelee(dt, sp);
      else if (ai === 'ranged') this._aiRanged(dt, sp);
      else if (ai === 'slam') this._aiSlam(dt, sp);
      else if (ai === 'boss') this._aiBoss(dt, sp);
    }

    if (d.hover) pos.y = d.hover + Math.sin(this.t * 3 + this.side) * 0.25;
    game.arena?.clamp(pos, d.radius);
  }

  _aiMelee(dt, sp) {
    const d = this.def;
    const tp = this._toPlayer();
    this.cd -= dt;
    this.stT -= dt;
    if (this.st === 'move') {
      this._face(tp.nx, tp.nz, dt);
      if (tp.dist > d.attackRange * 0.7) this._move(tp.nx, tp.nz, sp, dt);
      if (tp.dist < d.attackRange && this.cd <= 0) { this.st = 'windup'; this.stT = d.windup; }
    } else if (this.st === 'windup') {
      this._face(tp.nx, tp.nz, dt, 20);
      if (this.stT <= 0) {
        this.st = 'act'; this.stT = 0.25; this.hitDone = false;
        this.lungeDir.set(tp.nx, 0, tp.nz);
      }
    } else if (this.st === 'act') {
      this._move(this.lungeDir.x, this.lungeDir.z, d.lunge, dt);
      const pl = this.game.player;
      if (!this.hitDone && pl.alive) {
        const dd = Math.hypot(pl.position.x - this.group.position.x, pl.position.z - this.group.position.z);
        if (dd < d.radius + 0.9 && Math.abs(pl.position.y - this.group.position.y) < 2.5) {
          this.hitDone = true;
          if (pl.takeDamage(this._damage())) pl.addImpulse(this.lungeDir.clone().multiplyScalar(7));
        }
      }
      if (this.stT <= 0) { this.st = 'recover'; this.stT = 0.45; this.cd = d.attackCd; }
    } else if (this.stT <= 0) this.st = 'move';
  }

  _aiRanged(dt, sp) {
    const d = this.def;
    const tp = this._toPlayer();
    this.cd -= dt;
    this.stT -= dt;
    this._face(tp.nx, tp.nz, dt, 12);
    if (this.st === 'move') {
      if (tp.dist < d.prefDist * 0.75) this._move(-tp.nx, -tp.nz, sp, dt);
      else if (tp.dist > d.prefDist * 1.15) this._move(tp.nx, tp.nz, sp, dt);
      else this._move(-tp.nz * this.side, tp.nx * this.side, sp * 0.6, dt);
      if (this.cd <= 0 && tp.dist < d.prefDist * 1.8) { this.st = 'windup'; this.stT = d.windup; }
    } else if (this.st === 'windup') {
      if (this.stT <= 0) {
        this._fire(this._aimDir(), d.projSpeed);
        this.st = 'recover'; this.stT = 0.3; this.cd = d.attackCd * (0.8 + Math.random() * 0.4);
        if (Math.random() < 0.4) this.side *= -1;
      }
    } else if (this.stT <= 0) this.st = 'move';
  }

  _aiSlam(dt, sp) {
    const d = this.def;
    const tp = this._toPlayer();
    this.cd -= dt;
    this.stT -= dt;
    if (this.st === 'move') {
      this._face(tp.nx, tp.nz, dt, 6);
      if (tp.dist > d.attackRange * 0.6) this._move(tp.nx, tp.nz, sp, dt);
      if (tp.dist < d.attackRange && this.cd <= 0) { this.st = 'windup'; this.stT = d.windup; }
    } else if (this.st === 'windup') {
      this._telegraph(d.slamRadius, dt, 0xff4d6d);
      if (this.stT <= 0) {
        this._slam(d.slamRadius);
        this.st = 'recover'; this.stT = 0.7; this.cd = d.attackCd;
      }
    } else if (this.stT <= 0) this.st = 'move';
  }

  _aiBoss(dt, sp) {
    const d = this.def;
    const game = this.game;
    const ratio = this.hp / this.maxHp;
    let idx = 0;
    d.phases.forEach((ph, i) => { if (ratio <= ph.hp) idx = i; });
    if (idx !== this.phaseIdx) {
      const first = this.phaseIdx < 0;
      this.phaseIdx = idx;
      this.moveIdx = 0;
      if (!first) {
        game.banner(`PHASE ${idx + 1}`, d.name.toUpperCase(), 1300);
        game.flash('#ffe066', 200, 0.3);
        game.addShake(0.6);
        game.particles.ring({ pos: { x: this.group.position.x, y: 0, z: this.group.position.z }, color: d.color, count: 48, radius: 1, speed: 14, size: 0.7, life: 0.6 });
      }
    }
    const ph = d.phases[idx];
    const tp = this._toPlayer();
    this.cd -= dt;
    this.stT -= dt;
    if (this.st === 'move') {
      this._face(tp.nx, tp.nz, dt, 5);
      if (tp.dist > 8) this._move(tp.nx, tp.nz, sp, dt);
      if (this.cd <= 0) {
        this.pendingMove = ph.moves[this.moveIdx++ % ph.moves.length];
        this.st = 'windup';
        this.stT = d.windup * (this.pendingMove === 'ring' ? 1.1 : 1);
      }
    } else if (this.st === 'windup') {
      this._face(tp.nx, tp.nz, dt, 8);
      if (this.pendingMove === 'slam') this._telegraph(d.slamRadius, dt, 0xff4d6d);
      if (this.stT <= 0) {
        const m = this.pendingMove;
        if (m === 'slam') this._slam(d.slamRadius, 1.2);
        else if (m === 'volley') {
          for (const s of [-0.2, 0, 0.2]) this._fire(this._aimDir(s), d.projSpeed);
        } else if (m === 'ring') {
          const n = 14 + idx * 4;
          const off = Math.random() * 6.28;
          for (let i = 0; i < n; i++) {
            const a = off + (i / n) * Math.PI * 2;
            this._fire(_a.set(Math.cos(a), 0, Math.sin(a)).clone(), d.projSpeed * 0.8, 0.8);
          }
          game.addShake(0.3);
        } else if (m === 'summon') {
          const mod = game.get('enemies');
          for (let i = 0; i < 2; i++) {
            const a = Math.random() * 6.28;
            const p = new THREE.Vector3(this.group.position.x + Math.cos(a) * 5, 0, this.group.position.z + Math.sin(a) * 5);
            game.arena?.clamp(p, 2);
            game.particles.column({ pos: p, color: d.color, count: 18, radius: 0.8, height: 3, size: 0.6, life: 0.5 });
            mod.spawn(d.summon, p);
          }
        }
        this.st = 'recover'; this.stT = 0.6; this.cd = d.attackCd / ph.speedMul;
      }
    } else if (this.stT <= 0) this.st = 'move';
  }
}

function d_isBoss(e) { return !!e.def.boss; }

export default {
  id: 'enemies',
  order: 45,

  init(game) {
    this.game = game;
    this.list = [];
    this.boss = null;
    game.enemySpawn = (id, pos, opts) => this.spawn(id, pos, opts);
  },

  spawn(id, pos, opts = {}) {
    return this._spawn(this.game, id, pos, opts);
  },

  _spawn(game, id, pos, opts) {
    const def = registry.get('enemies', id);
    if (!def) return null;
    const e = new Enemy(game, def, pos, opts);
    this.list.push(e);
    game.enemies.push(e);
    if (def.boss) this.boss = e;
    return e;
  },

  _clear(game) {
    for (const e of this.list) {
      if (e.alive) { e.alive = false; e.dispose(); }
      const i = game.enemies.indexOf(e);
      if (i >= 0) game.enemies.splice(i, 1);
    }
    this.list.length = 0;
    this.boss = null;
  },

  onReset(game) { this._clear(game); },
  onRunStart(game) { this._clear(game); },

  get aliveCount() { return this.list.reduce((n, e) => n + (e.alive ? 1 : 0), 0); },

  update(dt, game) {
    const list = this.list;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (e.alive) e.update(dt, game);
    }
    // separation: enemies ek doosre me ghusein nahi
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (!b.alive) continue;
        const dx = b.position.x - a.position.x;
        const dz = b.position.z - a.position.z;
        const min = (a.def.radius + b.def.radius) * 0.75;
        const d2 = dx * dx + dz * dz;
        if (d2 < min * min && d2 > 1e-6) {
          const d = Math.sqrt(d2);
          const push = (min - d) * 0.5;
          const nx = dx / d, nz = dz / d;
          a.position.x -= nx * push; a.position.z -= nz * push;
          b.position.x += nx * push; b.position.z += nz * push;
        }
      }
    }
    // cleanup
    for (let i = list.length - 1; i >= 0; i--) {
      if (list[i].alive) continue;
      const e = list[i];
      list.splice(i, 1);
      const k = game.enemies.indexOf(e);
      if (k >= 0) game.enemies.splice(k, 1);
      if (this.boss === e) this.boss = null;
    }
  }
};
