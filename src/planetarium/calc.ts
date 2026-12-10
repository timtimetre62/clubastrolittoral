// Calculs du planétarium, sans dépendance au navigateur (testés dans tests/planetarium.test.ts).
//
// Repères utilisés :
//  - J2000 (EQJ) : x vers le point vernal, z vers le pôle nord céleste. Étoiles, nébuleuses, planètes.
//  - horizontal d'astronomy-engine : x = nord, y = ouest, z = zénith.
//  - scène 3D (three.js) : x = est, y = zénith, z = sud. La caméra regarde par défaut vers -z, donc le nord.
import * as A from 'astronomy-engine';
import { DEG, matriceEqjHor, observateur, type Lieu, type Mat3, type Vec3 } from '../astro';

export { DEG };

/** Horizontal (astronomy-engine) → scène. */
export const horVersScene = (v: Vec3): Vec3 => [-v[1], v[2], -v[0]];

/** Matrice 3×3 (lignes) qui envoie un vecteur J2000 dans la scène, pour la date et le lieu. */
export function matriceCiel(date: Date, lieu: Lieu): Mat3 {
  const m = matriceEqjHor(date, lieu);
  return [[-m[1][0], -m[1][1], -m[1][2]], [m[2][0], m[2][1], m[2][2]], [-m[0][0], -m[0][1], -m[0][2]]];
}

export const appliquer = (m: Mat3, v: Vec3): Vec3 => [
  m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
  m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
  m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2],
];
/** Transposée = inverse pour une rotation : scène → J2000. */
export const appliquerT = (m: Mat3, v: Vec3): Vec3 => [
  m[0][0] * v[0] + m[1][0] * v[1] + m[2][0] * v[2],
  m[0][1] * v[0] + m[1][1] * v[1] + m[2][1] * v[2],
  m[0][2] * v[0] + m[1][2] * v[1] + m[2][2] * v[2],
];

export function vecRaDec(raDeg: number, decDeg: number): Vec3 {
  const ra = raDeg * DEG, de = decDeg * DEG;
  return [Math.cos(de) * Math.cos(ra), Math.cos(de) * Math.sin(ra), Math.sin(de)];
}
export function raDecDeVec(v: Vec3): { ra: number; dec: number } {
  const n = Math.hypot(v[0], v[1], v[2]) || 1;
  let ra = Math.atan2(v[1], v[0]) / DEG;
  if (ra < 0) ra += 360;
  return { ra, dec: Math.asin(Math.max(-1, Math.min(1, v[2] / n))) / DEG };
}

/** Azimut (depuis le nord vers l'est) et hauteur d'une direction de la scène, en degrés. */
export function azAltScene(v: Vec3): { az: number; alt: number } {
  const n = Math.hypot(v[0], v[1], v[2]) || 1;
  let az = Math.atan2(v[0], -v[2]) / DEG;
  if (az < 0) az += 360;
  return { az, alt: Math.asin(Math.max(-1, Math.min(1, v[1] / n))) / DEG };
}
export function sceneAzAlt(azDeg: number, altDeg: number): Vec3 {
  const az = azDeg * DEG, h = altDeg * DEG;
  return [Math.cos(h) * Math.sin(az), Math.sin(h), -Math.cos(h) * Math.cos(az)];
}

/** Est et nord locaux (unitaires) dans le plan tangent à la sphère céleste en (ra, dec). */
export function baseTangente(raDeg: number, decDeg: number): { c: Vec3; est: Vec3; nord: Vec3 } {
  const a = raDeg * DEG, d = decDeg * DEG;
  return {
    c: [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)],
    est: [-Math.sin(a), Math.cos(a), 0],
    nord: [-Math.sin(d) * Math.cos(a), -Math.sin(d) * Math.sin(a), Math.cos(d)],
  };
}

/** Distance angulaire entre deux vecteurs unitaires, en degrés. */
export function ecart(a: Vec3, b: Vec3): number {
  const d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  return Math.acos(Math.max(-1, Math.min(1, d))) / DEG;
}

// ---------------------------------------------------------------- Relevés du ciel (CDS hips2fits)

export interface Releve { id: string; nom: string; hips: string; credit: string }

/** Relevés proposés pour le zoom profond : tous servis par le CDS de Strasbourg. */
export const RELEVES: Releve[] = [
  { id: 'dss', nom: 'Visible (DSS2 couleur)', hips: 'CDS/P/DSS2/color', credit: 'DSS2 couleur, Mont Palomar et UK Schmidt' },
  { id: 'panstarrs', nom: 'Visible haute définition (Pan-STARRS)', hips: 'CDS/P/PanSTARRS/DR1/color-z-zg-g', credit: 'Pan-STARRS1 DR1, ciel au nord de −30°' },
  { id: 'halpha', nom: 'Hydrogène (H-alpha)', hips: 'CDS/P/Finkbeiner', credit: 'Carte H-alpha de Finkbeiner (2003)' },
  { id: 'infrarouge', nom: 'Infrarouge (WISE)', hips: 'CDS/P/allWISE/color', credit: 'AllWISE, NASA/JPL-Caltech' },
  { id: 'gaia', nom: 'Les étoiles de Gaia', hips: 'CDS/P/Gaia/DR3/flux-color', credit: 'ESA/Gaia/DPAC, DR3' },
];

