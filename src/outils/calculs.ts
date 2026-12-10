// Calculs des outils du club, sans DOM : testables.

// ---------------------------------------------------------------- Le ciel qui chante

export const GAMMES: Record<string, number[]> = {
  pentatonique: [0, 2, 4, 7, 9],
  majeure: [0, 2, 4, 5, 7, 9, 11],
  mystere: [0, 1, 4, 5, 7, 8, 10], // mode phrygien dominant, ambiance orientale
};

/** Note (Hz) d'une valeur entre 0 et 1, sur 3 octaves de la gamme choisie, à partir du La 110 Hz. */
export function frequence(v: number, gamme: number[], octaves = 3, base = 110): number {
  const n = gamme.length * octaves;
  const k = Math.max(0, Math.min(n - 1, Math.round(v * (n - 1))));
  const demi = gamme[k % gamme.length] + 12 * Math.floor(k / gamme.length);
  return base * 2 ** (demi / 12);
}

/** Volume d'une étoile selon sa magnitude (les plus brillantes sonnent plus fort). */
export const volume = (mag: number) => Math.max(0.06, Math.min(1, 10 ** (-0.18 * (mag + 1))));


// ---------------------------------------------------------------- Rendez-vous du ciel

import * as A from 'astronomy-engine';
import * as S from 'satellite.js';
import type { Lieu } from '../astro';

export type TypeEvenement = 'eclipse' | 'etoiles-filantes' | 'planete' | 'lune' | 'saison' | 'iss';

export interface Evenement { date: Date; titre: string; detail: string; type: TypeEvenement; importance: 1 | 2 | 3 }

/**
 * Essaims de météores (calendrier IMO) : code, nom, début et fin d'activité [mois, jour],
 * maximum [mois, jour], radiant au maximum (AD°, Déc°), vitesse (km/s), ZHR, indice de population r,
 * constellation du radiant, particularité.
 */
