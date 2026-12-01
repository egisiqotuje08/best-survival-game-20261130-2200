// Emberfall player: movement, gathering swings, hunger and health.
// The survivor starts empty-handed; every tool is crafted from the vale.
import { TILE, isBlocked, nearestGatherable, yieldOf, tileAt, TILE_WATER } from './world.js';

export function makePlayer(x, y) {
  return {
    x, y, vx: 0, vy: 0, faceX: 1, faceY: 0,
    hp: 100, maxHp: 100, hunger: 100, maxHunger: 100, thirst: 100, maxThirst: 100,
    warmth: 100, maxWarmth: 100,
    swing: 0, swingCooldown: 0, hurtFlash: 0, walkPhase: 0,
    hasAxe: false, dead: false, torch: 0, hasBlade: false, sheltered: false,
    bag: { wood: 0, stone: 0, berry: 0, cooked: 0, ember: 0 },
  };
}

export function updatePlayer(player, input, world, dt, events) {
  if (player.dead) return;
  // Sprinting spends hunger faster: speed now, food later.
  const sprinting = input.sprint && player.hunger > 12;
  const speed = (player.hasAxe ? 148 : 132) * (sprinting ? 1.32 : 1);
  if (sprinting && (input.left || input.right || input.up || input.down)) {
    player.hunger = Math.max(0, player.hunger - dt * 1.1);
  }
  let mx = 0;
  let my = 0;
  if (input.left) mx -= 1;
  if (input.right) mx += 1;
  if (input.up) my -= 1;
  if (input.down) my += 1;
  const len = Math.hypot(mx, my) || 1;
  player.vx = (mx / len) * speed * (mx || my ? 1 : 0);
  player.vy = (my / len) * speed * (mx || my ? 1 : 0);
  if (mx || my) {
    player.faceX = mx / len;
    player.faceY = my / len;
    player.walkPhase += dt * 9;
  }
  moveWithCollision(player, world, player.vx * dt, 0);
  moveWithCollision(player, world, 0, player.vy * dt);
  player.swingCooldown = Math.max(0, player.swingCooldown - dt);
  player.swing = Math.max(0, player.swing - dt * 3.2);
  player.hurtFlash = Math.max(0, player.hurtFlash - dt * 2.4);
  // Hunger drains slowly; starving bites health. Thirst drains slower
  // still, but the pond is far from the trees: every drink is a trip.
  player.hunger = Math.max(0, player.hunger - dt * 0.55);
  player.thirst = Math.max(0, player.thirst - dt * 0.38);
  player.torch = Math.max(0, player.torch - dt);
  if (player.hunger <= 0) hurtPlayer(player, dt * 2.2, events);
  if (player.thirst <= 0) hurtPlayer(player, dt * 1.6, events);
  if (player.warmth <= 0) hurtPlayer(player, dt * 1.2, events);
  if (input.gather && player.swingCooldown <= 0) swingGather(player, world, events);
}

function moveWithCollision(player, world, dx, dy) {
  const nx = player.x + dx;
  const ny = player.y + dy;
  const r = 11;
  const corners = [
    [nx - r, ny - r], [nx + r, ny - r], [nx - r, ny + r], [nx + r, ny + r],
  ];
  for (const [cx, cy] of corners) {
    if (isBlocked(world, Math.floor(cx / TILE), Math.floor(cy / TILE))) return;
  }
  player.x = nx;
  player.y = ny;
}

export function swingGather(player, world, events) {
  player.swing = 1;
  player.swingCooldown = player.hasAxe ? 0.3 : 0.42;
  const target = nearestGatherable(world, player.x, player.y, 52);
  if (!target) return;
  player.faceX = (target.tx * TILE + 16 - player.x) / 52;
  player.faceY = (target.ty * TILE + 16 - player.y) / 52;
  target.hp -= player.hasAxe ? 2 : 1;
  target.wobble = 1;
  events.push({ type: 'hit', x: target.tx * TILE + 16, y: target.ty * TILE + 16 });
  if (target.hp <= 0) {
    const drop = yieldOf(target.kind);
    const amount = drop.amount + (player.hasAxe && target.kind !== 'shard' ? 1 : 0);
    player.bag[drop.item] += amount;
    events.push({
      type: 'pickup', item: drop.item, amount,
      x: target.tx * TILE + 16, y: target.ty * TILE + 6,
    });
    world.objects = world.objects.filter((o) => o !== target);
  }
}

export function hurtPlayer(player, amount, events) {
  if (player.dead) return;
  player.hp -= amount;
  player.hurtFlash = Math.min(1, player.hurtFlash + 0.5);
  if (player.hp <= 0) {
    player.hp = 0;
    player.dead = true;
    events.push({ type: 'death' });
  }
}

export function eatFood(player, events) {
  if (player.bag.cooked > 0) {
    player.bag.cooked -= 1;
    player.hunger = Math.min(player.maxHunger, player.hunger + 46);
    player.hp = Math.min(player.maxHp, player.hp + 8);
    events.push({ type: 'eat', cooked: true, x: player.x, y: player.y - 20 });
    return true;
  }
  if (player.bag.berry > 0) {
    player.bag.berry -= 1;
    player.hunger = Math.min(player.maxHunger, player.hunger + 22);
    events.push({ type: 'eat', cooked: false, x: player.x, y: player.y - 20 });
    return true;
  }
  return false;
}

export function drinkAtPond(player, world, events) {
  // Standing at the pond's edge with E held: drink deep.
  const tx = Math.floor(player.x / TILE);
  const ty = Math.floor(player.y / TILE);
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (tileAt(world, tx + dx, ty + dy) === TILE_WATER) {
        player.thirst = Math.min(player.maxThirst, player.thirst + 55);
        events.push({ type: 'drink', x: player.x, y: player.y - 20 });
        return true;
      }
    }
  }
  return false;
}

export function restByFire(player, world, dt) {
  // Fed and warm by a lit fire: health creeps back.
  if (player.hunger < 35 || player.dead) return;
  for (const fire of world.fires) {
    if (Math.hypot(fire.x - player.x, fire.y - player.y) < 92) {
      player.hp = Math.min(player.maxHp, player.hp + dt * 2.4);
      return;
    }
  }
}

export function updateWarmth(player, world, dt, isNight, storm) {
  // The vale's cold is a fourth mouth to feed: night drains warmth,
  // firelight, a torch and a shelter give it back. Ash storms bite.
  if (player.dead) return;
  let rate = isNight ? -1.15 : 2.2;
  if (storm) rate -= 0.85;
  for (const fire of world.fires) {
    if (Math.hypot(fire.x - player.x, fire.y - player.y) < 110) rate += 6.5;
  }
  if (player.torch > 0) rate += 2.4;
  for (const shelter of world.shelters) {
    if (Math.hypot(shelter.x - player.x, shelter.y - player.y) < 70) rate += 3.2;
  }
  player.warmth = Math.max(0, Math.min(player.maxWarmth, player.warmth + rate * dt));
}
