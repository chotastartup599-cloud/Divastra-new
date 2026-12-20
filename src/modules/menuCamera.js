// Menu / Game Over ke peeche arena ke upar slow orbit camera.
// Playing state me tab hi chalta hai jab koi aur module camera ka owner nahi (game.cameraOwner).
export default {
  id: 'menuCamera',
  order: 90,
  updateIn: ['menu', 'gameover', 'playing'],

  update(dt, game) {
    if (game.state === 'playing' && game.cameraOwner) return;
    const t = game.elapsed * 0.12;
    const radius = 30;
    game.camera.position.set(Math.cos(t) * radius, 11, Math.sin(t) * radius);
    game.camera.lookAt(0, 3, 0);
  }
};
