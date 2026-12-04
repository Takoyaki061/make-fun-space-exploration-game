// Tiny synthesized sound: no audio files, just the Web Audio oscillator.
// Created on the first user gesture; silent when the browser forbids it.
let ctx = null;

export function ensureAudio() {
  if (ctx) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
  } catch {
    ctx = null;
  }
}

function blip(freq, dur, type, gainValue, when = 0) {
  if (!ctx) return;
  try {
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(gainValue, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur);
  } catch {
    // Audio is decoration; a failure must never break the game.
  }
}

export function playScanTick() {
  blip(880, 0.06, 'sine', 0.05);
}

export function playDiscovery() {
  blip(523, 0.16, 'sine', 0.09);
  blip(659, 0.16, 'sine', 0.09, 0.12);
  blip(784, 0.3, 'sine', 0.1, 0.24);
}

export function playDock() {
  blip(392, 0.14, 'triangle', 0.08);
  blip(523, 0.22, 'triangle', 0.08, 0.1);
}

export function playAlarm() {
  blip(196, 0.25, 'square', 0.05);
}
