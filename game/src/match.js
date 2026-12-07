// Sunset Strikers — the match itself: phases, clock, score, stamina, player
// switching, passes, shots and goal celebrations. It owns the state; the
// renderer only draws what this module reports.

import {
  GOAL_CELEBRATION_SECONDS,
  KICKOFF_COUNTDOWN_SECONDS,
  MATCH_LENGTH_SECONDS,
  PITCH,
  PLAYER_ACCELERATION,
  PLAYER_RADIUS,
  PLAYER_SPEED,
  PLAYER_SPRINT_SPEED,
  STAMINA_MAX,
  STAMINA_MIN_TO_SPRINT,
  STAMINA_REGEN,
  STAMINA_SPRINT_DRAIN,
  TEAMS,
} from './config.js';
import { buildTeam, decideWithBall, stepTeamAI } from './ai.js';
import { playGoalCheer, playKick, playPostClang, playWhistle } from './audio.js';
import {
  ballCarrier,
  clampPlayerToPitch,
  collidePlayerBall,
  makeBall,
  nearestPlayerToBall,
  passBall,
  separatePlayers,
  shootBall,
  stepBall,
} from './physics.js';

const CENTRE = { x: (PITCH.left + PITCH.right) / 2, y: (PITCH.top + PITCH.bottom) / 2 };

export function createMatch(scene = 'kickoff') {
  const match = {
    phase: 'menu', // menu | countdown | playing | celebrating | fulltime
    phaseTime: 0,
    clock: MATCH_LENGTH_SECONDS,
    score: { ember: 0, azure: 0 },
    ball: makeBall(),
    ember: buildTeam('ember'),
    azure: buildTeam('azure'),
    controlled: null, // the Ember player the human drives
    confetti: [],
    crowdExcitement: 0, // 0..1, how wildly the crowd jumps
    lastGoal: null, // 'ember' | 'azure' | null
    banner: null, // { text, sub, timeLeft }
    passCooldown: 0,
    shootCooldown: 0,
    aiDecisionCooldown: 0,
    message: '',
  };
  match.controlled = match.ember[3];
  match.controlled.controlled = true;
  if (scene === 'kickoff') startCountdown(match);
  if (scene === 'attack') stageAttackScene(match);
  if (scene === 'goal') stageGoalScene(match);
  if (scene === 'fulltime') stageFullTimeScene(match);
  return match;
}

function allPlayers(match) {
  return [...match.ember, ...match.azure];
}

function resetPositions(match, concedingTeam) {
  for (const player of allPlayers(match)) {
    player.x = player.homeX;
    player.y = player.homeY;
    player.vx = 0;
    player.vy = 0;
    player.celebrate = 0;
  }
  // The team that conceded kicks off from the centre spot.
  const kickoffTeam = match[concedingTeam];
  const striker = kickoffTeam[3];
  striker.x = CENTRE.x - TEAMS[concedingTeam].attackDirection * 26;
  striker.y = CENTRE.y + 14;
  const partner = kickoffTeam[4];
  partner.x = CENTRE.x - TEAMS[concedingTeam].attackDirection * 26;
  partner.y = CENTRE.y - 14;
  match.ball = makeBall();
  match.ball.lastTouch = concedingTeam;
}

function startCountdown(match) {
  match.phase = 'countdown';
  match.phaseTime = 0;
  match.banner = { text: 'KICK OFF', sub: 'Ember FC vs Azure Rovers', timeLeft: KICKOFF_COUNTDOWN_SECONDS };
}

export function startMatch(match) {
  resetPositions(match, 'ember');
  match.score = { ember: 0, azure: 0 };
  match.clock = MATCH_LENGTH_SECONDS;
  match.lastGoal = null;
  match.confetti = [];
  match.crowdExcitement = 0;
  startCountdown(match);
}

function burstConfetti(match, x, y) {
  const colours = ['#ffd23e', '#ff5a2a', '#2a7bff', '#ffffff', '#37d67a'];
  for (let i = 0; i < 140; i++) {
    match.confetti.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 420,
      vy: -Math.random() * 380 - 60,
      size: 4 + Math.random() * 5,
      colour: colours[i % colours.length],
      life: 1.6 + Math.random() * 0.9,
      spin: (Math.random() - 0.5) * 12,
      angle: Math.random() * Math.PI,
    });
  }
}

function onGoal(match, scoringTeam) {
  match.score[scoringTeam] += 1;
  match.lastGoal = scoringTeam;
  match.phase = 'celebrating';
  match.phaseTime = 0;
  match.crowdExcitement = 1;
  const scorerName = TEAMS[scoringTeam].name;
  match.banner = {
    text: 'GOAL!',
    sub: `${scorerName} score — ${match.score.ember} : ${match.score.azure}`,
    timeLeft: GOAL_CELEBRATION_SECONDS,
  };
  const goalX = scoringTeam === 'ember' ? PITCH.right : PITCH.left;
  burstConfetti(match, goalX, CENTRE.y);
  for (const player of match[scoringTeam]) player.celebrate = GOAL_CELEBRATION_SECONDS;
  playGoalCheer();
}

