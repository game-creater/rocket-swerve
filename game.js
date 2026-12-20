const GAME_TITLE = 'ROCKET\nSWERVE';
const GAME_WIDTH = 360;
const GAME_HEIGHT = 640;
const LANE_X = [70, 180, 290];
const PLAYER_Y = 500;

const STAGES = [
  { score: 0,   level: 1, bg: 0x0b1120, speed: 310, interval: 1050, twoObsChance: 15 },
  { score: 25,  level: 2, bg: 0x171940, speed: 380, interval: 880,  twoObsChance: 40 },
  { score: 60,  level: 3, bg: 0x2b1033, speed: 450, interval: 740,  twoObsChance: 60 },
  { score: 110, level: 4, bg: 0x0a2630, speed: 520, interval: 630,  twoObsChance: 72 },
  { score: 180, level: 5, bg: 0x360d1b, speed: 590, interval: 540,  twoObsChance: 80 }
];

const SHIELD_DURATION = 6000;
const MAGNET_DURATION = 7000;
const BAR_WIDTH = 132;

let bestScore = 0;
let isMuted = false;
let audioCtx = null;

function playSound(type, pitchRate = 1.0) {
  if (isMuted) return;
  try {
    if (!audioCtx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AudioContext();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }

    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    if (type === 'move') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(560, now + 0.06);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.06);
      osc.start(now);
      osc.stop(now + 0.06);
    } else if (type === 'coin') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(880 * pitchRate, now);
      osc.frequency.setValueAtTime(1320 * pitchRate, now + 0.05);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.16);
      osc.start(now);
      osc.stop(now + 0.16);
    } else if (type === 'powerup') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523, now);
      osc.frequency.setValueAtTime(659, now + 0.06);
      osc.frequency.setValueAtTime(784, now + 0.12);
      osc.frequency.setValueAtTime(1046, now + 0.18);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.34);
      osc.start(now);
      osc.stop(now + 0.34);
    } else if (type === 'smash') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.18);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.18);
      osc.start(now);
      osc.stop(now + 0.18);
    } else if (type === 'levelup') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587, now);
      osc.frequency.setValueAtTime(880, now + 0.1);
      osc.frequency.setValueAtTime(1174, now + 0.2);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.42);
      osc.start(now);
      osc.stop(now + 0.42);
    } else if (type === 'hit') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.32);
      gain.gain.setValueAtTime(0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.32);
      osc.start(now);
      osc.stop(now + 0.32);
    }
  } catch (e) {}
}

class MainScene extends Phaser.Scene {
  constructor() {
    super('MainScene');
  }

  preload() {
    this.load.image('player', 'assets/player.png');
    this.load.image('obstacle', 'assets/obstacle.png');
    this.load.image('coin', 'assets/coin.png');
    this.load.audio('coinSe', 'assets/coin.mp3');
    this.load.audio('hitSe', 'assets/hit.mp3');
    this.load.audio('bgm', 'assets/bgm.mp3');
  }

