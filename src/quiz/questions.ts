// Banque de questions du quiz, en trois niveaux.
// bonne = index de la bonne réponse dans `choix` (2 choix pour un vrai/faux).

export type NiveauQuiz = 1 | 2 | 3;

export interface Question {
  id: string;
  niveau: NiveauQuiz;
  q: string;
  choix: string[];
  bonne: number;
  info?: string; // « Le saviez-vous ? » affiché après la réponse
}

export const NOMS_NIVEAUX_QUIZ: Record<NiveauQuiz, string> = { 1: 'Débutant', 2: 'Intermédiaire', 3: 'Expert' };

const VF = ['Vrai', 'Faux'];

type Brute = [string, string[], number, string?];

const N1: Brute[] = [
  ['Quelle planète est la plus proche du Soleil ?', ['Vénus', 'Mercure', 'Mars', 'La Terre'], 1, 'Mercure fait le tour du Soleil en seulement 88 jours.'],
  ['Combien de temps met la lumière du Soleil pour nous parvenir ?', ['1 seconde', 'Environ 8 minutes', 'Environ 1 heure', 'Une journée'], 1, 'Environ 8 min 20 s : on voit toujours le Soleil tel qu’il était un peu avant.'],
  ['Quelle est la plus grande planète du système solaire ?', ['Saturne', 'Neptune', 'Jupiter', 'La Terre'], 2, 'On pourrait loger plus de 1 300 Terres dans Jupiter.'],
  ['À quoi sert l’étoile Polaire ?', ['À trouver le nord', 'À trouver le sud', 'À prévoir la météo', 'À annoncer l’hiver'], 0, 'Elle est presque dans l’axe de rotation de la Terre : tout le ciel semble tourner autour d’elle.'],
  ['Qu’est-ce qu’une « étoile filante » ?', ['Une étoile qui tombe', 'Une poussière qui brûle dans l’atmosphère', 'Un satellite', 'Une planète qui passe'], 1, 'Souvent un grain plus petit qu’un grain de sable, qui arrive à plus de 40 km/s.'],
  ['Combien y a-t-il de planètes dans le système solaire ?', ['7', '8', '9', '12'], 1, 'Pluton est classée planète naine depuis 2006.'],
  ['Quelle planète est surnommée la planète rouge ?', ['Vénus', 'Jupiter', 'Mars', 'Mercure'], 2, 'Sa couleur vient de l’oxyde de fer, de la rouille, qui couvre son sol.'],
  ['Combien de temps s’écoule entre deux pleines Lunes ?', ['7 jours', 'Environ 29,5 jours', '365 jours', '24 heures'], 1, 'C’est la lunaison, à l’origine de nos mois.'],
  ['Dans quelle constellation se trouve la « Grande Casserole » ?', ['Orion', 'Cassiopée', 'La Grande Ourse', 'Le Cygne'], 2],
  ['On voit toujours la même face de la Lune depuis la Terre.', VF, 0, 'La Lune tourne sur elle-même dans le même temps qu’elle tourne autour de la Terre.'],
  ['Quelle planète a les anneaux les plus spectaculaires ?', ['Jupiter', 'Saturne', 'Uranus', 'Mars'], 1, 'Visibles dès 30 fois de grossissement dans une petite lunette.'],
  ['Le Soleil est…', ['Une planète', 'Une étoile', 'Une galaxie', 'Une comète'], 1, 'Une étoile plutôt moyenne, parmi plus de 100 milliards dans notre galaxie.'],
  ['Comment s’appelle notre galaxie ?', ['Andromède', 'La Voie lactée', 'Le Grand Nuage', 'Le Tourbillon'], 1],
  ['Après la Lune, quel astre est le plus brillant du ciel de nuit ?', ['Sirius', 'L’étoile Polaire', 'Vénus', 'Mars'], 2, 'On l’appelle « l’étoile du Berger », mais c’est une planète.'],
  ['Les saisons viennent de la distance entre la Terre et le Soleil.', VF, 1, 'Elles viennent de l’inclinaison de l’axe de la Terre. Nous sommes même au plus près du Soleil début janvier.'],
  ['Quelle est l’étoile la plus brillante du ciel de nuit ?', ['Sirius', 'Véga', 'Bételgeuse', 'L’étoile Polaire'], 0, 'Sirius brille bas au sud-est les soirs d’hiver, sous Orion.'],
  ['Qui a été le premier homme à marcher sur la Lune ?', ['Youri Gagarine', 'Buzz Aldrin', 'Neil Armstrong', 'Thomas Pesquet'], 2, 'Le 21 juillet 1969 (heure française), lors de la mission Apollo 11.'],
  ['Les Pléiades sont…', ['Un amas d’étoiles', 'Une galaxie', 'Une planète', 'Une comète'], 0, 'Un amas de jeunes étoiles à environ 440 années-lumière.'],
  ['Les étoiles sont toujours là en plein jour, mais on ne les voit pas.', VF, 0, 'La lumière du Soleil diffusée par l’atmosphère les cache.'],
  ['En combien de temps la Station spatiale internationale fait-elle le tour de la Terre ?', ['Environ 1 h 30', '24 heures', 'Une semaine', 'Un mois'], 0, 'Elle file à environ 28 000 km/h, 400 km au-dessus de nos têtes.'],
  ['Quelle est la planète la plus chaude ?', ['Mercure', 'Vénus', 'Mars', 'Jupiter'], 1, 'Son épaisse atmosphère de gaz carbonique la chauffe à plus de 460 °C.'],
  ['Une année-lumière, c’est…', ['Une durée', 'Une distance', 'Une vitesse', 'Une luminosité'], 1, 'La distance parcourue par la lumière en un an : environ 9 460 milliards de km.'],
  ['Comment s’appelle la grande nébuleuse visible sous la ceinture d’Orion ?', ['La nébuleuse d’Orion', 'La nébuleuse du Crabe', 'Andromède', 'La Lagune'], 0, 'M42, une pouponnière d’étoiles à 1 300 années-lumière.'],
  ['Qu’est-ce qu’une éclipse de Lune ?', ['La Lune passe dans l’ombre de la Terre', 'La Lune cache le Soleil', 'La Lune disparaît pour un mois', 'Un nuage cache la Lune'], 0, 'Elle n’arrive qu’à la pleine Lune, et la Lune prend souvent une teinte rouge.'],
];

