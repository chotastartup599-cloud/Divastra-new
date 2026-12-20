import * as THREE from 'three';
import { CONFIG } from './Config.js';
import { EventBus } from './EventBus.js';
import { SaveSystem } from './SaveSystem.js';
import { registry } from './Registry.js';
import { SceneSetup } from '../render/SceneSetup.js';
import { InputSystem } from '../systems/InputSystem.js';
import { ParticleSystem } from '../systems/ParticleSystem.js';
import { ScreenManager } from '../ui/ScreenManager.js';
import { TouchControls } from '../ui/TouchControls.js';

// Har file in src/modules/*.js ek plugin hai. Game inko khud load karta hai.
//
// Module contract (sab optional):
//   export default {
//     id: 'player', order: 20, updateIn: ['playing'],
//     init(game), onReset(game), onRunStart(game, run, opts), onRunEnd(game, result),
//     onState(game, next, prev, payload), update(dt, game, rawDt)
//   }
// (ya export default (game) => ({ ... }) )
const moduleFiles = import.meta.glob('../modules/*.js', { eager: true });

export class Game {
  constructor() {
    this.bus = new EventBus();
    this.save = new SaveSystem();
    this.registry = registry;
    this.settings = this.save.data.settings;

    this.state = 'boot';   // boot | menu | playing | paused | wavebreak | gameover
    this.prevState = null;
    this._pausedFrom = 'playing';
    this._pausedAt = 0;

    this.elapsed = 0;      // real time (kabhi nahi rukta)
    this.time = 0;         // game time (pause pe ruk jata hai)
    this.timeScale = 1;
    this._hitStop = { t: 0, scale: 1 };
    this._slow = { t: 0, scale: 1 };
    this.shakeAmount = 0;
    this._camBackup = new THREE.Vector3();
    this._last = 0;

    this.cameraOwner = null; // jo module camera control karega wo yahan apna id daalega
    this.arena = null;       // arena module set karega
    this.run = this._newRun();

    this.modules = [];
    this.moduleMap = new Map();

    this.quality = this._qualityName();
    const preset = CONFIG.QUALITY[this.quality];
    this.sceneSetup = new SceneSetup(document.getElementById('app'), preset);
    this.input = new InputSystem(this.sceneSetup.renderer.domElement, this.settings, this.bus);
    this.particles = new ParticleSystem(this.scene, CONFIG.QUALITY.high.particles);
    this.particles.setBudget(preset.particles);

    this.ui = new ScreenManager(this);
    this.touch = new TouchControls(this, this.ui.root);

    this._bindGlobalEvents();
    this._applyControlMode();
    this._onResize();
  }

  get scene() { return this.sceneSetup.scene; }
  get camera() { return this.sceneSetup.camera; }
  get renderer() { return this.sceneSetup.renderer; }

  // ---------- boot ----------

  async init() {
    for (const [path, mod] of Object.entries(moduleFiles)) {
      let def = mod.default;
      if (typeof def === 'function') def = def(this);
      if (!def) continue;
      if (!def.id) def.id = path.split('/').pop().replace('.js', '');
      this.modules.push(def);
    }
    this.modules.sort((a, b) => (a.order ?? 50) - (b.order ?? 50));

    for (const m of this.modules) {
      this.moduleMap.set(m.id, m);
      try {
        await m.init?.(this);
      } catch (err) {
        console.error(`[module:${m.id}] init failed`, err);
      }
    }

    this.ui.init();
    this.bus.emit('game:ready');
    this.setState('menu');
  }

  start() {
    this._last = performance.now();
    const tick = (now) => {
      requestAnimationFrame(tick);
      this._frame(now);
    };
    requestAnimationFrame(tick);
  }

  get(id) {
    return this.moduleMap.get(id) || null;
  }

  // ---------- main loop ----------

