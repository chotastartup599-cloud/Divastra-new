import * as THREE from 'three';
import { registry } from '../core/Registry.js';
import { h } from '../ui/dom.js';

const _v = new THREE.Vector3();
const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;

// Chemistry: har hit enemy pe element ka aura lagata hai. Alag element ka hit aaye to reaction chalta hai
// (content/reactions/*.js). Enemy ka apna element bhi aura hai, isliye pehle hit se hi reaction mil sakta hai.
// R se element badlo (elementSwap) => combo: pehle ek element, phir doosra.
export default {
  id: 'chemistry',
  order: 48,

  init(game) {
    this.layer = h('div', { class: 'chem-layer' });
    game.ui.addHud(this.layer);
    this.pops = [];

    game.bus.on('damage', (e) => {
      if (e.source !== 'player' || !e.enemy || !e.element) return;
      this.onHit(game, e.enemy, e.element);
    });
  },

  find(a, b) {
    let wild = null;
    for (const r of registry.all('reactions')) {
      const [x, y] = r.elements;
      if ((x === a && y === b) || (x === b && y === a)) return r;
      if ((x === '*' && (y === a || y === b)) || (y === '*' && (x === a || x === b))) wild = wild || r;
    }
    return wild;
  },

  onHit(game, enemy, el) {
    if (!enemy.setAura) return;
    const cur = enemy.aura;
    if (cur && cur !== el && enemy.reactCd <= 0 && enemy.alive) {
      const r = this.find(cur, el);
      if (r) {
        enemy.reactCd = 0.6;
        enemy.setAura(null);
        this.trigger(game, r, enemy, el);
        return;
      }
    }
    if (enemy.alive) enemy.setAura(el, 6);
  },

  trigger(game, r, enemy, el) {
    const pos = enemy.getAimCenter();
    const ctx = {
      game, enemy, pos, element: el, reaction: r,
      dmg: (n) => n * game.mods.damage,
      hurt: (e, n) => game.dealDamage(e, n, { raw: true, element: el, source: 'reaction', pos: e.getAimCenter() }),
      status: (e, name, dur, val) => e.addStatus?.(name, dur, val),
      near: (radius, from = pos) => {
        const out = [];
        for (const e of game.enemies) {
          if (!e.alive) continue;
          const dx = e.position.x - from.x, dz = e.position.z - from.z;
          if (dx * dx + dz * dz <= (radius + e.getHitRadius()) ** 2) out.push(e);
        }
        return out;
      },
      pull: (e, strength) => {
        _v.set(pos.x - e.position.x, 0, pos.z - e.position.z);
        if (_v.lengthSq() < 0.01) return;
        e.applyKnockback?.(_v.normalize().multiplyScalar(strength));
      },
      fx: {
        ring: (p, color, radius) => {
          const P = game.particles;
          P.ring({ pos: { x: p.x, y: 0, z: p.z }, color, count: 40, radius: 0.5, speed: radius * 3.4, size: 0.55, life: 0.5 });
          P.burst({ pos: p, color, count: 22, speed: radius * 1.6, size: 0.6, life: 0.5, drag: 1.5 });
          P.column({ pos: { x: p.x, y: 0, z: p.z }, color, count: 18, radius: radius * 0.3, height: 3, size: 0.5, life: 0.6 });
        }
      }
    };
    r.apply(ctx);
    game.addShake(0.22);
    game.hitStop(0.05, 0.08);
    game.flash(hex(r.color), 110, 0.16);
    game.addScore(15);
    game.run.stats.reactions = (game.run.stats.reactions || 0) + 1;
    game.bus.emit('reaction', { reaction: r, enemy, pos: pos.clone() });
    this.popup(game, r, pos);
  },

  popup(game, r, pos) {
    if (this.pops.length >= 5) return;
    _v.copy(pos).project(game.camera);
    if (_v.z > 1) return;
    const el = h('div', { class: 'chem-pop' }, r.name);
    el.style.color = hex(r.color);
    el.style.left = `${(_v.x * 0.5 + 0.5) * window.innerWidth}px`;
    el.style.top = `${(-_v.y * 0.5 + 0.5) * window.innerHeight - 30}px`;
    this.layer.appendChild(el);
    const rec = { el };
    this.pops.push(rec);
    setTimeout(() => {
      el.remove();
      const i = this.pops.indexOf(rec);
      if (i >= 0) this.pops.splice(i, 1);
    }, 900);
  },

  onReset() {
    for (const p of this.pops) p.el.remove();
    this.pops.length = 0;
  }
};