  create(data) {
    this.createFallbackTextures();
    this.sound.setMute(isMuted);

    this.bgm = this.sound.get('bgm');
    if (!this.bgm && this.cache.audio.exists('bgm')) {
      this.bgm = this.sound.add('bgm', { loop: true, volume: 0.3 });
    }

    this.state = 'TITLE';
    this.canRetry = false;
    this.currentLane = 1;
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;

    this.stageIndex = 0;
    this.currentBgColor = STAGES[0].bg;
    this.fallSpeed = STAGES[0].speed;
    this.spawnTimer = 0;
    this.spawnInterval = STAGES[0].interval;

    this.shieldTimer = 0;
    this.magnetTimer = 0;
    this.powerupCooldown = 4;

    this.obstacles = [];
    this.coins = [];
    this.powerups = [];
    this.stars = [];

    this.bgRect = this.add.rectangle(
      GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, this.currentBgColor
    );

    for (let i = 0; i < 40; i++) {
      const star = this.add.rectangle(
        Phaser.Math.Between(0, GAME_WIDTH),
        Phaser.Math.Between(0, GAME_HEIGHT),
        Phaser.Math.Between(1, 3),
        Phaser.Math.Between(2, 4),
        0xffffff,
        Phaser.Math.FloatBetween(0.2, 0.85)
      );
      star.speedFactor = Phaser.Math.FloatBetween(0.25, 0.7);
      this.stars.push(star);
    }

    for (let i = 0; i < 3; i++) {
      this.add.rectangle(LANE_X[i], GAME_HEIGHT / 2, 92, GAME_HEIGHT, 0xffffff, 0.045);
    }
    this.add.rectangle((LANE_X[0] + LANE_X[1]) / 2, GAME_HEIGHT / 2, 2, GAME_HEIGHT, 0xffffff, 0.12);
    this.add.rectangle((LANE_X[1] + LANE_X[2]) / 2, GAME_HEIGHT / 2, 2, GAME_HEIGHT, 0xffffff, 0.12);

    this.leftHint = this.add.text(24, PLAYER_Y, '◀', {
      fontFamily: 'Arial, sans-serif',
      fontSize: '26px',
      color: '#ffffff'
    }).setOrigin(0.5).setAlpha(0.2).setDepth(5).setVisible(false);

    this.rightHint = this.add.text(GAME_WIDTH - 24, PLAYER_Y, '▶', {
      fontFamily: 'Arial, sans-serif',
      fontSize: '26px',
      color: '#ffffff'
    }).setOrigin(0.5).setAlpha(0.2).setDepth(5).setVisible(false);

    this.magnetAura = this.add.circle(LANE_X[this.currentLane], PLAYER_Y, 48, 0xd946ef, 0.12);
    this.magnetAura.setStrokeStyle(3, 0xf0abfc, 0.85);
    this.magnetAura.setVisible(false).setDepth(3);

    this.shieldAura = this.add.circle(LANE_X[this.currentLane], PLAYER_Y, 38, 0x38bdf8, 0.22);
    this.shieldAura.setStrokeStyle(3, 0xbae6fd, 0.95);
    this.shieldAura.setVisible(false).setDepth(4);

    this.player = this.add.image(LANE_X[this.currentLane], PLAYER_Y, 'player').setDepth(6);

    this.scoreText = this.add.text(GAME_WIDTH / 2, 42, '0', {
      fontFamily: 'Arial, sans-serif',
      fontSize: '46px',
      fontStyle: 'bold',
      color: '#ffffff'
    }).setOrigin(0.5).setDepth(10);

    this.infoText = this.add.text(GAME_WIDTH / 2, 82, `BEST: ${bestScore}  •  LV.1`, {
      fontFamily: 'Arial, sans-serif',
      fontSize: '16px',
      fontStyle: 'bold',
      color: '#cbd5e1'
    }).setOrigin(0.5).setDepth(10);

    this.comboText = this.add.text(GAME_WIDTH / 2, 110, '', {
      fontFamily: 'Arial, sans-serif',
      fontSize: '20px',
      fontStyle: 'bold',
      color: '#facc15',
      stroke: '#000000',
      strokeThickness: 3
    }).setOrigin(0.5).setDepth(10).setVisible(false);

    this.shieldIconLabel = this.add.text(GAME_WIDTH / 2 - BAR_WIDTH / 2 - 34, 138, 'SHIELD', {
      fontFamily: 'Arial, sans-serif', fontSize: '11px', fontStyle: 'bold', color: '#7dd3fc'
    }).setOrigin(0.5).setDepth(10).setVisible(false);
    this.shieldBarBg = this.add.rectangle(GAME_WIDTH / 2 + 12, 138, BAR_WIDTH, 10, 0x0f172a, 0.8)
      .setStrokeStyle(1, 0x38bdf8, 0.7).setDepth(10).setVisible(false);
    this.shieldBarFill = this.add.rectangle(GAME_WIDTH / 2 + 12 - BAR_WIDTH / 2, 138, BAR_WIDTH, 8, 0x38bdf8)
      .setOrigin(0, 0.5).setDepth(10).setVisible(false);

    this.magnetIconLabel = this.add.text(GAME_WIDTH / 2 - BAR_WIDTH / 2 - 34, 158, 'MAGNET', {
      fontFamily: 'Arial, sans-serif', fontSize: '11px', fontStyle: 'bold', color: '#f0abfc'
    }).setOrigin(0.5).setDepth(10).setVisible(false);
    this.magnetBarBg = this.add.rectangle(GAME_WIDTH / 2 + 12, 158, BAR_WIDTH, 10, 0x0f172a, 0.8)
      .setStrokeStyle(1, 0xd946ef, 0.7).setDepth(10).setVisible(false);
    this.magnetBarFill = this.add.rectangle(GAME_WIDTH / 2 + 12 - BAR_WIDTH / 2, 158, BAR_WIDTH, 8, 0xd946ef)
      .setOrigin(0, 0.5).setDepth(10).setVisible(false);

    this.titleText = this.add.text(GAME_WIDTH / 2, 225, GAME_TITLE, {
      fontFamily: 'Arial, sans-serif',
      fontSize: '48px',
      fontStyle: 'bold',
      color: '#f8fafc',
      align: 'center'
    }).setOrigin(0.5).setDepth(10);

    this.hintSubText = this.add.text(GAME_WIDTH / 2, 305, '◀  TAP LEFT / RIGHT  ▶', {
      fontFamily: 'Arial, sans-serif',
      fontSize: '14px',
      fontStyle: 'bold',
      color: '#94a3b8'
    }).setOrigin(0.5).setDepth(10);

    this.playBtn = this.createButton(
      GAME_WIDTH / 2, 368, 200, 62, 'PLAY', 0x0ea5e9, 0xbae6fd,
      () => this.startGame()
    ).setDepth(10);

    this.retryBtn = this.createButton(
      GAME_WIDTH / 2, 368, 200, 62, 'RETRY', 0xf43f5e, 0xfda4af,
      () => this.retryGame()
    ).setDepth(10).setVisible(false);

    this.soundBtn = this.createButton(
      GAME_WIDTH / 2, 598, 138, 36,
      isMuted ? 'SOUND: OFF' : 'SOUND: ON',
      0x334155, 0x94a3b8,
      () => this.toggleSound(),
      14
    ).setDepth(10);

    this.input.on('pointerdown', (pointer, currentlyOver) => {
      if (currentlyOver.length > 0) return;
      if (this.state !== 'PLAYING') return;
      const dir = pointer.x < GAME_WIDTH / 2 ? -1 : 1;
      this.movePlayer(dir);
    });

    this.input.keyboard.on('keydown-LEFT', () => this.movePlayer(-1));
    this.input.keyboard.on('keydown-A', () => this.movePlayer(-1));
    this.input.keyboard.on('keydown-RIGHT', () => this.movePlayer(1));
    this.input.keyboard.on('keydown-D', () => this.movePlayer(1));
    this.input.keyboard.on('keydown-SPACE', () => {
      if (this.state === 'TITLE') this.startGame();
      else if (this.state === 'GAMEOVER') this.retryGame();
    });

    if (data && data.autoStart) {
      this.startGame();
    }
  }

