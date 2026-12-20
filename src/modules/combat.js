import { registry } from '../core/Registry.js';
import { ProjectileSystem } from '../systems/ProjectileSystem.js';

const FALLBACK_EL = { id: 'agni', color: 0xff6b35, color2: 0xffd166, damageMul: 1, speedMul: 1, energyMul: 1, knockbackMul: 1 };

// Attack runner + damage pipeline.
//   game.dealDamage(enemy, amount, { element, pos, knockback, raw })
//   bus 'damage' -> { enemy, amount, element, pos, crit, color } (chemistry / HUD numbers yahi sunte hain)
export default {
  id: 'combat',
  order: 30,

  init(game) {
    this.states = {};
    game.projectiles = new ProjectileSystem(game);

    game.dealDamage = (enemy, amount, opts = {}) => {
      if (!enemy || !enemy.alive) return 0;
      const m = game.mods;
      let dmg = opts.raw ? amount : amount * m.damage;
      const crit = !opts.raw && Math.random() < m.crit;
      if (crit) dmg *= 2;
      const pos = opts.pos || enemy.getAimCenter();
      const el = registry.get('elements', opts.element);
      const color = el ? el.color : 0xffffff;

      enemy.takeDamage(dmg, { element: opts.element, crit, source: opts.source || 'player' });
      if (opts.knockback) enemy.applyKnockback?.(opts.knockback);
      game.particles.burst({ pos, color, count: crit ? 10 : 5, speed: 4, size: 0.28, life: 0.25 });
      if (crit) game.hitStop(0.03, 0.1);
      game.bus.emit('damage', { enemy, amount: dmg, element: opts.element, pos, crit, color, source: opts.source || 'player' });
      return dmg;
    };

    this.ctx = {
      game, player: null, aim: null, element: FALLBACK_EL, mods: null,
      held: false, pressed: false, released: false, state: null,
      spend: (n) => game.spendEnergy(n * this.ctx.element.energyMul),
      damage: (enemy, amount, opts) => game.dealDamage(enemy, amount, { element: this.ctx.element.id, ...opts })
    };
  },

  onReset(game) {
    this.states = {};
    game.projectiles.clear();
  },

  onRunStart() { this.states = {}; },

  update(dt, game) {
    const lo = game.loadout;
    const atk = registry.get('attacks', lo.attack);
    const ctx = this.ctx;
    const input = game.input;

    if (atk) {
      ctx.player = game.player;
      ctx.aim = game.aim;
      ctx.element = registry.get('elements', lo.element) || FALLBACK_EL;
      ctx.mods = game.mods;
      ctx.held = input.isDown('attack');
      ctx.pressed = input.pressed('attack');
      ctx.released = input.released('attack');
      ctx.state = this.states[atk.id] || (this.states[atk.id] = {});
      atk.update(ctx, dt);
      game.cd.attack.t = ctx.state.cd || 0;
      game.cd.attack.max = ctx.state.cdMax || 1;
    }
    game.projectiles.update(dt);
  }
};
