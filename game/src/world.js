// Mossfall — the world: its generation, its clock, and one fixed step of its
// rules. Everything the game simulates lives in `createWorld(seed)`; render.js
// only draws it, input.js only feeds it.
import {
  WORLD,
  DAY_LENGTH,
  DAYS_TO_WIN,
  NIGHT_START,
  NIGHT_END,
  PLAYER,
  GATHER,
  FOOD,
  FIRE,
  WOLF,
  WIN_SCORE,
  clamp,
  dist2,
  lerp,
} from './config.js';
import { mulberry32, range, pick } from './random.js';

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_OVER = 'over';
export const PHASE_WIN = 'win';

const TREE_COLORS = ['#2e6b34', '#35793a', '#2a5f31', '#3d8542'];
const BUSH_COLORS = ['#3f7d3a', '#4a8a41'];

function scatter(rng, count, margin) {
  const pts = [];
  for (let i = 0; i < count; i += 1) {
    pts.push({
      x: range(rng, margin, WORLD.width - margin),
      y: range(rng, margin, WORLD.height - margin),
    });
  }
  return pts;
}

function farFrom(pts, x, y, minDist) {
  return pts.every((p) => dist2(p.x, p.y, x, y) > minDist * minDist);
}

/** A fresh world from a seed. Deterministic: same seed, same forest. */
export function createWorld(seed) {
  const rng = mulberry32(seed);
  const cx = WORLD.width / 2;
  const cy = WORLD.height / 2;

  const trees = scatter(rng, 110, 60).map((p) => ({
    ...p,
    kind: 'tree',
    hp: GATHER.treeHits,
    maxHp: GATHER.treeHits,
    color: pick(rng, TREE_COLORS),
    size: range(rng, 0.85, 1.3),
    shake: 0,
    sway: rng() * Math.PI * 2,
  }));
  const rocks = scatter(rng, 42, 60).map((p) => ({
    ...p,
    kind: 'rock',
    hp: GATHER.rockHits,
    maxHp: GATHER.rockHits,
    size: range(rng, 0.8, 1.35),
    shake: 0,
  }));
  const bushes = scatter(rng, 34, 60).map((p) => ({
    ...p,
    kind: 'bush',
    berries: GATHER.bushBerries,
    regrow: 0,
    color: pick(rng, BUSH_COLORS),
    size: range(rng, 0.9, 1.25),
  }));
  const fibers = scatter(rng, 30, 60).map((p) => ({
    ...p, kind: 'fiber', size: range(rng, 0.8, 1.2),
  }));
  const mushrooms = scatter(rng, 26, 60).map((p) => ({
    ...p, kind: 'mushroom', size: range(rng, 0.8, 1.3),
  }));
  // Tufts of grass and wildflowers: decoration only, never gathered.
  const tufts = scatter(rng, 260, 30).map((p) => ({
    ...p, kind: rng() < 0.22 ? 'flower' : 'grass', size: range(rng, 0.7, 1.4),
    hue: pick(rng, ['#e8d44d', '#d97b9c', '#c9c9c9', '#8ecae6']),
  }));
  // One still pond in the north-west quarter, for the world to have water.
  const pond = { x: 520, y: 420, rx: 230, ry: 140 };

  return {
    seed,
    rng,
    phase: PHASE_TITLE,
    time: 0, // seconds since play began (only advances while playing)
    day: 1,
    dayFrac: 0, // 0..1 through the current day
    darkness: 0, // 0 = noon, 1 = deep night
    player: {
      x: cx, y: cy, hp: PLAYER.maxHp, hunger: PLAYER.maxHunger,
      aim: -Math.PI / 2, moving: false, swing: 0, swingCd: 0, hurtT: 0,
      hasSpear: false, hasTorch: false, face: 1, walkPhase: 0,
    },
    inv: { wood: 0, stone: 0, fiber: 0, berry: 2, mushroom: 0, meat: 0, cooked: 0 },
    trees, rocks, bushes, fibers, mushrooms, tufts, pond,
    fires: [], // {x, y, fuel}
    spikes: [], // {x, y, hp}
    wolves: [], // {x, y, hp, state, biteCd, growl}
    particles: [], // {x, y, vx, vy, life, maxLife, color, size}
    floaters: [], // {x, y, text, life, color}
    messages: [], // {text, life} — the event feed, newest last
    kills: 0,
    gathered: 0,
    crafted: 0,
    cookedCount: 0,
    nightSpawned: false,
    wolvesSpawnedTonight: 0,
    score: 0,
    causeOfDeath: '',
    muted: false,
  };
}

