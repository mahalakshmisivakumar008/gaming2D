// Track geometry and surface queries (stadium loop)
import { CONFIG } from './config.js';

export class Track {
  constructor() {
    const t = CONFIG.TRACK;
    this.cx = t.CENTER_X;
    this.cy = t.CENTER_Y;
    this.halfLen = t.STRAIGHT_HALF_LEN;
    this.outerR = t.OUTER_RADIUS;
    this.innerR = t.INNER_RADIUS;
    this.curbW = t.CURB_WIDTH;
  }

  // Distance from a point to the track centerline segment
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

  // Keep kart inside the world bounds with gentle margin
  clampToWorld(entity, margin = 24) {
    entity.x = Math.max(margin, Math.min(CONFIG.WIDTH - margin, entity.x));
    entity.y = Math.max(margin, Math.min(CONFIG.HEIGHT - margin, entity.y));
  }

  // Helper to trace a rounded-rectangle (stadium) path at a given radius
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

    // 2. Outer curb (alternating dashed ring)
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

    // 7. Start / Finish checkered line (bottom straight)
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
