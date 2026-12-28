// Player kart state, physics, and rendering
import { CONFIG } from './config.js';

export class PlayerKart {
  constructor() {
    this.reset();
  }

  reset() {
    this.x = CONFIG.TRACK.START_X - 36;
    this.y = CONFIG.TRACK.START_Y;
    this.angle = 0; // Facing right along the bottom straight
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

    // Surface detection
    this.onRoad = track.isOnAsphalt(this.x, this.y);

    // Time Freeze ability state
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

    // Acceleration / braking / coasting
    const throttle = input.throttle;
    if (throttle > 0) {
      this.speed += k.ACCEL * throttle * dt;
    } else if (throttle < 0) {
      this.speed += k.BRAKE * throttle * dt;
    } else {
      // Natural friction
      if (this.speed > 0) {
        this.speed = Math.max(0, this.speed - k.FRICTION * dt);
      } else if (this.speed < 0) {
        this.speed = Math.min(0, this.speed + k.FRICTION * dt);
      }
    }

    // Off-road drag
    const maxSpeed = this.onRoad ? k.MAX_SPEED : k.MAX_SPEED * 0.58;
    if (!this.onRoad && Math.abs(this.speed) > maxSpeed) {
      const sign = Math.sign(this.speed);
      this.speed -= sign * k.OFFROAD_DRAG * dt;
    }

    this.speed = Math.max(k.MAX_REVERSE, Math.min(maxSpeed, this.speed));

    // Steering scales with speed
    const steer = input.steer;
    this.steerVisual = steer;
    if (Math.abs(this.speed) > 8) {
      const speedRatio = Math.min(1, Math.abs(this.speed) / (k.MAX_SPEED * 0.5));
      const turnFactor = k.MIN_TURN_SPEED_FACTOR + (1 - k.MIN_TURN_SPEED_FACTOR) * speedRatio;
      const dir = this.speed >= 0 ? 1 : -1;
      this.angle += steer * k.TURN_SPEED * turnFactor * dir * dt;
    }

    // Integrate position
    this.x += Math.cos(this.angle) * this.speed * dt;
    this.y += Math.sin(this.angle) * this.speed * dt;

    track.clampToWorld(this, 26);

    // Light speed / freeze afterimage trail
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

    // Draw Time Freeze afterimage trail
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

    // Soft ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.roundRect(-w / 2 + 2, -h / 2 + 4, w, h, 7);
    ctx.fill();

    // Wheels
    ctx.fillStyle = '#0f172a';
    const wheelW = 11;
    const wheelH = 5;
    // Rear wheels
    ctx.fillRect(-w / 2 + 4, -h / 2 - 2, wheelW, wheelH);
    ctx.fillRect(-w / 2 + 4, h / 2 - 3, wheelW, wheelH);
    // Front wheels (slightly rotated with steering)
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

    // Front headlights glow
    ctx.fillStyle = 'rgba(255, 255, 224, 0.85)';
    ctx.fillRect(w / 2 - 3, -h / 2 + 4, 3, 5);
    ctx.fillRect(w / 2 - 3, h / 2 - 9, 3, 5);

    ctx.restore();
  }
}
