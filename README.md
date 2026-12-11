# Carte du ciel · Club Astro Littoral

Application de carte du ciel pour les membres du club : préparer ses soirées
d'observation et suivre le ciel en direct, au télescope en visuel comme en
astrophoto grand champ.

**Ouvrir l'application :** https://timtimetre62.github.io/clubastrolittoral/

Elle s'installe comme une application sur Android, iPhone, PC et Mac
(menu du navigateur → « Ajouter à l'écran d'accueil » ou « Installer »)
et fonctionne ensuite hors connexion.

## Ce qu'elle fait aujourd'hui (étape 1)

- Carte du ciel interactive pour votre lieu et votre heure : 41 000 étoiles
  jusqu'à la magnitude 8, constellations et leurs noms en français.
- Soleil, Lune (avec sa phase) et planètes, positions calculées avec
  précession, nutation, aberration et parallaxe (bibliothèque astronomy-engine).
- Fiche de chaque astre : hauteur, azimut, coordonnées J2000 et de la date,
  lever, culmination, coucher.
- « Ce soir » : coucher du Soleil, crépuscules civil / nautique / astronomique,
  Lune, et tableau des planètes.
- Recherche (étoiles, constellations, planètes), voyage dans le temps,
  mode nuit rouge, lieu par GPS ou coordonnées.

## Étape 2 : catalogues et matériel

- Près de 16 000 objets du ciel profond : Messier, Caldwell, NGC, IC,
  Sharpless, Barnard, Lynds (LDN, LBN), van den Bergh, Collinder, Melotte,
  Trumpler, Stock, Ruprecht, RCW, Cederblad, Arp, nébuleuses planétaires (PK).
- Symboles à l'échelle et orientés (galaxies, amas, nébuleuses…), noms
  usuels en français pour les objets les plus connus, fiche détaillée.