export interface Essaim {
  code: string; nom: string; debut: [number, number]; fin: [number, number]; max: [number, number];
  ra: number; dec: number; v: number; zhr: number; r: number; radiant: string; note: string;
}
export const ESSAIMS_IMO: Essaim[] = [
  { code: 'QUA', nom: 'Quadrantides', debut: [12, 28], fin: [1, 12], max: [1, 4], ra: 230, dec: 49, v: 41, zhr: 80, r: 2.1, radiant: 'du Bouvier', note: 'Maximum très bref, quelques heures seulement.' },
  { code: 'LYR', nom: 'Lyrides', debut: [4, 14], fin: [4, 30], max: [4, 22], ra: 271, dec: 34, v: 49, zhr: 18, r: 2.1, radiant: 'de la Lyre', note: 'Le plus vieil essaim connu, observé depuis 2 700 ans.' },
  { code: 'ETA', nom: 'Êta Aquarides', debut: [4, 19], fin: [5, 28], max: [5, 6], ra: 338, dec: -1, v: 66, zhr: 50, r: 2.4, radiant: 'du Verseau', note: 'Poussières de la comète de Halley, radiant bas chez nous avant l’aube.' },
  { code: 'CAP', nom: 'Alpha Capricornides', debut: [7, 3], fin: [8, 15], max: [7, 30], ra: 307, dec: -10, v: 23, zhr: 5, r: 2.5, radiant: 'du Capricorne', note: 'Peu nombreuses mais lentes et souvent brillantes : des bolides !' },
  { code: 'PER', nom: 'Perséides', debut: [7, 17], fin: [8, 24], max: [8, 12], ra: 48, dec: 58, v: 59, zhr: 100, r: 2.2, radiant: 'de Persée', note: 'Les « larmes de saint Laurent », poussières de la comète Swift-Tuttle.' },
  { code: 'DRA', nom: 'Draconides', debut: [10, 6], fin: [10, 10], max: [10, 8], ra: 262, dec: 54, v: 20, zhr: 10, r: 2.6, radiant: 'du Dragon', note: 'Très variables : parfois presque rien, parfois une averse.' },
  { code: 'STA', nom: 'Taurides du Sud', debut: [9, 10], fin: [11, 20], max: [10, 10], ra: 32, dec: 9, v: 27, zhr: 5, r: 2.3, radiant: 'du Taureau', note: 'Lentes, riches en bolides, surtout certaines années.' },
  { code: 'ORI', nom: 'Orionides', debut: [10, 2], fin: [11, 7], max: [10, 21], ra: 95, dec: 16, v: 66, zhr: 20, r: 2.5, radiant: 'd’Orion', note: 'Elles aussi viennent de la comète de Halley.' },
  { code: 'NTA', nom: 'Taurides du Nord', debut: [10, 20], fin: [12, 10], max: [11, 12], ra: 58, dec: 22, v: 29, zhr: 5, r: 2.3, radiant: 'du Taureau', note: 'Lentes, riches en bolides de novembre.' },
  { code: 'LEO', nom: 'Léonides', debut: [11, 6], fin: [11, 30], max: [11, 17], ra: 152, dec: 22, v: 71, zhr: 15, r: 2.5, radiant: 'du Lion', note: 'Les plus rapides ; tempêtes historiques en 1833 et 1966.' },
  { code: 'GEM', nom: 'Géminides', debut: [12, 4], fin: [12, 20], max: [12, 14], ra: 112, dec: 33, v: 35, zhr: 150, r: 2.6, radiant: 'des Gémeaux', note: 'Le plus bel essaim de l’année, visible dès le soir.' },
  { code: 'URS', nom: 'Ursides', debut: [12, 17], fin: [12, 26], max: [12, 22], ra: 217, dec: 76, v: 33, zhr: 10, r: 3.0, radiant: 'de la Petite Ourse', note: 'Radiant circumpolaire, observable toute la nuit.' },
];
/** Pluies d'étoiles filantes principales : [nom, mois, jour du maximum, ZHR, radiant] (vue simplifiée). */
export const ESSAIMS: [string, number, number, number, string][] = ESSAIMS_IMO.filter((e) => e.zhr >= 10).map((e) => [e.nom, e.max[0], e.max[1], e.zhr, e.radiant]);

const PLANETES_SUP: [A.Body, string][] = [[A.Body.Mars, 'Mars'], [A.Body.Jupiter, 'Jupiter'], [A.Body.Saturn, 'Saturne'], [A.Body.Uranus, 'Uranus'], [A.Body.Neptune, 'Neptune']];
const NOMS_ECLIPSE: Record<string, string> = { penumbral: 'par la pénombre', partial: 'partielle', annular: 'annulaire', total: 'totale' };

const hauteur = (b: A.Body, t: Date, obs: A.Observer) => {
  const eq = A.Equator(b, t, obs, true, true);
  return A.Horizon(t, obs, eq.ra, eq.dec, 'normal').altitude;
};

