import * as THREE from 'three';
import { registry } from '../core/Registry.js';
import { h } from '../ui/dom.js';

const COST = 35;
const CD = 11;

// Clone combo: 2+ shadow clones ho to E (mobile: MEGA) dabao. Sab clones ek saath converge karke
// bada attack karte hain aur vanish ho jaate hain. Jitne zyada clones, utna zyada damage.
export default {
  id: 'megaCombo',
  order: 36,

  init(game) {
    this.cd = 0;
    this.queue = [];
    this.hint = h('div', { class: 'mega-hint' }, h('kbd', null, 'E'), h('b', null, 'MEGA'));
    game.ui.addHud(this.hint);
    game.input.setActionVisible('interact', true);
    game.touch.setLabel('interact', 'MEGA');
    game.touch.refresh();
  },

  onReset() { this.cd = 0; this.queue.length = 0; },
  onRunStart() { this.cd = 0; this.queue.length = 0; },

  _fire(game, c, el) {
    const pos = c.mesh.position;
    let best = null, bd = Infinity;
    for (const e of game.enemies) {
      if (!e.alive) continue;
      const d = e.position.distanceToSquared(pos);
      if (d < bd) { bd = d; best = e; }
    }
    const from = new THREE.Vector3(pos.x, 1.3, pos.z);
    const dir = best ? best.getAimCenter().sub(from) : new THREE.Vector3(0, 0, 1);
    game.projectiles.spawn({
      pos: from, dir, speed: 46, radius: 0.5, damage: 80 * el.damageMul, explosion: 4.2,
      color: el.color, element: el.id, knockback: 10, life: 2, trailSize: 0.45, _extra: true
    });
    game.particles.column({ pos, color: el.color, count: 20, radius: 0.6, height: 4, size: 0.6, life: 0.5 });
    c.life = 0.01; // clone vanish
  },

  update(dt, game) {
    const shadow = game.get('shadow');
    const p = game.player;
    this.cd = Math.max(0, this.cd - dt);
    const clones = shadow ? shadow.clones.filter((c) => c.life > 0.05) : [];
    const ready = this.cd <= 0 && clones.length >= 2 && p.energy >= COST * game.mods.energyCost;
    this.hint.classList.toggle('ready', ready);
    game.touch.setCooldown('interact', this.cd > 0 ? this.cd / CD : (ready ? 0 : 0.6));

    // staggered fire
    for (let i = this.queue.length - 1; i >= 0; i--) {
      const q = this.queue[i];
      q.t -= dt;
      if (q.t <= 0) {
        this.queue.splice(i, 1);
        if (q.c.life > 0.02) this._fire(game, q.c, q.el);
      }
    }

    if (!game.input.pressed('interact') || this.cd > 0 || clones.length < 2) return;
    if (!game.spendEnergy(COST)) { game.ui.toast('Energy kam hai'); return; }
    if (!game.enemies.some((e) => e.alive)) { p.energy += COST * game.mods.energyCost; return; }

    const el = registry.get('elements', game.loadout.element) || { id: undefined, color: 0xffffff, damageMul: 1 };
    this.cd = CD * game.mods.cooldown;
    clones.forEach((c, i) => this.queue.push({ c, el, t: 0.12 + i * 0.1 }));
    game.fx?.signature('mega', `${clones.length} CLONES`);
    game.fx?.mandala(p.position, el.color, 11, 1.1);
    for (const c of clones) game.fx?.mandala(c.mesh.position, el.color, 4, 0.7);
    game.fx?.kick(10);
    game.slowMo(0.35, 0.7);
    game.flash('#9b5de5', 220, 0.3);
    game.addShake(0.5);
    game.bus.emit('mega:cast', { count: clones.length });
  }
};
