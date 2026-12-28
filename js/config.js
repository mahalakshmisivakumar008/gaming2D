// Configuration constants for Time Freeze Kart (Phase 1)
export const CONFIG = {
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
