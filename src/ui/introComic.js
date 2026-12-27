// src/ui/introComic.js — Bande dessinée animée 100 % VISUELLE (zéro texte, 1 animation dédiée par scène)
// Scène 1 : Labo malade (scientifique qui s'effondre sans sang sur le bureau, vaccins ratés)
// Scène 2 : Jardin de nuit (héros face à droite, chute lumineuse & crash intégré de l'œuf alien dans le cratère)
// Scène 3 : Analyse (scan virus rouge -> découverte de la guérison vert lumineux)
// Scène 4 : Départ en expédition spatiale (fusée argile en pleine poussée)
// Scène 5 : Embuscade du vaisseau alien ennemi (tirs plasma verts, secousses & alarme brèche)

import { pointInRect } from '../core/collision.js';
import { traceClaySlab } from '../render/clayPrimitives.js';

const SCENES = [
  { id: 'sick_world', assetA: 'intro_scene1_a', assetB: 'intro_scene1_b', transitionAt: 1.15, transitionDur: 0.45 },
  { id: 'garden_egg', assetA: 'intro_scene2_a', assetB: 'intro_scene2_b', transitionAt: 1.50, transitionDur: 0.22 },
  { id: 'analysis',   assetA: 'intro_scene3_a', assetB: 'intro_scene3_b', transitionAt: 1.15, transitionDur: 0.42 },
  { id: 'expedition', assetA: 'intro_scene4',   assetB: null,             transitionAt: 99,   transitionDur: 0 },
  { id: 'ambush',     assetA: 'intro_scene5',   assetB: null,             transitionAt: 99,   transitionDur: 0 },
];

export class IntroComic {
  constructor(config) {
    this.config = config;
    this.sceneIndex = 0;
    this.sceneTime = 0;
    this.fadeAlpha = 1;
    this.shakeTime = 0;
    this.shakeAmp = 0;
    this.impactFlash = 0;
    this.particles = [];
    this._stageFlag1 = false;
    this._stageFlag2 = false;
    this._ambushPulseTimer = 0;

    const w = config.canvas.width;
    const h = config.canvas.height;
    // Contrôles minimalistes purement iconiques (zéro texte)
    this.skipBtn = { x: w - 68, y: 18, w: 46, h: 40 };
    this.prevBtn = { x: 26, y: h - 66, w: 54, h: 44 };
    this.nextBtn = { x: w - 88, y: h - 66, w: 62, h: 44 };
  }

  reset(game) {
    this.sceneIndex = 0;
    this._enterScene(0, game);
  }

  _enterScene(idx, game) {
    this.sceneIndex = Math.max(0, Math.min(SCENES.length - 1, idx));
    this.sceneTime = 0;
    this.fadeAlpha = 1;
    this.shakeTime = 0;
    this.shakeAmp = 0;
    this.impactFlash = 0;
    this.particles = [];
    this._stageFlag1 = false;
    this._stageFlag2 = false;
    this._ambushPulseTimer = 0;

    const sc = SCENES[this.sceneIndex];
    if (sc.id === 'expedition') {
      game?.audio?.playEffect('launch_thruster');
    } else if (sc.id === 'ambush') {
      this.shakeTime = 0.55;
      this.shakeAmp = 9;
      this.impactFlash = 0.55;
      game?.audio?.playEffect('ship_ambush');
    } else {
      game?.audio?.playEffect('comic_next');
    }
  }

  getSceneCount() {
    return SCENES.length;
  }

  update(dt, game) {
    this.sceneTime += dt;
    if (this.fadeAlpha > 0) {
      this.fadeAlpha = Math.max(0, this.fadeAlpha - dt * 2.8);
    }
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
    }
    if (this.impactFlash > 0) {
      this.impactFlash = Math.max(0, this.impactFlash - dt * 1.9);
    }

    const sc = SCENES[this.sceneIndex];

    // Scène 1 : le scientifique s'effondre doucement sur son bureau à t = 1.15s
    if (sc.id === 'sick_world') {
      if (this.sceneTime >= sc.transitionAt && !this._stageFlag1) {
        this._stageFlag1 = true;
        game?.audio?.playEffect('scientist_slump');
      }
    }

