// Emberfall rendering: the vale, its survivor, the wraiths, firelight and
// the HUD. Everything is drawn from code; there are no image assets.
import { TILE, WORLD_W, WORLD_H, TILE_ASH, TILE_WATER, tileAt } from './world.js';
import { RECIPES, canCraft, costText, buildTarget } from './crafting.js';

export const VIEW_W = 960;
export const VIEW_H = 600;

const GRASS = ['#55683c', '#5d7143', '#4e6038'];
const ASH = ['#94856f', '#867761'];

export function makeCamera() {
  return { x: 0, y: 0, shake: 0 };
}

export function updateCamera(camera, player, dt) {
  const lookX = player.x + player.faceX * 46 - VIEW_W / 2;
  const lookY = player.y + player.faceY * 34 - VIEW_H / 2;
  camera.x += (lookX - camera.x) * Math.min(1, dt * 5);
  camera.y += (lookY - camera.y) * Math.min(1, dt * 5);
  camera.x = Math.max(0, Math.min(WORLD_W * TILE - VIEW_W, camera.x));
  camera.y = Math.max(0, Math.min(WORLD_H * TILE - VIEW_H, camera.y));
  camera.shake = Math.max(0, camera.shake - dt * 3);
}

function tileShade(tx, ty) {
  return ((tx * 73856093) ^ (ty * 19349663)) % 3;
}

