// Sunset Strikers — all sounds are synthesised with WebAudio, so the game
// ships no audio files and plays fully offline. Nothing here runs until the
// player first interacts (browsers require a gesture to start audio).

let audioContext = null;
let muted = false;

function ensureContext() {
  if (audioContext) return audioContext;
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return null;
  audioContext = new AudioCtor();
  return audioContext;
}

/** Call from any user gesture so later sounds are allowed to play. */
export function unlockAudio() {
  const ctx = ensureContext();
  if (ctx && ctx.state === 'suspended') void ctx.resume();
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone({ frequency, endFrequency, duration, type, volume, when = 0 }) {
  if (muted) return;
  const ctx = ensureContext();
  if (!ctx) return;
  const start = ctx.currentTime + when;
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  if (endFrequency !== undefined) {
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency), start + duration);
  }
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain).connect(ctx.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.05);
}

function noiseBurst({ duration, volume, lowpass, when = 0 }) {
  if (muted) return;
  const ctx = ensureContext();
  if (!ctx) return;
  const start = ctx.currentTime + when;
  const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(start);
}

/** A short thump when a foot meets the ball; harder kicks thump lower. */
export function playKick(power = 0.5) {
  tone({ frequency: 150 - power * 60, endFrequency: 55, duration: 0.12, type: 'sine', volume: 0.25 + power * 0.35 });
  noiseBurst({ duration: 0.06, volume: 0.12 + power * 0.12, lowpass: 900 });
}

/** Two short blasts for kick-off, one long blast for full time. */
export function playWhistle(long = false) {
  if (long) {
    tone({ frequency: 2350, duration: 1.1, type: 'square', volume: 0.08 });
    tone({ frequency: 2470, duration: 1.1, type: 'square', volume: 0.05 });
    return;
  }
  tone({ frequency: 2350, duration: 0.22, type: 'square', volume: 0.08 });
  tone({ frequency: 2350, duration: 0.22, type: 'square', volume: 0.08, when: 0.3 });
}

/** The crowd roars: filtered noise swells, then settles. */
export function playGoalCheer() {
  noiseBurst({ duration: 1.6, volume: 0.5, lowpass: 2400 });
  noiseBurst({ duration: 1.1, volume: 0.35, lowpass: 1800, when: 0.25 });
  tone({ frequency: 660, endFrequency: 990, duration: 0.5, type: 'triangle', volume: 0.06, when: 0.05 });
}

/** A soft tick for menu moves and passes. */
export function playClick() {
  tone({ frequency: 880, duration: 0.06, type: 'triangle', volume: 0.12 });
}

/** A dull bump when the ball rattles a post. */
export function playPostClang() {
  tone({ frequency: 420, endFrequency: 190, duration: 0.18, type: 'triangle', volume: 0.22 });
  noiseBurst({ duration: 0.08, volume: 0.15, lowpass: 3200 });
}
