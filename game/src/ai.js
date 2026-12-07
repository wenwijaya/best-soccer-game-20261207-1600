// Sunset Strikers — team brains: formations, chasing, marking, goalkeeper
// positioning and when the AI decides to shoot. No module here touches the
// canvas; it only sets each player's desired velocity.

import { PITCH, TEAMS } from './config.js';
import { ballCarrier, goalkeeperDive, nearestPlayerToBall } from './physics.js';

const CENTRE_Y = (PITCH.top + PITCH.bottom) / 2;
const PITCH_WIDTH = PITCH.right - PITCH.left;

/** Home spots for a five-a-side team, as fractions across its own half. */
function formationSpots(team) {
  const dir = TEAMS[team].attackDirection;
  const own = dir === 1 ? PITCH.left : PITCH.right;
  const sign = dir;
  const at = (fraction, yFraction) => ({
    x: own + sign * PITCH_WIDTH * fraction,
    y: PITCH.top + (PITCH.bottom - PITCH.top) * yFraction,
  });
  return [
    at(0.05, 0.5), // goalkeeper
    at(0.3, 0.28), // defender
    at(0.3, 0.72), // defender
    at(0.55, 0.32), // forward
    at(0.55, 0.68), // forward
  ];
}

export function buildTeam(team) {
  const spots = formationSpots(team);
  return spots.map((spot, i) => ({
    id: `${team}-${i}`,
    team,
    role: i === 0 ? 'goalkeeper' : i < 3 ? 'defender' : 'forward',
    number: i + 1,
    homeX: spot.x,
    homeY: spot.y,
    x: spot.x,
    y: spot.y,
    vx: 0,
    vy: 0,
    stamina: 100,
    sprinting: false,
    controlled: false,
    celebrate: 0,
  }));
}

function moveToward(player, targetX, targetY, speed, dt) {
  const dx = targetX - player.x;
  const dy = targetY - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) {
    player.vx *= 0.8;
    player.vy *= 0.8;
    return;
  }
  player.vx = (dx / dist) * speed;
  player.vy = (dy / dist) * speed;
}

/** Shift a home spot toward the ball: the team shape follows play. */
function shiftedHome(player, ball, team) {
  const dir = TEAMS[team].attackDirection;
  const ballBias = (ball.x - (PITCH.left + PITCH.right) / 2) / PITCH_WIDTH;
  const shiftX = ballBias * PITCH_WIDTH * 0.28 * dir;
  const shiftY = (ball.y - CENTRE_Y) * 0.22;
  return { x: player.homeX + shiftX, y: player.homeY + shiftY };
}

function goalkeeperThink(keeper, ball, dt) {
  const dir = TEAMS[keeper.team].attackDirection;
  const ownLine = dir === 1 ? PITCH.left : PITCH.right;
  const guardX = ownLine + dir * 34;
  const ballDist = Math.hypot(ball.x - keeper.x, ball.y - keeper.y);
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  const ballComing = dir === 1 ? ball.vx < -260 : ball.vx > 260;
  if (ballComing && ballDist < 260) {
    goalkeeperDive(keeper, ball);
    return;
  }
  // Shuffle along the line, tracking the ball's angle on goal.
  const trackY = CENTRE_Y + (ball.y - CENTRE_Y) * 0.42;
  const clampedY = Math.max(CENTRE_Y - 64, Math.min(CENTRE_Y + 64, trackY));
  moveToward(keeper, guardX, clampedY, ballDist < 320 ? 260 : 150, dt);
}

function outfieldThink(player, teammates, opponents, ball, dt) {
  const carrier = ballCarrier([...teammates, ...opponents], ball);
  const myTeamHasIt = carrier && carrier.team === player.team;
  const iAmClosest = nearestPlayerToBall(teammates, ball) === player;
  const ballClose = Math.hypot(ball.x - player.x, ball.y - player.y);

  if (myTeamHasIt) {
    if (carrier === player) return; // the carrier is driven by input or AI below
    // Support run: push up-field into space beside the carrier.
    const dir = TEAMS[player.team].attackDirection;
    const home = shiftedHome(player, ball, player.team);
    const supportX = home.x + dir * 70;
    const supportY = player.homeY < CENTRE_Y ? player.homeY - 30 : player.homeY + 30;
    moveToward(player, supportX, supportY, 190, dt);
    return;
  }
  if (iAmClosest && ballClose < 420) {
    // Press the ball: chase it down and win it back. Each presser aims at
    // a slightly different point around the ball, so two of them never
    // stack on top of each other.
    const lane = (player.number % 2 === 0 ? 1 : -1) * 34;
    const depth = ((player.number % 3) - 1) * 30;
    moveToward(player, ball.x + lane, ball.y + depth, 235, dt);
    return;
  }
  // Otherwise hold the shifted shape and mark the nearest opponent.
  const home = shiftedHome(player, ball, player.team);
  const nearestOpponent = nearestPlayerToBall(opponents, { x: home.x, y: home.y });
  if (nearestOpponent && Math.hypot(nearestOpponent.x - home.x, nearestOpponent.y - home.y) < 90) {
    moveToward(player, nearestOpponent.x, nearestOpponent.y, 170, dt);
  } else {
    moveToward(player, home.x, home.y, 175, dt);
  }
}

/**
 * Decide for one AI-controlled outfield player who has the ball: dribble
 * toward goal, pass to a better-placed teammate, or shoot when in range.
 * Returns 'pass' | 'shoot' | null, plus the chosen target in `decision`.
 */
export function decideWithBall(player, teammates, ball) {
  const dir = TEAMS[player.team].attackDirection;
  const goalX = dir === 1 ? PITCH.right : PITCH.left;
  const distToGoal = Math.abs(goalX - ball.x);
  const goalAngle = Math.abs(ball.y - CENTRE_Y);
  if (distToGoal < 300 && goalAngle < 150) {
    // In range: pick a corner and shoot.
    const corner = ball.y < CENTRE_Y ? CENTRE_Y - 52 : CENTRE_Y + 52;
    return { action: 'shoot', x: goalX, y: corner };
  }
  // Pass sideways or forward to the teammate with the most space.
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teammates) {
    if (mate === player) continue;
    const forward = (mate.x - player.x) * dir;
    const space = Math.min(
      ...teammates
        .filter((t) => t.team !== player.team)
        .map((o) => Math.hypot(o.x - mate.x, o.y - mate.y)),
    );
    const score = forward * 0.6 + space;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  if (best && Math.random() < 0.5) return { action: 'pass', target: best };
  return { action: 'dribble' };
}

/** Step every AI player of one team for a frame. */
export function stepTeamAI(teamPlayers, opponents, ball, dt) {
  for (const player of teamPlayers) {
    if (player.controlled) continue;
    if (player.role === 'goalkeeper') {
      goalkeeperThink(player, ball, dt);
      continue;
    }
    const carrier = ballCarrier([...teamPlayers, ...opponents], ball);
    if (carrier === player) {
      // AI carrier: run at the goal, letting decideWithBall pick the moment.
      const dir = TEAMS[player.team].attackDirection;
      const goalX = dir === 1 ? PITCH.right : PITCH.left;
      moveToward(player, goalX, CENTRE_Y + (player.y - CENTRE_Y) * 0.4, 225, dt);
      continue;
    }
    outfieldThink(player, teamPlayers, opponents, ball, dt);
  }
}
