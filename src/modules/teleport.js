import * as THREE from 'three';
import { registry } from '../core/Registry.js';

// T / TP button: loadout ka move def (content/moves/*) destination deta hai, yahan juice + cooldown + i-frames.
export default {
  id: 'teleport',
  order: 40,

  init() {
    this.cd = 0;
    this.cdMax = 1;
  },

  onReset() { this.cd = 0; },
  onRunStart() { this.cd = 0; },

  update(dt, game) {
    const def = registry.get('moves', game.loadout.move);
    if (!def) return;
    this.cd = Math.max(0, this.cd - dt);
    game.cd.teleport.t = this.cd;
    game.cd.teleport.max = this.cdMax;

    if (!game.input.pressed('teleport') || this.cd > 0) return;
    const player = game.player;
    if (player.energy < def.energy * game.mods.energyCost) return;

    const dest = def.perform({ game, player, aim: game.aim, enemies: game.enemies });
    if (!dest) return;
    game.spendEnergy(def.energy);
    this.cd = this.cdMax = def.cooldown * game.mods.teleportCd;

    game.arena?.clamp(dest, 1.5);
    dest.y = 0;
    const from = player.position.clone();
    const P = game.particles;

    P.column({ pos: from, color: 0x9b5de5, count: 26, radius: 0.7, height: 3, size: 0.6, life: 0.5 });
    P.burst({ pos: { x: from.x, y: from.y + 0.9, z: from.z }, color: 0x2a0a3d, count: 14, speed: 3, size: 0.8, life: 0.45, drag: 3 });
    P.trail({
      from: { x: from.x, y: 1, z: from.z }, to: { x: dest.x, y: 1, z: dest.z },
      color: 0x00f5d4, count: 26, size: 0.3, life: 0.35, jitter: 0.25
    });

    player.teleportTo(dest);

    P.ring({ pos: dest, color: 0x00f5d4, count: 32, radius: 0.5, speed: 9, size: 0.4, life: 0.5 });
    P.column({ pos: dest, color: 0x00f5d4, count: 20, radius: 0.6, height: 3, size: 0.5, life: 0.45 });

    game.flash('#00f5d4', 100, 0.18);
    game.addShake(0.15);
    game.bus.emit('teleport', { from, to: dest.clone() });
  }
};
