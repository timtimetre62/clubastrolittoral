// Étoiles filantes, bolides et aurores : calculs sans DOM, testables.
import * as A from 'astronomy-engine';
import type { Lieu } from '../astro';
import { ESSAIMS_IMO, type Essaim } from './calculs';

export { ESSAIMS_IMO, type Essaim };
const RAD = Math.PI / 180;
const JOUR = 86400e3;

// ---------------------------------------------------------------- Activité des essaims

/** Largeur (jours, décroissance e) avant et après le maximum, d'après la forme des profils IMO. */
const LARGEURS: Record<string, [number, number]> = {
  QUA: [0.4, 0.4], LYR: [1, 1], ETA: [5, 5], CAP: [8, 8], PER: [3, 1.5], DRA: [0.5, 0.5], STA: [15, 15],
  ORI: [4, 4], NTA: [12, 12], LEO: [1, 1], GEM: [2, 0.8], URS: [0.7, 0.7],
};

/** Date (UTC midi) d'un [mois, jour] pour l'année donnée. */
const dateMJ = (an: number, [m, j]: [number, number]) => new Date(Date.UTC(an, m - 1, j, 12));

/** Maximum de l'essaim le plus proche de la date, et écart en jours (négatif avant le maximum). */
export function ecartAuMax(e: Essaim, date: Date): { max: Date; jours: number } {
  const an = date.getUTCFullYear();
  let best = { max: dateMJ(an, e.max), jours: Infinity };
  for (const a of [an - 1, an, an + 1]) {
    const m = dateMJ(a, e.max);
    const j = (date.getTime() - m.getTime()) / JOUR;
    if (Math.abs(j) < Math.abs(best.jours)) best = { max: m, jours: j };
  }
  return best;
}

/** L'essaim est-il actif à cette date (période d'activité IMO) ? */
export function actif(e: Essaim, date: Date): boolean {
  const { max, jours } = ecartAuMax(e, date);
  const an = max.getUTCFullYear();
  let deb = dateMJ(an, e.debut), fin = dateMJ(an, e.fin);
  if (deb > max) deb = dateMJ(an - 1, e.debut); // période à cheval sur deux années (Quadrantides)
  if (fin < max) fin = dateMJ(an + 1, e.fin);
  const avant = (max.getTime() - deb.getTime()) / JOUR, apres = (fin.getTime() - max.getTime()) / JOUR;
  return jours >= -avant - 0.5 && jours <= apres + 0.5;
}

/** ZHR attendu à cette date : profil exponentiel autour du maximum, 0 hors période d'activité. */
export function zhrDuJour(e: Essaim, date: Date): number {
  if (!actif(e, date)) return 0;
  const { jours } = ecartAuMax(e, date);
  const [av, ap] = LARGEURS[e.code] ?? [3, 3];
  return e.zhr * Math.exp(-Math.abs(jours) / (jours < 0 ? av : ap));
}

/** Radiant à cette date : il dérive vers l'est d'environ 1° par jour, à cause du mouvement de la Terre. */
export function radiantDuJour(e: Essaim, date: Date): { ra: number; dec: number } {
  const { jours } = ecartAuMax(e, date);
  return { ra: (((e.ra + jours) % 360) + 360) % 360, dec: e.dec };
}

/** Position horizontale (degrés) d'un point du ciel (AD et Déc en degrés). */
export function horizontal(ra: number, dec: number, date: Date, lieu: Lieu): { alt: number; az: number } {
  const lst = (A.SiderealTime(date) * 15 + lieu.lon) * RAD;
  const H = lst - ra * RAD, d = dec * RAD, p = lieu.lat * RAD;
  const sinAlt = Math.sin(d) * Math.sin(p) + Math.cos(d) * Math.cos(p) * Math.cos(H);
  const alt = Math.asin(sinAlt);
  const az = Math.atan2(-Math.cos(d) * Math.sin(H), Math.sin(d) * Math.cos(p) - Math.cos(d) * Math.sin(p) * Math.cos(H));
  return { alt: alt / RAD, az: ((az / RAD) + 360) % 360 };
}

/** Magnitude limite effective : la Lune éclaire le ciel et fait perdre jusqu'à 2 magnitudes. */
export function lmAvecLune(lm: number, date: Date, lieu: Lieu): number {
  const obs = new A.Observer(lieu.lat, lieu.lon, lieu.alt);
  const eq = A.Equator(A.Body.Moon, date, obs, true, true);
  const h = A.Horizon(date, obs, eq.ra, eq.dec).altitude;
  if (h <= 0) return lm;
  const f = A.Illumination(A.Body.Moon, date).phase_fraction;
  return lm - 2 * f * Math.sqrt(Math.sin(h * RAD));
}

