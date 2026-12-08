// Neon Cup Soccer — every pixel: crowd, pitch, goals, players, ball,
// scoreboard, aim reticle and the title / goal-flash / full-time overlays.
// Pure drawing from the state object; no game logic here.

import {
  W, H, PITCH, PITCH_LEFT, PITCH_RIGHT, PITCH_TOP, PITCH_BOTTOM,
  CENTRE, GOAL, GOAL_TOP, GOAL_BOTTOM, COLORS, TEAMS, CROWD_COUNT,
  CONFETTI_COUNT, CONFETTI_COLORS, fmtClock, TUNING,
} from './config.js';
import { mulberry32, pick } from './random.js';

// Deterministic crowd: ~260 coloured dots around all four sides.
export function makeCrowd(seed) {
  const rng = mulberry32(seed);
  const dots = [];
  for (let i = 0; i < CROWD_COUNT; i++) {
    const side = i % 4;
    let x;
    let y;
    if (side === 0) { x = 12 + rng() * (W - 24); y = 10 + rng() * 66; }
    else if (side === 1) { x = 12 + rng() * (W - 24); y = 644 + rng() * 66; }
    else if (side === 2) { x = 10 + rng() * 72; y = 90 + rng() * 540; }
    else { x = 1198 + rng() * 72; y = 90 + rng() * 540; }
    dots.push({ x, y, color: pick(rng, COLORS.crowd), r: 2.5 + rng() * 2.5, ph: rng() * Math.PI * 2 });
  }
  return dots;
}

