import * as THREE from 'three';
import { registry } from '../core/Registry.js';

const BOSS_EVERY = 5;

// Waves: budget se enemies chunta hai, spawn portal dikhata hai, wave clear pe break deta hai.
// Step 4 ka 'wavebreak' screen (ui/screens/wavebreak.js) aate hi game.openWaveBreak() khud use hoga.
export default {
  id: 'waves',
  order: 46,

  init(game) {
    this.phase = 'idle';
    this.timer = 0;
    this.queue = [];
    this.pending = [];
    this.spawnT = 0;
    game.waves = this;
  },

  onReset() { this._reset(); },
  onRunStart(game) {
    this._reset();
    this.phase = 'break';
    this.timer = 1.5;
    game.run.wave = 0;
  },

  _reset() {
    this.phase = 'idle';
    this.queue.length = 0;
    this.pending.length = 0;
    this.timer = 0;
    this.spawnT = 0;
  },

  get remaining() {
    const alive = this.game_ ? this.game_.get('enemies').aliveCount : 0;
    return this.queue.length + this.pending.length + alive;
  },

  _build(game, wave) {
    const q = [];
    const all = registry.all('enemies');
    const boss = wave % BOSS_EVERY === 0;
    if (boss) {
      const bosses = all.filter((d) => d.boss && d.minWave <= wave);
      const b = bosses[(wave / BOSS_EVERY - 1) % bosses.length];
      if (b) q.push(b.id);
    }
    const pool = all.filter((d) => !d.boss && d.minWave <= wave && d.weight > 0);
    let budget = (5 + wave * 2.6) * (boss ? 0.45 : 1);
    const total = pool.reduce((s, d) => s + d.weight, 0);
    let guard = 0;
    while (budget > 0 && guard++ < 60 && pool.length) {
      let r = Math.random() * total;
      let pick = pool[0];
      for (const d of pool) { r -= d.weight; if (r <= 0) { pick = d; break; } }
      if (pick.cost > budget && pick.cost > 1) {
        const cheap = pool.filter((d) => d.cost <= budget).sort((a, b) => b.cost - a.cost)[0];
        if (!cheap) break;
        pick = cheap;
      }
      budget -= pick.cost;
      q.push(pick.id);
    }
    return { q, boss };
  },

  _start(game) {
    const run = game.run;
    run.wave += 1;
    const { q, boss } = this._build(game, run.wave);
    this.queue = q;
    this.pending.length = 0;
    this.spawnT = 0.5;
    this.phase = 'fight';
    this.game_ = game;
    this.hpMul = 1 + 0.12 * (run.wave - 1);
    this.dmgMul = 1 + 0.04 * (run.wave - 1);
    game.banner(boss ? `WAVE ${run.wave}` : `WAVE ${run.wave}`, boss ? 'BOSS INCOMING' : 'FIGHT', 1500);
    game.bus.emit('wave:start', { wave: run.wave, boss, count: q.length });
  },

  _spawnPoint(game) {
    const pl = game.player.position;
    for (let i = 0; i < 12; i++) {
      const p = game.arena.randomPoint(22, game.arena.radius - 4);
      if (Math.hypot(p.x - pl.x, p.z - pl.z) > 14) return p;
    }
    return game.arena.randomPoint(22, game.arena.radius - 4);
  },

  _clear(game) {
    const run = game.run;
    game.bus.emit('wave:clear', { wave: run.wave });
    game.addScore(50 * run.wave);
    const p = game.player;
    p.heal(p.maxHp * 0.2);
    p.energy = Math.min(p.maxEnergy, p.energy + 35);
    game.particles.ring({ pos: p.position, color: 0x3ddc84, count: 36, radius: 0.5, speed: 9, size: 0.45, life: 0.6 });
    this.phase = 'break';
    if (game.ui.screens.has('wavebreak')) {
      this.timer = 0.8;
      game.openWaveBreak({ wave: run.wave });
    } else {
      this.timer = 3;
      game.banner('WAVE CLEAR', `+${50 * run.wave}`, 1600);
    }
  },

  update(dt, game) {
    this.game_ = game;
    const enemies = game.get('enemies');
    if (this.phase === 'break') {
      this.timer -= dt;
      if (this.timer <= 0) this._start(game);
      return;
    }
    if (this.phase !== 'fight') return;

    const cap = game.input.touchMode ? 8 : 12;
    this.spawnT -= dt;
    if (this.queue.length && this.spawnT <= 0 && enemies.aliveCount + this.pending.length < cap) {
      const id = this.queue.shift();
      const pos = this._spawnPoint(game);
      this.pending.push({ id, pos, t: id === 'titan' || registry.get('enemies', id)?.boss ? 1.6 : 0.9 });
      this.spawnT = 0.55;
      game.particles.ring({ pos, color: 0x9b5de5, count: 24, radius: 1.2, speed: 0, size: 0.4, life: 0.9 });
    }

    for (let i = this.pending.length - 1; i >= 0; i--) {
      const s = this.pending[i];
      s.t -= dt;
      game.particles.column({ pos: s.pos, color: 0x9b5de5, count: 1, radius: 1, height: 3, size: 0.45, life: 0.5 });
      if (s.t <= 0) {
        this.pending.splice(i, 1);
        enemies.spawn(s.id, s.pos, { hpMul: this.hpMul, dmgMul: this.dmgMul });
        game.particles.burst({ pos: { x: s.pos.x, y: 1, z: s.pos.z }, color: 0xffffff, count: 14, speed: 5, size: 0.5, life: 0.3 });
        game.addShake(0.08);
      }
    }

    if (!this.queue.length && !this.pending.length && enemies.aliveCount === 0) this._clear(game);
  }
};
