import * as THREE from 'three';
import { CONFIG } from '../core/Config.js';

const _target = new THREE.Vector3();
const _desired = new THREE.Vector3();

// Third-person shoulder camera. Charge karte waqt thoda pull-back + FOV zoom (anime feel).
export default {
  id: 'camera',
  order: 15,

  init(game) {
    game.camRig = { yaw: Math.PI, pitch: 0.32, dist: 7.5, shoulder: 0.9 };
    this.snap = true;
  },

  _resetFov(game) {
    const cam = game.camera;
    if (cam.fov !== CONFIG.CAMERA.FOV) {
      cam.fov = CONFIG.CAMERA.FOV;
      cam.updateProjectionMatrix();
    }
  },

  onRunStart(game) {
    game.cameraOwner = 'camera';
    game.camRig.yaw = Math.PI;
    game.camRig.pitch = 0.32;
    game.input.consumeLook();
    this.snap = true;
  },

  onState(game, next) {
    if (next === 'menu' || next === 'gameover') {
      if (game.cameraOwner === 'camera') game.cameraOwner = null;
      this._resetFov(game);
    }
  },

  update(dt, game) {
    const rig = game.camRig;
    const p = game.player;
    const look = game.input.consumeLook();
    rig.yaw -= look.x;
    rig.pitch = THREE.MathUtils.clamp(rig.pitch + look.y, -0.1, 1.2);
    if (!p) return;

    const charge = p.charge || 0;
    const dist = rig.dist + charge * 1.6;
    const cp = Math.cos(rig.pitch);
    const rx = Math.cos(rig.yaw);
    const rz = -Math.sin(rig.yaw);

    _target.set(p.position.x + rx * rig.shoulder, p.position.y + 1.5, p.position.z + rz * rig.shoulder);
    _desired.set(
      _target.x + Math.sin(rig.yaw) * cp * dist,
      _target.y + Math.sin(rig.pitch) * dist,
      _target.z + Math.cos(rig.yaw) * cp * dist
    );
    _desired.y = Math.max(_desired.y, 0.6);

    const cam = game.camera;
    if (this.snap) {
      cam.position.copy(_desired);
      this.snap = false;
    } else {
      cam.position.lerp(_desired, 1 - Math.exp(-dt * 18));
    }
    cam.lookAt(_target);

    const fov = CONFIG.CAMERA.FOV + charge * 7;
    if (Math.abs(fov - cam.fov) > 0.05) {
      cam.fov += (fov - cam.fov) * Math.min(1, dt * 10);
      cam.updateProjectionMatrix();
    }
  }
};
