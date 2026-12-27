# Guide du Pipeline Graphique — The Substance (Pâte à modeler / Stop-motion)

Le jeu utilise un **registre centralisé** (`src/assets/assetRegistry.js`) : chaque fichier PNG est **100 % facultatif**. Dès qu’un fichier existe au bon chemin dans `assets/`, il remplace automatiquement le rendu géométrique argile de secours. S’il manque, le jeu reste parfaitement jouable sans aucune erreur.

## 1. Format des Sprite-Sheets (bandes horizontales)

- **Format :** PNG avec fond transparent (RGBA).
- **Disposition :** toutes les frames d’animation alignées **sur une seule ligne horizontale**, de même largeur et sans marge entre les frames.
- **Cadence stop-motion :** le moteur découpe automatiquement la largeur totale par `frames` et fait défiler les images à **10 FPS** (`CONFIG.loop.stopMotionFps`), indépendamment du 60 FPS de déplacement.
- **Hitboxes réduites :** vous pouvez laisser dépasser légèrement bras, antennes ou bords modelés dans le cadre du sprite ; la hitbox reste centrée et réduite (vérifiable en jeu avec la touche `1`).

## 2. Liste des fichiers attendus

| Catégorie | Fichier dans `assets/` | Frames | Taille par frame (px) | Taille totale PNG (px) |
| :--- | :--- | :---: | :---: | :---: |
| **Héros (états Variation B)** | `sprites/player/hero_idle_sheet.png`, `hero_walk_sheet.png`, `hero_dash_sheet.png`, `hero_wrench_sheet.png` (ou générique `hero_sheet.png`) | 4 (2 pour dash) | 64 × 64 | 256 × 64 (128 × 64 pour dash) |
| **Ennemi CaC** | `sprites/enemies/crawler_sheet.png` | 4 | 50 × 50 | 200 × 50 |
| **Ennemi Distance** | `sprites/enemies/spitter_sheet.png` | 4 | 56 × 56 | 224 × 56 |
| **Boss Palier 1** | `sprites/bosses/boss_tier1_sheet.png` | 4 | 112 × 112 | 448 × 112 |
| **Boss Palier 2** | `sprites/bosses/boss_tier2_sheet.png` | 4 | 128 × 128 | 512 × 128 |
| **Boss Palier 3** | `sprites/bosses/boss_tier3_sheet.png` | 4 | 144 × 144 | 576 × 144 |
| **Brèche ouverte** | `sprites/props/breach_open.png` | 2 | 64 × 64 | 128 × 64 |
| **Brèche colmatée** | `sprites/props/breach_sealed.png` | 1 | 64 × 64 | 64 × 64 |
| **Coffre fermé / ouvert** | `sprites/props/chest_closed.png` / `chest_open.png` | 1 | 48 × 36 | 48 × 36 |
| **Cuve du Labo** | `sprites/props/lab_console.png` | 2 | 150 × 110 | 300 × 110 |
| **Console Commandes** | `sprites/props/command_console.png` | 2 | 200 × 150 | 400 × 150 |
| **Fiole sang alien** | `sprites/fx/vial_green_clay.png` | 2 | 36 × 36 | 72 × 36 |
| **Amélioration** | `sprites/props/upgrade_module.png` | 2 | 36 × 36 | 72 × 36 |
| **Arme au sol** | `sprites/props/weapon_pickup.png` | 1 | 40 × 28 | 40 × 28 |
| **Sols thématiques** | `tiles/floor_command_cargo.png`, `floor_medical_tech.png`, `floor_reactor_core.png`, `floor_treasure_vault.png`, `floor_boss_arena.png`, `floor_labo_sanctuary.png`, `floor_command_bridge.png` | 1 | 64 × 64 | 64 × 64 (répétable) |
| **Murs thématiques** | `tiles/wall_command_cargo.png`, `wall_medical_tech.png`, `wall_reactor_core.png` | 1 | 64 × 64 | 64 × 64 (répétable) |

## 3. Conseils Direction Artistique (Pâte à modeler / Stop-motion)

- **Finition mate :** évitez les reflets brillants ou effets néon ; privilégiez une lumière douce venant du **haut-gauche**, des biseaux sculptés et des ombres portées mates.
- **Contraste clé :** métal sculpté froid/usé (gris acier, sarcelle médical, cuivre réacteur) vs **pâte verte organique mate** (boudins/galettes pour le sang alien et les monstres).
- **Tester un nouvel asset :** déposez le PNG au chemin ci-dessus, rechargez la page (`Ctrl+R` / `Cmd+R`), et activez `CONFIG.assets.warnMissingAssets = true` dans `src/config.js` si vous voulez voir dans la console quels fichiers restent en fallback.
