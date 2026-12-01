// Emberfall wraiths: the Hollow Wraiths rise at night and hunt by scent.
// Firelight slows and burns them; dawn scatters them. Walls block their path.
import { TILE, isBlocked } from './world.js';
import { hurtPlayer } from './player.js';

export function makeWraith(x, y, rng, night = 1) {
  const hp = 3 + Math.floor(night / 2);
  return {
    x, y, hp, maxHp: hp, speed: 58 + rng() * 26 + night * 3,
    phase: rng() * Math.PI * 2, attackCooldown: 0, burnFlash: 0, fleeing: false,
  };
}

export function spawnNightWraiths(world, player, rng, night) {
  const count = 2 + night;
  const spawned = [];
  for (let i = 0; i < count; i++) {
    const angle = rng() * Math.PI * 2;
    const dist = 330 + rng() * 140;
    const x = Math.min(Math.max(player.x + Math.cos(angle) * dist, 40), 64 * TILE - 40);
    const y = Math.min(Math.max(player.y + Math.sin(angle) * dist, 40), 44 * TILE - 40);
    spawned.push(makeWraith(x, y, rng, night));
  }
  return spawned;
}

function firelightAt(world, x, y) {
  let light = 0;
  for (const fire of world.fires) {
    const d = Math.hypot(fire.x - x, fire.y - y);
    if (d < 150) light = Math.max(light, 1 - d / 150);
  }
  return light;
}

export function updateWraiths(wraiths, player, world, dt, isNight, events) {
  for (const w of wraiths) {
    w.phase += dt * 3;
    w.attackCooldown = Math.max(0, w.attackCooldown - dt);
    w.burnFlash = Math.max(0, w.burnFlash - dt * 2);
    const light = firelightAt(world, w.x, w.y);
    if (light > 0.35) {
      w.hp -= dt * 0.55;
      w.burnFlash = 0.6;
    }
    w.fleeing = !isNight;
    const dx = player.x - w.x;
    const dy = player.y - w.y;
    const d = Math.hypot(dx, dy) || 1;
    const dir = w.fleeing ? -1 : 1;
    const speed = w.speed * (1 - light * 0.55) * (w.fleeing ? 1.5 : 1);
    const nx = w.x + (dx / d) * speed * dir * dt;
    const ny = w.y + (dy / d) * speed * dir * dt;
    // A wall in the way gets torn at: palisades buy time, not safety.
    const wallAhead = world.walls.find((wall) =>
      wall.tx === Math.floor(nx / TILE) && wall.ty === Math.floor(ny / TILE));
    if (wallAhead && !w.fleeing && w.attackCooldown <= 0) {
      w.attackCooldown = 0.8;
      wallAhead.hp -= 1;
      events.push({ type: 'wallHit', x: wallAhead.tx * TILE + 16, y: wallAhead.ty * TILE + 16 });
      if (wallAhead.hp <= 0) {
        world.walls = world.walls.filter((wall) => wall !== wallAhead);
        events.push({ type: 'wallDown', x: wallAhead.tx * TILE + 16, y: wallAhead.ty * TILE + 10 });
      }
    }
    if (!isBlocked(world, Math.floor(nx / TILE), Math.floor(w.y / TILE))) w.x = nx;
    if (!isBlocked(world, Math.floor(w.x / TILE), Math.floor(ny / TILE))) w.y = ny;
    if (!w.fleeing && d < 26 && w.attackCooldown <= 0 && !player.dead) {
      w.attackCooldown = 0.9;
      hurtPlayer(player, 7, events);
      events.push({ type: 'wraithHit', x: player.x, y: player.y });
    }
    if (player.swing > 0.55 && d < 54) {
      // A gathering swing doubles as a desperate weapon.
      w.hp -= player.hasAxe ? 2.2 : 1.1;
      w.burnFlash = 1;
      w.x -= (dx / d) * 14;
      w.y -= (dy / d) * 14;
    }
  }
  const alive = [];
  for (const w of wraiths) {
    if (w.hp <= 0) {
      player.bag.ember += 1;
      events.push({ type: 'pickup', item: 'ember', amount: 1, x: w.x, y: w.y - 8 });
      events.push({ type: 'wraithDown', x: w.x, y: w.y });
    } else if (w.fleeing && Math.hypot(w.x - player.x, w.y - player.y) > 560) {
      // Scattered by dawn.
    } else {
      alive.push(w);
    }
  }
  return alive;
}
