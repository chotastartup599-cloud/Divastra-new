import * as THREE from 'three';

// Move def: perform({ game, player, aim, enemies }) -> destination Vector3 ya null
export default {
  id: 'blink', name: 'Shadow Blink', desc: 'Teleport forward in your aim direction.', order: 2, cost: 0,
  energy: 14, cooldown: 1.6, distance: 10,

  perform({ player, aim }) {
    const dir = new THREE.Vector3(aim.camDir.x, 0, aim.camDir.z);
    if (dir.lengthSq() < 0.001) return null;
    dir.normalize();
    return player.position.clone().addScaledVector(dir, this.distance);
  }
};
