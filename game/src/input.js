// Mossfall — input: keyboard and mouse, turned into one small object the
// world step reads. Nothing here knows about the game rules.
export function createInput(canvas) {
  const input = {
    up: false, down: false, left: false, right: false,
    attack: false, // set true for one step when the player swings
    attackHeld: false,
    eat: false,
    aimX: 0, aimY: 0, // world-space aim (filled in by main.js each frame)
    mouseX: 0, mouseY: 0, // screen-space mouse
    mouseWorldX: 0, mouseWorldY: 0,
    craftKey: null, // '1'..'4' pressed this step
    pauseKey: false,
    muteKey: false,
    anyKey: false,
    clicked: false, // a click happened (to start from the title screen)
  };

  const keys = {};
  const KEYMAP = {
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
  };

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    input.anyKey = true;
    keys[e.code] = true;
    if (KEYMAP[e.code]) {
      input[KEYMAP[e.code]] = true;
      e.preventDefault();
    }
    if (e.code === 'KeyQ') input.eat = true;
    if (e.code === 'KeyM') input.muteKey = true;
    if (e.code === 'KeyP' || e.code === 'Escape') input.pauseKey = true;
    if (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3' || e.code === 'Digit4') {
      input.craftKey = e.code.slice(-1);
    }
    if (e.code === 'Space') {
      input.attack = true;
      e.preventDefault();
    }
  });
  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
    if (KEYMAP[e.code]) input[KEYMAP[e.code]] = false;
    if (e.code === 'Space') input.attackHeld = false;
  });
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = e.clientX - r.left;
    input.mouseY = e.clientY - r.top;
  });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    input.clicked = true;
    input.attack = true;
    input.attackHeld = true;
  });
  canvas.addEventListener('mouseup', (e) => {
    if (e.button === 0) input.attackHeld = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // One-step flags are consumed by the game loop each frame.
  input.consumeStep = () => {
    const step = {
      up: input.up, down: input.down, left: input.left, right: input.right,
      attack: input.attack, eat: input.eat,
      aimX: input.mouseWorldX, aimY: input.mouseWorldY,
      craftKey: input.craftKey,
    };
    input.attack = false;
    input.eat = false;
    input.craftKey = null;
    return step;
  };
  input.consumeMeta = () => {
    const meta = { pause: input.pauseKey, mute: input.muteKey, clicked: input.clicked, anyKey: input.anyKey };
    input.pauseKey = false;
    input.muteKey = false;
    input.clicked = false;
    input.anyKey = false;
    return meta;
  };
  return input;
}
