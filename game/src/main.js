// Emberfall: survive the Hollow Vale. Gather by day, craft fire, axe and
// walls, and hold back the Hollow Wraiths that hunt by night.
import { makeRng } from './rng.js';
import { TILE, WORLD_W, WORLD_H, generateWorld } from './world.js';
import { makePlayer, updatePlayer, eatFood, restByFire, swingGather, drinkAtPond, updateWarmth } from './player.js';
import { spawnNightWraiths, updateWraiths, makeWraith, makeBoss, BOSSES } from './enemies.js';
import { RECIPES, craft, canCraft, buildTarget } from './crafting.js';
import { makeInput, consumeCraft, consumeEat } from './input.js';
import { makeAudio } from './audio.js';
import {
  VIEW_W, VIEW_H, makeCamera, updateCamera, drawWorld, drawPlayer, drawWraith,
  drawDarkness, drawAshRain, drawFloaters, drawHud, drawTitle, drawDeath, drawWin,
  drawSnares, drawBuildPreview, drawVignette, craftPanelRects,
} from './render.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || 7);

const DAY_LENGTH = 95;
const NIGHT_LENGTH = 65;
const CYCLE = DAY_LENGTH + NIGHT_LENGTH;

const rng = makeRng(seed);
const world = generateWorld(rng);
const player = makePlayer(WORLD_W * TILE / 2, WORLD_H * TILE / 2);
const input = makeInput(canvas);
const audio = makeAudio();
const camera = makeCamera();
camera.x = player.x - VIEW_W / 2;
camera.y = player.y - VIEW_H / 2;

let wraiths = [];
let floaters = [];
let ash = [];
let events = [];
let time = 0;
let cycleT = 12;
let day = 1;
let nightSpawned = false;
let state = shotName ? 'play' : 'title';
let highlightCraft = -1;
let announcedPhase = '';
let storm = false;
let stormUntil = 0;
let wonOnce = false;
let nextEruption = 40;
world.enrageT = 0;
world.eruption = null;

for (let i = 0; i < 70; i++) {
  ash.push({ x: rng() * VIEW_W, y: rng() * VIEW_H, v: 12 + rng() * 22, drift: rng() * 6 });
}

function phaseOf(t) {
  if (t < 10) return ['DAWN', t / 10];
  if (t < DAY_LENGTH - 12) return ['DAY', t / DAY_LENGTH];
  if (t < DAY_LENGTH) return ['DUSK', (t - (DAY_LENGTH - 12)) / 12];
  return ['NIGHT', (t - DAY_LENGTH) / NIGHT_LENGTH];
}

function nightFactor(t) {
  if (t < DAY_LENGTH - 12) return 0;
  if (t < DAY_LENGTH) return (t - (DAY_LENGTH - 12)) / 12;
  if (t < CYCLE - 8) return 1;
  return Math.max(0, (CYCLE - t) / 8);
}

function addFloater(text, x, y, color) {
  floaters.push({ text, x, y, life: 1.6, color });
}

function handleEvents() {
  for (const e of events) {
    if (e.type === 'hit') audio.hit();
    if (e.type === 'pickup') {
      audio.pickup();
      addFloater('+' + e.amount + ' ' + e.item.toUpperCase(), e.x, e.y, '#ffd27a');
    }
    if (e.type === 'craft') {
      audio.craft();
      addFloater(RECIPES.find((r) => r.id === e.id).name.toUpperCase() + '!', e.x, e.y, '#ffb347');
    }
    if (e.type === 'eat') {
      audio.eat();
      addFloater(e.cooked ? '+46 FOOD' : '+22 FOOD', e.x, e.y, '#9ad67a');
    }
    if (e.type === 'drink') {
      audio.eat();
      addFloater('+55 WATER', e.x, e.y, '#7ab8e8');
    }
    if (e.type === 'snare') {
      audio.wallHit();
      addFloater('SNARE SPRUNG! -4', e.x, e.y, '#e8b64c');
    }
    if (e.type === 'wraithHit') {
      audio.hurt();
      camera.shake = 0.7;
    }
    if (e.type === 'wallHit') audio.wallHit();
    if (e.type === 'wallDown') addFloater('WALL DOWN', e.x, e.y, '#e8b64c');
    if (e.type === 'wraithDown') {
      addFloater('WRAITH BANISHED', e.x, e.y - 14, '#cfd8ff');
    }
    if (e.type === 'bossDown') {
      addFloater('THE HOLLOW KING FALLS', e.x, e.y - 30, '#ffb347');
      audio.dawn();
    }
    if (e.type === 'shed') {
      wraiths.push(makeWraith(e.wx, e.wy, rng, day));
      addFloater('WRAITHLET SHED!', e.x, e.y, '#c9a8e8');
    }
    if (e.type === 'death') {
      state = 'dead';
      statusEl.textContent = 'You died on day ' + day + '. Press R to restart.';
    }
  }
  events = [];
}

