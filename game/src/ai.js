// Neon Cup Soccer — formations, steering, keeper behaviour and the
// chasing / shooting decisions. The human plays blue; every red player
// and every blue player the human is not controlling runs here.

import {
  TEAMS, FORMATION, PITCH, PITCH_LEFT, PITCH_RIGHT, PITCH_TOP, PITCH_BOTTOM,
  CENTRE, GOAL_TOP, GOAL_BOTTOM, TUNING,
} from './config.js';
import { movePlayer, shootBall } from './physics.js';

// Formation spots for one team, as {x, y, role, num}.
export function formationSpots(teamKey) {
  const t = TEAMS[teamKey];
  return FORMATION.map((f) => ({
    x: t.ownX + t.dir * f.fx * PITCH.w,
    y: PITCH.y + f.fy * PITCH.h,
    role: f.role,
    num: f.num,
  }));
}

export function makePlayers() {
  const players = [];
  for (const key of ['blue', 'red']) {
    const spots = formationSpots(key);
    for (const s of spots) {
      players.push({
        team: key,
        role: s.role,
        num: s.num,
        x: s.x, y: s.y,
        vx: 0, vy: 0,
        r: TUNING.playerRadius,
        home: { x: s.x, y: s.y },
        lastShotAt: -99,
        puntReadyAt: 0,
      });
    }
  }
  return players;
}

function distTo(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

// Steer a player toward a target point at `speed`, easing off on arrival.
function steerTo(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 3) {
    movePlayer(p, 0, 0, 0, dt);
    return;
  }
  const s = speed * Math.min(1, d / 80);
  movePlayer(p, dx / d, dy / d, s, dt);
}

function inShootZone(ball, team) {
  const distToLine = Math.abs(team.attackX - ball.x);
  return distToLine <= TUNING.shootZoneX && Math.abs(ball.y - 360) < TUNING.shootZoneY;
}

function inCorner(ball) {
  const nearEnd = ball.x < PITCH_LEFT + 140 || ball.x > PITCH_RIGHT - 140;
  const nearSide = ball.y < PITCH_TOP + 140 || ball.y > PITCH_BOTTOM - 140;
  return nearEnd && nearSide;
}

// The keeper tracks the ball along the goal line (clamped inside the
// mouth, more committed when the ball is near) and NEVER dribbles: a
// keeper touching the ball would push it into their own net. Instead
// the keeper punts it upfield when it comes within 22px. A slow ball
// drifting toward the goal is challenged — the keeper comes off the
// line to smother it — because a slow dribble would otherwise roll
// straight past a line-bound keeper. A fast ball (a shot) is met on
// the line, tracking at 0.35, so shots at the corners still beat him.
function gkBehavior(p, state, dt) {
  const team = TEAMS[p.team];
  const ball = state.ball;
  const now = state.time;
  const distGoal = Math.abs(ball.x - team.ownX);
  const speed = Math.hypot(ball.vx, ball.vy);
  const comingIn = ball.vx * team.dir < 0 || speed < 60;
  if (speed < TUNING.trapMaxSpeed && distGoal < 280 && Math.abs(ball.y - 360) < 220 && comingIn) {
    // Come off the line and meet the ball, leading its position slightly.
    const lo = Math.min(team.ownX, team.ownX + team.dir * 130);
    const hi = Math.max(team.ownX, team.ownX + team.dir * 130);
    const tx = Math.max(lo, Math.min(hi, ball.x + ball.vx * 0.2));
    const ty = Math.max(
      GOAL_TOP - 40,
      Math.min(GOAL_BOTTOM + 40, ball.y + ball.vy * 0.2),
    );
    steerTo(p, tx, ty, TUNING.gkSpeed, dt);
  } else {
    const closeness = Math.max(0, 1 - distGoal / 600);
    const track = TUNING.gkTrack + 0.3 * closeness;
    const ty = Math.max(
      GOAL_TOP + 16,
      Math.min(GOAL_BOTTOM - 16, 360 + (ball.y - 360) * track),
    );
    steerTo(p, p.home.x, ty, TUNING.gkSpeed, dt);
  }
  if (distTo(p.x, p.y, ball.x, ball.y) < TUNING.gkPuntRadius && now >= p.puntReadyAt) {
    // Punt upfield, toward midfield on the side the team attacks.
    shootBall(ball, p.x, p.y, CENTRE.x + team.dir * 300, 360 + (ball.y - 360) * 0.4, TUNING.puntPower);
    p.puntReadyAt = now + TUNING.gkPuntRearm;
    p.lastShotAt = now;
  }
}

