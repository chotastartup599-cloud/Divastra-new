import * as THREE from 'three';

// Step 1 ke liye test tool (sirf `npm run dev` me active, production build me kuch nahi karta).
// Isko delete kar sakte ho, koi aur file ispe depend nahi karti.
//   ATTACK   = particle burst + hit-stop + shake
//   SHADOW   = ring + flash + banner
//   TELEPORT = run end (game over screen test)
export default {
  id: 'debugTools',
  order: 999,
  updateIn: ['playing'],

  onRunStart(game) {
    if (!import.meta.env.DEV) return;
    game.ui.toast('DEBUG: ATTACK = burst  |  SHADOW = ring + banner  |  TELEPORT = end run', 4200);
  },

  update(dt, game) {
    if (!import.meta.env.DEV) return;
    const input = game.input;

    if (input.pressed('attack')) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * 10;
      const pos = new THREE.Vector3(Math.cos(a) * r, 1.4, Math.sin(a) * r);
      game.particles.burst({ pos, color: 0xff6b35, count: 40, speed: 9, size: 0.5, life: 0.7, gravity: 6, drag: 1.2 });
      game.particles.burst({ pos, color: 0xffe066, count: 16, speed: 5, size: 0.35, life: 0.4 });
      game.hitStop(0.06, 0.03);
      game.addShake(0.4);
      game.addScore(10);
    }

    if (input.pressed('shadow')) {
      const pos = new THREE.Vector3(0, 0, 0);
      game.particles.ring({ pos, color: 0x9b5de5, count: 48, speed: 14, size: 0.6, life: 0.7 });
      game.particles.column({ pos, color: 0x00f5d4, count: 30, radius: 1.2, height: 5, size: 0.6, life: 0.9 });
      game.flash('#9b5de5', 160, 0.45);
      game.banner('SHADOW STRIKE', 'TEST BANNER', 1300);
    }

    if (input.pressed('teleport')) {
      game.run.wave = 3;
      game.endRun('dead');
    }
  }
};