/**
 * Taux horaire visible (HR) attendu : ZHR × sin(hauteur du radiant) / r^(6,5 − Lm).
 * Le ZHR est défini pour un radiant au zénith sous un ciel de magnitude limite 6,5.
 */
export function tauxAttendu(zhr: number, hauteurRadiant: number, lm: number, r: number): number {
  if (hauteurRadiant <= 0 || zhr <= 0) return 0;
  return (zhr * Math.sin(hauteurRadiant * RAD)) / r ** (6.5 - lm);
}

/**
 * ZHR observé (méthode IMO) : N · F · r^(6,5 − Lm) / (Teff · sin hr), avec F = 1/(1 − k), k = part du champ masquée.
 * Erreur statistique : ZHR / √N.
 */
export function zhrObserve(n: number, teffH: number, lm: number, hauteurRadiant: number, r: number, k = 0): { zhr: number; erreur: number } | null {
  if (teffH <= 0 || hauteurRadiant <= 0 || k >= 1) return null;
  const sin = Math.sin(Math.max(hauteurRadiant, 1) * RAD);
  const zhr = (n * (1 / (1 - k)) * r ** (6.5 - lm)) / (teffH * sin);
  return { zhr, erreur: n > 0 ? zhr / Math.sqrt(n) : 0 };
}

export interface EssaimDuSoir {
  e: Essaim; zhr: number; radiant: { ra: number; dec: number };
  meilleure: Date; hauteurMax: number; hrMax: number; leverRadiant: Date | null;
}

/** Essaims actifs la nuit commençant à `soir`, avec le meilleur moment et le taux attendu (Lm donnée, Lune comprise). */
export function essaimsDeLaNuit(soir: Date, finNuit: Date, lieu: Lieu, lm: number): EssaimDuSoir[] {
  const res: EssaimDuSoir[] = [];
  for (const e of ESSAIMS_IMO) {
    const milieu = new Date((soir.getTime() + finNuit.getTime()) / 2);
    const zhr = zhrDuJour(e, milieu);
    if (zhr <= 0) continue;
    const radiant = radiantDuJour(e, milieu);
    let meilleure = soir, hauteurMax = -90, hrMax = 0, leverRadiant: Date | null = null, avant = -90;
    for (let t = soir.getTime(); t <= finNuit.getTime(); t += 15 * 60e3) {
      const d = new Date(t);
      const h = horizontal(radiant.ra, radiant.dec, d, lieu).alt;
      if (avant <= 0 && h > 0 && t > soir.getTime()) leverRadiant = d;
      avant = h;
      const hr = tauxAttendu(zhrDuJour(e, d), h, lmAvecLune(lm, d, lieu), e.r);
      if (hr > hrMax || (hrMax === 0 && h > hauteurMax)) { hrMax = Math.max(hr, hrMax); meilleure = d; }
      hauteurMax = Math.max(hauteurMax, h);
    }
    res.push({ e, zhr, radiant, meilleure, hauteurMax, hrMax, leverRadiant });
  }
  return res.sort((a, b) => b.hrMax - a.hrMax);
}

/** Météores sporadiques : environ 10 par heure sous un ciel parfait, plus nombreux avant l'aube. */
export function sporadiques(date: Date, lieu: Lieu, lm: number): number {
  // L'apex (direction du mouvement de la Terre) culmine vers 6 h du matin, heure solaire.
  const heureSolaire = ((date.getUTCHours() + date.getUTCMinutes() / 60 + lieu.lon / 15) % 24 + 24) % 24;
  const facteur = 0.6 + 0.4 * Math.cos(((heureSolaire - 6) / 24) * 2 * Math.PI);
  return (10 * facteur) / 3 ** (6.5 - lm);
}

// ---------------------------------------------------------------- Bolides : association à un essaim

export interface PointCiel { az: number; alt: number }
const vect = ({ az, alt }: PointCiel): [number, number, number] =>
  [Math.cos(alt * RAD) * Math.cos(az * RAD), Math.cos(alt * RAD) * Math.sin(az * RAD), Math.sin(alt * RAD)];
