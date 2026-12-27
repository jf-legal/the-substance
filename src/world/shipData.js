// src/world/shipData.js — Gabarits de salles, murs périmétriques, portes symétriques et noms thématiques
// Modifiez librement ces gabarits pour enrichir la variété des salles générées procéduralement !

export const ROOM_WIDTH = 1280;
export const ROOM_HEIGHT = 720;
export const WALL_THICKNESS = 48;

export function makePerimeterWalls(width = ROOM_WIDTH, height = ROOM_HEIGHT, t = WALL_THICKNESS) {
  return [
    { x: 0, y: 0, w: width, h: t },                 // Nord
    { x: 0, y: height - t, w: width, h: t },        // Sud
    { x: 0, y: t, w: t, h: height - t * 2 },        // Ouest
    { x: width - t, y: t, w: t, h: height - t * 2 },// Est
  ];
}

// Géométrie exacte des portes sur les 4 côtés (totalement dégagées du HUD !)
export function makeDoorGeometry(side, width = ROOM_WIDTH, height = ROOM_HEIGHT) {
  switch (side) {
    case 'left':
      return { x: 44, y: 310, w: 32, h: 100, side: 'left' };
    case 'right':
      return { x: width - 76, y: 310, w: 32, h: 100, side: 'right' };
    case 'top':
      return { x: 590, y: 44, w: 100, h: 32, side: 'top' };
    case 'bottom':
    default:
      return { x: 590, y: height - 76, w: 100, h: 32, side: 'bottom' };
  }
}

// Gabarits d'obstacles intérieurs (toujours en retrait des 4 axes de portes x=640 et y=360)
export const NORMAL_ROOM_TEMPLATES = [
  // 1. Quatre piliers équilibrés
  [
    { x: 330, y: 175, w: 86, h: 86 },
    { x: 864, y: 175, w: 86, h: 86 },
    { x: 330, y: 459, w: 86, h: 86 },
    { x: 864, y: 459, w: 86, h: 86 },
  ],
  // 2. Cloisons jumelles latérales
  [
    { x: 410, y: 165, w: 60, h: 145 },
    { x: 410, y: 415, w: 60, h: 145 },
    { x: 810, y: 165, w: 60, h: 145 },
    { x: 810, y: 415, w: 60, h: 145 },
  ],
  // 3. Bloc central compact (contournable sur les 4 côtés)
  [
    { x: 540, y: 295, w: 200, h: 130 },
  ],
  // 4. Consoles horizontales (style infirmerie / technique)
  [
    { x: 290, y: 220, w: 220, h: 52 },
    { x: 770, y: 220, w: 220, h: 52 },
    { x: 290, y: 448, w: 220, h: 52 },
    { x: 770, y: 448, w: 220, h: 52 },
  ],
  // 5. Quinconce asymétrique
  [
    { x: 350, y: 195, w: 120, h: 64 },
    { x: 810, y: 460, w: 120, h: 64 },
    { x: 600, y: 325, w: 80, h: 70 },
  ],
  // 6. Travées de soute
  [
    { x: 310, y: 160, w: 140, h: 72 },
    { x: 830, y: 160, w: 140, h: 72 },
    { x: 310, y: 488, w: 140, h: 72 },
    { x: 830, y: 488, w: 140, h: 72 },
  ],
];

export const BOSS_ARENA_TEMPLATES = [
  [
    { x: 340, y: 185, w: 78, h: 78 },
    { x: 862, y: 185, w: 78, h: 78 },
    { x: 340, y: 457, w: 78, h: 78 },
    { x: 862, y: 457, w: 78, h: 78 },
  ],
  [
    { x: 420, y: 190, w: 68, h: 68 },
    { x: 792, y: 190, w: 68, h: 68 },
    { x: 420, y: 462, w: 68, h: 68 },
    { x: 792, y: 462, w: 68, h: 68 },
  ],
];

export const ZONE_ROOM_LABELS = {
  command_cargo: [
    'Pont auxiliaire',
    'Soute nord',
    'Baie de fret',
    'Coursive blindée',
    'Sas logistique',
    'Hangar modulaire',
  ],
  medical_tech: [
    'Infirmerie',
    'Aile médicale',
    'Atelier technique',
    'Conduit cryogénique',
    'Salle de décontamination',
    'Relais capteurs',
  ],
  reactor_core: [
    'Salle des machines',
    'Turbine plasma',
    'Chambre thermique',
    'Cœur auxiliaire',
    'Refroidissement',
    'Sous-station critique',
  ],
};