export const URL_HIPS2FITS = 'https://alasky.cds.unistra.fr/hips-image-services/hips2fits';

/** Image TAN d'un relevé, nord en haut et est à gauche, centrée en (ra, dec). */
export function urlImage(hips: string, raDeg: number, decDeg: number, fovDeg: number, largeur: number, hauteur = largeur): string {
  const p = new URLSearchParams({
    hips, width: String(Math.round(largeur)), height: String(Math.round(hauteur)), fov: fovDeg.toFixed(5),
    projection: 'TAN', coordsys: 'icrs', ra: raDeg.toFixed(5), dec: decDeg.toFixed(5), format: 'jpg',
  });
  return `${URL_HIPS2FITS}?${p}`;
}

/** Tout le ciel en projection équirectangulaire (CAR), centré sur ra = 0 : est à gauche, nord en haut. */
export function urlCielEntier(hips: string, largeur = 4096): string {
  const p = new URLSearchParams({
    hips, width: String(largeur), height: String(largeur / 2), fov: '360', projection: 'CAR', coordsys: 'icrs', ra: '0', dec: '0', format: 'jpg',
  });
  return `${URL_HIPS2FITS}?${p}`;
}

/** Coordonnées de texture (u, v) d'une direction J2000 dans l'image CAR précédente (v = 1 en haut). */
export function uvCielEntier(raDeg: number, decDeg: number): [number, number] {
  let u = 0.5 - raDeg / 360;
  u -= Math.floor(u);
  return [u, 0.5 + decDeg / 180];
}

// ---------------------------------------------------------------- Éclat du ciel et magnitude limite

/** Magnitude limite à l'œil nu selon la hauteur du Soleil (ciel de campagne, sans Lune). */
export function magLimiteCiel(hauteurSoleil: number): number {
  const pts: [number, number][] = [[4, -3], [0, -1.5], [-3, 0.5], [-6, 2], [-9, 3.4], [-12, 4.6], [-15, 5.6], [-18, 6.3]];
  if (hauteurSoleil >= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    const [h0, m0] = pts[i - 1], [h1, m1] = pts[i];
    if (hauteurSoleil >= h1) return m0 + ((hauteurSoleil - h0) / (h1 - h0)) * (m1 - m0);
  }
  return pts[pts.length - 1][1];
}

/** Perte de magnitude limite due à la Lune (0 à ~1,8). */
export function perteLune(hauteurLune: number, phase: number): number {
  if (hauteurLune <= -2) return 0;
  return 1.8 * Math.pow(phase, 1.5) * Math.min(1, (hauteurLune + 2) / 25);
}

/** Gain du « zoom » : resserrer le champ revient à prendre un instrument plus puissant. */
export function gainZoom(fovDeg: number): number {
  return Math.max(0, 2.4 * Math.log10(60 / fovDeg));
}

/** Magnitude limite affichée. `pollution` : 0 (ciel noir) à 3 (centre-ville). */
export function magLimite(fovDeg: number, hauteurSoleil: number, perteLuneMag: number, pollution: number): number {
  const ciel = Math.min(magLimiteCiel(hauteurSoleil), 6.5 - pollution - perteLuneMag);
  return Math.max(-2, Math.min(ciel + gainZoom(fovDeg), 13));
}

/** Masse d'air (formule de Kasten et Young), pour l'extinction près de l'horizon. */
export function masseAir(hauteurDeg: number): number {
  const h = Math.max(-1, hauteurDeg);
  return 1 / (Math.sin((h + 244 / (165 + 47 * Math.pow(Math.max(0, h), 1.1))) * DEG) + 1e-4);
}

// ---------------------------------------------------------------- Corps du système solaire

export interface CorpsCiel {
  id: string; nom: string; body: A.Body;
  v: Vec3; // direction J2000 (topocentrique, aberration comprise)
  dist: number; // unités astronomiques
  rayon: number; // rayon apparent, radians
  mag: number; phase: number;
  versSoleil: Vec3; // direction du Soleil vue depuis l'astre (J2000)
  pole: Vec3; meridien: Vec3; // axes de rotation de l'astre (J2000)
  texture: string; couleur: [number, number, number];
}