- « Mon matériel » : instruments, oculaires, caméras et Barlow/réducteurs
  de chacun (enregistrés sur l'appareil) ; grossissement, pupille de sortie,
  champ, échantillonnage ; cadre de l'oculaire ou du capteur sur la carte.
- « Catalogues et objets » : choix des catalogues, modes « Visuel » (selon
  la magnitude limite de l'instrument) et « Astrophoto grand champ » (selon
  la taille du champ), liste des objets visibles triée par hauteur.

## Planificateur de soirée (« Ce soir »)

- Météo de la nuit heure par heure (nuages bas, moyens, hauts, rafales,
  humidité) avec [Open-Meteo](https://open-meteo.com) (gratuit, sans clé),
  et un verdict : « Belle nuit en vue », « Éclaircies possibles » ou
  « Ciel couvert ». Les prévisions restent disponibles hors connexion.
- Frise de la nuit : jour, crépuscules, nuit noire, Lune levée, avec les
  nuages prévus par-dessus. Fenêtre de nuit noire sans Lune.
- « À voir cette nuit » : une sélection d'environ 55 incontournables classés
  en Débutant, Confirmé et Astrophoto, triés selon le temps passé au-dessus
  de 30°, avec l'heure et la hauteur au meilleur moment.
- Conseil de matériel du club pour chaque objet : instrument et grossissement
  en visuel, couple télescope + caméra en astrophoto (champ, remplissage,
  échantillonnage, mosaïque si nécessaire).
- Lieu par défaut : le terrain du club à Pernes-lès-Boulogne.

## Astro-Quiz du club

Un quiz d'astronomie à jouer ensemble : l'animateur projette la partie, les
membres répondent sur leur téléphone. Page `quiz.html`, accessible depuis le
menu Affichage de la carte.

- 72 questions en trois niveaux (Débutant, Intermédiaire, Expert), dont des
  questions sur le matériel du club, avec un « Le saviez-vous ? » après chaque
  réponse.
- Les joueurs rejoignent avec un QR code ou un code de 4 lettres. Points selon
  la rapidité, bonus de série, classement après chaque question et podium.
- Nombre de bonnes réponses de chacun dans le classement, sur le podium et
  sur le téléphone.
- « Profils des membres » sur l'ordinateur de l'animateur : parties jouées,
  bonnes réponses, taux de réussite, meilleur score et victoires de chaque
  membre (reconnu par son pseudo), mis à jour à chaque partie, à copier vers
  un autre ordinateur si besoin.
- Entraînement seul sur téléphone.
- « Questions du club » : ajouter ses propres questions, puis les copier vers
  l'ordinateur qui anime.
- Les téléphones se connectent directement à l'écran de l'animateur (WebRTC,
  bibliothèque PeerJS). Seule la mise en relation passe par le serveur public
  gratuit de PeerJS. Pour utiliser plutôt le futur serveur du club, construire
  avec `VITE_PEER_HOST`, `VITE_PEER_PORT`, `VITE_PEER_PATH` et
  `VITE_PEER_SECURE` (serveur [peerjs-server](https://github.com/peers/peerjs-server)).

## Menu du club (`index.html`) et outils

La page d'accueil est un menu en tuiles vers chaque appli. La carte du ciel et
le planificateur de soirée sont sur `carte.html` ; l'ancienne adresse
`outils.html` renvoie vers le menu.


- **Planétarium 3D** (`planetarium.html`) : le ciel en temps réel depuis le
  terrain du club, en WebGL (three.js). 41 000 étoiles colorées qui scintillent
  près de l’horizon, Voie lactée (panorama d’Axel Mellinger), constellations,
  ciel du jour et du crépuscule, Lune et planètes en 3D avec leurs phases et les
  anneaux de Saturne, paysage du Boulonnais et lueur de Boulogne. Zoom continu
  jusqu’aux vraies images du ciel (DSS2, Pan-STARRS, H-alpha, infrarouge WISE,
  Gaia, via hips2fits du CDS), fiche de chaque astre, recherche, voyage dans le
  temps, visite guidée commentée, mode projection, mode nuit rouge et « pointer
  le ciel » avec le téléphone. Adresse partageable :
  `planetarium.html?objet=M 31&date=2026-12-24T22:00&projection`.
- **Rendez-vous du ciel** (`compte.html`) : compte à rebours du prochain grand
  événement (éclipses visibles d'ici, étoiles filantes avec la gêne de la Lune,
  oppositions, élongations, pleines et nouvelles Lunes, saisons) et passages
  visibles de l'ISS sur 3 jours (orbite récupérée chez CelesTrak, calcul avec
  satellite.js).
- **Simulateur de cadrage** (`cadrage.html`) : un objet vu par chaque couple
  télescope + caméra du club, à l'échelle, avec le meilleur choix mis en avant,
  l'échantillonnage et la pleine Lune en comparaison.
- **Le voyage de la lumière** (`lumiere.html`) : l'étoile dont la lumière est
  partie à votre date de naissance, et une frise de l'histoire racontée par la
  lumière des étoiles.
- **Le ciel qui chante** (`chant.html`) : une constellation ou le ciel du soir
  transformés en musique (hauteur, éclat et couleur des étoiles).
- **Le système solaire sur la côte** (`echelle.html`) : le Soleil posé sur la
  plage, les planètes à l'échelle sur la carte (OpenStreetMap, Leaflet).
- **Étoiles filantes et bolides** (`meteores.html`) : essaims actifs de la nuit
  et taux attendu (calendrier IMO, Lune comprise), ciel animé où les météores
  partent des vrais radiants, comptage avec calcul du ZHR et export, formulaire
  « J'ai vu un bolide ! » (trajectoire tracée sur le ciel, essaim d'origine,
  carnet du club, liens Vigie-Ciel / IMO), couleurs, spectre et matière des
  météores et des météorites.
- **Aurores boréales** (`aurores.html`) : indice Kp prévu et vent solaire en
  direct (NOAA SWPC), seuils de visibilité pour le club, simulation de l'horizon
  nord selon Kp, ovale OVATION sur le globe (fonds Natural Earth via
  `world-atlas`) et modèle de secours hors connexion.

- **Espace membres** (`membres.html`) : fiche de membre (pseudo, instrument,
  pratiques), progression du parcours de formation et badges (niveaux, première
  observation, chasse aux 110 objets de Messier…), carnet d'observation
  (transparence, turbulence, notes, export CSV), galerie photo du club et carnet
  commun « Qui a vu… ? ». Version sans serveur : tout reste sur l'appareil, chaque
  membre envoie sa fiche (fichier JSON) à l'animateur, qui renvoie un « pack du
  club » à importer par tous. Photos réduites à 1600 px et gardées dans IndexedDB.
  **En ligne (Supabase)** : le site est relié au projet Supabase du club
  (adresse et clé publique dans `src/outils/en-ligne.ts`, remplaçables par
  `VITE_SUPABASE_URL` et `VITE_SUPABASE_PUBLISHABLE_KEY`) ; les membres se connectent par un lien reçu
  par e-mail ; fiche, progression, carnet et photos sont partagés en direct et
  retrouvés sur chaque appareil. Un nouveau compte attend la validation d'un
  animateur. Mise en place : créer un projet Supabase, coller
  `supabase/schema.sql` dans le SQL Editor, ajouter l'adresse du site dans
  Authentication → URL Configuration, puis nommer le premier animateur (voir la
  fin du script).

- **Labo astrophoto** (`labo.html`) : les membres traitent leurs propres images,
  entièrement dans le navigateur (rien n'est envoyé sur Internet).
  - Formats : FITS (8, 16, 32 bits, flottants, mono, Bayer ou RVB ; en-têtes
    NINA, ASIAIR, SharpCap…), RAW d'appareils photo (CR2, CR3, NEF, ARW, DNG,
    RAF… via LibRaw en WebAssembly, chargé seulement si besoin), TIFF 8/16/32
    bits, JPEG, PNG. Glisser-déposer de dossiers entiers, type de pose reconnu
    dans l'en-tête ou le nom du fichier.
  - Calibration : masters d'offsets, darks, flats et dark-flats (empilés avec
    rejet), carte des pixels chauds, correction cosmétique, dématriçage
    bilinéaire ou super-pixel.
  - Analyse : détection des étoiles, FWHM, rondeur, transparence, fond de ciel ;
    les images floues, voilées ou qui filent sont écartées (modifiable), la
    meilleure sert de référence.
  - Alignement par triangles d'étoiles (rotation quelconque, retournement au
    méridien compris), transformation affine, ré-échantillonnage bicubique.
  - Empilement : moyenne, médiane, rejet sigma, sigma winsorisé, percentile ;
    normalisation et pondération par le rapport signal sur bruit ; carte des
    rejets (satellites). Calcul par bandes, images compactées sur 16 bits et
    stockées sur le disque privé du navigateur (OPFS) quand elles ne tiennent
    pas en mémoire : un capteur APS-C de 26 Mpx passe.
  - Retouche en direct : retrait du gradient (modèle polynomial avec rejet des
    zones d'objet), fond neutre, calibration des couleurs sur les étoiles,
    retrait du vert, étirement automatique ou manuel avec protection des
    étoiles, saturation, bruit coloré, lissage du fond, netteté, loupe 100 %.
  - Export : PNG, JPEG, TIFF 16 bits, FITS 32 bits linéaire (pour Siril ou
    PixInsight), masters en FITS, fiche de l'image à copier.
  - Images d'exemple générées sur place (dérive, méridien, satellite, image
    floue, voile nuageux) pour découvrir l'outil sans ses propres fichiers.

