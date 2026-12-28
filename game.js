// Time Freeze Kart — All-in-one Phase 1 build (game.js)

// ============================================================
// 1. Configuration
// ============================================================
const CONFIG = {
  WIDTH: 1280,
  HEIGHT: 720,

  // Track geometry (stadium / rounded rectangle loop with consistent narrow width)
  TRACK: {
    CENTER_X: 640,
    CENTER_Y: 360,
    STRAIGHT_HALF_LEN: 280,
    OUTER_RADIUS: 244,
    INNER_RADIUS: 160, // Consistent 84px road width (kart is 26px wide)
    CURB_WIDTH: 10,
    START_X: 640,
    START_Y: 562, // Centered on bottom straight: 360 + (244 + 160) / 2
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
    BG_GRASS: '#2f6e3f',
    BG_GRASS_ALT: '#286037',
    BG_GRASS_INFIELD: '#347845',
    ASPHALT: '#2b303a',
    ASPHALT_EDGE: '#1b1f26',
    LANE_EDGE: 'rgba(248, 250, 252, 0.78)',
    CURB_A: '#e63946',
    CURB_B: '#f1faee',
    CENTER_LINE: 'rgba(255, 255, 255, 0.55)',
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
// 3. Track & Environment Scenery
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
    this.roadWidth = this.outerR - this.innerR;

    this.trees = [];
    this.bushes = [];
    this.flowers = [];
    this._generateScenery();
  }

  // Deterministic pseudo-random helper so scenery is consistent every load
  _seeded(seed) {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  _generateScenery() {
    const rand = this._seeded(4207);

    // Outer & infield trees placed safely clear of the road and curbs
    const candidateCount = 120;
    for (let i = 0; i < candidateCount; i++) {
      const x = 40 + rand() * (CONFIG.WIDTH - 80);
      const y = 36 + rand() * (CONFIG.HEIGHT - 72);
      const d = this.distanceFromCenterline(x, y);
      const isOuter = d > this.outerR + 48;
      const isInfield = d < this.innerR - 46;
      if (!isOuter && !isInfield) continue;

      // Avoid the top grandstand area
      if (y < 98 && x > 440 && x < 840) continue;
      // Avoid the infield pond
      if (Math.hypot(x - 640, y - 360) < 76) continue;

      // Minimum spacing between trees
      const tooClose = this.trees.some((tr) => Math.hypot(tr.x - x, tr.y - y) < 54);
      if (tooClose) continue;

      this.trees.push({
        x,
        y,
        r: 18 + rand() * 14,
        shade: rand(),
        type: rand() > 0.35 ? 'round' : 'pine',
      });
    }

    // Small decorative bushes
    for (let i = 0; i < 42; i++) {
      const x = 30 + rand() * (CONFIG.WIDTH - 60);
      const y = 30 + rand() * (CONFIG.HEIGHT - 60);
      const d = this.distanceFromCenterline(x, y);
      if (d > this.innerR - 30 && d < this.outerR + 30) continue;
      if (Math.hypot(x - 640, y - 360) < 62) continue;
      if (y < 92 && x > 450 && x < 830) continue;
      this.bushes.push({ x, y, r: 6 + rand() * 6 });
    }

    // Wildflower speckles on the grass
    const flowerColors = ['#fef08a', '#f9a8d4', '#e0f2fe', '#fdba74'];
    for (let i = 0; i < 55; i++) {
      const x = 24 + rand() * (CONFIG.WIDTH - 48);
      const y = 24 + rand() * (CONFIG.HEIGHT - 48);
      const d = this.distanceFromCenterline(x, y);
      if (d > this.innerR - 20 && d < this.outerR + 20) continue;
      if (Math.hypot(x - 640, y - 360) < 58) continue;
      this.flowers.push({
        x,
        y,
        r: 2.2 + rand() * 1.4,
        color: flowerColors[Math.floor(rand() * flowerColors.length)],
      });
    }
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

  _drawPond(ctx) {
    ctx.save();
    ctx.translate(640, 360);
    // Sandy rim
    ctx.fillStyle = '#d6c38d';
    ctx.beginPath();
    ctx.ellipse(0, 0, 56, 38, -0.1, 0, Math.PI * 2);
    ctx.fill();
    // Water body
    ctx.fillStyle = '#2b8cbe';
    ctx.beginPath();
    ctx.ellipse(0, 0, 48, 31, -0.1, 0, Math.PI * 2);
    ctx.fill();
    // Soft highlight
    ctx.fillStyle = 'rgba(224, 242, 254, 0.35)';
    ctx.beginPath();
    ctx.ellipse(-14, -9, 18, 8, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawGrandstand(ctx) {
    const x = 470;
    const y = 26;
    const w = 340;
    const h = 48;

    ctx.save();
    // Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.roundRect(x + 4, y + 6, w, h, 8);
    ctx.fill();

    // Base stand
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();

    // Tiered seating stripes
    ctx.fillStyle = '#475569';
    ctx.fillRect(x + 10, y + 8, w - 20, 8);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(x + 10, y + 20, w - 20, 8);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(x + 10, y + 32, w - 20, 8);

    // Colorful spectator dots
    const colors = ['#ef4444', '#facc15', '#38bdf8', '#f8fafc', '#4ade80'];
    for (let i = 0; i < 28; i++) {
      ctx.fillStyle = colors[i % colors.length];
      const sx = x + 20 + i * 11;
      const sy = y + 12 + (i % 3) * 12;
      ctx.beginPath();
      ctx.arc(sx, sy, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Accent roof trim
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(x, y, w, 5);
    ctx.restore();
  }

  _drawTireBarriers(ctx) {
    const corners = [
      { cx: this.cx - this.halfLen, cy: this.cy, aStart: Math.PI * 0.65, aEnd: Math.PI * 1.35 },
      { cx: this.cx + this.halfLen, cy: this.cy, aStart: -Math.PI * 0.35, aEnd: Math.PI * 0.35 },
    ];
    const r = this.outerR + 24;
    for (const corner of corners) {
      const steps = 9;
      for (let i = 0; i <= steps; i++) {
        const a = corner.aStart + ((corner.aEnd - corner.aStart) * i) / steps;
        const tx = corner.cx + Math.cos(a) * r;
        const ty = corner.cy + Math.sin(a) * r;
        ctx.fillStyle = i % 2 === 0 ? '#e63946' : '#f1faee';
        ctx.beginPath();
        ctx.arc(tx, ty, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(tx, ty, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  _drawTree(ctx, tree) {
    ctx.save();
    ctx.translate(tree.x, tree.y);

    // Soft ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
    ctx.beginPath();
    ctx.ellipse(5, 7, tree.r * 0.95, tree.r * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();

    if (tree.type === 'pine') {
      // Starry layered pine silhouette
      ctx.fillStyle = '#14532d';
      ctx.beginPath();
      ctx.arc(0, 0, tree.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#166534';
      ctx.beginPath();
      ctx.arc(-2, -2, tree.r * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(-3, -3, tree.r * 0.4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Lush deciduous canopy
      const base = tree.shade > 0.5 ? '#15803d' : '#166534';
      const mid = tree.shade > 0.5 ? '#22c55e' : '#16a34a';
      const hi = '#4ade80';

      ctx.fillStyle = base;
      ctx.beginPath();
      ctx.arc(0, 0, tree.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = mid;
      ctx.beginPath();
      ctx.arc(-tree.r * 0.18, -tree.r * 0.18, tree.r * 0.72, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = hi;
      ctx.beginPath();
      ctx.arc(-tree.r * 0.28, -tree.r * 0.28, tree.r * 0.34, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  draw(ctx) {
    const c = CONFIG.COLORS;

    // 1. Background lush green grass with lawn stripes
    ctx.fillStyle = c.BG_GRASS;
    ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
    ctx.fillStyle = c.BG_GRASS_ALT;
    for (let x = 0; x < CONFIG.WIDTH; x += 64) {
      ctx.fillRect(x, 0, 32, CONFIG.HEIGHT);
    }

    // 2. Wildflowers & bushes
    for (const f of this.flowers) {
      ctx.fillStyle = f.color;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const b of this.bushes) {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath();
      ctx.arc(b.x + 2, b.y + 3, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(b.x - b.r * 0.25, b.y - b.r * 0.25, b.r * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Outer curb
    ctx.save();
    this.traceStadium(ctx, this.outerR + this.curbW * 0.5);
    ctx.strokeStyle = c.CURB_B;
    ctx.lineWidth = this.curbW;
    ctx.stroke();
    ctx.setLineDash([22, 22]);
    ctx.strokeStyle = c.CURB_A;
    ctx.stroke();
    ctx.restore();

    // 4. Narrow asphalt road surface
    this.traceStadium(ctx, this.outerR);
    ctx.fillStyle = c.ASPHALT;
    ctx.fill();
    ctx.strokeStyle = c.ASPHALT_EDGE;
    ctx.lineWidth = 3;
    ctx.stroke();

    // 5. Inner curb
    ctx.save();
    this.traceStadium(ctx, this.innerR - this.curbW * 0.5);
    ctx.strokeStyle = c.CURB_B;
    ctx.lineWidth = this.curbW;
    ctx.stroke();
    ctx.setLineDash([20, 20]);
    ctx.strokeStyle = c.CURB_A;
    ctx.stroke();
    ctx.restore();

    // 6. Inner grass island with slightly brighter infield tone
    this.traceStadium(ctx, this.innerR);
    ctx.fillStyle = c.BG_GRASS_INFIELD;
    ctx.fill();
    ctx.strokeStyle = c.ASPHALT_EDGE;
    ctx.lineWidth = 3;
    ctx.stroke();

    // 7. White shoulder edge lines for clear narrow-road definition
    ctx.save();
    ctx.strokeStyle = c.LANE_EDGE;
    ctx.lineWidth = 2.5;
    this.traceStadium(ctx, this.outerR - 6);
    ctx.stroke();
    this.traceStadium(ctx, this.innerR + 6);
    ctx.stroke();
    ctx.restore();

    // 8. Center dashed racing line
    ctx.save();
    const midR = (this.outerR + this.innerR) / 2;
    this.traceStadium(ctx, midR);
    ctx.setLineDash([18, 18]);
    ctx.strokeStyle = c.CENTER_LINE;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();

    // 9. Start / Finish checkered line & starting box
    const startX = CONFIG.TRACK.START_X;
    const topY = this.cy + this.innerR;
    const rows = 8;
    const cols = 2;
    const cellW = 11;
    const cellH = this.roadWidth / rows;
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        ctx.fillStyle = (r + col) % 2 === 0 ? c.START_A : c.START_B;
        ctx.fillRect(startX - cellW + col * cellW, topY + r * cellH, cellW, cellH);
      }
    }
    // Painted starting grid box behind the line
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(startX - 58, CONFIG.TRACK.START_Y - 18);
    ctx.lineTo(startX - 18, CONFIG.TRACK.START_Y - 18);
    ctx.lineTo(startX - 18, CONFIG.TRACK.START_Y + 18);
    ctx.lineTo(startX - 58, CONFIG.TRACK.START_Y + 18);
    ctx.stroke();
    ctx.restore();

    // 10. Decorative scenery
    this._drawPond(ctx);
    this._drawGrandstand(ctx);
    this._drawTireBarriers(ctx);
    for (const tree of this.trees) {
      this._drawTree(ctx, tree);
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
// 5. Renderer (Responsive HiDPI Scaling)
// ============================================================
class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.resize();
    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = CONFIG.WIDTH * dpr;
    this.canvas.height = CONFIG.HEIGHT * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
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