/** Événements astronomiques entre `debut` et `debut + jours`, vus depuis le lieu. */
export function evenementsCiel(lieu: Lieu, debut: Date, jours: number): Evenement[] {
  const obs = new A.Observer(lieu.lat, lieu.lon, lieu.alt);
  const fin = new Date(debut.getTime() + jours * 86400e3);
  const res: Evenement[] = [];
  const dans = (d: Date) => d >= debut && d <= fin;

  for (let e = A.SearchLunarEclipse(debut); e.peak.date <= fin; e = A.NextLunarEclipse(e.peak)) {
    const h = hauteur(A.Body.Moon, e.peak.date, obs);
    res.push({
      date: e.peak.date, type: 'eclipse', importance: h > 0 && e.kind !== 'penumbral' ? 3 : 1,
      titre: `Éclipse de Lune ${NOMS_ECLIPSE[e.kind]}`,
      detail: h > 0 ? `Visible d’ici, Lune à ${h.toFixed(0)}° au maximum.` : 'Pas visible d’ici : la Lune sera sous l’horizon.',
    });
  }
  for (let e = A.SearchLocalSolarEclipse(debut, obs); e.peak.time.date <= fin; e = A.NextLocalSolarEclipse(e.peak.time, obs)) {
    if (e.peak.altitude <= 0) continue;
    res.push({
      date: e.peak.time.date, type: 'eclipse', importance: 3, titre: `Éclipse de Soleil ${NOMS_ECLIPSE[e.kind]}`,
      detail: `Visible d’ici : ${Math.round(e.obscuration * 100)} % du Soleil caché au maximum. Lunettes spéciales obligatoires !`,
    });
  }
  for (let q = A.SearchMoonQuarter(debut); q.time.date <= fin; q = A.NextMoonQuarter(q)) {
    if (q.quarter === 0) res.push({ date: q.time.date, type: 'lune', importance: 1, titre: 'Nouvelle Lune', detail: 'Les meilleures nuits pour le ciel profond.' });
    if (q.quarter === 2) res.push({ date: q.time.date, type: 'lune', importance: 1, titre: 'Pleine Lune', detail: 'Idéal pour observer… la Lune, moins pour les nébuleuses.' });
  }
  for (let an = debut.getUTCFullYear(); an <= fin.getUTCFullYear(); an++) {
    const s = A.Seasons(an);
    for (const [t, nom] of [[s.mar_equinox, 'Équinoxe de printemps'], [s.jun_solstice, 'Solstice d’été'], [s.sep_equinox, 'Équinoxe d’automne'], [s.dec_solstice, 'Solstice d’hiver']] as [A.AstroTime, string][]) {
      if (dans(t.date)) res.push({ date: t.date, type: 'saison', importance: 1, titre: nom, detail: nom.startsWith('Solstice d’hiver') ? 'La plus longue nuit de l’année.' : nom.startsWith('Solstice d’été') ? 'La nuit la plus courte : pas de vraie nuit noire chez nous.' : 'Jour et nuit de même durée.' });
    }
    for (const [nom, mois, jour, thz, radiant] of ESSAIMS) {
      // Le soir du maximum, vers 22 h en France (23 h UTC tombait déjà le lendemain à Paris).
      const d = new Date(Date.UTC(an, mois - 1, jour, 21));
      if (!dans(d)) continue;
      const lune = A.Illumination(A.Body.Moon, d).phase_fraction;
      res.push({
        date: d, type: 'etoiles-filantes', importance: thz >= 50 ? 3 : 2, titre: `Étoiles filantes : ${nom}`,
        detail: `Jusqu’à ${thz} météores par heure sous un ciel parfait, venant de la constellation ${radiant}. ${lune > 0.6 ? 'La Lune, très éclairée, en masquera beaucoup.' : lune < 0.3 ? 'Lune discrète : belle nuit en perspective.' : 'Lune moyennement gênante.'}`,
      });
    }
  }
  for (const [b, nom] of PLANETES_SUP) {
    const t = A.SearchRelativeLongitude(b, 0, debut).date;
    if (dans(t)) res.push({ date: t, type: 'planete', importance: b === A.Body.Mars || b === A.Body.Jupiter || b === A.Body.Saturn ? 3 : 1, titre: `Opposition de ${nom}`, detail: `${nom} au plus près et visible toute la nuit : le meilleur moment de l’année pour l’observer.` });
  }
  for (const [b, nom] of [[A.Body.Mercury, 'Mercure'], [A.Body.Venus, 'Vénus']] as [A.Body, string][]) {
    for (let t = debut; ;) {
      const e = A.SearchMaxElongation(b, t);
      if (e.time.date > fin) break;
      res.push({ date: e.time.date, type: 'planete', importance: b === A.Body.Venus ? 2 : 1, titre: `${nom} au plus loin du Soleil`, detail: `Élongation de ${e.elongation.toFixed(0)}°, à chercher ${e.visibility === 'evening' ? 'le soir à l’ouest après le coucher du Soleil' : 'le matin à l’est avant le lever du Soleil'}.` });
      t = new Date(e.time.date.getTime() + 86400e3);
    }
  }
  return res.sort((a, b) => a.date.getTime() - b.date.getTime());
}