  _frame(now) {
    const raw = Math.min((now - this._last) / 1000, 0.05);
    this._last = now;
    if (!(raw >= 0)) return;
    this.elapsed += raw;

    // hit-stop / slow-mo
    let scale = 1;
    if (this._hitStop.t > 0) {
      this._hitStop.t -= raw;
      scale = Math.min(scale, this._hitStop.scale);
    }
    if (this._slow.t > 0) {
      this._slow.t -= raw;
      scale = Math.min(scale, this._slow.scale);
    }
    this.timeScale = scale;

    // pause key
    if (this.state === 'playing' && this.input.pressed('pause')) {
      this.pause();
    } else if (this.state === 'paused' && this.input.pressed('pause')) {
      if (performance.now() - this._pausedAt > 400) this.resume();
    }

    const frozen = this.state === 'paused' || this.state === 'boot';
    const dt = frozen ? 0 : raw * scale;
    this.time += dt;
    if (this.state === 'playing') this.run.time += dt;

    for (const m of this.modules) {
      if (!m.update) continue;
      const states = m.updateIn || ['playing'];
      if (!states.includes(this.state)) continue;
      try {
        m.update(dt, this, raw);
      } catch (err) {
        this._moduleError(m, err);
      }
    }

    this.particles.update(dt);
    this.shakeAmount *= Math.pow(0.02, raw);
    if (this.shakeAmount < 0.002) this.shakeAmount = 0;

    this.input.endFrame();
    this._render();
  }

  _moduleError(m, err) {
    m._errors = (m._errors || 0) + 1;
    console.error(`[module:${m.id}] update error`, err);
    if (m._errors >= 5) {
      console.warn(`[module:${m.id}] disabled after repeated errors`);
      m.update = null;
    }
  }

  _render() {
    const cam = this.camera;
    if (this.shakeAmount > 0 && this.settings.screenShake) {
      const a = this.shakeAmount;
      this._camBackup.copy(cam.position);
      cam.position.x += (Math.random() - 0.5) * a * 0.9;
      cam.position.y += (Math.random() - 0.5) * a * 0.9;
      cam.position.z += (Math.random() - 0.5) * a * 0.9;
      this.sceneSetup.render();
      cam.position.copy(this._camBackup);
    } else {
      this.sceneSetup.render();
    }
  }

  // ---------- state machine ----------

  setState(next, payload) {
    if (next === this.state) return;
    const prev = this.state;
    this.prevState = prev;
    this.state = next;
    this.input.active = next === 'playing';
    this._callModules('onState', next, prev, payload);
    this.bus.emit('state', { state: next, prev, payload });
    this.bus.emit(`state:${next}`, payload);
  }

  _callModules(hook, ...args) {
    for (const m of this.modules) {
      if (!m[hook]) continue;
      try {
        m[hook](this, ...args);
      } catch (err) {
        console.error(`[module:${m.id}] ${hook} failed`, err);
      }
    }
  }

  _newRun(opts = {}) {
    return {
      id: Date.now(),
      seed: opts.seed ?? ((Math.random() * 1e9) | 0),
      active: false,
      wave: 0,
      score: 0,
      kills: 0,
      time: 0,
      currencyBonus: 0,
      boons: [],
      stats: {},
      flags: {}
    };
  }

  _resetAll() {
    this._callModules('onReset');
    this.particles.clear();
    this.shakeAmount = 0;
    this._hitStop.t = 0;
    this._slow.t = 0;
  }

  startRun(opts = {}) {
    this._resetAll();
    this.run = this._newRun(opts);
    this.run.active = true;
    this._callModules('onRunStart', this.run, opts);
    this.bus.emit('run:start', this.run);
    this.setState('playing');
    if (this.input.touchMode && this.settings.autoFullscreen) this.tryFullscreen();
    this.requestLock();
  }

  pause() {
    if (this.state !== 'playing') return;
    this._pausedFrom = 'playing';
    this._pausedAt = performance.now();
    this.setState('paused');
    this.input.unlock();
    this.bus.emit('run:pause');
  }

  resume() {
    if (this.state !== 'paused') return;
    this.setState(this._pausedFrom || 'playing');
    this.requestLock();
    this.bus.emit('run:resume');
  }

  _finishRun(reason, extra = {}) {
    const r = this.run;
    r.active = false;
    const C = CONFIG.RUN;
    const currencyEarned = Math.floor(
      r.score * C.CURRENCY_PER_SCORE + Math.max(0, r.wave - 1) * C.CURRENCY_PER_WAVE + r.currencyBonus
    );
    const result = {
      reason,
      wave: r.wave,
      score: r.score,
      kills: r.kills,
      time: r.time,
      currencyEarned,
      boons: r.boons.slice(),
      stats: { ...r.stats },
      ...extra
    };
    Object.assign(result, this.save.recordRun(result));
    this._callModules('onRunEnd', result);
    this.bus.emit('run:end', result);
    return result;
  }

  // Player mara ya jeeta: gameover screen dikhao
  endRun(reason = 'dead', extra = {}) {
    if (!this.run.active) return null;
    const result = this._finishRun(reason, extra);
    this.setState('gameover', result);
    this.input.unlock();
    return result;
  }

