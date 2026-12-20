import * as THREE from 'three';
import { CONFIG } from '../core/Config.js';

// Seeded random: arena har baar ek jaisa banta hai
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Arena: instanced meshes (kam draw calls => mobile friendly).
// game.arena = { radius, clamp(vec3, margin), randomPoint(min, max) } baaki modules use karenge.
export default {
  id: 'arena',
  order: 5,

  init(game) {
    const R = CONFIG.ARENA_RADIUS;
    const C = CONFIG.COLORS;
    const scene = game.scene;
    const rand = rng(1337);
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();

    // ground
    const groundGeo = new THREE.CircleGeometry(R + 15, 48);
    groundGeo.rotateX(-Math.PI / 2);
    const ground = new THREE.Mesh(groundGeo, new THREE.MeshStandardMaterial({ color: C.GROUND, roughness: 0.92 }));
    ground.receiveShadow = true;
    scene.add(ground);

    // glowing arena boundary
    const edgeGeo = new THREE.RingGeometry(R - 0.15, R + 0.15, 64);
    edgeGeo.rotateX(-Math.PI / 2);
    const edge = new THREE.Mesh(
      edgeGeo,
      new THREE.MeshBasicMaterial({ color: C.RUNE, transparent: true, opacity: 0.5, side: THREE.DoubleSide })
    );
    edge.position.y = 0.04;
    scene.add(edge);

    // rocks (outer ring)
    const ROCKS = 28;
    const rocks = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(1, 0),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86, flatShading: true }),
      ROCKS
    );
    for (let i = 0; i < ROCKS; i++) {
      const angle = (i / ROCKS) * Math.PI * 2;
      const radius = R - 3 + Math.sin(i * 2.1) * 3;
      const s = 2.2 + rand() * 2.6;
      dummy.position.set(Math.cos(angle) * radius, 1.2 + rand() * 1.3, Math.sin(angle) * radius);
      dummy.scale.set(s, s * (0.9 + rand() * 1.2), s);
      dummy.rotation.set(rand(), rand() * Math.PI, rand());
      dummy.updateMatrix();
      rocks.setMatrixAt(i, dummy.matrix);
      col.set(C.ROCK).offsetHSL(0, 0, (rand() - 0.5) * 0.08);
      rocks.setColorAt(i, col);
    }
    rocks.castShadow = true;
    rocks.receiveShadow = true;
    scene.add(rocks);

    // ruin pillars + glowing rune rings
    const PILLARS = 8;
    const pillars = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1.4, 6.5, 1.4),
      new THREE.MeshStandardMaterial({ color: C.PILLAR, roughness: 0.8 }),
      PILLARS
    );
    const runeRings = new THREE.InstancedMesh(
      new THREE.TorusGeometry(1.05, 0.09, 6, 16),
      new THREE.MeshStandardMaterial({ color: C.RUNE, emissive: C.RUNE, emissiveIntensity: 2.4 }),
      PILLARS
    );
    for (let i = 0; i < PILLARS; i++) {
      const angle = (i / PILLARS) * Math.PI * 2 + 0.25;
      const r = R - 9;
      const px = Math.cos(angle) * r;
      const pz = Math.sin(angle) * r;
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.position.set(px, 3.25, pz);
      dummy.updateMatrix();
      pillars.setMatrixAt(i, dummy.matrix);

      dummy.rotation.set(Math.PI / 2, 0, 0);
      dummy.position.set(px, 5.6, pz);
      dummy.updateMatrix();
      runeRings.setMatrixAt(i, dummy.matrix);
    }
    pillars.castShadow = true;
    pillars.receiveShadow = true;
    scene.add(pillars, runeRings);

    // trees
    const spots = [];
    for (let i = 0; i < 24; i++) {
      if (i % 5 === 0) continue;
      const angle = (i / 24) * Math.PI * 2 + 0.3;
      const radius = 18 + (i % 4) * 6;
      spots.push({
        x: Math.cos(angle) * radius,
        z: Math.sin(angle) * radius,
        s: 0.85 + rand() * 0.35,
        leaf: C.LEAVES[i % C.LEAVES.length]
      });
    }
    const T = spots.length;
    const trunks = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.35, 0.55, 3.4, 6),
      new THREE.MeshStandardMaterial({ color: C.TRUNK, roughness: 0.9 }),
      T
    );
    const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true, roughness: 0.8 });
    const layers = [0, 1, 2].map((l) => new THREE.InstancedMesh(new THREE.ConeGeometry(2.1 - l * 0.45, 2.2, 6), leafMat, T));
    spots.forEach((t, i) => {
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(t.s, t.s, t.s);
      dummy.position.set(t.x, 1.7 * t.s, t.z);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      col.set(t.leaf);
      layers.forEach((mesh, l) => {
        dummy.position.set(t.x, (3.6 + l * 1.3) * t.s, t.z);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        mesh.setColorAt(i, col);
      });
    });
    trunks.castShadow = true;
    scene.add(trunks);
    for (const mesh of layers) {
      mesh.castShadow = true;
      scene.add(mesh);
    }

    game.arena = {
      radius: R,
      clamp(v, margin = 1) {
        const max = R - margin;
        const d = Math.hypot(v.x, v.z);
        if (d > max) {
          const k = max / d;
          v.x *= k;
          v.z *= k;
        }
        return v;
      },
      randomPoint(min = 0, max = R - 2) {
        const r = Math.sqrt(min * min + Math.random() * (max * max - min * min));
        const a = Math.random() * Math.PI * 2;
        return new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r);
      }
    };
  }
};
