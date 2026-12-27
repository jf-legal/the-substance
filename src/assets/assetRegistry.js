// src/assets/assetRegistry.js — Pipeline centralisé des assets PNG / sprite-sheets (pâte à modeler / stop-motion)
// Tous les fichiers sont facultatifs : si un PNG manque, le fallback géométrique pâte à modeler prend le relais à 100 %.

export const ASSET_REGISTRY = {
  // --- Héros Variation B 3/4 sans arme (marche face/dos + idle + clé séparée, zéro superposition) ---
  hero_front_idle: {
    path: 'sprites/player/hero_front_idle.png',
    frames: 1,
    frameSize: { w: 112, h: 112 },
    fallback: 'player_variation_b_clay',
  },
  hero_front_walk1: {
    path: 'sprites/player/hero_front_walk1.png',
    frames: 1,
    frameSize: { w: 112, h: 112 },
    fallback: 'player_variation_b_clay',
  },
  hero_front_walk2: {
    path: 'sprites/player/hero_front_walk2.png',
    frames: 1,
    frameSize: { w: 112, h: 112 },
    fallback: 'player_variation_b_clay',
  },
  hero_back_walk1: {
    path: 'sprites/player/hero_back_walk1.png',
    frames: 1,
    frameSize: { w: 112, h: 112 },
    fallback: 'player_variation_b_clay',
  },
  hero_back_walk2: {
    path: 'sprites/player/hero_back_walk2.png',
    frames: 1,
    frameSize: { w: 112, h: 112 },
    fallback: 'player_variation_b_clay',
  },
  weapon_wrench: {
    path: 'sprites/weapons/wrench_clay.png',
    frames: 1,
    frameSize: { w: 80, h: 40 },
    fallback: 'wrench_clay',
  },
  weapon_plasma_pistol: {
    path: 'sprites/weapons/plasma_pistol_clay.png',
    frames: 1,
    frameSize: { w: 80, h: 48 },
    fallback: 'ranged_clay',
  },
  weapon_pulse_rifle: {
    path: 'sprites/weapons/pulse_rifle_clay.png',
    frames: 1,
    frameSize: { w: 96, h: 44 },
    fallback: 'ranged_clay',
  },
  weapon_scatter_blaster: {
    path: 'sprites/weapons/scatter_blaster_clay.png',
    frames: 1,
    frameSize: { w: 88, h: 48 },
    fallback: 'ranged_clay',
  },
  weapon_heavy_rail: {
    path: 'sprites/weapons/heavy_rail_clay.png',
    frames: 1,
    frameSize: { w: 100, h: 48 },
    fallback: 'ranged_clay',
  },
  player_idle: {
    path: 'sprites/player/hero_idle_sheet.png',
    frames: 4,
    frameSize: { w: 64, h: 64 },
    fallback: 'player_variation_b_clay',
  },
  player_walk: {
    path: 'sprites/player/hero_walk_sheet.png',
    frames: 4,
    frameSize: { w: 64, h: 64 },
    fallback: 'player_variation_b_clay',
  },
  player_dash: {
    path: 'sprites/player/hero_dash_sheet.png',
    frames: 2,
    frameSize: { w: 64, h: 64 },
    fallback: 'player_variation_b_clay',
  },
  player_wrench: {
    path: 'sprites/player/hero_wrench_sheet.png',
    frames: 4,
    frameSize: { w: 64, h: 64 },
    fallback: 'player_variation_b_clay',
  },
  player: {
    path: 'sprites/player/hero_front_idle.png',
    frames: 1,
    frameSize: { w: 112, h: 112 },
    fallback: 'player_variation_b_clay',
  },
  enemy_crawler: {
    path: 'sprites/enemies/crawler_sheet.png',
    frames: 1,
    frameSize: { w: 112, h: 112 },
    fallback: 'enemy_crawler_clay',
  },
  enemy_crawler_walk2: {
    path: 'sprites/enemies/crawler_walk2.png',
    frames: 1,
    frameSize: { w: 112, h: 112 },
    fallback: 'enemy_crawler_clay',
  },
  enemy_spitter: {
    path: 'sprites/enemies/spitter_sheet.png',
    frames: 1,
    frameSize: { w: 124, h: 124 },
    fallback: 'enemy_spitter_clay',
  },
  enemy_spitter_walk2: {
    path: 'sprites/enemies/spitter_walk2.png',
    frames: 1,
    frameSize: { w: 124, h: 124 },
    fallback: 'enemy_spitter_clay',
  },

  // --- Boss par palier de difficulté ---
  boss_tier1: {
    path: 'sprites/bosses/boss_tier1_sheet.png',
    frames: 1,
    frameSize: { w: 224, h: 224 },
    fallback: 'boss_clay',
  },
  boss_tier1_strike: {
    path: 'sprites/bosses/boss_tier1_strike.png',
    frames: 1,
    frameSize: { w: 256, h: 224 },
    fallback: 'boss_clay',
  },
  boss_tier2: {
    path: 'sprites/bosses/boss_tier2_sheet.png',
    frames: 1,
    frameSize: { w: 256, h: 256 },
    fallback: 'boss_clay',
  },
  boss_tier2_strike: {
    path: 'sprites/bosses/boss_tier2_strike.png',
    frames: 1,
    frameSize: { w: 288, h: 224 },
    fallback: 'boss_clay',
  },
  boss_tier3: {
    path: 'sprites/bosses/boss_tier3_sheet.png',
    frames: 1,
    frameSize: { w: 288, h: 288 },
    fallback: 'boss_clay',
  },
  boss_tier3_strike: {
    path: 'sprites/bosses/boss_tier3_strike.png',
    frames: 1,
    frameSize: { w: 288, h: 256 },
    fallback: 'boss_clay',
  },
  boss_tier3_laser: {
    path: 'sprites/bosses/boss_tier3_laser.png',
    frames: 1,
    frameSize: { w: 288, h: 288 },
    fallback: 'boss_clay',
  },
  boss_alien: {
    path: 'sprites/bosses/boss_sheet.png',
    frames: 1,
    frameSize: { w: 256, h: 256 },
    fallback: 'boss_clay',
  },

  // --- Piliers, Portes, Brèches, Coffres & Consoles ---
  prop_pillar: {
    path: 'sprites/props/pillar_clay.png',
    frames: 1,
    frameSize: { w: 104, h: 208 },
    fallback: 'wall_clay',
  },
  door_locked_red: {
    path: 'sprites/props/door_locked_red.png',
    frames: 1,
    frameSize: { w: 192, h: 74 },
    fallback: 'door_clay',
  },
  breach_open: {
    path: 'sprites/props/breach_open.png',
    frames: 1,
    frameSize: { w: 192, h: 192 },
    fallback: 'breach_clay',
  },
  breach_sealed: {
    path: 'sprites/props/breach_sealed.png',
    frames: 1,
    frameSize: { w: 152, h: 152 },
    fallback: 'breach_sealed_clay',
  },
  chest_closed: {
    path: 'sprites/props/chest_closed.png',
    frames: 1,
    frameSize: { w: 112, h: 88 },
    fallback: 'chest_clay',
  },
  chest_rare: {
    path: 'sprites/props/chest_rare.png',
    frames: 1,
    frameSize: { w: 112, h: 88 },
    fallback: 'chest_clay',
  },
  chest_open: {
    path: 'sprites/props/chest_open.png',
    frames: 1,
    frameSize: { w: 112, h: 88 },
    fallback: 'chest_open_clay',
  },
  // --- PNJ Donneurs de Quêtes (UNIT-8, GLORP, BEEP-O2) & Trappes cachées ---
  npc_unit8: {
    path: 'sprites/npcs/npc_unit8.png',
    frames: 1,
    frameSize: { w: 128, h: 128 },
    fallback: 'npc_clay',
  },
  npc_glorp: {
    path: 'sprites/npcs/npc_glorp.png',
    frames: 1,
    frameSize: { w: 128, h: 128 },
    fallback: 'npc_clay',
  },
  npc_beep_o2: {
    path: 'sprites/npcs/npc_beep_o2.png',
    frames: 1,
    frameSize: { w: 128, h: 128 },
    fallback: 'npc_clay',
  },
  hatch_closed: {
    path: 'sprites/props/hatch_closed.png',
    frames: 1,
    frameSize: { w: 112, h: 112 },
    fallback: 'hatch_clay',
  },
  hatch_open: {
    path: 'sprites/props/hatch_open.png',
    frames: 1,
    frameSize: { w: 128, h: 128 },
    fallback: 'hatch_clay',
  },
  lab_console: {
    path: 'sprites/props/lab_console.png',
    frames: 1,
    frameSize: { w: 240, h: 180 },
    fallback: 'lab_console_clay',
  },
  command_console: {
    path: 'sprites/props/command_console.png',
    frames: 1,
    frameSize: { w: 280, h: 200 },
    fallback: 'command_console_clay',
  },

  // --- Fioles, Éclaboussures, Pickups & HUD ---
  pickup_vial: {
    path: 'sprites/fx/vial_green_clay.png',
    frames: 1,
    frameSize: { w: 84, h: 84 },
    fallback: 'vial_clay',
  },
  fx_splat_green: {
    path: 'sprites/fx/splat_green_clay.png',
    frames: 1,
    frameSize: { w: 128, h: 128 },
    fallback: 'splat_clay',
  },
  ui_hud_plaque: {
    path: 'ui/hud_plaque_clay.png',
    frames: 1,
    frameSize: { w: 532, h: 196 },
    fallback: 'hud_panel_clay',
  },
  ui_menu_bg: {
    path: 'ui/menu_bg_clay.png',
    frames: 1,
    frameSize: { w: 1280, h: 720 },
    fallback: 'menu_bg_procedural',
  },

  // --- Bande dessinée animée d'introduction (5 scènes nocturnes sans texte, stop-motion 2 temps) ---
  intro_scene1_a: {
    path: 'intro/scene1_a.jpg',
    frames: 1,
    frameSize: { w: 1280, h: 720 },
    fallback: 'intro_procedural',
  },
  intro_scene1_b: {
    path: 'intro/scene1_b.jpg',
    frames: 1,
    frameSize: { w: 1280, h: 720 },
    fallback: 'intro_procedural',
  },
  intro_scene2_a: {
    path: 'intro/scene2_a.jpg',
    frames: 1,
    frameSize: { w: 1280, h: 720 },
    fallback: 'intro_procedural',
  },
  intro_scene2_b: {
    path: 'intro/scene2_b.jpg',
    frames: 1,
    frameSize: { w: 1280, h: 720 },
    fallback: 'intro_procedural',
  },
  intro_scene3_a: {
    path: 'intro/scene3_a.jpg',
    frames: 1,
    frameSize: { w: 1280, h: 720 },
    fallback: 'intro_procedural',
  },
  intro_scene3_b: {
    path: 'intro/scene3_b.jpg',
    frames: 1,
    frameSize: { w: 1280, h: 720 },
    fallback: 'intro_procedural',
  },
  intro_scene4: {
    path: 'intro/scene4_expedition.jpg',
    frames: 1,
    frameSize: { w: 1280, h: 720 },
    fallback: 'intro_procedural',
  },
  intro_scene5: {
    path: 'intro/scene5_ambush.jpg',
    frames: 1,
    frameSize: { w: 1280, h: 720 },
    fallback: 'intro_procedural',
  },
  pickup_upgrade: {
    path: 'sprites/props/upgrade_module.png',
    frames: 2,
    frameSize: { w: 36, h: 36 },
    fallback: 'upgrade_clay',
  },
  pickup_ranged: {
    path: 'sprites/props/weapon_pickup.png',
    frames: 1,
    frameSize: { w: 40, h: 28 },
    fallback: 'ranged_clay',
  },

  // --- Sols & Murs thématiques (motifs répétables 256x256 / 128x128 argile photographiée) ---
  tile_command_cargo: {
    path: 'tiles/floor_command_cargo.png',
    frames: 1,
    frameSize: { w: 256, h: 256 },
    fallback: 'tile_clay',
  },
  wall_command_cargo: {
    path: 'tiles/wall_command_cargo.png',
    frames: 1,
    frameSize: { w: 128, h: 128 },
    fallback: 'wall_clay',
  },
  tile_medical_tech: {
    path: 'tiles/floor_medical_tech.png',
    frames: 1,
    frameSize: { w: 256, h: 256 },
    fallback: 'tile_clay',
  },
  wall_medical_tech: {
    path: 'tiles/wall_medical_tech.png',
    frames: 1,
    frameSize: { w: 128, h: 128 },
    fallback: 'wall_clay',
  },
  tile_reactor_core: {
    path: 'tiles/floor_reactor_core.png',
    frames: 1,
    frameSize: { w: 256, h: 256 },
    fallback: 'tile_clay',
  },
  wall_reactor_core: {
    path: 'tiles/wall_reactor_core.png',
    frames: 1,
    frameSize: { w: 128, h: 128 },
    fallback: 'wall_clay',
  },
  tile_treasure_vault: {
    path: 'tiles/floor_treasure_vault.png',
    frames: 1,
    frameSize: { w: 256, h: 256 },
    fallback: 'tile_clay',
  },
  tile_boss_arena: {
    path: 'tiles/floor_boss_arena.png',
    frames: 1,
    frameSize: { w: 256, h: 256 },
    fallback: 'tile_clay',
  },
  tile_labo_sanctuary: {
    path: 'tiles/floor_labo_sanctuary.png',
    frames: 1,
    frameSize: { w: 256, h: 256 },
    fallback: 'tile_clay',
  },
  tile_command_bridge: {
    path: 'tiles/floor_command_bridge.png',
    frames: 1,
    frameSize: { w: 256, h: 256 },
    fallback: 'tile_clay',
  },
};
