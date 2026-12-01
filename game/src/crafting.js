// Mossfall — crafting and building: what each recipe costs, and where its
// result goes. Campfires and spike walls are placed at the mouse; the spear
// and torch are carried.
import { RECIPES, FIRE, clamp, dist2 } from './config.js';
import { addFloater, addMessage, burst } from './world.js';

export const CRAFT_KEYS = [
  { key: '1', id: 'campfire', name: 'Campfire', place: true },
  { key: '2', id: 'spikes', name: 'Spike wall', place: true },
  { key: '3', id: 'spear', name: 'Spear', place: false },
  { key: '4', id: 'torch', name: 'Torch', place: false },
];

export function canAfford(world, id) {
  const cost = RECIPES[id];
  return Object.entries(cost).every(([item, n]) => (world.inv[item] || 0) >= n);
}

function pay(world, id) {
  for (const [item, n] of Object.entries(RECIPES[id])) world.inv[item] -= n;
}

/** A build spot is usable when it is near the player and clear of trees, rocks and fires. */
export function buildSpotOk(world, x, y) {
  const p = world.player;
  if (Math.hypot(x - p.x, y - p.y) > 150) return 'too far — build closer to yourself';
  for (const t of world.trees) {
    if (t.hp > 0 && dist2(t.x, t.y, x, y) < 34 * 34) return 'blocked by a tree';
  }
  for (const r of world.rocks) {
    if (r.hp > 0 && dist2(r.x, r.y, x, y) < 32 * 32) return 'blocked by a rock';
  }
  for (const f of world.fires) {
    if (dist2(f.x, f.y, x, y) < 70 * 70) return 'too close to another fire';
  }
  return null;
}

/** Craft `id` at world position (x, y) for placed items. Returns a message. */
export function craft(world, id, x, y) {
  const p = world.player;
  if (!canAfford(world, id)) {
    const cost = RECIPES[id];
    const missing = Object.entries(cost)
      .filter(([item, n]) => (world.inv[item] || 0) < n)
      .map(([item, n]) => `${n - (world.inv[item] || 0)} more ${item}`)
      .join(', ');
    addFloater(world, p.x, p.y - 26, `need ${missing}`, '#ff9a5a');
    return false;
  }
  if (id === 'campfire' || id === 'spikes') {
    const why = buildSpotOk(world, x, y);
    if (why) {
      addFloater(world, p.x, p.y - 26, why, '#ff9a5a');
      return false;
    }
  }
  if (id === 'spear' && p.hasSpear) {
    addFloater(world, p.x, p.y - 26, 'already carrying a spear', '#cccccc');
    return false;
  }
  if (id === 'torch' && p.hasTorch) {
    addFloater(world, p.x, p.y - 26, 'already carrying a torch', '#cccccc');
    return false;
  }
  pay(world, id);
  world.crafted += 1;
  if (id === 'campfire') {
    world.fires.push({ x: clamp(x, 40, 2560), y: clamp(y, 40, 1860), fuel: FIRE.fuelSeconds });
    addMessage(world, 'Campfire lit — its light holds the wolves back. Feed it wood to keep it burning.');
    burst(world, x, y, '#ffb347', 18, 130);
  } else if (id === 'spikes') {
    world.spikes.push({ x, y, hp: 3 });
    addMessage(world, 'Spike wall raised — wolves will not cross it.');
    burst(world, x, y, '#c9a86a', 12, 110);
  } else if (id === 'spear') {
    p.hasSpear = true;
    addMessage(world, 'Spear crafted — your swings hit much harder now.');
  } else if (id === 'torch') {
    p.hasTorch = true;
    addMessage(world, 'Torch lit — you carry your own light into the dark.');
  }
  return true;
}

/** Stand near a lit campfire with raw food and it cooks, one piece at a time. */
export function cookNearFire(world, dt) {
  const p = world.player;
  for (const f of world.fires) {
    if (f.fuel <= 0) continue;
    if (dist2(f.x, f.y, p.x, p.y) < 110 * 110) {
      const inv = world.inv;
      let raw = null;
      if (inv.meat > 0) raw = 'meat';
      else if (inv.mushroom > 0) raw = 'mushroom';
      else if (inv.berry > 0) raw = 'berry';
      if (raw) {
        world._cookT = (world._cookT || 0) + dt;
        if (world._cookT >= 2.5) {
          world._cookT = 0;
          inv[raw] -= 1;
          inv.cooked += 1;
          world.cookedCount += 1;
          addFloater(world, f.x, f.y - 30, '+1 cooked meal', '#ffb347');
          burst(world, f.x, f.y - 10, '#ffb347', 8, 80);
        }
        return true;
      }
    }
  }
  world._cookT = 0;
  return false;
}