const N2: Brute[] = [
  ['Une étoile de magnitude 1 et une de magnitude 6 : laquelle est la plus brillante ?', ['Magnitude 1', 'Magnitude 6', 'Elles brillent pareil', 'Ça dépend de la couleur'], 0, 'Plus la magnitude est petite, plus l’astre est brillant : 5 magnitudes, c’est 100 fois plus de lumière.'],
  ['Quel est le rapport F/D du Newton 200/800 du club ?', ['f/2', 'f/4', 'f/8', 'f/10'], 1, '800 ÷ 200 = 4 : un instrument « rapide », parfait pour le ciel profond.'],
  ['Quel grossissement donne le 250/1200 du club avec un oculaire de 10 mm ?', ['25×', '120×', '250×', '1 200×'], 1, 'Grossissement = focale du télescope ÷ focale de l’oculaire.'],
  ['Que signifie le « M » de M31 ?', ['Magnitude', 'Messier', 'Milky Way', 'Moyen'], 1, 'Charles Messier listait ces objets flous pour ne pas les confondre avec des comètes.'],
  ['Combien d’objets compte le catalogue de Messier ?', ['42', '88', '110', '7 840'], 2],
  ['À quelle distance se trouve la galaxie d’Andromède ?', ['2,5 années-lumière', '2 500 années-lumière', 'Environ 2,5 millions d’années-lumière', '2,5 milliards d’années-lumière'], 2, 'C’est l’objet le plus lointain visible facilement à l’œil nu.'],
  ['Une nébuleuse planétaire, c’est…', ['Une planète en formation', 'Les couches éjectées par une étoile en fin de vie', 'Un nuage autour de Jupiter', 'Une galaxie naine'], 1, 'Le nom date de William Herschel, qui leur trouvait l’aspect d’un disque de planète.'],
  ['À quoi sert un filtre OIII ?', ['À observer le Soleil', 'À faire ressortir certaines nébuleuses', 'À foncer la Lune', 'À voir les planètes en couleur'], 1, 'Il ne laisse passer que la lumière de l’oxygène ionisé, comme aux Dentelles du Cygne.'],
  ['De quelle couleur sont les étoiles les plus chaudes ?', ['Rouges', 'Orange', 'Jaunes', 'Bleues'], 3, 'Plus de 10 000 °C en surface, contre environ 5 500 °C pour le Soleil.'],
  ['Bételgeuse, l’épaule d’Orion, est…', ['Une naine blanche', 'Une supergéante rouge', 'Une étoile à neutrons', 'Une planète'], 1, 'Placée au centre du système solaire, elle engloberait l’orbite de Mars.'],
  ['Le grossissement maximal utile d’un instrument vaut environ…', ['La focale en mm', '2 fois le diamètre en mm', '10 fois le diamètre', '100×, toujours'], 1, 'Au-delà, l’image grossit sans montrer plus de détails.'],
  ['Qu’est-ce que la collimation ?', ['Le réglage de l’alignement des miroirs', 'La mise au point', 'Le nettoyage de l’optique', 'La mise en station'], 0],
  ['Lequel n’est PAS un satellite de Jupiter découvert par Galilée ?', ['Io', 'Europe', 'Titan', 'Callisto'], 2, 'Titan tourne autour de Saturne. Le quatrième galiléen est Ganymède.'],
  ['Combien de temps faut-il à l’œil pour bien s’habituer au noir ?', ['30 secondes', '2 minutes', '20 à 30 minutes', '3 heures'], 2, 'Une seule lumière blanche suffit à tout recommencer.'],
  ['Pourquoi utilise-t-on une lampe rouge la nuit ?', ['Elle éclaire plus loin', 'Elle préserve la vision nocturne', 'Elle fait fuir les moustiques', 'Elle ne gêne pas les caméras'], 1],
  ['Sur une monture équatoriale, l’axe principal est pointé vers…', ['Le zénith', 'Le pôle céleste', 'Le Soleil', 'L’est'], 1, 'Un seul mouvement suffit alors à suivre les étoiles.'],
  ['L’écliptique, c’est…', ['La trajectoire apparente du Soleil dans le ciel', 'L’ombre de la Lune', 'Le bord de la Voie lactée', 'L’équateur céleste'], 0, 'Les planètes et la Lune se promènent toujours près de cette ligne.'],
  ['Quand ont lieu les Géminides, belle pluie d’étoiles filantes ?', ['Mi-août', 'Mi-décembre', 'Début janvier', 'Fin mars'], 1, 'Maximum vers le 13 ou 14 décembre, avec parfois plus de 100 météores par heure.'],
  ['Qu’est-ce qu’un amas globulaire ?', ['Une boule de centaines de milliers de vieilles étoiles', 'Un groupe de jeunes étoiles', 'Une galaxie sphérique', 'Un nuage de comètes'], 0, 'M13 dans Hercule en est le plus bel exemple de nos ciels.'],
  ['Quelle est la pupille de sortie d’un télescope de 200 mm à 40× ?', ['0,5 mm', '5 mm', '8 mm', '40 mm'], 1, 'Pupille de sortie = diamètre ÷ grossissement. Au-delà de 7 mm, l’œil perd de la lumière.'],
  ['La Lune s’éloigne de la Terre d’environ 3,8 cm par an.', VF, 0, 'Mesuré au laser grâce aux réflecteurs laissés par les missions Apollo.'],
  ['Dans quelle constellation se trouve le Double amas ?', ['Persée', 'Orion', 'Le Lion', 'La Lyre'], 0],
  ['Pourquoi laisser un télescope se mettre en température avant d’observer ?', ['Pour éviter la buée', 'Pour éviter les remous d’air qui brouillent l’image', 'Pour protéger le miroir', 'Pour que le moteur fonctionne'], 1, 'Plus le miroir est gros, plus il faut attendre : le 600 du club en a bien besoin.'],
  ['Quelle planète tourne couchée sur le côté ?', ['Neptune', 'Uranus', 'Saturne', 'Vénus'], 1, 'Son axe est incliné de 98°, sans doute après une collision géante.'],
];

