// Sunset Strikers — boot and game loop: sizes the canvas, reads the scene
// from the URL, wires input to the match, and steps + draws every frame.

import { CANVAS_HEIGHT, CANVAS_WIDTH, SCENES } from './config.js';
import { toggleMute, unlockAudio } from './audio.js';
import { createInput } from './input.js';
import { createMatch, startMatch, stepMatch } from './match.js';
import { drawGame } from './render.js';

const canvas = document.getElementById('game');
const statusLine = document.getElementById('status');
canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;

const params = new URLSearchParams(window.location.search);
const sceneParam = params.get('scene');
const scene = SCENES.includes(sceneParam) ? sceneParam : 'menu';

const input = createInput(canvas);
const match = createMatch(scene);
let paused = false;
let lastTime = performance.now();
let elapsed = 0;

function announceStatus() {
  if (!statusLine) return;
  const phaseText =
    match.phase === 'menu'
      ? 'Menu. Press Enter to kick off.'
      : match.phase === 'fulltime'
        ? `Full time. Ember FC ${match.score.ember}, Azure Rovers ${match.score.azure}. Press R to play again.`
        : `Playing. Ember FC ${match.score.ember}, Azure Rovers ${match.score.azure}.`;
  statusLine.textContent = `Sunset Strikers. ${phaseText}`;
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  elapsed += dt;

  // Global keys, handled here so they work in every phase.
  if (input.tapped('enter') || input.tapped(' ')) {
    unlockAudio();
    if (match.phase === 'menu') startMatch(match);
  }
  if (input.tapped('p')) paused = !paused;
  if (input.tapped('r')) {
    unlockAudio();
    paused = false;
    startMatch(match);
  }
  if (input.tapped('m')) {
    const isMuted = toggleMute();
    match.message = isMuted ? 'Sound off' : 'Sound on';
  }
  // A click on the menu kicks off; during play the click stays for the
  // match module, which spends it on a shot toward the click point.
  if (match.phase === 'menu') {
    const click = input.takeClick();
    if (click) {
      unlockAudio();
      startMatch(match);
    }
  }

  if (!paused) stepMatch(match, input, dt);
  drawGame(canvas.getContext('2d'), match, elapsed, paused);
  input.endFrame();
  announceStatus();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