function update(dt) {
  time += dt;
  for (const p of ash) {
    p.y += p.v * (storm ? 2.2 : 1) * dt;
    p.x += (Math.sin(time + p.drift) * 6 - (storm ? 26 : 0)) * dt;
    if (p.y > VIEW_H) { p.y = -4; p.x = rng() * VIEW_W; }
  }
  for (const f of floaters) {
    f.y -= dt * 26;
    f.life -= dt;
  }
  floaters = floaters.filter((f) => f.life > 0);
  if (state !== 'play') return;
  cycleT += dt;
  if (cycleT >= CYCLE) {
    cycleT -= CYCLE;
    day += 1;
    nightSpawned = false;
    audio.dawn();
    addFloater('DAY ' + day, player.x, player.y - 40, '#ffb347');
    // Ash storms roll in on some days: wraiths quicken, the vale greys.
    if (rng() < 0.45) {
      stormUntil = time + 25 + rng() * 20;
      addFloater('ASH STORM ROLLS IN', player.x, player.y - 62, '#e8d9b0');
    }
    if (day === 6 && !wonOnce) {
      wonOnce = true;
      state = 'win';
      statusEl.textContent = 'Five nights survived. Press Enter to keep going.';
    }
  }
  storm = time < stormUntil;
  const [phase] = phaseOf(cycleT);
  if (phase !== announcedPhase) {
    announcedPhase = phase;
    statusEl.textContent = 'Day ' + day + ', ' + phase.toLowerCase() + '. Health ' + Math.ceil(player.hp) + ', hunger ' + Math.ceil(player.hunger) + '.';
    if (phase === 'NIGHT') {
      audio.wraith();
      addFloater('THE WRAITHS RISE', player.x, player.y - 44, '#cfd8ff');
    }
  }
  const isNight = cycleT >= DAY_LENGTH;
  if (isNight && !nightSpawned) {
    nightSpawned = true;
    wraiths = wraiths.concat(spawnNightWraiths(world, player, rng, day));
    if (day >= 3) addFloater(BOSSES[Math.min(5, day)].name + ' RISES', player.x, player.y - 66, '#ffb347');
  }
  // Ember eruptions: a shard vent bursts, embers scatter, wraiths enrage.
  world.enrageT = Math.max(0, world.enrageT - dt);
  if (world.eruption) {
    world.eruption.t -= dt;
    if (world.eruption.t <= 0) world.eruption = null;
  } else if (time >= nextEruption) {
    nextEruption = time + 45 + rng() * 30;
    const shards = world.objects.filter((o) => o.kind === 'shard');
    if (shards.length) {
      const vent = shards[Math.floor(rng() * shards.length)];
      world.eruption = { x: vent.tx * TILE + 16, y: vent.ty * TILE + 16, t: 12 };
      world.enrageT = 12;
      player.bag.ember += 1;
      addFloater('EMBER ERUPTION! +1 EMBER', world.eruption.x, world.eruption.y - 30, '#ff9a3c');
      audio.wraith();
    }
  }
  updatePlayer(player, input, world, dt, events);
  updateWarmth(player, world, dt, isNight, storm);
  restByFire(player, world, dt);
  if (input.gather && player.swingCooldown <= 0) drinkAtPond(player, world, events);
  if (consumeEat(input)) eatFood(player, events);
  const craftIdx = consumeCraft(input);
  if (craftIdx >= 0) craft(player, RECIPES[craftIdx], world, events);
  if (input.mouseDown) {
    for (const rect of craftPanelRects()) {
      if (input.mouseX >= rect.x && input.mouseX <= rect.x + rect.w &&
          input.mouseY >= rect.y && input.mouseY <= rect.y + rect.h) {
        craft(player, RECIPES[rect.index], world, events);
        input.mouseDown = false;
        input.gather = false;
      }
    }
  }
  highlightCraft = -1;
  for (const rect of craftPanelRects()) {
    if (input.mouseX >= rect.x && input.mouseX <= rect.x + rect.w &&
        input.mouseY >= rect.y && input.mouseY <= rect.y + rect.h) highlightCraft = rect.index;
  }
  wraiths = updateWraiths(wraiths, player, world, dt, isNight, events);
  for (const fire of world.fires) fire.phase += dt;
  updateCamera(camera, player, dt);
  handleEvents();
}

