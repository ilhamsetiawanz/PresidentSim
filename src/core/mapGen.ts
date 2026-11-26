import { SeededRNG } from './rng';
import type { ProceduralMap, Province, ProvinceRole } from './types';

const MAP_WIDTH = 64;
const MAP_HEIGHT = 44;

const PROVINCE_NAMES: readonly string[] = [
  'Nusajaya',
  'Karangbesi',
  'Sawahmas',
  'Pelabuhan Raya',
  'Bukit Bara',
  'Perbatasan Utara',
  'Lembah Hijau',
  'Tanjung Timur',
  'Kota Sentral',
  'Pesisir Barat',
  'Dataran Kencana',
  'Teluk Mutiara',
];

const PROVINCE_COLORS: readonly string[] = [
  '#3b82f6', // blue
  '#10b981', // emerald
  '#f59e0b', // amber
  '#8b5cf6', // violet
  '#ec4899', // pink
  '#14b8a6', // teal
  '#f97316', // orange
  '#6366f1', // indigo
];

const ROLE_POOL: readonly ProvinceRole[] = [
  'capital',
  'industrial',
  'agrarian',
  'port',
  'mining',
  'border',
  'industrial',
  'agrarian',
];

function smoothNoise2D(x: number, y: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;

  const hash = (ix: number, iy: number): number => {
    let n =
      (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041)) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };

  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);

  const a = hash(xi, yi);
  const b = hash(xi + 1, yi);
  const c = hash(xi, yi + 1);
  const d = hash(xi + 1, yi + 1);

  return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
}

function fbm(x: number, y: number, seed: number): number {
  let val = 0;
  let amp = 0.55;
  let freq = 0.08;
  for (let i = 0; i < 4; i++) {
    val += amp * smoothNoise2D(x * freq, y * freq, seed + i * 97);
    freq *= 2.05;
    amp *= 0.5;
  }
  return val;
}

/**
 * Generates a deterministic pixelated country map with 6-8 connected provinces.
 * Pure data only so it can be unit-tested and swept across 200+ seeds headlessly.
 */
export function generateProceduralMap(seedInput: number, provinceTarget = 7): ProceduralMap {
  let attemptSeed = (seedInput >>> 0) || 1;
  const targetCount = Math.max(6, Math.min(8, provinceTarget));

  for (let attempt = 0; attempt < 24; attempt++) {
    const result = buildCandidateMap(attemptSeed, targetCount);
    if (result) {
      return result;
    }
    attemptSeed = (attemptSeed + 7919) >>> 0;
  }

  // Deterministic guaranteed island fallback
  return buildCandidateMap(104729, targetCount, true)!;
}

