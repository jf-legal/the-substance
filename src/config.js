// src/config.js — Configuration centralisée de The Substance (2777) — Étape 5
// Note pédagogique : les valeurs numériques de combat restent ajustables en un seul endroit.

export const GAME_STATES = Object.freeze({
  MENU: 'menu',
  INTRO: 'intro',
  PLAYING: 'playing',
  PAUSE: 'pause',
  WIN: 'win',
  GAMEOVER: 'gameover',
});

export const LOOT_CATEGORIES = Object.freeze({
  BOSS_VIAL: 'boss_vial',
  RANGED_WEAPON: 'ranged_weapon',
  UPGRADE: 'upgrade',
});

export const ENEMY_STATES = Object.freeze({
  IDLE: 'idle',
  MOVE: 'move',
  TELEGRAPH: 'telegraph',
  STRIKE: 'strike',
  RECOVER: 'recover',
});

export const ROOM_TYPES = Object.freeze({
  START: 'start',
  NORMAL: 'normal',
  TREASURE: 'treasure',
  BOSS: 'boss',
  LABO: 'labo',
  COMMAND: 'command',
});

export const CONFIG = {
  meta: {
    title: 'The Substance',
    year: 2777,
    version: '0.5.0-etape5',
    targetRunMinutes: { min: 20, max: 30 },
  },

  canvas: {
    width: 1280,
    height: 720,
    backgroundColor: '#15181e',
  },

  loop: {
    maxDt: 0.05,
    stopMotionFps: 10,
  },

  palette: {
    metalDark: '#20252f',
    metalMid: '#3d4656',
    metalLight: '#6e7a8e',
    metalBevel: '#919eb3',
    metalRust: '#7b533d',

    alienGreenDark: '#2d683b',
    alienGreenBase: '#55a654',
    alienGreenLight: '#85c470',
    alienGreenGlow: '#a9e88c',

    // [Variation B] Héros Substance Corroded : combinaison orange abîmée, duct tape, sac lourd & visière fissurée
    heroVariationB: {
      suitDark: '#8c3914',
      suitBase: '#c85a20',
      suitLight: '#e27b3c',
      grime: 'rgba(26, 20, 16, 0.36)',
      patchCloth: '#6a5d46',
      patchMetal: '#596373',
      ductTape: '#b5bec9',
      ductTapeShade: '#7d8694',
      packBase: '#495244',
      packDark: '#2f362c',
      packStrap: '#2b2520',
      packCanister: '#8d6245',
      bootDark: '#302a26',
      bootSteel: '#6d7787',
      helmetBase: '#bd521d',
      helmetRim: '#5c6675',
      visorDark: '#161c24',
      visorTint: '#2a3647',
      visorCrack: '#9cb4cc',
      outline: '#1a1412',
    },

    heartFull: '#c94545',
    heartEmpty: '#32262b',
    armorSteel: '#7da5c4',
    shieldEm: '#6bc4e8',
    upgradeGold: '#d8ad4a',

    telegraphFill: 'rgba(222, 92, 54, 0.24)',
    telegraphStroke: '#e87846',
    telegraphCritical: '#f4c06d',

    combatLockFill: '#5a2328',
    combatLockStroke: '#e05656',

    alertBreach: '#d96b38',
    alertCritical: '#d93838',
    oxygenBlue: '#5fa4c7',
    lockAmber: '#d4a345',

    hudBg: 'rgba(17, 20, 27, 0.84)',
    hudBorder: '#576275',
    hudText: '#eef1f5',
    hudMuted: '#a2aec0',
  },

  // Zones thématiques avec palettes argile/métal mat + liens vers les textures optionnelles dans assets/tiles/
  themes: {
    command_cargo: {
      id: 'command_cargo',
      label: 'Commandement & Soute',
      floorAssetId: 'tile_command_cargo',
      wallAssetId: 'wall_command_cargo',
      floorBg: '#1b2029',
      floorTileA: '#222834',
      floorTileB: '#262d3b',
      tileBevel: 'rgba(145, 165, 194, 0.16)',
      tileShade: 'rgba(9, 12, 18, 0.28)',
      wallBody: '#3d4758',
      wallTop: '#6d7b92',
      wallRim: '#232936',
      minimapFill: '#2a3444',
      minimapStroke: '#6d7b92',
    },
    medical_tech: {
      id: 'medical_tech',
      label: 'Médical & Technique',
      floorAssetId: 'tile_medical_tech',
      wallAssetId: 'wall_medical_tech',
      floorBg: '#172325',
      floorTileA: '#1e2e31',
      floorTileB: '#223438',
      tileBevel: 'rgba(116, 184, 190, 0.18)',
      tileShade: 'rgba(8, 16, 18, 0.28)',
      wallBody: '#314c51',
      wallTop: '#5e8f96',
      wallRim: '#1d3033',
      minimapFill: '#213a3f',
      minimapStroke: '#5e8f96',
    },
    reactor_core: {
      id: 'reactor_core',
      label: 'Secteur Réacteur',
      floorAssetId: 'tile_reactor_core',
      wallAssetId: 'wall_reactor_core',
      floorBg: '#221a18',
      floorTileA: '#2b211e',
      floorTileB: '#312521',
      tileBevel: 'rgba(209, 134, 88, 0.18)',
      tileShade: 'rgba(16, 10, 8, 0.30)',
      wallBody: '#533931',
      wallTop: '#8f604e',
      wallRim: '#301f1a',
      minimapFill: '#3f2a24',
      minimapStroke: '#b57255',
    },
    treasure_vault: {
      id: 'treasure_vault',
      label: 'Chambre forte',
      floorAssetId: 'tile_treasure_vault',
      wallAssetId: 'wall_command_cargo',
      floorBg: '#211e16',
      floorTileA: '#2a261c',
      floorTileB: '#2f2b1f',
      tileBevel: 'rgba(216, 173, 74, 0.24)',
      tileShade: 'rgba(16, 13, 8, 0.30)',
      wallBody: '#52472f',
      wallTop: '#a68b49',
      wallRim: '#30291a',
      minimapFill: '#453b22',
      minimapStroke: '#d8ad4a',
    },
    boss_arena: {
      id: 'boss_arena',
      label: 'Arène Xénomorphe',
      floorAssetId: 'tile_boss_arena',
      wallAssetId: 'wall_reactor_core',
      floorBg: '#21161a',
      floorTileA: '#2a1c21',
      floorTileB: '#301f25',
      tileBevel: 'rgba(201, 69, 69, 0.22)',
      tileShade: 'rgba(18, 9, 12, 0.32)',
      wallBody: '#512d34',
      wallTop: '#8f4c58',
      wallRim: '#2e181d',
      minimapFill: '#45222a',
      minimapStroke: '#d95353',
    },
    labo_sanctuary: {
      id: 'labo_sanctuary',
      label: 'Labo secret',
      floorAssetId: 'tile_labo_sanctuary',
      wallAssetId: 'wall_medical_tech',
      floorBg: '#16221b',
      floorTileA: '#1d2d23',
      floorTileB: '#213328',
      tileBevel: 'rgba(133, 196, 112, 0.22)',
      tileShade: 'rgba(8, 16, 11, 0.28)',
      wallBody: '#2e4e3a',
      wallTop: '#5b8e6b',
      wallRim: '#1b3022',
      minimapFill: '#213e2c',
      minimapStroke: '#85c470',
    },
    command_bridge: {
      id: 'command_bridge',
      label: 'Salle des commandes',
      floorAssetId: 'tile_command_bridge',
      wallAssetId: 'wall_command_cargo',
      floorBg: '#151d2b',
      floorTileA: '#1c273a',
      floorTileB: '#202c42',
      tileBevel: 'rgba(107, 196, 232, 0.24)',
      tileShade: 'rgba(8, 12, 20, 0.30)',
      wallBody: '#2f4566',
      wallTop: '#5a80b5',
      wallRim: '#1c293e',
      minimapFill: '#203452',
      minimapStroke: '#6bc4e8',
    },
  },

  // Génération procédurale par run (grande grille cohérente par ailes/branches)
  procgen: {
    fixedSeed: null,
    roomCount: { min: 18, max: 22 },
    gridBounds: { minX: -5, maxX: 5, minY: -4, maxY: 4 },
    mainBranches: 3,
    loopChance: 0.14,
    treasureRoomCount: 3,
    bossTiers: ['tier1', 'tier2', 'tier3'],
    laboPlacement: {
      minDepthFromSpawn: 2,
      targetDepthRatioMin: 0.32,
      targetDepthRatioMax: 0.56,
      secretRevealDistance: 84,   // [Étape 5] Plus discret : repérable en inspectant la cloison de près
      preferSideWall: true,       // Évite de sauter aux yeux sur le trajet principal
    },
    commandPlacement: {
      minDepthFromSpawn: 3,
      targetDepthRatioMin: 0.55,
      targetDepthRatioMax: 0.85,
      preferDistinctBranch: true,
      minDistanceFromLabo: 3,
    },
    normalRoomChestChance: 0.24,
    normalRoomEnemies: {
      early: { min: 1, max: 2 },
      mid:   { min: 2, max: 3 },
      late:  { min: 3, max: 4 },
    },
    spitterRatioByZone: {
      command_cargo: 0.30,
      medical_tech:  0.45,
      reactor_core:  0.55,
    },
  },

  hitboxes: {
    defaultRatio: { w: 0.65, h: 0.65, offsetY: 0.0 },
    player:       { w: 0.56, h: 0.56, offsetY: 0.08 },
    enemy:        { w: 0.66, h: 0.66, offsetY: 0.05 },
    boss:         { w: 0.72, h: 0.68, offsetY: 0.05 },
    projectile:   { w: 0.52, h: 0.52, offsetY: 0.0 },
    pickup:       { w: 0.78, h: 0.78, offsetY: 0.0 },
    breach:       { w: 0.74, h: 0.74, offsetY: 0.0 },
  },

  combat: {
    hearts: {
      maxHearts: 8,
      unitPrecision: 0.5,
      minDamageAfterArmor: 0.25,
    },
    armor: {
      maxReductionPercent: 0.60,
      emShield: {
        maxLevel: 4,
        reductionByLevel: [0.0, 0.15, 0.30, 0.45, 0.60],
      },
    },
    roomLock: {
      lockExitsWhileEnemiesAlive: true,
      bumpFeedbackCooldownSec: 1.15,
    },
    // [Étape 5] Entrée de salle : freeze lisible (~1 s) & placement intelligent hors zone immédiate du sas
    roomEntry: {
      freezeDurationSec: 0.95,      // Lecture calme de la salle (~1 s), aucun coup gratuit
      minEnemyDistFromEntry: 255,   // Hors zone immédiate du sas d'entrée
      idealEnemyBandMin: 270,       // Distance mini souhaitée après repositionnement
      idealEnemyBandMax: 560,       // Évite de tout rejeter systématiquement au fond
      highlightDuringFreeze: true,  // Cercles de lecture sur ennemis & brèches pendant le freeze
    },
    bossEngagement: {
      defaultEngageRadius: 430,
      blockDamageBeforeEngage: true,
    },
    navigation: {
      cellSize: 32,
      wallPaddingEnemy: 18,
      wallPaddingBoss: 30,
      recomputeIntervalSec: 0.14,
      rangedLosPadding: 8,
    },
    telegraph: {
      defaultDurationSec: 0.55,
      pulseFrequencyHz: 8,
      showGroundZone: true,
      showDirectionLine: true,
      finalFlashThreshold: 0.76,
      lockAimAtProgress: 0.72,
    },
    knockback: {
      friction: 10.5,
      wrenchImpulse: 270,
      playerShotImpulse: 180,
      enemyMeleeImpulse: 280,
      enemyShotImpulse: 170,
      bossResistanceScale: 0.28,
    },
  },

  // Base d'armes intacte + hooks propres pour future montée en puissance (classiques vs rares)
  weapons: {
    tiers: {
      classic: {
        id: 'classic',
        label: 'Classique',
        trimColor: '#7da5c4',
        damageScale: 1.0, // Hook futur (1.0 = comportement actuel intact)
        ammoScale: 1.0,
      },
      rare: {
        id: 'rare',
        label: 'Rare',
        trimColor: '#d8ad4a',
        damageScale: 1.0, // Hook futur pour montée en puissance des armes rares
        ammoScale: 1.0,
      },
    },
    wrench: {
      id: 'mechanical_wrench',
      label: 'Clé mécanique',
      maxLevel: 4,
      damageByLevel: [24, 34, 46, 60],
      rangeByLevel: [74, 80, 86, 92],
      arcRadians: Math.PI * 0.78,
      cooldownSec: 0.34,
      recoveryLockSec: 0.16,
      swingVisualSec: 0.18,
    },
    ranged: {
      plasma_pistol: {
        id: 'plasma_pistol',
        label: 'Pistolet plasma',
        shortLabel: 'PLASMA',
        tier: 'classic',
        color: '#5fa4c7',
        damage: 20,
        maxAmmo: 18,
        fireCooldownSec: 0.26,
        recoveryLockSec: 0.13,
        projectileSpeed: 640,
        projectileRange: 520,
        pellets: 1,
        spreadRad: 0.03,
        hooks: {}, // Prêt pour futurs effets (ex: onFire, onHit)
      },
      pulse_rifle: {
        id: 'pulse_rifle',
        label: 'Fusil à impulsion',
        shortLabel: 'IMPULSION',
        tier: 'classic',
        color: '#7da5c4',
        damage: 24,
        maxAmmo: 24,
        fireCooldownSec: 0.19,
        recoveryLockSec: 0.12,
        projectileSpeed: 720,
        projectileRange: 580,
        pellets: 1,
        spreadRad: 0.04,
        hooks: {},
      },
      scatter_blaster: {
        id: 'scatter_blaster',
        label: 'Disperseur de coque',
        shortLabel: 'DISPERSEUR',
        tier: 'rare',
        color: '#d8ad4a',
        damage: 14,
        maxAmmo: 12,
        fireCooldownSec: 0.44,
        recoveryLockSec: 0.18,
        projectileSpeed: 580,
        projectileRange: 380,
        pellets: 3,
        spreadRad: 0.22,
        hooks: {},
      },
      heavy_rail: {
        id: 'heavy_rail',
        label: 'Canon magnétique',
        shortLabel: 'RAIL',
        tier: 'rare',
        color: '#a9e88c',
        damage: 48,
        maxAmmo: 10,
        fireCooldownSec: 0.52,
        recoveryLockSec: 0.20,
        projectileSpeed: 840,
        projectileRange: 640,
        pellets: 1,
        spreadRad: 0.0,
        hooks: {},
      },
    },
    treasurePool: ['scatter_blaster', 'heavy_rail', 'pulse_rifle'],
    normalChestPool: ['plasma_pistol', 'pulse_rifle'],
    swapInteractRange: 72,
    dropPickupLockSec: 0.45,
  },

  hud: {
    armorDisplay: 'multiplier',
    minimap: {
      x: 1068,
      y: 14,
      w: 196,
      h: 122,
      roomW: 24,
      roomH: 18,
      gapX: 8,
      gapY: 8,
      showResourceMarkers: true,
    },
    testTube: {
      x: 24,
      y: 556,
      w: 44,
      h: 144,
    },
  },

  juice: {
    hitFlashSec: 0.09,
    hitStopPlayerHitSec: 0.045,
    hitStopEnemyKillSec: 0.032,
    hitStopBossHitSec: 0.022,
    maxClaySplatsPerRoom: 28,
    dashGhostIntervalSec: 0.045,
    dashGhostLifeSec: 0.22,
    floatingTextLifeSec: 0.85,
  },

  player: {
    maxHearts: 8,
    speed: 245,
    spriteSize: { w: 64, h: 64 },
    postHitInvulnSec: 0.65,
    dash: {
      speed: 620,
      durationSec: 0.18,
      iFramesSec: 0.16,
      cooldownSec: 0.85,
      bufferWindowSec: 0.16,
      cancelsActions: ['attackRecovery', 'repair'],
    },
    repair: {
      interactRange: 80,
      breachRepairSeconds: 2.2,
    },
  },

  // [Étape 5] Panneau d'attention rouge positionné AU-DESSUS de la brèche + priorisation claire
  breaches: {
    maxSteps: 3,
    defaultSteps: 2,
    defaultStepDurationSec: 1.45,
    preserveCompletedStepsOnInterrupt: true,
    reopenFeedbackSec: 1.05,
    showPriorityMarker: true,              // Indique la brèche prioritaire quand plusieurs sont actives
    reinforcement: {
      preferOtherOpenBreach: true,
      warningDurationSameBreachSec: 1.20,
      warningDurationOtherBreachSec: 0.95,
      warningBlinkHz: 6,
      warningOffsetY: -68,                 // Toujours au-dessus de la barre de réparation, jamais sur le trou !
      entryGraceSec: 0.70,
    },
  },

  oxygen: {
    maxOxygen: 100,
    baseDrainPerSec: 1.45,
    extraDrainPerAdditionalBreach: 0.65,
    recoveryPerSecWhenSealed: 3.4,
    warningThreshold: 32,
    criticalThreshold: 16,
  },

  // [Étape 5] Montée vers 100 % ralentie : 70 % via exploration/boss intermédiaires, 100 % lié au Réacteur & boss durs
  antidote: {
    initialVials: 1,
    quotaVials: 30,                        // 70 % = 21 fioles, 100 % = 30 fioles
    extractionThresholdRatio: 0.70,
    labDepositRange: 92,
    enemyDropChanceByZone: {
      command_cargo: 0.35,                 // Début lent
      medical_tech:  0.55,                 // Milieu modéré
      reactor_core:  0.85,                 // Zones avancées très rentables pour viser 100 %
    },
  },

  upgrades: {
    catalog: {
      wrench_upgrade: {
        id: 'wrench_upgrade',
        category: LOOT_CATEGORIES.UPGRADE,
        label: 'Clé mécanique renforcée',
        type: 'wrench_upgrade',
      },
      em_shield_upgrade: {
        id: 'em_shield_upgrade',
        category: LOOT_CATEGORIES.UPGRADE,
        label: 'Bouclier électromagnétique +1',
        type: 'em_shield_upgrade',
      },
      med_gel: {
        id: 'med_gel',
        category: LOOT_CATEGORIES.UPGRADE,
        label: 'Gel médical (+2 cœurs)',
        type: 'heal_hearts',
        hearts: 2,
      },
    },
  },

  ship: {
    tileSize: 64,
    doorSpawnClearance: 62,
    chestInteractRange: 76,
    depressurization: {
      suctionRadius: 155,
      suctionForce: 90,
    },
  },

  // PNJ donneurs de quêtes (UNIT-8, GLORP, BEEP-O2) : mission -> pièce -> ouverture trappe cachée -> boost unique
  npcs: {
    interactRange: 86,
    hatchInteractRange: 76,
    dialogueAutoHideDist: 175,
    roster: [
      {
        id: 'unit8',
        name: 'UNIT-8',
        role: 'Robo-Mécano',
        assetId: 'npc_unit8',
        accentColor: '#f0c44d',
        placementWing: 'command_cargo',
        pieceLabel: 'Pièce Mécanique',
        questTitle: 'Coque en Péril',
        questObjectiveText: 'Colmater 2 brèches critiques',
        questType: 'breaches_repaired',
        targetCount: 2,
        boostType: 'wrench_max_lvl4',
        boostLabel: 'CLÉ MÉCANIQUE NIV. 4 !',
        dialogueOffer: 'Bip ! La coque craque ! Colmate 2 brèches et je te donne la pièce de ma trappe cachée.',
        dialogueProgress: 'Bip-bop ! Encore {rem} brèche(s) à colmater pour recevoir la pièce !',
        dialogueComplete: 'Super boulot ! Tiens la Pièce Mécanique : ouvre ma trappe cachée pour la Clé Niv. 4 !',
        dialogueDone: 'Ta clé est calibrée au maximum. Bonne chance dans le vaisseau !',
      },
      {
        id: 'glorp',
        name: 'GLORP',
        role: 'Alien Défecteur',
        assetId: 'npc_glorp',
        accentColor: '#a6e86b',
        placementWing: 'medical_tech',
        pieceLabel: 'Pièce Bio-Organique',
        questTitle: 'Purge de Souches',
        questObjectiveText: 'Éliminer 5 monstres',
        questType: 'enemies_killed',
        targetCount: 5,
        boostType: 'max_hearts_plus2',
        boostLabel: '+2 CŒURS MAX & SOIN !',
        dialogueOffer: 'Psst… mes congénères me traquent ! Élimine 5 monstres et je te donne la pièce de ma trappe vitale.',
        dialogueProgress: 'Chut… encore {rem} monstre(s) à éliminer pour débloquer ma pièce !',
        dialogueComplete: 'Merci ami humain ! Prends la Pièce Bio et ouvre ma trappe pour +2 Cœurs Max !',
        dialogueDone: 'Ton cœur bat plus fort maintenant. Trouve le Labo caché !',
      },
      {
        id: 'beep_o2',
        name: 'BEEP-O₂',
        role: 'Droïde-Infirmier',
        assetId: 'npc_beep_o2',
        accentColor: '#6bc4e8',
        placementWing: 'reactor_approach',
        pieceLabel: 'Pièce de Confinement',
        questTitle: 'Quarantaine Acide',
        questObjectiveText: 'Éliminer 3 Spitters',
        questType: 'spitters_killed',
        targetCount: 3,
        boostType: 'shield_max_lvl4',
        boostLabel: 'BOUCLIER EM NIV. 4 (×0.40) !',
        dialogueOffer: 'Alerte acide ! Neutralise 3 Spitters et je te remets la pièce de ma trappe blindée.',
        dialogueProgress: 'Analyse en cours… encore {rem} Spitter(s) à neutraliser.',
        dialogueComplete: 'Secteur sain ! Prends la Pièce de Confinement et ouvre ma trappe pour le Bouclier Niv. 4 !',
        dialogueDone: 'Bouclier électromagnétique au plafond ×0.40. Tu peux affronter le Cœur !',
      },
    ],
  },

  enemies: {
    archetypes: {
      crawler: {
        hp: 55,
        speed: 138,
        damageHearts: 1.0,
        attackRange: 68,
        telegraphSec: 0.52,
        strikeSec: 0.16,
        recoverSec: 0.55,
        spriteSize: { w: 50, h: 50 },
        vialDropChance: 0.50,              // Fallback si non défini par zone
        vialDropAmount: 1,
        rangedWeaponDropChance: 0.0,
      },
      spitter: {
        hp: 70,
        speed: 105,
        damageHearts: 1.0,
        attackRange: 270,
        telegraphSec: 0.68,
        strikeSec: 0.15,
        recoverSec: 0.80,
        spriteSize: { w: 56, h: 56 },
        vialDropChance: 0.55,
        vialDropAmount: 1,
        rangedWeaponDropChance: 0.55,
        rangedWeaponPool: ['plasma_pistol', 'pulse_rifle'],
      },
    },
  },

  // Boss : source majeure de fioles (4 + 6 + 9 = 19 fioles sur 30) pour lier le 100 % aux boss les plus durs
  bosses: {
    tier1: {
      id: 'cargo_brood',
      name: 'Parasite de la Soute',
      difficulty: 'medium',
      engageRadius: 420,
      hp: 360,
      speed: 108,
      damageHearts: 1.5,
      attackRange: 102,
      telegraphSec: 0.72,
      strikeSec: 0.22,
      recoverSec: 0.75,
      spriteSize: { w: 112, h: 112 },
      bossLoot: {
        category: LOOT_CATEGORIES.BOSS_VIAL,
        vialReward: 4,
      },
      rangedWeaponDropId: 'pulse_rifle',
      optionalUpgradeDropId: 'em_shield_upgrade',
    },
    tier2: {
      id: 'engine_matriarch',
      name: 'Matriarche Technique',
      difficulty: 'hard',
      engageRadius: 440,
      hp: 620,
      speed: 122,
      damageHearts: 2.0,
      attackRange: 120,
      telegraphSec: 0.64,
      strikeSec: 0.24,
      recoverSec: 0.68,
      spriteSize: { w: 128, h: 128 },
      bossLoot: {
        category: LOOT_CATEGORIES.BOSS_VIAL,
        vialReward: 6,
      },
      rangedWeaponDropId: 'scatter_blaster',
      optionalUpgradeDropId: 'wrench_upgrade',
    },
    tier3: {
      id: 'reactor_heart',
      name: 'Cœur Xénomorphe',
      difficulty: 'extreme',
      engageRadius: 460,
      hp: 950,
      speed: 132,
      damageHearts: 2.5,
      attackRange: 138,
      telegraphSec: 0.56,
      strikeSec: 0.28,
      recoverSec: 0.62,
      spriteSize: { w: 148, h: 148 },
      heartLaser: {
        cooldownSec: 5.4,
        initialCooldownSec: 3.0,
        minRange: 115,
        maxRange: 540,
        telegraphSec: 0.92,
        beamDurationSec: 0.52,
        beamLength: 640,
        beamHalfWidth: 22,
        damageHearts: 2.0,
      },
      bossLoot: {
        category: LOOT_CATEGORIES.BOSS_VIAL,
        vialReward: 9,
      },
      rangedWeaponDropId: 'heavy_rail',
      optionalUpgradeDropId: 'em_shield_upgrade',
    },
  },

  extraction: {
    requireAntidoteThreshold: true,
    requireAllCriticalBreaches: false,
    holdDurationSeconds: 8,
  },

  controls: {
    up:       ['KeyW', 'ArrowUp'],
    down:     ['KeyS', 'ArrowDown'],
    left:     ['KeyA', 'ArrowLeft'],
    right:    ['KeyD', 'ArrowRight'],
    dash:     ['Space', 'ShiftLeft'],
    interact: ['KeyE'],
    pause:    ['Escape', 'KeyP'],
    confirm:  ['Enter'],
    mute:     ['KeyM', 'Semicolon'],
  },

  // [Étape 5] Pipeline d'assets PNG / sprite-sheets + réglages esthétique pâte à modeler mate
  assets: {
    basePath: './assets',
    enableGeometricFallback: true,
    warnMissingAssets: false,     // Passer à true pendant l'intégration des PNG pour lister les fichiers manquants
    clayFallback: {
      outlineWidth: 2.4,
      shadowOffset: { x: 3, y: 5 },
      matteGrainAlpha: 0.10,      // Léger grain mat façon pâte à modeler sculptée
      bevelHighlightAlpha: 0.18,
    },
  },

  // Réglages audio Web Audio (musiques de fond riches + ambiance de proximité + foley pâte à modeler)
  audio: {
    enabled: true,
    masterVolume: 0.90,
    musicVolume: 0.78,
    ambienceVolume: 0.46,
    sfxVolume: 0.86,
  },

  // Raccourcis debug 0–9 strictement inchangés !
  debug: {
    enabled: true,
    showHitboxes: false,
    showTelemetry: false,
    godMode: false,
    vialsPerShortcut: 3,
    shortcuts: {
      toggleOverlay:      'Digit1',
      healFull:           'Digit2',
      addVials:           'Digit3',
      repairAllBreaches:  'Digit4',
      teleportNextSector: 'Digit5',
      teleportExtraction: 'Digit6',
      toggleGodMode:      'Digit7',
      forceWin:           'Digit8',
      forceGameOver:      'Digit9',
      forceUnlockRoom:    'Digit0',
      addArmorModule:     'Minus',
    },
  },
};
