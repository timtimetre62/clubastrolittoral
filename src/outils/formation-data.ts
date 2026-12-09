// Contenu du parcours de formation du club : quatre niveaux, des leçons courtes, un mini-quiz par leçon.

export interface Question { q: string; choix: string[]; bonne: number; pourquoi: string }
export type Calcul = 'main' | 'collecte' | 'grossissement' | 'echantillonnage' | 'pose' | 'empilement';
export interface Lecon {
  id: string; titre: string; duree: number; objectif: string;
  corps: string; retenir: string;
  outil?: [string, string]; calcul?: Calcul; quiz: Question[];
}
export interface Niveau { id: string; titre: string; badge: string; couleur: string; accroche: string; lecons: Lecon[] }

export const NIVEAUX: Niveau[] = [
  {
    id: 'n1', titre: 'Découvrir le ciel', badge: 'Explorateur du ciel', couleur: '#7fb2ff',
    accroche: 'Se repérer à l’œil nu, comprendre le mouvement du ciel et préparer ses yeux à la nuit.',
    lecons: [
      {
        id: 'n1-reperes', titre: 'Trouver l’étoile Polaire', duree: 8,
        objectif: 'Retrouver la Polaire en quelques secondes, été comme hiver.',
        corps: `<p>Tout commence par la <b>Grande Ourse</b>, la « casserole » de sept étoiles toujours visible depuis la Côte d’Opale. Prenez les deux étoiles du bord de la casserole, <b>Merak</b> puis <b>Dubhe</b>, et prolongez la ligne d’environ <b>cinq fois</b> leur écart : vous tombez sur la <b>Polaire</b>.</p>
          <p>La Polaire n’est pas brillante : une cinquantaine d’étoiles le sont davantage. Elle est précieuse parce qu’elle est presque immobile, à moins d’un degré du pôle nord céleste. De l’autre côté de la Polaire, à la même distance que la Grande Ourse, le « W » de <b>Cassiopée</b> sert de second repère quand la casserole est basse.</p>
          <p>Au club, la Polaire est à <b>51° de hauteur</b>, soit la latitude du terrain : c’est vrai partout sur Terre.</p>`,
        retenir: 'Merak → Dubhe, cinq fois plus loin : la Polaire. Sa hauteur au-dessus de l’horizon est égale à votre latitude.',
        outil: ['carte.html', 'Repérer la Grande Ourse ce soir sur la carte'],
        quiz: [
          { q: 'De combien prolonge-t-on la ligne Merak → Dubhe pour trouver la Polaire ?', choix: ['Une fois', 'Environ cinq fois', 'Environ vingt fois'], bonne: 1, pourquoi: 'Environ cinq fois l’écart entre les deux étoiles du bord de la casserole.' },
          { q: 'La Polaire est-elle l’étoile la plus brillante du ciel ?', choix: ['Oui', 'Non, une cinquantaine sont plus brillantes'], bonne: 1, pourquoi: 'Elle est moyenne (magnitude 2) ; c’est sa position presque fixe qui la rend utile.' },
          { q: 'À quelle hauteur voit-on la Polaire depuis le terrain du club ?', choix: ['Environ 23°', 'Environ 51°', 'Au zénith'], bonne: 1, pourquoi: 'La hauteur de la Polaire est égale à la latitude : 50,75° à Pernes-lès-Boulogne.' },
        ],
      },
      {
        id: 'n1-mouvement', titre: 'Le ciel tourne', duree: 7,
        objectif: 'Prévoir où sera une constellation dans deux heures ou dans trois mois.',
        corps: `<p>La Terre tourne sur elle-même : le ciel semble donc tourner autour de la Polaire, d’est en ouest, de <b>15° par heure</b> (360° en 24 h). Face au nord, la rotation se fait dans le sens inverse des aiguilles d’une montre.</p>
          <p>Les étoiles proches de la Polaire ne se couchent jamais : elles sont <b>circumpolaires</b>. Depuis le club, c’est le cas de toute étoile située à moins de 51° du pôle, comme la Grande Ourse ou Cassiopée.</p>
          <p>Le ciel se décale aussi d’un jour à l’autre : chaque étoile se lève environ <b>4 minutes plus tôt</b> chaque soir, soit 2 heures par mois. C’est pour cela qu’Orion est un repère d’hiver et le Triangle d’été… un repère d’été.</p>`,
        retenir: '15° par heure autour de la Polaire ; 2 heures d’avance par mois. Les circumpolaires ne se couchent jamais.',
        outil: ['carte.html', 'Faire avancer l’heure sur la carte du ciel'],
        quiz: [
          { q: 'De combien le ciel tourne-t-il en une heure ?', choix: ['1°', '15°', '45°'], bonne: 1, pourquoi: '360° en 24 heures, soit 15° par heure.' },
          { q: 'Qu’est-ce qu’une étoile circumpolaire ?', choix: ['Une étoile qui ne se couche jamais', 'Une étoile au-dessus de l’équateur', 'Une étoile variable'], bonne: 0, pourquoi: 'Elle tourne autour du pôle sans jamais passer sous l’horizon.' },
          { q: 'Une étoile se lève à 22 h ce soir. Vers quelle heure dans un mois ?', choix: ['Vers 22 h', 'Vers 20 h', 'Vers minuit'], bonne: 1, pourquoi: '4 minutes plus tôt chaque jour, soit environ 2 heures en un mois.' },
        ],
      },
      {
        id: 'n1-main', titre: 'Mesurer le ciel avec sa main', duree: 6,
        objectif: 'Estimer une distance dans le ciel sans aucun instrument.',
        corps: `<p>Bras tendu, votre main est un rapporteur. Ces valeurs sont à peu près les mêmes pour tout le monde, car les grandes mains vont avec les grands bras :</p>
          <ul><li>le <b>petit doigt</b> couvre environ <b>1°</b>, soit deux pleines Lunes ;</li><li><b>trois doigts</b> serrés, environ <b>5°</b> ;</li><li>le <b>poing</b> fermé, environ <b>10°</b> ;</li><li>la <b>main écartée</b>, du pouce au petit doigt, environ <b>20°</b>.</li></ul>
          <p>Exemple : la casserole de la Grande Ourse fait environ 25°, deux poings et demi. Le champ d’un chercheur 8×50 fait environ 5° : trois doigts.</p>`,
        retenir: 'Petit doigt 1°, trois doigts 5°, poing 10°, main écartée 20°. La Lune fait ½°.',
        calcul: 'main',
        quiz: [
          { q: 'Combien couvre un poing fermé, bras tendu ?', choix: ['Environ 1°', 'Environ 10°', 'Environ 45°'], bonne: 1, pourquoi: 'Environ 10°, pour presque tout le monde.' },
          { q: 'Quel est le diamètre apparent de la pleine Lune ?', choix: ['½°', '2°', '5°'], bonne: 0, pourquoi: 'Un demi-degré : le petit doigt cache deux pleines Lunes.' },
        ],
      },
      {
        id: 'n1-magnitude', titre: 'Éclat des étoiles et ciel noir', duree: 8,
        objectif: 'Lire une magnitude et préparer ses yeux pour voir le maximum.',
        corps: `<p>L’éclat d’un astre se mesure en <b>magnitudes</b>, une échelle à l’envers héritée des Grecs : plus le nombre est petit, plus l’astre est brillant. Sirius est à −1,5, la Polaire à 2, et l’œil voit jusqu’à 6 sous un ciel bien noir.</p>
          <p>Un écart de <b>5 magnitudes</b> correspond à un facteur <b>100</b> en lumière ; une magnitude vaut un facteur 2,5.</p>
          <p>Vos yeux ont besoin de <b>20 à 30 minutes</b> dans le noir pour s’adapter. Un seul coup de lampe blanche ou d’écran de téléphone efface cet effort : sur le terrain, utilisez une <b>lampe rouge</b> et le mode nuit des applis.</p>`,
        retenir: 'Petit nombre = brillant. 5 magnitudes = 100 fois. 20 à 30 minutes d’adaptation, lumière rouge uniquement.',
        outil: ['carte.html', 'Activer le mode nuit rouge de la carte'],
        quiz: [
          { q: 'Laquelle est la plus brillante ?', choix: ['Une étoile de magnitude 1', 'Une étoile de magnitude 4'], bonne: 0, pourquoi: 'L’échelle est inversée : le plus petit nombre est le plus brillant.' },
          { q: 'Une étoile de magnitude 1 est combien de fois plus brillante qu’une de magnitude 6 ?', choix: ['5 fois', '100 fois', '1 000 fois'], bonne: 1, pourquoi: '5 magnitudes d’écart correspondent à un facteur 100.' },
          { q: 'Quelle lumière utiliser sur le terrain ?', choix: ['Une lampe blanche puissante', 'Une lampe rouge faible', 'L’écran du téléphone au maximum'], bonne: 1, pourquoi: 'Le rouge faible préserve l’adaptation de l’œil à l’obscurité.' },
        ],
      },
      {
        id: 'n1-planetes', titre: 'Lune et planètes', duree: 7,
        objectif: 'Reconnaître une planète et choisir le bon moment pour la Lune.',
        corps: `<p>Les planètes se promènent le long de l’<b>écliptique</b>, la route du Soleil à travers les constellations du zodiaque. À l’œil nu, une planète <b>ne scintille presque pas</b> : c’est un petit disque, alors qu’une étoile est un point que la turbulence fait danser.</p>
          <p>Vénus et Jupiter sont les astres les plus brillants après la Lune. Saturne est jaune pâle, Mars orangée.</p>
          <p>La pleine Lune éclaire tout le ciel et efface le ciel profond. Pour observer la Lune elle-même, préférez les <b>premiers et derniers quartiers</b> : près du terminateur, la lumière rasante révèle le relief des cratères.</p>`,
        retenir: 'Une planète ne scintille pas et suit l’écliptique. La Lune se regarde au quartier, pas à la pleine Lune.',
        outil: ['echelle.html', 'Placer les planètes à l’échelle sur la plage'],
        quiz: [
          { q: 'Comment distinguer une planète d’une étoile à l’œil nu ?', choix: ['Elle scintille davantage', 'Elle ne scintille presque pas', 'Elle est toujours rouge'], bonne: 1, pourquoi: 'Son petit disque moyenne la turbulence, contrairement au point d’une étoile.' },
          { q: 'Quand les cratères lunaires sont-ils les plus spectaculaires ?', choix: ['À la pleine Lune', 'Près des quartiers, le long du terminateur'], bonne: 1, pourquoi: 'La lumière rasante allonge les ombres et fait ressortir le relief.' },
        ],
      },
    ],
  },
  {
    id: 'n2', titre: 'Comprendre son instrument', badge: 'Maître de l’instrument', couleur: '#ffd166',
    accroche: 'Lunette, Newton ou Schmidt-Cassegrain : ce qui compte vraiment, et comment mettre en station.',
    lecons: [
      {
        id: 'n2-familles', titre: 'Les trois familles d’instruments', duree: 8,
        objectif: 'Savoir ce que fait chaque type d’instrument du club et à quoi il sert le mieux.',
        corps: `<p><b>La lunette</b> (réfracteur) concentre la lumière avec une lentille. Image nette et contrastée, pas d’entretien, mais un grand diamètre coûte cher. Idéale pour les planètes, la Lune et l’astrophoto grand champ.</p>
          <p><b>Le télescope de Newton</b> utilise un miroir concave au fond du tube et un petit miroir plan qui renvoie l’image sur le côté. Le plus de diamètre pour le prix : roi du ciel profond, surtout en monture Dobson. Il demande une <b>collimation</b> régulière.</p>
          <p><b>Le Schmidt-Cassegrain</b> replie le trajet de la lumière entre deux miroirs : tube court, longue focale. Polyvalent et transportable, excellent sur les planètes.</p>`,
        retenir: 'Lunette = contraste sans entretien ; Newton = diamètre pas cher, à collimater ; Schmidt-Cassegrain = longue focale compacte.',
        quiz: [
          { q: 'Quel instrument donne le plus de diamètre pour le même prix ?', choix: ['La lunette', 'Le Newton', 'Les jumelles'], bonne: 1, pourquoi: 'Un miroir est bien moins cher à fabriquer qu’une lentille de même diamètre.' },
          { q: 'Quel réglage le Newton demande-t-il régulièrement ?', choix: ['La collimation', 'Le changement de lentille', 'Aucun'], bonne: 0, pourquoi: 'Aligner ses deux miroirs : c’est la collimation.' },
        ],
      },
      {
        id: 'n2-diametre', titre: 'Le diamètre fait tout', duree: 8,
        objectif: 'Comprendre pourquoi on parle d’un « 200 mm » et pas d’un « 300 × ».',
        corps: `<p>Le <b>diamètre</b> de l’objectif fixe deux qualités essentielles :</p>
          <ul><li>la <b>lumière collectée</b>, proportionnelle à la surface : un 200 mm reçoit <b>4 fois</b> plus de lumière qu’un 100 mm, et plus de 800 fois plus que votre œil ;</li>
          <li>la <b>finesse des détails</b> (pouvoir séparateur) : environ 116 divisé par le diamètre en mm, en secondes d’arc. Un 200 mm sépare deux étoiles distantes de 0,6″.</li></ul>
          <p>La <b>focale</b> et le <b>rapport F/D</b> (focale divisée par diamètre) disent si l’instrument est plutôt « rapide » et grand champ (F/D 4 à 6) ou plutôt « lent » et fort grossissement (F/D 10 et plus).</p>`,
        retenir: 'Lumière ∝ diamètre². Détails ≈ 116 / D(mm) secondes d’arc. F/D court = grand champ, F/D long = planètes.',
        calcul: 'collecte',
        quiz: [
          { q: 'Combien de fois plus de lumière un 200 mm reçoit-il par rapport à un 100 mm ?', choix: ['2 fois', '4 fois', '8 fois'], bonne: 1, pourquoi: 'La surface varie comme le carré du diamètre : 2² = 4.' },
          { q: 'Un instrument de 1 000 mm de focale et 200 mm de diamètre est ouvert à…', choix: ['F/2', 'F/5', 'F/10'], bonne: 1, pourquoi: '1 000 / 200 = 5.' },
        ],
      },
      {
        id: 'n2-grossissement', titre: 'Choisir son grossissement', duree: 8,
        objectif: 'Choisir le bon oculaire au lieu de grossir au maximum.',
        corps: `<p>Grossissement = <b>focale de l’instrument ÷ focale de l’oculaire</b>. Un 1 000 mm avec un oculaire de 25 mm grossit 40 fois.</p>
          <p>Le grossissement maximal utile est d’environ <b>2 fois le diamètre</b> en mm (400 × pour un 200 mm), et seulement les soirs de très bonne stabilité. Au-delà, l’image devient plus grande mais plus floue et plus sombre.</p>
          <p>Commencez toujours par le plus faible grossissement pour trouver l’objet, puis montez. La <b>pupille de sortie</b> (diamètre ÷ grossissement) idéale tourne autour de 2 à 4 mm pour le ciel profond, 1 mm environ pour les planètes.</p>`,
        retenir: 'G = F ÷ f. Maximum utile ≈ 2 × D(mm). On cherche au faible grossissement, on détaille au fort.',
        calcul: 'grossissement',
        quiz: [
          { q: 'Instrument de 1 200 mm, oculaire de 10 mm : quel grossissement ?', choix: ['12 ×', '120 ×', '1 200 ×'], bonne: 1, pourquoi: '1 200 ÷ 10 = 120.' },
          { q: 'Grossissement maximal utile d’une lunette de 80 mm ?', choix: ['Environ 160 ×', 'Environ 500 ×', 'Illimité'], bonne: 0, pourquoi: 'Environ 2 × 80 = 160 ×. Les boîtes qui annoncent 500 × mentent.' },
          { q: 'Par quel oculaire commencer pour trouver un objet ?', choix: ['Le plus long (faible grossissement)', 'Le plus court (fort grossissement)'], bonne: 0, pourquoi: 'Le faible grossissement donne le plus grand champ.' },
        ],
      },
      {
        id: 'n2-montures', titre: 'Les montures', duree: 7,
        objectif: 'Comprendre pourquoi une monture équatoriale doit être mise en station.',
        corps: `<p>La <b>monture azimutale</b> (et sa version Dobson) se déplace en hauteur et en direction, comme un appareil photo sur trépied. Simple et intuitive, mais pour suivre un astre il faut corriger sur les deux axes à la fois.</p>
          <p>La <b>monture équatoriale</b> a un axe parallèle à l’axe de rotation de la Terre : l’<b>axe polaire</b>. Une fois cet axe pointé vers le pôle céleste, un seul mouvement, à vitesse constante, suffit à suivre un astre toute la nuit. C’est indispensable pour l’astrophoto.</p>
          <p>Le réglage qui rend l’axe polaire parallèle à l’axe de la Terre s’appelle la <b>mise en station</b>. C’est la leçon suivante, avec un simulateur.</p>`,
        retenir: 'Azimutale = simple ; équatoriale = suivi sur un seul axe, à condition de mettre en station.',
        quiz: [
          { q: 'Vers où doit pointer l’axe polaire d’une monture équatoriale ?', choix: ['Vers le zénith', 'Vers le pôle céleste, près de la Polaire', 'Vers le sud'], bonne: 1, pourquoi: 'Il doit être parallèle à l’axe de rotation de la Terre.' },
          { q: 'Pourquoi l’équatoriale est-elle préférée en astrophoto ?', choix: ['Elle est plus légère', 'Elle suit le ciel avec un seul moteur, sans faire tourner le champ'], bonne: 1, pourquoi: 'Un seul axe tourne à vitesse constante, et l’image ne pivote pas pendant la pose.' },
        ],
      },
      {
        id: 'n2-station', titre: 'Mettre en station', duree: 12,
        objectif: 'Réussir une mise en station au viseur polaire en moins de cinq minutes.',
        corps: `<p>Trois étapes, toujours dans cet ordre :</p>
          <ol><li><b>Dégrossir</b> : trépied à niveau, pied marqué « N » vers le nord, échelle de latitude de la monture réglée sur <b>51°</b> pour le club.</li>
          <li><b>Calculer</b> où doit se trouver la Polaire : elle n’est pas exactement au pôle mais à environ <b>0,6°</b>, et tourne autour en 24 heures. Le simulateur donne sa position sur le cadran du viseur à l’heure voulue.</li>
          <li><b>Ajuster</b> uniquement avec les vis d’<b>altitude</b> (haut-bas) et d’<b>azimut</b> (gauche-droite) de la monture, jamais avec les mouvements du tube, jusqu’à poser la Polaire sur son repère.</li></ol>
          <p>Une erreur de 5′ est largement suffisante pour le visuel et l’astrophoto guidée.</p>`,
        retenir: 'Niveau, nord, latitude 51°, puis Polaire sur son repère avec les seules vis d’altitude et d’azimut.',
        outil: ['polaire.html', 'S’entraîner sur le simulateur de mise en station'],
        quiz: [
          { q: 'Sur quelle valeur régler l’échelle de latitude au club ?', choix: ['Environ 2°', 'Environ 51°', 'Environ 90°'], bonne: 1, pourquoi: 'La latitude du terrain : 50,75° N.' },
          { q: 'À quelle distance du pôle se trouve la Polaire ?', choix: ['Exactement dessus', 'Environ 0,6°', 'Environ 10°'], bonne: 1, pourquoi: 'Environ 0,6° aujourd’hui : d’où le petit cercle du viseur polaire.' },
          { q: 'Avec quoi déplace-t-on la Polaire dans le viseur ?', choix: ['Les mouvements du tube (ascension droite, déclinaison)', 'Les vis d’altitude et d’azimut de la monture'], bonne: 1, pourquoi: 'Seules ces vis déplacent l’axe polaire lui-même.' },
        ],
      },
    ],
  },
  {
    id: 'n3', titre: 'Observer', badge: 'Observateur confirmé', couleur: '#5fd39a',
    accroche: 'Préparer une soirée, trouver les objets et tirer le meilleur de chaque nuit.',
    lecons: [
      {
        id: 'n3-preparer', titre: 'Préparer sa soirée', duree: 7,
        objectif: 'Arriver au terrain avec un plan réaliste.',
        corps: `<p>Une bonne soirée se prépare l’après-midi :</p>
          <ul><li><b>Météo</b> : nébulosité, mais aussi vent et humidité (la rosée arrive vite sur la côte) ;</li>
          <li><b>Lune</b> : sa phase et ses heures de lever et de coucher décident si l’on fait du ciel profond ou du planétaire ;</li>
          <li><b>Nuit noire</b> : le ciel n’est vraiment noir que lorsque le Soleil est à plus de 18° sous l’horizon, ce qui n’arrive jamais de la fin mai au 20 juillet environ sur la Côte d’Opale ;</li>
          <li><b>Liste d’objets</b> : 5 à 10 objets bien placés, des plus faciles aux plus difficiles.</li></ul>
          <p>Prévoir aussi : vêtements chauds même en été, lampe rouge, carte, batterie chargée, résistance chauffante anti-buée.</p>`,
        retenir: 'Météo, Lune, nuit noire, liste courte, et de quoi lutter contre le froid et la buée.',
        outil: ['carte.html', 'Ouvrir le programme de la soirée'],
        quiz: [
          { q: 'Quand la nuit est-elle vraiment noire ?', choix: ['Dès le coucher du Soleil', 'Quand le Soleil est à plus de 18° sous l’horizon'], bonne: 1, pourquoi: 'C’est la fin du crépuscule astronomique.' },
          { q: 'La pleine Lune se lève au coucher du Soleil. Que prévoir ?', choix: ['Des galaxies faibles', 'La Lune elle-même, les planètes et les étoiles doubles'], bonne: 1, pourquoi: 'Le ciel est trop clair pour le ciel profond faible.' },
        ],
      },
      {
        id: 'n3-trouver', titre: 'Trouver un objet', duree: 9,
        objectif: 'Trouver un objet invisible à l’œil nu par sauts d’étoiles.',
        corps: `<p>Avant tout, <b>alignez le chercheur</b> sur le télescope, de jour sur un clocher lointain : l’objet centré dans le chercheur doit l’être dans l’oculaire.</p>
          <p>Ensuite, pratiquez le <b>saut d’étoile</b> : partez d’une étoile visible à l’œil nu proche de l’objet, puis avancez d’étoile en étoile dans le chercheur, en suivant la carte, jusqu’à la zone de l’objet. Mesurez les distances en champs de chercheur (5° environ).</p>
          <p>Exemple classique : M 13 se trouve au tiers de la ligne qui va d’Êta à Zêta Herculis, sur le côté ouest du « trapèze » d’Hercule.</p>`,
        retenir: 'Chercheur aligné de jour, puis sauts d’étoile d’un repère visible jusqu’à l’objet.',
        outil: ['cadrage.html', 'Voir le champ de chaque instrument du club'],
        quiz: [
          { q: 'Quand aligner le chercheur ?', choix: ['De jour, sur un objet terrestre lointain', 'Jamais, il est réglé d’usine'], bonne: 0, pourquoi: 'C’est plus facile et plus précis de jour, sur un repère fixe.' },
          { q: 'Que signifie « saut d’étoile » ?', choix: ['Changer d’oculaire', 'Aller de repère en repère jusqu’à l’objet', 'Observer une étoile variable'], bonne: 1, pourquoi: 'On chemine d’une étoile visible à l’autre, carte en main.' },
        ],
      },
      {
        id: 'n3-profond', titre: 'Voir le ciel profond', duree: 8,
        objectif: 'Voir réellement une galaxie faible, pas seulement la « trouver ».',
        corps: `<p>Les nébuleuses et galaxies sont faibles et étendues. Trois techniques font toute la différence :</p>
          <ul><li>la <b>vision décalée</b> : regardez légèrement à côté de l’objet. Les bâtonnets, plus sensibles à la faible lumière, sont en périphérie de la rétine ;</li>
          <li>le <b>temps</b> : restez une minute ou deux, de nouveaux détails apparaissent ;</li>
          <li>les <b>filtres</b> : un filtre UHC ou OIII renforce les nébuleuses gazeuses comme M 27, mais n’aide pas les galaxies.</li></ul>
          <p>Le catalogue <b>Messier</b> (110 objets) est le premier défi de tout observateur ; le catalogue <b>Caldwell</b> le complète.</p>`,
        retenir: 'Vision décalée, patience, et filtre UHC/OIII pour les nébuleuses gazeuses seulement.',
        quiz: [
          { q: 'Pourquoi la vision décalée aide-t-elle ?', choix: ['Elle évite les reflets', 'La périphérie de la rétine est plus sensible à la faible lumière'], bonne: 1, pourquoi: 'Les bâtonnets, très sensibles, se trouvent hors du centre de la rétine.' },
          { q: 'Sur quel objet un filtre OIII est-il le plus utile ?', choix: ['La galaxie M 31', 'La nébuleuse planétaire M 27'], bonne: 1, pourquoi: 'Les nébuleuses gazeuses émettent dans la raie de l’oxygène ; les galaxies non.' },
        ],
      },
      {
        id: 'n3-planetaire', titre: 'Planètes et turbulence', duree: 7,
        objectif: 'Reconnaître une bonne nuit planétaire et préparer l’instrument.',
        corps: `<p>Sur les planètes, l’ennemi est la <b>turbulence</b> de l’air (le « seeing ») : l’image ondule et les détails apparaissent par instants. Observez la planète quand elle est <b>haute</b>, loin des toits et des routes qui rayonnent la chaleur du jour.</p>
          <p>L’instrument doit être à la température de l’air : sortez-le <b>30 minutes à 1 heure</b> avant, surtout un Newton fermé ou un Schmidt-Cassegrain.</p>
          <p>Patience : les meilleurs détails (bandes de Jupiter, division de Cassini, calotte de Mars) se voient pendant les courts moments de calme.</p>`,
        retenir: 'Planète haute, instrument à température, et patience pour saisir les instants de calme.',
        outil: ['cadrage.html', 'Simuler Jupiter et Saturne avec le matériel du club'],
        quiz: [
          { q: 'Pourquoi sortir le télescope une heure avant ?', choix: ['Pour qu’il soit à la température de l’air', 'Pour charger la batterie'], bonne: 0, pourquoi: 'Un miroir plus chaud que l’air crée sa propre turbulence dans le tube.' },
          { q: 'Quand observer une planète ?', choix: ['Le plus haut possible dans le ciel', 'Juste au-dessus de l’horizon'], bonne: 0, pourquoi: 'On traverse moins d’atmosphère quand l’astre est haut.' },
        ],
      },
      {
        id: 'n3-phenomenes', titre: 'Étoiles filantes et aurores', duree: 6,
        objectif: 'Observer et signaler un phénomène de manière utile à la science.',
        corps: `<p>Les <b>étoiles filantes</b> sont des grains de poussière laissés par des comètes. Elles semblent venir d’un même point, le <b>radiant</b>, qui donne son nom à l’essaim (Perséides, Géminides…). Observez allongé, sans instrument, après minuit quand le radiant est haut.</p>
          <p>Les <b>aurores boréales</b> sont rares mais possibles depuis la Côte d’Opale lors des fortes tempêtes magnétiques (indice Kp de 7 ou plus). Un appareil photo les voit souvent avant l’œil.</p>
          <p>Un comptage soigné ou un bolide bien décrit (heure, direction, durée, couleur) est une donnée précieuse pour les réseaux d’observateurs.</p>`,
        retenir: 'Radiant haut, allongé, sans instrument. Aurore au Kp 7 et plus. Noter heure, direction et durée.',
        outil: ['meteores.html', 'Compter les étoiles filantes façon IMO'],
        quiz: [
          { q: 'Qu’est-ce que le radiant ?', choix: ['Le point d’où semblent venir les étoiles filantes d’un essaim', 'La plus brillante étoile filante'], bonne: 0, pourquoi: 'Effet de perspective : les grains arrivent parallèles, comme des flocons dans les phares.' },
          { q: 'Avec quel instrument observe-t-on les étoiles filantes ?', choix: ['Un fort grossissement', 'Les yeux seuls'], bonne: 1, pourquoi: 'Elles traversent de grandes régions du ciel : il faut le champ le plus large possible.' },
        ],
      },
    ],
  },
  {
    id: 'n4', titre: 'Astrophotographie', badge: 'Astrophotographe', couleur: '#ff9ec9',
    accroche: 'Échantillonnage, poses, images de calibration et empilement : les bases solides.',
    lecons: [
      {
        id: 'n4-echantillonnage', titre: 'L’échantillonnage', duree: 9,
        objectif: 'Associer la bonne caméra au bon instrument.',
        corps: `<p>L’<b>échantillonnage</b> est la portion de ciel vue par un pixel, en secondes d’arc : <b>206 × taille du pixel (µm) ÷ focale (mm)</b>.</p>
          <p>Sur la côte, la turbulence étale une étoile sur environ 2 à 4″. Pour en tirer le maximum, on vise <b>1 à 2″ par pixel</b> en ciel profond :</p>
          <ul><li>au-delà, on est <b>sous-échantillonné</b> : étoiles carrées, détails perdus ;</li><li>en deçà, on est <b>sur-échantillonné</b> : le signal est dilué sur trop de pixels, sans détail en plus.</li></ul>
          <p>En planétaire, c’est différent : on vise un rapport F/D d’environ 5 fois la taille du pixel (en µm), avec une Barlow.</p>`,
        retenir: 'Échantillonnage = 206 × pixel ÷ focale. Ciel profond : 1 à 2″/pixel sur la côte.',
        outil: ['cadrage.html', 'Comparer les caméras du club dans le simulateur'],
        calcul: 'echantillonnage',
        quiz: [
          { q: 'Pixels de 3,76 µm sur 1 000 mm de focale : quel échantillonnage ?', choix: ['0,78″/pixel', '7,8″/pixel', '78″/pixel'], bonne: 0, pourquoi: '206 × 3,76 ÷ 1 000 ≈ 0,78″ par pixel.' },
          { q: 'Que donne un fort sous-échantillonnage ?', choix: ['Des étoiles carrées', 'Des étoiles trop floues'], bonne: 0, pourquoi: 'Chaque étoile tient dans un ou deux pixels.' },
        ],
      },
      {
        id: 'n4-poses', titre: 'Temps de pose et suivi', duree: 8,
        objectif: 'Choisir un temps de pose qui ne fait pas filer les étoiles.',
        corps: `<p>Sur un <b>trépied fixe</b>, le ciel tourne pendant la pose. La <b>règle des 500</b> donne une pose maximale : <b>500 ÷ focale</b> (en équivalent plein format). Un 24 mm plein format tient 20 secondes, un 50 mm seulement 10.</p>
          <p>Sur une <b>monture motorisée</b>, la limite vient de la qualité de la mise en station et du suivi. Au-delà de quelques minutes ou de longues focales, on <b>autoguide</b> : une petite caméra surveille une étoile et corrige la monture en permanence.</p>
          <p>Plutôt qu’une seule très longue pose, on en fait <b>beaucoup de moyennes</b> que l’on empile.</p>`,
        retenir: 'Trépied fixe : 500 ÷ focale. Monture : bonne mise en station, puis autoguidage pour les longues poses.',
        outil: ['polaire.html', 'Voir l’effet d’une erreur de mise en station'],
        calcul: 'pose',
        quiz: [
          { q: 'Règle des 500 avec un objectif de 20 mm plein format ?', choix: ['5 s', '25 s', '100 s'], bonne: 1, pourquoi: '500 ÷ 20 = 25 secondes.' },
          { q: 'À quoi sert l’autoguidage ?', choix: ['À faire la mise au point', 'À corriger le suivi de la monture en permanence'], bonne: 1, pourquoi: 'Une caméra suit une étoile et envoie des corrections à la monture.' },
        ],
      },
      {
        id: 'n4-calibration', titre: 'Brutes, darks, flats et offsets', duree: 10,
        objectif: 'Savoir à quoi sert chaque série d’images et comment la faire.',
        corps: `<ul><li><b>Brutes</b> (lights) : les images du ciel elles-mêmes.</li>
          <li><b>Darks</b> : même temps de pose et même température, bouchon fermé. Ils enregistrent le signal thermique et les pixels chauds, que l’on soustrait.</li>
          <li><b>Flats</b> : une surface uniformément éclairée, sans toucher au réglage optique ni à la mise au point. Ils corrigent le vignetage et les ombres de poussières.</li>
          <li><b>Offsets</b> (bias) : poses les plus courtes possible, bouchon fermé. Ils mesurent le niveau électronique de base du capteur.</li></ul>
          <p>Le logiciel d’empilement (Siril, DeepSkyStacker…) combine automatiquement ces séries avec les brutes.</p>`,
        retenir: 'Darks = bruit thermique ; flats = vignetage et poussières ; offsets = niveau de base du capteur.',
        quiz: [
          { q: 'Quelles images corrigent les poussières sur le capteur ?', choix: ['Les darks', 'Les flats', 'Les offsets'], bonne: 1, pourquoi: 'Les flats enregistrent l’ombre des poussières et le vignetage.' },
          { q: 'Comment réaliser des darks ?', choix: ['Même pose et même température, bouchon fermé', 'Pose très courte, au ciel'], bonne: 0, pourquoi: 'Ils doivent reproduire le signal thermique des brutes.' },
          { q: 'Que ne faut-il surtout pas toucher entre les brutes et les flats ?', choix: ['La mise au point et l’orientation de la caméra', 'L’heure de l’ordinateur'], bonne: 0, pourquoi: 'Les poussières et le vignetage doivent rester à la même place.' },
        ],
      },
      {
        id: 'n4-empilement', titre: 'Empiler et traiter', duree: 8,
        objectif: 'Comprendre ce que l’empilement apporte vraiment.',
        corps: `<p>Chaque image contient le <b>signal</b> de l’objet et du <b>bruit</b> aléatoire. En empilant <i>n</i> images, le signal s’additionne et le bruit se moyenne : le rapport signal sur bruit augmente comme <b>√n</b>.</p>
          <p>Conséquence : passer de 10 à 40 poses double la qualité ; passer de 40 à 160 la double encore. Il faut quatre fois plus de temps pour chaque doublement.</p>
          <p>Le traitement vient ensuite : retrait du gradient de pollution lumineuse, étirement de l’histogramme (« stretch ») pour révéler les parties faibles, balance des couleurs, puis réduction raisonnable du bruit.</p>`,
        retenir: 'Qualité ∝ √(nombre de poses). Quatre fois plus de poses pour doubler le rapport signal sur bruit.',
        calcul: 'empilement',
        quiz: [
          { q: 'Combien de poses faut-il pour doubler le rapport signal sur bruit de 25 poses ?', choix: ['50', '100', '625'], bonne: 1, pourquoi: '√4 = 2 : il faut quatre fois plus de poses.' },
          { q: 'À quoi sert l’étirement de l’histogramme ?', choix: ['À révéler les parties faibles de l’objet', 'À supprimer les étoiles'], bonne: 0, pourquoi: 'Il éclaircit les tons sombres sans saturer les étoiles brillantes.' },
        ],
      },
    ],
  },
];

export const TOUTES_LECONS = NIVEAUX.flatMap((n) => n.lecons);