  createButton(x, y, width, height, text, fillColor, strokeColor, onClick, fontSize = 26) {
    const radius = height >= 50 ? 16 : 12;
    const bg = this.add.graphics();
    bg.fillStyle(0x000000, 0.35);
    bg.fillRoundedRect(-width / 2, -height / 2 + 5, width, height, radius);
    bg.fillStyle(fillColor, 1);
    bg.fillRoundedRect(-width / 2, -height / 2, width, height, radius);
    bg.fillStyle(0xffffff, 0.14);
    bg.fillRoundedRect(-width / 2 + 4, -height / 2 + 3, width - 8, height * 0.42, radius * 0.7);
    bg.lineStyle(3, strokeColor, 1);
    bg.strokeRoundedRect(-width / 2, -height / 2, width, height, radius);

    const label = this.add.text(0, 0, text, {
      fontFamily: 'Arial, sans-serif',
      fontSize: `${fontSize}px`,
      fontStyle: 'bold',
      color: '#ffffff'
    }).setOrigin(0.5);

    const container = this.add.container(x, y, [bg, label]);
    container.label = label;
    container.setSize(width, height);
    container.setInteractive({ useHandCursor: true });

    container.on('pointerover', () => {
      this.tweens.add({ targets: container, scale: 1.05, duration: 80 });
    });
    container.on('pointerout', () => {
      this.tweens.add({ targets: container, scale: 1.0, duration: 80 });
    });
    container.on('pointerdown', () => container.setScale(0.95));
    container.on('pointerup', () => {
      container.setScale(1.0);
      onClick();
    });

    return container;
  }

