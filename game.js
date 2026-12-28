// Time Freeze Kart — All-in-one Phase 1 build (game.js)

// ============================================================
// 1. Configuration
// ============================================================
const CONFIG = {
  WIDTH: 1280,
  HEIGHT: 720,

  // Track geometry (stadium / rounded rectangle loop with generous width)
  TRACK: {
    CENTER_X: 640,
    CENTER_Y: 360,
    STRAIGHT_HALF_LEN: 260,
    OUTER_RADIUS: 270,
    INNER_RADIUS: 130,
    CURB_WIDTH: 14,
    START_X: 640,
    START_Y: 560, // Bottom straight
  },

  // Player kart physics
  KART: {
    WIDTH: 44,
    HEIGHT: 26,
    MAX_SPEED: 380,
    MAX_REVERSE: -140,
    ACCEL: 420,
    BRAKE: 520,
    FRICTION: 180,
    OFFROAD_DRAG: 420,
    TURN_SPEED: 3.1, // radians/sec at full grip
    MIN_TURN_SPEED_FACTOR: 0.35,
  },

  // Time Freeze ability (wired into Phase 1 player state & visuals)
  TIME_FREEZE: {
    MAX_ENERGY: 100,
    DRAIN_RATE: 32,   // per second while active
    REGEN_RATE: 14,   // per second while inactive
    MIN_TO_ACTIVATE: 15,
    TIME_SCALE: 0.2,  // world slows down to 20%, player stays crisp
  },

  COLORS: {
    BG_GRASS: '#1b3b2f',
    BG_GRASS_ALT: '#173328',
    ASPHALT: '#2b303a',
    ASPHALT_EDGE: '#1f232b',
    CURB_A: '#e63946',
    CURB_B: '#f1faee',
    CENTER_LINE: 'rgba(241, 250, 238, 0.38)',
    START_A: '#f8fafc',
    START_B: '#111827',
    PLAYER_BODY: '#00d4ff',
    PLAYER_ACCENT: '#0b2545',
    PLAYER_HELMET: '#ffd166',
    FREEZE_TINT: 'rgba(56, 189, 248, 0.22)',
  },
};

// ============================================================
// 2. Input Manager
// ============================================================
class InputManager {
  constructor() {
    this.keys = new Set();
    this.pressedOnce = new Set();

    this._onKeyDown = (e) => {
      const code = e.code;
      if (
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'Space'
      ) {
        e.preventDefault();
      }
      if (!this.keys.has(code)) {
        this.pressedOnce.add(code);
      }
      this.keys.add(code);
    };

    this._onKeyUp = (e) => {
      this.keys.delete(e.code);
    };

    this._onBlur = () => {
      this.keys.clear();
      this.pressedOnce.clear();
    };

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
  }

  isDown(code) {
    return this.keys.has(code);
  }

  wasPressed(code) {
    return this.pressedOnce.has(code);
  }

  endFrame() {
    this.pressedOnce.clear();
  }

  get throttle() {
    return (this.isDown('ArrowUp') || this.isDown('KeyW') ? 1 : 0) -
           (this.isDown('ArrowDown') || this.isDown('KeyS') ? 1 : 0);
  }

  get steer() {
    return (this.isDown('ArrowRight') || this.isDown('KeyD') ? 1 : 0) -
           (this.isDown('ArrowLeft') || this.isDown('KeyA') ? 1 : 0);
  }

  get freezeHeld() {
    return this.isDown('Space');
  }

  destroy() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
  }
}

// ============================================================
// 3. Track
// ============================================================
class Track {
  constructor() {
    const t = CONFIG.TRACK;
    this.cx = t.CENTER_X;
    this.cy = t.CENTER_Y;
    this.halfLen = t.STRAIGHT_HALF_LEN;
    this.outerR = t.OUTER_RADIUS;
    this.innerR = t.INNER_RADIUS;
    this.curbW = t.CURB_WIDTH;
  }

  distanceFromCenterline(x, y) {
    const clampedX = Math.max(this.cx - this.halfLen, Math.min(this.cx + this.halfLen, x));
    const dx = x - clampedX;
    const dy = y - this.cy;
    return Math.hypot(dx, dy);
  }

  isOnAsphalt(x, y) {
    const d = this.distanceFromCenterline(x, y);
    return d >= this.innerR && d <= this.outerR;
  }

  clampToWorld(entity, margin = 24) {
    entity.x = Math.max(margin, Math.min(CONFIG.WIDTH - margin, entity.x));
    entity.y = Math.max(margin, Math.min(CONFIG.HEIGHT - margin, entity.y));
  }

