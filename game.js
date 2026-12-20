const config = {
  type: Phaser.AUTO,
  parent: 'game-container',
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH
  },
  scene: [MainScene]
};

const game = new Phaser.Game(config);

const flashHint = (dir) => {
  const el = document.querySelector(dir < 0 ? '.side-hint.left' : '.side-hint.right');
  if (!el) return;
  el.classList.add('active');
  setTimeout(() => el.classList.remove('active'), 150);
};

const triggerSideMove = (dir) => {
  const scene = game.scene.getScene('MainScene');
  if (!scene || scene.state !== 'PLAYING') return;
  flashHint(dir);
  scene.movePlayer(dir);
};

const bindSideZone = (id, dir) => {
  const zone = document.getElementById(id);
  if (!zone) return;
  let lastTouchTime = 0;

  zone.addEventListener('touchstart', (e) => {
    e.preventDefault();
    lastTouchTime = Date.now();
    triggerSideMove(dir);
  }, { passive: false });

  zone.addEventListener('mousedown', (e) => {
    if (Date.now() - lastTouchTime < 500) return;
    e.preventDefault();
    triggerSideMove(dir);
  });
};

bindSideZone('tap-left', -1);
bindSideZone('tap-right', 1);

const syncViewportSize = () => {
  const root = document.getElementById('game-root');
  if (root && window.visualViewport) {
    root.style.width = `${Math.floor(window.visualViewport.width)}px`;
    root.style.height = `${Math.floor(window.visualViewport.height)}px`;
    root.style.top = `${Math.floor(window.visualViewport.offsetTop)}px`;
    root.style.left = `${Math.floor(window.visualViewport.offsetLeft)}px`;
  }
  if (game.isBooted && game.scale) {
    game.scale.refresh();
  }
};

syncViewportSize();
game.events.once('ready', syncViewportSize);
window.addEventListener('resize', () => {
  syncViewportSize();
  setTimeout(syncViewportSize, 150);
});
window.addEventListener('orientationchange', () => {
  setTimeout(syncViewportSize, 150);
  setTimeout(syncViewportSize, 400);
});
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', syncViewportSize);
  window.visualViewport.addEventListener('scroll', syncViewportSize);
}