  createFallbackTextures() {
    if (!this.textures.exists('player')) {
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      g.fillStyle(0x38bdf8, 1);
      g.fillTriangle(26, 2, 6, 48, 46, 48);
      g.fillStyle(0xe0f2fe, 1);
      g.fillCircle(26, 26, 7);
      g.fillStyle(0xf97316, 1);
      g.fillTriangle(16, 48, 36, 48, 26, 58);
      g.generateTexture('player', 52, 60);
      g.destroy();
    }
    if (!this.textures.exists('obstacle')) {
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      g.fillStyle(0xf43f5e, 1);
      g.fillRoundedRect(4, 4, 56, 36, 12);
      g.lineStyle(3, 0xfda4af, 1);
      g.strokeRoundedRect(4, 4, 56, 36, 12);
      g.fillStyle(0xbe123c, 1);
      g.fillCircle(20, 18, 6);
      g.fillCircle(42, 26, 5);
      g.generateTexture('obstacle', 64, 44);
      g.destroy();
    }
    if (!this.textures.exists('coin')) {
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      g.fillStyle(0xfacc15, 1);
      g.fillCircle(18, 18, 16);
      g.lineStyle(3, 0xfef08a, 1);
      g.strokeCircle(18, 18, 16);
      g.fillStyle(0xca8a04, 1);
      g.fillRect(15, 10, 6, 16);
      g.generateTexture('coin', 36, 36);
      g.destroy();
    }
    if (!this.textures.exists('shield')) {
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      g.fillStyle(0x0284c7, 0.35);
      g.fillCircle(20, 20, 19);
      g.fillStyle(0x38bdf8, 1);
      g.fillPoints([
        { x: 20, y: 5 },
        { x: 33, y: 10 },
        { x: 30, y: 26 },
        { x: 20, y: 35 },
        { x: 10, y: 26 },
        { x: 7,  y: 10 }
      ], true);
      g.lineStyle(2.5, 0xe0f2fe, 1);
      g.strokePoints([
        { x: 20, y: 5 },
        { x: 33, y: 10 },
        { x: 30, y: 26 },
        { x: 20, y: 35 },
        { x: 10, y: 26 },
        { x: 7,  y: 10 }
      ], true);
      g.generateTexture('shield', 40, 40);
      g.destroy();
    }
    if (!this.textures.exists('magnet')) {
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      g.fillStyle(0xa21caf, 0.35);
      g.fillCircle(20, 20, 19);
      g.lineStyle(7, 0xe879f9, 1);
      g.beginPath();
      g.arc(20, 20, 10, 0, Math.PI, false);
      g.strokePath();
      g.fillStyle(0xe879f9, 1);
      g.fillRect(6.5, 10, 7, 11);
      g.fillRect(26.5, 10, 7, 11);
      g.fillStyle(0xf8fafc, 1);
      g.fillRect(6.5, 9, 7, 5);
      g.fillRect(26.5, 9, 7, 5);
      g.generateTexture('magnet', 40, 40);
      g.destroy();
    }
  }

  startGame() {
    if (this.state !== 'TITLE') return;
    this.state = 'PLAYING';
    this.titleText.setVisible(false);
    this.hintSubText.setVisible(false);
    this.playBtn.setVisible(false);
    this.leftHint.setVisible(true);
    this.rightHint.setVisible(true);

    playSound('move');
    if (this.bgm) {
      this.bgm.setVolume(0.3);
      if (!this.bgm.isPlaying) {
        this.bgm.play();
      }
    }
    this.spawnWave();
  }

