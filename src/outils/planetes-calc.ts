// Planètes, Lune et Soleil pour le simulateur de cadrage : taille apparente, phase, anneaux, satellites.
import * as A from 'astronomy-engine';
import type { Lieu } from '../astro';

const RAD = Math.PI / 180;
const KM_UA = 149597870.7;

export interface PlaneteDef { cle: string; nom: string; corps: A.Body; rayon: number; aplati: number; couleurs: string[] }

/** Rayon équatorial (km) et aplatissement. */
export const PLANETES: PlaneteDef[] = [
  { cle: 'soleil', nom: 'Soleil', corps: A.Body.Sun, rayon: 695700, aplati: 0, couleurs: ['#fff3c4', '#ffb347'] },
  { cle: 'lune', nom: 'Lune', corps: A.Body.Moon, rayon: 1737.4, aplati: 0, couleurs: ['#f2efe6', '#9d998d'] },
  { cle: 'mercure', nom: 'Mercure', corps: A.Body.Mercury, rayon: 2439.7, aplati: 0, couleurs: ['#d8cfc4', '#8a8178'] },
  { cle: 'venus', nom: 'Vénus', corps: A.Body.Venus, rayon: 6051.8, aplati: 0, couleurs: ['#fffbe8', '#e9dcb4'] },
  { cle: 'mars', nom: 'Mars', corps: A.Body.Mars, rayon: 3396.2, aplati: 0.0059, couleurs: ['#ffb07a', '#c1502a'] },
  { cle: 'jupiter', nom: 'Jupiter', corps: A.Body.Jupiter, rayon: 71492, aplati: 0.0649, couleurs: ['#f3e2c4', '#c79a6a'] },
  { cle: 'saturne', nom: 'Saturne', corps: A.Body.Saturn, rayon: 60268, aplati: 0.098, couleurs: ['#f4e4b8', '#c8a466'] },
  { cle: 'uranus', nom: 'Uranus', corps: A.Body.Uranus, rayon: 25559, aplati: 0.023, couleurs: ['#d4f4f8', '#7fc2cf'] },
  { cle: 'neptune', nom: 'Neptune', corps: A.Body.Neptune, rayon: 24764, aplati: 0.017, couleurs: ['#9fb8ff', '#3d5fd0'] },
];

/** Retrouve une planète par son nom tapé (« jupiter », « Vénus », « lune »…). */
export function planeteParNom(saisie: string): PlaneteDef | undefined {
  const s = saisie.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/^la |^le /, '');
  return PLANETES.find((p) => p.cle === s || p.nom.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '') === s);
}

export interface Satellite { nom: string; dx: number; dy: number; devant: boolean } // secondes d'arc, est = +dx
export interface EtatPlanete {
  p: PlaneteDef; date: Date; ra: number; dec: number; // degrés
  diametre: number; // secondes d'arc (équatorial)
  distanceKm: number; magnitude: number; eclairee: number; // fraction éclairée 0-1
  angleSoleil: number; // angle de position (degrés, du nord vers l'est) de la direction du Soleil
  hauteur: number; anneaux: number | null; // inclinaison des anneaux de Saturne (degrés)
  satellites: Satellite[];
  /** Angle de rotation de la planète sur elle-même (degrés), pour orienter sa carte. */
  rotation: number;
}

/** Angle de position (degrés, nord → est) du point 2 vu depuis le point 1. */
export function anglePosition(ra1: number, dec1: number, ra2: number, dec2: number): number {
  const da = (ra2 - ra1) * RAD, d1 = dec1 * RAD, d2 = dec2 * RAD;
  return ((Math.atan2(Math.sin(da) * Math.cos(d2), Math.cos(d1) * Math.sin(d2) - Math.sin(d1) * Math.cos(d2) * Math.cos(da)) / RAD) + 360) % 360;
}

