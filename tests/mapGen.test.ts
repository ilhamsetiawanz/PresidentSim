import { describe, expect, it } from 'vitest';
import { generateProceduralMap } from '../src/core/mapGen';

function countProvinceConnectedComponents(
  grid: number[],
  width: number,
  height: number,
  provIdx: number
): number {
  const visited = new Uint8Array(width * height);
  let components = 0;

  for (let i = 0; i < grid.length; i++) {
    if (grid[i] === provIdx && !visited[i]) {
      components += 1;
      const queue = [i];
      visited[i] = 1;
      let head = 0;
      while (head < queue.length) {
        const curr = queue[head++];
        const cx = curr % width;
        const cy = (curr / width) | 0;
        const dirs = [
          [cx - 1, cy],
          [cx + 1, cy],
          [cx, cy - 1],
          [cx, cy + 1],
        ];
        for (const [nx, ny] of dirs) {
          if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
            const ni = ny * width + nx;
            if (grid[ni] === provIdx && !visited[ni]) {
              visited[ni] = 1;
              queue.push(ni);
            }
          }
        }
      }
    }
  }
  return components;
}

describe('Procedural map generator', () => {
  it('produces deterministic maps for the same seed', () => {
    const a = generateProceduralMap(42424, 7);
    const b = generateProceduralMap(42424, 7);
    expect(a.grid).toEqual(b.grid);
    expect(a.provinces.map((p) => p.name)).toEqual(b.provinces.map((p) => p.name));
  });

  it('passes 200-seed sweep with connected provinces and high variety', () => {
    const distinctSignatures = new Set<string>();

    for (let s = 1; s <= 200; s++) {
      const seed = s * 977;
      const map = generateProceduralMap(seed, 7);
      expect(map.provinces).toHaveLength(7);

      for (let p = 0; p < map.provinces.length; p++) {
        expect(map.provinces[p].tileCount).toBeGreaterThanOrEqual(24);
        expect(
          countProvinceConnectedComponents(map.grid, map.width, map.height, p)
        ).toBe(1);
      }

      distinctSignatures.add(map.grid.join(','));
    }

    expect(distinctSignatures.size).toBeGreaterThan(150);
  }, 15000);
});