/** 0..1 light level: 1 at noon, ~0.06 at midnight, smooth through dusk/dawn. */
export function lightLevel(dayFrac) {
  if (dayFrac < NIGHT_START) return 1;
  if (dayFrac < NIGHT_START + 0.1) return lerp(1, 0.06, (dayFrac - NIGHT_START) / 0.1);
  if (dayFrac < NIGHT_END) return 0.06;
  return lerp(0.06, 1, (dayFrac - NIGHT_END) / (1 - NIGHT_END));
}

export function isNight(world) {
  return world.dayFrac >= NIGHT_START + 0.05 && world.dayFrac < NIGHT_END;
}

export function isDay(world) {
  return !isNight(world);
}

export function addMessage(world, text) {
  world.messages.push({ text, life: 5 });
  if (world.messages.length > 4) world.messages.shift();
}

export function addFloater(world, x, y, text, color) {
  world.floaters.push({ x, y, text, life: 1.1, color: color || '#ffffff' });
}

export function burst(world, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const a = world.rng() * Math.PI * 2;
    const s = range(world.rng, speed * 0.3, speed);
    world.particles.push({
      x, y,
      vx: Math.cos(a) * s, vy: Math.sin(a) * s - 20,
      life: range(world.rng, 0.35, 0.7), maxLife: 0.7,
      color, size: range(world.rng, 2, 5),
    });
  }
}

function nightWolfCap(world) {
  return Math.min(2 + world.day, 7);
}

function spawnWolves(world) {
  const cap = nightWolfCap(world);
  const want = Math.min(cap, 3 + Math.floor(world.day / 2));
  for (let i = 0; i < want; i += 1) {
    const angle = world.rng() * Math.PI * 2;
    const r = 620;
    const x = clamp(world.player.x + Math.cos(angle) * r, 60, WORLD.width - 60);
    const y = clamp(world.player.y + Math.sin(angle) * r, 60, WORLD.height - 60);
    world.wolves.push({
      x, y, hp: WOLF.hp, state: 'hunt', biteCd: 0,
      growl: range(world.rng, 0, 1.5), wanderA: world.rng() * Math.PI * 2,
    });
    world.wolvesSpawnedTonight += 1;
  }
  addMessage(world, `Night ${world.day} — the hollow wolves are out. Stay near firelight.`);
}

