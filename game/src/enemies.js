// Emberfall wraiths: the Hollow Wraiths rise at night and hunt by scent.
// Firelight slows and burns them; dawn scatters them. Walls block their path.
import { TILE, isBlocked } from './world.js';
import { hurtPlayer } from './player.js';

export function makeWraith(x, y, rng, night = 1) {
  const hp = 3 + Math.floor(night / 2);
  return {
    x, y, hp, maxHp: hp, speed: 58 + rng() * 26 + night * 3,
    phase: rng() * Math.PI * 2, attackCooldown: 0, burnFlash: 0, fleeing: false,
    slowT: 0, boss: false, scale: 1,
  };
}

// Three named terrors, one per late night: the Hollow King (3), the
// Ashmother who sheds wraithlets as she burns (4), and the Cinder Tyrant
// who charges (5). Each carries its own crown colour and boss bar.
export const BOSSES = {
  3: { name: 'THE HOLLOW KING', hp: 34, speed: 44, scale: 2.1, crown: '#ff9a3c' },
  4: { name: 'THE ASHMOTHER', hp: 44, speed: 48, scale: 2.3, crown: '#c9a8e8' },
  5: { name: 'THE CINDER TYRANT', hp: 56, speed: 52, scale: 2.5, crown: '#ff5a3c' },
};

export function makeBoss(x, y, rng, night = 3) {
  const spec = BOSSES[Math.min(5, Math.max(3, night))];
  return {
    x, y, hp: spec.hp, maxHp: spec.hp, speed: spec.speed,
    phase: rng() * Math.PI * 2, attackCooldown: 0, burnFlash: 0, fleeing: false,
    slowT: 0, boss: true, scale: spec.scale, name: spec.name, crown: spec.crown,
    shedStage: 0, chargeT: 3 + rng() * 2,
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
  if (night >= 3) {
    const angle = rng() * Math.PI * 2;
    const x = Math.min(Math.max(player.x + Math.cos(angle) * 420, 60), 64 * TILE - 60);
    const y = Math.min(Math.max(player.y + Math.sin(angle) * 420, 60), 44 * TILE - 60);
    spawned.push(makeBoss(x, y, rng, night));
  }
  return spawned;
}

function firelightAt(world, x, y, player) {
  let light = 0;
  for (const fire of world.fires) {
    const d = Math.hypot(fire.x - x, fire.y - y);
    if (d < 150) light = Math.max(light, 1 - d / 150);
  }
  if (player && player.torch > 0) {
    const d = Math.hypot(player.x - x, player.y - y);
    if (d < 110) light = Math.max(light, (1 - d / 110) * 0.85);
  }
  return light;
}

export function updateWraiths(wraiths, player, world, dt, isNight, events) {
  for (const w of wraiths) {
    w.phase += dt * 3;
    w.attackCooldown = Math.max(0, w.attackCooldown - dt);
    w.burnFlash = Math.max(0, w.burnFlash - dt * 2);
    const light = firelightAt(world, w.x, w.y, player);
    if (light > 0.35) {
      w.hp -= dt * 0.55;
      w.burnFlash = 0.6;
    }
    // A snare springs once: 4 damage and two seconds of dragging steps.
    w.slowT = Math.max(0, (w.slowT || 0) - dt);
    for (const snare of world.snares) {
      if (!snare.sprung && Math.hypot(snare.x - w.x, snare.y - w.y) < 20) {
        snare.sprung = true;
        w.hp -= 4;
        w.slowT = 2;
        w.burnFlash = 1;
        events.push({ type: 'snare', x: snare.x, y: snare.y - 12 });
      }
    }
    w.fleeing = !isNight;
    const dx = player.x - w.x;
    const dy = player.y - w.y;
    const d = Math.hypot(dx, dy) || 1;
    const dir = w.fleeing ? -1 : 1;
    // The Ashmother sheds a wraithlet at two-thirds and one-third health.
    if (w.boss && w.name === 'THE ASHMOTHER' && !w.fleeing) {
      const frac = w.hp / w.maxHp;
      const stage = frac < 0.34 ? 2 : frac < 0.67 ? 1 : 0;
      if (stage > w.shedStage) {
        w.shedStage = stage;
        events.push({ type: 'shed', x: w.x, y: w.y - 20, wx: w.x + 30, wy: w.y + 10 });
      }
    }
    // The Cinder Tyrant charges: a telegraphed burst every few seconds.
    let charge = 1;
    if (w.boss && w.name === 'THE CINDER TYRANT' && !w.fleeing) {
      w.chargeT -= dt;
      if (w.chargeT < 0) w.chargeT = 4.5;
      if (w.chargeT < 0.9) charge = 2.1;
    }
    const enraged = world.enrageT > 0 ? 1.22 : 1;
    const speed = w.speed * (1 - light * 0.55) * (w.fleeing ? 1.5 : 1) * (w.slowT > 0 ? 0.45 : 1) * charge * enraged;
    const nx = w.x + (dx / d) * speed * dir * dt;
    const ny = w.y + (dy / d) * speed * dir * dt;
    // A wall in the way gets torn at: palisades buy time, not safety.
    const wallAhead = world.walls.find((wall) =>
      wall.tx === Math.floor(nx / TILE) && wall.ty === Math.floor(ny / TILE));
    if (wallAhead && !w.fleeing && w.attackCooldown <= 0) {
      w.attackCooldown = 0.8;
      wallAhead.hp -= w.boss ? 2 : 1;
      events.push({ type: 'wallHit', x: wallAhead.tx * TILE + 16, y: wallAhead.ty * TILE + 16 });
      if (wallAhead.hp <= 0) {
        world.walls = world.walls.filter((wall) => wall !== wallAhead);
        events.push({ type: 'wallDown', x: wallAhead.tx * TILE + 16, y: wallAhead.ty * TILE + 10 });
      }
    }
    if (!isBlocked(world, Math.floor(nx / TILE), Math.floor(w.y / TILE))) w.x = nx;
    if (!isBlocked(world, Math.floor(w.x / TILE), Math.floor(ny / TILE))) w.y = ny;
    if (!w.fleeing && d < 26 * (w.scale || 1) && w.attackCooldown <= 0 && !player.dead) {
      w.attackCooldown = 0.9;
      hurtPlayer(player, w.boss ? 12 : 7, events);
      events.push({ type: 'wraithHit', x: player.x, y: player.y });
    }
    if (player.swing > 0.55 && d < 54) {
      // A gathering swing doubles as a desperate weapon; the Ember
      // Blade makes it a real one.
      w.hp -= player.hasBlade ? 3.4 : player.hasAxe ? 2.2 : 1.1;
      w.burnFlash = 1;
      w.x -= (dx / d) * 14;
      w.y -= (dy / d) * 14;
    }
  }
  const alive = [];
  for (const w of wraiths) {
    if (w.hp <= 0) {
      player.bag.ember += w.boss ? 5 : 1;
      events.push({ type: 'pickup', item: 'ember', amount: w.boss ? 5 : 1, x: w.x, y: w.y - 8 });
      events.push({ type: w.boss ? 'bossDown' : 'wraithDown', x: w.x, y: w.y });
    } else if (w.fleeing && Math.hypot(w.x - player.x, w.y - player.y) > 560) {
      // Scattered by dawn.
    } else {
      alive.push(w);
    }
  }
  return alive;
}
