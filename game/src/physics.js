// Sunset Strikers — ball and player physics: friction, wall bounces, goal
// mouths, posts, dribbling, passing and shooting. Pure functions over plain
// state objects, so the match module can step them without the renderer.

import {
  BALL_FRICTION,
  BALL_RADIUS,
  BALL_STOP_SPEED,
  GOALKEEPER_DIVE_SPEED,
  PASS_SPEED,
  PITCH,
  PLAYER_RADIUS,
  POSSESSION_RADIUS,
  SHOT_SPEED,
  TACKLE_RADIUS,
} from './config.js';

export function makeBall() {
  return {
    x: (PITCH.left + PITCH.right) / 2,
    y: (PITCH.top + PITCH.bottom) / 2,
    vx: 0,
    vy: 0,
    // Height above the pitch: a shot rises and falls, its shadow stays below.
    z: 0,
    vz: 0,
    spin: 0,
    lastTouch: null, // 'ember' | 'azure' | null
  };
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

function insideGoalMouth(y) {
  const centre = (PITCH.top + PITCH.bottom) / 2;
  return Math.abs(y - centre) < PITCH.goalMouthHalf;
}

/**
 * Step the ball one frame. Returns 'goal-ember' | 'goal-azure' | 'post' |
 * null: which goal was scored (the team that scored), or a post clang.
 */
export function stepBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const damp = Math.exp(-BALL_FRICTION * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  if (ballSpeed(ball) < BALL_STOP_SPEED) {
    ball.vx = 0;
    ball.vy = 0;
  }
  // Height arc: gravity pulls a rising shot back to the grass.
  ball.z += ball.vz * dt;
  ball.vz -= 520 * dt;
  if (ball.z <= 0) {
    ball.z = 0;
    ball.vz = 0;
  }
  ball.spin += ballSpeed(ball) * dt * 0.02;

  // Goal mouths: the ball crosses the line and lands in the net.
  if (ball.x - BALL_RADIUS < PITCH.left && insideGoalMouth(ball.y)) {
    return 'goal-azure'; // Azure attacked left, so a left goal is theirs.
  }
  if (ball.x + BALL_RADIUS > PITCH.right && insideGoalMouth(ball.y)) {
    return 'goal-ember';
  }
  // Posts: the ball clips the mouth's edge and rattles away.
  const centreY = (PITCH.top + PITCH.bottom) / 2;
  for (const postY of [centreY - PITCH.goalMouthHalf, centreY + PITCH.goalMouthHalf]) {
    for (const postX of [PITCH.left, PITCH.right]) {
      const dx = ball.x - postX;
      const dy = ball.y - postY;
      const dist = Math.hypot(dx, dy);
      if (dist < BALL_RADIUS + 4 && dist > 0.001) {
        const nx = dx / dist;
        const ny = dy / dist;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 2 * dot * nx;
          ball.vy -= 2 * dot * ny;
          ball.x = postX + nx * (BALL_RADIUS + 4);
          ball.y = postY + ny * (BALL_RADIUS + 4);
          return 'post';
        }
      }
    }
  }
  // Walls: bounce everywhere except through an open mouth.
  if (ball.x - BALL_RADIUS < PITCH.left) {
    ball.x = PITCH.left + BALL_RADIUS;
    ball.vx = Math.abs(ball.vx) * 0.72;
  }
  if (ball.x + BALL_RADIUS > PITCH.right) {
    ball.x = PITCH.right - BALL_RADIUS;
    ball.vx = -Math.abs(ball.vx) * 0.72;
  }
  if (ball.y - BALL_RADIUS < PITCH.top) {
    ball.y = PITCH.top + BALL_RADIUS;
    ball.vy = Math.abs(ball.vy) * 0.72;
  }
  if (ball.y + BALL_RADIUS > PITCH.bottom) {
    ball.y = PITCH.bottom - BALL_RADIUS;
    ball.vy = -Math.abs(ball.vy) * 0.72;
  }
  return null;
}

