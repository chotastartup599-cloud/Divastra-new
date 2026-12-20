import '../styles/boons.css';
import * as THREE from 'three';
import { registry } from '../core/Registry.js';
import { h } from '../ui/dom.js';

const Y = new THREE.Vector3(0, 1, 0);
const WEIGHT = { common: 60, rare: 28, epic: 10 };

// Boon engine: game.addBoon(id), game.rollBoons(n, wave), game.boonStacks(id)
// Shape boons (multishot / pierce / volatile / homing) projectiles.spawn ko wrap karke kaam karte hain,
// isliye attack files ko chhedna nahi padta.
export default {
  id: 'boons',
  order: 31,

  init(game) {
    this.chips = h('div', { class: 'bn-chips' });
    game.ui.addHud(this.chips);

    game.boonStacks = (id) => game.run.boons.filter((x) => x === id).length;

    game.addBoon = (id) => {
      const def = registry.get('boons', id);
      if (!def) return false;
      const st = game.boonStacks(id);
      if (def.max && st >= def.max) return false;
      game.run.boons.push(id);
      def.apply?.(game, st + 1);
      this._chips(game);
      game.bus.emit('boon:add', { id, stacks: st + 1 });
      game.ui.toast(`${def.icon || '+'} ${def.name}`);
      return true;
    };

    game.rollBoons = (n = 3, wave = game.run.wave) => {
      let pool = registry.all('boons').filter((d) =>
        (!d.cost || game.save.isUnlocked(`boons:${d.id}`)) &&
        (d.minWave || 0) <= wave &&
        game.boonStacks(d.id) < (d.max || 99) &&
        (!d.available || d.available(game))
      );
      const out = [];
      while (out.length < n && pool.length) {
        const w = pool.map((d) => (WEIGHT[d.rarity] ?? 30) + (d.rarity === 'rare' ? wave * 2 : d.rarity === 'epic' ? wave * 1.5 : 0));
        let r = Math.random() * w.reduce((a, b) => a + b, 0);
        let i = 0;
        for (; i < pool.length - 1; i++) { r -= w[i]; if (r <= 0) break; }
        out.push(pool[i]);
        pool = pool.filter((_, k) => k !== i);
      }
      return out;
    };

    // projectile wrapper
    const P = game.projectiles;
    const orig = P.spawn.bind(P);
    P.spawn = (o) => {
      const f = game.run.flags;
      if (o.owner === 'enemy' || o._extra || !game.run.active) return orig(o);
      if (f.pierce) o.pierce = (o.pierce || 0) + f.pierce;
      if (f.volatile && !o.explosion) o.explosion = 2.2;
      if (f.homing) o.homing = Math.max(o.homing || 0, f.homing);
      const p = orig(o);
      if (f.multi) {
        for (let i = 1; i <= f.multi; i++) {
          for (const s of [-1, 1]) {
            orig({
              ...o, dir: o.dir.clone().applyAxisAngle(Y, s * 0.11 * i), pos: o.pos.clone(),
              damage: (o.damage ?? 10) * 0.55, onHit: undefined, onExplode: undefined, _extra: true
            });
          }
        }
      }
      return p;
    };

    // reaction damage boost
    const dd = game.dealDamage;
    game.dealDamage = (e, amt, opts = {}) => {
      const f = game.run.flags;
      if (opts.source === 'reaction' && f.react) amt *= 1 + 0.4 * f.react;
      return dd(e, amt, opts);
    };

    game.bus.on('kill', () => {
      const f = game.run.flags;
      if (f.drink && game.player?.alive) game.player.heal(2 * f.drink);
    });
    game.bus.on('wave:clear', () => {
      const f = game.run.flags;
      if (f.gilded) game.addCurrencyBonus(3 * f.gilded);
    });
  },

  _chips(game) {
    this.chips.textContent = '';
    const seen = new Map();
    for (const id of game.run.boons) seen.set(id, (seen.get(id) || 0) + 1);
    for (const [id, n] of seen) {
      const d = registry.get('boons', id);
      if (!d) continue;
      this.chips.appendChild(h('div', { class: `bn-chip r-${d.rarity}`, title: `${d.name}: ${d.desc}` }, d.icon || '+', n > 1 ? h('small', null, `x${n}`) : null));
    }
  },

  onReset() { this.chips.textContent = ''; },
  onRunStart(game) { game.run.flags = {}; this.chips.textContent = ''; },
  onRunEnd(game, result) { game.lastResult = result; }
};
