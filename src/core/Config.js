// Global, data-driven config. Gameplay content (elements, attacks, boons, enemies...)
// ab yahan nahi, balki src/content/<kind>/<id>.js files me rahega (auto-register).

export const CONFIG = {
  GAME: {
    TITLE: 'DIVASTRA',
    TAGLINE: 'Forge Your Power',
    VERSION: '0.4.0'
  },

  ARENA_RADIUS: 45,
  CAMERA: { FOV: 64, NEAR: 0.1, FAR: 250 },

  COLORS: {
    SKY: 0x7fb3d5,
    FOG: 0x5c7a6b,
    GROUND: 0x3d6b35,
    ROCK: 0x6d6a63,
    TRUNK: 0x5a3d2b,
    LEAVES: [0x2e7d32, 0x388e3c, 0x1b5e20],
    PILLAR: 0x555a5e,
    RUNE: 0x00f5d4
  },

  RUN: {
    CURRENCY_PER_SCORE: 0.02,
    CURRENCY_PER_WAVE: 5
  },

  // Quality presets. 'auto' => touch device pe low, desktop pe medium
  QUALITY: {
    low:    { maxPixelRatio: 1,   renderScale: 0.85, bloom: false, shadows: false, shadowMap: 512,  particles: 600 },
    medium: { maxPixelRatio: 1,   renderScale: 1,    bloom: true,  shadows: true,  shadowMap: 512,  particles: 1200 },
    high:   { maxPixelRatio: 1.5, renderScale: 1,    bloom: true,  shadows: true,  shadowMap: 1024, particles: 2000 }
  },

  DEFAULT_SETTINGS: {
    volume: 0.8,
    muted: false,
    sensitivity: 1,
    quality: 'auto',        // auto | low | medium | high
    controlMode: 'auto',    // auto | touch | keyboard
    screenShake: true,
    touchScale: 1,
    autoFullscreen: true
  },

  CONTROLS: {
    KEYS: {
      attack:   ['KeyF'],
      shadow:   ['KeyQ'],
      teleport: ['KeyT', 'ShiftLeft', 'ShiftRight'],
      jump:     ['Space'],
      special:  ['KeyR'],
      interact: ['KeyE'],
      pause:    ['Escape', 'KeyP']
    },
    MOVE_KEYS: {
      forward: ['KeyW', 'ArrowUp'],
      back:    ['KeyS', 'ArrowDown'],
      left:    ['KeyA', 'ArrowLeft'],
      right:   ['KeyD', 'ArrowRight']
    },
    MOUSE: { 0: 'attack', 2: 'shadow' },
    LOOK: { MOUSE: 0.0025, TOUCH: 0.0045 },

    // Mobile buttons. right/bottom px se (scale 1 pe). defaultHidden => baad me modules show karenge.
    TOUCH_BUTTONS: [
      { action: 'attack',   label: 'ATK', size: 96, right: 30,  bottom: 32 },
      { action: 'shadow',   label: 'SHD', size: 70, right: 142, bottom: 30 },
      { action: 'teleport', label: 'TP',  size: 70, right: 36,  bottom: 142 },
      { action: 'jump',     label: 'JMP', size: 58, right: 134, bottom: 130 },
      { action: 'special',  label: 'SPL', size: 58, right: 40,  bottom: 250, defaultHidden: true },
      { action: 'interact', label: 'USE', size: 58, right: 236, bottom: 44,  defaultHidden: true }
    ]
  }
};
