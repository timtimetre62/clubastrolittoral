// Calculs des leçons de formation et du simulateur de mise en station (sans DOM, testés).
import * as A from 'astronomy-engine';

const RAD = Math.PI / 180;

// ---------------------------------------------------------------- Optique

/** Grossissement d'un oculaire sur un instrument. */
export const grossissement = (focaleInstr: number, focaleOcu: number) => focaleInstr / focaleOcu;
/** Pupille de sortie (mm) : diamètre du faisceau qui entre dans l'œil. */
export const pupilleSortie = (diametre: number, gross: number) => diametre / gross;
/** Grossissement maximal utile, environ deux fois le diamètre en millimètres. */
export const grossMax = (diametre: number) => 2 * diametre;
/** Pouvoir séparateur théorique (critère de Dawes), en secondes d'arc. */
export const pouvoirSeparateur = (diametre: number) => 116 / diametre;
/** Lumière collectée par rapport à un œil dont la pupille fait 7 mm. */
export const gainLumiere = (diametre: number, pupille = 7) => (diametre / pupille) ** 2;
/** Magnitude limite visuelle approchée d'un instrument (ciel correct). */
export const magLimite = (diametre: number) => 2.1 + 5 * Math.log10(diametre);

// ---------------------------------------------------------------- Astrophoto

/** Échantillonnage en secondes d'arc par pixel. */
export const echantillonnage = (pixelUm: number, focale: number) => (206.265 * pixelUm) / focale;
/** Champ couvert par un capteur (mm) à une focale donnée, en degrés. */
export const champDeg = (capteurMm: number, focale: number) => 2 * Math.atan(capteurMm / (2 * focale)) / RAD;
/** Règle des 500 : pose maximale (s) sur trépied fixe avant que les étoiles filent. */
export const regle500 = (focale: number, facteurRecadrage = 1) => 500 / (focale * facteurRecadrage);
/** Gain de rapport signal sur bruit quand on empile n poses au lieu d'une. */
export const gainEmpilement = (n: number) => Math.sqrt(n);

/** Verdict d'échantillonnage pour une turbulence donnée (FWHM en ″, environ 3″ sur la côte). */
export function verdictEchantillonnage(e: number, seeing = 3): 'sous' | 'bon' | 'sur' {
  if (e > seeing / 1.5) return 'sous';
  if (e < seeing / 3.5) return 'sur';
  return 'bon';
}

// ---------------------------------------------------------------- Mise en station

/** Polaris (J2000, catalogue Hipparcos). */
const POLARIS_J2000 = { ra: 37.9546 / 15, dec: 89.26411 };

/** Position d'une étoile J2000 ramenée à l'équinoxe de la date (précession et nutation). */
export function versDate(raH: number, decDeg: number, date: Date): { ra: number; dec: number } {
  const t = A.MakeTime(date);
  const v = A.VectorFromSphere(new A.Spherical(decDeg, raH * 15, 1), t);
  const w = A.RotateVector(A.Rotation_EQJ_EQD(t), v);
  const s = A.SphereFromVector(w);
  return { ra: s.lon / 15, dec: s.lat };
}

/** Temps sidéral local (heures). */
export const tempsSideral = (date: Date, lon: number) => (((A.SiderealTime(date) + lon / 15) % 24) + 24) % 24;

export interface PositionPolaire {
  /** Distance de la Polaire au pôle (degrés). */
  distance: number;
  /** Angle horaire de la Polaire (heures, 0 à 24). */
  angleHoraire: number;
  /** Position sur le cadran de 12 h, à l'œil nu face au nord (12 h = au-dessus du pôle). */
  horlogeOeil: number;
  /** La même dans un viseur polaire qui retourne l'image. */
  horlogeViseur: number;
}