  toMenu() {
    if (this.run.active) this._finishRun('abandon');
    this._resetAll();
    this.setState('menu');
    this.input.unlock();
  }

  // wave ke beech boon screen (Step 4) isse kholega
  openWaveBreak(payload = {}) {
    if (this.state !== 'playing') return;
    this.setState('wavebreak', payload);
    this.input.unlock();
  }

  closeWaveBreak() {
    if (this.state !== 'wavebreak') return;
    this.setState('playing');
    this.requestLock();
  }

  // ---------- run helpers ----------

  addScore(n) {
    this.run.score += n;
    this.bus.emit('score', { score: this.run.score, delta: n });
  }

  addKill(info) {
    this.run.kills += 1;
    this.bus.emit('kill', info);
  }

  addCurrencyBonus(n) {
    this.run.currencyBonus += n;
  }

  // ---------- juice helpers ----------

  hitStop(duration = 0.05, scale = 0.04) {
    if (duration > this._hitStop.t) {
      this._hitStop.t = duration;
      this._hitStop.scale = scale;
    }
  }

  slowMo(scale = 0.3, duration = 0.5) {
    this._slow.t = Math.max(this._slow.t, duration);
    this._slow.scale = scale;
  }

  addShake(amount) {
    this.shakeAmount = Math.min(1.5, this.shakeAmount + amount);
  }

  flash(color = '#ffffff', ms = 120, opacity = 0.55) {
    this.ui.flash(color, ms, opacity);
  }

  banner(text, sub = '', ms = 1400) {
    this.ui.banner(text, sub, ms);
  }

  // ---------- settings / platform ----------

  setSetting(key, value) {
    this.settings[key] = value;
    this.save.save();
    if (key === 'quality') this._applyQuality();
    if (key === 'controlMode') this._applyControlMode();
    this.bus.emit('settings', { key, value });
  }

  _qualityName() {
    const q = this.settings.quality;
    if (q === 'low' || q === 'medium' || q === 'high') return q;
    return InputSystem.detectCoarse() ? 'low' : 'medium';
  }

  _applyQuality() {
    this.quality = this._qualityName();
    const preset = CONFIG.QUALITY[this.quality];
    this.sceneSetup.setQuality(preset);
    this.particles.setBudget(preset.particles);
    this._onResize();
  }

  _applyControlMode() {
    const m = this.settings.controlMode;
    const touch = m === 'touch' || (m === 'auto' && this.input.isCoarse);
    this.input.touchMode = touch;
    if (touch) this.input.unlock();
    document.body.classList.toggle('touch-mode', touch);
    this.bus.emit('input:mode', { touch });
  }

  requestLock() {
    if (!this.input.touchMode) this.input.lock();
  }

  tryFullscreen() {
    try {
      if (document.fullscreenElement) return;
      const el = document.documentElement;
      const p = el.requestFullscreen?.({ navigationUI: 'hide' });
      if (p && p.then) {
        p.then(() => screen.orientation?.lock?.('landscape')?.catch?.(() => {})).catch(() => {});
      }
    } catch (_) {}
  }

  toggleFullscreen() {
    try {
      if (document.fullscreenElement) document.exitFullscreen?.();
      else this.tryFullscreen();
    } catch (_) {}
  }

  _onResize() {
    this.sceneSetup.onResize();
    this.particles.setViewport(this.sceneSetup.pixelHeight, CONFIG.CAMERA.FOV);
    // phone portrait me khelte waqt auto-pause
    if (this.input && this.input.touchMode && this.state === 'playing' && window.innerHeight > window.innerWidth) {
      this.pause();
    }
  }

  _bindGlobalEvents() {
    window.addEventListener('resize', () => this._onResize());
    window.addEventListener('orientationchange', () => setTimeout(() => this._onResize(), 200));

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.pause();
    });
    window.addEventListener('blur', () => this.pause());

    this.input.onLockChange = (locked) => {
      if (!locked && this.state === 'playing' && !this.input.touchMode) this.pause();
    };
    document.addEventListener('pointerlockerror', () => {
      // lock allowed nahi (iframe etc.) => bina lock ke mouse actions chalne do
      this.input.requireLock = false;
    });

    this.renderer.domElement.addEventListener('click', () => {
      if (this.state === 'playing' && !this.input.touchMode && !this.input.locked) this.input.lock();
    });
  }
}
