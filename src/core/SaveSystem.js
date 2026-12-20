import { CONFIG } from './Config.js';

const KEY = 'divastra_save_v4';
const OLD_KEY = 'divastra_save_v3';

const clone = (o) => JSON.parse(JSON.stringify(o));
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);

// target me jo missing hai wo defaults se bhar do (existing values jeetti hain)
function fill(target, defaults) {
  for (const k of Object.keys(defaults)) {
    if (target[k] === undefined) target[k] = clone(defaults[k]);
    else if (isObj(target[k]) && isObj(defaults[k])) fill(target[k], defaults[k]);
  }
  return target;
}

const BASE = () => ({
  version: 4,
  bestWave: 0,
  bestScore: 0,
  currency: 0,
  totals: { runs: 0, kills: 0, waves: 0, score: 0, playTime: 0 },
  unlocks: {},   // { 'element:tejas': true } jaisa kuch bhi (Step 4)
  meta: {},      // modules apna permanent data yahan rakhein: save.get('meta.xyz')
  settings: clone(CONFIG.DEFAULT_SETTINGS)
});

export class SaveSystem {
  constructor() {
    this.data = this.load();
  }

  load() {
    let data = null;
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) data = JSON.parse(raw);
    } catch (_) {}

    if (!isObj(data)) {
      data = BASE();
      try {
        const oldRaw = localStorage.getItem(OLD_KEY);
        if (oldRaw) {
          const old = JSON.parse(oldRaw);
          if (isObj(old)) {
            data.bestWave = old.bestWave || 0;
            data.bestScore = old.bestScore || 0;
            data.settings.muted = !!old.muted;
          }
        }
      } catch (_) {}
    }
    return fill(data, BASE());
  }

  save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data));
    } catch (_) {}
  }

  // Modules apne default save-keys register kar sakte hain: save.registerDefaults({ meta: { foo: 1 } })
  registerDefaults(defaults) {
    fill(this.data, defaults);
    this.save();
  }

  get(path, fallback = undefined) {
    let cur = this.data;
    for (const p of path.split('.')) {
      if (cur === null || cur === undefined) return fallback;
      cur = cur[p];
    }
    return cur === undefined ? fallback : cur;
  }

  set(path, value) {
    const parts = path.split('.');
    let cur = this.data;
    for (let i = 0; i < parts.length - 1; i++) {
      if (!isObj(cur[parts[i]])) cur[parts[i]] = {};
      cur = cur[parts[i]];
    }
    cur[parts[parts.length - 1]] = value;
    this.save();
    return value;
  }

  get currency() {
    return this.data.currency;
  }

  addCurrency(n) {
    this.data.currency = Math.max(0, Math.floor(this.data.currency + n));
    this.save();
    return this.data.currency;
  }

  spend(n) {
    if (this.data.currency < n) return false;
    this.data.currency -= n;
    this.save();
    return true;
  }

  unlock(id) {
    this.data.unlocks[id] = true;
    this.save();
  }

  isUnlocked(id) {
    return !!this.data.unlocks[id];
  }

  recordRun(result) {
    const d = this.data;
    const newBestWave = result.wave > d.bestWave;
    const newBestScore = result.score > d.bestScore;
    if (newBestWave) d.bestWave = result.wave;
    if (newBestScore) d.bestScore = result.score;

    d.totals.runs += 1;
    d.totals.kills += result.kills || 0;
    d.totals.waves += result.wave || 0;
    d.totals.score += result.score || 0;
    d.totals.playTime += result.time || 0;
    d.currency += result.currencyEarned || 0;
    this.save();
    return { newBestWave, newBestScore };
  }

  reset() {
    this.data = BASE();
    try {
      localStorage.removeItem(KEY);
      localStorage.removeItem(OLD_KEY);
    } catch (_) {}
    this.save();
  }
}
