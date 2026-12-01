// Mossfall — tuning constants. One place for every number the game balances on:
// world size, day length, player stats, gather yields, crafting costs, wolf AI.
export const WORLD = { width: 2600, height: 1900 };
export const VIEW = { width: 1280, height: 720 };

export const DAY_LENGTH = 150; // seconds per full day/night cycle
export const DAYS_TO_WIN = 5;
export const NIGHT_START = 0.55; // fraction of the day when dusk begins
export const NIGHT_END = 0.95; // fraction when dawn begins

export const PLAYER = {
  radius: 16,
  speed: 185,
  maxHp: 100,
  maxHunger: 100,
  hungerDrain: 100 / 300, // full belly empties in 5 minutes
  starveDps: 2.5,
  reach: 78, // how far an axe swing / gather reaches
  swingArc: 1.9, // radians either side of aim
  swingCooldown: 0.34,
  axeDamage: 26,
  spearDamage: 46,
  hurtCooldown: 0.6,
};

export const GATHER = {
  treeHits: 3,
  treeWood: 3,
  rockHits: 4,
  rockStone: 2,
  bushBerries: 3,
  bushRegrow: 70, // seconds until a picked bush fruits again
  fiberYield: 2,
  mushroomYield: 1,
};

export const FOOD = {
  berry: 22,
  mushroom: 14,
  cooked: 48,
  meat: 12, // raw wolf meat: edible, but barely
};

export const RECIPES = {
  campfire: { wood: 3, stone: 2 },
  spikes: { wood: 4 },
  spear: { wood: 2, stone: 1 },
  torch: { wood: 1, fiber: 1 },
};

export const FIRE = {
  lightRadius: 240,
  repelRadius: 230, // wolves will not come closer than this to a lit fire
  fuelSeconds: 150,
};

export const WOLF = {
  radius: 15,
  hp: 55,
  speed: 132,
  speedNight: 148,
  biteDamage: 9,
  biteCooldown: 1.1,
  senseRadius: 520,
  meatDrop: 2,
};

export const WIN_SCORE = { perDay: 100, perKill: 25, perCraft: 10 };

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}
export function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}
export function lerp(a, b, t) {
  return a + (b - a) * t;
}
