// Neon Cup Soccer — ball and player stepping, dribbling, shooting,
// goal detection, separation and kickoff helpers. Pure logic, no DOM.

import {
  PITCH_LEFT, PITCH_RIGHT, PITCH_TOP, PITCH_BOTTOM, CENTRE,
  GOAL, GOAL_TOP, GOAL_BOTTOM, TUNING,
} from './config.js';

const { ballFriction, wallRestitution } = TUNING;

export function makeBall() {
  return { x: CENTRE.x, y: CENTRE.y, vx: 0, vy: 0, r: TUNING.ballRadius };
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

// Step the ball one tick. Returns 'blue' when blue scored (ball crossed
// the RIGHT line inside the mouth), 'red' when red scored (LEFT line),
// otherwise null. Blue attacks right, red attacks left.
export function stepBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const damp = Math.exp(-ballFriction * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  if (Math.abs(ball.vx) < 0.5) ball.vx = 0;
  if (Math.abs(ball.vy) < 0.5) ball.vy = 0;

  // Top / bottom walls.
  if (ball.y - ball.r < PITCH_TOP) {
    ball.y = PITCH_TOP + ball.r;
    ball.vy = -ball.vy * wallRestitution;
  } else if (ball.y + ball.r > PITCH_BOTTOM) {
    ball.y = PITCH_BOTTOM - ball.r;
    ball.vy = -ball.vy * wallRestitution;
  }

  const inMouth = ball.y > GOAL_TOP && ball.y < GOAL_BOTTOM;
  // Left goal line (red attacks this end).
  if (ball.x - ball.r < PITCH_LEFT) {
    if (inMouth) {
      if (ball.x <= PITCH_LEFT - GOAL.depth) return 'red';
    } else {
      ball.x = PITCH_LEFT + ball.r;
      ball.vx = -ball.vx * wallRestitution;
    }
  }
  // Right goal line (blue attacks this end).
  if (ball.x + ball.r > PITCH_RIGHT) {
    if (inMouth) {
      if (ball.x >= PITCH_RIGHT + GOAL.depth) return 'blue';
    } else {
      ball.x = PITCH_RIGHT - ball.r;
      ball.vx = -ball.vx * wallRestitution;
    }
  }
  return null;
}

// Accelerate a player toward a desired velocity (dx, dy are a unit
// direction, speed the top speed), then integrate and clamp to the pitch.
export function movePlayer(p, dx, dy, speed, dt) {
  const tvx = dx * speed;
  const tvy = dy * speed;
  const a = TUNING.playerAccel * dt;
  p.vx += Math.max(-a, Math.min(a, tvx - p.vx));
  p.vy += Math.max(-a, Math.min(a, tvy - p.vy));
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  const r = p.r;
  p.x = Math.max(PITCH_LEFT + r, Math.min(PITCH_RIGHT - r, p.x));
  p.y = Math.max(PITCH_TOP + r, Math.min(PITCH_BOTTOM - r, p.y));
}

// Push overlapping players apart so they never stack.
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const min = a.r + b.r;
      if (dist > 0 && dist < min) {
        const push = (min - dist) / 2;
        const nx = dx / dist;
        const ny = dy / dist;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

// Dribbling: a player touching a slow-enough ball carries it with them.
// Returns true when the ball was dribbled. Keepers never dribble —
// a keeper touching the ball would push it into their own net.
// A ball flying faster than trapMaxSpeed cannot be trapped, and a player
// who just shot cannot touch the ball again for shootNoTouch seconds,
// or the dribble would cancel the shot on the next tick.
export function dribbleTouch(p, ball, now) {
  if (p.role === 'GK') return false;
  if (ballSpeed(ball) > TUNING.trapMaxSpeed) return false;
  if (now - p.lastShotAt < TUNING.shootNoTouch) return false;
  const dx = ball.x - p.x;
  const dy = ball.y - p.y;
  const dist = Math.hypot(dx, dy);
  if (dist >= p.r + ball.r + 1) return false;
  // Push direction: the player's movement, falling back to the line
  // from the player to the ball when the player is nearly still.
  let px = p.vx;
  let py = p.vy;
  if (Math.hypot(px, py) < 10) { px = dx; py = dy; }
  const pl = Math.hypot(px, py) || 1;
  const nx = px / pl;
  const ny = py / pl;
  ball.vx = p.vx * TUNING.dribbleFactor + TUNING.dribbleNudge * nx;
  ball.vy = p.vy * TUNING.dribbleFactor + TUNING.dribbleNudge * ny;
  // Keep the ball at the player's edge, just ahead of the push.
  ball.x = p.x + nx * (p.r + ball.r);
  ball.y = p.y + ny * (p.r + ball.r);
  return true;
}

// Kick the ball from (fromX, fromY) toward (targetX, targetY) at `power`.
export function shootBall(ball, fromX, fromY, targetX, targetY, power) {
  const dx = targetX - fromX;
  const dy = targetY - fromY;
  const len = Math.hypot(dx, dy) || 1;
  const p = Math.min(power, TUNING.shootPowerMax);
  ball.vx = (dx / len) * p;
  ball.vy = (dy / len) * p;
}

// Restore formations, centre the ball, zero every velocity.
export function resetKickoff(state, blueSpots, redSpots) {
  for (let i = 0; i < 5; i++) {
    const b = state.players[i];
    const r = state.players[5 + i];
    b.x = blueSpots[i].x; b.y = blueSpots[i].y; b.vx = 0; b.vy = 0;
    r.x = redSpots[i].x; r.y = redSpots[i].y; r.vx = 0; r.vy = 0;
  }
  state.ball.x = CENTRE.x;
  state.ball.y = CENTRE.y;
  state.ball.vx = 0;
  state.ball.vy = 0;
}
