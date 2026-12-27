// src/assets/assetLoader.js — Préchargement tolérant : bascule en fallback si un fichier manque

import { ASSET_REGISTRY } from './assetRegistry.js';

export class AssetLoader {
  constructor(config) {
    this.config = config;
    this.entries = new Map();
    this.stats = { loaded: 0, fallback: 0, total: 0 };
  }

  async loadAll() {
    const keys = Object.keys(ASSET_REGISTRY);
    this.stats = { loaded: 0, fallback: 0, total: keys.length };

    const tasks = keys.map((id) => this._loadOne(id, ASSET_REGISTRY[id]));
    await Promise.all(tasks);
    return this.stats;
  }

  _loadOne(id, meta) {
    return new Promise((resolve) => {
      const fullPath = `${this.config.assets.basePath}/${meta.path}`;
      const img = new Image();

      img.onload = () => {
        this.entries.set(id, {
          id,
          meta,
          image: img,
          ready: true,
          usingFallback: false,
        });
        this.stats.loaded += 1;
        resolve();
      };

      img.onerror = () => {
        if (this.config.assets.warnMissingAssets) {
          console.warn(`[Assets] Fichier absent (${fullPath}) -> fallback "${meta.fallback}"`);
        }
        this.entries.set(id, {
          id,
          meta,
          image: null,
          ready: false,
          usingFallback: true,
        });
        this.stats.fallback += 1;
        resolve();
      };

      img.src = fullPath;
    });
  }

  get(id) {
    return this.entries.get(id) ?? null;
  }
}