  retryGame() {
    if (this.state !== 'GAMEOVER' || !this.canRetry) return;
    this.scene.restart({ autoStart: true });
  }

  toggleSound() {
    isMuted = !isMuted;
    this.sound.setMute(isMuted);
    this.soundBtn.label.setText(isMuted ? 'SOUND: OFF' : 'SOUND: ON');
  }

  movePlayer(dir) {
    if (this.state !== 'PLAYING') return;

    const hintTarget = dir < 0 ? this.leftHint : this.rightHint;
    this.tweens.killTweensOf(hintTarget);
    hintTarget.setAlpha(0.75);
    this.tweens.add({ targets: hintTarget, alpha: 0.2, duration: 220 });

    const nextLane = Phaser.Math.Clamp(this.currentLane + dir, 0, 2);
    if (nextLane === this.currentLane) return;

    this.currentLane = nextLane;
    playSound('move');

    this.tweens.killTweensOf(this.player);
    this.tweens.add({
      targets: this.player,
      x: LANE_X[this.currentLane],
      angle: dir * 16,
      duration: 65,
      ease: 'Power2',
      onComplete: () => {
        this.tweens.add({ targets: this.player, angle: 0, duration: 55 });
      }
    });
  }

  getComboMultiplier() {
    if (this.combo >= 10) return 5;
    if (this.combo >= 7) return 4;
    if (this.combo >= 5) return 3;
    if (this.combo >= 3) return 2;
    return 1;
  }

  updateComboUI() {
    if (this.combo >= 2) {
      const mult = this.getComboMultiplier();
      this.comboText.setText(`COMBO ${this.combo}  ×${mult}`);
      this.comboText.setColor(
        mult >= 5 ? '#f43f5e' : mult >= 4 ? '#f97316' : mult >= 3 ? '#38bdf8' : '#facc15'
      );
      this.comboText.setVisible(true);
      this.tweens.killTweensOf(this.comboText);
      this.comboText.setScale(1.25);
      this.tweens.add({ targets: this.comboText, scale: 1.0, duration: 120 });
    } else {
      this.comboText.setVisible(false);
    }
  }

  checkStageUp() {
    let targetIndex = 0;
    for (let i = STAGES.length - 1; i >= 0; i--) {
      if (this.score >= STAGES[i].score) {
        targetIndex = i;
        break;
      }
    }

    if (targetIndex > this.stageIndex) {
      this.stageIndex = targetIndex;
      const stage = STAGES[targetIndex];
      this.fallSpeed = stage.speed;
      this.spawnInterval = stage.interval;
      this.updateInfoText();

      const startColor = Phaser.Display.Color.ValueToColor(this.currentBgColor);
      const endColor = Phaser.Display.Color.ValueToColor(stage.bg);
      this.currentBgColor = stage.bg;
      this.tweens.addCounter({
        from: 0,
        to: 100,
        duration: 1000,
        onUpdate: (tween) => {
          const c = Phaser.Display.Color.Interpolate.ColorWithColor(
            startColor, endColor, 100, tween.getValue()
          );
          this.bgRect.setFillStyle(Phaser.Display.Color.GetColor(c.r, c.g, c.b));
        }
      });

      playSound('levelup');
      this.showBanner(`LV.${stage.level}  SPEED UP!`, '#38bdf8');
    }
  }

  updateInfoText() {
    const lv = STAGES[this.stageIndex].level;
    this.infoText.setText(`BEST: ${bestScore}  •  LV.${lv}`);
  }

  showFloatingText(x, y, text, color = '#facc15', fontSize = 20) {
    const txt = this.add.text(x, y, text, {
      fontFamily: 'Arial, sans-serif',
      fontSize: `${fontSize}px`,
      fontStyle: 'bold',
      color,
      stroke: '#000000',
      strokeThickness: 3
    }).setOrigin(0.5).setDepth(12);

    this.tweens.add({
      targets: txt,
      y: y - 48,
      alpha: 0,
      duration: 620,
      ease: 'Power2',
      onComplete: () => txt.destroy()
    });
  }

