// input.js — keyboard, mouse and touch steering, unified into one
// controls object the flight model reads every frame.
export function createInput(canvas, hooks) {
  const keys = new Set();
  const pointer = { active: false, x: 0, y: 0, id: null };
  const controls = { roll: 0, pitch: 0, throttleDelta: 0, boost: false };

  window.addEventListener('keydown', (e) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    keys.add(e.code);
    if (e.code === 'Enter') hooks.onConfirm();
    if (e.code === 'KeyP' || e.code === 'Escape') hooks.onPause();
    if (e.code === 'KeyM') hooks.onMute();
    if (e.code === 'KeyR') hooks.onRestart();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  function toGame(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) / r.width * canvas.width,
      y: (e.clientY - r.top) / r.height * canvas.height,
    };
  }
  canvas.addEventListener('pointerdown', (e) => {
    const p = toGame(e);
    pointer.active = true; pointer.id = e.pointerId;
    pointer.x = p.x; pointer.y = p.y;
    canvas.setPointerCapture(e.pointerId);
    hooks.onTap(p);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!pointer.active || e.pointerId !== pointer.id) return;
    const p = toGame(e);
    pointer.x = p.x; pointer.y = p.y;
  });
  const release = (e) => {
    if (e.pointerId === pointer.id) { pointer.active = false; pointer.id = null; }
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  // Mouse position steers gently even without a press (desktop), while a
  // touch drag steers from where the finger is relative to screen centre.
  let mouse = null;
  canvas.addEventListener('mousemove', (e) => { mouse = toGame(e); });

  function poll() {
    let roll = 0, pitch = 0;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) roll -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) roll += 1;
    if (keys.has('ArrowUp')) pitch += 1;
    if (keys.has('ArrowDown')) pitch -= 1;
    const steer = pointer.active ? pointer : mouse;
    if (steer && roll === 0 && pitch === 0) {
      roll = Math.max(-1, Math.min(1, (steer.x - canvas.width / 2) / 340));
      pitch = Math.max(-1, Math.min(1, (canvas.height * 0.46 - steer.y) / 260));
      if (Math.abs(roll) < 0.08) roll = 0;
      if (Math.abs(pitch) < 0.08) pitch = 0;
    }
    controls.roll = roll;
    controls.pitch = pitch;
    controls.throttleDelta =
      (keys.has('KeyW') || keys.has('ShiftLeft') ? 1 : 0)
      - (keys.has('KeyS') || keys.has('ControlLeft') ? 1 : 0);
    controls.boost = keys.has('Space');
    return controls;
  }
  return { poll, controls };
}
