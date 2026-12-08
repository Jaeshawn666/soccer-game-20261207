// Neon Cup Soccer — deterministic `?shot=` scenes for screenshots.
// Each scene builds one frozen state that render() draws exactly once
// (no loop), so a screenshot is an exact render of the game's own code.
// ?shot=start|play|goal|end&seed=1

import { CENTRE, TUNING } from './config.js';
import { makePlayers } from './ai.js';
import { makeCrowd, makeConfetti } from './render.js';

function baseState(seed) {
  return {
    phase: 'title',
    clock: 0,
    time: 0.6, // fixed so the blinking prompt is visible in the shot
    score: { blue: 0, red: 0 },
    players: makePlayers(),
    ball: { x: CENTRE.x, y: CENTRE.y, vx: 0, vy: 0, r: TUNING.ballRadius },
    controlledIdx: 3,
    aim: { x: 1178, y: 296 },
    showAim: false,
    excitement: 0,
    goalScorer: null,
    result: '',
    crowd: makeCrowd(seed),
    confetti: makeConfetti(seed),
    aiShotCount: 0,
  };
}

// Move a player to an exact spot (for staged scenes).
function place(state, team, num, x, y) {
  const p = state.players.find((q) => q.team === team && q.num === num);
  p.x = x; p.y = y; p.vx = 0; p.vy = 0;
  p.home = { x, y };
}

export function buildShotScene(kind, seed) {
  const state = baseState(seed);
  if (kind === 'start') {
    // Title overlay, teams in formation, ball at centre, 0-0, 00:00.
    state.phase = 'title';
    state.clock = 0;
    state.score = { blue: 0, red: 0 };
    state.controlledIdx = 3;
    return state;
  }
  if (kind === 'play') {
    // Mid-match, 1-0, 01:07: a blue forward driving at the red goal
    // with the ball, a red defender closing, the keeper set, and the
    // aim reticle near the top corner of the red goal.
    state.phase = 'playing';
    state.clock = 67;
    state.score = { blue: 1, red: 0 };
    state.showAim = true;
    state.aim = { x: 1178, y: 296 };
    state.ball = { x: 1052, y: 322, vx: 120, vy: -30, r: TUNING.ballRadius };
    place(state, 'blue', 4, 1024, 336);
    place(state, 'blue', 5, 880, 470);
    place(state, 'blue', 2, 700, 240);
    place(state, 'blue', 3, 690, 500);
    place(state, 'blue', 1, 150, 330);
    place(state, 'red', 3, 1098, 382);
    place(state, 'red', 2, 980, 250);
    place(state, 'red', 4, 900, 300);
    place(state, 'red', 5, 820, 440);
    place(state, 'red', 1, 1152, 348);
    state.controlledIdx = 3; // blue FW #4, the one with the ball
    return state;
  }
  if (kind === 'goal') {
    // GOAL! flash: 2-1, 01:36, the ball in the red net, crowd jumping.
    state.phase = 'goal';
    state.clock = 96;
    state.score = { blue: 2, red: 1 };
    state.excitement = 1;
    state.goalScorer = 'Azure FC';
    state.ball = { x: 1204, y: 352, vx: 0, vy: 0, r: TUNING.ballRadius };
    place(state, 'blue', 4, 1120, 330);
    place(state, 'blue', 5, 1060, 430);
    place(state, 'blue', 2, 820, 250);
    place(state, 'blue', 3, 800, 480);
    place(state, 'blue', 1, 200, 360);
    place(state, 'red', 1, 1150, 330);
    place(state, 'red', 2, 1000, 280);
    place(state, 'red', 3, 990, 430);
    place(state, 'red', 4, 880, 320);
    place(state, 'red', 5, 840, 450);
    state.controlledIdx = 3;
    return state;
  }
  if (kind === 'end') {
    // Full time, 2-1, 02:00: the result line, confetti, teams near centre.
    state.phase = 'fulltime';
    state.clock = 120;
    state.score = { blue: 2, red: 1 };
    state.result = 'AZURE FC WIN THE NEON CUP';
    const spots = [
      [560, 300], [580, 420], [660, 280], [700, 430], [620, 360],
      [760, 310], [740, 430], [820, 290], [800, 440], [1160, 360],
    ];
    state.players.forEach((p, i) => {
      p.x = spots[i][0];
      p.y = spots[i][1];
      p.vx = 0; p.vy = 0;
    });
    state.ball = { x: 640, y: 360, vx: 0, vy: 0, r: TUNING.ballRadius };
    state.controlledIdx = -1;
    return state;
  }
  return null;
}

export function listShotKinds() {
  return ['start', 'play', 'goal', 'end'];
}
