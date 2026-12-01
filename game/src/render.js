// Mossfall — rendering: the world, its creatures and its HUD, drawn on one
// canvas. The palette is one coherent dusk-forest look: moss greens, warm
// firelight, deep blue nights.
import { WORLD, VIEW, DAY_LENGTH, DAYS_TO_WIN, PLAYER, RECIPES, clamp, lerp } from './config.js';
import { CRAFT_KEYS } from './crafting.js';
import { lightLevel, isNight, PHASE_PLAY } from './world.js';

const SKY_DAY = ['#7fb069', '#a7c957'];
const INV_LABELS = [
  ['wood', 'Wood', '#c9a86a'],
  ['stone', 'Stone', '#bdbdbd'],
  ['fiber', 'Fiber', '#d8e6a0'],
  ['berry', 'Berries', '#e86a8a'],
  ['mushroom', 'Mushroom', '#e8c9a0'],
  ['meat', 'Raw meat', '#d98a7a'],
  ['cooked', 'Cooked', '#ffb347'],
];

let nightCanvas = null;
let nightCtx = null;

function groundColor(dayFrac) {
  const light = lightLevel(dayFrac);
  const g = Math.round(lerp(52, 96, light));
  const r = Math.round(lerp(34, 74, light));
  const b = Math.round(lerp(44, 66, light));
  return `rgb(${r},${g},${b})`;
}

