// Neon Cup Soccer — state machine (title / playing / goal / fulltime),
// fixed 60 Hz timestep, control switching, shoot / pass wiring, beeps.
// With ?shot=<kind>&seed=1 it renders one frozen scene instead of playing.

import { W, H, TEAMS, TUNING, fmtClock } from './config.js';
import { createInput } from './input.js';
import {
  makeBall, stepBall, movePlayer, separatePlayers, dribbleTouch,
  shootBall, resetKickoff,
} from './physics.js';
import { makePlayers, formationSpots, updateAI } from './ai.js';
import { render, makeCrowd, makeConfetti } from './render.js';
import { buildShotScene } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W;
canvas.height = H;
const statusEl = document.getElementById('status');

// ---- deterministic screenshot scenes -------------------------------------
const params = new URLSearchParams(window.location.search);
const shotKind = params.get('shot');
if (shotKind) {
  const seed = Number(params.get('seed') || '1') || 1;
  const scene = buildShotScene(shotKind, seed);
  if (scene) {
    render(ctx, scene);
    statusEl.textContent =
      `Neon Cup Soccer screenshot ${shotKind}: Azure FC ${scene.score.blue} - ${scene.score.red} Crimson FC, ${fmtClock(scene.clock)}.`;
    document.title = `Neon Cup Soccer — ${shotKind}`;
  } else {
    statusEl.textContent = 'Neon Cup Soccer: unknown shot scene.';
  }
  // Frozen scene: no loop, no input.
} else {
  startGame();
}