/** Advance the world one fixed step (dt seconds). `input` is {mx, my, attack, eat}. */
export function stepWorld(world, dt, input) {
  if (world.phase !== PHASE_PLAY) return;
  world.time += dt;
  const prevFrac = world.dayFrac;
  world.dayFrac = (world.time % DAY_LENGTH) / DAY_LENGTH;
  world.day = Math.floor(world.time / DAY_LENGTH) + 1;
  world.darkness = 1 - lightLevel(world.dayFrac);

  // Day rolled over: a new dawn, hunger bites a little harder each day.
  if (world.dayFrac < prevFrac) {
    addMessage(world, `Day ${world.day} dawns. ${DAYS_TO_WIN - world.day + 1} night${DAYS_TO_WIN - world.day + 1 === 1 ? '' : 's'} left to survive.`);
    world.nightSpawned = false;
    world.wolvesSpawnedTonight = 0;
    if (world.day > DAYS_TO_WIN) {
      world.phase = PHASE_WIN;
      world.score = world.day * WIN_SCORE.perDay + world.kills * WIN_SCORE.perKill + world.crafted * WIN_SCORE.perCraft;
      return;
    }
  }

  // Dusk: the wolves arrive once, then trickle in while it stays dark.
  if (isNight(world) && !world.nightSpawned) {
    world.nightSpawned = true;
    spawnWolves(world);
  }
  if (isNight(world) && world.wolves.length < nightWolfCap(world) && world.rng() < dt * 0.06) {
    const angle = world.rng() * Math.PI * 2;
    const x = clamp(world.player.x + Math.cos(angle) * 640, 60, WORLD.width - 60);
    const y = clamp(world.player.y + Math.sin(angle) * 640, 60, WORLD.height - 60);
    world.wolves.push({ x, y, hp: WOLF.hp, state: 'hunt', biteCd: 0, growl: 0, wanderA: world.rng() * Math.PI * 2 });
    world.wolvesSpawnedTonight += 1;
  }

  // Hunger drains; starvation eats health.
  const p = world.player;
  p.hunger = Math.max(0, p.hunger - PLAYER.hungerDrain * dt);
  if (p.hunger <= 0) {
    p.hp -= PLAYER.starveDps * dt;
    if (world.rng() < dt * 0.5) addFloater(world, p.x, p.y - 26, 'starving!', '#ff9a5a');
  }
  if (p.hp <= 0) {
    p.hp = 0;
    world.phase = PHASE_OVER;
    world.causeOfDeath = world.player.hunger <= 0 ? 'Starved in the hollow.' : 'Taken by the hollow wolves.';
    world.score = (world.day - 1) * WIN_SCORE.perDay + world.kills * WIN_SCORE.perKill + world.crafted * WIN_SCORE.perCraft;
    return;
  }

  // Cooldowns and shake decay.
  p.swingCd = Math.max(0, p.swingCd - dt);
  p.swing = Math.max(0, p.swing - dt * 3.2);
  p.hurtT = Math.max(0, p.hurtT - dt);
  for (const t of world.trees) t.shake = Math.max(0, t.shake - dt * 3);
  for (const r of world.rocks) r.shake = Math.max(0, r.shake - dt * 3);

  // Bushes fruit again.
  for (const b of world.bushes) {
    if (b.berries < GATHER.bushBerries) {
      b.regrow -= dt;
      if (b.regrow <= 0) {
        b.berries = GATHER.bushBerries;
        b.regrow = 0;
      }
    }
  }

  // Fires burn down; a spent fire is embers (still warm, no light, no repel).
  for (const f of world.fires) f.fuel = Math.max(0, f.fuel - dt);

  // Particles, floaters, messages fade.
  for (const pt of world.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 60 * dt;
    pt.life -= dt;
  }
  world.particles = world.particles.filter((pt) => pt.life > 0);
  for (const fl of world.floaters) {
    fl.y -= 26 * dt;
    fl.life -= dt;
  }
  world.floaters = world.floaters.filter((fl) => fl.life > 0);
  for (const m of world.messages) m.life -= dt;
  world.messages = world.messages.filter((m) => m.life > 0);

  // Movement, gathering, eating, wolves — in their own modules, called here
  // so the step order is one readable list.
  movePlayer(world, dt, input);
  if (input.attack) swingAt(world, input);
  if (input.eat) eatFood(world);
  stepWolves(world, dt);
}

/** Move the player with the input vector, clamped to the world and out of trees/rocks. */
export function movePlayer(world, dt, input) {
  const p = world.player;
  const dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const dy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const len = Math.hypot(dx, dy);
  p.moving = len > 0;
  if (len > 0) {
    const nx = p.x + (dx / len) * PLAYER.speed * dt;
    const ny = p.y + (dy / len) * PLAYER.speed * dt;
    if (!blocked(world, nx, p.y)) p.x = nx;
    if (!blocked(world, p.x, ny)) p.y = ny;
    p.x = clamp(p.x, 24, WORLD.width - 24);
    p.y = clamp(p.y, 24, WORLD.height - 24);
    p.walkPhase += dt * 9;
    if (dx !== 0) p.face = dx > 0 ? 1 : -1;
  }
  // Aim follows the mouse (screen space converted by the caller into world space).
  if (input.aimX !== undefined && input.aimY !== undefined) {
    p.aim = Math.atan2(input.aimY - p.y, input.aimX - p.x);
  }
}

function blocked(world, x, y) {
  for (const t of world.trees) {
    if (dist2(t.x, t.y, x, y) < 26 * 26 * t.size) return true;
  }
  for (const r of world.rocks) {
    if (dist2(r.x, r.y, x, y) < 24 * 24 * r.size) return true;
  }
  for (const s of world.spikes) {
    if (dist2(s.x, s.y, x, y) < 20 * 20) return true;
  }
  return false;
}

