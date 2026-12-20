import * as THREE from 'three';

// Step 2 test targets. Jab asli 'enemies' module aa jaye (Step 3) to ye khud band ho jata hai.
// Enemy interface (Step 3 ke enemies bhi yahi follow karenge):
//   alive, position (Vector3), getAimCenter(), getHitRadius(), takeDamage(amount, info), applyKnockback(vec3)
const COUNT = 5;

class Dummy {
  constructor(game, pos) {
    this.game = game;
    this.alive = true;
    this.maxHp = 400;
    this.hp = this.maxHp;
    this.kb = new THREE.Vector3();
    this.goal = pos.clone();
    this.goalT = 0;

    this.mat = new THREE.MeshStandardMaterial({ color: 0xff4d6d, emissive: 0xff4d6d, emissiveIntensity: 0.9, roughness: 0.4 });
    this.mesh = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.7, 1.6, 8), this.mat);
    body.position.y = 0.9;
    body.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 8), this.mat);
    head.position.y = 1.9;
    this.mesh.add(body, head);

    this.bar = new THREE.Group();
    this.bar.position.y = 2.7;
    this.barFill = new THREE.Mesh(new THREE.PlaneGeometry(1.26, 0.1), new THREE.MeshBasicMaterial({ color: 0x3ddc84, side: THREE.DoubleSide }));
    this.barFill.position.z = 0.01;
    this.bar.add(
      new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.14), new THREE.MeshBasicMaterial({ color: 0x111111, side: THREE.DoubleSide })),
      this.barFill
    );
    this.mesh.add(this.bar);

    this.mesh.position.copy(pos);
    game.scene.add(this.mesh);
  }

  get position() { return this.mesh.position; }
  getAimCenter() { return new THREE.Vector3(this.mesh.position.x, 1.2, this.mesh.position.z); }
  getHitRadius() { return 1.0; }
  applyKnockback(v) { this.kb.add(v); }

  takeDamage(amount) {
    if (!this.alive) return;
    this.hp -= amount;
    const r = Math.max(0, this.hp / this.maxHp);
    this.barFill.scale.x = Math.max(0.001, r);
    this.barFill.position.x = -(1 - r) * 0.63;
    this.mat.emissiveIntensity = 3;
    if (this.hp <= 0) {
      this.alive = false;
      this.game.scene.remove(this.mesh);
      this.game.particles.burst({ pos: this.getAimCenter(), color: 0xff4d6d, count: 30, speed: 7, size: 0.5, life: 0.6, gravity: 4 });
      this.game.addScore(10);
      this.game.addKill({ type: 'dummy' });
    }
  }

  update(dt, game) {
    this.mat.emissiveIntensity += (0.9 - this.mat.emissiveIntensity) * Math.min(1, dt * 8);
    this.goalT -= dt;
    if (this.goalT <= 0) {
      this.goalT = 2 + Math.random() * 3;
      this.goal.copy(game.arena ? game.arena.randomPoint(6, 32) : new THREE.Vector3(Math.random() * 30 - 15, 0, Math.random() * 30 - 15));
    }
    const d = this.goal.clone().sub(this.mesh.position).setY(0);
    if (d.length() > 0.5) {
      d.normalize();
      this.mesh.position.addScaledVector(d, 2 * dt);
      this.mesh.rotation.y = Math.atan2(d.x, d.z);
    }
    if (this.kb.lengthSq() > 0.01) {
      this.mesh.position.addScaledVector(this.kb, dt);
      this.kb.multiplyScalar(Math.pow(0.05, dt));
    }
    game.arena?.clamp(this.mesh.position, 1);
    this.bar.quaternion.copy(game.camera.quaternion);
  }
}

export default {
  id: 'trainingDummies',
  order: 50,

  init() {
    this.mine = [];
    this.respawn = [];
    this.enabled = false;
  },

  _clear(game) {
    for (const d of this.mine) {
      if (d.alive) game.scene.remove(d.mesh);
      const i = game.enemies.indexOf(d);
      if (i >= 0) game.enemies.splice(i, 1);
    }
    this.mine.length = 0;
    this.respawn.length = 0;
  },

  _spawn(game) {
    const pos = game.arena ? game.arena.randomPoint(10, 30) : new THREE.Vector3(10, 0, 10);
    const d = new Dummy(game, pos);
    this.mine.push(d);
    game.enemies.push(d);
  },

  onReset(game) { this._clear(game); },

  onRunStart(game) {
    this._clear(game);
    this.enabled = !game.get('enemies');
    if (!this.enabled) return;
    for (let i = 0; i < COUNT; i++) this._spawn(game);
  },

  update(dt, game) {
    if (!this.enabled) return;
    for (let i = this.mine.length - 1; i >= 0; i--) {
      const d = this.mine[i];
      if (!d.alive) {
        this.mine.splice(i, 1);
        const j = game.enemies.indexOf(d);
        if (j >= 0) game.enemies.splice(j, 1);
        this.respawn.push(2);
      } else {
        d.update(dt, game);
      }
    }
    for (let i = this.respawn.length - 1; i >= 0; i--) {
      this.respawn[i] -= dt;
      if (this.respawn[i] <= 0) {
        this.respawn.splice(i, 1);
        this._spawn(game);
      }
    }
  }
};
