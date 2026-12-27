# The Substance (2777)

Jeu d’action-aventure 2D solo PC en **HTML5 Canvas** (ES modules natifs, zéro dépendance), direction artistique **pâte à modeler / stop-motion** et bande-son Web Audio adaptative.

## Jouer directement ou en local

- **En ligne (GitHub Pages une fois activé) :** `https://jf-legal.github.io/the-substance/`
- **En local :**
  ```bash
  python3 -m http.server 8000
  ```
  Puis ouvre `http://localhost:8000` dans ton navigateur.

## Commandes (clavier AZERTY/QWERTY + souris)

- **Déplacement :** `ZQSD` (ou `WASD` / flèches)
- **Viser & Attaquer :** Souris + **Clic gauche** (arme à distance si équipée, sinon Clé mécanique) / **Clic droit** (toujours Clé mécanique CaC)
- **Dash (dash-cancel + i-frames + buffer) :** `Espace` ou `Shift gauche`
- **Interagir :** `E` (maintenir pour réparer une brèche ; appui simple pour parler aux PNJ, ouvrir une trappe cachée, ouvrir un coffre, échanger une arme au sol ou déposer tes fioles au Labo)
- **Couper / réactiver l’audio :** `M`
- **Pause :** `Échap` ou `P`

## Contenu & boucle de jeu

- **BD d’introduction animée** (5 scènes visuelles + transition cinématique d’arrivée dans le vaisseau).
- **Carte procédurale par run (avec seed) :** 18 à 22 salles réparties en 3 ailes thématiques (*Commandement/Soute*, *Médical/Technique*, *Réacteur*), salles au trésor, **Labo caché** et **Salle des commandes**.
- **Bestiaire complet (5 créatures argile) :** Crawler, Spitter et **3 Boss** (*Ver-Foreur de Coque*, *Scolopendre Bio-Câblée*, *Archidémon du Noyau* avec griffes & laser du cœur).
- **3 PNJ donneurs de quêtes & trappes cachées :** aide **UNIT-8**, **GLORP** et **BEEP-O₂** pour obtenir leurs pièces, ouvrir leurs trappes secrètes et débloquer des boosts uniques (Clé mécanique Niv. 4, +2 Cœurs Max & soin complet, Bouclier EM Niv. 4).
- **Objectif :** sécurise au moins **70 %** de fioles d’antidote au Labo caché pour déverrouiller la Salle des commandes et rentrer sur Terre — ou vise le **100 %** en affrontant les boss les plus durs !

## Raccourcis Debug (`0–9`, pavé masqué par défaut)

- `1` : Afficher/masquer le pavé debug (hitboxes & télémétrie)
- `2` : Soin complet + oxygène salle 100 %
- `3` : Ajouter +3 fioles portées
- `4` : Réparer toutes les brèches + oxygène 100 %
- `5` : Téléporter au secteur suivant
- `6` : Téléporter à la Salle des commandes
- `7` : Activer/désactiver le God Mode
- `8` : Forcer la victoire (`win`)
- `9` : Forcer la défaite (`gameover`)
- `0` : Forcer l’ouverture du verrou combat de la salle courante
- `-` (`Minus`) : Faire évoluer le bouclier électromagnétique (+1 niveau)