const pv = (a: number[], b: number[]): [number, number, number] => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const ps = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norme = (a: number[]) => { const l = Math.hypot(a[0], a[1], a[2]); return a.map((x) => x / l) as [number, number, number]; };

/** Distance angulaire (degrés) entre deux points du ciel. */
export const distanceAng = (a: PointCiel, b: PointCiel) => Math.acos(Math.max(-1, Math.min(1, ps(vect(a), vect(b))))) / RAD;

/**
 * Le radiant est-il compatible avec la trajectoire ? Il doit se trouver sur le prolongement
 * de la trace, en arrière du point de départ (le météore « fuit » son radiant).
 * Renvoie l'écart au grand cercle et la distance en arrière du départ (degrés).
 */
export function ecartRadiant(debut: PointCiel, fin: PointCiel, radiant: PointCiel): { ecart: number; recul: number } {
  const s = vect(debut), e = vect(fin), r = vect(radiant);
  const n = norme(pv(s, e));
  const ecart = Math.abs(Math.asin(Math.max(-1, Math.min(1, ps(r, n))))) / RAD;
  const dir = pv(n, s); // direction du mouvement au point de départ
  const recul = -Math.atan2(ps(r, dir), ps(r, s)) / RAD; // > 0 : le radiant est derrière le départ
  return { ecart, recul };
}

export interface Candidat { e: Essaim; ecart: number; recul: number; hauteur: number }

/** Essaims actifs dont le radiant prolonge la trajectoire du bolide (tolérance 10°, 16° pour les Taurides, larges). */
export function associerBolide(debut: PointCiel, fin: PointCiel, date: Date, lieu: Lieu): Candidat[] {
  const res: Candidat[] = [];
  for (const e of ESSAIMS_IMO) {
    if (!actif(e, date)) continue;
    const rd = radiantDuJour(e, date);
    const h = horizontal(rd.ra, rd.dec, date, lieu);
    if (h.alt < -10) continue;
    const { ecart, recul } = ecartRadiant(debut, fin, h);
    const tol = e.code.endsWith('TA') || e.code === 'CAP' ? 16 : 10;
    if (ecart <= tol && recul > 0 && recul < 100) res.push({ e, ecart, recul, hauteur: h.alt });
  }
  return res.sort((a, b) => a.ecart - b.ecart);
}

/** Vitesse angulaire attendue pour une vitesse d'entrée donnée : simple classement pour l'observateur. */
export const classeVitesse = (v: number) => v >= 55 ? 'très rapide' : v >= 40 ? 'rapide' : v >= 25 ? 'moyenne' : 'lente';

// ---------------------------------------------------------------- Couleurs et matière

export interface Raie { el: string; nom: string; nm: number; source: 'météoroïde' | 'air'; lent: number; rapide: number; role: string }

/**
 * Principales raies des spectres de météores (Borovička et coll.) et leur poids relatif
 * pour un météore lent (≈ 15 km/s) et rapide (≈ 70 km/s). Les raies du « composant chaud »
 * (Ca II, Mg II, Si II) et celles de l'air (O, N₂) se renforcent avec la vitesse.
 */
export const RAIES: Raie[] = [
  { el: 'Ca', nom: 'Calcium ionisé (Ca II)', nm: 395, source: 'météoroïde', lent: 0.05, rapide: 0.9, role: 'Violet profond, surtout dans les météores rapides et chauds.' },
  { el: 'Fe', nom: 'Fer (Fe I)', nm: 438, source: 'météoroïde', lent: 0.5, rapide: 0.3, role: 'Des centaines de raies, bleu à jaune : la lueur blanc-jaune des météores lents.' },
  { el: 'Mg', nom: 'Magnésium (Mg I)', nm: 517, source: 'météoroïde', lent: 0.45, rapide: 1, role: 'Le vert-bleu de nombreux bolides.' },
  { el: 'Ni', nom: 'Nickel (Ni I)', nm: 508, source: 'météoroïde', lent: 0.2, rapide: 0.15, role: 'Vert, plus marqué dans les débris métalliques.' },
  { el: 'Fe', nom: 'Fer (Fe I)', nm: 527, source: 'météoroïde', lent: 0.55, rapide: 0.25, role: 'Jaune-vert, accompagne le fer bleu.' },
  { el: 'O', nom: 'Oxygène de l’air (O I, raie interdite)', nm: 558, source: 'air', lent: 0, rapide: 0.9, role: 'Le vert des traînées persistantes, le même que celui des aurores.' },
  { el: 'Na', nom: 'Sodium (Na I)', nm: 589, source: 'météoroïde', lent: 1, rapide: 0.45, role: 'Orange-jaune, s’évapore le premier : début de trace jaune.' },
  { el: 'Si', nom: 'Silicium ionisé (Si II)', nm: 634, source: 'météoroïde', lent: 0, rapide: 0.3, role: 'Rouge, issu des silicates chauffés à plus de 10 000 °C.' },
  { el: 'N₂', nom: 'Azote de l’air (N₂)', nm: 660, source: 'air', lent: 0.15, rapide: 0.55, role: 'Rouge de l’air surchauffé autour du météore.' },
];

