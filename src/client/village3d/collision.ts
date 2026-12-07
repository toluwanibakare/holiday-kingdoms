// Simple circle collision for the 3D village: characters walk around solid
// objects instead of clipping through them, and keep a minimum distance from
// each other. No physics engine, just bounding circles on the ground plane.
// The same numbers are used by the village actors and by the standalone
// collision check script (scripts/check-collision.ts).
import { VILLAGE_PLOTS } from './layout';

export interface Circle {
  x: number;
  z: number;
  r: number;
}

// Solid objects in the village. Plot circles use the plot radius from the
// layout, so a walker goes around the whole plot ring, not through the walls.
// Fountain, well, trees, landmarks and the sleigh are their own circles.
export const OBSTACLES: Circle[] = [
  ...Object.values(VILLAGE_PLOTS).map((p) => ({ x: p.position[0], z: p.position[2], r: p.radius })),
  { x: 0, z: 0.35, r: 1.3 }, // central fountain
  { x: 2.25, z: -1.6, r: 0.65 }, // stone well
  { x: 1.8, z: 8.2, r: 1.0 }, // Santa's sleigh and 4 reindeer in the open south meadow
  { x: -7.9, z: -5.6, r: 0.65 }, // treehouse: at ground level only the trunk blocks
  { x: 7.4, z: 1.2, r: 1.0 }, // harbor cabin
  { x: -7.6, z: 2.9, r: 1.4 }, // winter farm patch
  { x: 8.6, z: 4.4, r: 1.5 }, // harbor dock
  // Pine trees.
  { x: -9.6, z: -2.1, r: 0.55 },
  { x: -9.3, z: 5.8, r: 0.55 },
  { x: -4.8, z: -8.8, r: 0.55 },
  { x: 4.9, z: -8.5, r: 0.55 },
  { x: 9.5, z: -4.8, r: 0.55 },
  { x: 9.1, z: -0.8, r: 0.55 },
  { x: -1.4, z: 9.0, r: 0.55 },
  { x: -6.6, z: 7.8, r: 0.55 },
  // Lampposts are thin poles, not solid enough to block a walker, so they
  // stay visual only. A pole keep-out ring overlaps the fountain, well and
  // castle rings and makes the resolver oscillate between them.
];

// A character's own body radius on the ground plane.
export const CHARACTER_RADIUS = 0.42;
// Centres must stay at least this far apart, so two figures never overlap.
export const MIN_CHARACTER_GAP = 0.95;
// The separation steering aims a little wider than the guarantee, because
// walkers move between frames: one step of approach can eat a few
// centimetres before the next separation pass runs. Clearance is the gap
// between body edges: 0.95 centres minus two 0.42 bodies is 0.11, plus
// 0.08 margin is 0.19, widened to 0.27 so walkers squeezed between two neighbours still clear the 0.95 guarantee.
const SEPARATION_CLEARANCE = 0.35;

// Push a point out of every obstacle circle it sits inside. Returns a new
// [x, z]; the point is left alone when it is already clear. Passes repeat
// until nothing moves, because two overlapping circles (the cottage plot
// and the sleigh) can push a point from one into the other.
// When a point is deep inside a circle (past halfway to the centre), the
// radial direction is unstable: a tiny move near the centre flips the exit
// to the opposite side and the walker jumps across the building from frame
// to frame. In that case the exit direction comes from the walker's previous
// spot instead, so it leaves on the side it came in from.
export function resolveObstacles(x: number, z: number, radius: number, prevX?: number, prevZ?: number): [number, number] {
  let nx = x;
  let nz = z;
  for (let pass = 0; pass < 3; pass++) {
    let moved = false;
    for (const o of OBSTACLES) {
      const dx = nx - o.x;
      const dz = nz - o.z;
      const min = o.r + radius;
      const d2 = dx * dx + dz * dz;
      if (d2 < min * min && d2 > 0.0001) {
        const d = Math.sqrt(d2);
        let ux = dx / d;
        let uz = dz / d;
        if (d < min * 0.5 && prevX !== undefined && prevZ !== undefined) {
          const px = prevX - o.x;
          const pz = prevZ - o.z;
          const pd = Math.sqrt(px * px + pz * pz);
          if (pd > 0.0001) {
            ux = px / pd;
            uz = pz / pd;
          }
        }
        nx = o.x + ux * min;
        nz = o.z + uz * min;
        moved = true;
      } else if (d2 <= 0.0001) {
        // Dead centre of an obstacle: step out along +x.
        nx = o.x + min;
        nz = o.z;
        moved = true;
      }
    }
    if (!moved) break;
  }
  return [nx, nz];
}

// Live registry of where every character stands, shared by all village
// actors so walkers can steer around each other. Static figures register
// once; walkers re-register every frame after resolving their position.
const positions = new Map<string, { x: number; z: number; r: number }>();

export function registerCharacter(id: string, x: number, z: number, r: number = CHARACTER_RADIUS): void {
  positions.set(id, { x, z, r });
}

export function unregisterCharacter(id: string): void {
  positions.delete(id);
}

export function getCharacterPositions(): Map<string, { x: number; z: number; r: number }> {
  return positions;
}

