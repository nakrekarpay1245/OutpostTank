// Two schemes: keyboard (pointer devices) or one floating left joystick (touch devices).
import { CAMERA } from './config.js';

export function isTouchDevice() {
  if (new URLSearchParams(location.search).has('touch')) return true;
  return matchMedia('(hover: none) and (pointer: coarse)').matches;
}

export function createInput(root, { touch, onInteract, onPause, onFirstGesture }) {
  const keys = new Set();
  const move = { x: 0, z: 0 };       // desired world direction, length <= 1
  const stick = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
  let zoom = 1;
  const off = [];
  const on = (target, type, fn, opt) => { target.addEventListener(type, fn, opt); off.push(() => target.removeEventListener(type, fn, opt)); };

  const gesture = () => onFirstGesture?.();
  on(window, 'pointerdown', gesture);
  on(window, 'keydown', gesture);

  const DRIVE = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
  if (!touch) {
    on(window, 'keydown', e => {
      if (e.target instanceof HTMLInputElement && e.code.startsWith('Arrow')) return;
      if (DRIVE.includes(e.code)) { keys.add(e.code); e.preventDefault(); }
      else if (e.code === 'KeyE' && !e.repeat) onInteract();
      else if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) onPause(e.code);
    });
    on(window, 'keyup', e => keys.delete(e.code));
    on(root, 'wheel', e => {
      if (e.target.closest?.('.ot-overlay')) return;
      e.preventDefault();
      zoom = Math.min(CAMERA.zoomMax, Math.max(CAMERA.zoomMin, zoom * Math.exp(e.deltaY * 0.0011)));
    }, { passive: false });
  }

  const zoneEl = root.querySelector('.ot-stickzone');
  const baseEl = root.querySelector('.ot-stick');
  const knobEl = root.querySelector('.ot-knob');
  const RADIUS = 56;
  const release = () => {
    stick.id = null; stick.x = stick.y = 0;
    baseEl.classList.remove('live'); baseEl.style.left = baseEl.style.top = ''; knobEl.style.transform = '';
  };
  if (touch) {
    on(zoneEl, 'pointerdown', e => {
      if (stick.id !== null) return;
      e.preventDefault();
      stick.id = e.pointerId; stick.ox = e.clientX; stick.oy = e.clientY;
      try { zoneEl.setPointerCapture(e.pointerId); } catch { /* synthetic events */ }
      const r = root.getBoundingClientRect();
      baseEl.classList.add('live');
      baseEl.style.left = `${e.clientX - r.left - 64}px`; baseEl.style.top = `${e.clientY - r.top - 64}px`;
    });
    on(zoneEl, 'pointermove', e => {
      if (e.pointerId !== stick.id) return;
      let dx = e.clientX - stick.ox, dy = e.clientY - stick.oy;
      const d = Math.hypot(dx, dy);
      if (d > RADIUS) { dx *= RADIUS / d; dy *= RADIUS / d; }
      stick.x = dx / RADIUS; stick.y = dy / RADIUS;
      knobEl.style.transform = `translate(${dx}px, ${dy}px)`;
    });
    on(zoneEl, 'pointerup', release);
    on(zoneEl, 'pointercancel', release);
  }
  on(window, 'blur', () => { keys.clear(); release(); });

  return {
    move,
    get zoom() { return zoom; },
    read() {
      let x = 0, z = 0;
      if (touch) {
        const m = Math.hypot(stick.x, stick.y);
        if (m > 0.15) { const s = Math.min(1, (m - 0.15) / 0.7) / m; x = stick.x * s; z = stick.y * s; }
      } else {
        if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
        if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
        if (keys.has('KeyW') || keys.has('ArrowUp')) z -= 1;
        if (keys.has('KeyS') || keys.has('ArrowDown')) z += 1;
        const m = Math.hypot(x, z); if (m > 1) { x /= m; z /= m; }
      }
      move.x = x; move.z = z;
      return move;
    },
    clear() { keys.clear(); release(); },
    dispose() { off.forEach(f => f()); },
  };
}