/** Poids de chaque raie pour une vitesse d'entrée (km/s, de 11 à 72). */
export function poidsRaies(v: number): number[] {
  const t = Math.max(0, Math.min(1, (v - 15) / (70 - 15)));
  return RAIES.map((r) => r.lent + (r.rapide - r.lent) * t);
}

/** Couleur sRGB approchée d'une longueur d'onde (nm). */
export function couleurLongueurOnde(nm: number): [number, number, number] {
  let r = 0, g = 0, b = 0;
  if (nm < 440) { r = -(nm - 440) / 60; b = 1; }
  else if (nm < 490) { g = (nm - 440) / 50; b = 1; }
  else if (nm < 510) { g = 1; b = -(nm - 510) / 20; }
  else if (nm < 580) { r = (nm - 510) / 70; g = 1; }
  else if (nm < 645) { r = 1; g = -(nm - 645) / 65; }
  else r = 1;
  const f = nm < 420 ? 0.3 + 0.7 * (nm - 380) / 40 : nm > 700 ? 0.3 + 0.7 * (780 - nm) / 80 : 1;
  return [r, g, b].map((x) => Math.round(255 * Math.max(0, x * f) ** 0.8)) as [number, number, number];
}

/**
 * Teinte typique perçue selon la vitesse : les lents (Taurides, Capricornides) paraissent jaune-orangé
 * (sodium, fer), les rapides (Perséides, Léonides) blanc-vert à bleuté (magnésium, oxygène, calcium).
 */
export function couleurMeteore(v: number): [number, number, number] {
  const pal: [number, number[]][] = [[11, [255, 178, 96]], [25, [255, 214, 140]], [38, [255, 244, 210]], [55, [205, 255, 220]], [72, [190, 215, 255]]];
  const x = Math.max(11, Math.min(72, v));
  for (let i = 1; i < pal.length; i++) {
    if (x <= pal[i][0]) {
      const [v0, c0] = pal[i - 1], [v1, c1] = pal[i], f = (x - v0) / (v1 - v0);
      return c0.map((c, k) => Math.round(c + (c1[k] - c) * f)) as [number, number, number];
    }
  }
  return [190, 215, 255];
}

/** Ce que racontent les couleurs vues par un témoin. */
export const COULEURS_TEMOIN: [string, string, string][] = [
  ['vert', '#6dff9a', 'Magnésium et nickel du météoroïde, ou oxygène de l’air excité par un objet rapide. Le vert des bolides est très fréquent.'],
  ['jaune', '#ffe46b', 'Fer et sodium : typique des météores lents, comme les Taurides et les Alpha Capricornides.'],
  ['orange', '#ffa04d', 'Sodium, qui s’évapore en premier : souvent le début de la trace ou les fragments qui ralentissent.'],
  ['rouge', '#ff5c5c', 'Azote et oxygène de l’air chauffé, ou silicium : souvent en fin de trajectoire et dans la traînée.'],
  ['bleu', '#7fb2ff', 'Fer et magnésium à haute température : un objet rapide et brillant.'],
  ['violet', '#c08bff', 'Calcium ionisé : météore très rapide (Léonides, Perséides, Orionides).'],
  ['blanc', '#ffffff', 'Toutes les raies à la fois saturent l’œil : objet très brillant.'],
];

