'use client';

// MI-30 + DS §5.4 sound map, the /app side: one lazily created AudioContext and a few tiny synthesized
// sounds (no audio files). OFF by default everywhere; the user opts in (`setSoundEnabled`). Never a
// sound on errors. Tone.js for the showcase's ambient pad lives in src/three, not here.
import { useSyncExternalStore } from 'react';

export const SOUND_KEY = 'hp.sound';

const listeners = new Set<() => void>();

export function isSoundEnabled(): boolean {
  try {
    return localStorage.getItem(SOUND_KEY) === 'on';
  } catch {
    return false;
  }
}

export function setSoundEnabled(on: boolean): void {
  try {
    localStorage.setItem(SOUND_KEY, on ? 'on' : 'off');
  } catch {
    // Private mode: stays off.
  }
  for (const l of listeners) l();
}

export function useSoundEnabled(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    isSoundEnabled,
    () => false,
  );
}

let ctx: AudioContext | null = null;
let clickBuffer: AudioBuffer | null = null;

function audio(): AudioContext | null {
  if (typeof window === 'undefined' || typeof window.AudioContext === 'undefined') return null;
  ctx ??= new window.AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** One soft click sample: 14 ms of decaying noise, made once. */
function click(c: AudioContext): AudioBuffer {
  if (clickBuffer) return clickBuffer;
  const len = Math.round(c.sampleRate * 0.014);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  let seed = 7;
  for (let i = 0; i < len; i++) {
    seed = (seed * 16807) % 2147483647;
    const noise = (seed / 2147483647) * 2 - 1;
    data[i] = noise * Math.exp((-i / len) * 6) * 0.35;
  }
  clickBuffer = buf;
  return buf;
}

/** playbackRate for a click: 1.0 open, 0.85 close, ±3% random. Exported for tests. */
export function clickRate(kind: 'open' | 'close', rand = Math.random()): number {
  const base = kind === 'open' ? 1 : 0.85;
  return base * (1 + (rand * 2 - 1) * 0.03);
}

/** MI-30 click. */
export function soundClick(kind: 'open' | 'close' = 'open'): void {
  if (!isSoundEnabled()) return;
  const c = audio();
  if (!c) return;
  const src = c.createBufferSource();
  src.buffer = click(c);
  src.playbackRate.value = clickRate(kind);
  src.connect(c.destination);
  src.start();
}

function tone(freqs: readonly number[], stepS: number, gainDb: number): void {
  if (!isSoundEnabled()) return;
  const c = audio();
  if (!c) return;
  const gain = c.createGain();
  gain.gain.value = 10 ** (gainDb / 20);
  gain.connect(c.destination);
  freqs.forEach((f, i) => {
    const o = c.createOscillator();
    const env = c.createGain();
    const t = c.currentTime + i * stepS;
    o.type = 'sine';
    o.frequency.value = f;
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(1, t + 0.01);
    env.gain.exponentialRampToValueAtTime(0.001, t + stepS * 2.5);
    o.connect(env).connect(gain);
    o.start(t);
    o.stop(t + stepS * 2.6);
  });
}

/** MI-12 balanced tick. */
export function soundTick(): void {
  tone([1320], 0.05, -24);
}

/** MI-21 achievement chime. */
export function soundChime(): void {
  tone([784, 988, 1319], 0.09, -22);
}

/** MI-33 verdict stamp: a soft low thud as the stamp lands. */
export function soundThud(): void {
  tone([96, 72], 0.04, -20);
}

/** Copilot listening (up) / done (down) chirps at −30 dB. */
export function soundChirp(direction: 'up' | 'down'): void {
  tone(direction === 'up' ? [660, 990] : [990, 660], 0.06, -30);
}