  showBanner(text, color) {
    const banner = this.add.text(GAME_WIDTH / 2, 260, text, {
      fontFamily: 'Arial, sans-serif',
      fontSize: '30px',
      fontStyle: 'bold',
      color,
      stroke: '#000000',
      strokeThickness: 4
    }).setOrigin(0.5).setDepth(15).setScale(0.7);

    this.tweens.add({
      targets: banner,
      scale: 1.05,
      alpha: { from: 1, to: 0 },
      y: 230,
      duration: 1200,
      ease: 'Power2',
      onComplete: () => banner.destroy()
    });
  }

  spawnWave() {
    const stage = STAGES[this.stageIndex];
    const lanes = [0, 1, 2];
    Phaser.Utils.Array.Shuffle(lanes);

    const obsCount = Phaser.Math.Between(1, 100) <= stage.twoObsChance ? 2 : 1;
    for (let i = 0; i < obsCount; i++) {
      const lane = lanes[i];
      const obs = this.add.image(LANE_X[lane], -30, 'obstacle').setDepth(2);
      obs.lane = lane;
      obs.passed = false;
      this.obstacles.push(obs);
    }

    const openLanes = lanes.slice(obsCount);
    const pickLane = openLanes[0];

    this.powerupCooldown -= 1;
    if (this.powerupCooldown <= 0 && Phaser.Math.Between(1, 100) <= 32) {
      const type = Phaser.Math.Between(0, 1) === 0 ? 'shield' : 'magnet';
      const item = this.add.image(LANE_X[pickLane], -30, type).setDepth(3);
      item.powerType = type;
      this.tweens.add({
        targets: item,
        scale: 1.14,
        duration: 280,
        yoyo: true,
        repeat: -1
      });
      this.powerups.push(item);
      this.powerupCooldown = 8;
    } else if (Phaser.Math.Between(1, 100) <= 75) {
      const coinCount = Phaser.Math.Between(1, 100) <= 30 ? Phaser.Math.Between(2, 3) : 1;
      for (let c = 0; c < coinCount; c++) {
        const coin = this.add.image(LANE_X[pickLane], -30 - c * 52, 'coin').setDepth(3);
        this.coins.push(coin);
      }
      if (coinCount >= 3) {
        this.spawnTimer -= 260;
      }
    }
  }

