// src/core/input.js — Clavier (AZERTY/QWERTY sans conflit) + visée & clics souris (gauche + droit CaC)

export function validateKeyBindings(config) {
  const used = new Map();
  const conflicts = [];

  for (const [action, codes] of Object.entries(config.controls)) {
    for (const code of codes) {
      if (used.has(code)) {
        conflicts.push(`${code} partagé entre controls.${used.get(code)} et controls.${action}`);
      } else {
        used.set(code, action);
      }
    }
  }

  for (const [shortcut, code] of Object.entries(config.debug.shortcuts)) {
    if (used.has(code)) {
      conflicts.push(`${code} partagé entre ${used.get(code)} et debug.${shortcut}`);
    } else {
      used.set(code, `debug.${shortcut}`);
    }
  }

  if (conflicts.length > 0) {
    console.warn('[Input] Conflits de touches détectés dans config.js :', conflicts);
  }
  return conflicts;
}

export class InputManager {
  constructor(canvas, config) {
    this.canvas = canvas;
    this.config = config;
    this.keysDown = new Set();
    this.keysJustPressed = new Set();

    this.mouse = {
      screenX: config.canvas.width * 0.5,
      screenY: config.canvas.height * 0.5,
      worldX: config.canvas.width * 0.5,
      worldY: config.canvas.height * 0.5,
      leftDown: false,
      leftJustPressed: false,
      rightDown: false,
      rightJustPressed: false,
    };

    this.conflicts = validateKeyBindings(config);
    this._allBoundCodes = this._collectBoundCodes();
    this._bindEvents();
  }

  _collectBoundCodes() {
    const set = new Set();
    for (const codes of Object.values(this.config.controls)) {
      for (const code of codes) set.add(code);
    }
    for (const code of Object.values(this.config.debug.shortcuts)) {
      set.add(code);
    }
    return set;
  }

  _bindEvents() {
    window.addEventListener('keydown', (e) => {
      if (this._allBoundCodes.has(e.code)) {
        e.preventDefault();
      }
      if (!this.keysDown.has(e.code)) {
        this.keysJustPressed.add(e.code);
      }
      this.keysDown.add(e.code);
    });

    window.addEventListener('keyup', (e) => {
      this.keysDown.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keysDown.clear();
      this.keysJustPressed.clear();
      this.mouse.leftDown = false;
      this.mouse.leftJustPressed = false;
      this.mouse.rightDown = false;
      this.mouse.rightJustPressed = false;
    });

    this.canvas.addEventListener('mousemove', (e) => {
      this._updateMousePosition(e);
    });

    this.canvas.addEventListener('mousedown', (e) => {
      this._updateMousePosition(e);
      if (e.button === 0) {
        this.mouse.leftDown = true;
        this.mouse.leftJustPressed = true;
      } else if (e.button === 2) {
        this.mouse.rightDown = true;
        this.mouse.rightJustPressed = true;
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouse.leftDown = false;
      if (e.button === 2) this.mouse.rightDown = false;
    });

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  _updateMousePosition(e) {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;
    this.mouse.screenX = (e.clientX - rect.left) * scaleX;
    this.mouse.screenY = (e.clientY - rect.top) * scaleY;
  }

  updateWorldMouse(camera) {
    const pos = camera.screenToWorld(this.mouse.screenX, this.mouse.screenY);
    this.mouse.worldX = pos.x;
    this.mouse.worldY = pos.y;
  }

  isActionDown(actionName) {
    const codes = this.config.controls[actionName];
    if (!codes) return false;
    return codes.some((code) => this.keysDown.has(code));
  }

  wasActionPressed(actionName) {
    const codes = this.config.controls[actionName];
    if (!codes) return false;
    return codes.some((code) => this.keysJustPressed.has(code));
  }

  wasDebugPressed(shortcutName) {
    if (!this.config.debug.enabled) return false;
    const code = this.config.debug.shortcuts[shortcutName];
    return Boolean(code && this.keysJustPressed.has(code));
  }

  getMoveVector() {
    let x = 0;
    let y = 0;
    if (this.isActionDown('left')) x -= 1;
    if (this.isActionDown('right')) x += 1;
    if (this.isActionDown('up')) y -= 1;
    if (this.isActionDown('down')) y += 1;

    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.SQRT2;
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  endFrame() {
    this.keysJustPressed.clear();
    this.mouse.leftJustPressed = false;
    this.mouse.rightJustPressed = false;
  }
}