function drawTree(ctx, t, time) {
  const sway = Math.sin(time * 0.8 + t.sway) * 2 * (t.shake > 0 ? 2 : 1);
  const shx = t.shake > 0 ? (Math.random() - 0.5) * 5 * t.shake : 0;
  const x = t.x + shx;
  const y = t.y;
  const s = t.size;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(x + 6 * s, y + 8 * s, 26 * s, 10 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  // Trunk.
  ctx.fillStyle = '#6b4a2b';
  ctx.fillRect(x - 4 * s, y - 6 * s, 8 * s, 22 * s);
  // Canopy: three stacked blobs, darker underneath.
  ctx.fillStyle = t.color;
  ctx.beginPath();
  ctx.arc(x + sway, y - 26 * s, 24 * s, 0, Math.PI * 2);
  ctx.arc(x - 14 * s + sway, y - 12 * s, 17 * s, 0, Math.PI * 2);
  ctx.arc(x + 14 * s + sway, y - 12 * s, 17 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.beginPath();
  ctx.arc(x - 6 * s + sway, y - 32 * s, 12 * s, 0, Math.PI * 2);
  ctx.fill();
  if (t.hp < t.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(x - 14, y - 52 * s, 28, 5);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(x - 14, y - 52 * s, 28 * (t.hp / t.maxHp), 5);
  }
}

function drawRock(ctx, r) {
  const shx = r.shake > 0 ? (Math.random() - 0.5) * 4 * r.shake : 0;
  const x = r.x + shx;
  const y = r.y;
  const s = r.size;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(x + 4 * s, y + 8 * s, 20 * s, 8 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8d8d94';
  ctx.beginPath();
  ctx.moveTo(x - 18 * s, y + 8 * s);
  ctx.lineTo(x - 12 * s, y - 14 * s);
  ctx.lineTo(x + 6 * s, y - 18 * s);
  ctx.lineTo(x + 18 * s, y + 6 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a9a9b0';
  ctx.beginPath();
  ctx.moveTo(x - 12 * s, y - 14 * s);
  ctx.lineTo(x + 6 * s, y - 18 * s);
  ctx.lineTo(x + 10 * s, y - 4 * s);
  ctx.lineTo(x - 4 * s, y - 2 * s);
  ctx.closePath();
  ctx.fill();
  if (r.hp < r.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(x - 13, y - 28 * s, 26, 5);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(x - 13, y - 28 * s, 26 * (r.hp / r.maxHp), 5);
  }
}

function drawBush(ctx, b, time) {
  const s = b.size;
  const bob = Math.sin(time * 1.4 + b.x) * 1.5;
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(b.x + 4, b.y + 6, 20 * s, 8 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = b.color;
  ctx.beginPath();
  ctx.arc(b.x - 10 * s, b.y + bob, 11 * s, 0, Math.PI * 2);
  ctx.arc(b.x + 10 * s, b.y + bob, 11 * s, 0, Math.PI * 2);
  ctx.arc(b.x, b.y - 6 * s + bob, 13 * s, 0, Math.PI * 2);
  ctx.fill();
  if (b.berries > 0) {
    ctx.fillStyle = '#e86a8a';
    for (let i = 0; i < b.berries; i += 1) {
      const a = (i / 3) * Math.PI * 2 + 0.6;
      ctx.beginPath();
      ctx.arc(b.x + Math.cos(a) * 10 * s, b.y - 4 * s + Math.sin(a) * 7 * s + bob, 3.2 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawFiber(ctx, f, time) {
  const sway = Math.sin(time * 1.8 + f.x * 0.1) * 3;
  ctx.strokeStyle = '#cddda0';
  ctx.lineWidth = 2;
  for (let i = -1; i <= 1; i += 1) {
    ctx.beginPath();
    ctx.moveTo(f.x + i * 5, f.y + 6);
    ctx.quadraticCurveTo(f.x + i * 5 + sway, f.y - 8, f.x + i * 7 + sway * 1.4, f.y - 16);
    ctx.stroke();
  }
}

function drawMushroom(ctx, m) {
  const s = m.size;
  ctx.fillStyle = '#f3e6c8';
  ctx.fillRect(m.x - 2 * s, m.y - 4 * s, 4 * s, 10 * s);
  ctx.fillStyle = '#d95f4b';
  ctx.beginPath();
  ctx.arc(m.x, m.y - 4 * s, 9 * s, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(m.x - 3 * s, m.y - 8 * s, 1.8 * s, 0, Math.PI * 2);
  ctx.arc(m.x + 3.5 * s, m.y - 6 * s, 1.5 * s, 0, Math.PI * 2);
  ctx.fill();
}

function drawFire(ctx, f, time) {
  const flick = Math.sin(time * 11 + f.x) * 0.5 + Math.sin(time * 23 + f.y) * 0.3;
  const lit = f.fuel > 0;
  // Stone ring.
  ctx.fillStyle = '#7a7a80';
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(f.x + Math.cos(a) * 20, f.y + Math.sin(a) * 14, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Logs.
  ctx.strokeStyle = '#5a3d22';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(f.x - 12, f.y + 6);
  ctx.lineTo(f.x + 12, f.y - 2);
  ctx.moveTo(f.x + 12, f.y + 6);
  ctx.lineTo(f.x - 12, f.y - 2);
  ctx.stroke();
  if (!lit) {
    ctx.fillStyle = 'rgba(60,60,60,0.8)';
    ctx.beginPath();
    ctx.arc(f.x, f.y - 2, 6, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  // Flame: three licks, warm colours, always moving.
  const flames = [
    ['#ff9d00', 13 + flick * 2, -8],
    ['#ff6a00', 9 + flick * 1.5, -12],
    ['#ffe66d', 5 + flick, -14],
  ];
  for (const [color, r, dy] of flames) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(f.x - r * 0.7, f.y);
    ctx.quadraticCurveTo(f.x - r, f.y + dy * 1.4, f.x + flick, f.y + dy * 2.1);
    ctx.quadraticCurveTo(f.x + r, f.y + dy * 1.4, f.x + r * 0.7, f.y);
    ctx.closePath();
    ctx.fill();
  }
  // Glow.
  const g = ctx.createRadialGradient(f.x, f.y - 8, 8, f.x, f.y - 8, 90);
  g.addColorStop(0, 'rgba(255,170,60,0.35)');
  g.addColorStop(1, 'rgba(255,170,60,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(f.x, f.y - 8, 90, 0, Math.PI * 2);
  ctx.fill();
}

function drawSpikes(ctx, s) {
  ctx.fillStyle = '#8a6b3d';
  for (let i = -1; i <= 1; i += 1) {
    ctx.beginPath();
    ctx.moveTo(s.x + i * 14 - 7, s.y + 12);
    ctx.lineTo(s.x + i * 14, s.y - 14);
    ctx.lineTo(s.x + i * 14 + 7, s.y + 12);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#6b4a2b';
  ctx.fillRect(s.x - 22, s.y + 8, 44, 6);
}

function drawWolf(ctx, w, time) {
  const bob = Math.sin(time * 10 + w.x * 0.05) * 2;
  const dir = w._dx >= 0 ? 1 : -1;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(w.x, w.y + 10, 18, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body, head, ears, tail — a dark hollow wolf.
  ctx.fillStyle = '#3a3340';
  ctx.beginPath();
  ctx.ellipse(w.x, w.y + bob * 0.4, 20, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w.x - dir * 18, w.y - 2 + bob * 0.4);
  ctx.quadraticCurveTo(w.x - dir * 34, w.y - 8 + bob, w.x - dir * 30, w.y + 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#453e4d';
  ctx.beginPath();
  ctx.arc(w.x + dir * 18, w.y - 4 + bob * 0.4, 10, 0, Math.PI * 2);
  ctx.fill();
  // Snout.
  ctx.fillStyle = '#2c2733';
  ctx.beginPath();
  ctx.moveTo(w.x + dir * 24, w.y - 6 + bob * 0.4);
  ctx.lineTo(w.x + dir * 34, w.y - 2 + bob * 0.4);
  ctx.lineTo(w.x + dir * 24, w.y + 2 + bob * 0.4);
  ctx.closePath();
  ctx.fill();
  // Ears.
  ctx.fillStyle = '#3a3340';
  ctx.beginPath();
  ctx.moveTo(w.x + dir * 12, w.y - 12 + bob * 0.4);
  ctx.lineTo(w.x + dir * 16, w.y - 22 + bob * 0.4);
  ctx.lineTo(w.x + dir * 20, w.y - 11 + bob * 0.4);
  ctx.closePath();
  ctx.fill();
  // Eyes: the only bright part — they glow in the dark.
  ctx.fillStyle = '#ff4d3d';
  ctx.beginPath();
  ctx.arc(w.x + dir * 20, w.y - 6 + bob * 0.4, 2.2, 0, Math.PI * 2);
  ctx.fill();
  // Legs, mid-stride.
  ctx.strokeStyle = '#3a3340';
  ctx.lineWidth = 3.5;
  const stride = Math.sin(time * 12 + w.x * 0.1) * 5;
  ctx.beginPath();
  ctx.moveTo(w.x - 10, w.y + 6);
  ctx.lineTo(w.x - 10 + stride, w.y + 13);
  ctx.moveTo(w.x + 10, w.y + 6);
  ctx.lineTo(w.x + 10 - stride, w.y + 13);
  ctx.stroke();
  if (w.hp < 55) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(w.x - 14, w.y - 30, 28, 4);
    ctx.fillStyle = '#ff6b5e';
    ctx.fillRect(w.x - 14, w.y - 30, 28 * (w.hp / 55), 4);
  }
}

function drawPlayer(ctx, p, time) {
  const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * 3 : Math.sin(time * 2) * 1.2;
  const hurt = p.hurtT > 0 && Math.floor(time * 14) % 2 === 0;
  const x = p.x;
  const y = p.y - bob;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 12, 15, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak: a moss-green hooded figure.
  ctx.fillStyle = hurt ? '#c0392b' : '#4a7c3a';
  ctx.beginPath();
  ctx.moveTo(x, y - 22);
  ctx.quadraticCurveTo(x + 15, y - 10, x + 13, y + 10);
  ctx.lineTo(x - 13, y + 10);
  ctx.quadraticCurveTo(x - 15, y - 10, x, y - 22);
  ctx.fill();
  // Hood and face.
  ctx.fillStyle = hurt ? '#a93226' : '#3d6b32';
  ctx.beginPath();
  ctx.arc(x, y - 14, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2d5a0';
  ctx.beginPath();
  ctx.arc(x + p.face * 2, y - 13, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(x + p.face * 4 - 2, y - 14, 1.4, 0, Math.PI * 2);
  ctx.arc(x + p.face * 4 + 3, y - 14, 1.4, 0, Math.PI * 2);
  ctx.fill();
  // Tool in hand: axe, or spear when crafted.
  const hx = x + Math.cos(p.aim) * 14;
  const hy = y - 2 + Math.sin(p.aim) * 14;
  const swingA = p.swing > 0 ? (1 - p.swing) * 1.6 : 0;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(p.aim + swingA);
  ctx.strokeStyle = '#6b4a2b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(16, 0);
  ctx.stroke();
  if (p.hasSpear) {
    ctx.strokeStyle = '#cfd6dd';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(28, 0);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#9aa5ad';
    ctx.beginPath();
    ctx.moveTo(16, -6);
    ctx.lineTo(24, 0);
    ctx.lineTo(16, 6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // Torch glow in hand.
  if (p.hasTorch) {
    const g = ctx.createRadialGradient(x, y - 8, 4, x, y - 8, 60);
    g.addColorStop(0, 'rgba(255,190,90,0.4)');
    g.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y - 8, 60, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The night overlay: darkness with holes of light around the player and fires. */
function drawNight(ctx, world, camX, camY) {
  if (!nightCanvas) {
    nightCanvas = document.createElement('canvas');
    nightCanvas.width = VIEW.width;
    nightCanvas.height = VIEW.height;
    nightCtx = nightCanvas.getContext('2d');
  }
  const nctx = nightCtx;
  nctx.clearRect(0, 0, VIEW.width, VIEW.height);
  nctx.globalCompositeOperation = 'source-over';
  nctx.fillStyle = `rgba(6,10,34,${0.88 * world.darkness})`;
  nctx.fillRect(0, 0, VIEW.width, VIEW.height);
  nctx.globalCompositeOperation = 'destination-out';
  const holes = [];
  const p = world.player;
  holes.push({ x: p.x - camX, y: p.y - camY, r: p.hasTorch ? 190 : 130 });
  for (const f of world.fires) {
    if (f.fuel > 0) holes.push({ x: f.x - camX, y: f.y - camY, r: 230 });
  }
  for (const h of holes) {
    const g = nctx.createRadialGradient(h.x, h.y, 10, h.x, h.y, h.r);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.7, 'rgba(0,0,0,0.85)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    nctx.fillStyle = g;
    nctx.beginPath();
    nctx.arc(h.x, h.y, h.r, 0, Math.PI * 2);
    nctx.fill();
  }
  ctx.drawImage(nightCanvas, 0, 0);
}

function bar(ctx, x, y, w, h, frac, fill, label, text) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.roundRect(x - 2, y - 2, w + 4, h + 4, 5);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(0, w * clamp(frac, 0, 1)), h, 4);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
  if (text) {
    ctx.textAlign = 'right';
    ctx.fillText(text, x + w - 6, y + h / 2 + 0.5);
  }
}

function drawHud(ctx, world) {
  const p = world.player;
  ctx.textBaseline = 'alphabetic';
  // Top-left: health and hunger.
  bar(ctx, 16, 14, 220, 20, p.hp / PLAYER.maxHp, '#e0524d', '♥ HP', `${Math.ceil(p.hp)}`);
  bar(ctx, 16, 40, 220, 20, p.hunger / PLAYER.maxHunger, '#f39c3d', '🍖 Hunger', `${Math.ceil(p.hunger)}`);
  // Top-center: day and the sun/moon dial.
  const frac = world.dayFrac;
  const cx = VIEW.width / 2;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.roundRect(cx - 150, 12, 300, 56, 8);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Day ${world.day} of ${DAYS_TO_WIN}`, cx, 31);
  // Dial: an arc the sun travels across by day, the moon by night.
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, 48, 10, Math.PI, 0);
  ctx.stroke();
  const a = Math.PI * (1 - frac);
  const ox = cx + Math.cos(a) * 10;
  const oy = 48 - Math.sin(a) * 10;
  ctx.fillStyle = isNight(world) ? '#e8ecff' : '#ffd94d';
  ctx.beginPath();
  ctx.arc(ox, oy, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText(isNight(world) ? 'Night — wolves hunt' : frac < 0.45 ? 'Daylight — gather' : 'Dusk — get to firelight', cx, 64);
  // Top-right: wolves and score.
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.roundRect(VIEW.width - 196, 12, 180, 46, 8);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText(`🐺 Wolves: ${world.wolves.length}`, VIEW.width - 28, 31);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillText(`Kills ${world.kills}   •   Gathered ${world.gathered}`, VIEW.width - 28, 49);

  // Bottom-center: inventory slots.
  const slotW = 74;
  const totalW = INV_LABELS.length * slotW + 10;
  const x0 = (VIEW.width - totalW) / 2;
  const y0 = VIEW.height - 58;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.roundRect(x0 - 6, y0 - 6, totalW + 12, 52, 8);
  ctx.fill();
  INV_LABELS.forEach(([id, label, color], i) => {
    const x = x0 + i * slotW + 5;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x + 12, y0 + 13, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(String(world.inv[id] || 0), x + 24, y0 + 18);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillText(label, x + 2, y0 + 36);
  });

  // Bottom-right: crafting cheatsheet (costs, affordable ones lit).
  const bx = VIEW.width - 218;
  const by = VIEW.height - 148;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.roundRect(bx, by, 202, 84, 8);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Craft  (click spot to place)', bx + 10, by + 16);
  ctx.font = '11px system-ui, sans-serif';
  CRAFT_KEYS.forEach((c, i) => {
    const cost = RECIPES[c.id];
    const costText = Object.entries(cost).map(([k, v]) => `${v} ${k}`).join(' + ');
    const ok = Object.entries(cost).every(([k, v]) => (world.inv[k] || 0) >= v);
    const owned = (c.id === 'spear' && p.hasSpear) || (c.id === 'torch' && p.hasTorch);
    ctx.fillStyle = owned ? '#8ecae6' : ok ? '#9be15d' : 'rgba(255,255,255,0.55)';
    ctx.fillText(`[${c.key}] ${c.name} — ${owned ? 'owned' : costText}`, bx + 10, by + 34 + i * 15);
  });

  // Bottom-left: controls.
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.roundRect(16, VIEW.height - 84, 250, 68, 8);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('WASD move  •  Mouse aim  •  Click gather / fight', 26, VIEW.height - 64);
  ctx.fillText('Q eat  •  Near fire: food cooks itself', 26, VIEW.height - 46);
  ctx.fillText('P pause  •  M mute  •  Survive 5 nights', 26, VIEW.height - 28);

  // Event feed, above the inventory.
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  world.messages.forEach((m, i) => {
    ctx.globalAlpha = clamp(m.life, 0, 1);
    ctx.fillStyle = '#fff';
    ctx.fillText(m.text, VIEW.width / 2, VIEW.height - 74 - i * 17);
  });
  ctx.globalAlpha = 1;
}

function drawCenteredPanel(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(4,8,20,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 620;
  const h = 120 + lines.length * 30;
  const x = (VIEW.width - w) / 2;
  const y = (VIEW.height - h) / 2;
  ctx.fillStyle = '#12261a';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, VIEW.width / 2, y + 58);
  ctx.fillStyle = '#e8f0e0';
  ctx.font = '16px system-ui, sans-serif';
  lines.forEach((line, i) => {
    ctx.fillText(line, VIEW.width / 2, y + 96 + i * 30);
  });
}

/** Draw one frame. `cam` is the camera's top-left world position. */
export function render(ctx, world, cam, time, paused) {
  const { width, height } = VIEW;
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = groundColor(world.dayFrac);
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.translate(-cam.x, -cam.y);

  // Ground texture: soft patches so the forest floor is not flat.
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let i = 0; i < 60; i += 1) {
    const gx = ((i * 397) % WORLD.width) + 40;
    const gy = ((i * 613) % WORLD.height) + 40;
    ctx.beginPath();
    ctx.ellipse(gx, gy, 60 + (i % 5) * 18, 34 + (i % 3) * 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Pond.
  const pond = world.pond;
  ctx.fillStyle = '#3d7ea6';
  ctx.beginPath();
  ctx.ellipse(pond.x, pond.y, pond.rx, pond.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.ellipse(pond.x - 40, pond.y - 30, pond.rx * 0.55, pond.ry * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Decoration tufts, then everything that stands on the ground, y-sorted.
  for (const t of world.tufts) {
    if (t.kind === 'flower') {
      ctx.fillStyle = t.hue;
      ctx.beginPath();
      ctx.arc(t.x, t.y, 3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(220,240,180,0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(t.x - 3, t.y + 4);
      ctx.lineTo(t.x - 4, t.y - 4);
      ctx.moveTo(t.x + 3, t.y + 4);
      ctx.lineTo(t.x + 4, t.y - 5);
      ctx.stroke();
    }
  }

  const drawables = [];
  for (const t of world.trees) if (t.hp > 0) drawables.push({ y: t.y, f: () => drawTree(ctx, t, time) });
  for (const r of world.rocks) if (r.hp > 0) drawables.push({ y: r.y, f: () => drawRock(ctx, r) });
  for (const b of world.bushes) drawables.push({ y: b.y, f: () => drawBush(ctx, b, time) });
  for (const f of world.fibers) drawables.push({ y: f.y, f: () => drawFiber(ctx, f, time) });
  for (const m of world.mushrooms) drawables.push({ y: m.y, f: () => drawMushroom(ctx, m) });
  for (const s of world.spikes) drawables.push({ y: s.y, f: () => drawSpikes(ctx, s) });
  for (const f of world.fires) drawables.push({ y: f.y, f: () => drawFire(ctx, f, time) });
  for (const w of world.wolves) drawables.push({ y: w.y, f: () => drawWolf(ctx, w, time) });
  drawables.push({ y: world.player.y, f: () => drawPlayer(ctx, world.player, time) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.f();

  // Particles and floating numbers.
  for (const pt of world.particles) {
    ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const fl of world.floaters) {
    ctx.globalAlpha = clamp(fl.life, 0, 1);
    ctx.fillStyle = fl.color;
    ctx.fillText(fl.text, fl.x, fl.y);
  }
  ctx.globalAlpha = 1;

  // Cooking progress ring over a fire when food is cooking.
  if (world._cookT > 0) {
    for (const f of world.fires) {
      if (f.fuel > 0 && Math.hypot(f.x - world.player.x, f.y - world.player.y) < 110) {
        ctx.strokeStyle = '#ffb347';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(f.x, f.y - 34, 10, -Math.PI / 2, -Math.PI / 2 + (world._cookT / 2.5) * Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  ctx.restore();

  // Night falls over everything, with holes of light.
  if (world.darkness > 0.03) drawNight(ctx, world, cam.x, cam.y);

  // Vignette, so the frame reads as one picture.
  const vg = ctx.createRadialGradient(width / 2, height / 2, height * 0.45, width / 2, height / 2, height * 0.85);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, width, height);

  if (world.phase === PHASE_PLAY) drawHud(ctx, world);

  if (world.phase === 'title') {
    drawCenteredPanel(ctx, 'MOSSFALL', [
      'A survival game in a hollow that forgets the sun.',
      'Gather wood, stone and berries by day. Build a campfire before dark.',
      'Wolves hunt at night — firelight holds them back. Survive 5 nights.',
      '',
      'WASD move  •  Mouse aim  •  Click gather / fight  •  Q eat  •  1–4 craft',
      'Click to begin',
    ], '#9be15d');
  }
  if (paused && world.phase === 'play') {
    drawCenteredPanel(ctx, 'PAUSED', ['Press P to keep surviving.'], '#e8d44d');
  }
  if (world.phase === 'over') {
    drawCenteredPanel(ctx, 'THE HOLLOW KEEPS YOU', [
      world.causeOfDeath,
      `You survived ${world.day - 1} night${world.day - 1 === 1 ? '' : 's'} • ${world.kills} wolves slain • ${world.gathered} things gathered`,
      `Score ${world.score}`,
      '',
      'Press R to try again',
    ], '#ff6b5e');
  }
  if (world.phase === 'win') {
    drawCenteredPanel(ctx, 'YOU OUTLASTED THE HOLLOW', [
      `Five nights survived — dawn breaks for good on Mossfall.`,
      `${world.kills} wolves slain • ${world.gathered} things gathered • ${world.cookedCount} meals cooked`,
      `Score ${world.score}`,
      '',
      'Press R to play again',
    ], '#ffd94d');
  }
}