Les distances d'étoiles (`public/outils/etoiles.json`) viennent du catalogue
[HYG v4.1](https://github.com/astronexus/HYG-Database) (licence CC BY-SA 4.0) ;
pour les régénérer : `node scripts/build-etoiles-distances.mjs hygdata_v41.csv`.

## Feuille de route

1. ✅ Carte du ciel de base
2. ✅ Catalogues et matériel (à venir : étoiles doubles, nébuleuses planétaires d'Abell)
3. Comètes, astéroïdes, novae/supernovae, ISS, mis à jour chaque jour ;
   liste « quoi observer ce soir »
4. Fonctions club (listes partagées, sites d'observation), puis pilotage GoTo

## Développement

```bash
npm install
npm run data   # prépare les données du ciel dans public/data
npm run dev    # serveur local
npm test       # tests des calculs astronomiques
npm run build  # version de production dans dist/
```

Chaque envoi sur `main` est testé puis mis en ligne automatiquement sur
GitHub Pages.

## Sources et licences des données

- Étoiles et constellations : [d3-celestial](https://github.com/ofrohn/d3-celestial)
  (licence BSD, © Olaf Frohn), d'après les catalogues Hipparcos et Tycho.
- Ciel profond : catalogue DSO de [Stellarium](https://github.com/Stellarium/stellarium)
  (licence GPL-2.0-or-later), compilé d'après SIMBAD, NED et les catalogues
  d'origine. Il est téléchargé au moment de la construction (`npm run data`).
- Rendu 3D : [three.js](https://threejs.org) (licence MIT).
- Voie lactée et images du zoom profond : relevés servis par
  [hips2fits](https://alasky.cds.unistra.fr/hips-image-services/hips2fits) (CDS, Strasbourg) :
  panorama d’Axel Mellinger, DSS2, Pan-STARRS1, Finkbeiner, AllWISE, Gaia DR3.
- Décodage RAW : [LibRaw](https://www.libraw.org) (LGPL 2.1 / CDDL 1.0) via
  [libraw-wasm](https://github.com/ybouane/LibRaw-Wasm) (licence ISC).
- Calculs : [astronomy-engine](https://github.com/cosinekitty/astronomy)
  (licence MIT, © Don Cross).
