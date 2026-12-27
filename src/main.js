// src/main.js — Point d'entrée ES module de The Substance

import { CONFIG } from './config.js';
import { AssetLoader } from './assets/assetLoader.js';
import { Game } from './core/game.js';

async function bootstrap() {
  const canvas = document.getElementById('game-canvas');
  if (!canvas) {
    throw new Error('Élément #game-canvas introuvable dans index.html');
  }

  canvas.width = CONFIG.canvas.width;
  canvas.height = CONFIG.canvas.height;

  const assetLoader = new AssetLoader(CONFIG);
  await assetLoader.loadAll();

  const game = new Game(canvas, CONFIG, assetLoader);
  game.start();
}

bootstrap().catch((err) => {
  console.error('[The Substance] Échec au démarrage :', err);
});