/** Où se trouve la Polaire autour du pôle à cet instant, vue depuis ce lieu. */
export function positionPolaire(date: Date, lon: number): PositionPolaire {
  const p = versDate(POLARIS_J2000.ra, POLARIS_J2000.dec, date);
  const H = (((tempsSideral(date, lon) - p.ra) % 24) + 24) % 24;
  // Face au nord, le ciel tourne dans le sens inverse des aiguilles : 6 h d'angle horaire = 9 h sur le cadran.
  const horlogeOeil = (((12 - H / 2) % 12) + 12) % 12;
  return { distance: 90 - p.dec, angleHoraire: H, horlogeOeil, horlogeViseur: (horlogeOeil + 6) % 12 };
}

/** « 4 h 25 » à partir d'une position sur le cadran. */
export function texteHorloge(h: number): string {
  let hh = Math.floor(h), mm = Math.round((h - hh) * 60);
  if (mm === 60) { hh += 1; mm = 0; }
  if (hh === 0) hh = 12;
  return `${hh} h ${String(mm).padStart(2, '0')}`;
}

/**
 * Décalage d'une étoile par rapport au pôle, vu face au nord, en degrés :
 * x vers la droite (l'est), y vers le haut (le zénith).
 */
export function decalageAuPole(raH: number, decDeg: number, lst: number): { x: number; y: number } {
  const H = (lst - raH) * 15 * RAD, p = 90 - decDeg;
  return { x: -p * Math.sin(H), y: p * Math.cos(H) };
}

/**
 * Dérive maximale (secondes d'arc) d'une étoile pendant une pose, pour une erreur de mise en station
 * donnée en minutes d'arc. L'erreur fait tourner le ciel autour d'un mauvais axe :
 * au pire, l'étoile se déplace de erreur × angle parcouru par le ciel.
 */
export function deriveMax(erreurArcmin: number, poseS: number): number {
  const angle = (poseS / 86164.1) * 2 * Math.PI; // rotation sidérale pendant la pose
  return erreurArcmin * 60 * angle;
}

/** Note de la mise en station : l'œil du formateur. */
export function noteStation(erreurArcmin: number): { niveau: 0 | 1 | 2 | 3; texte: string } {
  if (erreurArcmin <= 2) return { niveau: 3, texte: 'Excellente : prête pour l’astrophoto au long foyer.' };
  if (erreurArcmin <= 5) return { niveau: 2, texte: 'Très bonne : parfaite pour l’astrophoto guidée et le visuel.' };
  if (erreurArcmin <= 15) return { niveau: 1, texte: 'Correcte pour le visuel, un peu juste pour la photo.' };
  return { niveau: 0, texte: 'Encore trop loin : les objets sortiront vite du champ.' };
}

// ---------------------------------------------------------------- Progression

export interface Progression { faites: Record<string, string>; quiz: Record<string, number> }

/** Part des leçons terminées, entre 0 et 1. */
export const avancement = (prog: Progression, ids: string[]) => (ids.length ? ids.filter((i) => prog.faites[i]).length / ids.length : 0);

// ---------------------------------------------------------------- Atelier : mise au point et collimation

/** Zone de mise au point critique (µm) : la tolérance de mise au point pour un rapport F/D donné (λ = 0,55 µm). */
export const zoneCritique = (fd: number) => 4.88 * 0.55 * fd * fd;

/** Les trois vis d'un support, à 120° les unes des autres : effet d'un quart de tour sur l'inclinaison (x, y). */
export const VIS_120 = [90, 210, 330].map((a) => ({ x: Math.cos((a * Math.PI) / 180), y: -Math.sin((a * Math.PI) / 180) }));

/** Erreur résiduelle de collimation, combinant secondaire et primaire (unités du simulateur, 0 = parfait). */
export const erreurCollimation = (s: { x: number; y: number }, p: { x: number; y: number }) => Math.hypot(s.x, s.y) + Math.hypot(p.x, p.y);

/** Courbe de transfert des tons moyens (comme PixInsight ou Siril) : m = 0,5 laisse l'image linéaire. */
export function mtf(x: number, m: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  return ((m - 1) * x) / ((2 * m - 1) * x - m);
}

/** Étirement complet : point noir, tons moyens, point blanc. */
export const etirer = (v: number, noir: number, milieu: number, blanc: number) => mtf((v - noir) / Math.max(1e-6, blanc - noir), milieu);
