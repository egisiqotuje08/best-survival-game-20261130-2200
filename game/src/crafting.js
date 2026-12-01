// Emberfall crafting: gathering answers danger. Fire answers the dark and
// the wraiths, the axe answers slow gathering, walls answer the hunt, and
// roast berries answer hunger better than raw ones.
import { TILE, objectAt } from './world.js';

export const RECIPES = [
  { id: 'campfire', name: 'Campfire', cost: { wood: 3, stone: 2 }, hint: 'Light, warmth, wraith-ward' },
  { id: 'axe', name: 'Stone Axe', cost: { wood: 2, stone: 1 }, hint: 'Gather faster, fight back' },
  { id: 'wall', name: 'Palisade Wall', cost: { wood: 2 }, hint: 'Blocks the wraiths' },
  { id: 'snare', name: 'Snare Trap', cost: { wood: 1, stone: 1 }, hint: 'Wraiths blunder in: 4 dmg' },
  { id: 'torch', name: 'Torch', cost: { wood: 2 }, hint: 'Carried light, 60 seconds' },
  { id: 'roast', name: 'Roast Berries', cost: { berry: 1 }, hint: 'Cook at a fire: +46 hunger' },
  { id: 'shelter', name: 'Lean-to Shelter', cost: { wood: 4, stone: 2 }, hint: 'Warmth + rest, storm-proof' },
  { id: 'blade', name: 'Ember Blade', cost: { ember: 1, stone: 2 }, hint: 'Wraiths fear the swing' },
];

// The tile a wall or snare would occupy: just ahead of the survivor.
// The renderer draws this as a dashed ghost so placement is never a guess.
export function buildTarget(player) {
  return {
    tx: Math.floor((player.x + player.faceX * 40) / TILE),
    ty: Math.floor((player.y + player.faceY * 40) / TILE),
  };
}

export function canCraft(player, recipe, world) {
  for (const [item, n] of Object.entries(recipe.cost)) {
    if (player.bag[item] < n) return false;
  }
  if (recipe.id === 'axe' && player.hasAxe) return false;
  if (recipe.id === 'blade' && player.hasBlade) return false;
  if (recipe.id === 'roast') {
    return world.fires.some((f) => Math.hypot(f.x - player.x, f.y - player.y) < 80);
  }
  return true;
}

export function craft(player, recipe, world, events) {
  if (!canCraft(player, recipe, world)) return false;
  for (const [item, n] of Object.entries(recipe.cost)) player.bag[item] -= n;
  if (recipe.id === 'campfire') {
    world.fires.push({ x: player.x + player.faceX * 34, y: player.y + player.faceY * 34, phase: 0 });
  } else if (recipe.id === 'axe') {
    player.hasAxe = true;
  } else if (recipe.id === 'wall') {
    const { tx, ty } = buildTarget(player);
    if (!objectAt(world, tx, ty) && !world.walls.some((w) => w.tx === tx && w.ty === ty)) {
      world.walls.push({ tx, ty, hp: 6, maxHp: 6 });
    } else {
      player.bag.wood += 2;
      return false;
    }
  } else if (recipe.id === 'snare') {
    const { tx, ty } = buildTarget(player);
    world.snares.push({ x: tx * TILE + 16, y: ty * TILE + 16, sprung: false });
  } else if (recipe.id === 'torch') {
    player.torch = 60;
  } else if (recipe.id === 'shelter') {
    const { tx, ty } = buildTarget(player);
    world.shelters.push({ x: tx * TILE + 16, y: ty * TILE + 16 });
  } else if (recipe.id === 'blade') {
    player.hasBlade = true;
  } else if (recipe.id === 'roast') {
    player.bag.cooked += 1;
  }
  events.push({ type: 'craft', id: recipe.id, x: player.x, y: player.y - 24 });
  return true;
}

export function costText(recipe) {
  return Object.entries(recipe.cost)
    .map(([item, n]) => n + ' ' + item)
    .join(' + ');
}
