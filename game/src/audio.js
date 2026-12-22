// The Clockmaker's Study — all sounds are synthesised with WebAudio; no audio files.
(function () {
  'use strict';

  let ctx = null;

  function audioContext() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }

  // Play one short tone: frequency in Hz, length in seconds, kind of wave, gain.
  function tone(freq, dur, type, gain, when) {
    const ac = audioContext();
    if (!ac) return;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    const t0 = ac.currentTime + (when || 0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain || 0.12, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  // A soft wooden click, for picking things up and pressing buttons.
  function click() { tone(660, 0.07, 'triangle', 0.10); tone(990, 0.05, 'sine', 0.05, 0.01); }

  // A two-note chime when an item lands in the inventory.
  function pickup() { tone(523, 0.12, 'sine', 0.10); tone(784, 0.22, 'sine', 0.10, 0.09); }

  // The drawer and the safe unlocking: a rising arpeggio with a low thunk.
  function unlock() {
    tone(392, 0.10, 'triangle', 0.10);
    tone(523, 0.10, 'triangle', 0.10, 0.08);
    tone(659, 0.16, 'triangle', 0.10, 0.16);
    tone(180, 0.18, 'sine', 0.16, 0.02);
  }

  // A wrong code: a low dull buzz.
  function error() { tone(140, 0.22, 'sawtooth', 0.07); tone(110, 0.28, 'sawtooth', 0.07, 0.10); }

  // The clock winding up: a quick ratchet of ticks.
  function wind() {
    for (let i = 0; i < 6; i += 1) tone(1200 + i * 90, 0.04, 'square', 0.04, i * 0.07);
    tone(1046, 0.30, 'sine', 0.10, 0.45);
  }

  // Escaping: a small fanfare over the rain.
  function win() {
    const notes = [523, 659, 784, 1046, 784, 1046];
    notes.forEach((f, i) => tone(f, 0.28, 'triangle', 0.11, i * 0.13));
  }

  // Unlock audio on the first user gesture, so later sounds play without a hitch.
  window.addEventListener('pointerdown', function unlockAudio() {
    audioContext();
    window.removeEventListener('pointerdown', unlockAudio);
  });

  window.EscapeAudio = { click: click, pickup: pickup, unlock: unlock, error: error, wind: wind, win: win };
})();