/** One axe swing: harvest what is in front, or hurt a wolf. Returns true if it hit. */
export function swingAt(world, input) {
  const p = world.player;
  if (p.swingCd > 0) return false;
  p.swingCd = PLAYER.swingCooldown;
  p.swing = 1;
  const dmg = p.hasSpear ? PLAYER.spearDamage : PLAYER.axeDamage;
  const ax = p.x + Math.cos(p.aim) * PLAYER.reach * 0.6;
  const ay = p.y + Math.sin(p.aim) * PLAYER.reach * 0.6;

  // Wolves first: a swing that can hurt a wolf should hurt a wolf.
  for (const w of world.wolves) {
    if (dist2(w.x, w.y, ax, ay) < (PLAYER.reach + WOLF.radius) * (PLAYER.reach + WOLF.radius)) {
      const ang = Math.atan2(w.y - p.y, w.x - p.x);
      let diff = Math.abs(ang - p.aim);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff < PLAYER.swingArc) {
        w.hp -= dmg;
        burst(world, w.x, w.y, '#c0392b', 10, 140);
        addFloater(world, w.x, w.y - 20, `-${dmg}`, '#ff6b5e');
        if (w.hp <= 0) {
          world.kills += 1;
          world.inv.meat += WOLF.meatDrop;
          addFloater(world, w.x, w.y - 30, `+${WOLF.meatDrop} meat`, '#ffb3a0');
          addMessage(world, 'Wolf down — +2 raw meat. Cook it at a campfire.');
          burst(world, w.x, w.y, '#5a4632', 16, 120);
        }
        return true;
      }
    }
  }

  // Trees and rocks: a few hits each, then a yield.
  for (const t of world.trees) {
    if (t.hp > 0 && dist2(t.x, t.y, ax, ay) < (PLAYER.reach + 26) * (PLAYER.reach + 26)) {
      t.hp -= 1;
      t.shake = 1;
      burst(world, t.x, t.y - 10, '#8a6b3d', 8, 110);
      if (t.hp <= 0) {
        world.inv.wood += GATHER.treeWood;
        world.gathered += 1;
        addFloater(world, t.x, t.y - 30, `+${GATHER.treeWood} wood`, '#c9a86a');
        burst(world, t.x, t.y, '#6b8e4e', 14, 130);
      }
      return true;
    }
  }
  for (const r of world.rocks) {
    if (r.hp > 0 && dist2(r.x, r.y, ax, ay) < (PLAYER.reach + 24) * (PLAYER.reach + 24)) {
      r.hp -= 1;
      r.shake = 1;
      burst(world, r.x, r.y - 8, '#9a9a9a', 8, 110);
      if (r.hp <= 0) {
        world.inv.stone += GATHER.rockStone;
        world.gathered += 1;
        addFloater(world, r.x, r.y - 26, `+${GATHER.rockStone} stone`, '#bdbdbd');
        burst(world, r.x, r.y, '#8d8d8d', 14, 130);
      }
      return true;
    }
  }
  // Bushes, fiber and mushrooms: one click gathers, no hits needed.
  for (const b of world.bushes) {
    if (b.berries > 0 && dist2(b.x, b.y, ax, ay) < (PLAYER.reach + 22) * (PLAYER.reach + 22)) {
      const got = b.berries;
      b.berries = 0;
      b.regrow = GATHER.bushRegrow;
      world.inv.berry += got;
      world.gathered += 1;
      addFloater(world, b.x, b.y - 24, `+${got} berries`, '#e86a8a');
      burst(world, b.x, b.y, '#e86a8a', 8, 100);
      return true;
    }
  }
  for (const f of world.fibers) {
    if (dist2(f.x, f.y, ax, ay) < (PLAYER.reach + 18) * (PLAYER.reach + 18)) {
      world.fibers.splice(world.fibers.indexOf(f), 1);
      world.inv.fiber += GATHER.fiberYield;
      world.gathered += 1;
      addFloater(world, f.x, f.y - 20, `+${GATHER.fiberYield} fiber`, '#d8e6a0');
      return true;
    }
  }
  for (const m of world.mushrooms) {
    if (dist2(m.x, m.y, ax, ay) < (PLAYER.reach + 18) * (PLAYER.reach + 18)) {
      world.mushrooms.splice(world.mushrooms.indexOf(m), 1);
      world.inv.mushroom += GATHER.mushroomYield;
      world.gathered += 1;
      addFloater(world, m.x, m.y - 20, `+${GATHER.mushroomYield} mushroom`, '#e8c9a0');
      return true;
    }
  }
  // A campfire in reach: feed it a log to keep it burning.
  for (const f of world.fires) {
    if (dist2(f.x, f.y, ax, ay) < (PLAYER.reach + 26) * (PLAYER.reach + 26)) {
      if (world.inv.wood > 0) {
        world.inv.wood -= 1;
        f.fuel += 60;
        addFloater(world, f.x, f.y - 30, '+fuel', '#ffb347');
        burst(world, f.x, f.y - 6, '#ffb347', 10, 90);
      } else {
        addFloater(world, f.x, f.y - 30, 'no wood', '#cccccc');
      }
      return true;
    }
  }
  return false;
}