/** Familles de météorites et part des chutes observées (Meteoritical Bulletin, ordres de grandeur). */
export const METEORITES: { nom: string; part: number; couleur: string; matiere: string; origine: string }[] = [
  { nom: 'Chondrites ordinaires', part: 80, couleur: '#b9a68a', matiere: 'Olivine, pyroxène, grains de fer-nickel et petites billes fondues, les chondres.', origine: 'Astéroïdes pierreux de la ceinture principale, jamais fondus depuis 4,56 milliards d’années.' },
  { nom: 'Achondrites', part: 8, couleur: '#8f8f9a', matiere: 'Roches volcaniques (basaltes) sans chondres.', origine: 'Astéroïdes différenciés comme Vesta, et quelques morceaux de la Lune et de Mars.' },
  { nom: 'Sidérites (fers)', part: 5, couleur: '#9fa9b8', matiere: 'Alliage fer-nickel ; une fois poli et attaqué à l’acide, il montre les figures de Widmanstätten.', origine: 'Noyaux métalliques d’astéroïdes brisés par des collisions.' },
  { nom: 'Chondrites carbonées', part: 4, couleur: '#3c3a3a', matiere: 'Argiles, eau liée, carbone et molécules organiques, dont des acides aminés.', origine: 'Astéroïdes sombres et primitifs, proches de la matière de la nébuleuse solaire.' },
  { nom: 'Chondrites à enstatite', part: 2, couleur: '#a8a296', matiere: 'Enstatite (pyroxène pauvre en fer) et métal, formées sans oxygène.', origine: 'Régions internes du jeune système solaire.' },
  { nom: 'Lithosidérites', part: 1, couleur: '#7a8f5a', matiere: 'Moitié métal, moitié pierre : les pallasites montrent des cristaux d’olivine vert-jaune pris dans le fer.', origine: 'Limite entre le noyau et le manteau d’un astéroïde.' },
];

// ---------------------------------------------------------------- Aurores

/** Pôle géomagnétique Nord (dipôle IGRF-14, 2025). */
export const POLE_GEOMAG = { lat: 80.8, lon: -72.7 };

/** Latitude géomagnétique (degrés) d'un lieu. */
export function latGeomag(lat: number, lon: number): number {
  const p = POLE_GEOMAG;
  const s = Math.sin(lat * RAD) * Math.sin(p.lat * RAD) + Math.cos(lat * RAD) * Math.cos(p.lat * RAD) * Math.cos((lon - p.lon) * RAD);
  return Math.asin(s) / RAD;
}

/**
 * Limite sud de visibilité (latitude géomagnétique) selon Kp : règle empirique calée sur
 * les observations européennes (Kp 5 : Écosse, Kp 7 : sud de l'Angleterre, Kp 9 : centre de la France).
 */
export const ligneVue = (kp: number, mode: 'oeil' | 'photo' | 'zenith') =>
  (mode === 'photo' ? 66.5 : mode === 'oeil' ? 68.5 : 77.5) - 2 * kp;

/** Kp nécessaire pour voir une aurore depuis ce lieu (null : au-delà de Kp 9, tempête historique). */
export function kpNecessaire(lat: number, lon: number, mode: 'oeil' | 'photo' | 'zenith'): number | null {
  const g = latGeomag(lat, lon);
  const base = mode === 'photo' ? 66.5 : mode === 'oeil' ? 68.5 : 77.5;
  const kp = Math.max(0, (base - g) / 2);
  return kp > 9 ? null : Math.round(kp * 3) / 3;
}

/** Distance au sol (km) vers le nord jusqu'au bord sud de l'ovale auroral ; 0 si l'ovale est au-dessus de nous. */
export function distanceOvale(lat: number, lon: number, kp: number): number {
  return Math.max(0, (ligneVue(kp, 'zenith') - latGeomag(lat, lon)) * 111);
}

/** Hauteur apparente (degrés) d'un point situé à hKm d'altitude et à dKm de distance au sol (rotondité comprise). */
export function hauteurApparente(dKm: number, hKm: number): number {
  if (dKm <= 0) return 90;
  const R = 6371, th = dKm / R;
  return Math.atan2(Math.cos(th) * (R + hKm) - R, Math.sin(th) * (R + hKm)) / RAD;
}

/** Hauteur au-dessus de l'horizon nord (degrés) du sommet d'une aurore (couche rouge vers 300 km) selon Kp. */
export const hauteurAurore = (lat: number, lon: number, kp: number, sommetKm = 300) =>
  Math.max(-5, Math.min(90, hauteurApparente(distanceOvale(lat, lon, kp), sommetKm)));

/**
 * Modèle simple de l'ovale (probabilité 0-100) quand les données OVATION ne sont pas disponibles :
 * anneau autour du pôle géomagnétique, plus bas côté nuit, qui s'élargit et descend quand Kp augmente.
 */
