// src/entities/projectile.js — Projectiles du héros (arme temporaire) et des ennemis

import { Entity } from './entity.js';
import { drawClayProjectile } from '../render/enemiesClayRenderer.js';

export class Projectile extends Entity {
  constructor({ x, y, angle, speed, range, damage = 0, damageHearts = 1, owner = 'player', color = null, weaponId = null }) {
    super({
      x,
      y,
      spriteSize: { w: 16, h: 16 },
      hitboxType: 'projectile',
    });
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.speed = speed;
    this.remainingRange = range;
    this.damage = damage;
    this.damageHearts = damageHearts;
    this.owner = owner;
    this.color = color;
    this.weaponId = weaponId;
  }

  update(dt) {
    const dx = this.vx * dt;
    const dy = this.vy * dt;
    this.x += dx;
    this.y += dy;
    this.remainingRange -= Math.hypot(dx, dy);
    if (this.remainingRange <= 0) {
      this.alive = false;
    }
  }

  draw(ctx, palette) {
    drawClayProjectile(ctx, this, palette);
  }
}