  traceStadium(ctx, radius) {
    const leftX = this.cx - this.halfLen;
    const rightX = this.cx + this.halfLen;
    ctx.beginPath();
    ctx.arc(rightX, this.cy, radius, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(leftX, this.cy + radius);
    ctx.arc(leftX, this.cy, radius, Math.PI / 2, (Math.PI * 3) / 2);
    ctx.closePath();
  }

  draw(ctx) {
    const c = CONFIG.COLORS;

    // 1. Background grass stripes
    ctx.fillStyle = c.BG_GRASS;
    ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
    ctx.fillStyle = c.BG_GRASS_ALT;
    for (let x = 0; x < CONFIG.WIDTH; x += 64) {
      ctx.fillRect(x, 0, 32, CONFIG.HEIGHT);
    }

    // 2. Outer curb
    ctx.save();
    this.traceStadium(ctx, this.outerR + this.curbW * 0.5);
    ctx.strokeStyle = c.CURB_B;
    ctx.lineWidth = this.curbW;
    ctx.stroke();
    ctx.setLineDash([28, 28]);
    ctx.strokeStyle = c.CURB_A;
    ctx.stroke();
    ctx.restore();

    // 3. Asphalt road surface
    this.traceStadium(ctx, this.outerR);
    ctx.fillStyle = c.ASPHALT;
    ctx.fill();
    ctx.strokeStyle = c.ASPHALT_EDGE;
    ctx.lineWidth = 4;
    ctx.stroke();

    // 4. Inner curb
    ctx.save();
    this.traceStadium(ctx, this.innerR - this.curbW * 0.5);
    ctx.strokeStyle = c.CURB_B;
    ctx.lineWidth = this.curbW;
    ctx.stroke();
    ctx.setLineDash([22, 22]);
    ctx.strokeStyle = c.CURB_A;
    ctx.stroke();
    ctx.restore();

    // 5. Inner grass island
    this.traceStadium(ctx, this.innerR);
    ctx.fillStyle = c.BG_GRASS;
    ctx.fill();
    ctx.strokeStyle = c.ASPHALT_EDGE;
    ctx.lineWidth = 4;
    ctx.stroke();

    // 6. Center dashed racing line
    ctx.save();
    const midR = (this.outerR + this.innerR) / 2;
    this.traceStadium(ctx, midR);
    ctx.setLineDash([24, 24]);
    ctx.strokeStyle = c.CENTER_LINE;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();

    // 7. Start / Finish checkered line
    const startX = CONFIG.TRACK.START_X;
    const topY = this.cy + this.innerR;
    const roadH = this.outerR - this.innerR;
    const rows = 10;
    const cols = 2;
    const cellW = 14;
    const cellH = roadH / rows;
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        ctx.fillStyle = (r + col) % 2 === 0 ? c.START_A : c.START_B;
        ctx.fillRect(startX - cellW + col * cellW, topY + r * cellH, cellW, cellH);
      }
    }
  }
}

// ============================================================
// 4. Player Kart
// ============================================================
class PlayerKart {
  constructor() {
    this.reset();
  }

  reset() {
    this.x = CONFIG.TRACK.START_X - 36;
    this.y = CONFIG.TRACK.START_Y;
    this.angle = 0;
    this.speed = 0;
    this.onRoad = true;
    this.isFrozenActive = false;
    this.freezeEnergy = CONFIG.TIME_FREEZE.MAX_ENERGY;
    this.steerVisual = 0;
    this.trail = [];
  }