    // Scène 2 : météorite verte lumineuse dans le ciel -> impact & cratère naturel (Frame 2B) à t = 1.50s
    if (sc.id === 'garden_egg') {
      const impactX = 885;
      const impactY = 550;
      if (this.sceneTime >= 0.45 && !this._stageFlag1) {
        this._stageFlag1 = true;
        game?.audio?.playEffect('egg_fall');
      }
      if (this.sceneTime >= 0.45 && this.sceneTime < sc.transitionAt) {
        const t = (this.sceneTime - 0.45) / (sc.transitionAt - 0.45);
        const mx = 1210 + (impactX - 1210) * t;
        const my = 56 + (impactY - 56) * (t * t * 0.72 + t * 0.28);
        for (let i = 0; i < 3; i++) {
          this.particles.push({
            x: mx + (Math.random() * 14 - 7),
            y: my + (Math.random() * 14 - 7),
            vx: 40 + Math.random() * 60,
            vy: -38 - Math.random() * 55,
            r: 3 + Math.random() * 5.2,
            life: 0.42 + Math.random() * 0.25,
            maxLife: 0.68,
            color: i === 0 ? '#dcff9c' : '#58f05c',
          });
        }
      }
      if (this.sceneTime >= sc.transitionAt && !this._stageFlag2) {
        this._stageFlag2 = true;
        this.shakeTime = 0.62;
        this.shakeAmp = 12;
        this.impactFlash = 0.92;
        game?.audio?.playEffect('egg_crash');
        for (let i = 0; i < 30; i++) {
          const ang = -Math.PI * Math.random();
          const spd = 85 + Math.random() * 290;
          this.particles.push({
            x: impactX + (Math.random() * 24 - 12),
            y: impactY + (Math.random() * 14 - 7),
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 65,
            gravity: 340,
            r: 2.8 + Math.random() * 6.2,
            life: 0.65 + Math.random() * 0.55,
            maxLife: 1.2,
            color: i % 3 === 0 ? '#e0ff9e' : (i % 3 === 1 ? '#64f05c' : '#263f32'),
          });
        }
      }
      // Spores lumineuses montant du cratère après le crash
      if (this._stageFlag2 && Math.random() < dt * 16) {
        this.particles.push({
          x: impactX + (Math.random() * 120 - 60),
          y: impactY + (Math.random() * 24 - 12),
          vx: (Math.random() - 0.5) * 28,
          vy: -28 - Math.random() * 44,
          r: 2.2 + Math.random() * 3.8,
          life: 1.1 + Math.random() * 0.8,
          maxLife: 1.9,
          color: '#b4ff7d',
        });
      }
    }

    // Scène 3 : bascule du scan virus rouge vers la découverte de la guérison verte lumineuse
    if (sc.id === 'analysis') {
      if (this.sceneTime >= sc.transitionAt && !this._stageFlag1) {
        this._stageFlag1 = true;
        this.impactFlash = 0.42;
        game?.audio?.playEffect('cure_chime');
        for (let i = 0; i < 18; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 40 + Math.random() * 120;
          this.particles.push({
            x: 615 + (Math.random() * 40 - 20),
            y: 330 + (Math.random() * 40 - 20),
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 35,
            r: 2.6 + Math.random() * 4.2,
            life: 0.75 + Math.random() * 0.55,
            maxLife: 1.3,
            color: i % 2 === 0 ? '#c8ff99' : '#64f062',
          });
        }
      }
      if (this._stageFlag1 && Math.random() < dt * 14) {
        this.particles.push({
          x: 560 + (Math.random() * 340 - 120),
          y: 420 + (Math.random() * 110 - 55),
          vx: (Math.random() - 0.5) * 20,
          vy: -24 - Math.random() * 36,
          r: 2.2 + Math.random() * 3.6,
          life: 1.0 + Math.random() * 0.7,
          maxLife: 1.7,
          color: '#a8ff82',
        });
      }
    }

    // Scène 4 : propulsion continue de la fusée argile vers le secteur vert alien
    if (sc.id === 'expedition') {
      if (Math.random() < dt * 28) {
        this.particles.push({
          x: 345 + (Math.random() * 72 - 36),
          y: 505 + (Math.random() * 45 - 22),
          vx: -105 - Math.random() * 95,
          vy: 82 + Math.random() * 88,
          r: 3.5 + Math.random() * 6.5,
          life: 0.48 + Math.random() * 0.35,
          maxLife: 0.85,
          color: Math.random() > 0.38 ? '#8ce0ff' : '#fff2be',
        });
      }
    }

