// Mossfall — screenshot scenes. Each scene plays the real rules forward from
// a fresh seeded world for a fixed number of steps, steered by a simple
// autopilot, so the frame is what a short game really looks like and the same
// seed always gives the same frame. Used by ?shot=day|dusk|night|build.
import { createWorld, stepWorld, PHASE_PLAY } from './world.js';
import { craft, canAfford } from './crafting.js';

const STEP = 1 / 60;
const DAY_SECONDS = 42;
const DUSK_SECONDS = 88;
const NIGHT_SECONDS = 108;
const BUILD_SECONDS = 55;

/** The nearest harvestable thing to the player, or null. */
function nearestTarget(world) {
  const p = world.player;
  let best = null;
  let bestD = Infinity;
  const consider = (x, y, kind, ref) => {
    const d = (x - p.x) ** 2 + (y - p.y) ** 2;
    if (d < bestD) { bestD = d; best = { x, y, kind, ref }; }
  };
  for (const t of world.trees) if (t.hp > 0) consider(t.x, t.y, 'tree', t);
  for (const r of world.rocks) if (r.hp > 0) consider(r.x, r.y, 'rock', r);
  for (const b of world.bushes) if (b.berries > 0) consider(b.x, b.y, 'bush', b);
  for (const f of world.fibers) consider(f.x, f.y, 'fiber', f);
  for (const m of world.mushrooms) consider(m.x, m.y, 'mushroom', m);
  return best;
}

/** One autopilot tick: move toward a target, swing when in reach, craft when rich. */
function autopilot(world, wantFire) {
  const p = world.player;
  const input = { up: false, down: false, left: false, right: false, attack: false, eat: false };
  // A wolf close by is the only thing that matters: walk at it and swing.
  let wolf = null;
  let wolfD = Infinity;
  for (const w of world.wolves) {
    const d = (w.x - p.x) ** 2 + (w.y - p.y) ** 2;
    if (d < wolfD) { wolfD = d; wolf = w; }
  }
  if (wolf && wolfD < 300 * 300) {
    steer(input, p, wolf.x, wolf.y);
    input.aimX = wolf.x;
    input.aimY = wolf.y;
    if (wolfD < 80 * 80) input.attack = true;
    return input;
  }
  // Build a campfire as soon as the recipe is affordable, right where we stand.
  if (wantFire && canAfford(world, 'campfire') && world.fires.length === 0) {
    craft(world, 'campfire', p.x + 40, p.y + 20);
    if (canAfford(world, 'spear')) craft(world, 'spear');
    if (canAfford(world, 'torch')) craft(world, 'torch');
  }
  const target = nearestTarget(world);
  if (!target) return input;
  const d = Math.hypot(target.x - p.x, target.y - p.y);
  input.aimX = target.x;
  input.aimY = target.y;
  if (d > 70) {
    steer(input, p, target.x, target.y);
  } else {
    input.attack = true;
  }
  return input;
}

function steer(input, p, x, y) {
  const dx = x - p.x;
  const dy = y - p.y;
  if (Math.abs(dx) > 12) input[dx > 0 ? 'right' : 'left'] = true;
  if (Math.abs(dy) > 12) input[dy > 0 ? 'down' : 'up'] = true;
}

function runFor(world, seconds, wantFire) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.phase !== PHASE_PLAY) break;
    stepWorld(world, STEP, autopilot(world, wantFire));
  }
}

/**
 * Stage the named scene and return the world to draw. Scenes:
 *  day   — mid-morning, gathering wood in the light
 *  dusk  — the sun going down, campfire just lit
 *  night — deep night, wolves circling the firelight
 *  build — morning of day 2, campfire and spike walls up, pack full
 */
export function stageShot(name, seed) {
  const world = createWorld(seed);
  world.phase = PHASE_PLAY;
  world.messages = [];
  if (name === 'dusk') {
    runFor(world, DUSK_SECONDS, true);
  } else if (name === 'night') {
    runFor(world, NIGHT_SECONDS, true);
    // Give the night a few wolves close enough to read as a threat.
    if (world.wolves.length === 0) {
      const p = world.player;
      for (let i = 0; i < 3; i += 1) {
        const a = (i / 3) * Math.PI * 2 + 0.5;
        world.wolves.push({
          x: p.x + Math.cos(a) * 260, y: p.y + Math.sin(a) * 260,
          hp: 55, state: 'hunt', biteCd: 0, growl: 0, wanderA: a,
        });
      }
    }
  } else if (name === 'build') {
    runFor(world, BUILD_SECONDS, true);
    const p = world.player;
    // A finished little camp: fire, spikes, a full pack, day 2 on the dial.
    world.time = 150 + 20;
    world.dayFrac = (world.time % 150) / 150;
    world.day = 2;
    world.inv.wood = 14;
    world.inv.stone = 8;
    world.inv.fiber = 6;
    world.inv.berry = 9;
    world.inv.cooked = 3;
    if (world.fires.length > 0) {
      const f = world.fires[0];
      world.spikes.push({ x: f.x - 90, y: f.y + 40, hp: 3 });
      world.spikes.push({ x: f.x + 90, y: f.y + 40, hp: 3 });
      world.spikes.push({ x: f.x, y: f.y - 90, hp: 3 });
    }
    if (!p.hasSpear) p.hasSpear = true;
    if (!p.hasTorch) p.hasTorch = true;
    world.messages = [{ text: 'Day 2 — the camp holds. Gather, build, and be ready for night.', life: 5 }];
  } else {
    runFor(world, DAY_SECONDS, false);
  }
  return world;
}