/** The closest player of either team to the ball, within reach. */
export function nearestPlayerToBall(players, ball, maxDistance = Infinity) {
  let best = null;
  let bestDist = maxDistance;
  for (const player of players) {
    const dist = Math.hypot(player.x - ball.x, player.y - ball.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = player;
    }
  }
  return best;
}

/** Who has the ball right now: the nearest player inside possession range. */
export function ballCarrier(players, ball) {
  return nearestPlayerToBall(players, ball, POSSESSION_RADIUS);
}

/**
 * A player runs into the ball: nudge it ahead of them (dribbling) or, when
 * the ball is fast and loose, block it and take the touch.
 */
export function collidePlayerBall(player, ball) {
  const dx = ball.x - player.x;
  const dy = ball.y - player.y;
  const dist = Math.hypot(dx, dy);
  const minDist = PLAYER_RADIUS + BALL_RADIUS;
  if (dist >= minDist || dist < 0.001) return;
  const nx = dx / dist;
  const ny = dy / dist;
  const playerSpeed = Math.hypot(player.vx, player.vy);
  if (ballSpeed(ball) > 320) {
    // A fast ball is trapped: kill most of its speed, take the touch.
    ball.vx *= 0.25;
    ball.vy *= 0.25;
    ball.lastTouch = player.team;
  } else {
    // Dribbling: the ball rolls just ahead of the carrier's feet.
    const push = Math.max(60, playerSpeed * 0.9);
    ball.vx = nx * push + player.vx * 0.55;
    ball.vy = ny * push + player.vy * 0.55;
    ball.lastTouch = player.team;
  }
  ball.x = player.x + nx * minDist;
  ball.y = player.y + ny * minDist;
}

/** Two players cannot occupy the same spot: push them gently apart. */
export function separatePlayers(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const minDist = PLAYER_RADIUS * 2 - 2;
  if (dist >= minDist || dist < 0.001) return;
  const nx = dx / dist;
  const ny = dy / dist;
  const push = (minDist - dist) / 2;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
}

/** Keep a player inside the pitch (goalkeepers may step into their box only). */
export function clampPlayerToPitch(player) {
  player.x = Math.max(PITCH.left + PLAYER_RADIUS, Math.min(PITCH.right - PLAYER_RADIUS, player.x));
  player.y = Math.max(PITCH.top + PLAYER_RADIUS, Math.min(PITCH.bottom - PLAYER_RADIUS, player.y));
}

/** Pass the ball from `from` toward `to` (a teammate), with a small lead. */
export function passBall(ball, from, to) {
  const leadX = to.x + (to.vx || 0) * 0.18;
  const leadY = to.y + (to.vy || 0) * 0.18;
  const dx = leadX - ball.x;
  const dy = leadY - ball.y;
  const dist = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / dist) * PASS_SPEED;
  ball.vy = (dy / dist) * PASS_SPEED;
  ball.vz = 60; // a pass lifts slightly off the grass
  ball.lastTouch = from.team;
}

/** Shoot at a point: fast, rising, and hard to save. */
export function shootBall(ball, from, targetX, targetY) {
  const dx = targetX - ball.x;
  const dy = targetY - ball.y;
  const dist = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / dist) * SHOT_SPEED;
  ball.vy = (dy / dist) * SHOT_SPEED;
  ball.vz = 190;
  ball.lastTouch = from.team;
}

/** A goalkeeper dives across the mouth toward the ball's line. */
export function goalkeeperDive(keeper, ball) {
  const dx = ball.x - keeper.x;
  const dy = ball.y - keeper.y;
  const dist = Math.hypot(dx, dy) || 1;
  keeper.vx = (dx / dist) * GOALKEEPER_DIVE_SPEED;
  keeper.vy = (dy / dist) * GOALKEEPER_DIVE_SPEED;
}

export { TACKLE_RADIUS };
