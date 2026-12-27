// src/entities/particles.js — Juice pâte à modeler mate : boulettes sculptées, galettes épaisses pré-calculées, ondes, fantômes dash Variation B & textes flottants

import { drawHeroDashGhost } from '../render/heroClayRenderer.js';
import { createOffscreenCanvas } from '../render/clayPrimitives.js';

export class ParticleSystem {
  constructor() {
    this.items = [];
    this.splatsBySector = new Map(); // Galettes de pâte verte mate persistantes par salle
    this._splatCanvasBySector = new Map(); // Cache hors-écran 1 drawImage/frame par salle (60 FPS fluide)
    this.shockwaves = [];
    this.dashGhosts = [];
    this.floatingTexts = [];
  }

  spawnBurst(x, y, color, count = 8) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const speed = 55 + Math.random() * 135;
      const rx = 3.4 + Math.random() * 4.2;
      const ry = 2.6 + Math.random() * 3.4;
      this.items.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        rx,
        ry,
        rot: Math.random() * Math.PI,
        life: 0.28 + Math.random() * 0.28,
        maxLife: 0.56,
        color,
      });
    }
  }

  // Pré-calcule la géométrie multi-lobes d'une galette d'argile épaisse une seule fois à la création
  spawnClaySplat(sectorId, x, y, baseRadius = 12, maxPerRoom = 28) {
    if (!this.splatsBySector.has(sectorId)) {
      this.splatsBySector.set(sectorId, []);
    }
    const list = this.splatsBySector.get(sectorId);
    const rx = baseRadius * (0.86 + Math.random() * 0.42);
    const ry = baseRadius * (0.64 + Math.random() * 0.34);
    const rot = (Math.random() - 0.5) * 1.4;

    // 2 lobes périphériques soudés à la galette + 1 goutte détachée
    const lobes = [];
    for (let i = 0; i < 2; i++) {
      const a = Math.random() * Math.PI * 2;
      lobes.push({
        dx: Math.cos(a) * rx * (0.55 + Math.random() * 0.32),
        dy: Math.sin(a) * ry * (0.55 + Math.random() * 0.32),
        rx: rx * (0.34 + Math.random() * 0.20),
        ry: ry * (0.32 + Math.random() * 0.18),
        rot: a,
      });
    }
    const dropAngle = Math.random() * Math.PI * 2;
    const drop = {
      dx: Math.cos(dropAngle) * (rx * 1.25 + 4),
      dy: Math.sin(dropAngle) * (ry * 1.25 + 3),
      r: Math.max(2.6, baseRadius * (0.20 + Math.random() * 0.12)),
    };

    list.push({
      x: x + (Math.random() * 14 - 7),
      y: y + (Math.random() * 14 - 7),
      rx,
      ry,
      rot,
      lobes,
      drop,
    });
    if (list.length > maxPerRoom) {
      list.shift();
    }
    const cached = this._splatCanvasBySector.get(sectorId);
    if (cached) cached.dirty = true;
  }

  spawnShockwave(x, y, maxRadius, color) {
    this.shockwaves.push({
      x,
      y,
      radius: maxRadius * 0.25,
      maxRadius,
      life: 0.18,
      maxLife: 0.18,
      color,
    });
  }

  spawnDashGhost(x, y, spriteSize, aimAngle, lifeSec = 0.22, dashDirX = 0) {
    this.dashGhosts.push({
      x,
      y,
      w: spriteSize.w,
      h: spriteSize.h,
      aimAngle,
      dashDirX,
      life: lifeSec,
      maxLife: lifeSec,
    });
  }

  spawnFloatingText(x, y, text, color, lifeSec = 0.85) {
    this.floatingTexts.push({
      x,
      y,
      vy: -42,
      text,
      color,
      life: lifeSec,
      maxLife: lifeSec,
    });
  }

  update(dt) {
    for (const p of this.items) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.90;
      p.vy *= 0.90;
      p.life -= dt;
    }
    this.items = this.items.filter((p) => p.life > 0);

    for (const sw of this.shockwaves) {
      sw.life -= dt;
      const t = 1 - Math.max(0, sw.life / sw.maxLife);
      sw.radius = sw.maxRadius * (0.3 + 0.7 * t);
    }
    this.shockwaves = this.shockwaves.filter((sw) => sw.life > 0);

    for (const g of this.dashGhosts) {
      g.life -= dt;
    }
    this.dashGhosts = this.dashGhosts.filter((g) => g.life > 0);

    for (const ft of this.floatingTexts) {
      ft.y += ft.vy * dt;
      ft.vy *= 0.94;
      ft.life -= dt;
    }
    this.floatingTexts = this.floatingTexts.filter((ft) => ft.life > 0);
  }

  // Galettes de pâte verte épaisses dessinées SOUS les entités :
  // pré-composées sur 1 seul calque hors-écran par salle (1 seul drawImage/frame -> 60 FPS constant !)
  drawFloorSplats(ctx, sectorId, palette, splatImage = null, bounds = null) {
    const list = this.splatsBySector.get(sectorId);
    if (!list || list.length === 0) return;

    const w = bounds?.width ?? 1280;
    const h = bounds?.height ?? 720;
    const imgKey = splatImage ? 'png' : 'proc';

    if (typeof ctx.drawImage === 'function') {
      let cache = this._splatCanvasBySector.get(sectorId);
      if (!cache) {
        const off = createOffscreenCanvas(w, h);
        if (off) {
          cache = { canvas: off, ctx: off.getContext('2d'), dirty: true, imgKey: '' };
          this._splatCanvasBySector.set(sectorId, cache);
        }
      }

      if (cache) {
        if (cache.dirty || cache.imgKey !== imgKey) {
          cache.ctx.clearRect(0, 0, w, h);
          this._renderSplatList(cache.ctx, list, splatImage);
          cache.dirty = false;
          cache.imgKey = imgKey;
        }
        ctx.drawImage(cache.canvas, 0, 0);
        return;
      }
    }

    // Repli sans OffscreenCanvas (tests unitaires Node headless)
    this._renderSplatList(ctx, list, splatImage);
  }

  _renderSplatList(ctx, list, splatImage) {
    ctx.save();
    if (splatImage) {
      for (const s of list) {
        const size = Math.max(26, s.rx * 3.0);
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rot);
        ctx.globalAlpha = 0.28;
        ctx.fillStyle = '#000000';
        ctx.beginPath();
        ctx.ellipse(2, 3, size * 0.34, size * 0.28, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.86;
        ctx.drawImage(splatImage, -size * 0.5, -size * 0.5, size, size);
        ctx.restore();
      }
      ctx.restore();
      return;
    }

    for (const s of list) {
      // 1. Ombre portée épaisse sous la galette + lobes
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.beginPath();
      ctx.ellipse(s.x + 2.5, s.y + 3.5, s.rx * 1.03, s.ry * 1.02, s.rot, 0, Math.PI * 2);
      ctx.fill();
      for (const lb of s.lobes) {
        ctx.beginPath();
        ctx.ellipse(s.x + lb.dx + 2, s.y + lb.dy + 3, lb.rx, lb.ry, lb.rot, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Contour sombre net (épaisseur d'argile sur le sol métallique)
      ctx.fillStyle = '#0d1e12';
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, s.rx + 1.8, s.ry + 1.8, s.rot, 0, Math.PI * 2);
      ctx.fill();
      for (const lb of s.lobes) {
        ctx.beginPath();
        ctx.ellipse(s.x + lb.dx, s.y + lb.dy, lb.rx + 1.6, lb.ry + 1.6, lb.rot, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Bourrelet sombre inférieur de la pâte (vert profond mat)
      ctx.fillStyle = 'rgba(26, 60, 35, 0.92)';
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, s.rx, s.ry, s.rot, 0, Math.PI * 2);
      ctx.fill();
      for (const lb of s.lobes) {
        ctx.beginPath();
        ctx.ellipse(s.x + lb.dx, s.y + lb.dy, lb.rx, lb.ry, lb.rot, 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Corps principal de la galette légèrement décalé haut-gauche (reste plus sombre que les monstres)
      ctx.fillStyle = 'rgba(46, 102, 52, 0.86)';
      ctx.beginPath();
      ctx.ellipse(s.x - 1.1, s.y - 1.2, s.rx * 0.82, s.ry * 0.78, s.rot, 0, Math.PI * 2);
      ctx.fill();
      for (const lb of s.lobes) {
        ctx.beginPath();
        ctx.ellipse(s.x + lb.dx - 0.8, s.y + lb.dy - 0.8, lb.rx * 0.76, lb.ry * 0.74, lb.rot, 0, Math.PI * 2);
        ctx.fill();
      }

      // 5. Bosse mate de pâte sur le dessus (zéro brillance plastique)
      ctx.fillStyle = 'rgba(96, 158, 92, 0.56)';
      ctx.beginPath();
      ctx.ellipse(s.x - s.rx * 0.24, s.y - s.ry * 0.24, s.rx * 0.34, s.ry * 0.24, s.rot - 0.2, 0, Math.PI * 2);
      ctx.fill();

      // 6. Goutte d'argile détachée avec son propre contour sombre
      const dx = s.x + s.drop.dx;
      const dy = s.y + s.drop.dy;
      ctx.fillStyle = 'rgba(46, 102, 52, 0.88)';
      ctx.strokeStyle = '#0d1e12';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(dx, dy, s.drop.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  drawDashGhosts(ctx, palette) {
    for (const g of this.dashGhosts) {
      drawHeroDashGhost(ctx, g, palette);
    }
  }

  draw(ctx) {
    // Ondes de frappe mêlée / boss (anneau mat à double trait)
    for (const sw of this.shockwaves) {
      const alpha = Math.max(0, sw.life / sw.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha * 0.85;
      ctx.strokeStyle = '#11151d';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Boulettes de pâte à modeler mates épaisses
    for (const p of this.items) {
      const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
      ctx.beginPath();
      ctx.ellipse(p.x + 2, p.y + 3, p.rx, p.ry, p.rot, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = p.color;
      ctx.strokeStyle = '#12161e';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.rx, p.ry, p.rot, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Micro-point de relief mat haut-gauche
      ctx.fillStyle = 'rgba(255, 252, 245, 0.34)';
      ctx.beginPath();
      ctx.arc(p.x - p.rx * 0.28, p.y - p.ry * 0.28, Math.max(0.9, p.ry * 0.34), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Textes flottants de feedback
    for (const ft of this.floatingTexts) {
      const alpha = Math.max(0, Math.min(1, ft.life / ft.maxLife));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#11141b';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }

  clear() {
    this.items.length = 0;
    this.splatsBySector.clear();
    this._splatCanvasBySector.clear();
    this.shockwaves.length = 0;
    this.dashGhosts.length = 0;
    this.floatingTexts.length = 0;
  }
}