function endMatch(match) {
  match.phase = 'fulltime';
  match.phaseTime = 0;
  match.clock = 0;
  const { ember, azure } = match.score;
  match.banner = {
    text: 'FULL TIME',
    sub:
      ember > azure
        ? 'Ember FC win the Sunset Cup!'
        : azure > ember
          ? 'Azure Rovers win the Sunset Cup!'
          : 'Dead level — a draw under the lights!',
    timeLeft: Infinity,
  };
  playWhistle(true);
}

function switchToNearestTeammate(match) {
  const candidates = match.ember.filter((p) => p.role !== 'goalkeeper');
  const nearest = nearestPlayerToBall(candidates, match.ball);
  if (nearest && nearest !== match.controlled) {
    match.controlled.controlled = false;
    match.controlled = nearest;
    nearest.controlled = true;
  }
}

function humanControl(match, input, dt) {
  const player = match.controlled;
  const ball = match.ball;
  let dx = 0;
  let dy = 0;
  if (input.held('w', 'arrowup')) dy -= 1;
  if (input.held('s', 'arrowdown')) dy += 1;
  if (input.held('a', 'arrowleft')) dx -= 1;
  if (input.held('d', 'arrowright')) dx += 1;
  const moving = dx !== 0 || dy !== 0;
  const wantsSprint = input.held('shift') && player.stamina > STAMINA_MIN_TO_SPRINT && moving;
  const speed = wantsSprint ? PLAYER_SPRINT_SPEED : PLAYER_SPEED;
  player.sprinting = wantsSprint;
  if (moving) {
    const len = Math.hypot(dx, dy);
    const targetVx = (dx / len) * speed;
    const targetVy = (dy / len) * speed;
    player.vx += (targetVx - player.vx) * Math.min(1, PLAYER_ACCELERATION * dt / speed);
    player.vy += (targetVy - player.vy) * Math.min(1, PLAYER_ACCELERATION * dt / speed);
  } else {
    player.vx *= Math.exp(-8 * dt);
    player.vy *= Math.exp(-8 * dt);
  }
  player.stamina = Math.max(
    0,
    Math.min(STAMINA_MAX, player.stamina + (wantsSprint ? -STAMINA_SPRINT_DRAIN : STAMINA_REGEN) * dt),
  );

  const carrier = ballCarrier(allPlayers(match), ball);
  const iHaveIt = carrier === player;
  match.passCooldown = Math.max(0, match.passCooldown - dt);
  match.shootCooldown = Math.max(0, match.shootCooldown - dt);

  if (input.tapped('tab') || input.tapped('q')) switchToNearestTeammate(match);

  if (iHaveIt && match.passCooldown <= 0 && input.tapped(' ')) {
    const mates = match.ember.filter((p) => p !== player);
    const best = nearestPlayerToBall(mates, { x: input.mouse.x, y: input.mouse.y }, Infinity)
      ?? mates.reduce((a, b) => (a.x > b.x ? a : b));
    passBall(ball, player, best);
    match.passCooldown = 0.45;
    playKick(0.55);
  }
  const click = input.takeClick();
  if (iHaveIt && match.shootCooldown <= 0 && click) {
    shootBall(ball, player, click.x, click.y);
    match.shootCooldown = 0.6;
    playKick(1);
  }
}

function aiCarrierDecisions(match, dt) {
  match.aiDecisionCooldown = Math.max(0, match.aiDecisionCooldown - dt);
  const carrier = ballCarrier(allPlayers(match), match.ball);
  if (!carrier || carrier.controlled || match.aiDecisionCooldown > 0) return;
  const decision = decideWithBall(carrier, match[carrier.team], match.ball);
  if (decision.action === 'shoot') {
    shootBall(match.ball, carrier, decision.x, decision.y);
    playKick(1);
    match.aiDecisionCooldown = 1.2;
  } else if (decision.action === 'pass') {
    passBall(match.ball, carrier, decision.target);
    playKick(0.55);
    match.aiDecisionCooldown = 1.0;
  }
}

function stepPlayers(match, dt) {
  for (const player of allPlayers(match)) {
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    clampPlayerToPitch(player);
    if (!player.controlled) {
      player.stamina = Math.max(0, Math.min(STAMINA_MAX, player.stamina + STAMINA_REGEN * dt));
      player.sprinting = false;
    }
  }
  const players = allPlayers(match);
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) separatePlayers(players[i], players[j]);
  }
  for (const player of players) collidePlayerBall(player, match.ball);
}

function stepConfetti(match, dt) {
  for (const piece of match.confetti) {
    piece.x += piece.vx * dt;
    piece.y += piece.vy * dt;
    piece.vy += 520 * dt;
    piece.angle += piece.spin * dt;
    piece.life -= dt;
  }
  match.confetti = match.confetti.filter((piece) => piece.life > 0 && piece.y < 740);
}