  spawnBurst(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const p = this.add.rectangle(x, y, 6, 6, color).setDepth(8);
      const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
      const dist = Phaser.Math.Between(25, 78);
      this.tweens.add({
        targets: p,
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist,
        alpha: 0,
        scale: 0.2,
        duration: Phaser.Math.Between(240, 460),
        onComplete: () => p.destroy()
      });
    }
  }

  addScore(points) {
    this.score += points;
    this.scoreText.setText(String(this.score));
    this.tweens.killTweensOf(this.scoreText);
    this.scoreText.setScale(1.22);
    this.tweens.add({ targets: this.scoreText, scale: 1.0, duration: 100 });
    this.checkStageUp();
  }

  smashObstacle(obs) {
    playSound('smash');
    this.cameras.main.shake(120, 0.012);
    this.spawnBurst(obs.x, obs.y, 0x38bdf8, 12);
    this.spawnBurst(obs.x, obs.y, 0xf43f5e, 10);
    this.addScore(5);
    this.showFloatingText(obs.x, obs.y - 10, 'SMASH! +5', '#7dd3fc', 19);
    obs.destroy();
  }

  updatePowerupEffects(delta, time) {
    if (this.shieldTimer > 0) {
      this.shieldTimer = Math.max(0, this.shieldTimer - delta);
      const ratio = this.shieldTimer / SHIELD_DURATION;
      this.shieldAura.setPosition(this.player.x, PLAYER_Y);
      this.shieldAura.setScale(0.96 + Math.sin(time * 0.012) * 0.05);
      const blink = this.shieldTimer < 2000 ? Math.floor(time / 120) % 2 === 0 : true;
      this.shieldAura.setVisible(this.state === 'PLAYING' && blink);

      this.shieldIconLabel.setVisible(true);
      this.shieldBarBg.setVisible(true);
      this.shieldBarFill.setVisible(true).setScale(ratio, 1);
    } else {
      this.shieldAura.setVisible(false);
      this.shieldIconLabel.setVisible(false);
      this.shieldBarBg.setVisible(false);
      this.shieldBarFill.setVisible(false);
    }

    if (this.magnetTimer > 0) {
      this.magnetTimer = Math.max(0, this.magnetTimer - delta);
      const ratio = this.magnetTimer / MAGNET_DURATION;
      this.magnetAura.setPosition(this.player.x, PLAYER_Y);
      this.magnetAura.setScale(0.9 + Math.sin(time * 0.01) * 0.08);
      const blink = this.magnetTimer < 2000 ? Math.floor(time / 120) % 2 === 0 : true;
      this.magnetAura.setVisible(this.state === 'PLAYING' && blink);

      this.magnetIconLabel.setVisible(true);
      this.magnetBarBg.setVisible(true);
      this.magnetBarFill.setVisible(true).setScale(ratio, 1);
    } else {
      this.magnetAura.setVisible(false);
      this.magnetIconLabel.setVisible(false);
      this.magnetBarBg.setVisible(false);
      this.magnetBarFill.setVisible(false);
    }
  }

  update(time, delta) {
    const dt = delta / 1000;

    const bgSpeed = this.state === 'PLAYING' ? this.fallSpeed : 80;
    const starStretch = this.state === 'PLAYING' ? 1 + (this.fallSpeed - 310) / 140 : 1;
    for (const star of this.stars) {
      star.y += bgSpeed * star.speedFactor * dt;
      star.setScale(1, starStretch);
      if (star.y > GAME_HEIGHT) {
        star.y = -10;
        star.x = Phaser.Math.Between(0, GAME_WIDTH);
      }
    }

    if (this.state !== 'PLAYING') return;

    this.updatePowerupEffects(delta, time);

    this.spawnTimer += delta;
    if (this.spawnTimer >= this.spawnInterval) {
      this.spawnTimer = 0;
      this.spawnWave();
    }

    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const obs = this.obstacles[i];
      obs.y += this.fallSpeed * dt;

      if (Math.abs(obs.x - this.player.x) < 42 && Math.abs(obs.y - PLAYER_Y) < 38) {
        if (this.shieldTimer > 0) {
          this.smashObstacle(obs);
          this.obstacles.splice(i, 1);
          continue;
        }
        this.triggerGameOver();
        return;
      }

      if (!obs.passed && obs.y > PLAYER_Y + 45) {
        obs.passed = true;
        this.addScore(1);
        const stage = STAGES[this.stageIndex];
        this.fallSpeed = Math.min(stage.speed + 55, this.fallSpeed + 3);
      }

      if (obs.y > GAME_HEIGHT + 50) {
        obs.destroy();
        this.obstacles.splice(i, 1);
      }
    }

    for (let i = this.powerups.length - 1; i >= 0; i--) {
      const item = this.powerups[i];
      item.y += this.fallSpeed * dt;

      if (Phaser.Math.Distance.Between(item.x, item.y, this.player.x, PLAYER_Y) < 44) {
        playSound('powerup');
        if (item.powerType === 'shield') {
          this.shieldTimer = SHIELD_DURATION;
          this.spawnBurst(item.x, item.y, 0x38bdf8, 12);
          this.showFloatingText(item.x, item.y, 'SHIELD!', '#7dd3fc', 22);
        } else {
          this.magnetTimer = MAGNET_DURATION;
          this.spawnBurst(item.x, item.y, 0xe879f9, 12);
          this.showFloatingText(item.x, item.y, 'MAGNET!', '#f0abfc', 22);
        }
        item.destroy();
        this.powerups.splice(i, 1);
        continue;
      }

      if (item.y > GAME_HEIGHT + 50) {
        item.destroy();
        this.powerups.splice(i, 1);
      }
    }

    for (let i = this.coins.length - 1; i >= 0; i--) {
      const coin = this.coins[i];

      if (this.magnetTimer > 0 && coin.y > -40 && coin.y < PLAYER_Y + 90) {
        const angle = Phaser.Math.Angle.Between(coin.x, coin.y, this.player.x, PLAYER_Y);
        const pullSpeed = Math.max(680, this.fallSpeed + 340);
        coin.x += Math.cos(angle) * pullSpeed * dt;
        coin.y += Math.sin(angle) * pullSpeed * dt;
      } else {
        coin.y += this.fallSpeed * dt;
      }

      if (Phaser.Math.Distance.Between(coin.x, coin.y, this.player.x, PLAYER_Y) < 46) {
        this.combo += 1;
        if (this.combo > this.maxCombo) this.maxCombo = this.combo;
        const mult = this.getComboMultiplier();
        const pts = 3 * mult;

        const rate = Math.min(1.45, 1 + (this.combo - 1) * 0.05);
        if (this.cache.audio.exists('coinSe')) {
          this.sound.play('coinSe', { volume: 0.85, rate });
        } else {
          playSound('coin', rate);
        }

        this.addScore(pts);
        this.updateComboUI();
        this.spawnBurst(coin.x, coin.y, 0xfacc15, 8);

        const label = mult >= 2 ? `+${pts} (×${mult})` : `+${pts}`;
        this.showFloatingText(coin.x, coin.y - 10, label, mult >= 2 ? '#fef08a' : '#facc15', mult >= 2 ? 22 : 18);

        coin.destroy();
        this.coins.splice(i, 1);
        continue;
      }

      if (coin.y > GAME_HEIGHT + 30) {
        if (this.combo >= 2) {
          this.combo = 0;
          this.updateComboUI();
        } else {
          this.combo = 0;
        }
        coin.destroy();
        this.coins.splice(i, 1);
      }
    }
  }

  triggerGameOver() {
    this.state = 'GAMEOVER';
    this.shieldTimer = 0;
    this.magnetTimer = 0;
    this.shieldAura.setVisible(false);
    this.magnetAura.setVisible(false);
    this.shieldIconLabel.setVisible(false);
    this.shieldBarBg.setVisible(false);
    this.shieldBarFill.setVisible(false);
    this.magnetIconLabel.setVisible(false);
    this.magnetBarBg.setVisible(false);
    this.magnetBarFill.setVisible(false);
    this.leftHint.setVisible(false);
    this.rightHint.setVisible(false);

    if (this.cache.audio.exists('hitSe')) {
      this.sound.play('hitSe', { volume: 0.9 });
    } else {
      playSound('hit');
    }

    if (this.bgm) {
      this.bgm.setVolume(0.1);
    }

    this.cameras.main.shake(220, 0.02);
    this.spawnBurst(this.player.x, this.player.y, 0x38bdf8, 16);
    this.spawnBurst(this.player.x, this.player.y, 0xf43f5e, 12);
    this.player.setVisible(false);

    if (this.score > bestScore) {
      bestScore = this.score;
    }
    this.updateInfoText();

    this.titleText.setText('GAME OVER');
    this.titleText.setColor('#f43f5e');
    this.titleText.setVisible(true);

    if (this.maxCombo >= 2) {
      this.hintSubText.setText(`MAX COMBO: ${this.maxCombo}`);
      this.hintSubText.setColor('#facc15');
      this.hintSubText.setVisible(true);
    }

    this.time.delayedCall(300, () => {
      this.canRetry = true;
      this.retryBtn.setVisible(true);
    });
  }
}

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
  if (!scene || !scene.sys || !scene.sys.isActive() || scene.state !== 'PLAYING') return;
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
  if (root && window.visualViewport && window.visualViewport.width > 0 && window.visualViewport.height > 0) {
    root.style.width = `${Math.floor(window.visualViewport.width)}px`;
    root.style.height = `${Math.floor(window.visualViewport.height)}px`;
    root.style.top = `${Math.floor(window.visualViewport.offsetTop)}px`;
    root.style.left = `${Math.floor(window.visualViewport.offsetLeft)}px`;
  }
  if (game && game.isBooted && game.scale) {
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