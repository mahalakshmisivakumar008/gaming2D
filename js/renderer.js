// Canvas rendering pipeline
import { CONFIG } from './config.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.canvas.width = CONFIG.WIDTH;
    this.canvas.height = CONFIG.HEIGHT;
  }

  render(track, player, worldTimeScale) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);

    // Track layer
    track.draw(ctx);

    // Player kart layer
    player.draw(ctx);

    // Subtle Time Freeze screen effect
    if (worldTimeScale < 1) {
      ctx.save();
      ctx.fillStyle = CONFIG.COLORS.FREEZE_TINT;
      ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);

      // Vignette border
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