function draw() {
  const shakeX = camera.shake > 0 ? (rng() - 0.5) * camera.shake * 7 : 0;
  const shakeY = camera.shake > 0 ? (rng() - 0.5) * camera.shake * 7 : 0;
  const cam = { x: camera.x + shakeX, y: camera.y + shakeY };
  drawWorld(ctx, world, cam, time);
  drawSnares(ctx, world, cam);
  if (state === 'play') {
    const t = buildTarget(player);
    const free = world.tiles[t.ty * WORLD_W + t.tx] !== 2 &&
      !world.objects.some((o) => o.tx === t.tx && o.ty === t.ty) &&
      !world.walls.some((w) => w.tx === t.tx && w.ty === t.ty);
    const affordable = RECIPES.some((r) => (r.id === 'wall' || r.id === 'snare') && canCraft(player, r, world));
    if (free && affordable) drawBuildPreview(ctx, player, world, cam);
  }
  const actors = [
    ...wraiths.map((w) => ({ y: w.y, draw: () => drawWraith(ctx, w, cam, time) })),
    { y: player.y, draw: () => drawPlayer(ctx, player, cam, time) },
  ].sort((a, b) => a.y - b.y);
  for (const a of actors) a.draw();
  drawDarkness(ctx, world, player, cam, nightFactor(cycleT), time);
  drawVignette(ctx, nightFactor(cycleT));
  drawAshRain(ctx, ash, storm);
  drawFloaters(ctx, floaters, cam);
  const [phase, frac] = phaseOf(cycleT);
  drawHud(ctx, player, world, day, phase, frac, highlightCraft, {
    nights: day - 1, boss: wraiths.find((w) => w.boss) || null, wraiths, storm,
    eruption: !!world.eruption,
  });
  if (state === 'title') drawTitle(ctx, time);
  if (state === 'dead') drawDeath(ctx, day, player.bag.ember);
  if (state === 'win') drawWin(ctx, player.bag.ember);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (state === 'title' && input.started) state = 'play';
  update(dt);
  draw();
  requestAnimationFrame(frame);
}