/** Décalage (secondes d'arc, est et nord) d'un point par rapport à un autre, en projection plane. */
function decalage(ra0: number, dec0: number, ra: number, dec: number): [number, number] {
  let da = ra - ra0; if (da > 180) da -= 360; if (da < -180) da += 360;
  return [da * Math.cos(dec0 * RAD) * 3600, (dec - dec0) * 3600];
}

const NOMS_GALILEENS: [keyof A.JupiterMoonsInfo, string][] = [['io', 'Io'], ['europa', 'Europe'], ['ganymede', 'Ganymède'], ['callisto', 'Callisto']];

export function etatPlanete(p: PlaneteDef, date: Date, lieu: Lieu): EtatPlanete {
  const obs = new A.Observer(lieu.lat, lieu.lon, lieu.alt);
  const eq = A.Equator(p.corps, date, obs, true, true);
  const hz = A.Horizon(date, obs, eq.ra, eq.dec, 'normal');
  const distanceKm = eq.dist * KM_UA;
  const diametre = 2 * Math.atan(p.rayon / distanceKm) / RAD * 3600;
  let eclairee = 1, magnitude = -26.7, anneaux: number | null = null, angleSoleil = 0;
  if (p.corps !== A.Body.Sun) {
    const il = A.Illumination(p.corps, date);
    eclairee = il.phase_fraction; magnitude = il.mag;
    if (p.corps === A.Body.Saturn) anneaux = il.ring_tilt ?? null;
    const sol = A.Equator(A.Body.Sun, date, obs, true, true);
    angleSoleil = anglePosition(eq.ra * 15, eq.dec, sol.ra * 15, sol.dec);
  }
  const satellites: Satellite[] = [];
  if (p.corps === A.Body.Jupiter) {
    const lunes = A.JupiterMoons(date);
    const j = A.GeoVector(A.Body.Jupiter, date, true);
    const jEq = A.EquatorFromVector(j);
    for (const [k, nom] of NOMS_GALILEENS) {
      const m = lunes[k] as A.StateVector;
      const v = new A.Vector(j.x + m.x, j.y + m.y, j.z + m.z, j.t);
      const e = A.EquatorFromVector(v);
      const [dx, dy] = decalage(jEq.ra * 15, jEq.dec, e.ra * 15, e.dec);
      satellites.push({ nom, dx, dy, devant: e.dist < jEq.dist });
    }
  }
  let rotation = 0;
  if (p.corps !== A.Body.Sun && p.corps !== A.Body.Moon) { try { rotation = A.RotationAxis(p.corps, date).spin % 360; } catch { /* corps sans modèle de rotation */ } }
  return { p, date, ra: eq.ra * 15, dec: eq.dec, diametre, distanceKm, magnitude, eclairee, angleSoleil, hauteur: hz.altitude, anneaux, satellites, rotation };
}

/**
 * Échantillonnage planétaire : rapport F/D idéal ≈ 5 × taille du pixel (µm) pour une caméra couleur
 * par bonne turbulence (critère de Nyquist sur la résolution de l'instrument).
 */
export function verdictPlanetaire(focale: number, diametre: number, pixel: number, remplissage: number):
  { mot: string; classe: 'petit' | 'bon' | 'grand' | 'trop'; barlow: number } {
  const fd = focale / diametre, ideal = 5 * pixel;
  const barlow = Math.round((ideal / fd) * 2) / 2;
  if (remplissage > 1) return { mot: 'Déborde : mosaïque ou focale plus courte', classe: 'trop', barlow };
  if (fd < 3.5 * pixel) return { mot: `F/D ${fd.toFixed(1).replace('.', ',')} : Barlow ×${String(barlow).replace('.', ',')} conseillée`, classe: 'petit', barlow };
  if (fd > 7 * pixel) return { mot: `F/D ${fd.toFixed(0)} : trop de focale, image sombre`, classe: 'grand', barlow };
  return { mot: `Échantillonnage idéal (F/D ${fd.toFixed(1).replace('.', ',')})`, classe: 'bon', barlow };
}
