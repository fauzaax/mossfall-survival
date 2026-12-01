// Mossfall — the game loop: boot, fixed-step simulation, camera, screens.
// Play it at game/index.html; take screenshots with ?shot=day|dusk|night|build.
import { VIEW, WORLD, clamp } from './config.js';
import { createWorld, stepWorld, PHASE_TITLE, PHASE_PLAY, PHASE_OVER, PHASE_WIN } from './world.js';
import { craft, cookNearFire, CRAFT_KEYS } from './crafting.js';
import { createInput } from './input.js';
import { render } from './render.js';
import { sfx, setMuted } from './audio.js';
import { stageShot } from './shots.js';
import { hashSeed } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = hashSeed(params.get('seed') || 'mossfall-1');

let world;
let paused = false;
let muted = false;
let lastTime = 0;
let acc = 0;
const STEP = 1 / 60;

if (shotName) {
  // Screenshot mode: stage the scene, draw one frame, signal readiness.
  world = stageShot(shotName, seed);
  const cam = cameraFor(world);
  render(ctx, world, cam, 0, false);
  window.__shotReady = true;
} else {
  world = createWorld(seed);
  const input = createInput(canvas);
  window.__world = world; // for play-testing from the console

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - lastTime) / 1000 || 0);
    lastTime = now;
    const meta = input.consumeMeta();
    if (meta.mute) {
      muted = !muted;
      setMuted(muted);
    }
    if (meta.pause && world.phase === PHASE_PLAY) paused = !paused;

    // Title screen: any click starts.
    if (world.phase === PHASE_TITLE && meta.clicked) {
      world.phase = PHASE_PLAY;
      sfx.dawn();
    }
    // End screens: R starts a fresh world.
    if ((world.phase === PHASE_OVER || world.phase === PHASE_WIN) && meta.anyKey) {
      world = createWorld(seed + Math.floor(Math.random() * 100000));
      window.__world = world;
      paused = false;
    }

    if (world.phase === PHASE_PLAY && !paused) {
      // Mouse position in world space, for aiming and placing builds.
      const rect = canvas.getBoundingClientRect();
      const scaleX = VIEW.width / rect.width;
      const scaleY = VIEW.height / rect.height;
      const cam = cameraFor(world);
      input.mouseWorldX = cam.x + input.mouseX * scaleX;
      input.mouseWorldY = cam.y + input.mouseY * scaleY;

      // Fixed-step simulation: the rules advance in 1/60s slices, however
      // fast or slow the display refreshes.
      acc += dt;
      let guard = 0;
      while (acc >= STEP && guard < 5) {
        acc -= STEP;
        guard += 1;
        const step = input.consumeStep();
        const prevHp = world.player.hp;
        const prevKills = world.kills;
        const prevFires = world.fires.length;
        stepWorld(world, STEP, step);
        // One frame of sound for what just happened.
        if (world.player.hp < prevHp) sfx.hurt();
        if (world.kills > prevKills) sfx.wolfDie();
        if (world.fires.length > prevFires) sfx.fire();
        if (step.attack && world.player.swingCd > 0.3) sfx.chop();
        if (step.eat) sfx.eat();
        if (step.craftKey) {
          const c = CRAFT_KEYS.find((k) => k.key === step.craftKey);
          if (c) {
            const ok = craft(world, c.id, input.mouseWorldX, input.mouseWorldY);
            if (ok) sfx.craft();
          }
        }
        cookNearFire(world, STEP);
        if (world.phase === PHASE_WIN) sfx.win();
        if (world.phase === PHASE_OVER) sfx.lose();
        if (world.phase !== PHASE_PLAY) break;
      }
      if (guard >= 5) acc = 0;
    }

    const cam = cameraFor(world);
    render(ctx, world, cam, now / 1000, paused);
  }

  requestAnimationFrame((now) => {
    lastTime = now;
    requestAnimationFrame(frame);
  });
}

function cameraFor(w) {
  return {
    x: clamp(w.player.x - VIEW.width / 2, 0, WORLD.width - VIEW.width),
    y: clamp(w.player.y - VIEW.height / 2, 0, WORLD.height - VIEW.height),
  };
}