// Deterministic confetti: ~90 coloured rectangles for full time.
export function makeConfetti(seed) {
  const rng = mulberry32(seed);
  const pieces = [];
  for (let i = 0; i < CONFETTI_COUNT; i++) {
    pieces.push({
      x: rng() * W,
      y: rng() * H * 0.7,
      w: 6 + rng() * 8,
      h: 4 + rng() * 6,
      color: pick(rng, CONFETTI_COLORS),
      rot: rng() * Math.PI,
      vy: 24 + rng() * 40,
      sway: rng() * Math.PI * 2,
    });
  }
  return pieces;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCrowd(ctx, state) {
  for (const d of state.crowd) {
    const jump = state.excitement > 0 ? Math.abs(Math.sin(state.time * 8 + d.ph)) * state.excitement * 12 : 0;
    ctx.fillStyle = d.color;
    ctx.beginPath();
    ctx.arc(d.x, d.y - jump, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPitch(ctx) {
  // Mowed stripes: 11 vertical bands.
  const band = PITCH.w / 11;
  for (let i = 0; i < 11; i++) {
    ctx.fillStyle = i % 2 === 0 ? COLORS.stripeA : COLORS.stripeB;
    ctx.fillRect(PITCH.x + i * band, PITCH.y, band + 1, PITCH.h);
  }
  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 3;
  // Boundary.
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line + centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(CENTRE.x, PITCH_TOP);
  ctx.lineTo(CENTRE.x, PITCH_BOTTOM);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(CENTRE.x, CENTRE.y, 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = COLORS.line;
  ctx.beginPath();
  ctx.arc(CENTRE.x, CENTRE.y, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes (150 x 260), 6-yard boxes (62 x 148), penalty spots.
  for (const end of [PITCH_LEFT, PITCH_RIGHT]) {
    const dir = end === PITCH_LEFT ? 1 : -1;
    ctx.strokeRect(
      dir === 1 ? end : end - 150,
      CENTRE.y - 130, 150, 260,
    );
    ctx.strokeRect(
      dir === 1 ? end : end - 62,
      CENTRE.y - 74, 62, 148,
    );
    ctx.beginPath();
    ctx.arc(end + dir * 105, CENTRE.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Corner arcs r=18.
  for (const [cx, cy, a0, a1] of [
    [PITCH_LEFT, PITCH_TOP, 0, Math.PI / 2],
    [PITCH_RIGHT, PITCH_TOP, Math.PI / 2, Math.PI],
    [PITCH_RIGHT, PITCH_BOTTOM, Math.PI, Math.PI * 1.5],
    [PITCH_LEFT, PITCH_BOTTOM, Math.PI * 1.5, Math.PI * 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 18, a0, a1);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  for (const end of [PITCH_LEFT, PITCH_RIGHT]) {
    const dir = end === PITCH_LEFT ? -1 : 1;
    const gx = dir === -1 ? end - GOAL.depth : end;
    // Pale net fill.
    ctx.fillStyle = COLORS.net;
    ctx.fillRect(gx, GOAL_TOP, GOAL.depth, GOAL_BOTTOM - GOAL_TOP);
    // Vertical net lines.
    ctx.strokeStyle = COLORS.netLine;
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      const x = gx + (GOAL.depth / 4) * i;
      ctx.beginPath();
      ctx.moveTo(x, GOAL_TOP);
      ctx.lineTo(x, GOAL_BOTTOM);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(gx + GOAL.depth / 2, GOAL_TOP);
    ctx.lineTo(gx + GOAL.depth / 2, GOAL_BOTTOM);
    ctx.stroke();
    // Frame.
    ctx.strokeStyle = COLORS.line;
    ctx.lineWidth = 4;
    ctx.strokeRect(gx, GOAL_TOP, GOAL.depth, GOAL_BOTTOM - GOAL_TOP);
  }
}

function drawPlayers(ctx, state) {
  for (let i = 0; i < state.players.length; i++) {
    const p = state.players[i];
    const team = TEAMS[p.team];
    // Soft shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(p.x + 2, p.y + p.r - 2, p.r, p.r * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    // Controlled player: white pulsing ring + direction tick.
    if (i === state.controlledIdx) {
      const pulse = 3 + Math.sin(state.time * 6) * 1.6;
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r + 5 + pulse, 0, Math.PI * 2);
      ctx.stroke();
      const fx = Math.hypot(p.vx, p.vy) > 20 ? p.vx / Math.hypot(p.vx, p.vy) : 1;
      const fy = Math.hypot(p.vx, p.vy) > 20 ? p.vy / Math.hypot(p.vx, p.vy) : 0;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x + fx * (p.r + 8), p.y + fy * (p.r + 8));
      ctx.lineTo(p.x + fx * (p.r + 15), p.y + fy * (p.r + 15));
      ctx.stroke();
    }
    // Jersey.
    ctx.fillStyle = team.jersey;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = p.role === 'GK' ? '#ffffff' : team.jerseyDark;
    ctx.lineWidth = p.role === 'GK' ? 3 : 2.5;
    ctx.stroke();
    // Number.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), p.x, p.y + 0.5);
  }
}

function drawBall(ctx, state) {
  const b = state.ball;
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(b.x + 2, b.y + b.r - 1, b.r, b.r * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.ball;
  ctx.beginPath();
  ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLORS.ballTrim;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = COLORS.ballTrim;
  ctx.beginPath();
  ctx.arc(b.x - 2.5, b.y - 1.5, 2.2, 0, Math.PI * 2);
  ctx.arc(b.x + 3, b.y + 2.5, 1.8, 0, Math.PI * 2);
  ctx.arc(b.x + 2, b.y - 4, 1.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawAim(ctx, state) {
  if (!state.showAim) return;
  const { x, y } = state.aim;
  const pulse = 1 + Math.sin(state.time * 5) * 0.12;
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, 12 * pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 18, y); ctx.lineTo(x - 7, y);
  ctx.moveTo(x + 7, y); ctx.lineTo(x + 18, y);
  ctx.moveTo(x, y - 18); ctx.lineTo(x, y - 7);
  ctx.moveTo(x, y + 7); ctx.lineTo(x, y + 18);
  ctx.stroke();
  ctx.fillStyle = COLORS.gold;
  ctx.beginPath();
  ctx.arc(x, y, 2, 0, Math.PI * 2);
  ctx.fill();
}

function drawScoreboard(ctx, state) {
  // Dark pill centred at top: 430 x 52 at y = 12.
  const bx = (W - 430) / 2;
  const by = 12;
  ctx.fillStyle = COLORS.boardBg;
  rr(ctx, bx, by, 430, 52, 26);
  ctx.fill();
  ctx.strokeStyle = COLORS.boardEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textBaseline = 'middle';
  // Blue dot + AZU.
  ctx.fillStyle = TEAMS.blue.jersey;
  ctx.beginPath(); ctx.arc(bx + 34, by + 26, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('AZU', bx + 50, by + 27);
  // Big score.
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${state.score.blue} - ${state.score.red}`, W / 2, by + 27);
  // CRI + red dot.
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('CRI', bx + 430 - 50, by + 27);
  ctx.fillStyle = TEAMS.red.jersey;
  ctx.beginPath(); ctx.arc(bx + 430 - 34, by + 26, 8, 0, Math.PI * 2); ctx.fill();
  // Small gold clock pill below.
  ctx.fillStyle = COLORS.clockBg;
  rr(ctx, W / 2 - 48, by + 58, 96, 26, 13);
  ctx.fill();
  ctx.fillStyle = COLORS.clockText;
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(fmtClock(state.clock), W / 2, by + 72);
  // Corner labels.
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('NEON CUP • FINAL', 24, 32);
  ctx.textAlign = 'right';
  ctx.fillText('2:00 MATCH', W - 24, 32);
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(6,12,9,0.72)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.gold;
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillText('★ NEON CUP ★', W / 2, 168);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 96px system-ui, sans-serif';
  ctx.fillText('SOCCER', W / 2, 272);
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillStyle = '#cfe8d8';
  ctx.fillText('Azure FC  vs  Crimson FC', W / 2, 330);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#9fc3ab';
  ctx.fillText('WASD / arrows to move  •  mouse to aim  •  click / Space to shoot  •  Shift / J to pass', W / 2, 392);
  ctx.fillText('5 v 5  •  2:00 on the clock  •  most goals wins the cup', W / 2, 424);
  if (Math.sin(state.time * 4) > -0.2) {
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.fillText('PRESS ENTER TO KICK OFF', W / 2, 500);
  }
}

function drawGoalFlash(ctx, state) {
  ctx.fillStyle = 'rgba(245,197,66,0.22)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.gold;
  ctx.font = '900 110px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 24;
  ctx.fillText('GOAL!', W / 2, 330);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(`${state.goalScorer} find the net!`, W / 2, 400);
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(`${state.score.blue} - ${state.score.red}`, W / 2, 470);
}

function drawFullTime(ctx, state) {
  ctx.fillStyle = 'rgba(6,12,9,0.78)';
  ctx.fillRect(0, 0, W, H);
  // Confetti.
  for (const c of state.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
    ctx.restore();
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.gold;
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillText('★ FULL TIME ★', W / 2, 150);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 72px system-ui, sans-serif';
  ctx.fillText(`${state.score.blue} - ${state.score.red}`, W / 2, 250);
  ctx.font = 'bold 32px system-ui, sans-serif';
  ctx.fillStyle = '#cfe8d8';
  ctx.fillText(state.result, W / 2, 320);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#9fc3ab';
  ctx.fillText('Azure FC  vs  Crimson FC  •  Neon Cup Final', W / 2, 366);
  if (Math.sin(state.time * 4) > -0.2) {
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('Press R to play again', W / 2, 440);
  }
}

// Draw one frame from the state. `state.time` drives pulsing and the crowd.
export function render(ctx, state) {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = COLORS.backdrop;
  ctx.fillRect(0, 0, W, H);
  // Stands band around the pitch.
  ctx.fillStyle = COLORS.stands;
  ctx.fillRect(16, 16, W - 32, H - 32);
  drawCrowd(ctx, state);
  drawPitch(ctx);
  drawGoals(ctx);
  drawPlayers(ctx, state);
  drawBall(ctx, state);
  drawAim(ctx, state);
  drawScoreboard(ctx, state);
  if (state.phase === 'title') drawTitle(ctx, state);
  else if (state.phase === 'goal') drawGoalFlash(ctx, state);
  else if (state.phase === 'fulltime') drawFullTime(ctx, state);
}