/** Décompte « dans 3 j 4 h 12 min ». */
export function decompte(ms: number): string {
  if (ms <= 0) return 'maintenant';
  const j = Math.floor(ms / 86400e3), h = Math.floor((ms % 86400e3) / 3600e3), m = Math.floor((ms % 3600e3) / 60e3), s = Math.floor((ms % 60e3) / 1000);
  return j > 0 ? `${j} j ${h} h ${String(m).padStart(2, '0')} min` : h > 0 ? `${h} h ${String(m).padStart(2, '0')} min ${String(s).padStart(2, '0')} s` : `${m} min ${String(s).padStart(2, '0')} s`;
}

// ---------------------------------------------------------------- Passages de l'ISS

export interface Passage { debut: Date; max: Date; fin: Date; hMax: number; azDebut: number; azFin: number; magnitude: number }

const RT = 6371; // rayon terrestre, km

/** L'ISS est-elle éclairée par le Soleil (hors de l'ombre cylindrique de la Terre) ? */
function eclairee(p: { x: number; y: number; z: number }, t: Date): boolean {
  const s = A.GeoVector(A.Body.Sun, t, true);
  const n = Math.hypot(s.x, s.y, s.z), u = [s.x / n, s.y / n, s.z / n];
  const prod = p.x * u[0] + p.y * u[1] + p.z * u[2];
  if (prod > 0) return true;
  const perp = Math.hypot(p.x - prod * u[0], p.y - prod * u[1], p.z - prod * u[2]);
  return perp > RT;
}

/**
 * Passages visibles de l'ISS : au-dessus de 10°, dans un ciel assez sombre
 * (Soleil sous −6°) et l'ISS éclairée par le Soleil.
 */
export function passagesISS(tle1: string, tle2: string, lieu: Lieu, debut: Date, heures = 72, pasS = 20): Passage[] {
  const sat = S.twoline2satrec(tle1, tle2);
  const obsGeo = { latitude: S.degreesToRadians(lieu.lat), longitude: S.degreesToRadians(lieu.lon), height: lieu.alt / 1000 };
  const obsA = new A.Observer(lieu.lat, lieu.lon, lieu.alt);
  const res: Passage[] = [];
  let cur: (Passage & { vu: boolean }) | null = null;
  for (let ms = debut.getTime(); ms <= debut.getTime() + heures * 3600e3; ms += pasS * 1000) {
    const t = new Date(ms);
    const pv = S.propagate(sat, t);
    if (!pv || typeof pv.position !== 'object') continue;
    const gmst = S.gstime(t);
    const look = S.ecfToLookAngles(obsGeo, S.eciToEcf(pv.position, gmst));
    const h = (look.elevation * 180) / Math.PI, az = ((look.azimuth * 180) / Math.PI + 360) % 360;
    const visible = h >= 10 && hauteur(A.Body.Sun, t, obsA) < -6 && eclairee(pv.position, t);
    if (visible) {
      if (!cur) cur = { debut: t, max: t, fin: t, hMax: h, azDebut: az, azFin: az, magnitude: 0, vu: true };
      cur.fin = t; cur.azFin = az;
      if (h > cur.hMax) { cur.hMax = h; cur.max = t; }
    } else if (cur) {
      // magnitude approximative : −3,5 au zénith, plus faible près de l'horizon
      cur.magnitude = Math.round((-3.6 + 2.2 * (1 - Math.sin((cur.hMax * Math.PI) / 180))) * 10) / 10;
      const { vu: _vu, ...p } = cur; res.push(p); cur = null;
    }
  }
  return res;
}

export const POINTS_CARDINAUX = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO'];
export const cardinal = (az: number) => POINTS_CARDINAUX[Math.round(az / 22.5) % 16];

// ---------------------------------------------------------------- Système solaire à l'échelle

