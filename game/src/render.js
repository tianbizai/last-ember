// Last Ember — canvas rendering. Tiles with procedural decoration, resource nodes, built
// structures, wildlife, the survivor, weather particles, and a day/night light pass with
// warm holes of light around fires and torches. Plus the minimap.
import { ANIMALS, BIOMES, BUILDINGS, ITEMS, NODES, T, VIEW } from './config.js';
import { key } from './world.js';

const TILE = VIEW.tile;

function hash(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.light = document.createElement('canvas');
    this.light.width = VIEW.w; this.light.height = VIEW.h;
    this.time = 0;
  }

  darkness(minute) {
    // A smooth sun curve: 0 at midday, ~0.55 at dawn and dusk, up to 0.8 in the small hours.
    const sun = Math.sin(((minute - 360) / 1440) * Math.PI * 2);
    return Math.min(0.8, Math.max(0, 0.55 - sun * 0.75));
  }

  draw(game) {
    const ctx = this.ctx;
    this.time += 1 / 60;
    const p = game.player;
    const camX = p.x * TILE - VIEW.w / 2;
    const camY = p.y * TILE - VIEW.h / 2;
    const x0 = Math.max(0, Math.floor(camX / TILE) - 1);
    const y0 = Math.max(0, Math.floor(camY / TILE) - 1);
    const x1 = Math.min(71, Math.ceil((camX + VIEW.w) / TILE) + 1);
    const y1 = Math.min(71, Math.ceil((camY + VIEW.h) / TILE) + 1);

    ctx.fillStyle = '#0d0a06';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);

    // ---- tiles
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const t = game.world.tileAt(x, y);
        const b = BIOMES[t];
        const sx = x * TILE - camX; const sy = y * TILE - camY;
        const v = game.world.decor[key(x, y)];
        ctx.fillStyle = (v % 2 === 0) ? b.base : b.alt;
        if ((x + y) % 2 === 0) ctx.fillStyle = b.base;
        ctx.fillRect(sx, sy, TILE + 1, TILE + 1);
        this.tileDecor(ctx, t, x, y, sx, sy, v);
      }
    }

    // ---- structures (under entities)
    for (const s of game.structures) this.drawStructure(ctx, game, s, camX, camY);

    // ---- nodes
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const node = game.world.nodes.get(key(x, y));
        if (node) this.drawNode(ctx, game, node, camX, camY);
      }
    }

    // ---- animals, sorted with the player by y for a hint of depth
    const drawables = [];
    for (const a of game.world.animals) {
      if (a.x * TILE - camX < -60 || a.y * TILE - camY < -60 || a.x * TILE - camX > VIEW.w + 60 || a.y * TILE - camY > VIEW.h + 60) continue;
      drawables.push({ y: a.y, draw: () => this.drawAnimal(ctx, a, camX, camY) });
    }
    drawables.push({ y: p.y, draw: () => this.drawPlayer(ctx, game, camX, camY) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.draw();

    // ---- interaction target ring
    const tgt = game.target();
    if (tgt && !game.over) {
      const tx = (tgt.ref.x + (tgt.kind === 'animal' ? 0 : 0.5)) * TILE - camX;
      const ty = (tgt.ref.y + (tgt.kind === 'animal' ? 0 : 0.5)) * TILE - camY;
      ctx.strokeStyle = '#ffb347';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(tx, ty + 12, 20, 8, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // ---- fishing bobber line
    if (p.fishT > 0) {
      const px = p.x * TILE - camX; const py = p.y * TILE - camY;
      ctx.strokeStyle = '#e8dcbf'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(px + 10, py - 6);
      ctx.quadraticCurveTo(px + 34, py - 26, px + 46, py + 4 + Math.sin(this.time * 6) * 2); ctx.stroke();
      ctx.fillStyle = '#ff6b5e';
      ctx.beginPath(); ctx.arc(px + 46, py + 4 + Math.sin(this.time * 6) * 2, 3.5, 0, Math.PI * 2); ctx.fill();
    }

    // ---- weather particles
    this.drawWeather(ctx, game);

    // ---- night light pass
    const dark = this.darkness(game.minute);
    if (dark > 0.03) this.drawNight(ctx, game, camX, camY, dark);

    // ---- storm flash & vignette
    if (game.weatherId === 'storm' && Math.sin(this.time * 0.7) > 0.995) {
      ctx.fillStyle = 'rgba(255,255,240,0.25)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    }
    const grad = ctx.createRadialGradient(VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.42, VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.78);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.32)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  }

  tileDecor(ctx, t, x, y, sx, sy, v) {
    const h1 = hash(x, y); const h2 = hash(x * 3 + 9, y * 5 + 2);
    ctx.save();
    if (t === T.WATER) {
      ctx.strokeStyle = 'rgba(255,255,255,0.20)';
      ctx.lineWidth = 2;
      const off = Math.sin(this.time * 1.6 + (x + y) * 0.9) * 4;
      ctx.beginPath();
      ctx.moveTo(sx + 8 + off, sy + 14 + v * 3);
      ctx.lineTo(sx + 24 + off, sy + 14 + v * 3);
      ctx.moveTo(sx + 16 - off, sy + 30 - v * 2);
      ctx.lineTo(sx + 32 - off, sy + 30 - v * 2);
      ctx.stroke();
    } else if (t === T.GRASS || t === T.MEADOW || t === T.FOREST || t === T.PINE) {
      ctx.strokeStyle = 'rgba(30,60,20,0.35)';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 3; i += 1) {
        const gx = sx + 8 + h1 * 26 + i * 5; const gy = sy + 34 - (v % 3);
        ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + 2, gy - 7 - h2 * 4); ctx.stroke();
      }
      if (t === T.MEADOW && v % 3 === 0) {
        ctx.font = '13px serif'; ctx.textAlign = 'center';
        ctx.fillText(['🌼', '🌸', '🌻'][v % 3], sx + 12 + h1 * 20, sy + 18 + h2 * 14);
      }
      if (t === T.FOREST && v === 5) { ctx.font = '12px serif'; ctx.textAlign = 'center'; ctx.fillText('🍄', sx + 30, sy + 36); }
    } else if (t === T.CRAG) {
      ctx.fillStyle = 'rgba(60,54,44,0.5)';
      ctx.beginPath();
      ctx.moveTo(sx + 8 + h1 * 8, sy + 34); ctx.lineTo(sx + 18 + h1 * 8, sy + 16 + h2 * 8); ctx.lineTo(sx + 30 + h2 * 6, sy + 34); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.20)';
      ctx.fillRect(sx + 10 + h2 * 20, sy + 10 + h1 * 8, 5, 3);
    } else if (t === T.SNOW) {
      if (v % 3 === 0) { ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.arc(sx + 12 + h1 * 20, sy + 14 + h2 * 16, 3, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = 'rgba(160,190,210,0.35)';
      ctx.fillRect(sx + 4 + h2 * 30, sy + 36, 10, 3);
    } else if (t === T.FEN) {
      ctx.strokeStyle = 'rgba(50,70,30,0.6)'; ctx.lineWidth = 2;
      for (let i = 0; i < 3; i += 1) {
        const gx = sx + 9 + i * 11 + h1 * 5;
        ctx.beginPath(); ctx.moveTo(gx, sy + 40); ctx.quadraticCurveTo(gx + 3, sy + 20, gx + 6, sy + 10 + h2 * 8); ctx.stroke();
      }
      if (v % 4 === 0) { ctx.fillStyle = 'rgba(70,110,140,0.55)'; ctx.beginPath(); ctx.ellipse(sx + 22, sy + 30, 12, 5, 0, 0, Math.PI * 2); ctx.fill(); }
    } else if (t === T.SHORE) {
      ctx.fillStyle = 'rgba(120,100,70,0.5)';
      ctx.beginPath(); ctx.arc(sx + 10 + h1 * 22, sy + 12 + h2 * 20, 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(sx + 26 - h2 * 10, sy + 30 - h1 * 8, 2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  drawNode(ctx, game, node, camX, camY) {
    const def = NODES[node.kind];
    const sx = node.x * TILE - camX + TILE / 2;
    const sy = node.y * TILE - camY + TILE / 2;
    const dead = node.hp <= 0;
    ctx.save();
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.ellipse(sx, sy + 15, 15, 5.5, 0, 0, Math.PI * 2); ctx.fill();
    if (dead) ctx.globalAlpha = 0.35;
    const sway = (node.kind === 'oak' || node.kind === 'pine' || node.kind === 'birch') ? Math.sin(this.time * 1.3 + node.x) * 1.6 : 0;
    ctx.font = `${node.kind === 'oak' || node.kind === 'pine' ? 46 : 36}px serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(def.icon, sx + sway, sy - 4);
    ctx.restore();
    if (!dead && node.hp < node.maxHp) {
      const w = 30;
      ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(sx - w / 2, sy - 30, w, 5);
      ctx.fillStyle = '#ffb347'; ctx.fillRect(sx - w / 2, sy - 30, w * (node.hp / node.maxHp), 5);
    }
    if (dead) {
      ctx.font = '11px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#e8dcbf';
      ctx.fillText('regrowing…', sx, sy + 26);
    }
  }

  drawStructure(ctx, game, s, camX, camY) {
    const def = BUILDINGS.find((b) => b.id === s.kind);
    const sx = s.x * TILE - camX + TILE / 2;
    const sy = s.y * TILE - camY + TILE / 2;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(sx, sy + 15, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.font = '38px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(def.icon, sx, sy - 3);
    if (s.kind === 'campfire') {
      const flicker = Math.sin(this.time * 11 + s.x * 7) * 0.16 + 0.9;
      const g = ctx.createRadialGradient(sx, sy, 2, sx, sy, 34 * flicker);
      g.addColorStop(0, 'rgba(255,170,60,0.5)');
      g.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(sx, sy, 34 * flicker, 0, Math.PI * 2); ctx.fill();
      // rising embers
      ctx.fillStyle = 'rgba(255,190,90,0.9)';
      for (let i = 0; i < 3; i += 1) {
        const ph = (this.time * 0.7 + i * 0.33 + s.x) % 1;
        ctx.fillRect(sx + Math.sin(ph * 9 + i) * 5 - 1, sy - 6 - ph * 26, 2.4, 2.4);
      }
    }
    if (s.kind === 'farm') {
      ctx.font = '15px serif';
      ctx.fillText('🌱', sx - 10, sy + 10); ctx.fillText('🌱', sx + 10, sy + 12);
    }
    ctx.restore();
  }

  drawAnimal(ctx, a, camX, camY) {
    const def = ANIMALS[a.species];
    const sx = a.x * TILE - camX; const sy = a.y * TILE - camY;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.ellipse(sx, sy + 12, 13, 4.6, 0, 0, Math.PI * 2); ctx.fill();
    if (a.hitFlash > 0) { ctx.shadowColor = '#ff5040'; ctx.shadowBlur = 16; }
    const bob = Math.sin(this.time * 7 + a.id * 2.4) * 1.6;
    ctx.font = `${a.species === 'bear' ? 42 : 32}px serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(def.icon, sx, sy - 4 + bob);
    ctx.restore();
    if (a.hp < a.maxHp) {
      const w = 30;
      ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(sx - w / 2, sy - 26, w, 4.6);
      ctx.fillStyle = a.hp / a.maxHp > 0.4 ? '#8fd14f' : '#ff6b5e';
      ctx.fillRect(sx - w / 2, sy - 26, w * (a.hp / a.maxHp), 4.6);
    }
    if (a.state === 'aggro' && (def.temper === 'hunt' || def.temper === 'bold')) {
      ctx.font = 'bold 15px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#ff5040';
      ctx.fillText('!', sx + 14, sy - 22 + Math.sin(this.time * 8) * 2);
    }
  }

  drawPlayer(ctx, game, camX, camY) {
    const p = game.player;
    const sx = p.x * TILE - camX; const sy = p.y * TILE - camY;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(sx, sy + 14, 12, 4.6, 0, 0, Math.PI * 2); ctx.fill();
    if (p.hurtT > 0) { ctx.shadowColor = '#ff3020'; ctx.shadowBlur = 18; }
    // body: coat colour by what is worn
    const coat = p ? game.equip.clothes : [];
    const bodyColor = coat.includes('furCoat') ? '#8a5a33' : coat.includes('grassCloak') ? '#7d9b4a' : '#b3541e';
    ctx.fillStyle = bodyColor;
    ctx.beginPath(); ctx.roundRect(sx - 9, sy - 6, 18, 20, 6); ctx.fill();
    // head
    ctx.fillStyle = '#e8b98a';
    ctx.beginPath(); ctx.arc(sx, sy - 13, 8, 0, Math.PI * 2); ctx.fill();
    // hat
    if (coat.includes('furHat')) {
      ctx.fillStyle = '#6e4525';
      ctx.beginPath(); ctx.arc(sx, sy - 16, 8.4, Math.PI, Math.PI * 2); ctx.fill();
      ctx.fillRect(sx - 9, sy - 17, 18, 3);
    } else {
      ctx.fillStyle = '#5a3a1a';
      ctx.beginPath(); ctx.arc(sx, sy - 15.5, 8, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
    }
    // face direction tick
    ctx.fillStyle = '#2a1c10';
    const fx = p.dir === 'left' ? -3 : p.dir === 'right' ? 3 : 0;
    const fy = p.dir === 'up' ? -2 : 1;
    ctx.beginPath(); ctx.arc(sx + fx - 2.6, sy - 13 + fy, 1.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(sx + fx + 2.6, sy - 13 + fy, 1.3, 0, Math.PI * 2); ctx.fill();
    // held tool / weapon, swung when acting
    const held = game.equip.tool ?? game.equip.weapon;
    if (held) {
      const swingA = p.swing > 0 ? Math.sin((0.28 - p.swing) / 0.28 * Math.PI) * 1.1 : 0;
      ctx.save();
      ctx.translate(sx + 11, sy + 2);
      ctx.rotate(0.5 + swingA + (p.dir === 'left' ? -1.4 : 0));
      ctx.font = '19px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(ITEMS[held].icon, 6, 0);
      ctx.restore();
    }
    if (game.hasItem('torch')) {
      ctx.font = '15px serif'; ctx.textAlign = 'center';
      ctx.fillText('🔥', sx - 12, sy + 4 + Math.sin(this.time * 9) * 1.2);
    }
    ctx.restore();
  }

  drawWeather(ctx, game) {
    const w = game.weatherId;
    ctx.save();
    if (w === 'rain' || w === 'storm') {
      ctx.strokeStyle = w === 'storm' ? 'rgba(170,200,255,0.55)' : 'rgba(170,200,255,0.38)';
      ctx.lineWidth = 1.6;
      const n = w === 'storm' ? 130 : 80;
      for (let i = 0; i < n; i += 1) {
        const rx = ((hash(i, 7) * 1400 + this.time * 620) % 1400) - 60;
        const ry = ((hash(i, 13) * 900 + this.time * 940) % 900) - 60;
        ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 5, ry + 17); ctx.stroke();
      }
    } else if (w === 'snow' || w === 'blizzard') {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      const n = w === 'blizzard' ? 190 : 110;
      for (let i = 0; i < n; i += 1) {
        const rx = ((hash(i, 21) * 1400 + this.time * (40 + hash(i, 3) * 60) + Math.sin(this.time * 2 + i) * 18) % 1400) - 60;
        const ry = ((hash(i, 31) * 900 + this.time * (70 + hash(i, 5) * 90)) % 900) - 60;
        ctx.beginPath(); ctx.arc(rx, ry, 1.4 + hash(i, 9) * 1.8, 0, Math.PI * 2); ctx.fill();
      }
      if (w === 'blizzard') { ctx.fillStyle = 'rgba(240,248,255,0.20)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h); }
    } else if (w === 'fog') {
      ctx.fillStyle = 'rgba(220,225,220,0.16)';
      for (let i = 0; i < 5; i += 1) {
        const fx = ((hash(i, 41) * 1600 + this.time * 14 * (i + 1)) % 1600) - 200;
        ctx.beginPath(); ctx.ellipse(fx, 120 + i * 130, 320, 52, 0, 0, Math.PI * 2); ctx.fill();
      }
    } else if (w === 'heat') {
      ctx.fillStyle = 'rgba(255,160,60,0.06)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    }
    ctx.restore();
  }

  drawNight(ctx, game, camX, camY, dark) {
    const lctx = this.light.getContext('2d');
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.clearRect(0, 0, VIEW.w, VIEW.h);
    lctx.globalCompositeOperation = 'source-over';
    lctx.fillStyle = `rgba(8,10,26,${dark})`;
    lctx.fillRect(0, 0, VIEW.w, VIEW.h);
    lctx.globalCompositeOperation = 'destination-out';
    const hole = (wx, wy, r, strength) => {
      const sx = wx * TILE - camX; const sy = wy * TILE - camY;
      const g = lctx.createRadialGradient(sx, sy, 4, sx, sy, r);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g;
      lctx.beginPath(); lctx.arc(sx, sy, r, 0, Math.PI * 2); lctx.fill();
    };
    hole(game.player.x, game.player.y, game.hasItem('torch') ? 190 : 110, 0.85);
    for (const s of game.structures) {
      if (s.kind === 'campfire') hole(s.x + 0.5, s.y + 0.5, 210 + Math.sin(this.time * 9 + s.x) * 14, 0.95);
      if (s.kind === 'furnace') hole(s.x + 0.5, s.y + 0.5, 90, 0.6);
    }
    ctx.drawImage(this.light, 0, 0);
    // warm tint at the player's firelight
    if (game.hasItem('torch') || game.nearStructure('campfire', 3)) {
      const px = game.player.x * TILE - camX; const py = game.player.y * TILE - camY;
      const g = ctx.createRadialGradient(px, py, 6, px, py, 170);
      g.addColorStop(0, 'rgba(255,160,60,0.10)');
      g.addColorStop(1, 'rgba(255,160,60,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    }
  }
}

const MINIMAP_COLORS = {
  [T.WATER]: '#2e6da8', [T.SHORE]: '#c9b184', [T.GRASS]: '#79a84b', [T.FOREST]: '#5d8a3c',
  [T.PINE]: '#3f6b3a', [T.CRAG]: '#8d8578', [T.SNOW]: '#dfe9ee', [T.FEN]: '#6f7d3a', [T.MEADOW]: '#a8bf57',
};
export function drawMinimap(canvas, game) {
  const ctx = canvas.getContext('2d');
  const s = canvas.width / 72;
  for (let y = 0; y < 72; y += 1) {
    for (let x = 0; x < 72; x += 1) {
      ctx.fillStyle = MINIMAP_COLORS[game.world.tileAt(x, y)];
      ctx.fillRect(x * s, y * s, s + 0.5, s + 0.5);
    }
  }
  ctx.fillStyle = '#ffb347';
  for (const st of game.structures) ctx.fillRect(st.x * s - 1, st.y * s - 1, 3.4, 3.4);
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#ff5040'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(game.player.x * s, game.player.y * s, 3.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
}