export function drawWorld(ctx, world, camera, time) {
  const x0 = Math.max(0, Math.floor(camera.x / TILE));
  const y0 = Math.max(0, Math.floor(camera.y / TILE));
  const x1 = Math.min(WORLD_W - 1, x0 + Math.ceil(VIEW_W / TILE) + 1);
  const y1 = Math.min(WORLD_H - 1, y0 + Math.ceil(VIEW_H / TILE) + 1);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const t = tileAt(world, tx, ty);
      const sx = tx * TILE - camera.x;
      const sy = ty * TILE - camera.y;
      if (t === TILE_WATER) {
        ctx.fillStyle = '#2e4a5e';
        ctx.fillRect(sx, sy, TILE, TILE);
        ctx.fillStyle = 'rgba(160,200,225,0.25)';
        const wob = Math.sin(time * 2 + tx + ty) * 2;
        ctx.fillRect(sx + 4, sy + 12 + wob, 18, 3);
      } else if (t === TILE_ASH) {
        ctx.fillStyle = ASH[tileShade(tx, ty) % 2];
        ctx.fillRect(sx, sy, TILE, TILE);
        // Ash speckle: pale flecks settled in the drift.
        ctx.fillStyle = 'rgba(235,226,210,0.35)';
        const h1 = (tx * 31 + ty * 17) % 20;
        ctx.fillRect(sx + 4 + h1, sy + 6 + ((tx * 13 + ty * 7) % 18), 3, 2);
        ctx.fillRect(sx + 8 + ((tx * 7 + ty * 23) % 16), sy + 20 - ((tx * 5 + ty * 11) % 9), 2.4, 2);
      } else {
        ctx.fillStyle = GRASS[tileShade(tx, ty)];
        ctx.fillRect(sx, sy, TILE, TILE);
        // Large soft meadow patches: warm light pooled on the grass.
        if ((tx * 3 + ty * 5) % 7 === 0) {
          ctx.fillStyle = 'rgba(255,214,130,0.07)';
          ctx.beginPath();
          ctx.ellipse(sx + 16, sy + 16, 30, 18, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        // Grass tufts: three short strokes, seeded by tile.
        ctx.strokeStyle = 'rgba(30,48,24,0.55)';
        ctx.lineWidth = 1.6;
        const gx = sx + 6 + ((tx * 19 + ty * 29) % 18);
        const gy = sy + 20 + ((tx * 11 + ty * 5) % 8);
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.lineTo(gx - 2, gy - 6);
        ctx.moveTo(gx + 3, gy);
        ctx.lineTo(gx + 3, gy - 7);
        ctx.moveTo(gx + 6, gy);
        ctx.lineTo(gx + 8, gy - 6);
        ctx.stroke();
        if ((tx * 7 + ty * 13) % 11 === 0) {
          ctx.fillStyle = 'rgba(232,182,76,0.7)';
          ctx.beginPath();
          ctx.arc(sx + 10 + ((tx * 3) % 12), sy + 9 + ((ty * 7) % 10), 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
  for (const shelter of world.shelters) drawShelter(ctx, shelter, camera);
  if (world.eruption) drawEruption(ctx, world.eruption, camera, time);
  for (const wall of world.walls) drawWall(ctx, wall, camera);
  const sorted = [...world.objects].sort((a, b) => a.ty - b.ty);
  for (const obj of sorted) drawObject(ctx, obj, camera, time);
  for (const fire of world.fires) drawFire(ctx, fire, camera, time);
}

function drawShelter(ctx, shelter, camera) {
  // Lean-to: two poles, a slanted hide roof, a warm dark mouth.
  const sx = shelter.x - camera.x;
  const sy = shelter.y - camera.y;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 14, 26, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4a3421';
  ctx.fillRect(sx - 20, sy - 2, 40, 16);
  ctx.fillStyle = '#8a5a34';
  ctx.beginPath();
  ctx.moveTo(sx - 26, sy + 2);
  ctx.lineTo(sx + 6, sy - 24);
  ctx.lineTo(sx + 26, sy + 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#6b4a2e';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(sx - 20 + i * 8, sy - 2 - i * 4);
    ctx.lineTo(sx + 16 + i * 4, sy - 2 - i * 4);
    ctx.stroke();
  }
  ctx.fillStyle = '#2c1e12';
  ctx.beginPath();
  ctx.moveTo(sx - 7, sy + 14);
  ctx.lineTo(sx, sy - 6);
  ctx.lineTo(sx + 7, sy + 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,170,70,0.5)';
  ctx.beginPath();
  ctx.arc(sx, sy + 8, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawEruption(ctx, eruption, camera, time) {
  // An ember vent mid-eruption: a column of sparks and a molten mouth.
  const sx = eruption.x - camera.x;
  const sy = eruption.y - camera.y;
  const pulse = 0.8 + Math.sin(time * 7) * 0.2;
  ctx.fillStyle = '#ff7a2e';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 8, 16 * pulse, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd27a';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 7, 8 * pulse, 3.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,160,60,0.85)';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + time * 2;
    const r = 10 + ((time * 30 + i * 13) % 26);
    ctx.fillRect(sx + Math.cos(a) * r * 0.4, sy - r, 3, 3);
  }
}

function drawWall(ctx, wall, camera) {
  const sx = wall.tx * TILE - camera.x;
  const sy = wall.ty * TILE - camera.y;
  ctx.fillStyle = '#6b4a2e';
  ctx.fillRect(sx + 2, sy + 8, 28, 22);
  ctx.fillStyle = '#7d5836';
  for (let i = 0; i < 4; i++) ctx.fillRect(sx + 4 + i * 7, sy + 2, 5, 28);
  ctx.fillStyle = '#54381f';
  ctx.fillRect(sx + 2, sy + 14, 28, 4);
  if (wall.hp !== undefined && wall.hp < wall.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(sx + 2, sy - 6, 28, 5);
    ctx.fillStyle = '#e8b64c';
    ctx.fillRect(sx + 3, sy - 5, 26 * (wall.hp / wall.maxHp), 3);
  }
}

function drawObject(ctx, obj, camera, time) {
  const sx = obj.tx * TILE + 16 - camera.x;
  const sy = obj.ty * TILE + 16 - camera.y;
  const wob = obj.wobble > 0 ? Math.sin(time * 40) * obj.wobble * 2 : 0;
  obj.wobble = Math.max(0, obj.wobble - 0.04);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 13, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  if (obj.kind === 'tree') {
    ctx.fillStyle = '#5a4030';
    ctx.fillRect(sx - 3 + wob, sy - 4, 7, 18);
    const greens = ['#33522c', '#3f6336', '#385a30'];
    ctx.fillStyle = greens[obj.variant];
    ctx.beginPath();
    ctx.arc(sx + wob, sy - 14, 17, 0, Math.PI * 2);
    ctx.arc(sx - 11 + wob, sy - 6, 12, 0, Math.PI * 2);
    ctx.arc(sx + 11 + wob, sy - 6, 12, 0, Math.PI * 2);
    ctx.fill();
    // Ember rim-light on the canopy's sunward edge.
    ctx.strokeStyle = 'rgba(255,190,90,0.55)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(sx + wob, sy - 14, 16.4, -2.4, -0.7);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,190,90,0.5)';
    ctx.beginPath();
    ctx.arc(sx - 5 + wob, sy - 18, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (obj.kind === 'rock') {
    ctx.fillStyle = '#7d7a72';
    ctx.beginPath();
    ctx.moveTo(sx - 14 + wob, sy + 12);
    ctx.lineTo(sx - 9 + wob, sy - 8);
    ctx.lineTo(sx + 3 + wob, sy - 13);
    ctx.lineTo(sx + 14 + wob, sy - 2);
    ctx.lineTo(sx + 12 + wob, sy + 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#96928a';
    ctx.beginPath();
    ctx.moveTo(sx - 9 + wob, sy - 8);
    ctx.lineTo(sx + 3 + wob, sy - 13);
    ctx.lineTo(sx + 6 + wob, sy - 2);
    ctx.lineTo(sx - 4 + wob, sy + 2);
    ctx.closePath();
    ctx.fill();
  } else if (obj.kind === 'bush') {
    ctx.fillStyle = '#3f6038';
    ctx.beginPath();
    ctx.arc(sx + wob, sy + 2, 13, 0, Math.PI * 2);
    ctx.arc(sx - 9 + wob, sy + 7, 9, 0, Math.PI * 2);
    ctx.arc(sx + 9 + wob, sy + 7, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c23b4e';
    const dots = [[-6, -2], [3, -6], [8, 3], [-2, 5], [-10, 5]];
    for (const [dx, dy] of dots) {
      ctx.beginPath();
      ctx.arc(sx + dx + wob, sy + dy, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    const pulse = 0.75 + Math.sin(time * 3 + obj.tx) * 0.25;
    ctx.fillStyle = '#ff9a3c';
    ctx.beginPath();
    ctx.moveTo(sx, sy - 12 * pulse);
    ctx.lineTo(sx + 8, sy + 6);
    ctx.lineTo(sx - 8, sy + 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd27a';
    ctx.beginPath();
    ctx.arc(sx, sy - 1, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  if (obj.hp < obj.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(sx - 13, sy - 30, 26, 5);
    ctx.fillStyle = '#e8b64c';
    ctx.fillRect(sx - 12, sy - 29, 24 * (obj.hp / obj.maxHp), 3);
  }
}

function drawFire(ctx, fire, camera, time) {
  const sx = fire.x - camera.x;
  const sy = fire.y - camera.y;
  ctx.fillStyle = '#4a4a4a';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(sx + Math.cos(a) * 13, sy + Math.sin(a) * 6 + 5, 4.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#5a4030';
  ctx.fillRect(sx - 10, sy + 3, 20, 5);
  const flick = Math.sin(time * 11 + fire.phase) * 3;
  ctx.fillStyle = '#ff7a2e';
  ctx.beginPath();
  ctx.moveTo(sx - 9, sy + 4);
  ctx.quadraticCurveTo(sx - 4, sy - 14 + flick, sx, sy - 24 + flick);
  ctx.quadraticCurveTo(sx + 5, sy - 13 + flick, sx + 9, sy + 4);
  ctx.fill();
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.moveTo(sx - 5, sy + 4);
  ctx.quadraticCurveTo(sx, sy - 10 + flick, sx + 1, sy - 15 + flick);
  ctx.quadraticCurveTo(sx + 4, sy - 8, sx + 5, sy + 4);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(sx, sy - 2, 3.6, 0, Math.PI * 2);
  ctx.fill();
}

export function drawPlayer(ctx, player, camera, time) {
  const sx = player.x - camera.x;
  const sy = player.y - camera.y;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale(1.28, 1.28);
  ctx.translate(-sx, -sy);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 14, 12, 4.6, 0, 0, Math.PI * 2);
  ctx.fill();
  const bob = Math.abs(Math.sin(player.walkPhase)) * 2;
  const flash = player.hurtFlash > 0.3;
  // Cloak body.
  ctx.fillStyle = flash ? '#e8e0d0' : '#b8542e';
  ctx.beginPath();
  ctx.moveTo(sx - 9, sy + 13);
  ctx.quadraticCurveTo(sx - 11, sy - 6 - bob, sx, sy - 9 - bob);
  ctx.quadraticCurveTo(sx + 11, sy - 6 - bob, sx + 9, sy + 13);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = flash ? '#fff' : '#8f3d20';
  ctx.fillRect(sx - 9, sy + 9, 18, 4);
  // Head and hood.
  ctx.fillStyle = '#e8c39a';
  ctx.beginPath();
  ctx.arc(sx, sy - 13 - bob, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = flash ? '#e8e0d0' : '#7a3b22';
  ctx.beginPath();
  ctx.arc(sx, sy - 15 - bob, 8, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(sx - 8, sy - 15 - bob, 16, 3);
  // Eyes toward facing.
  ctx.fillStyle = '#26221e';
  ctx.fillRect(sx + player.faceX * 3 - 3, sy - 13 - bob, 2.4, 2.4);
  ctx.fillRect(sx + player.faceX * 3 + 1.6, sy - 13 - bob, 2.4, 2.4);
  // Swing arm with axe or bare hand.
  if (player.swing > 0) {
    const a = Math.atan2(player.faceY, player.faceX) - 1.1 + (1 - player.swing) * 2.0;
    const hx = sx + Math.cos(a) * 17;
    const hy = sy - 2 + Math.sin(a) * 17;
    ctx.strokeStyle = '#e8c39a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 2);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    if (player.hasAxe) {
      ctx.strokeStyle = '#6b4a2e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(hx + Math.cos(a) * 12, hy + Math.sin(a) * 12);
      ctx.stroke();
      ctx.fillStyle = '#9a968e';
      ctx.fillRect(hx + Math.cos(a) * 11 - 3, hy + Math.sin(a) * 11 - 5, 8, 9);
    }
    if (player.hasBlade) {
      ctx.strokeStyle = '#ff9a3c';
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(hx + Math.cos(a) * 16, hy + Math.sin(a) * 16);
      ctx.stroke();
    }
  } else if (player.hasAxe) {
    ctx.strokeStyle = '#6b4a2e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(sx + 8, sy + 2);
    ctx.lineTo(sx + 14, sy + 10);
    ctx.stroke();
  }
  if (player.torch > 0) {
    // Torch in the off hand, flame up.
    const txp = sx - 13;
    const typ = sy + 2;
    ctx.strokeStyle = '#6b4a2e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(txp, typ + 8);
    ctx.lineTo(txp, typ - 6);
    ctx.stroke();
    const flick = Math.sin(time * 12) * 2;
    ctx.fillStyle = '#ff7a2e';
    ctx.beginPath();
    ctx.moveTo(txp - 4, typ - 6);
    ctx.quadraticCurveTo(txp, typ - 16 + flick, txp + 1, typ - 19 + flick);
    ctx.quadraticCurveTo(txp + 4, typ - 12, txp + 4, typ - 6);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.arc(txp, typ - 9, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawWraith(ctx, w, camera, time) {
  const sx = w.x - camera.x;
  const sy = w.y - camera.y + Math.sin(w.phase) * 3;
  const s = (w.scale || 1) * 1.22;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 16 * s, 13 * s, 4.6 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = w.burnFlash > 0.2 ? '#5a4a6e' : '#1c1a26';
  ctx.beginPath();
  ctx.moveTo(sx - 12 * s, sy + 15 * s);
  ctx.quadraticCurveTo(sx - 13 * s, sy - 12 * s, sx, sy - 19 * s);
  ctx.quadraticCurveTo(sx + 13 * s, sy - 12 * s, sx + 12 * s, sy + 15 * s);
  ctx.lineTo(sx + 7 * s, sy + 9 * s);
  ctx.lineTo(sx + 2 * s, sy + 15 * s);
  ctx.lineTo(sx - 3 * s, sy + 9 * s);
  ctx.lineTo(sx - 8 * s, sy + 15 * s);
  ctx.closePath();
  ctx.fill();
  if (w.boss) {
    // Crown of embers: each terror is known by its colour.
    ctx.fillStyle = w.crown || '#ff9a3c';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.arc(sx + i * 7 * s, sy - 20 * s + Math.abs(i) * 1.6 * s, 2.6 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.font = 'bold 13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb347';
    ctx.fillText(w.name || 'THE HOLLOW KING', sx, sy - 34 * s);
    ctx.textAlign = 'left';
  }
  ctx.fillStyle = '#cfd8ff';
  ctx.beginPath();
  ctx.arc(sx - 4.4 * s, sy - 10 * s, 2.2 * s, 0, Math.PI * 2);
  ctx.arc(sx + 4.4 * s, sy - 10 * s, 2.2 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(120,110,180,0.5)';
  ctx.beginPath();
  ctx.ellipse(sx, sy - 3 * s, 4 * s, 6 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  if (w.hp < w.maxHp && !w.boss) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(sx - 13, sy - 28, 26, 5);
    ctx.fillStyle = '#a89ae8';
    ctx.fillRect(sx - 12, sy - 27, 24 * Math.max(0, w.hp / w.maxHp), 3);
  }
}

export function drawSnares(ctx, world, camera) {
  for (const snare of world.snares) {
    const sx = snare.x - camera.x;
    const sy = snare.y - camera.y;
    ctx.strokeStyle = snare.sprung ? '#6e6252' : '#c9a86a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(sx, sy + 4, 11, 5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#7d5836';
    ctx.fillRect(sx - 12, sy - 2, 3, 8);
    ctx.fillRect(sx + 9, sy - 2, 3, 8);
    if (!snare.sprung) {
      ctx.fillStyle = '#e8b64c';
      ctx.beginPath();
      ctx.arc(sx, sy + 4, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function drawBuildPreview(ctx, player, world, camera) {
  // Dashed ghost on the tile a wall or snare would take, shown while
  // either is affordable: placement is read before it is spent.
  const { tx, ty } = buildTarget(player);
  const sx = tx * TILE - camera.x;
  const sy = ty * TILE - camera.y;
  ctx.strokeStyle = 'rgba(255,210,122,0.9)';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  ctx.strokeRect(sx + 2, sy + 2, TILE - 4, TILE - 4);
  ctx.setLineDash([]);
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,210,122,0.95)';
  ctx.textAlign = 'center';
  ctx.fillText('BUILD', sx + TILE / 2, sy - 4);
  ctx.textAlign = 'left';
}

export function drawDarkness(ctx, world, player, camera, nightFactor, time) {
  if (nightFactor <= 0.01) return;
  ctx.fillStyle = `rgba(9,11,32,${(nightFactor * 0.62).toFixed(3)})`;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.globalCompositeOperation = 'lighter';
  for (const fire of world.fires) {
    const sx = fire.x - camera.x;
    const sy = fire.y - camera.y;
    const flick = Math.sin(time * 9 + fire.phase) * 8;
    const grad = ctx.createRadialGradient(sx, sy, 8, sx, sy, 165 + flick);
    grad.addColorStop(0, 'rgba(255,160,60,0.34)');
    grad.addColorStop(0.55, 'rgba(255,120,40,0.14)');
    grad.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(sx - 180, sy - 180, 360, 360);
  }
  const px = player.x - camera.x;
  const py = player.y - camera.y;
  const pg = ctx.createRadialGradient(px, py, 4, px, py, 78);
  pg.addColorStop(0, 'rgba(255,190,110,0.13)');
  pg.addColorStop(1, 'rgba(255,190,110,0)');
  ctx.fillStyle = pg;
  ctx.fillRect(px - 80, py - 80, 160, 160);
  if (player.torch > 0) {
    // Carried torchlight: a ward that walks with you, and burns down.
    const flick = Math.sin(time * 10) * 6;
    const tg = ctx.createRadialGradient(px, py, 6, px, py, 118 + flick);
    tg.addColorStop(0, 'rgba(255,170,70,0.30)');
    tg.addColorStop(0.6, 'rgba(255,130,40,0.12)');
    tg.addColorStop(1, 'rgba(255,130,40,0)');
    ctx.fillStyle = tg;
    ctx.fillRect(px - 130, py - 130, 260, 260);
  }
  ctx.globalCompositeOperation = 'source-over';
}

export function drawVignette(ctx, nightFactor) {
  // Warm edge falloff: the vale darkens toward its rim, ember-warm at dusk.
  const grad = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.95);
  grad.addColorStop(0, 'rgba(20,10,4,0)');
  grad.addColorStop(1, `rgba(20,10,4,${(0.22 + nightFactor * 0.18).toFixed(3)})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  if (nightFactor > 0.05 && nightFactor < 0.95) {
    ctx.fillStyle = `rgba(255,140,60,${((1 - Math.abs(nightFactor - 0.5) * 2) * 0.10).toFixed(3)})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

export function drawAshRain(ctx, particles, storm = false) {
  if (storm) {
    // Ash storm: slanted streaks, twice the fall, the vale goes grey.
    ctx.strokeStyle = 'rgba(225,212,190,0.5)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (const p of particles) {
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - 7, p.y + 9);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(120,108,92,0.10)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    return;
  }
  ctx.fillStyle = 'rgba(220,210,195,0.55)';
  for (const p of particles) ctx.fillRect(p.x, p.y, 2.4, 2.4);
}

export function drawFloaters(ctx, floaters, camera) {
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const f of floaters) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(16,11,7,0.9)';
    ctx.strokeText(f.text, f.x - camera.x, f.y - camera.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x - camera.x, f.y - camera.y);
  }
  ctx.globalAlpha = 1;
}

function bar(ctx, x, y, w, h, frac, color, label, value) {
  ctx.fillStyle = 'rgba(24,16,10,0.66)';
  ctx.beginPath();
  ctx.roundRect(x - 4, y - 4, w + 8, h + 8, 6);
  ctx.fill();
  ctx.fillStyle = '#3a2c20';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(6, w * Math.max(0, Math.min(1, frac))), h, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  ctx.fillRect(x + 2, y + 2, Math.max(4, w * Math.max(0, Math.min(1, frac)) - 4), 3);
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f2d492';
  ctx.fillText(label, x, y - 7);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#fff6e0';
  ctx.fillText(String(Math.ceil(value)), x + w, y - 7);
  ctx.textAlign = 'left';
}

const SLOT_STYLE = {
  wood: ['#8a5a34', 'WOOD'], stone: ['#8d8a82', 'STONE'], berry: ['#c23b4e', 'BERRY'],
  cooked: ['#e07840', 'ROAST'], ember: ['#ffb347', 'EMBER'],
};

export function craftPanelRects() {
  const rects = [];
  for (let i = 0; i < RECIPES.length; i++) {
    rects.push({ x: VIEW_W - 216, y: 118 + i * 50, w: 200, h: 44, index: i });
  }
  return rects;
}

function drawMinimap(ctx, player, world, wraiths) {
  // The vale at a glance: pond, fires, snares, wraiths closing in.
  const mx = 16;
  const my = 238;
  const mw = 128;
  const mh = 88;
  ctx.fillStyle = 'rgba(20,14,10,0.78)';
  ctx.fillRect(mx - 3, my - 3, mw + 6, mh + 6);
  ctx.fillStyle = '#3d4a30';
  ctx.fillRect(mx, my, mw, mh);
  const sx = mw / (WORLD_W * TILE);
  const sy = mh / (WORLD_H * TILE);
  ctx.fillStyle = '#2e4a5e';
  for (let ty = 0; ty < WORLD_H; ty += 2) {
    for (let tx = 0; tx < WORLD_W; tx += 2) {
      if (tileAt(world, tx, ty) === TILE_WATER) ctx.fillRect(mx + tx * TILE * sx, my + ty * TILE * sy, 4, 3);
    }
  }
  ctx.fillStyle = '#e8b64c';
  for (const s of world.snares) ctx.fillRect(mx + s.x * sx - 1, my + s.y * sy - 1, 3, 3);
  ctx.fillStyle = '#ff9a3c';
  for (const f of world.fires) {
    ctx.beginPath();
    ctx.arc(mx + f.x * sx, my + f.y * sy, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#c23b4e';
  for (const w of wraiths) {
    ctx.beginPath();
    ctx.arc(mx + w.x * sx, my + w.y * sy, w.boss ? 3.6 : 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fff6e0';
  ctx.beginPath();
  ctx.arc(mx + player.x * sx, my + player.y * sy, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#6b4a2e';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(mx, my, mw, mh);
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.fillStyle = '#f2d492';
  ctx.fillText('VALE MAP', mx + 4, my + 12);
}

export function drawHud(ctx, player, world, day, phase, phaseFrac, highlightCraft, extra = {}) {
  bar(ctx, 22, 34, 210, 15, player.hp / player.maxHp, '#c23b3b', 'HEALTH', player.hp);
  bar(ctx, 22, 76, 210, 15, player.hunger / player.maxHunger, '#e08a3c', 'HUNGER', player.hunger);
  bar(ctx, 22, 118, 210, 15, player.thirst / player.maxThirst, '#4a90c2', 'THIRST', player.thirst);
  bar(ctx, 22, 160, 210, 15, player.warmth / player.maxWarmth, '#e8b64c', 'WARMTH', player.warmth);
  // Objective: five nights between you and the dawn that frees the vale.
  const nights = Math.min(5, extra.nights || 0);
  ctx.fillStyle = 'rgba(20,14,10,0.72)';
  ctx.fillRect(16, 188, 222, 40);
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = '#f2d492';
  ctx.fillText('SURVIVE 5 NIGHTS', 24, 206);
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.arc(150 + i * 17, 202, 6, 0, Math.PI * 2);
    ctx.fillStyle = i < nights ? '#ffb347' : '#3a2c20';
    ctx.fill();
    ctx.strokeStyle = '#6b4a2e';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,246,224,0.8)';
  ctx.fillText(nights + ' of 5 nights survived', 24, 222);
  drawMinimap(ctx, player, world, extra.wraiths || []);
  if (extra.boss) {
    ctx.fillStyle = 'rgba(20,14,10,0.78)';
    ctx.fillRect(VIEW_W / 2 - 170, 74, 340, 30);
    ctx.font = 'bold 13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb347';
    ctx.fillText(extra.boss.name || 'THE HOLLOW KING', VIEW_W / 2, 88);
    ctx.fillStyle = '#3a2c20';
    ctx.fillRect(VIEW_W / 2 - 158, 94, 316, 6);
    ctx.fillStyle = '#a89ae8';
    ctx.fillRect(VIEW_W / 2 - 158, 94, 316 * Math.max(0, extra.boss.hp / extra.boss.maxHp), 6);
    ctx.textAlign = 'left';
  }
  if (extra.storm) {
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillStyle = '#e8d9b0';
    ctx.fillText('ASH STORM — wraiths quicken', 24, 348);
  }
  if (extra.eruption) {
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillStyle = '#ff9a3c';
    ctx.fillText('EMBER ERUPTION — wraiths enraged', 24, 368);
  }
  // Day dial.
  ctx.fillStyle = 'rgba(20,14,10,0.72)';
  ctx.fillRect(VIEW_W / 2 - 108, 12, 216, 54);
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2d492';
  ctx.fillText('DAY ' + day + '  ·  ' + phase, VIEW_W / 2, 36);
  ctx.fillStyle = '#3a2c20';
  ctx.fillRect(VIEW_W / 2 - 92, 46, 184, 7);
  ctx.fillStyle = phase === 'NIGHT' ? '#8d9be8' : '#ffb347';
  ctx.fillRect(VIEW_W / 2 - 92, 46, 184 * phaseFrac, 7);
  ctx.textAlign = 'left';
  // Hotbar inventory.
  const items = ['wood', 'stone', 'berry', 'cooked', 'ember'];
  const bw = 74;
  const bx = VIEW_W / 2 - (items.length * bw) / 2;
  const by = VIEW_H - 76;
  items.forEach((item, i) => {
    const x = bx + i * bw;
    ctx.fillStyle = 'rgba(20,14,10,0.78)';
    ctx.fillRect(x, by, bw - 6, 60);
    ctx.strokeStyle = '#6b4a2e';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, by, bw - 6, 60);
    ctx.fillStyle = SLOT_STYLE[item][0];
    ctx.fillRect(x + 8, by + 8, 20, 20);
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillStyle = '#fff6e0';
    ctx.fillText(String(player.bag[item]), x + 34, by + 25);
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.fillStyle = '#f2d492';
    ctx.fillText(SLOT_STYLE[item][1], x + 8, by + 48);
  });
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,246,224,0.85)';
  ctx.fillText('WASD move · Shift sprint · E gather/drink · F eat · 1-8 craft', 20, VIEW_H - 14);
  if (player.hasAxe) {
    ctx.fillStyle = '#f2d492';
    ctx.fillText('STONE AXE', 24, 392);
  }
  if (player.hasBlade) {
    ctx.fillStyle = '#ff9a3c';
    ctx.fillText('EMBER BLADE', 110, 392);
  }
  if (player.torch > 0) {
    ctx.fillStyle = '#ffb347';
    ctx.fillText('TORCH ' + Math.ceil(player.torch) + 's', 24, 412);
  }
  // Craft panel.
  ctx.fillStyle = 'rgba(20,14,10,0.72)';
  ctx.fillRect(VIEW_W - 224, 84, 208, 26);
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillStyle = '#f2d492';
  ctx.fillText('CRAFT', VIEW_W - 212, 102);
  for (const rect of craftPanelRects()) {
    const recipe = RECIPES[rect.index];
    const ok = canCraft(player, recipe, world);
    ctx.fillStyle = rect.index === highlightCraft ? 'rgba(122,74,32,0.92)' : 'rgba(20,14,10,0.78)';
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    ctx.strokeStyle = ok ? '#e8b64c' : '#4a3a28';
    ctx.lineWidth = 2;
    ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillStyle = ok ? '#fff6e0' : '#9a8a76';
    ctx.fillText((rect.index + 1) + ' ' + recipe.name, rect.x + 10, rect.y + 17);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = '#f2d492';
    ctx.fillText(costText(recipe), rect.x + 10, rect.y + 31);
    ctx.fillStyle = 'rgba(255,246,224,0.75)';
    ctx.fillText(recipe.hint, rect.x + 10, rect.y + 42);
  }
}

export function drawTitle(ctx, time) {
  ctx.fillStyle = 'rgba(12,8,6,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillStyle = '#ffb347';
  ctx.fillText('EMBERFALL', VIEW_W / 2, 190);
  ctx.font = '20px Georgia, serif';
  ctx.fillStyle = '#f2d492';
  ctx.fillText('Ashes of the Hollow Vale', VIEW_W / 2, 228);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#fff6e0';
  ctx.fillText('Gather by day. Craft a fire before dark.', VIEW_W / 2, 286);
  ctx.fillText('Eat, drink at the pond, stay warm, snare the paths they walk.', VIEW_W / 2, 312);
  ctx.fillText('Survive 5 nights. Three terrors wait in the dark.', VIEW_W / 2, 338);
  const pulse = 0.6 + Math.sin(time * 3) * 0.4;
  ctx.globalAlpha = pulse;
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('Press any key or click to begin', VIEW_W / 2, 404);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

export function drawWin(ctx, ember) {
  ctx.fillStyle = 'rgba(20,14,4,0.66)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.font = 'bold 54px Georgia, serif';
  ctx.fillStyle = '#ffb347';
  ctx.fillText('THE VALE REMEMBERS YOU', VIEW_W / 2, 232);
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillStyle = '#fff6e0';
  ctx.fillText('Five nights survived. The Hollow King is scattered, and dawn is yours.', VIEW_W / 2, 284);
  ctx.fillText('Ember shards gathered: ' + ember, VIEW_W / 2, 318);
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText('Press Enter to keep surviving the endless nights', VIEW_W / 2, 364);
  ctx.textAlign = 'left';
}

export function drawDeath(ctx, days, ember) {
  ctx.fillStyle = 'rgba(10,4,4,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillStyle = '#c23b3b';
  ctx.fillText('THE VALE CLAIMS YOU', VIEW_W / 2, 240);
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillStyle = '#fff6e0';
  ctx.fillText('You survived ' + days + ' day' + (days === 1 ? '' : 's') + ' and gathered ' + ember + ' ember shards.', VIEW_W / 2, 292);
  ctx.fillText('Press R to try the vale again', VIEW_W / 2, 336);
  ctx.textAlign = 'left';
}
