// Keyboard and mouse sampling. Produces one intent object per frame for
// the simulation plus edge-triggered UI actions (pause, help, sleep...).
// Mouse clicks are reported in canvas coordinates; main.js hit-tests them
// against beds and panel buttons.

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  let click = null;
  let mouse = { x: 0, y: 0, down: false };

  function toCanvas(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
    if (!keys.has(k)) pressed.add(k);
    keys.add(k);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (e) => { mouse = { ...mouse, ...toCanvas(e) }; });
  canvas.addEventListener('mousedown', (e) => {
    mouse = { ...mouse, ...toCanvas(e), down: true };
    click = toCanvas(e);
  });
  window.addEventListener('mouseup', () => { mouse.down = false; });

  return {
    // Call once per frame; consumes edge-triggered state.
    poll() {
      let mx = 0;
      let my = 0;
      if (keys.has('a') || keys.has('arrowleft')) mx -= 1;
      if (keys.has('d') || keys.has('arrowright')) mx += 1;
      if (keys.has('w') || keys.has('arrowup')) my -= 1;
      if (keys.has('s') || keys.has('arrowdown')) my += 1;
      const out = {
        mx, my,
        click,
        mouse: { ...mouse },
        toolKey: null,
        cycleSeed: pressed.has('q'),
        useTool: pressed.has(' '),
        sleep: pressed.has('enter'),
        sell: pressed.has('e'),
        deliver: pressed.has('f'),
        jar: pressed.has('j'),
        help: pressed.has('h'),
        pause: pressed.has('p') || pressed.has('escape'),
        mute: pressed.has('m'),
        restart: pressed.has('r'),
        confirm: pressed.has('enter') || pressed.has(' '),
      };
      for (const n of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'z', 'x']) {
        if (pressed.has(n)) out.toolKey = n;
      }
      click = null;
      pressed.clear();
      return out;
    },
  };
}
