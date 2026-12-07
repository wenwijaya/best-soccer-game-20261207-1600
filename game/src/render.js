// Sunset Strikers — everything drawn on the canvas: the stadium stands and
// crowd, the marked pitch, the goals and nets, the players and the ball, the
// scoreboard, the clock, banners and the menu. It reads match state only.

import { CANVAS_HEIGHT, CANVAS_WIDTH, CROWD_DENSITY, CROWD_ROWS, PITCH, TEAMS } from './config.js';
import { ballSpeed } from './physics.js';
import { formatClock } from './match.js';

const CENTRE = { x: (PITCH.left + PITCH.right) / 2, y: (PITCH.top + PITCH.bottom) / 2 };
const STAND_COLOURS = ['#e8e4d8', '#ffd23e', '#ff5a2a', '#2a7bff', '#37d67a', '#f2f2f2', '#ff8fb2'];

// Deterministic crowd seats: same faces every frame, seeded by seat index.
const crowdSeats = buildCrowdSeats();
const sideCrowdSeats = buildSideCrowdSeats();

function buildSideCrowdSeats() {
  const random = seededRandom(77031207);
  const seats = [];
  for (let y = PITCH.top + 12; y < PITCH.bottom - 8; y += 13) {
    for (const xBase of [PITCH.left - 52, PITCH.right + 14]) {
      for (let col = 0; col < 3; col++) {
        if (random() > CROWD_DENSITY) continue;
        seats.push({
          x: xBase + col * 13 + random() * 5,
          y: y + random() * 4,
          colour: STAND_COLOURS[Math.floor(random() * STAND_COLOURS.length)],
          phase: random() * Math.PI * 2,
          size: 4.5 + random() * 2,
        });
      }
    }
  }
  return seats;
}