// Demo scenes for screenshots: staged states of the real game, rendered by
// the same code path as play, then frozen for the camera.
function stageScene(name) {
  player.bag = { wood: 7, stone: 4, berry: 3, cooked: 1, ember: 2 };
  player.hasAxe = true;
  const cx = player.x;
  const cy = player.y;
  if (name === 'cover') {
    // Night 4: the Ashmother has come. Torch lit, snare set, ash storm,
    // an ember vent erupting beyond the palisade.
    day = 4;
    cycleT = DAY_LENGTH + 26;
    storm = true;
    stormUntil = time + 999;
    player.torch = 41;
    player.hasBlade = true;
    player.swing = 0.62;
    player.x = cx - 34;
    player.faceX = 1;
    player.faceY = 0.2;
    world.fires.push({ x: cx + 44, y: cy + 18, phase: 0.4 });
    world.shelters.push({ x: cx - 120, y: cy + 66 });
    world.eruption = { x: cx - 240, y: cy - 130, t: 9 };
    world.enrageT = 9;
    world.walls.push({ tx: Math.floor(cx / TILE) - 2, ty: Math.floor(cy / TILE) + 2, hp: 4, maxHp: 6 });
    world.walls.push({ tx: Math.floor(cx / TILE) - 1, ty: Math.floor(cy / TILE) + 2, hp: 6, maxHp: 6 });
    world.snares.push({ x: cx + 92, y: cy + 44, sprung: false });
    const boss = makeBoss(cx + 150, cy - 74, rng, 4);
    boss.hp = 29;
    wraiths.push(boss);
    wraiths.push(makeWraith(cx + 128, cy - 42, rng, 4));
    wraiths.push(makeWraith(cx - 168, cy + 26, rng, 4));
    wraiths[1].hp = 2;
    player.hp = 82;
    player.hunger = 64;
    player.thirst = 58;
    player.warmth = 62;
    addFloater('SNARE SPRUNG! -4', cx + 92, cy + 20, '#e8b64c');
  } else if (name === 'day') {
    // The pond run: thirst makes the vale's far corner matter.
    cycleT = 34;
    let minTx = 99;
    let maxTx = -1;
    let maxTy = -1;
    for (let ty = 0; ty < WORLD_H; ty++) {
      for (let tx = 0; tx < WORLD_W; tx++) {
        if (world.tiles[ty * WORLD_W + tx] === 2) {
          minTx = Math.min(minTx, tx);
          maxTx = Math.max(maxTx, tx);
          maxTy = Math.max(maxTy, ty);
        }
      }
    }
    player.x = ((minTx + maxTx) / 2) * TILE;
    player.y = (maxTy + 1) * TILE + 26;
    player.faceX = 0;
    player.faceY = -1;
    camera.x = player.x - VIEW_W / 2;
    camera.y = player.y - VIEW_H / 2;
    player.thirst = 46;
    drinkAtPond(player, world, events);
    handleEvents();
    player.swing = 0.7;
  } else if (name === 'craft') {
    cycleT = DAY_LENGTH - 7;
    world.fires.push({ x: cx + 40, y: cy + 10, phase: 1.2 });
    world.walls.push({ tx: Math.floor(cx / TILE) + 2, ty: Math.floor(cy / TILE) + 1, hp: 6, maxHp: 6 });
    world.walls.push({ tx: Math.floor(cx / TILE) + 2, ty: Math.floor(cy / TILE) + 2, hp: 6, maxHp: 6 });
    world.snares.push({ x: cx - 70, y: cy + 52, sprung: false });
    world.shelters.push({ x: cx - 130, y: cy - 40 });
    highlightCraft = 6;
    player.faceX = -0.7;
    player.faceY = 0.7;
    player.hunger = 48;
    player.thirst = 72;
    player.warmth = 84;
    addFloater('LEAN-TO SHELTER!', cx, cy - 30, '#ffb347');
  } else if (name === 'dawn') {
    // Dawn of day 4: three nights survived, the King banished at first light.
    cycleT = 5;
    day = 4;
    world.fires.push({ x: cx + 38, y: cy + 16, phase: 2.1 });
    world.shelters.push({ x: cx - 110, y: cy + 40 });
    world.snares.push({ x: cx + 120, y: cy + 60, sprung: true });
    wraiths.push(makeWraith(cx - 140, cy - 70, rng, 3));
    wraiths.push(makeWraith(cx + 170, cy - 40, rng, 3));
    wraiths[0].fleeing = true;
    wraiths[1].fleeing = true;
    player.hp = 57;
    player.hunger = 88;
    player.thirst = 66;
    addFloater('WRAITH BANISHED', cx + 60, cy - 40, '#cfd8ff');
    addFloater('+5 EMBER', cx + 96, cy - 12, '#ffd27a');
  }
  announcedPhase = phaseOf(cycleT)[0];
  for (let i = 0; i < 26; i++) update(1 / 30);
  draw();
  window.__ready = true;
}

if (shotName) {
  stageScene(shotName);
} else {
  requestAnimationFrame(frame);
}

window.addEventListener('keydown', (e) => {
  if (state === 'dead' && e.code === 'KeyR') location.reload();
  if (state === 'win' && e.code === 'Enter') state = 'play';
});
