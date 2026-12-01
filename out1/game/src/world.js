// Emberfall world: a tile vale of grass, ash drifts, trees, rocks, berry
// bushes and ember shards. Objects carry hit points and yield resources.
import { rngInt, rngPick } from './rng.js';

export const TILE = 32;
export const WORLD_W = 64;
export const WORLD_H = 44;

export const TILE_GRASS = 0;
export const TILE_ASH = 1;
export const TILE_WATER = 2;
export const TILE_ROCKFLOOR = 3;

export function generateWorld(rng) {
  const tiles = new Uint8Array(WORLD_W * WORLD_H);
  for (let y = 0; y < WORLD_H; y++) {
    for (let x = 0; x < WORLD_W; x++) {
      tiles[y * WORLD_W + x] = rng() < 0.22 ? TILE_ASH : TILE_GRASS;
    }
  }
  // A pond in the south-west hollow.
  const px = rngInt(rng, 8, 14);
  const py = rngInt(rng, 28, 34);
  for (let y = -3; y <= 3; y++) {
    for (let x = -4; x <= 4; x++) {
      if (x * x + y * y * 2 < 14) tiles[(py + y) * WORLD_W + (px + x)] = TILE_WATER;
    }
  }
  const objects = [];
  const occupied = new Set();
  function place(kind, count, hp) {
    for (let n = 0; n < count; n++) {
      for (let tries = 0; tries < 30; tries++) {
        const x = rngInt(rng, 2, WORLD_W - 3);
        const y = rngInt(rng, 2, WORLD_H - 3);
        const key = x + ',' + y;
        if (occupied.has(key) || tiles[y * WORLD_W + x] === TILE_WATER) continue;
        if (Math.abs(x - WORLD_W / 2) < 3 && Math.abs(y - WORLD_H / 2) < 3) continue;
        occupied.add(key);
        objects.push({
          kind, tx: x, ty: y, hp, maxHp: hp,
          variant: rngInt(rng, 0, 2), wobble: 0,
        });
        break;
      }
    }
  }
  place('tree', 90, 3);
  place('rock', 46, 3);
  place('bush', 34, 2);
  place('shard', 14, 1);
  return { tiles, objects, fires: [], walls: [] };
}

export function tileAt(world, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= WORLD_W || ty >= WORLD_H) return TILE_ROCKFLOOR;
  return world.tiles[ty * WORLD_W + tx];
}

export function objectAt(world, tx, ty) {
  return world.objects.find((o) => o.tx === tx && o.ty === ty) || null;
}

export function isBlocked(world, tx, ty) {
  if (tileAt(world, tx, ty) === TILE_WATER) return true;
  if (objectAt(world, tx, ty)) return true;
  return world.walls.some((w) => w.tx === tx && w.ty === ty);
}

export function nearestGatherable(world, px, py, range) {
  let best = null;
  let bestD = range;
  for (const o of world.objects) {
    const ox = o.tx * TILE + TILE / 2;
    const oy = o.ty * TILE + TILE / 2;
    const d = Math.hypot(ox - px, oy - py);
    if (d < bestD) { bestD = d; best = o; }
  }
  return best;
}

export function yieldOf(kind) {
  if (kind === 'tree') return { item: 'wood', amount: 2 };
  if (kind === 'rock') return { item: 'stone', amount: 2 };
  if (kind === 'bush') return { item: 'berry', amount: 2 };
  return { item: 'ember', amount: 1 };
}

export function scatterAsh(world, rng, count) {
  // Cosmetic ash drifts re-seeded per scene; gameplay tiles stay untouched.
  const drifts = [];
  for (let i = 0; i < count; i++) {
    drifts.push({ x: rng() * WORLD_W * TILE, y: rng() * WORLD_H * TILE, r: 8 + rng() * 22 });
  }
  return drifts;
}

export const RESOURCE_NAMES = {
  wood: 'Wood', stone: 'Stone', berry: 'Berries', cooked: 'Roast Berries', ember: 'Ember Shards',
};

export function resourceLabel(item) {
  return RESOURCE_NAMES[item] || rngPick(Math.random, [item]);
}
