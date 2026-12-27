// src/core/camera.js — Caméra 2D fluide bornée au secteur avec micro-secousse

export class Camera {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.x = 0;
    this.y = 0;
    this.shakeTimer = 0;
    this.shakeDuration = 0;
    this.shakeIntensity = 0;
    this.offsetX = 0;
    this.offsetY = 0;
  }

  snapTo(target, worldBounds) {
    this.x = target.x - this.width * 0.5;
    this.y = target.y - this.height * 0.5;
    this._clamp(worldBounds);
  }

  follow(target, worldBounds, dt) {
    const desiredX = target.x - this.width * 0.5;
    const desiredY = target.y - this.height * 0.5;
    const smooth = 1 - Math.exp(-8 * dt);
    this.x += (desiredX - this.x) * smooth;
    this.y += (desiredY - this.y) * smooth;
    this._clamp(worldBounds);

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      const decay = this.shakeDuration > 0 ? this.shakeTimer / this.shakeDuration : 0;
      const mag = this.shakeIntensity * decay;
      this.offsetX = (Math.random() * 2 - 1) * mag;
      this.offsetY = (Math.random() * 2 - 1) * mag;
    } else {
      this.offsetX = 0;
      this.offsetY = 0;
    }
  }

  _clamp(bounds) {
    if (!bounds) return;
    if (bounds.width <= this.width) {
      this.x = (bounds.width - this.width) * 0.5;
    } else {
      this.x = Math.max(0, Math.min(bounds.width - this.width, this.x));
    }

    if (bounds.height <= this.height) {
      this.y = (bounds.height - this.height) * 0.5;
    } else {
      this.y = Math.max(0, Math.min(bounds.height - this.height, this.y));
    }
  }

  addShake(intensity, duration = 0.15) {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeDuration = Math.max(duration, 0.01);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }

  apply(ctx) {
    ctx.translate(
      Math.round(-(this.x + this.offsetX)),
      Math.round(-(this.y + this.offsetY)),
    );
  }

  screenToWorld(screenX, screenY) {
    return {
      x: screenX + this.x,
      y: screenY + this.y,
    };
  }
}