/** Eat the best food on hand (cooked first, then berries, mushrooms, raw meat). */
export function eatFood(world) {
  const p = world.player;
  const inv = world.inv;
  let gain = 0;
  let what = '';
  if (inv.cooked > 0) { inv.cooked -= 1; gain = FOOD.cooked; what = 'cooked meal'; }
  else if (inv.berry > 0) { inv.berry -= 1; gain = FOOD.berry; what = 'berries'; }
  else if (inv.mushroom > 0) { inv.mushroom -= 1; gain = FOOD.mushroom; what = 'mushroom'; }
  else if (inv.meat > 0) { inv.meat -= 1; gain = FOOD.meat; what = 'raw meat'; }
  if (gain === 0) {
    addFloater(world, p.x, p.y - 26, 'no food!', '#ff9a5a');
    return false;
  }
  p.hunger = Math.min(PLAYER.maxHunger, p.hunger + gain);
  addFloater(world, p.x, p.y - 26, `+${gain} hunger`, '#ffb347');
  burst(world, p.x, p.y - 8, '#ffb347', 6, 70);
  return true;
}

/** Wolves: hunt the player, circle a campfire they cannot pass, bite when close. */
export function stepWolves(world, dt) {
  const p = world.player;
  for (const w of world.wolves) {
    w.biteCd = Math.max(0, w.biteCd - dt);
    w.growl -= dt;
    const dPlayer = Math.hypot(p.x - w.x, p.y - w.y);
    // A lit fire holds them off: they pace at its edge instead of closing in.
    let nearestFire = null;
    let fireDist = Infinity;
    for (const f of world.fires) {
      if (f.fuel <= 0) continue;
      const d = Math.hypot(f.x - w.x, f.y - w.y);
      if (d < fireDist) { fireDist = d; nearestFire = f; }
    }
    const repelled = nearestFire && fireDist < FIRE.repelRadius && dPlayer > 130;
    let speed = isNight(world) ? WOLF.speedNight : WOLF.speed;
    let tx;
    let ty;
    if (repelled) {
      // Circle the fire's edge, never crossing into the light.
      w.wanderA += dt * 0.9;
      tx = nearestFire.x + Math.cos(w.wanderA) * (FIRE.repelRadius + 12);
      ty = nearestFire.y + Math.sin(w.wanderA) * (FIRE.repelRadius + 12);
      speed *= 0.7;
      if (w.growl <= 0) {
        w.growl = 3 + world.rng() * 3;
        addFloater(world, w.x, w.y - 24, 'grrr…', '#c9a0a0');
      }
    } else if (dPlayer < WOLF.senseRadius || isNight(world)) {
      tx = p.x;
      ty = p.y;
    } else {
      w.wanderA += dt * 0.4;
      tx = w.x + Math.cos(w.wanderA) * 60;
      ty = w.y + Math.sin(w.wanderA) * 60;
      speed *= 0.45;
    }
    const d = Math.hypot(tx - w.x, ty - w.y);
    if (d > 4) {
      w.x += ((tx - w.x) / d) * speed * dt;
      w.y += ((ty - w.y) / d) * speed * dt;
    }
    w.x = clamp(w.x, 30, WORLD.width - 30);
    w.y = clamp(w.y, 30, WORLD.height - 30);
    // Bite when it reaches the player.
    if (dPlayer < PLAYER.radius + WOLF.radius + 6 && w.biteCd <= 0 && p.hurtT <= 0) {
      w.biteCd = WOLF.biteCooldown;
      p.hurtT = PLAYER.hurtCooldown;
      p.hp -= WOLF.biteDamage;
      burst(world, p.x, p.y, '#c0392b', 12, 150);
      addFloater(world, p.x, p.y - 26, `-${WOLF.biteDamage}`, '#ff6b5e');
      addMessage(world, 'A wolf bit you! Light a campfire or fight back with a spear.');
    }
  }
  world.wolves = world.wolves.filter((w) => w.hp > 0);
}