export function ovaleModele(lat: number, lon: number, kp: number, date: Date): number {
  const g = latGeomag(lat, lon);
  const hl = ((date.getUTCHours() + date.getUTCMinutes() / 60 + lon / 15) % 24 + 24) % 24; // heure solaire locale
  const nuit = Math.cos(((hl - 0) / 24) * 2 * Math.PI); // 1 à minuit, -1 à midi
  const centre = 71 - 1.9 * kp - 2.5 * nuit;
  const largeur = 2.5 + 0.45 * kp + 1.2 * nuit;
  const p = Math.exp(-(((g - centre) / largeur) ** 2)) * (0.55 + 0.45 * nuit) * Math.min(1, 0.25 + kp / 6);
  return Math.round(100 * Math.max(0, p));
}

export type NiveauAurore = 'rien' | 'surveiller' | 'photo' | 'oeil';
/** Verdict pour un lieu selon le Kp maximal attendu pendant la nuit. */
export function verdictAurore(lat: number, lon: number, kpMax: number): NiveauAurore {
  const p = kpNecessaire(lat, lon, 'photo') ?? 9, o = kpNecessaire(lat, lon, 'oeil') ?? 9.5;
  return kpMax >= o ? 'oeil' : kpMax >= p ? 'photo' : kpMax >= p - 1.4 ? 'surveiller' : 'rien';
}

/** Échelle NOAA des tempêtes géomagnétiques. */
export const echelleG = (kp: number) => kp >= 9 ? 'G5 extrême' : kp >= 8 ? 'G4 sévère' : kp >= 7 ? 'G3 forte' : kp >= 6 ? 'G2 modérée' : kp >= 5 ? 'G1 faible' : '';

/** Lecture tolérante des fichiers NOAA (nouveau format objets de 2026, ou ancien tableau de tableaux). */
export function lireNoaa(brut: unknown): Record<string, unknown>[] {
  if (!Array.isArray(brut)) return [];
  if (brut.length && Array.isArray(brut[0])) {
    const [entetes, ...lignes] = brut as unknown[][];
    return lignes.map((l) => Object.fromEntries((entetes as string[]).map((k, i) => [k, l[i]])));
  }
  return brut as Record<string, unknown>[];
}

export interface PrevisionKp { date: Date; kp: number; nature: 'observé' | 'estimé' | 'prévu' }

export function lirePrevisionKp(brut: unknown): PrevisionKp[] {
  return lireNoaa(brut).map((o) => {
    const t = String(o.time_tag ?? '');
    const obs = String(o.observed ?? '');
    return {
      date: new Date(t.endsWith('Z') ? t : t.replace(' ', 'T') + 'Z'),
      kp: Number(o.kp ?? o.Kp),
      nature: (obs === 'observed' ? 'observé' : obs === 'estimated' ? 'estimé' : 'prévu') as PrevisionKp['nature'],
    };
  }).filter((p) => Number.isFinite(p.kp) && !Number.isNaN(p.date.getTime()));
}

/** Probabilité OVATION maximale au nord du lieu (ligne de vue), dans un secteur de ±20° de longitude. */
export function probaOvation(coords: [number, number, number][], lat: number, lon: number, kmVue = 900): number {
  const latMin = lat + 2, latMax = lat + kmVue / 111;
  let max = 0;
  for (const [lo, la, p] of coords) {
    const dl = ((lo - lon + 540) % 360) - 180;
    if (Math.abs(dl) <= 20 && la >= latMin && la <= latMax) max = Math.max(max, p);
  }
  return max;
}

/** Tempêtes mémorables vues depuis la France. */
export const AURORES_HISTORIQUES: [string, string][] = [
  ['1er-2 septembre 1859', 'Événement de Carrington : aurores jusqu’aux Caraïbes, télégraphes en feu.'],
  ['25-26 janvier 1938', 'Ciel rouge sang sur toute l’Europe, on crut à un gigantesque incendie.'],
  ['13-14 mars 1989', 'Tempête qui priva le Québec d’électricité ; aurores rouges dans le nord de la France.'],
  ['29-31 octobre 2003', 'Tempêtes d’Halloween : aurores photographiées dans tout le pays.'],
  ['10-11 mai 2024', 'Kp 9 : aurores roses et vertes visibles à l’œil nu partout en France, même dans le Midi.'],
  ['10-11 octobre 2024', 'Nouvelle tempête Kp 9 : rideaux rouges jusqu’au sud de l’Europe.'],
  ['11-12 novembre 2025', 'Tempête G4 : aurores rouges photographiées dans toute la France.'],
];
