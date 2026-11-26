/**
 * Zero-asset Web Audio API synthesizer for crisp, modern UI & retro political feedback.
 * Gracefully no-ops in headless/test environments or when muted.
 */
export type SfxName = 'click' | 'inbox' | 'success' | 'alert' | 'camera' | 'broadcast' | 'gavel';

const MUTE_KEY = 'president_sim_muted';
let audioCtx: AudioContext | null = null;
let muted =
  typeof window !== 'undefined' && window.localStorage
    ? window.localStorage.getItem(MUTE_KEY) === '1'
    : false;

function getCtx(): AudioContext | null {
  if (muted || typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    audioCtx = new Ctor();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isAudioMuted(): boolean {
  return muted;
}

export function setAudioMuted(next: boolean): void {
  muted = next;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(MUTE_KEY, next ? '1' : '0');
    } catch {
      // ignore storage quota
    }
  }
}

function tone(
  ctx: AudioContext,
  freq: number,
  duration: number,
  type: OscillatorType,
  gainPeak: number,
  delay = 0
): void {
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playSfx(name: SfxName): void {
  const ctx = getCtx();
  if (!ctx) return;

  switch (name) {
    case 'click':
      tone(ctx, 560, 0.05, 'triangle', 0.04);
      break;
    case 'inbox':
      tone(ctx, 660, 0.08, 'sine', 0.05, 0);
      tone(ctx, 880, 0.11, 'sine', 0.05, 0.07);
      break;
    case 'success':
      tone(ctx, 523.25, 0.09, 'triangle', 0.06, 0);
      tone(ctx, 659.25, 0.09, 'triangle', 0.06, 0.07);
      tone(ctx, 783.99, 0.16, 'triangle', 0.06, 0.14);
      break;
    case 'alert':
      tone(ctx, 320, 0.12, 'sawtooth', 0.05, 0);
      tone(ctx, 240, 0.18, 'sawtooth', 0.05, 0.11);
      break;
    case 'camera':
      tone(ctx, 1400, 0.03, 'square', 0.03, 0);
      tone(ctx, 980, 0.04, 'square', 0.025, 0.035);
      break;
    case 'broadcast':
      tone(ctx, 440, 0.1, 'sine', 0.05, 0);
      tone(ctx, 554.37, 0.1, 'sine', 0.05, 0.09);
      tone(ctx, 659.25, 0.18, 'sine', 0.06, 0.18);
      break;
    case 'gavel':
      tone(ctx, 180, 0.09, 'square', 0.07, 0);
      tone(ctx, 130, 0.12, 'triangle', 0.07, 0.12);
      break;
  }
}
