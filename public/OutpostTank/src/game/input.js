// Two separate driving schemes. Keyboard (pointer devices): throttle + steering keys, brake, turbo.
// Touch devices: a throttle lever under the left thumb, a steering pad under the right, two buttons.
// Only one scheme is ever created.
import { CAMERA, TANK } from './config.js';

export function isTouchDevice() {
  if (new URLSearchParams(location.search).has('touch')) return true;
  return matchMedia('(hover: none) and (pointer: coarse)').matches;
}

const KEYS = {
  up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  brake: ['Space'], boost: ['ShiftLeft', 'ShiftRight'],
};
const DRIVE = Object.values(KEYS).flat();

export function createInput(root, { touch, onInteract, onPause, onCamera, onFirstGesture }) {
  const keys = new Set();
  const drive = { throttle: 0, steer: 0, brake: false, boost: false };
  let zoom = 1;
  const off = [], releases = [];
  const on = (target, type, fn, opt) => { target.addEventListener(type, fn, opt); off.push(() => target.removeEventListener(type, fn, opt)); };

  const gesture = () => onFirstGesture?.();
  on(window, 'pointerdown', gesture);
  // touch browsers only unlock audio on the release of a tap, not on the press
  on(window, 'pointerup', gesture);
  on(window, 'touchend', gesture);
  on(window, 'keydown', gesture);

  if (!touch) {
    on(window, 'keydown', e => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) { if (e.code !== 'Escape') return; }
      if (e.code === 'Space' && e.target.closest?.('.fk-overlay')) return; // Space still presses menu buttons
      if (e.metaKey || e.ctrlKey) return; // [own] browser shortcuts are not driving input
      if (DRIVE.includes(e.code)) { keys.add(e.code); e.preventDefault(); }
      else if (e.code === 'KeyE' && !e.repeat) onInteract();
      else if (e.code === 'KeyC' && !e.repeat) onCamera();
      else if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) onPause(e.code);
    });
    // [own] macOS swallows key-ups while Cmd is held: let go of everything when it is released
    on(window, 'keyup', e => { if (e.key === 'Meta') keys.clear(); else keys.delete(e.code); });
    on(root, 'wheel', e => {
      if (e.target.closest?.('.fk-overlay')) return;
      e.preventDefault();
      zoom = Math.min(CAMERA.zoomMax, Math.max(CAMERA.zoomMin, zoom * Math.exp(e.deltaY * 0.0011)));
    }, { passive: false });
  }

  const capture = (el, id) => { try { el.setPointerCapture(id); } catch { /* synthetic events */ } };

  /** one-axis floating control; value in -1..1 (throttle: up = +1, steer: right = +1) */
  function axis(zoneSel, baseSel, vertical) {
    const zone = root.querySelector(zoneSel), base = root.querySelector(baseSel), knob = base.querySelector('.fk-knob');
    const R = TANK.touchTravel;
    const s = { id: null, origin: 0, value: 0 };
    const release = () => {
      s.id = null; s.value = 0;
      base.classList.remove('live'); base.style.left = base.style.top = base.style.right = base.style.bottom = ''; knob.style.transform = '';
    };
    const move = e => {
      if (e.pointerId !== s.id) return;
      const d = Math.max(-R, Math.min(R, (vertical ? e.clientY : e.clientX) - s.origin));
      s.value = (vertical ? -d : d) / R;
      knob.style.transform = vertical ? `translateY(${d}px)` : `translateX(${d}px)`;
    };
    on(zone, 'pointerdown', e => {
      if (s.id !== null) return;
      e.preventDefault();
      s.id = e.pointerId; s.origin = vertical ? e.clientY : e.clientX;
      capture(zone, e.pointerId);
      const r = root.getBoundingClientRect(), w = base.offsetWidth, h = base.offsetHeight;
      base.classList.add('live');
      // the steering pad only slides sideways, so it never ends up under the buttons
      if (!vertical) { base.style.right = 'auto'; base.style.left = `${Math.max(4, Math.min(r.width - w - 4, e.clientX - r.left - w / 2))}px`; return; }
      base.style.right = base.style.bottom = 'auto';
      base.style.left = `${Math.max(4, Math.min(r.width - w - 4, e.clientX - r.left - w / 2))}px`;
      base.style.top = `${Math.max(4, Math.min(r.height - h - 4, e.clientY - r.top - h / 2))}px`;
    });
    on(zone, 'pointermove', move);
    on(zone, 'pointerup', e => { if (e.pointerId === s.id) release(); });
    on(zone, 'pointercancel', e => { if (e.pointerId === s.id) release(); });
    on(zone, 'lostpointercapture', e => { if (e.pointerId === s.id) release(); }); // [own] never leave a stick held
    releases.push(release);
    return s;
  }

  function hold(sel) {
    const el = root.querySelector(sel);
    const s = { id: null };
    const release = () => { s.id = null; el.classList.remove('live'); };
    on(el, 'pointerdown', e => { e.preventDefault(); s.id = e.pointerId; el.classList.add('live'); capture(el, e.pointerId); });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) on(el, t, release);
    on(el, 'contextmenu', e => e.preventDefault());
    releases.push(release);
    return s;
  }

  if (touch) on(root, 'contextmenu', e => e.preventDefault()); // [own] long press must not open a menu over the sticks
  const lever = touch && axis('.fk-zone-l', '.fk-lever', true);
  const pad = touch && axis('.fk-zone-r', '.fk-steer', false);
  const brakeBtn = touch && hold('.fk-btn-brake');
  const boostBtn = touch && hold('.fk-btn-boost');

  const clear = () => { keys.clear(); releases.forEach(f => f()); };
  on(window, 'blur', clear);

  // dead zone + gentle curve for fine control
  const shape = (v, dead, curve) => Math.sign(v) * Math.pow(Math.max(0, Math.min(1, (Math.abs(v) - dead) / (0.92 - dead))), curve);
  const held = k => KEYS[k].some(c => keys.has(c));

  return {
    drive,
    get zoom() { return zoom; },
    read() {
      if (touch) {
        drive.throttle = shape(lever.value, 0.12, 1);
        drive.steer = shape(pad.value, 0.1, 1.35);
        drive.brake = brakeBtn.id !== null;
        drive.boost = boostBtn.id !== null;
      } else {
        drive.throttle = (held('up') ? 1 : 0) - (held('down') ? 1 : 0);
        drive.steer = (held('right') ? 1 : 0) - (held('left') ? 1 : 0);
        drive.brake = held('brake');
        drive.boost = held('boost');
      }
      return drive;
    },
    clear,
    dispose() { off.forEach(f => f()); },
  };
}
