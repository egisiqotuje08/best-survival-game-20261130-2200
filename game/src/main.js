// Emberfall: survive the Hollow Vale. Gather by day, craft fire, axe and
// walls, and hold back the Hollow Wraiths that hunt by night.
import { makeRng } from './rng.js';
import { TILE, WORLD_W, WORLD_H, generateWorld } from './world.js';
import { makePlayer, updatePlayer, eatFood, restByFire, swingGather } from './player.js';
import { spawnNightWraiths, updateWraiths, makeWraith } from './enemies.js';
import { RECIPES, craft } from './crafting.js';
import { makeInput, consumeCraft, consumeEat } from './input.js';
import { makeAudio } from './audio.js';
import {
  VIEW_W, VIEW_H, makeCamera, updateCamera, drawWorld, drawPlayer, drawWraith,
  drawDarkness, drawAshRain, drawFloaters, drawHud, drawTitle, drawDeath, craftPanelRects,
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
    if (e.type === 'wraithHit') {
      audio.hurt();
      camera.shake = 0.7;
    }
    if (e.type === 'wallHit') audio.wallHit();
    if (e.type === 'wallDown') addFloater('WALL DOWN', e.x, e.y, '#e8b64c');
    if (e.type === 'wraithDown') {
      addFloater('WRAITH BANISHED', e.x, e.y - 14, '#cfd8ff');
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
    p.y += p.v * dt;
    p.x += Math.sin(time + p.drift) * 6 * dt;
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
  }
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
  }
  updatePlayer(player, input, world, dt, events);
  restByFire(player, world, dt);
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
  const actors = [
    ...wraiths.map((w) => ({ y: w.y, draw: () => drawWraith(ctx, w, cam, time) })),
    { y: player.y, draw: () => drawPlayer(ctx, player, cam, time) },
  ].sort((a, b) => a.y - b.y);
  for (const a of actors) a.draw();
  drawDarkness(ctx, world, player, cam, nightFactor(cycleT), time);
  drawAshRain(ctx, ash);
  drawFloaters(ctx, floaters, cam);
  const [phase, frac] = phaseOf(cycleT);
  drawHud(ctx, player, world, day, phase, frac, highlightCraft);
  if (state === 'title') drawTitle(ctx, time);
  if (state === 'dead') drawDeath(ctx, day, player.bag.ember);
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
    cycleT = DAY_LENGTH + 26;
    world.fires.push({ x: cx + 44, y: cy + 18, phase: 0.4 });
    world.walls.push({ tx: Math.floor(cx / TILE) - 2, ty: Math.floor(cy / TILE) + 2, hp: 4, maxHp: 6 });
    world.walls.push({ tx: Math.floor(cx / TILE) - 1, ty: Math.floor(cy / TILE) + 2, hp: 6, maxHp: 6 });
    wraiths.push(makeWraith(cx + 128, cy - 42, rng));
    wraiths.push(makeWraith(cx - 168, cy + 26, rng));
    wraiths[0].hp = 2;
    player.hp = 82;
    player.hunger = 64;
    addFloater('+2 WOOD', cx - 30, cy - 30, '#ffd27a');
  } else if (name === 'day') {
    cycleT = 34;
    const tree = world.objects.find((o) => o.kind === 'tree');
    player.x = tree.tx * TILE + 16;
    player.y = tree.ty * TILE + 60;
    camera.x = player.x - VIEW_W / 2;
    camera.y = player.y - VIEW_H / 2;
    swingGather(player, world, events);
    handleEvents();
    player.swing = 0.7;
  } else if (name === 'craft') {
    cycleT = DAY_LENGTH - 7;
    world.fires.push({ x: cx + 40, y: cy + 10, phase: 1.2 });
    world.walls.push({ tx: Math.floor(cx / TILE) + 2, ty: Math.floor(cy / TILE) + 1, hp: 6, maxHp: 6 });
    world.walls.push({ tx: Math.floor(cx / TILE) + 2, ty: Math.floor(cy / TILE) + 2, hp: 6, maxHp: 6 });
    highlightCraft = 0;
    player.hunger = 48;
    addFloater('CAMPFIRE!', cx, cy - 30, '#ffb347');
  } else if (name === 'dawn') {
    cycleT = 5;
    day = 2;
    world.fires.push({ x: cx + 38, y: cy + 16, phase: 2.1 });
    wraiths.push(makeWraith(cx - 120, cy - 60, rng));
    wraiths.push(makeWraith(cx + 150, cy - 30, rng));
    wraiths[0].fleeing = true;
    wraiths[1].hp = 1;
    player.hp = 54;
    player.hunger = 88;
    addFloater('WRAITH BANISHED', cx + 60, cy - 40, '#cfd8ff');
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
});
