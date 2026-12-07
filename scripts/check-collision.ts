// Standalone collision check for the 3D village. Not part of the flow test.
// Reads the walker routes straight out of Villagers.tsx source (so it can
// never drift from the real routes), replays them with the same curve math
// and the same resolveCharacterStep() the app uses, and asserts two
// invariants over several full loops:
//   1. no walker ever sits inside a solid obstacle circle
//   2. no two characters ever get closer than MIN_CHARACTER_GAP
// Usage: npx tsx scripts/check-collision.ts
import { readFileSync } from 'node:fs';
import { CatmullRomCurve3, Vector3 } from 'three';
import {
  CHARACTER_RADIUS,
  MIN_CHARACTER_GAP,
  OBSTACLES,
  registerCharacter,
  resolveCharacterStep,
} from '../src/client/village3d/collision';

const src = readFileSync(new URL('../src/client/village3d/Villagers.tsx', import.meta.url), 'utf8');

interface Route {
  points: [number, number][];
  speed: number;
  offset: number;
}

// Pull each `points: [[x, z], ...], speed: n, offset: n` block out of the
// ROUTES array in source order. Only the ROUTES array is read, not the
// single-point fallback figures elsewhere in the file.
const routesStart = src.indexOf('const ROUTES');
const routesEnd = src.indexOf('\n];', routesStart);
const routesSrc = src.slice(routesStart, routesEnd);
const routes: Route[] = [];
const re = /points:\s*(\[\[.*?\]\])\s*,\s*\n\s*speed:\s*([\d.]+),\s*\n\s*offset:\s*([\d.]+)/gs;
for (const m of routesSrc.matchAll(re)) {
  routes.push({
    points: JSON.parse(m[1]) as [number, number][],
    speed: Number(m[2]),
    offset: Number(m[3]),
  });
}
if (routes.length === 0) {
  console.error('FAIL: no walker routes parsed from Villagers.tsx');
  process.exit(1);
}

// Static figures, same spots as Villagers.tsx registers.
registerCharacter('santa', -1.85, 4.8);
registerCharacter('pip', -3.8, -1.6);
registerCharacter('monarch', 0, -3.4);
registerCharacter('player-avatar', 2.6, 3.6);

const curves = routes.map(
  (r) => new CatmullRomCurve3(r.points.map(([x, z]) => new Vector3(x, 0.06, z)), true),
);

const STEP = 1 / 30;
const SIM_SECONDS = 300;
let worstObstacle = Infinity;
let worstGap = Infinity;
let violations = 0;

for (let step = 0; step < SIM_SECONDS / STEP; step++) {
  const t = step * STEP;
  const settled: [number, number][] = [];
  for (let i = 0; i < routes.length; i++) {
    const r = routes[i];
    const u = (t * r.speed * 0.18 + r.offset) % 1;
    const pos = curves[i].getPointAt(u);
    const [x, z] = resolveCharacterStep(`walker-${i}`, pos.x, pos.z, CHARACTER_RADIUS);
    settled.push([x, z]);
    for (const o of OBSTACLES) {
      const d = Math.hypot(x - o.x, z - o.z) - o.r - CHARACTER_RADIUS;
      worstObstacle = Math.min(worstObstacle, d);
      if (d < -0.001) violations++;
    }
  }
  // Pairwise gaps between walkers, and walkers vs statics.
  const all: [number, number][] = [...settled, [-1.85, 4.8], [-3.8, -1.6], [0, -3.4], [2.6, 3.6]];
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      const gap = Math.hypot(all[i][0] - all[j][0], all[i][1] - all[j][1]);
      worstGap = Math.min(worstGap, gap);
      if (gap < MIN_CHARACTER_GAP - 0.001) violations++;
    }
  }
}

console.log(`walkers: ${routes.length}, steps: ${Math.round(SIM_SECONDS / STEP)}`);
console.log(`closest approach to any obstacle edge: ${worstObstacle.toFixed(3)} (must stay >= 0)`);
console.log(`closest approach between any two characters: ${worstGap.toFixed(3)} (must stay >= ${MIN_CHARACTER_GAP})`);
if (violations > 0) {
  console.error(`FAIL: ${violations} collision violations`);
  process.exit(1);
}
console.log('PASS: no walker clipped a building, tree or solid object, and no two characters overlapped.');
