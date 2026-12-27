// src/core/collision.js — Hitboxes réduites par rapport aux sprites & résolution murs/entités

export function getSpriteBounds(entity) {
  const w = entity.spriteSize?.w ?? 48;
  const h = entity.spriteSize?.h ?? 48;
  return {
    x: entity.x - w * 0.5,
    y: entity.y - h * 0.5,
    w,
    h,
  };
}

export function getReducedHitbox(entity, config) {
  const spriteW = entity.spriteSize?.w ?? 48;
  const spriteH = entity.spriteSize?.h ?? 48;
  const ratio = entity.hitboxRatio
    ?? config.hitboxes[entity.hitboxType]
    ?? config.hitboxes.defaultRatio;

  const w = spriteW * ratio.w;
  const h = spriteH * ratio.h;
  const offsetY = spriteH * (ratio.offsetY ?? 0);

  return {
    x: entity.x - w * 0.5,
    y: entity.y - h * 0.5 + offsetY,
    w,
    h,
    cx: entity.x,
    cy: entity.y + offsetY,
  };
}

export function rectsOverlap(a, b) {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

export function pointInRect(px, py, rect) {
  return (
    px >= rect.x &&
    px <= rect.x + rect.w &&
    py >= rect.y &&
    py <= rect.y + rect.h
  );
}

export function distanceBetween(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// Résolution glissante sur X puis Y contre les rectangles solides du secteur
export function moveEntityWithCollisions(entity, dx, dy, solidRects, config) {
  const oldX = entity.x;
  entity.x += dx;
  let box = getReducedHitbox(entity, config);
  for (const wall of solidRects) {
    if (rectsOverlap(box, wall)) {
      entity.x = oldX;
      break;
    }
  }

  const oldY = entity.y;
  entity.y += dy;
  box = getReducedHitbox(entity, config);
  for (const wall of solidRects) {
    if (rectsOverlap(box, wall)) {
      entity.y = oldY;
      break;
    }
  }
}
