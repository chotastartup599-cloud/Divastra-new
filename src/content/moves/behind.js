import * as THREE from 'three';

export default {
  id: 'behind', name: 'Teleport Behind', desc: 'Vanish and reappear behind your target. No target = blink forward.', order: 1, cost: 0,
  energy: 18, cooldown: 2.0, distance: 3.2, fallbackDistance: 10,

  perform({ player, aim, enemies }) {
    let target = aim.target && aim.target.alive ? aim.target : null;
    if (!target) {
      let bestD = 30;
      for (const e of enemies) {
        if (!e.alive) continue;
        const d = e.position.distanceTo(player.position);
        if (d < bestD) { bestD = d; target = e; }
      }
    }
    if (!target) {
      const dir = new THREE.Vector3(aim.camDir.x, 0, aim.camDir.z);
      if (dir.lengthSq() < 0.001) return null;
      return player.position.clone().addScaledVector(dir.normalize(), this.fallbackDistance);
    }
    // enemy ka facing pata ho to uske peeche, warna player se door wali side
    const f = target.getFacing?.();
    const dir = f
      ? f.clone().setY(0).normalize().multiplyScalar(-1)
      : target.position.clone().sub(player.position).setY(0).normalize();
    return target.position.clone().addScaledVector(dir, this.distance);
  }
};