  update(dt, input, track) {
    const k = CONFIG.KART;
    const tf = CONFIG.TIME_FREEZE;

    this.onRoad = track.isOnAsphalt(this.x, this.y);

    const wantsFreeze = input.freezeHeld;
    if (
      wantsFreeze &&
      ((this.isFrozenActive && this.freezeEnergy > 0) ||
        (!this.isFrozenActive && this.freezeEnergy >= tf.MIN_TO_ACTIVATE))
    ) {
      this.isFrozenActive = true;
      this.freezeEnergy = Math.max(0, this.freezeEnergy - tf.DRAIN_RATE * dt);
      if (this.freezeEnergy <= 0) {
        this.isFrozenActive = false;
      }
    } else {
      this.isFrozenActive = false;
      this.freezeEnergy = Math.min(tf.MAX_ENERGY, this.freezeEnergy + tf.REGEN_RATE * dt);
    }

    const throttle = input.throttle;
    if (throttle > 0) {
      this.speed += k.ACCEL * throttle * dt;
    } else if (throttle < 0) {
      this.speed += k.BRAKE * throttle * dt;
    } else {
      if (this.speed > 0) {
        this.speed = Math.max(0, this.speed - k.FRICTION * dt);
      } else if (this.speed < 0) {
        this.speed = Math.min(0, this.speed + k.FRICTION * dt);
      }
    }

    const maxSpeed = this.onRoad ? k.MAX_SPEED : k.MAX_SPEED * 0.58;
    if (!this.onRoad && Math.abs(this.speed) > maxSpeed) {
      const sign = Math.sign(this.speed);
      this.speed -= sign * k.OFFROAD_DRAG * dt;
    }

    this.speed = Math.max(k.MAX_REVERSE, Math.min(maxSpeed, this.speed));

    const steer = input.steer;
    this.steerVisual = steer;
    if (Math.abs(this.speed) > 8) {
      const speedRatio = Math.min(1, Math.abs(this.speed) / (k.MAX_SPEED * 0.5));
      const turnFactor = k.MIN_TURN_SPEED_FACTOR + (1 - k.MIN_TURN_SPEED_FACTOR) * speedRatio;
      const dir = this.speed >= 0 ? 1 : -1;
      this.angle += steer * k.TURN_SPEED * turnFactor * dir * dt;
    }

    this.x += Math.cos(this.angle) * this.speed * dt;
    this.y += Math.sin(this.angle) * this.speed * dt;

    track.clampToWorld(this, 26);

    if (this.isFrozenActive && Math.abs(this.speed) > 40) {
      this.trail.push({ x: this.x, y: this.y, angle: this.angle, alpha: 0.45 });
      if (this.trail.length > 8) this.trail.shift();
    }
    for (let i = this.trail.length - 1; i >= 0; i--) {
      this.trail[i].alpha -= dt * 1.4;
      if (this.trail[i].alpha <= 0) this.trail.splice(i, 1);
    }
  }

  getSpeedKmh() {
    return Math.round(Math.abs(this.speed) * 0.42);
  }

  draw(ctx) {
    const c = CONFIG.COLORS;
    const w = CONFIG.KART.WIDTH;
    const h = CONFIG.KART.HEIGHT;

    for (const ghost of this.trail) {
      ctx.save();
      ctx.translate(ghost.x, ghost.y);
      ctx.rotate(ghost.angle);
      ctx.globalAlpha = ghost.alpha;
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.roundRect(-w / 2, -h / 2, w, h, 7);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.roundRect(-w / 2 + 2, -h / 2 + 4, w, h, 7);
    ctx.fill();

    // Wheels
    ctx.fillStyle = '#0f172a';
    const wheelW = 11;
    const wheelH = 5;
    ctx.fillRect(-w / 2 + 4, -h / 2 - 2, wheelW, wheelH);
    ctx.fillRect(-w / 2 + 4, h / 2 - 3, wheelW, wheelH);
    for (const wy of [-h / 2 - 2, h / 2 - 3]) {
      ctx.save();
      ctx.translate(w / 2 - 11, wy + wheelH / 2);
      ctx.rotate(this.steerVisual * 0.35);
      ctx.fillRect(-wheelW / 2, -wheelH / 2, wheelW, wheelH);
      ctx.restore();
    }

    // Chassis body
    ctx.fillStyle = this.isFrozenActive ? '#7dd3fc' : c.PLAYER_BODY;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2 + 1, w, h - 2, 7);
    ctx.fill();

    // Racing stripe
    ctx.fillStyle = c.PLAYER_ACCENT;
    ctx.fillRect(-w / 2 + 6, -4, w - 12, 8);

    // Rear spoiler
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-w / 2 - 2, -h / 2 + 2, 5, h - 4);

    // Driver helmet
    ctx.fillStyle = c.PLAYER_HELMET;
    ctx.beginPath();
    ctx.arc(-2, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(1.5, 0, 4, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.fill();

    // Front headlights
    ctx.fillStyle = 'rgba(255, 255, 224, 0.85)';
    ctx.fillRect(w / 2 - 3, -h / 2 + 4, 3, 5);
    ctx.fillRect(w / 2 - 3, h / 2 - 9, 3, 5);

    ctx.restore();
  }
}

// ============================================================
// 5. Renderer
// ============================================================
class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.canvas.width = CONFIG.WIDTH;
    this.canvas.height = CONFIG.HEIGHT;
  }

  render(track, player, worldTimeScale) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);

    track.draw(ctx);
    player.draw(ctx);

    if (worldTimeScale < 1) {
      ctx.save();
      ctx.fillStyle = CONFIG.COLORS.FREEZE_TINT;
      ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);

      const grad = ctx.createRadialGradient(
        CONFIG.WIDTH / 2,
        CONFIG.HEIGHT / 2,
        CONFIG.HEIGHT * 0.3,
        CONFIG.WIDTH / 2,
        CONFIG.HEIGHT / 2,
        CONFIG.WIDTH * 0.62
      );
      grad.addColorStop(0, 'rgba(56, 189, 248, 0)');
      grad.addColorStop(1, 'rgba(14, 165, 233, 0.45)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
      ctx.restore();
    }
  }
}

