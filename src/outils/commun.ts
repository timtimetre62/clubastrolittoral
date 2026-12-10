// Éléments partagés par les outils du club : données d'étoiles, noms, lieu, en-tête.
import './outils.css';
import { LIEU_CLUB } from '../soiree';
import type { Lieu } from '../astro';

export const esc = (t: unknown) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
export const $ = <T extends HTMLElement>(s: string, r: ParentNode = document) => r.querySelector(s) as T;

export function lire<T>(cle: string, defaut: T): T {
  try { const s = localStorage.getItem(cle); return s ? JSON.parse(s) : defaut; } catch { return defaut; }
}
export function ecrire(cle: string, v: unknown) { try { localStorage.setItem(cle, JSON.stringify(v)); } catch { /* indisponible */ } }

/** Le lieu choisi dans la carte du ciel, sinon le terrain du club. */
export const lieuCourant = (): Lieu => lire<Lieu>('lieu', LIEU_CLUB);

// ---------------------------------------------------------------- Étoiles (catalogue HYG)

export interface Etoile {
  hip: number; nom: string; bayer: string; con: string; mag: number; ci: number;
  ra: number; dec: number; al: number; spect: string;
}

export async function chargerEtoiles(): Promise<Etoile[]> {
  const raw = await fetch(new URL('outils/etoiles.json', document.baseURI).href).then((r) => r.json()) as
    [number, string, string, string, number, number, number, number, number, string][];
  return raw.map(([hip, nom, bayer, con, mag, ci, ra, dec, al, spect]) => ({ hip, nom, bayer, con, mag, ci, ra, dec, al, spect }));
}

const GREC: Record<string, string> = {
  Alp: 'α', Bet: 'β', Gam: 'γ', Del: 'δ', Eps: 'ε', Zet: 'ζ', Eta: 'η', The: 'θ', Iot: 'ι', Kap: 'κ', Lam: 'λ', Mu: 'μ',
  Nu: 'ν', Xi: 'ξ', Omi: 'ο', Pi: 'π', Rho: 'ρ', Sig: 'σ', Tau: 'τ', Ups: 'υ', Phi: 'φ', Chi: 'χ', Psi: 'ψ', Ome: 'ω',
};

/** Noms français des étoiles les plus connues (le catalogue est en anglais). */
export const NOMS_FR: Record<string, string> = {
  Polaris: 'Étoile Polaire', Vega: 'Véga', Betelgeuse: 'Bételgeuse', Rigel: 'Rigel', Sirius: 'Sirius', Procyon: 'Procyon',
  Aldebaran: 'Aldébaran', Altair: 'Altaïr', Deneb: 'Deneb', Arcturus: 'Arcturus', Capella: 'Capella', Spica: 'Épi (Spica)',
  Antares: 'Antarès', Regulus: 'Régulus', Pollux: 'Pollux', Castor: 'Castor', Fomalhaut: 'Fomalhaut', Bellatrix: 'Bellatrix',
  Alnilam: 'Alnilam', Alnitak: 'Alnitak', Mintaka: 'Mintaka', Saiph: 'Saïph', Mizar: 'Mizar', Alcor: 'Alcor', Dubhe: 'Dubhe',
  Merak: 'Merak', Alioth: 'Alioth', Alkaid: 'Alkaïd', Phecda: 'Phecda', Megrez: 'Megrez', Algol: 'Algol', Mirfak: 'Mirfak',
  Albireo: 'Albiréo', Denebola: 'Dénébola', Schedar: 'Schedar', Caph: 'Caph', Alpheratz: 'Alphératz', Hamal: 'Hamal',
  Alcyone: 'Alcyone', Mira: 'Mira', Rasalhague: 'Rasalhague', Kochab: 'Kochab', Thuban: 'Thuban', Elnath: 'Elnath',
  Menkalinan: 'Menkalinan', Alhena: 'Alhena', Sadr: 'Sadr', Enif: 'Enif', Markab: 'Markab', Scheat: 'Scheat', Almach: 'Almach',
  Achernar: 'Achernar', Canopus: 'Canopus', 'Rigil Kentaurus': 'Alpha du Centaure', Hadar: 'Hadar', Acrux: 'Acrux', Mimosa: 'Mimosa',
  Shaula: 'Shaula', Nunki: 'Nunki', 'Kaus Australis': 'Kaus Australis', Alphard: 'Alphard', Algieba: 'Algieba', Zosma: 'Zosma',
  Vindemiatrix: 'Vindemiatrix', Alphecca: 'Alphecca', Unukalhai: 'Unukalhai', Eltanin: 'Eltanin', Rasalgethi: 'Rasalgethi',
  Sheliak: 'Shéliak', Sulafat: 'Sulafat', Tarazed: 'Tarazed', Alshain: 'Alshain', Gienah: 'Gienah', Diphda: 'Diphda',
  Menkar: 'Menkar', Mirach: 'Mirach', Ruchbah: 'Ruchbah', Navi: 'Navi', Wezen: 'Wezen', Adhara: 'Adhara', Mirzam: 'Mirzam',
  Electra: 'Électre', Maia: 'Maïa', Merope: 'Mérope', Taygeta: 'Taygète', Atlas: 'Atlas', Pleione: 'Pléioné', Zubenelgenubi: 'Zubenelgenubi',
};

