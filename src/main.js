import './styles/base.css';
import { Game } from './core/Game.js';

async function boot() {
  const game = new Game();
  if (import.meta.env.DEV) window.__divastra = game;
  await game.init();
  document.getElementById('boot-splash')?.remove();
  game.start();
}

boot().catch((err) => {
  console.error(err);
  const splash = document.getElementById('boot-splash');
  if (splash) splash.innerHTML = `ERROR<small>${String(err && err.message ? err.message : err)}</small>`;
});
