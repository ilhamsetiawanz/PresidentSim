/**
 * Deterministic 32-bit PRNG (Mulberry32) so procedural maps, events, and seeds
 * reproduce identically across sessions and devices.
 */
export class SeededRNG {
  private state: number;

  constructor(seed: number | string) {
    this.state = typeof seed === 'number' ? (seed >>> 0) || 1 : hashSeed(seed);
  }

  /** Returns a float in [0, 1). */
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Returns an integer in [min, max] inclusive. */
  int(min: number, max: number): number {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }

  /** Picks a random element from a non-empty array. */
  pick<T>(items: readonly T[]): T {
    return items[Math.floor(this.next() * items.length)];
  }

  /** Derives an isolated child RNG stream so adding rolls in one system never shifts another. */
  fork(salt: string | number): SeededRNG {
    const s = typeof salt === 'number' ? salt >>> 0 : hashSeed(salt);
    return new SeededRNG((this.state ^ s ^ 0x9e3779b9) >>> 0);
  }
}

export function hashSeed(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0 || 1;
}