/** Noms français des constellations (abréviation IAU → nom), chargés depuis les données de la carte. */
let NOMS_CONS: Record<string, { fr: string; gen: string }> = {};
export async function chargerConstellations(): Promise<{ id: string; fr: string; gen: string; la: string; lines: [number, number][][] }[]> {
  const c = await fetch(new URL('data/constellations.json', document.baseURI).href).then((r) => r.json());
  NOMS_CONS = Object.fromEntries(c.map((x: { id: string; fr: string; gen: string }) => [x.id, { fr: x.fr, gen: x.gen }]));
  return c;
}
export const nomConstellation = (con: string) => NOMS_CONS[con]?.fr ?? con;

export function designationEtoile(e: Etoile): string {
  if (!e.bayer || !e.con) return '';
  const m = e.bayer.match(/^([A-Z][a-z]{1,2})(-\d)?$/);
  const lettre = m ? (GREC[m[1]] ?? m[1]) + (m[2] ? m[2].replace('-', '') : '') : e.bayer;
  return `${lettre} ${NOMS_CONS[e.con]?.gen ?? e.con}`;
}
export function nomEtoileFr(e: Etoile): string {
  const propre = e.nom ? (NOMS_FR[e.nom] ?? e.nom) : '';
  const des = designationEtoile(e);
  return propre || des || `HIP ${e.hip}`;
}

/** Couleur d'une étoile d'après son indice B-V. */
export function couleurCI(ci: number): [number, number, number] {
  const t = Math.max(-0.4, Math.min(2, ci));
  const stops: [number, number[]][] = [
    [-0.4, [155, 176, 255]], [0, [202, 215, 255]], [0.4, [255, 255, 255]],
    [0.8, [255, 244, 220]], [1.2, [255, 215, 160]], [2, [255, 170, 110]],
  ];
  for (let i = 1; i < stops.length; i++) {
    if (t <= stops[i][0]) {
      const [t0, c0] = stops[i - 1], [t1, c1] = stops[i];
      const f = (t - t0) / (t1 - t0);
      return c0.map((x, k) => Math.round(x + (c1[k] - x) * f)) as [number, number, number];
    }
  }
  return [255, 170, 110];
}

// ---------------------------------------------------------------- En-tête commun

const OUTILS: [string, string][] = [
  ['planetarium.html', 'Planétarium 3D'], ['membres.html', 'Espace membres'], ['formation.html', 'Formation'], ['carte.html', 'Carte du ciel'], ['polaire.html', 'Mise en station'], ['atelier.html', 'Atelier'], ['traitement.html', 'Labo de traitement'], ['labo.html', 'Labo astrophoto'], ['seance.html', 'Mode animateur'], ['cadrage.html', 'Cadrage'], ['lumiere.html', 'Voyage de la lumière'],
  ['chant.html', 'Le ciel qui chante'], ['echelle.html', 'Système solaire à l’échelle'], ['compte.html', 'Rendez-vous du ciel'],
  ['meteores.html', 'Étoiles filantes'], ['aurores.html', 'Aurores'],
];

export function entete(actif: string) {
  const h = document.createElement('header');
  h.className = 'nav-outils';
  h.innerHTML = `<a href="./" class="retour">← Menu du club</a><nav class="scroll">${OUTILS.map(([u, t]) =>
    `<a href="${u}" class="${u === actif ? 'actif' : ''}">${t}</a>`).join('')}<a href="quiz.html">Astro-Quiz</a></nav>`;
  document.body.prepend(h);
  const nav = h.querySelector('nav')!, act = nav.querySelector<HTMLElement>('.actif');
  if (act) nav.scrollLeft = act.offsetLeft - nav.clientWidth / 2 + act.offsetWidth / 2;
}