// ============================================================
// 6. Main Game Loop & State Machine
// ============================================================
const STATE = {
  MENU: 'menu',
  PLAYING: 'playing',
  PAUSED: 'paused',
};

class Game {
  constructor() {
    this.canvas = document.getElementById('gameCanvas');
    this.hud = document.getElementById('hud');
    this.startOverlay = document.getElementById('startOverlay');
    this.pauseOverlay = document.getElementById('pauseOverlay');
    this.speedValue = document.getElementById('speedValue');
    this.freezeFill = document.getElementById('freezeFill');
    this.freezeStatus = document.getElementById('freezeStatus');
    this.surfaceValue = document.getElementById('surfaceValue');

    this.input = new InputManager();
    this.track = new Track();
    this.player = new PlayerKart();
    this.renderer = new Renderer(this.canvas);

    this.state = STATE.MENU;
    this.worldTimeScale = 1;
    this.lastTime = 0;
    this.rafId = null;

    this._bindUI();
    this._loop = this._loop.bind(this);
  }

  _bindUI() {
    document.getElementById('startBtn').addEventListener('click', () => this.start());
    document.getElementById('resumeBtn').addEventListener('click', () => this.resume());
    document.getElementById('resetBtn').addEventListener('click', () => {
      this.player.reset();
      this.resume();
    });
  }

  start() {
    this.state = STATE.PLAYING;
    this.startOverlay.classList.add('hidden');
    this.pauseOverlay.classList.add('hidden');
    this.hud.classList.remove('hidden');
  }

  pause() {
    if (this.state !== STATE.PLAYING) return;
    this.state = STATE.PAUSED;
    this.pauseOverlay.classList.remove('hidden');
  }

  resume() {
    if (this.state !== STATE.PAUSED) return;
    this.state = STATE.PLAYING;
    this.pauseOverlay.classList.add('hidden');
  }

  update(dt) {
    if (this.state === STATE.MENU && this.input.wasPressed('Enter')) {
      this.start();
    } else if (this.state === STATE.PLAYING) {
      if (this.input.wasPressed('KeyP') || this.input.wasPressed('Escape')) {
        this.pause();
      } else if (this.input.wasPressed('KeyR')) {
        this.player.reset();
      } else {
        this.player.update(dt, this.input, this.track);
        this.worldTimeScale = this.player.isFrozenActive ? CONFIG.TIME_FREEZE.TIME_SCALE : 1;
      }
    } else if (this.state === STATE.PAUSED) {
      if (this.input.wasPressed('KeyP') || this.input.wasPressed('Escape')) {
        this.resume();
      }
    }

    this._updateHUD();
    this.input.endFrame();
  }

  _updateHUD() {
    if (this.state === STATE.MENU) return;

    this.speedValue.textContent = String(this.player.getSpeedKmh());

    const energyPct = Math.round(
      (this.player.freezeEnergy / CONFIG.TIME_FREEZE.MAX_ENERGY) * 100
    );
    this.freezeFill.style.width = `${energyPct}%`;

    if (this.player.isFrozenActive) {
      this.freezeStatus.textContent = 'ACTIVE';
      this.freezeStatus.classList.add('active');
    } else if (this.player.freezeEnergy >= CONFIG.TIME_FREEZE.MIN_TO_ACTIVATE) {
      this.freezeStatus.textContent = 'READY';
      this.freezeStatus.classList.remove('active');
    } else {
      this.freezeStatus.textContent = 'CHARGING';
      this.freezeStatus.classList.remove('active');
    }

    if (this.player.onRoad) {
      this.surfaceValue.textContent = 'TRACK';
      this.surfaceValue.className = 'hud-value surface-ok';
    } else {
      this.surfaceValue.textContent = 'GRASS';
      this.surfaceValue.className = 'hud-value surface-offroad';
    }
  }

  _loop(timestamp) {
    if (!this.lastTime) this.lastTime = timestamp;
    const rawDt = (timestamp - this.lastTime) / 1000;
    this.lastTime = timestamp;
    const dt = Math.min(rawDt, 0.05);

    this.update(dt);
    this.renderer.render(this.track, this.player, this.worldTimeScale);

    this.rafId = requestAnimationFrame(this._loop);
  }

  run() {
    this.renderer.render(this.track, this.player, this.worldTimeScale);
    this.rafId = requestAnimationFrame(this._loop);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  const game = new Game();
  game.run();
});