function chaserBehavior(p, state, dt) {
  const team = TEAMS[p.team];
  const ball = state.ball;
  const now = state.time;
  // Steer to a point 18px BEHIND the ball's predicted position 0.25s
  // ahead (relative to the goal attacked): steering at the ball itself
  // would push it back toward the chaser's own goal.
  const px = ball.x + ball.vx * TUNING.chaseLead;
  const py = ball.y + ball.vy * TUNING.chaseLead;
  let gx = team.attackX - px;
  let gy = 360 - py;
  const gl = Math.hypot(gx, gy) || 1;
  gx /= gl;
  gy /= gl;
  steerTo(p, px - gx * TUNING.chaseBehind, py - gy * TUNING.chaseBehind, TUNING.aiSpeed * TUNING.chaserSprint, dt);

  const d = distTo(p.x, p.y, ball.x, ball.y);
  if (d >= TUNING.shootClose) return;
  if (inShootZone(ball, team)) {
    // Aim at the far corner, or just inside the near post on alternate shots.
    state.aiShotCount = (state.aiShotCount || 0) + 1;
    const far = ball.y < 360 ? 1 : -1;
    const aimY = state.aiShotCount % 2 === 0
      ? 360 + far * TUNING.aimCorner
      : 360 - far * TUNING.aimNearPost;
    shootBall(ball, p.x, p.y, team.attackX, aimY, TUNING.shootPower);
    p.lastShotAt = now;
  } else if (inCorner(ball)) {
    // A ball pinned in a corner is cleared gently toward midfield,
    // never shot at the goal: a corner shot runs nearly parallel to
    // the goal line and never goes in.
    shootBall(ball, p.x, p.y, CENTRE.x + team.dir * 100, 360, TUNING.clearancePower);
    p.lastShotAt = now;
  }
}

// Everyone else holds formation, shifted toward the ball, but always
// staying goal-side of it so defenders never drift past the ball and
// leave their goal open, and forwards never camp on the keeper.
function holdBehavior(p, state, dt) {
  const team = TEAMS[p.team];
  const ball = state.ball;
  let tx = p.home.x + (ball.x - p.home.x) * TUNING.holdShiftX;
  let ty = p.home.y + (ball.y - p.home.y) * TUNING.holdShiftY;
  if (team.dir === 1) tx = Math.min(tx, ball.x - TUNING.goalSideGap);
  else tx = Math.max(tx, ball.x + TUNING.goalSideGap);
  tx = Math.max(PITCH_LEFT + p.r, Math.min(PITCH_RIGHT - p.r, tx));
  ty = Math.max(PITCH_TOP + p.r, Math.min(PITCH_BOTTOM - p.r, ty));
  steerTo(p, tx, ty, TUNING.aiSpeed, dt);
}

// Move every AI-controlled player one tick. `controlledIdx` is the index
// of the blue player the human controls (or -1); it is skipped here.
export function updateAI(state, dt, controlledIdx) {
  const players = state.players;
  const ball = state.ball;
  // The closest non-GK outfield player on each team chases the ball
  // when it is within ~420px.
  const chasers = { blue: -1, red: -1 };
  for (const key of ['blue', 'red']) {
    let best = -1;
    let bestD = TUNING.chaseRadius;
    players.forEach((p, i) => {
      if (p.team !== key || p.role === 'GK' || i === controlledIdx) return;
      const d = distTo(p.x, p.y, ball.x, ball.y);
      if (d < bestD) { bestD = d; best = i; }
    });
    chasers[key] = best;
  }
  players.forEach((p, i) => {
    if (i === controlledIdx) return;
    if (p.role === 'GK') gkBehavior(p, state, dt);
    else if (chasers[p.team] === i) chaserBehavior(p, state, dt);
    else holdBehavior(p, state, dt);
  });
}