function startGame() {
  const input = createInput(canvas);

  // ---- tiny WebAudio sine beeps (goal / kick / whistle), guarded so a
  // browser without audio still plays.
  let audio = null;
  function beep(freq, dur, type = 'sine', gain = 0.12, delay = 0) {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') void audio.resume();
      const t0 = audio.currentTime + delay;
      const osc = audio.createOscillator();
      const g = audio.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(gain, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g).connect(audio.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch {
      // No audio: the game plays on silently.
    }
  }
  const kickBeep = () => beep(170, 0.09, 'sine', 0.14);
  const goalBeep = () => { beep(880, 0.16, 'sine', 0.14); beep(1318, 0.3, 'sine', 0.14, 0.14); };
  const whistleBeep = () => { beep(2100, 0.22, 'square', 0.05); beep(2100, 0.3, 'square', 0.05, 0.28); };

  const state = {
    phase: 'title',
    clock: 0,
    time: 0,
    score: { blue: 0, red: 0 },
    players: makePlayers(),
    ball: makeBall(),
    controlledIdx: 3,
    aim: { x: 640, y: 360 },
    showAim: false,
    excitement: 0,
    goalScorer: null,
    goalTimer: 0,
    result: '',
    crowd: makeCrowd(7),
    confetti: [],
    aiShotCount: 0,
  };

  function nearestBlueOutfield() {
    let best = -1;
    let bestD = Infinity;
    state.players.forEach((p, i) => {
      if (p.team !== 'blue' || p.role === 'GK') return;
      const d = Math.hypot(p.x - state.ball.x, p.y - state.ball.y);
      if (d < bestD) { bestD = d; best = i; }
    });
    return best;
  }

  function kickoff() {
    resetKickoff(state, formationSpots('blue'), formationSpots('red'));
    state.controlledIdx = nearestBlueOutfield();
  }

  function startMatch() {
    state.score = { blue: 0, red: 0 };
    state.clock = 0;
    state.excitement = 0;
    state.goalScorer = null;
    state.result = '';
    state.confetti = [];
    kickoff();
    state.phase = 'playing';
    whistleBeep();
  }

  function endMatch() {
    state.phase = 'fulltime';
    state.showAim = false;
    state.excitement = 1;
    state.confetti = makeConfetti(1);
    const { blue, red } = state.score;
    state.result = blue > red
      ? 'AZURE FC WIN THE NEON CUP'
      : red > blue
        ? 'CRIMSON FC WIN THE NEON CUP'
        : 'A DRAW AFTER A THRILLER';
    whistleBeep();
  }

  function tick(dt) {
    state.time += dt;
    state.excitement = Math.max(0, state.excitement - dt * 0.4);

    if (state.phase === 'title') {
      state.showAim = false;
      if (input.startPressed()) startMatch();
      return;
    }

    if (state.phase === 'goal') {
      state.showAim = false;
      state.goalTimer -= dt;
      if (state.goalTimer <= 0) {
        state.goalScorer = null;
        kickoff();
        state.phase = 'playing';
      }
      return;
    }

    if (state.phase === 'fulltime') {
      state.showAim = false;
      for (const c of state.confetti) {
        c.y += c.vy * dt;
        c.x += Math.sin(state.time * 2 + c.sway) * 12 * dt;
        c.rot += dt * 0.6;
        if (c.y > H + 12) { c.y = -12; }
      }
      if (input.restartPressed()) startMatch();
      return;
    }

    // ---- playing ----
    state.clock += dt;
    state.showAim = true;
    state.aim.x = input.mouse.x;
    state.aim.y = input.mouse.y;

    // The human controls the blue outfield player nearest the ball.
    state.controlledIdx = nearestBlueOutfield();
    const me = state.players[state.controlledIdx];
    const mv = input.moveVec();
    movePlayer(me, mv.x, mv.y, TUNING.playerTopSpeed, dt);

    // Shoot toward the aim, or pass to the furthest-upfield teammate.
    const dBall = Math.hypot(me.x - state.ball.x, me.y - state.ball.y);
    if (dBall < TUNING.shootRange) {
      if (input.shootPressed()) {
        shootBall(state.ball, me.x, me.y, state.aim.x, state.aim.y, TUNING.shootPower);
        me.lastShotAt = state.time;
        kickBeep();
      } else if (input.passPressed()) {
        let mate = null;
        let bestX = -Infinity;
        for (const p of state.players) {
          if (p.team === 'blue' && p !== me && p.x > bestX) { bestX = p.x; mate = p; }
        }
        if (mate) {
          shootBall(state.ball, me.x, me.y, mate.x + mate.vx * 0.2, mate.y + mate.vy * 0.2, TUNING.passPower);
          me.lastShotAt = state.time;
          kickBeep();
        }
      }
    }

    updateAI(state, dt, state.controlledIdx);
    for (const p of state.players) dribbleTouch(p, state.ball, state.time);
    separatePlayers(state.players);
    const scorer = stepBall(state.ball, dt);
    if (scorer) {
      state.score[scorer] += 1;
      state.goalScorer = TEAMS[scorer].name;
      state.phase = 'goal';
      state.goalTimer = TUNING.goalCelebrate;
      state.excitement = 1;
      goalBeep();
    } else if (state.clock >= TUNING.matchSeconds) {
      state.clock = TUNING.matchSeconds;
      endMatch();
    }
  }

  function frameText() {
    const phase = state.phase === 'playing' ? 'in play'
      : state.phase === 'title' ? 'at the title screen'
      : state.phase === 'goal' ? 'celebrating a goal'
      : 'at full time';
    return `Neon Cup Soccer, ${phase}. Azure FC ${state.score.blue} - ${state.score.red} Crimson FC, ${fmtClock(state.clock)}.`;
  }

  // Fixed 60 Hz timestep with an accumulator.
  const STEP = 1 / 60;
  let acc = 0;
  let last = performance.now();
  function frame(now) {
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.25) dt = 0.25;
    acc += dt;
    let steps = 0;
    while (acc >= STEP && steps < 5) {
      tick(STEP);
      acc -= STEP;
      steps++;
    }
    if (steps === 5) acc = 0;
    render(ctx, state);
    statusEl.textContent = frameText();
    input.endFrame();
    requestAnimationFrame(frame);
  }
  kickoff();
  requestAnimationFrame(frame);
}
