// Neon Cup Soccer — all tuning numbers, palette and team definitions.
// One source of truth for every module; no magic numbers elsewhere.

export const W = 1280;
export const H = 720;

// Pitch rect: x 90..1190, y 84..636 (1100 x 552).
export const PITCH = { x: 90, y: 84, w: 1100, h: 552 };
export const PITCH_LEFT = 90;
export const PITCH_RIGHT = 1190;
export const PITCH_TOP = 84;
export const PITCH_BOTTOM = 636;
export const CENTRE = { x: 640, y: 360 };

// Goals: centred on y = 360, mouth half-height 82 (mouth 278..442),
// drawn 26px deep outside the pitch.
export const GOAL = { cy: 360, half: 82, depth: 26 };
export const GOAL_TOP = 278;
export const GOAL_BOTTOM = 442;

// Palette.
export const COLORS = {
  backdrop: '#0d1a12',
  stands: '#12261a',
  stripeA: '#2fae5f',
  stripeB: '#2a9c55',
  line: 'rgba(255,255,255,0.92)',
  net: 'rgba(220,235,255,0.85)',
  netLine: 'rgba(255,255,255,0.55)',
  crowd: ['#ffd34d', '#ff5a5a', '#5aa2ff', '#ffffff', '#ff9f2e', '#3ddc84', '#c07bff'],
  ball: '#ffffff',
  ballTrim: '#1c2733',
  boardBg: 'rgba(10,16,22,0.88)',
  boardEdge: 'rgba(255,255,255,0.18)',
  clockBg: '#f5c542',
  clockText: '#231a05',
  gold: '#ffd34d',
};

// Teams. Blue attacks the right goal, red attacks the left.
export const TEAMS = {
  blue: {
    key: 'blue',
    name: 'Azure FC',
    short: 'AZU',
    jersey: '#2f7bff',
    jerseyDark: '#1d4fd7',
    trim: '#bcd6ff',
    attackX: PITCH_RIGHT, // goal line they attack
    ownX: PITCH_LEFT,
    dir: 1, // +x is upfield for blue
  },
  red: {
    key: 'red',
    name: 'Crimson FC',
    short: 'CRI',
    jersey: '#ff4d4d',
    jerseyDark: '#d92b2b',
    trim: '#ffd2d2',
    attackX: PITCH_LEFT,
    ownX: PITCH_RIGHT,
    dir: -1,
  },
};

// Formation spots as fractions of the pitch measured from a team's OWN goal:
// GK (0.03, 0.50), DF (0.26, 0.24), DF (0.26, 0.76),
// FW (0.52, 0.32), FW (0.52, 0.68). Numbers 1-5.
export const FORMATION = [
  { role: 'GK', fx: 0.03, fy: 0.5, num: 1 },
  { role: 'DF', fx: 0.26, fy: 0.24, num: 2 },
  { role: 'DF', fx: 0.26, fy: 0.76, num: 3 },
  { role: 'FW', fx: 0.52, fy: 0.32, num: 4 },
  { role: 'FW', fx: 0.52, fy: 0.68, num: 5 },
];

// Movement / physics tuning.
export const TUNING = {
  playerRadius: 14,
  ballRadius: 9,
  playerTopSpeed: 250, // human-controlled blue player
  playerAccel: 2200,
  aiSpeed: 212,
  gkSpeed: 235,
  chaserSprint: 1.25, // chaser speed multiplier
  ballFriction: 1.1, // exponential, per second
  wallRestitution: 0.62,
  shootPower: 640,
  shootPowerMax: 900,
  passPower: 430,
  clearancePower: 380,
  puntPower: 640,
  dribbleFactor: 0.9, // ball velocity = player velocity * 0.9 + nudge
  dribbleNudge: 15,
  trapMaxSpeed: 300, // a ball flying faster than this cannot be trapped
  shootCooldown: 0.8,
  shootNoTouch: 0.25, // a player who just shot cannot touch the ball again yet
  shootRange: 30, // must be this close to the ball to shoot / pass
  gkPuntRadius: 22,
  gkPuntRearm: 0.35,
  gkTrack: 0.35, // keeper guards the line at 0.35 * ball offset from centre
  chaseRadius: 420,
  chaseLead: 0.25, // steer at the ball's predicted position this far ahead
  chaseBehind: 18, // steer to a point this far behind the predicted ball
  shootZoneX: 260, // shoot only within this of the goal line attacked
  shootZoneY: 230, // ... and |y - 360| < this
  shootClose: 25, // ... and this close to the ball
  aimCorner: 68, // aim at the corners (+/- this from centre)
  aimNearPost: 28, // ... or just inside the near post
  holdShiftX: 0.22, // non-chasers shift this far toward the ball's x
  holdShiftY: 0.14, // ... and this far toward the ball's y
  goalSideGap: 50, // non-chasers always stay this far goal-side of the ball
  matchSeconds: 120,
  goalCelebrate: 1.6, // seconds of GOAL! flash before kickoff reset
};

// Crowd / confetti.
export const CROWD_COUNT = 260;
export const CONFETTI_COUNT = 90;
export const CONFETTI_COLORS = ['#ffd34d', '#ff5a5a', '#5aa2ff', '#3ddc84', '#c07bff', '#ffffff', '#ff9f2e'];

export function fmtClock(seconds) {
  const s = Math.max(0, Math.min(TUNING.matchSeconds, Math.floor(seconds)));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}