/** [nom, diamètre équatorial en km, demi-grand axe en millions de km, couleur]. */
export const CORPS_ECHELLE: [string, number, number, string][] = [
  ['Soleil', 1392700, 0, '#ffcf4a'], ['Mercure', 4879, 57.9, '#b9a99a'], ['Vénus', 12104, 108.2, '#f1dcae'],
  ['Terre', 12756, 149.6, '#4f8fe8'], ['Mars', 6792, 227.9, '#e0623a'], ['Jupiter', 142984, 778.5, '#d9b58a'],
  ['Saturne', 120536, 1433.5, '#e9d29a'], ['Uranus', 51118, 2872.5, '#9fe3e8'], ['Neptune', 49528, 4495.1, '#5a7ff0'],
];

export const KM_ANNEE_LUMIERE = 9.4607e12;
export const PROXIMA_AL = 4.2465;

/** Objet du quotidien de taille comparable (taille en mm). */
export function objetComparable(mm: number): string {
  const t: [number, string][] = [
    [0.3, 'un grain de poussière'], [1, 'un grain de sel'], [2.5, 'une tête d’épingle'], [5, 'un grain de poivre'],
    [9, 'un petit pois'], [16, 'une bille'], [30, 'une noisette'], [50, 'une balle de golf'], [80, 'une orange'],
    [130, 'un pamplemousse'], [260, 'un ballon de foot'], [700, 'un ballon de gym'], [1500, 'une roue de vélo'], [Infinity, 'une voiture'],
  ];
  return t.find(([max]) => mm <= max)![1];
}

/** Taille et distance à l'échelle (mètres) pour un Soleil de `soleilM` mètres de diamètre. */
export function echelle(soleilM: number) {
  const k = soleilM / 1392700; // mètres par km réel
  return CORPS_ECHELLE.map(([nom, d, a, couleur]) => ({ nom, couleur, tailleMm: d * k * 1000, distanceM: a * 1e6 * k, aKm: a * 1e6, d }));
}

/** Point à `distanceM` mètres dans la direction `capDeg` (0 = nord), sur une Terre sphérique. */
export function pointA(lat: number, lon: number, distanceM: number, capDeg: number): [number, number] {
  const R = 6371000, d = distanceM / R, c = (capDeg * Math.PI) / 180, p1 = (lat * Math.PI) / 180, l1 = (lon * Math.PI) / 180;
  const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(c));
  const l2 = l1 + Math.atan2(Math.sin(c) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2));
  return [(p2 * 180) / Math.PI, (((l2 * 180) / Math.PI + 540) % 360) - 180];
}

export function fmtLongueur(m: number): string {
  if (m < 0.01) return `${(m * 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} mm`;
  if (m < 1) return `${(m * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} cm`;
  if (m < 1000) return `${Math.round(m).toLocaleString('fr-FR')} m`;
  return `${(m / 1000).toLocaleString('fr-FR', { maximumFractionDigits: m < 10000 ? 2 : 0 })} km`;
}

// ---------------------------------------------------------------- Voyage de la lumière

export interface EtoileDist { mag: number; dec: number; al: number }

/** Années écoulées (décimales) entre deux dates. */
export const anneesEntre = (a: Date, b: Date) => (b.getTime() - a.getTime()) / (365.25 * 86400e3);

/**
 * Étoiles visibles depuis la latitude donnée dont la lumière a voyagé `ans` années
 * (à `tolerance` près, en proportion), les plus brillantes d'abord.
 */
export function etoilesPourAge<T extends EtoileDist>(etoiles: T[], ans: number, lat: number, tolerance = 0.02, magMax = 6): T[] {
  const ecart = Math.max(0.5, ans * tolerance);
  return etoiles
    .filter((e) => e.al > 0 && e.mag <= magMax && e.dec > lat - 90 + 5 && Math.abs(e.al - ans) <= ecart)
    .sort((a, b) => a.mag - b.mag || Math.abs(a.al - ans) - Math.abs(b.al - ans));
}

