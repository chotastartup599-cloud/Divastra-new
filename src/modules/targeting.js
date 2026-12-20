import * as THREE from 'three';

const _to = new THREE.Vector3();

// Auto-lock: crosshair ke paas wala enemy lock hota hai (touch pe cone bada, aim-assist jaisa).
// game.aim = { origin, dir, point, camDir, target, locked }
export default {
  id: 'targeting',
  order: 25,

  init(game) {
    this.locked = null;
    game.aim = {
      origin: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, 1), point: new THREE.Vector3(),
      camDir: new THREE.Vector3(0, 0, 1), target: null, locked: false
    };
  },

  onReset(game) {
    this.locked = null;
    game.aim.target = null;
    game.aim.locked = false;
  },

  _angle(enemy, camPos, camDir) {
    _to.copy(enemy.getAimCenter()).sub(camPos);
    const dist = _to.length();
    if (dist > 70 || dist < 0.4) return { angle: Infinity, dist };
    _to.divideScalar(dist);
    const dot = camDir.dot(_to);
    if (dot <= 0) return { angle: Infinity, dist };
    return { angle: Math.acos(THREE.MathUtils.clamp(dot, -1, 1)), dist };
  },

  update(dt, game) {
    const aim = game.aim;
    const cam = game.camera;
    cam.getWorldDirection(aim.camDir).normalize();
    const camPos = cam.position;
    const cone = game.input.touchMode ? 0.34 : 0.2;
    const drop = cone * 1.8;

    if (this.locked) {
      const v = this.locked.alive ? this._angle(this.locked, camPos, aim.camDir) : { angle: Infinity };
      if (v.angle > drop) this.locked = null;
    }

    let best = null;
    let bestScore = Infinity;
    let bestAngle = Infinity;
    for (const e of game.enemies) {
      if (!e.alive) continue;
      const { angle, dist } = this._angle(e, camPos, aim.camDir);
      if (angle > cone) continue;
      const score = angle + dist * 0.0004;
      if (score < bestScore) { bestScore = score; best = e; bestAngle = angle; }
    }

    if (best) {
      if (!this.locked) {
        this.locked = best;
        game.bus.emit('lock', best);
      } else if (best !== this.locked) {
        const cur = this._angle(this.locked, camPos, aim.camDir).angle;
        if (bestAngle < cur - 0.06) {
          this.locked = best;
          game.bus.emit('lock', best);
        }
      }
    }

    aim.target = this.locked;
    aim.locked = !!this.locked;

    const p = game.player;
    p.handPos(aim.origin);
    if (this.locked) aim.point.copy(this.locked.getAimCenter());
    else aim.point.copy(camPos).addScaledVector(aim.camDir, 45);

    aim.dir.copy(aim.point).sub(aim.origin);
    if (aim.dir.lengthSq() < 4 || aim.dir.dot(aim.camDir) < 0.2) {
      aim.point.copy(aim.origin).addScaledVector(aim.camDir, 30);
      aim.dir.copy(aim.camDir);
    }
    aim.dir.normalize();
  }
};
