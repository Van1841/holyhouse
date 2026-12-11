/** Keyboard + mouse (pointer lock) on desktop, joystick + drag + buttons on touch. */
import { isTouchDevice } from './settings.js';
import { clamp } from './utils.js';

const ACTION_KEYS = { KeyE: 'interact', KeyF: 'flashlight', KeyG: 'shoot', KeyK: 'skip', KeyQ: 'salt', KeyR: 'water', KeyJ: 'journal', Tab: 'journal', Escape: 'pause', KeyP: 'pause', KeyH: 'hint' };

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.touch = isTouchDevice();
    this.keys = new Set();
    this.pressed = new Set(); // one-shot actions, consumed by the game
    this.lookX = 0;
    this.lookY = 0;
    this.stick = { x: 0, y: 0 };
    this.breathHeld = false;
    this.enabled = false;
    this.onPointerUnlock = null;

    addEventListener('keydown', (e) => {
      if (!this.enabled) return;
      if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      this.keys.add(e.code);
      if (!e.repeat && ACTION_KEYS[e.code]) this.pressed.add(ACTION_KEYS[e.code]);
      if (!e.repeat && e.code === 'Space') this.pressed.add('jump');
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.release());
    addEventListener('mousemove', (e) => {
      if (!this.enabled || document.pointerLockElement !== canvas) return;
      // some browsers report a huge jump on the first locked event
      this.lookX += clamp(e.movementX, -250, 250);
      this.lookY += clamp(e.movementY, -250, 250);
    });
    canvas.addEventListener('mousedown', (e) => {
      if (this.enabled && !this.touch) {
        if (document.pointerLockElement !== canvas) this.lock();
        else this.pressed.add(e.button === 2 ? 'shoot' : 'interact');
      }
    });
    addEventListener('contextmenu', (e) => this.enabled && e.preventDefault());
    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement !== canvas && this.enabled && !this.touch) this.onPointerUnlock?.();
    });
  }

  lock() {
    if (this.touch) return;
    try {
      const p = this.canvas.requestPointerLock();
      p?.catch?.(() => {});
    } catch {
      /* the next click will try again */
    }
  }

  unlock() {
    if (document.pointerLockElement) document.exitPointerLock();
  }

  release() {
    this.keys.clear();
    this.pressed.clear();
    this.breathHeld = false;
    this.stick.x = this.stick.y = 0;
    this.lookX = this.lookY = 0;
  }

  take(action) {
    return this.pressed.delete(action);
  }

  /** x = strafe right, y = forward; length <= 1. */
  move() {
    const k = (a, b) => (this.keys.has(a) || this.keys.has(b) ? 1 : 0);
    let x = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') + this.stick.x;
    let y = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown') + this.stick.y;
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  get running() {
    return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || Math.hypot(this.stick.x, this.stick.y) > 0.96;
  }

  get holdingBreath() {
    return this.breathHeld || this.keys.has('Space');
  }

  consumeLook() {
    const d = { x: this.lookX, y: this.lookY };
    this.lookX = this.lookY = 0;
    return d;
  }

  /** Wires the on-screen controls built by ui/hud.js. */
  bindTouch(root) {
    const base = root.querySelector('.stick');
    const knob = root.querySelector('.stick i');
    const moveZone = root.querySelector('.move-zone');
    const lookZone = root.querySelector('.look-zone');
    let moveId = null;
    let origin = { x: 0, y: 0 };
    let lookId = null;
    let last = { x: 0, y: 0 };
    const R = 56;

    moveZone.addEventListener('pointerdown', (e) => {
      if (moveId !== null) return;
      moveId = e.pointerId;
      moveZone.setPointerCapture(moveId);
      origin = { x: e.clientX, y: e.clientY };
      base.style.left = `${e.clientX}px`;
      base.style.top = `${e.clientY}px`;
      base.classList.add('active');
    });
    moveZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== moveId) return;
      let dx = (e.clientX - origin.x) / R;
      let dy = (e.clientY - origin.y) / R;
      const len = Math.hypot(dx, dy);
      if (len > 1) {
        dx /= len;
        dy /= len;
      }
      this.stick.x = dx;
      this.stick.y = -dy;
      knob.style.transform = `translate(${dx * R * 0.7}px, ${dy * R * 0.7}px)`;
    });
    const endMove = (e) => {
      if (e.pointerId !== moveId) return;
      moveId = null;
      this.stick.x = this.stick.y = 0;
      knob.style.transform = '';
      base.classList.remove('active');
      base.style.left = base.style.top = '';
    };
    moveZone.addEventListener('pointerup', endMove);
    moveZone.addEventListener('pointercancel', endMove);

    let tapAt = 0;
    let tapFrom = { x: 0, y: 0 };
    lookZone.addEventListener('pointerup', (e) => {
      // a quick tap uses whatever you are looking at
      if (e.pointerId === lookId && performance.now() - tapAt < 260 && Math.hypot(e.clientX - tapFrom.x, e.clientY - tapFrom.y) < 12) this.pressed.add('interact');
    });
    lookZone.addEventListener('pointerdown', (e) => {
      if (lookId !== null) return;
      tapAt = performance.now();
      tapFrom = { x: e.clientX, y: e.clientY };
      lookId = e.pointerId;
      lookZone.setPointerCapture(lookId);
      last = { x: e.clientX, y: e.clientY };
    });
    lookZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== lookId) return;
      this.lookX += e.clientX - last.x;
      this.lookY += e.clientY - last.y;
      last = { x: e.clientX, y: e.clientY };
    });
    const endLook = (e) => {
      if (e.pointerId === lookId) lookId = null;
    };
    lookZone.addEventListener('pointerup', endLook);
    lookZone.addEventListener('pointercancel', endLook);

    for (const btn of root.querySelectorAll('[data-act]')) {
      const act = btn.dataset.act;
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (act === 'breath') {
          this.breathHeld = true;
          btn.setPointerCapture(e.pointerId);
        } else this.pressed.add(act);
        btn.classList.add('down');
      });
      const up = () => {
        if (act === 'breath') this.breathHeld = false;
        btn.classList.remove('down');
      };
      btn.addEventListener('pointerup', up);
      btn.addEventListener('pointercancel', up);
    }
  }
}