function buildCandidateMap(
  seed: number,
  targetCount: number,
  forceEllipse = false
): ProceduralMap | null {
  const rng = new SeededRNG(seed);
  const w = MAP_WIDTH;
  const h = MAP_HEIGHT;
  const terrain = new Array<number>(w * h).fill(0);
  const grid = new Array<number>(w * h).fill(-1);

  const aspect = rng.next() * 0.3 + 0.85;
  const shiftX = (rng.next() - 0.5) * 4;
  const shiftY = (rng.next() - 0.5) * 3;

  // 1. Build elevation field with island falloff so country sits cleanly inside viewport
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const nx = (x - w / 2 + shiftX) / ((w * 0.44) * aspect);
      const ny = (y - h / 2 + shiftY) / (h * 0.44);
      const dist = Math.sqrt(nx * nx + ny * ny);
      const noise = fbm(x + (seed % 500), y + ((seed >> 4) % 500), seed);
      const elevation = forceEllipse ? 1.0 - dist : noise * 0.9 + 0.36 - dist * 0.62;

      if (elevation > 0.36) {
        terrain[y * w + x] = elevation > 0.68 ? 3 : elevation > 0.5 ? 2 : 1;
      }
    }
  }

  // 2. Keep only the largest contiguous landmass (flood fill) to avoid tiny orphan specks
  const visited = new Uint8Array(w * h);
  let largestRegion: number[] = [];
  for (let i = 0; i < w * h; i++) {
    if (terrain[i] > 0 && !visited[i]) {
      const region: number[] = [];
      const queue: number[] = [i];
      visited[i] = 1;
      let head = 0;
      while (head < queue.length) {
        const curr = queue[head++];
        region.push(curr);
        const cx = curr % w;
        const cy = (curr / w) | 0;
        const dirs = [
          [cx - 1, cy],
          [cx + 1, cy],
          [cx, cy - 1],
          [cx, cy + 1],
        ];
        for (const [nx, ny] of dirs) {
          if (nx >= 0 && nx < w && ny >= 0 && ny < h) {
            const ni = ny * w + nx;
            if (terrain[ni] > 0 && !visited[ni]) {
              visited[ni] = 1;
              queue.push(ni);
            }
          }
        }
      }
      if (region.length > largestRegion.length) {
        largestRegion = region;
      }
    }
  }

  if (largestRegion.length < 360) {
    return null;
  }

  const landSet = new Set(largestRegion);
  for (let i = 0; i < w * h; i++) {
    if (!landSet.has(i)) {
      terrain[i] = 0;
    }
  }

  // 3. Pick well-spaced province seed pixels on the main landmass
  const seeds: Array<{ x: number; y: number }> = [];
  for (let p = 0; p < targetCount; p++) {
    let bestIdx = largestRegion[rng.int(0, largestRegion.length - 1)];
    if (seeds.length > 0) {
      let bestDist = -1;
      for (let sample = 0; sample < 45; sample++) {
        const cand = largestRegion[rng.int(0, largestRegion.length - 1)];
        const cx = cand % w;
        const cy = (cand / w) | 0;
        let minDist = Infinity;
        for (const s of seeds) {
          const d = (cx - s.x) ** 2 + (cy - s.y) ** 2;
          if (d < minDist) minDist = d;
        }
        if (minDist > bestDist) {
          bestDist = minDist;
          bestIdx = cand;
        }
      }
    }
    seeds.push({ x: bestIdx % w, y: (bestIdx / w) | 0 });
  }

  // 4. Multi-source BFS Voronoi growth on land so every province is strictly connected!
  const queues: number[][] = seeds.map((s, idx) => {
    const pos = s.y * w + s.x;
    grid[pos] = idx;
    return [pos];
  });

  let active = true;
  while (active) {
    active = false;
    for (let p = 0; p < targetCount; p++) {
      const q = queues[p];
      if (q.length === 0) continue;
      active = true;
      const nextQ: number[] = [];
      for (const curr of q) {
        const cx = curr % w;
        const cy = (curr / w) | 0;
        const dirs = [
          [cx - 1, cy],
          [cx + 1, cy],
          [cx, cy - 1],
          [cx, cy + 1],
        ];
        for (const [nx, ny] of dirs) {
          if (nx >= 0 && nx < w && ny >= 0 && ny < h) {
            const ni = ny * w + nx;
            if (terrain[ni] > 0 && grid[ni] === -1) {
              grid[ni] = p;
              nextQ.push(ni);
            }
          }
        }
      }
      queues[p] = nextQ;
    }
  }

  // 5. Compute stats, centroids, and neighbor adjacency
  const sums = Array.from({ length: targetCount }, () => ({ x: 0, y: 0, count: 0, coast: 0 }));
  const neighborSets = Array.from({ length: targetCount }, () => new Set<number>());

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = grid[y * w + x];
      if (idx < 0) continue;
      sums[idx].x += x;
      sums[idx].y += y;
      sums[idx].count++;
      if (x > 0 && grid[y * w + (x - 1)] === -1) sums[idx].coast++;
      if (x < w - 1 && grid[y * w + (x + 1)] === -1) sums[idx].coast++;
      if (y > 0 && grid[(y - 1) * w + x] === -1) sums[idx].coast++;
      if (y < h - 1 && grid[(y + 1) * w + x] === -1) sums[idx].coast++;

      if (x < w - 1) {
        const right = grid[y * w + (x + 1)];
        if (right >= 0 && right !== idx) {
          neighborSets[idx].add(right);
          neighborSets[right].add(idx);
        }
      }
      if (y < h - 1) {
        const down = grid[(y + 1) * w + x];
        if (down >= 0 && down !== idx) {
          neighborSets[idx].add(down);
          neighborSets[down].add(idx);
        }
      }
    }
  }

  if (sums.some((s) => s.count < 24)) {
    return null;
  }

  // Pick names deterministically
  const usedNames = [...PROVINCE_NAMES];
  for (let i = usedNames.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [usedNames[i], usedNames[j]] = [usedNames[j], usedNames[i]];
  }

  const provinces: Province[] = sums.map((s, i) => {
    const role: ProvinceRole = i === 0 ? 'capital' : ROLE_POOL[i % ROLE_POOL.length];
    return {
      id: `prov-${i}`,
      name: i === 0 ? 'Ibu Kota Sentral' : usedNames[i],
      role,
      color: PROVINCE_COLORS[i % PROVINCE_COLORS.length],
      centerX: Math.round(s.x / s.count),
      centerY: Math.round(s.y / s.count),
      tileCount: s.count,
      support: rng.int(48, 66),
      unrest: rng.int(12, 26),
      gdpOutput: role === 'capital' ? 32 : role === 'industrial' ? 28 : role === 'port' ? 24 : 18,
      infrastructureLevel: role === 'capital' ? 2 : 1,
      projectsBuilt: [],
      neighbors: Array.from(neighborSets[i]).map((n) => `prov-${n}`),
    };
  });

  return {
    seed,
    width: w,
    height: h,
    grid,
    terrain,
    provinces,
  };
}
