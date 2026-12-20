// CrazyGames SDK v3 hook. Sirf CrazyGames pe (ya URL me ?cg) SDK load hota hai; baaki jagah (itch.io, local) kuch nahi karta.
// NOTE: upload se pehle CrazyGames ke current docs se method names ek baar mila lena.
const SDK_URL = 'https://sdk.crazygames.com/crazygames-sdk-v3.js';
const AD_GAP_MS = 180000;

export default {
  id: 'platform',
  order: 95,

  init(game) {
    this.game = game;
    this.sdk = null;
    this.playing = false;
    this.lastAd = Date.now();
    this.runsDone = 0;

    const onCG = /crazygames/i.test(location.hostname) || new URLSearchParams(location.search).has('cg');
    game.platform = {
      name: onCG ? 'crazygames' : 'web',
      showAd: (done) => this._ad(done)
    };
    if (onCG) this._load();

    game.bus.on('state', ({ state }) => this._gameplay(state === 'playing'));
    game.bus.on('game:ready', () => this._call('game', 'loadingStop'));
    game.bus.on('enemy:die', ({ def }) => { if (def.boss) this._call('game', 'happytime'); });
    game.bus.on('run:end', (r) => { this.runsDone++; if (r.newBestWave || r.newBestScore) this._call('game', 'happytime'); });

    // PLAY AGAIN / RESTART => beech me midgame ad (3 min gap + kam se kam 1 run ke baad)
    const start = game.startRun.bind(game);
    game.startRun = (opts) => {
      if (this.sdk && this.runsDone > 0 && Date.now() - this.lastAd > AD_GAP_MS) this._ad(() => start(opts));
      else start(opts);
    };
  },

  _load() {
    const s = document.createElement('script');
    s.src = SDK_URL;
    s.onload = async () => {
      try {
        await window.CrazyGames.SDK.init();
        this.sdk = window.CrazyGames.SDK;
        this._call('game', 'loadingStart');
        this._call('game', 'loadingStop');
        if (this.game.state === 'playing') this._gameplay(true, true);
      } catch (err) { console.warn('[platform] CrazyGames SDK init fail', err); }
    };
    s.onerror = () => console.warn('[platform] SDK load nahi hua');
    document.head.appendChild(s);
  },

  _call(group, fn, ...args) {
    try { return this.sdk?.[group]?.[fn]?.(...args); } catch (_) { return null; }
  },

  _gameplay(on, force = false) {
    if (on === this.playing && !force) return;
    this.playing = on;
    this._call('game', on ? 'gameplayStart' : 'gameplayStop');
  },

  _ad(done) {
    if (!this.sdk) { done?.(); return; }
    let finished = false;
    const end = () => {
      if (finished) return;
      finished = true;
      this.lastAd = Date.now();
      this.game.bus.emit('platform:mute', false);
      done?.();
    };
    try {
      this.sdk.ad.requestAd('midgame', {
        adStarted: () => this.game.bus.emit('platform:mute', true),
        adFinished: end,
        adError: end
      });
    } catch (_) { end(); }
  }
};
