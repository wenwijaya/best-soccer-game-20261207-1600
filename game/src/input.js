// Sunset Strikers — keyboard and mouse input. The game reads this state once
// per frame; the match module decides what each press does. Mouse clicks aim
// passes and shots, so the canvas reports its position in game coordinates.

export function createInput(canvas) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, inside: false };
  const pressed = new Set(); // keys hit since the last frame was read
  let clicked = null; // {x, y} of the latest click, consumed once

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
      event.preventDefault();
    }
    if (!event.repeat) pressed.add(event.key.toLowerCase());
    keys.add(event.key.toLowerCase());
  });
  window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (event) => {
    const point = canvasPoint(event);
    mouse.x = point.x;
    mouse.y = point.y;
    mouse.inside = true;
  });
  canvas.addEventListener('mouseleave', () => {
    mouse.inside = false;
  });
  canvas.addEventListener('mousedown', (event) => {
    const point = canvasPoint(event);
    mouse.x = point.x;
    mouse.y = point.y;
    clicked = point;
    event.preventDefault();
  });

  return {
    keys,
    mouse,
    /** True while any of the given keys is held down. */
    held(...names) {
      return names.some((name) => keys.has(name));
    },
    /** True once for a key pressed since the last frame. */
    tapped(name) {
      return pressed.has(name);
    },
    /** The latest click, or null; reading it consumes it. */
    takeClick() {
      const point = clicked;
      clicked = null;
      return point;
    },
    /** Clear per-frame presses; called at the end of each frame. */
    endFrame() {
      pressed.clear();
    },
  };
}