// Push a point away from every other registered character that is too close.
// Returns a new [x, z]. Each actor only pushes itself, using the others'
// last registered spots, so the result is stable frame to frame.
// The push is the sum of one repulsion vector per too-close neighbour.
// Summing matters in a crowd: fixing one neighbour at a time can undo the
// previous fix and leave the walker squeezed between two others, while the
// summed push points out of the cluster.
// When the summed push would land inside a solid object, the walker
// sidesteps around it instead, so two walkers passing by a building do not
// get squeezed into each other.
export function separateCharacter(id: string, x: number, z: number, r: number = CHARACTER_RADIUS): [number, number] {
  let nx = x;
  let nz = z;
  for (let pass = 0; pass < 6; pass++) {
    let fx = 0;
    let fz = 0;
    let worst = 0;
    for (const [otherId, o] of positions) {
      if (otherId === id) continue;
      const dx = nx - o.x;
      const dz = nz - o.z;
      const min = r + o.r + SEPARATION_CLEARANCE;
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d < min) {
        const overlap = min - d;
        worst = Math.max(worst, overlap);
        const ux = d > 0.0001 ? dx / d : 1;
        const uz = d > 0.0001 ? dz / d : 0;
        fx += ux * overlap;
        fz += uz * overlap;
      }
    }
    if (worst <= 0) break;
    // The worst violator, for the tiebreaker below.
    let worstX = 0;
    let worstZ = 0;
    let worstMin = 0;
    let worstOverlap = 0;
    for (const [otherId, o] of positions) {
      if (otherId === id) continue;
      const dx = nx - o.x;
      const dz = nz - o.z;
      const min = r + o.r + SEPARATION_CLEARANCE;
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d < min && min - d > worstOverlap) {
        worstOverlap = min - d;
        worstX = o.x;
        worstZ = o.z;
        worstMin = min;
      }
    }
    let px: number;
    let pz: number;
    const sumLen = Math.hypot(fx, fz);
    if (sumLen < worst * 0.5) {
      // Squeezed between two neighbours on opposite sides, the summed
      // pushes cancel and the walker would stand still inside the crowd.
      // Step decisively away from the worst one instead; the next pass
      // re-evaluates with the new geometry, so the squeeze breaks apart.
      const dx = nx - worstX;
      const dz = nz - worstZ;
      const d = Math.hypot(dx, dz) || 0.001;
      px = worstX + (dx / d) * worstMin;
      pz = worstZ + (dz / d) * worstMin;
    } else {
      px = nx + fx;
      pz = nz + fz;
    }
    if (!isOutsideAllObstacles(px, pz, r)) {
      // Sidestep: try the same push rotated until one clears the solid objects.
      const len = Math.hypot(fx, fz) || 0.001;
      const base = Math.atan2(fz, fx);
      for (const turn of [Math.PI / 4, -Math.PI / 4, Math.PI / 2, -Math.PI / 2, (3 * Math.PI) / 4, (-3 * Math.PI) / 4, Math.PI]) {
        const a = base + turn;
        const cx = nx + Math.cos(a) * len;
        const cz = nz + Math.sin(a) * len;
        if (isOutsideAllObstacles(cx, cz, r)) {
          px = cx;
          pz = cz;
          break;
        }
      }
    }
    nx = px;
    nz = pz;
  }
  return [nx, nz];
}

// One call for a walker: stay out of solid objects, then out of other
// characters, and repeat until the spot satisfies both, because steering
// around a character can push a walker back toward a building and steering
// around a building can push walkers together. Obstacles get the final say
// only if the two cannot both be satisfied: a step never ends inside a
// solid object, and the last separation is kept only when it stays clear.
export function resolveCharacterStep(
  id: string,
  x: number,
  z: number,
  r: number = CHARACTER_RADIUS,
): [number, number] {
  let nx = x;
  let nz = z;
  const prev = positions.get(id);
  for (let i = 0; i < 6; i++) {
    const [ox, oz] = resolveObstacles(nx, nz, r, prev?.x, prev?.z);
    const [sx, sz] = separateCharacter(id, ox, oz, r);
    nx = sx;
    nz = sz;
    if (isOutsideAllObstacles(nx, nz, r) && isSeparatedFromAll(id, nx, nz, r)) break;
  }
  if (!isOutsideAllObstacles(nx, nz, r)) {
    const [fx, fz] = resolveObstacles(nx, nz, r, prev?.x, prev?.z);
    const [gx, gz] = separateCharacter(id, fx, fz, r);
    if (isOutsideAllObstacles(gx, gz, r)) {
      nx = gx;
      nz = gz;
    } else {
      nx = fx;
      nz = fz;
    }
  }
  registerCharacter(id, nx, nz, r);
  return [nx, nz];
}

function isOutsideAllObstacles(x: number, z: number, r: number): boolean {
  for (const o of OBSTACLES) {
    const min = o.r + r;
    const dx = x - o.x;
    const dz = z - o.z;
    if (dx * dx + dz * dz < min * min - 0.0001) return false;
  }
  return true;
}

function isSeparatedFromAll(id: string, x: number, z: number, r: number): boolean {
  for (const [otherId, o] of positions) {
    if (otherId === id) continue;
    const min = r + o.r + 0.11;
    const dx = x - o.x;
    const dz = z - o.z;
    if (dx * dx + dz * dz < min * min - 0.0001) return false;
  }
  return true;
}