    // Scène 5 : secousses d'impact & étincelles de bataille spatiale
    if (sc.id === 'ambush') {
      this._ambushPulseTimer += dt;
      if (this._ambushPulseTimer > 1.65) {
        this._ambushPulseTimer = 0;
        this.shakeTime = 0.28;
        this.shakeAmp = 6.5;
        this.impactFlash = 0.28;
      }
      if (Math.random() < dt * 26) {
        this.particles.push({
          x: 455 + (Math.random() * 260 - 130),
          y: 385 + (Math.random() * 170 - 85),
          vx: (Math.random() - 0.5) * 230,
          vy: (Math.random() - 0.5) * 190,
          r: 2.2 + Math.random() * 4.5,
          life: 0.36 + Math.random() * 0.32,
          maxLife: 0.68,
          color: Math.random() > 0.45 ? '#9eff6e' : '#ff9f47',
        });
      }
    }

    for (const pt of this.particles) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.gravity) pt.vy += pt.gravity * dt;
      pt.life -= dt;
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);
  }

  handleInput(game) {
    const mouse = game.input.mouse;
    const keys = game.input.keysJustPressed;

    const skipRequested =
      game.input.wasActionPressed('pause') ||
      (mouse.leftJustPressed && pointInRect(mouse.screenX, mouse.screenY, this.skipBtn));
    if (skipRequested) {
      game.hasSeenIntro = true;
      game.startNewRun();
      return;
    }

    if (mouse.leftJustPressed) {
      const pipIndex = this._getClickedPipIndex(mouse.screenX, mouse.screenY);
      if (pipIndex !== -1 && pipIndex !== this.sceneIndex) {
        this._enterScene(pipIndex, game);
        return;
      }
    }

    const prevRequested =
      keys.has('ArrowLeft') ||
      (this.sceneIndex > 0 && mouse.leftJustPressed && pointInRect(mouse.screenX, mouse.screenY, this.prevBtn));
    if (prevRequested && this.sceneIndex > 0) {
      this._enterScene(this.sceneIndex - 1, game);
      return;
    }

    const nextRequested =
      game.input.wasActionPressed('confirm') ||
      keys.has('Space') ||
      keys.has('ArrowRight') ||
      (mouse.leftJustPressed && (
        pointInRect(mouse.screenX, mouse.screenY, this.nextBtn) ||
        (!pointInRect(mouse.screenX, mouse.screenY, this.prevBtn) && !pointInRect(mouse.screenX, mouse.screenY, this.skipBtn))
      ));

    if (nextRequested) {
      const sc = SCENES[this.sceneIndex];
      // Si l'animation clé de la scène (effondrement / chute œuf / découverte antidote) n'a pas encore eu lieu, le clic l'avance d'un coup !
      if (sc.assetB && this.sceneTime < sc.transitionAt - 0.04) {
        this.sceneTime = sc.transitionAt;
        return;
      }
      if (this.sceneIndex < SCENES.length - 1) {
        this._enterScene(this.sceneIndex + 1, game);
      } else {
        game.hasSeenIntro = true;
        game.startNewRunWithTransition();
      }
    }
  }

  _getClickedPipIndex(mx, my) {
    const w = this.config.canvas.width;
    const totalW = (SCENES.length - 1) * 34;
    const startX = w * 0.5 - totalW * 0.5;
    const py = 36;
    for (let i = 0; i < SCENES.length; i++) {
      const px = startX + i * 34;
      if (Math.hypot(mx - px, my - py) <= 14) return i;
    }
    return -1;
  }

  draw(ctx, game) {
    const { width: w, height: h } = this.config.canvas;
    const sc = SCENES[this.sceneIndex];

    ctx.save();
    ctx.fillStyle = '#060b16';
    ctx.fillRect(0, 0, w, h);

    // Grande case BD cinématique plein écran (marges fines élégantes, zéro bloc de texte)
    const panel = { x: 20, y: 20, w: w - 40, h: h - 40 };

    let sx = 0;
    let sy = 0;
    if (this.shakeTime > 0) {
      const power = this.shakeAmp * Math.min(1, this.shakeTime * 2.2);
      sx = Math.sin(this.sceneTime * 68) * power;
      sy = Math.cos(this.sceneTime * 54) * power * 0.8;
    } else if (sc.id === 'expedition') {
      // Micro-vibration continue des réacteurs au décollage
      sx = Math.sin(this.sceneTime * 42) * 1.6;
      sy = Math.cos(this.sceneTime * 37) * 1.4;
    }

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(panel.x, panel.y, panel.w, panel.h, 16);
    ctx.clip();

    // Mouvement de caméra adapté à chaque scène
    const zoom = sc.id === 'expedition'
      ? 1.04 + Math.min(0.07, this.sceneTime * 0.015)
      : (1.015 + Math.min(0.045, this.sceneTime * 0.0075));
    const panX = sc.id === 'expedition' ? Math.min(24, this.sceneTime * 6.0) : 0;
    const panY = sc.id === 'expedition' ? -Math.min(18, this.sceneTime * 4.5) : 0;

    ctx.save();
    ctx.translate(panel.x + panel.w * 0.5 + sx + panX, panel.y + panel.h * 0.5 + sy + panY);
    ctx.scale(zoom, zoom);

    const entryA = game.assetLoader?.get(sc.assetA);
    const entryB = sc.assetB ? game.assetLoader?.get(sc.assetB) : null;
    const hasA = Boolean(entryA && entryA.ready && entryA.image);
    const hasB = Boolean(entryB && entryB.ready && entryB.image);

    // Fondu stop-motion propre entre Frame A et Frame B
    let blendB = 0;
    if (sc.assetB && this.sceneTime >= sc.transitionAt) {
      blendB = sc.transitionDur > 0
        ? Math.min(1, (this.sceneTime - sc.transitionAt) / sc.transitionDur)
        : 1;
    }

    if (hasA) {
      if (blendB < 1) {
        ctx.drawImage(entryA.image, -panel.w * 0.5, -panel.h * 0.5, panel.w, panel.h);
      }
      if (hasB && blendB > 0) {
        ctx.save();
        ctx.globalAlpha = blendB;
        ctx.drawImage(entryB.image, -panel.w * 0.5, -panel.h * 0.5, panel.w, panel.h);
        ctx.restore();
      }
    } else {
      this._drawProceduralFallback(ctx, sc.id, panel.w, panel.h);
    }
    ctx.restore();

    // Animation dédiée par scène (100 % visuelle, zéro texte !)
    this._drawSceneLiveEffects(ctx, sc, panel, sx, sy);

    // Particules lumineuses
    for (const pt of this.particles) {
      const alpha = Math.max(0, Math.min(1, pt.life / pt.maxLife));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x + sx, pt.y + sy, pt.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Flash lumineux d'impact ou de découverte
    if (this.impactFlash > 0) {
      ctx.fillStyle = `rgba(182, 255, 130, ${this.impactFlash * 0.72})`;
      ctx.fillRect(panel.x, panel.y, panel.w, panel.h);
    }

    // Vignette nuit bleue douce
    if (typeof ctx.createRadialGradient === 'function') {
      const vig = ctx.createRadialGradient(
        w * 0.5, h * 0.5, panel.h * 0.38,
        w * 0.5, h * 0.5, panel.w * 0.65,
      );
      vig.addColorStop(0, 'rgba(6, 14, 30, 0)');
      vig.addColorStop(1, 'rgba(4, 10, 24, 0.45)');
      ctx.fillStyle = vig;
      ctx.fillRect(panel.x, panel.y, panel.w, panel.h);
    }

    // Fondu d'entrée entre deux planches
    if (this.fadeAlpha > 0) {
      ctx.fillStyle = `rgba(6, 11, 22, ${this.fadeAlpha})`;
      ctx.fillRect(panel.x, panel.y, panel.w, panel.h);
    }

    ctx.restore(); // Fin clip case BD

    // Cadre BD épais sculpté
    ctx.strokeStyle = '#253752';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(panel.x, panel.y, panel.w, panel.h, 16);
    ctx.stroke();

    // Pastilles visuelles 1..5 en haut-centre + icônes ✕ / ◀ / ▶ (zéro texte)
    this._drawPagePips(ctx, w);
    this._drawIconButton(ctx, this.skipBtn, '✕', 'rgba(16, 25, 42, 0.84)', '#7d9ac0', game.input.mouse);

    if (this.sceneIndex > 0) {
      this._drawIconButton(ctx, this.prevBtn, '◀', 'rgba(16, 25, 42, 0.86)', '#a8c6e8', game.input.mouse);
    }

    const isLast = this.sceneIndex === SCENES.length - 1;
    this._drawIconButton(
      ctx,
      this.nextBtn,
      isLast ? '▶▶' : '▶',
      isLast ? 'rgba(54, 152, 62, 0.94)' : 'rgba(26, 62, 96, 0.90)',
      isLast ? '#b8ff85' : '#85c8f2',
      game.input.mouse,
    );

    ctx.restore();
  }

  _drawSceneLiveEffects(ctx, sc, panel, sx, sy) {
    if (sc.id === 'sick_world') {
      // Pluie nocturne bleue animée + halo rouge médical qui s'intensifie quand le scientifique s'effondre
      ctx.save();
      ctx.strokeStyle = 'rgba(142, 188, 245, 0.24)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 40; i++) {
        const rx = panel.x + ((i * 97 + this.sceneTime * 95) % panel.w);
        const ry = panel.y + ((i * 63 + this.sceneTime * 440) % panel.h);
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 5, ry + 20);
        ctx.stroke();
      }
      const redIntensity = this._stageFlag1 ? 0.11 : 0.05;
      const pulse = redIntensity + 0.05 * Math.sin(this.sceneTime * 4.5);
      ctx.fillStyle = `rgba(225, 52, 52, ${pulse})`;
      ctx.fillRect(panel.x, panel.y, panel.w, panel.h);
      ctx.restore();
    } else if (sc.id === 'garden_egg') {
      ctx.save();
      // Étoiles scintillantes dans la nuit bleue
      for (let i = 0; i < 20; i++) {
        const starX = panel.x + 260 + ((i * 173) % (panel.w - 300));
        const starY = panel.y + 30 + ((i * 59) % 240);
        const tw = 0.3 + 0.7 * Math.abs(Math.sin(this.sceneTime * 2.6 + i));
        ctx.fillStyle = `rgba(220, 240, 255, ${tw * 0.85})`;
        ctx.beginPath();
        ctx.arc(starX, starY, (i % 3 === 0) ? 2.2 : 1.3, 0, Math.PI * 2);
        ctx.fill();
      }

      const impactX = 885 + sx;
      const impactY = 550 + sy;

      // Phase vol (0.45s -> 1.50s) : traînée lumineuse & boule de feu verte qui tombe droit dans le jardin
      if (this.sceneTime >= 0.45 && this.sceneTime < sc.transitionAt) {
        const t = (this.sceneTime - 0.45) / (sc.transitionAt - 0.45);
        const mx = 1210 + (885 - 1210) * t + sx;
        const my = 56 + (550 - 56) * (t * t * 0.72 + t * 0.28) + sy;

        if (typeof ctx.createLinearGradient === 'function') {
          const tail = ctx.createLinearGradient(mx, my, mx + 240, my - 270);
          tail.addColorStop(0, 'rgba(218, 255, 160, 0.96)');
          tail.addColorStop(0.28, 'rgba(92, 245, 96, 0.62)');
          tail.addColorStop(1, 'rgba(40, 190, 75, 0)');
          ctx.strokeStyle = tail;
        } else {
          ctx.strokeStyle = 'rgba(130, 255, 118, 0.75)';
        }
        ctx.lineWidth = 28 + t * 22;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(mx, my);
        ctx.lineTo(mx + 240, my - 270);
        ctx.stroke();

        // Halo lumineux + noyau météorite ardent (se fond naturellement dans Frame 2B au moment du flash!)
        if (typeof ctx.createRadialGradient === 'function') {
          const glow = ctx.createRadialGradient(mx, my, 4, mx, my, 64 + t * 24);
          glow.addColorStop(0, 'rgba(235, 255, 200, 0.98)');
          glow.addColorStop(0.35, 'rgba(110, 250, 102, 0.68)');
          glow.addColorStop(1, 'rgba(45, 190, 68, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(mx, my, 64 + t * 24, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#eaffc4';
        ctx.beginPath();
        ctx.arc(mx, my, 12 + t * 9, 0, Math.PI * 2);
        ctx.fill();
      } else if (this.sceneTime >= sc.transitionAt) {
        // Phase post-impact sur Frame 2B : onde de choc + respiration verte lumineuse du vrai cratère !
        const postT = this.sceneTime - sc.transitionAt;
        if (postT < 0.75) {
          const r = 36 + postT * 310;
          ctx.strokeStyle = `rgba(196, 255, 138, ${(1 - postT / 0.75) * 0.85})`;
          ctx.lineWidth = 6 * (1 - postT / 0.75) + 1;
          ctx.beginPath();
          ctx.ellipse(impactX, impactY + 8, r, r * 0.42, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        if (typeof ctx.createRadialGradient === 'function') {
          const pulse = 0.88 + 0.16 * Math.sin(postT * 3.8);
          const craterGlow = ctx.createRadialGradient(impactX, impactY, 15, impactX, impactY, 210 * pulse);
          craterGlow.addColorStop(0, 'rgba(176, 255, 120, 0.28)');
          craterGlow.addColorStop(0.5, 'rgba(72, 232, 92, 0.12)');
          craterGlow.addColorStop(1, 'rgba(20, 140, 58, 0)');
          ctx.fillStyle = craterGlow;
          ctx.beginPath();
          ctx.arc(impactX, impactY, 210 * pulse, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    } else if (sc.id === 'analysis') {
      ctx.save();
      if (this.sceneTime < sc.transitionAt) {
        // Ligne de scan lumineuse balayant l'écran d'analyse avant le résultat
        const scanT = (this.sceneTime % 0.85) / 0.85;
        const scanY = panel.y + 110 + scanT * 210;
        ctx.strokeStyle = 'rgba(148, 255, 128, 0.52)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(panel.x + panel.w * 0.60, scanY);
        ctx.lineTo(panel.x + panel.w * 0.94, scanY);
        ctx.stroke();
      } else if (typeof ctx.createRadialGradient === 'function') {
        // Halo émeraude radiant après découverte du remède
        const pulse = 0.86 + 0.18 * Math.sin(this.sceneTime * 4.0);
        const glow = ctx.createRadialGradient(panel.x + panel.w * 0.49, panel.y + panel.h * 0.44, 14, panel.x + panel.w * 0.49, panel.y + panel.h * 0.44, 240 * pulse);
        glow.addColorStop(0, 'rgba(180, 255, 128, 0.32)');
        glow.addColorStop(0.5, 'rgba(74, 232, 96, 0.12)');
        glow.addColorStop(1, 'rgba(30, 160, 68, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(panel.x, panel.y, panel.w, panel.h);
      }
      ctx.restore();
    } else if (sc.id === 'expedition') {
      // Étoiles filantes de vitesse + halo vibrant des tuyères + pulsation de la nébuleuse verte au loin
      ctx.save();
      ctx.strokeStyle = 'rgba(196, 232, 255, 0.48)';
      ctx.lineWidth = 1.8;
      for (let i = 0; i < 22; i++) {
        const sxPos = panel.x + ((i * 137 - this.sceneTime * 230) % panel.w + panel.w) % panel.w;
        const syPos = panel.y + ((i * 89 + this.sceneTime * 165) % panel.h);
        ctx.beginPath();
        ctx.moveTo(sxPos, syPos);
        ctx.lineTo(sxPos + 20, syPos - 14);
        ctx.stroke();
      }
      if (typeof ctx.createRadialGradient === 'function') {
        const nebPulse = 0.85 + 0.20 * Math.sin(this.sceneTime * 3.4);
        const neb = ctx.createRadialGradient(panel.x + panel.w * 0.84, panel.y + panel.h * 0.22, 12, panel.x + panel.w * 0.84, panel.y + panel.h * 0.22, 210 * nebPulse);
        neb.addColorStop(0, 'rgba(164, 255, 118, 0.28)');
        neb.addColorStop(1, 'rgba(40, 180, 75, 0)');
        ctx.fillStyle = neb;
        ctx.fillRect(panel.x, panel.y, panel.w, panel.h);
      }
      ctx.restore();
    } else if (sc.id === 'ambush') {
      // Pulsation lumineuse calée sur les 2 vrais canons et les 2 impacts de l'illustration (zéro trait droit artificiel) + alarme rouge
      ctx.save();
      const alarm = 0.14 + 0.18 * Math.abs(Math.sin(this.sceneTime * 5.6));
      ctx.strokeStyle = `rgba(255, 64, 64, ${alarm * 2.0})`;
      ctx.lineWidth = 18;
      ctx.strokeRect(panel.x + 4, panel.y + 4, panel.w - 8, panel.h - 8);

      if (typeof ctx.createRadialGradient === 'function') {
        const flickerA = 0.72 + 0.28 * Math.abs(Math.sin(this.sceneTime * 11));
        const flickerB = 0.72 + 0.28 * Math.abs(Math.cos(this.sceneTime * 9.5));

        // Halos pulsants sur les 2 vrais canons du vaisseau alien
        const cannons = [
          [panel.x + panel.w * 0.55 + sx, panel.y + panel.h * 0.15 + sy, 95 * flickerA],
          [panel.x + panel.w * 0.79 + sx, panel.y + panel.h * 0.36 + sy, 105 * flickerB],
        ];
        for (const [cx, cy, r] of cannons) {
          const g = ctx.createRadialGradient(cx, cy, 8, cx, cy, r);
          g.addColorStop(0, 'rgba(220, 255, 165, 0.42)');
          g.addColorStop(0.5, 'rgba(110, 245, 95, 0.18)');
          g.addColorStop(1, 'rgba(40, 180, 65, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.fill();
        }

        // Halos chauds + verts pulsants sur les 2 vrais impacts de la coque du héros
        const hits = [
          [panel.x + panel.w * 0.21 + sx, panel.y + panel.h * 0.44 + sy, 115 * flickerB],
          [panel.x + panel.w * 0.42 + sx, panel.y + panel.h * 0.69 + sy, 120 * flickerA],
        ];
        for (const [hx, hy, r] of hits) {
          const g = ctx.createRadialGradient(hx, hy, 10, hx, hy, r);
          g.addColorStop(0, 'rgba(255, 224, 130, 0.40)');
          g.addColorStop(0.45, 'rgba(148, 255, 104, 0.18)');
          g.addColorStop(1, 'rgba(255, 90, 40, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(hx, hy, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  _drawProceduralFallback(ctx, sceneId, w, h) {
    ctx.fillStyle = '#0c1a36';
    ctx.fillRect(-w * 0.5, -h * 0.5, w, h);
    if (sceneId !== 'sick_world') {
      ctx.fillStyle = 'rgba(116, 245, 108, 0.22)';
      ctx.beginPath();
      ctx.arc(0, 0, 170, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawPagePips(ctx, w) {
    const totalW = (SCENES.length - 1) * 34;
    const startX = w * 0.5 - totalW * 0.5;
    const py = 38;

    // Capsule sombre semi-transparente derrière les 5 pastilles
    ctx.fillStyle = 'rgba(7, 13, 26, 0.62)';
    ctx.beginPath();
    ctx.roundRect(startX - 20, py - 14, totalW + 40, 28, 14);
    ctx.fill();

    for (let i = 0; i < SCENES.length; i++) {
      const px = startX + i * 34;
      const active = i === this.sceneIndex;
      const done = i < this.sceneIndex;
      ctx.fillStyle = active ? '#b4ff82' : (done ? '#4da852' : '#2d415f');
      ctx.strokeStyle = active ? '#ffffff' : '#0a1220';
      ctx.lineWidth = active ? 2.4 : 1.5;
      ctx.beginPath();
      ctx.arc(px, py, active ? 7.2 : 5.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  _drawIconButton(ctx, rect, icon, fillColor, borderColor, mouse) {
    const hovered = pointInRect(mouse.screenX, mouse.screenY, rect);
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
    traceClaySlab(ctx, rect.x + 2, rect.y + 3, rect.w, rect.h, 11, 41, 0.5);
    ctx.fill();

    ctx.fillStyle = fillColor;
    ctx.strokeStyle = hovered ? '#ffffff' : borderColor;
    ctx.lineWidth = hovered ? 3 : 2.2;
    traceClaySlab(ctx, rect.x, rect.y, rect.w, rect.h, 11, 41, 0.5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f4f9ff';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(icon, rect.x + rect.w * 0.5, rect.y + rect.h * 0.5 + 6);
    ctx.restore();
  }
}