/** Moments d'histoire : [année, événement]. Années négatives = avant notre ère. */
export const HISTOIRE: [number, string][] = [
  [2024, 'les Jeux olympiques de Paris'], [2012, 'l’arrivée du robot Curiosity sur Mars'], [2006, 'Pluton est déclassée en planète naine'],
  [1998, 'la France championne du monde de football'], [1990, 'le lancement du télescope spatial Hubble'], [1989, 'la chute du mur de Berlin'],
  [1986, 'le passage de la comète de Halley'], [1977, 'le lancement des sondes Voyager'], [1969, 'les premiers pas sur la Lune'],
  [1961, 'le vol de Youri Gagarine'], [1957, 'le lancement de Spoutnik'], [1944, 'le Débarquement et la Libération'],
  [1930, 'la découverte de Pluton'], [1914, 'le début de la Première Guerre mondiale'], [1903, 'le premier vol des frères Wright'],
  [1895, 'la première séance de cinéma des frères Lumière'], [1889, 'l’inauguration de la tour Eiffel'], [1846, 'la découverte de Neptune grâce aux calculs de Le Verrier'],
  [1815, 'la bataille de Waterloo'], [1789, 'la Révolution française'], [1781, 'la découverte d’Uranus par Herschel'],
  [1687, 'la publication des lois de Newton'], [1666, 'la création de l’Académie des sciences'], [1643, 'le début du règne de Louis XIV'],
  [1610, 'Galilée découvre les lunes de Jupiter'], [1543, 'Copernic place le Soleil au centre'], [1492, 'le premier voyage de Christophe Colomb'],
  [1429, 'Jeanne d’Arc à Orléans'], [1347, 'l’arrivée de la peste noire en Europe'], [1163, 'le début de la construction de Notre-Dame de Paris'],
  [1066, 'la conquête de l’Angleterre par Guillaume, parti de la côte normande'], [1054, 'l’explosion de la supernova du Crabe'], [800, 'le couronnement de Charlemagne'],
  [-52, 'la bataille d’Alésia'], [-776, 'les premiers Jeux olympiques'], [-2560, 'la construction de la grande pyramide de Khéops'],
];

/** Année (décimale) où est partie la lumière reçue à `date` d'une étoile à `al` années-lumière. */
export const anneeDepart = (al: number, date: Date) => date.getUTCFullYear() + date.getUTCMonth() / 12 - al;

// ---------------------------------------------------------------- Simulateur de cadrage

/** Champ (minutes d'arc) d'un capteur sur une focale. */
export const champCapteur = (mm: number, focale: number) => (2 * Math.atan(mm / (2 * focale)) * 180) / Math.PI * 60;

/** Verdict de cadrage selon la part de la largeur du champ occupée par l'objet. */
export function verdictCadrage(remplissage: number): { mot: string; classe: 'petit' | 'bon' | 'grand' | 'trop' } {
  if (remplissage > 1) return { mot: 'Déborde : mosaïque ou focale plus courte', classe: 'trop' };
  if (remplissage > 0.85) return { mot: 'Très serré', classe: 'grand' };
  if (remplissage >= 0.25) return { mot: 'Beau cadrage', classe: 'bon' };
  return { mot: 'Petit dans l’image', classe: 'petit' };
}

/** Échantillonnage (″/pixel) et avis pour un ciel côtier (turbulence de 2 à 3″). */
export function avisEchantillonnage(pixelUm: number, focale: number): { val: number; avis: string } {
  const val = (206.265 * pixelUm) / focale;
  return { val, avis: val < 0.6 ? 'suréchantillonné : binning 2×2 conseillé' : val > 3 ? 'sous-échantillonné : étoiles carrées' : 'adapté à notre ciel' };
}

/** Générateur pseudo-aléatoire reproductible (même objet = même dessin). */
export function melangeur(graine: number): () => number {
  let s = Math.abs(Math.floor(graine)) % 2147483646 + 1;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}
