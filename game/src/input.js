// Emberfall input: keyboard movement and gathering, mouse aim and craft
// clicks. One state object the game loop reads each frame.
export function makeInput(canvas) {
  const input = {
    left: false, right: false, up: false, down: false,
    gather: false, eat: false, sprint: false, craftIndex: -1,
    mouseX: 0, mouseY: 0, mouseDown: false, started: false,
  };
  const keys = {
    KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
    KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
  };
  window.addEventListener('keydown', (e) => {
    if (keys[e.code]) input[keys[e.code]] = true;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') input.sprint = true;
    if (e.code === 'KeyE' || e.code === 'Space') input.gather = true;
    if (e.code === 'KeyF') input.eat = true;
    if (e.code.startsWith('Digit')) {
      const n = Number(e.code.slice(5));
      if (n >= 1 && n <= 4) input.craftIndex = n - 1;
    }
    input.started = true;
    if (e.code === 'Space') e.preventDefault();
  });
  window.addEventListener('keyup', (e) => {
    if (keys[e.code]) input[keys[e.code]] = false;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') input.sprint = false;
    if (e.code === 'KeyE' || e.code === 'Space') input.gather = false;
    if (e.code === 'KeyF') input.eat = false;
  });
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = (e.clientX - r.left) * (canvas.width / r.width);
    input.mouseY = (e.clientY - r.top) * (canvas.height / r.height);
  });
  canvas.addEventListener('mousedown', () => {
    input.mouseDown = true;
    input.gather = true;
    input.started = true;
  });
  window.addEventListener('mouseup', () => {
    input.mouseDown = false;
    input.gather = false;
  });
  return input;
}

export function consumeCraft(input) {
  const idx = input.craftIndex;
  input.craftIndex = -1;
  return idx;
}

export function consumeEat(input) {
  const eat = input.eat;
  input.eat = false;
  return eat;
}