function seededRandom(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function buildCrowdSeats() {
  const random = seededRandom(20261207);
  const seats = [];
  const band = 34; // stand depth above and below the pitch
  for (let row = 0; row < CROWD_ROWS; row++) {
    const yTop = PITCH.top - band + row * (band / CROWD_ROWS) + 6;
    const yBottom = PITCH.bottom + 8 + row * (band / CROWD_ROWS);
    const step = 13;
    for (let x = PITCH.left - 52; x < PITCH.right + 52; x += step) {
      if (random() > CROWD_DENSITY) continue;
      seats.push({
        x: x + random() * 6,
        yTop: yTop + random() * 3,
        yBottom: yBottom + random() * 3,
        colour: STAND_COLOURS[Math.floor(random() * STAND_COLOURS.length)],
        phase: random() * Math.PI * 2,
        size: 4.5 + random() * 2,
      });
    }
  }
  return seats;
}

function drawStands(ctx, match, time) {
  ctx.fillStyle = '#1b2a44';
  ctx.fillRect(0, 0, CANVAS_WIDTH, PITCH.top - 6);
  ctx.fillRect(0, PITCH.bottom + 6, CANVAS_WIDTH, CANVAS_HEIGHT - PITCH.bottom - 6);
  ctx.fillStyle = '#24365a';
  ctx.fillRect(0, 0, PITCH.left - 6, CANVAS_HEIGHT);
  ctx.fillRect(PITCH.right + 6, 0, CANVAS_WIDTH - PITCH.right - 6, CANVAS_HEIGHT);
  // Floodlight glow at the corners.
  ctx.fillStyle = 'rgba(255, 244, 200, 0.10)';
  ctx.beginPath();
  ctx.arc(60, 60, 90, 0, Math.PI * 2);
  ctx.arc(CANVAS_WIDTH - 60, 60, 90, 0, Math.PI * 2);
  ctx.fill();
  // The crowd: dots that bob gently, and leap when a goal goes in.
  const jump = match.crowdExcitement;
  for (const seat of crowdSeats) {
    const wave = Math.sin(time * 2.2 + seat.phase) * 1.5;
    const leap = jump * Math.abs(Math.sin(time * 9 + seat.phase)) * 12;
    ctx.fillStyle = seat.colour;
    ctx.beginPath();
    ctx.arc(seat.x, seat.yTop - leap + wave, seat.size, 0, Math.PI * 2);
    ctx.arc(seat.x, seat.yBottom - leap + wave, seat.size, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const seat of sideCrowdSeats) {
    const wave = Math.sin(time * 2.2 + seat.phase) * 1.5;
    const leap = jump * Math.abs(Math.sin(time * 9 + seat.phase)) * 12;
    ctx.fillStyle = seat.colour;
    ctx.beginPath();
    ctx.arc(seat.x, seat.y - leap + wave, seat.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPitch(ctx) {
  // Grass stripes, mown in alternating bands.
  const stripeWidth = (PITCH.right - PITCH.left) / 12;
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2a8f3c';
    ctx.fillRect(PITCH.left + i * stripeWidth, PITCH.top, stripeWidth + 1, PITCH.bottom - PITCH.top);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(CENTRE.x, PITCH.top);
  ctx.lineTo(CENTRE.x, PITCH.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(CENTRE.x, CENTRE.y, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(CENTRE.x, CENTRE.y, 5, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [1, -1]) {
    const x = side === 1 ? PITCH.left : PITCH.right;
    const dir = side === 1 ? 1 : -1;
    ctx.strokeRect(Math.min(x, x + dir * 150), CENTRE.y - 150, 150, 300);
    ctx.strokeRect(Math.min(x, x + dir * 62), CENTRE.y - 84, 62, 168);
    ctx.beginPath();
    ctx.arc(x + dir * 104, CENTRE.y, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc.
    ctx.beginPath();
    ctx.arc(x + dir * 104, CENTRE.y, 62, side === 1 ? -0.93 : Math.PI - 0.93, side === 1 ? 0.93 : Math.PI + 0.93);
    ctx.stroke();
  }
  // Corner arcs: only the quarter that faces the pitch.
  const corners = [
    [PITCH.left, PITCH.top, 0, Math.PI / 2],
    [PITCH.right, PITCH.top, Math.PI / 2, Math.PI],
    [PITCH.left, PITCH.bottom, -Math.PI / 2, 0],
    [PITCH.right, PITCH.bottom, Math.PI, (Math.PI * 3) / 2],
  ];
  for (const [cx, cy, start, end] of corners) {
    ctx.beginPath();
    ctx.arc(cx, cy, 18, start, end);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  for (const side of [1, -1]) {
    const x = side === 1 ? PITCH.left : PITCH.right;
    const dir = side === 1 ? -1 : 1; // net sticks out past the goal line
    // Net box.
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(Math.min(x, x + dir * PITCH.goalDepth), CENTRE.y - PITCH.goalMouthHalf, PITCH.goalDepth, PITCH.goalMouthHalf * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      const ny = CENTRE.y - PITCH.goalMouthHalf + (i * PITCH.goalMouthHalf * 2) / 5;
      ctx.beginPath();
      ctx.moveTo(Math.min(x, x + dir * PITCH.goalDepth), ny);
      ctx.lineTo(Math.max(x, x + dir * PITCH.goalDepth), ny);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x, CENTRE.y - PITCH.goalMouthHalf);
    ctx.lineTo(x, CENTRE.y + PITCH.goalMouthHalf);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, CENTRE.y - PITCH.goalMouthHalf, 5, 0, Math.PI * 2);
    ctx.arc(x, CENTRE.y + PITCH.goalMouthHalf, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }
}

function drawPlayer(ctx, player, time) {
  const team = TEAMS[player.team];
  const bob = player.celebrate > 0 ? Math.abs(Math.sin(time * 10 + player.number)) * 10 : 0;
  const x = player.x;
  const y = player.y - bob;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + 10, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring, so the human always finds their player.
  if (player.controlled) {
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, 20 + Math.sin(time * 5) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Body: kit circle with trim ring and shirt number.
  ctx.fillStyle = team.kit;
  ctx.beginPath();
  ctx.arc(x, y, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.kitTrim;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = team.skin;
  ctx.beginPath();
  ctx.arc(x, y - 4, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), x, y + 5);
  // Sprint puff when the player is running hard.
  if (player.sprinting) {
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.arc(x - Math.sign(player.vx || 1) * 14, y + 8, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBall(ctx, ball) {
  // Shadow stays on the grass; the ball rises above it on shots.
  const lift = ball.z * 0.55;
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 6, 8, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  const y = ball.y - lift;
  const speed = ballSpeed(ball);
  // Motion trail when the ball flies.
  if (speed > 380) {
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ball.x - (ball.vx / speed) * 26, y - (ball.vy / speed) * 26);
    ctx.lineTo(ball.x, y);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, y, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1b1b1b';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Classic pentagon patches, rotated by the ball's spin.
  ctx.fillStyle = '#1b1b1b';
  const patchAngle = ball.spin;
  ctx.beginPath();
  ctx.arc(ball.x + Math.cos(patchAngle) * 3, y + Math.sin(patchAngle) * 3, 2.4, 0, Math.PI * 2);
  ctx.arc(ball.x - Math.cos(patchAngle) * 3, y - Math.sin(patchAngle) * 3, 2, 0, Math.PI * 2);
  ctx.fill();
}

function drawConfetti(ctx, pieces) {
  for (const piece of pieces) {
    ctx.save();
    ctx.translate(piece.x, piece.y);
    ctx.rotate(piece.angle);
    ctx.globalAlpha = Math.max(0, Math.min(1, piece.life));
    ctx.fillStyle = piece.colour;
    ctx.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawScoreboard(ctx, match) {
  const boardX = CENTRE.x - 190;
  const boardY = 36;
  const boardHeight = 76;
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = '15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Sunset Cup Final · 5-a-side · 2:00', CENTRE.x, boardY - 14);
  ctx.fillStyle = 'rgba(10, 16, 28, 0.88)';
  roundRect(ctx, boardX, boardY, 380, boardHeight, 10);
  ctx.fill();
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = 2;
  roundRect(ctx, boardX, boardY, 380, boardHeight, 10);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ff8a5c';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('EMBER', CENTRE.x - 118, boardY + 26);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`${match.score.ember}  :  ${match.score.azure}`, CENTRE.x, boardY + 26);
  ctx.fillStyle = '#7db4ff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('AZURE', CENTRE.x + 118, boardY + 26);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText(`⏱ ${formatClock(match.clock)}`, CENTRE.x, boardY + 60);
}

function drawStaminaBar(ctx, match) {
  const player = match.controlled;
  if (!player || match.phase !== 'playing') return;
  const barX = 24;
  const barY = CANVAS_HEIGHT - 88;
  ctx.fillStyle = 'rgba(10, 16, 28, 0.8)';
  roundRect(ctx, barX - 8, barY - 8, 224, 48, 8);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`YOU · #${player.number} ${TEAMS[player.team].name}`, barX, barY + 2);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(barX, barY + 14, 200, 8);
  ctx.fillStyle = player.stamina > 30 ? '#37d67a' : '#ff5a2a';
  ctx.fillRect(barX, barY + 14, 200 * (player.stamina / 100), 8);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('STAMINA — hold SHIFT to sprint', barX, barY + 32);
}

function drawControlsHint(ctx, match) {
  if (match.phase !== 'playing' && match.phase !== 'countdown') return;
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '14px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText('WASD / arrows move · SPACE pass · CLICK shoot · TAB switch · P pause · M mute', CANVAS_WIDTH - 24, CANVAS_HEIGHT - 22);
  ctx.textAlign = 'left';
  ctx.fillText('Click anywhere to shoot toward it', 24, CANVAS_HEIGHT - 22);
}

function drawBanner(ctx, match) {
  const banner = match.banner;
  if (!banner) return;
  const big = banner.text === 'GOAL!' || banner.text === 'FULL TIME';
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const scale = big ? 1 + Math.sin(match.phaseTime * 6) * 0.03 : 1;
  ctx.translate(CENTRE.x, 300);
  ctx.scale(scale, scale);
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(10,16,28,0.85)';
  ctx.strokeText(banner.text, 0, 0);
  ctx.fillStyle = banner.text === 'GOAL!' ? '#ffd23e' : '#ffffff';
  ctx.fillText(banner.text, 0, 0);
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.lineWidth = 6;
  ctx.strokeText(banner.sub, 0, 62);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(banner.sub, 0, 62);
  ctx.restore();
}

function drawMenu(ctx, match, time) {
  ctx.fillStyle = 'rgba(8, 14, 26, 0.72)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 92px system-ui, sans-serif';
  ctx.fillText('SUNSET STRIKERS', CENTRE.x, 250);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('Ember FC  vs  Azure Rovers — the Sunset Cup Final', CENTRE.x, 330);
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('Five-a-side under the lights. First to the final whistle wins.', CENTRE.x, 372);
  ctx.fillText('WASD or arrows to move · SHIFT to sprint · SPACE to pass · CLICK to shoot', CENTRE.x, 404);
  ctx.fillText('TAB switches player · P pauses · R restarts · M mutes', CENTRE.x, 432);
  const pulse = 0.65 + Math.sin(time * 4) * 0.35;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('Press ENTER or CLICK to kick off', CENTRE.x, 500);
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Two minutes on the clock. Score more than Azure Rovers before full time.', CENTRE.x, 548);
}

function drawFullTimePanel(ctx, match) {
  ctx.fillStyle = 'rgba(8, 14, 26, 0.66)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px system-ui, sans-serif';
  const { ember, azure } = match.score;
  ctx.fillText(`Ember FC ${ember} — ${azure} Azure Rovers`, CENTRE.x, 430);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  const result =
    ember > azure ? 'Ember FC lift the Sunset Cup!' : azure > ember ? 'Azure Rovers take it this time.' : 'Honours even at the Sunset Stadium.';
  ctx.fillText(result, CENTRE.x, 478);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('Press R to play again', CENTRE.x, 530);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(8, 14, 26, 0.6)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PAUSED', CENTRE.x, CENTRE.y);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Press P to resume', CENTRE.x, CENTRE.y + 56);
}

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

export function drawGame(ctx, match, time, paused) {
  ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.fillStyle = '#0c1420';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  drawStands(ctx, match, time);
  drawPitch(ctx);
  drawGoals(ctx);
  const players = [...match.azure, ...match.ember].sort((a, b) => a.y - b.y);
  for (const player of players) drawPlayer(ctx, player, time);
  drawBall(ctx, match.ball);
  drawConfetti(ctx, match.confetti);
  drawScoreboard(ctx, match);
  drawStaminaBar(ctx, match);
  drawControlsHint(ctx, match);
  drawBanner(ctx, match);
  if (match.phase === 'menu') drawMenu(ctx, match, time);
  if (match.phase === 'fulltime') drawFullTimePanel(ctx, match);
  if (paused) drawPaused(ctx);
}