const N3: Brute[] = [
  ['Quel échantillonnage donne une caméra à pixels de 3,76 µm sur 800 mm de focale ?', ['0,47″/pixel', '0,97″/pixel', '2,1″/pixel', '4,7″/pixel'], 1, 'Échantillonnage = 206,265 × pixel (µm) ÷ focale (mm).'],
  ['Règle des 500 : pose maximale sans filé d’étoiles avec un 50 mm en plein format ?', ['1 s', '10 s', '25 s', '50 s'], 1, '500 ÷ 50 = 10 s. Sur capteur APS-C, on divise encore par le facteur de recadrage.'],
  ['Que corrigent les images « dark » ?', ['Les poussières', 'Le vignetage', 'Le signal thermique et les pixels chauds', 'La pollution lumineuse'], 2],
  ['Que corrigent les images « flat » ?', ['Le vignetage et les poussières', 'Le bruit thermique', 'Le bruit de lecture', 'La turbulence'], 0],
  ['Quelle est la longueur d’onde de la raie H-alpha ?', ['486,1 nm', '500,7 nm', '656,3 nm', '1 000 nm'], 2, 'C’est elle qui donne leur rouge aux nébuleuses en émission.'],
  ['Dans une matrice de Bayer, quelle part des pixels est verte ?', ['25 %', '33 %', '50 %', '75 %'], 2, 'Deux verts, un rouge et un bleu par carré de 4 pixels.'],
  ['Comment augmente le rapport signal sur bruit avec le nombre N de poses ?', ['Comme N', 'Comme √N', 'Comme N²', 'Il ne change pas'], 1, 'Pour doubler le rapport signal sur bruit, il faut 4 fois plus de poses.'],
  ['Une étoile de type spectral M est…', ['Bleue et très chaude', 'Blanche', 'Jaune comme le Soleil', 'Rouge et froide'], 3, 'Environ 3 000 °C en surface. Le Soleil est de type G.'],
  ['Un parsec vaut environ…', ['1 année-lumière', '3,26 années-lumière', '100 unités astronomiques', '1 000 années-lumière'], 1],
  ['Pouvoir séparateur d’un 200 mm selon la limite de Dawes ?', ['0,1″', '0,58″', '2,3″', '5″'], 1, 'Limite de Dawes ≈ 116 ÷ diamètre en mm, en secondes d’arc.'],
  ['À quoi correspond la classe 1 de l’échelle de Bortle ?', ['Un ciel de centre-ville', 'Un ciel de banlieue', 'Un excellent ciel noir', 'Un ciel de pleine Lune'], 2, 'L’échelle va de 1 (ciel noir parfait) à 9 (centre-ville).'],
  ['En astronomie, le « seeing » désigne…', ['La transparence', 'La turbulence atmosphérique', 'La magnitude limite', 'La mise au point'], 1, 'C’est lui qui limite les détails planétaires, bien plus que le diamètre.'],
  ['Le « dithering » consiste à…', ['Empiler les images', 'Décaler légèrement le cadrage entre les poses', 'Refroidir la caméra', 'Corriger la mise au point'], 1, 'Cela élimine le bruit fixe et les pixels chauds lors de l’empilement.'],
  ['En quelle unité s’exprime l’ascension droite ?', ['En degrés', 'En heures, minutes, secondes', 'En radians', 'En années-lumière'], 1, '24 h font le tour du ciel : 1 h vaut 15°.'],
  ['Quel est le diamètre apparent de la pleine Lune ?', ['Environ 0,5°', 'Environ 2°', 'Environ 5°', 'Environ 10°'], 0, 'Un demi-degré, comme le Soleil : d’où les éclipses totales.'],
  ['Quel champ donne un capteur de 23,5 mm de large sur 1 200 mm de focale ?', ['0,3°', '1,1°', '3,4°', '11°'], 1, 'Avec l’ASI2600 au 250/1200 du club : de quoi cadrer M42 en entier.'],
  ['Qui a découvert la relation période-luminosité des céphéides ?', ['Edwin Hubble', 'Henrietta Leavitt', 'Annie Cannon', 'Cecilia Payne'], 1, 'En 1912. Elle a permis de mesurer les distances des galaxies.'],
  ['Quel objet de Messier n’est qu’une simple étoile double ?', ['M1', 'M40', 'M45', 'M102'], 1, 'M40, ou Winnecke 4, dans la Grande Ourse.'],
  ['Quelle supernova a donné naissance à la nébuleuse du Crabe ?', ['Celle de 1054', 'Celle de 1572', 'Celle de 1604', 'Celle de 1987'], 0, 'Des astronomes chinois l’ont vue en plein jour pendant 23 jours.'],
  ['Quelle est la focale du télescope de 600 mm à f/3,8 du club ?', ['600 mm', 'Environ 1 600 mm', 'Environ 2 280 mm', 'Environ 3 800 mm'], 2, '600 × 3,8 = 2 280 mm.'],
  ['À quoi sert un réducteur de focale 0,8× ?', ['À grossir davantage', 'À élargir le champ et raccourcir les poses', 'À corriger la turbulence', 'À observer le Soleil'], 1],
  ['Pourquoi refroidir une caméra astro à −10 °C ?', ['Pour réduire le bruit thermique', 'Pour éviter la buée sur l’objectif', 'Pour augmenter la résolution', 'Pour économiser la batterie'], 0, 'Le courant d’obscurité diminue environ de moitié tous les 6 °C.'],
  ['Une unité astronomique vaut environ…', ['15 millions de km', '150 millions de km', '1,5 milliard de km', '9 460 milliards de km'], 1, 'La distance moyenne entre la Terre et le Soleil.'],
  ['Quelle est la magnitude limite à l’œil nu sous un excellent ciel ?', ['Environ 3', 'Environ 4,5', 'Environ 6,5', 'Environ 9'], 2],
];

const construire = (n: NiveauQuiz, liste: Brute[]): Question[] =>
  liste.map(([q, choix, bonne, info], i) => ({ id: `n${n}-${i + 1}`, niveau: n, q, choix, bonne, info }));

export const QUESTIONS: Question[] = [...construire(1, N1), ...construire(2, N2), ...construire(3, N3)];
