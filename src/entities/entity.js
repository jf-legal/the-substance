// src/entities/entity.js — Classe de base partagée (position, hitbox réduite, knockback & hit-flash)

import { moveEntityWithCollisions } from '../core/collision.js';

export class Entity {
  constructor({ x, y, spriteSize, hitboxType = 'defaultRatio' }) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.kbVx = 0;
    this.kbVy = 0;
    this.hitFlashTimer = 0;
    this.spriteSize = { ...spriteSize };
    this.hitboxType = hitboxType;
    this.alive = true;
  }

  applyKnockback(angle, impulse, resistanceScale = 1.0) {
    const mag = impulse * resistanceScale;
    this.kbVx += Math.cos(angle) * mag;
    this.kbVy += Math.sin(angle) * mag;
  }

  updateKnockbackAndFlash(dt, solidRects, config) {
    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
    }

    if (Math.abs(this.kbVx) > 2 || Math.abs(this.kbVy) > 2) {
      moveEntityWithCollisions(this, this.kbVx * dt, this.kbVy * dt, solidRects, config);
      const decay = Math.exp(-config.combat.knockback.friction * dt);
      this.kbVx *= decay;
      this.kbVy *= decay;
    } else {
      this.kbVx = 0;
      this.kbVy = 0;
    }
  }
}