const DEF_CORPS: [string, string, A.Body, number, string, [number, number, number]][] = [
  ['soleil', 'Soleil', A.Body.Sun, 695700, 'soleil.jpg', [1, 0.93, 0.75]],
  ['lune', 'Lune', A.Body.Moon, 1737.4, 'lune.jpg', [0.95, 0.94, 0.9]],
  ['mercure', 'Mercure', A.Body.Mercury, 2439.7, 'mercure.jpg', [0.85, 0.78, 0.7]],
  ['venus', 'Vénus', A.Body.Venus, 6051.8, '', [1, 0.96, 0.85]],
  ['mars', 'Mars', A.Body.Mars, 3389.5, 'mars.jpg', [1, 0.6, 0.42]],
  ['jupiter', 'Jupiter', A.Body.Jupiter, 69911, 'jupiter.jpg', [0.98, 0.9, 0.78]],
  ['saturne', 'Saturne', A.Body.Saturn, 58232, 'saturne.jpg', [0.95, 0.86, 0.65]],
  ['uranus', 'Uranus', A.Body.Uranus, 25362, 'uranus.jpg', [0.72, 0.9, 0.93]],
  ['neptune', 'Neptune', A.Body.Neptune, 24622, 'neptune.jpg', [0.55, 0.68, 1]],
];

const norm = (v: Vec3): Vec3 => { const n = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / n, v[1] / n, v[2] / n]; };
const croix = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/**
 * Axes d'un astre selon l'UAI : pôle nord et direction du méridien origine (longitude 0),
 * obtenue en tournant de W depuis le nœud ascendant de l'équateur de l'astre.
 */
export function axesCorps(body: A.Body, date: Date): { pole: Vec3; meridien: Vec3 } {
  const ax = A.RotationAxis(body, date);
  const pole = norm([ax.north.x, ax.north.y, ax.north.z]);
  const noeud = norm(croix([0, 0, 1], pole));
  const q2 = croix(pole, noeud);
  const w = ax.spin * DEG;
  return { pole, meridien: norm([noeud[0] * Math.cos(w) + q2[0] * Math.sin(w), noeud[1] * Math.cos(w) + q2[1] * Math.sin(w), noeud[2] * Math.cos(w) + q2[2] * Math.sin(w)]) };
}

export function corpsDuCiel(date: Date, lieu: Lieu): CorpsCiel[] {
  const obs = observateur(lieu);
  const eqS = A.Equator(A.Body.Sun, date, obs, false, true);
  const vS = vecRaDec(eqS.ra * 15, eqS.dec), dS = eqS.dist;
  return DEF_CORPS.map(([id, nom, body, rkm, texture, couleur]) => {
    const eq = A.Equator(body, date, obs, false, true);
    const v = vecRaDec(eq.ra * 15, eq.dec), dist = eq.dist;
    const rayon = Math.atan(rkm / (dist * A.KM_PER_AU));
    let mag = -26.7, phase = 1, versSoleil: Vec3 = [-v[0], -v[1], -v[2]];
    if (body !== A.Body.Sun) {
      const ill = A.Illumination(body, date);
      mag = ill.mag; phase = ill.phase_fraction;
      versSoleil = norm([vS[0] * dS - v[0] * dist, vS[1] * dS - v[1] * dist, vS[2] * dS - v[2] * dist]);
    }
    const { pole, meridien } = axesCorps(body, date);
    return { id, nom, body, v, dist, rayon, mag, phase, versSoleil, pole, meridien, texture, couleur };
  });
}

// ---------------------------------------------------------------- Visite guidée

export interface Etape { id: string; v: Vec3; priorite: number; hauteurMin?: number }

/** Étapes de la visite visibles maintenant (hauteur suffisante), dans l'ordre des priorités puis d'est en ouest. */
export function etapesVisibles<T extends Etape>(etapes: T[], m: Mat3, max = 14): T[] {
  return etapes
    .map((e) => ({ e, h: azAltScene(appliquer(m, e.v)) }))
    .filter(({ e, h }) => h.alt >= (e.hauteurMin ?? 18))
    .sort((a, b) => a.e.priorite - b.e.priorite || a.h.az - b.h.az)
    .slice(0, max)
    .sort((a, b) => a.h.az - b.h.az)
    .map(({ e }) => e);
}

/** Champ conseillé pour montrer un objet de grand axe `majArcmin` (minutes d'arc). */
export function champPourObjet(majArcmin: number): number {
  if (!(majArcmin > 0)) return 1.2;
  return Math.max(0.12, Math.min(40, (majArcmin / 60) * 2.6));
}

/** Interpolation douce (accélération puis décélération). */
export const lisse = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

/** Interpolation d'azimut par le plus court chemin. */
export function interpAz(a: number, b: number, t: number): number {
  const d = ((b - a + 540) % 360) - 180;
  return (a + d * t + 360) % 360;
}
