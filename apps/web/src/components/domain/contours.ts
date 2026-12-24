// Contour lines for the Trace HUD (screen 21, P70): 3–5 smooth iso-lines from seeded simplex noise
// (d3-contour over a coarse grid), the same for the same lot code, cached per code. Pure: returns
// SVG path data in a `w × h` box.
import { contours } from 'd3-contour';
import { createNoise2D } from 'simplex-noise';

const GRID_X = 48;
const GRID_Y = 32;
const cache = new Map<string, string[]>();

/** FNV-1a 32-bit hash of the seed text. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** mulberry32: a small seeded PRNG (the noise's random source). */
function prng(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Path data ("M…Z") for 3–5 contour lines of the noise field seeded by `seed`, scaled to w × h. */
export function contourPaths(seed: string, w = 1200, h = 520): string[] {
  const key = `${seed}|${String(w)}|${String(h)}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const rand = prng(hash(seed));
  const noise = createNoise2D(rand);
  const count = 3 + Math.floor(rand() * 3); // 3, 4 or 5 lines
  const freq = 2.2 + rand() * 0.8;
  const values = new Array<number>(GRID_X * GRID_Y);
  for (let j = 0; j < GRID_Y; j++)
    for (let i = 0; i < GRID_X; i++) {
      const x = (i / GRID_X) * freq;
      const y = (j / GRID_Y) * freq * (GRID_Y / GRID_X);
      values[i + j * GRID_X] = noise(x, y) * 0.75 + noise(x * 2.1, y * 2.1) * 0.25;
    }
  const thresholds = Array.from({ length: count }, (_, k) => -0.45 + (0.9 * (k + 1)) / (count + 1));
  const sx = w / GRID_X;
  const sy = h / GRID_Y;
  const pt = ([x, y]: number[]) => `${((x ?? 0) * sx).toFixed(1)},${((y ?? 0) * sy).toFixed(1)}`;
  const paths = contours()
    .size([GRID_X, GRID_Y])
    .smooth(true)
    .thresholds(thresholds)(values)
    .map((mp) =>
      mp.coordinates
        .flatMap((polygon) => polygon.map((ring) => `M${ring.map(pt).join('L')}Z`))
        .join(''),
    )
    .filter((d) => d.length > 0);
  cache.set(key, paths);
  return paths;
}