export function stepMatch(match, input, dt) {
  match.phaseTime += dt;
  if (match.banner && Number.isFinite(match.banner.timeLeft)) {
    match.banner.timeLeft -= dt;
    if (match.banner.timeLeft <= 0) match.banner = null;
  }
  match.crowdExcitement = Math.max(0, match.crowdExcitement - dt * 0.25);
  stepConfetti(match, dt);

  if (match.phase === 'menu') {
    // Idle attract mode: the ball sits at the centre spot, teams in shape.
    return;
  }
  if (match.phase === 'countdown') {
    if (match.phaseTime >= KICKOFF_COUNTDOWN_SECONDS) {
      match.phase = 'playing';
      match.phaseTime = 0;
      playWhistle(false);
    }
    return;
  }
  if (match.phase === 'celebrating') {
    stepBall(match.ball, dt);
    stepPlayers(match, dt);
    if (match.phaseTime >= GOAL_CELEBRATION_SECONDS) {
      resetPositions(match, match.lastGoal === 'ember' ? 'azure' : 'ember');
      startCountdown(match);
    }
    return;
  }
  if (match.phase === 'fulltime') {
    stepBall(match.ball, dt);
    return;
  }

  // Playing: the clock runs, humans and AI act, goals are checked.
  match.clock = Math.max(0, match.clock - dt);
  humanControl(match, input, dt);
  stepTeamAI(match.azure, match.ember, match.ball, dt);
  stepTeamAI(match.ember, match.azure, match.ball, dt);
  aiCarrierDecisions(match, dt);
  stepPlayers(match, dt);
  const result = stepBall(match.ball, dt);
  if (result === 'goal-ember') onGoal(match, 'ember');
  else if (result === 'goal-azure') onGoal(match, 'azure');
  else if (result === 'post') playPostClang();

  // The human auto-switches to the teammate nearest the ball when the
  // other team wins it, so they are never stuck chasing from behind.
  const carrier = ballCarrier(allPlayers(match), match.ball);
  if (carrier && carrier.team === 'azure' && Math.random() < dt * 0.8) {
    switchToNearestTeammate(match);
  }
  if (match.clock <= 0) endMatch(match);
}

export function formatClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function matchResultText(match) {
  const { ember, azure } = match.score;
  if (ember > azure) return 'Ember FC win!';
  if (azure > ember) return 'Azure Rovers win!';
  return 'It ends level.';
}

// ---- Deterministic scenes for screenshots (real game state, staged) ----

function stageAttackScene(match) {
  match.phase = 'playing';
  match.clock = 72;
  match.score = { ember: 1, azure: 0 };
  match.lastGoal = 'ember';
  resetPositions(match, 'azure');
  // Ember's striker has beaten the defence and is shaping to shoot.
  const striker = match.ember[4];
  striker.x = 1010;
  striker.y = 330;
  const winger = match.ember[3];
  winger.x = 930;
  winger.y = 430;
  const defender = match.azure[1];
  defender.x = 960;
  defender.y = 300;
  // Azure's forwards drop back to help: one presses, one covers the lane.
  const presser = match.azure[3];
  presser.x = 905;
  presser.y = 285;
  const cover = match.azure[4];
  cover.x = 830;
  cover.y = 430;
  const keeper = match.azure[0];
  keeper.x = PITCH.right - 40;
  keeper.y = 340;
  match.ball.x = 1032;
  match.ball.y = 336;
  match.ball.vx = 60;
  match.ball.vy = 10;
  match.ball.lastTouch = 'ember';
  match.controlled = striker;
  striker.controlled = true;
  winger.controlled = false;
  match.crowdExcitement = 0.55;
}

function stageGoalScene(match) {
  match.phase = 'celebrating';
  match.phaseTime = 0.9;
  match.clock = 41;
  match.score = { ember: 2, azure: 0 };
  match.lastGoal = 'ember';
  resetPositions(match, 'azure');
  match.ball.x = PITCH.right - 8;
  match.ball.y = CENTRE.y - 20;
  match.ball.vx = 40;
  match.banner = { text: 'GOAL!', sub: 'Ember FC score — 2 : 0', timeLeft: GOAL_CELEBRATION_SECONDS - 0.9 };
  burstConfetti(match, PITCH.right - 30, CENTRE.y);
  for (const player of match.ember) player.celebrate = GOAL_CELEBRATION_SECONDS - 0.9;
  match.crowdExcitement = 1;
}

function stageFullTimeScene(match) {
  match.phase = 'fulltime';
  match.clock = 0;
  match.score = { ember: 3, azure: 1 };
  match.lastGoal = 'ember';
  resetPositions(match, 'ember');
  match.banner = {
    text: 'FULL TIME',
    sub: 'Ember FC win the Sunset Cup!',
    timeLeft: Infinity,
  };
  burstConfetti(match, CENTRE.x, CENTRE.y - 60);
  for (const player of match.ember) player.celebrate = 4;
  match.crowdExcitement = 0.9;
}
