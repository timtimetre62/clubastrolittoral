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

// ---------------------------------------------------------------- Applis du club (menu commun)

/** Les rubriques, dans l'ordre où on les présente (menu de l'en-tête et filtres de l'accueil). */
export const RUBRIQUES = ['Préparer la soirée', 'Observer', 'Se former', 'Astrophoto', 'Animer', 'Émerveiller', 'Le club'] as const;
export type Rubrique = typeof RUBRIQUES[number];

/** Toutes les applis : page, nom court (menu), rubrique. */
export const APPLIS: [string, string, Rubrique][] = [
  ['carte.html', 'Carte du ciel et soirées', 'Préparer la soirée'], ['compte.html', 'Rendez-vous du ciel', 'Préparer la soirée'],
  ['planetarium.html', 'Planétarium 3D', 'Observer'], ['meteores.html', 'Étoiles filantes', 'Observer'], ['aurores.html', 'Aurores boréales', 'Observer'],
  ['formation.html', 'Parcours de formation', 'Se former'], ['polaire.html', 'Mise en station', 'Se former'], ['atelier.html', 'Atelier des réglages', 'Se former'], ['traitement.html', 'Labo de traitement guidé', 'Se former'],
  ['labo.html', 'Labo astrophoto (vos images)', 'Astrophoto'], ['cadrage.html', 'Simulateur de cadrage', 'Astrophoto'],
  ['quiz.html', 'Astro-Quiz', 'Animer'], ['seance.html', 'Mode animateur', 'Animer'],
  ['lumiere.html', 'Le voyage de la lumière', 'Émerveiller'], ['chant.html', 'Le ciel qui chante', 'Émerveiller'], ['echelle.html', 'Système solaire à l’échelle', 'Émerveiller'],
  ['membres.html', 'Espace membres', 'Le club'],
];

// ---------------------------------------------------------------- Mode nuit rouge commun

/** Même réglage que la carte du ciel et le planétarium : on l'active une fois, il suit sur toutes les pages. */
export const nuitActive = () => lire<{ on: boolean }>('nuitRouge', { on: false }).on;

export function appliquerNuit(on = nuitActive()) {
  document.documentElement.classList.toggle('nuit-rouge', on);
  if (!document.querySelector('.filtre-rouge-commun')) {
    const f = document.createElement('div');
    f.className = 'filtre-rouge-commun';
    f.setAttribute('aria-hidden', 'true');
    document.body.append(f);
  }
  document.querySelectorAll('[data-nuit]').forEach((b) => b.setAttribute('aria-pressed', String(on)));
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', on ? '#000000' : '#070b1d');
}

export function basculerNuit(on = !nuitActive()) {
  ecrire('nuitRouge', { on });
  appliquerNuit(on);
  dispatchEvent(new CustomEvent('nuit-rouge', { detail: on }));
}

const LUNE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>';
export const boutonNuit = (classe = '') => `<button type="button" class="bouton-nuit ${classe}" data-nuit aria-pressed="false" title="Mode nuit rouge (touche N)">${LUNE}<span>Nuit</span></button>`;

/** Branche les boutons nuit de la page et la touche N (sauf dans un champ de saisie). */
export function brancherNuit(toucheN = true) {
  document.querySelectorAll('[data-nuit]').forEach((b) => b.addEventListener('click', () => basculerNuit()));
  if (toucheN) addEventListener('keydown', (e) => {
    const t = e.target as HTMLElement;
    if (e.key.toLowerCase() !== 'n' || document.body.dataset.toucheN === 'locale' || e.ctrlKey || e.metaKey || e.altKey || t.closest('input, textarea, select, [contenteditable]')) return;
    basculerNuit();
  });
  // Une autre page (ou un autre onglet) a changé le réglage
  addEventListener('storage', (e) => { if (e.key === 'nuitRouge') appliquerNuit(); });
  appliquerNuit();
}

// ---------------------------------------------------------------- En-tête commun

/**
 * En-tête de chaque outil : retour au menu, nom de la page, menu de toutes les applis rangées par rubrique,
 * et bouton nuit rouge. Remplace l'ancienne bande de 17 liens qui défilait de côté (illisible au téléphone).
 * `toucheN: false` pour une page qui gère déjà la touche N elle-même (planétarium).
 */
export function entete(actif: string, { nuit = true, toucheN = true } = {}) {
  const h = document.createElement('header');
  h.className = 'nav-outils';
  const courante = APPLIS.find(([u]) => u === actif);
  const groupes = RUBRIQUES.map((r) => `<div class="groupe"><h3>${r}</h3>${APPLIS.filter(([, , g]) => g === r).map(([u, t]) =>
    `<a href="${u}"${u === actif ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</div>`).join('');
  h.innerHTML = `<a href="./" class="retour" aria-label="Retour au menu du club"><span aria-hidden="true">←</span><span class="txt">Menu du club</span></a>
    <span class="page-courante">${courante ? esc(courante[1]) : ''}</span>
    <div class="actions-nav">${nuit ? boutonNuit() : ''}
      <button type="button" class="bouton-applis" aria-expanded="false" aria-controls="menu-applis"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg><span>Applis</span></button>
    </div>
    <nav id="menu-applis" class="menu-applis" aria-label="Toutes les applis du club" hidden>${groupes}</nav>`;
  document.body.prepend(h);
  const bouton = h.querySelector<HTMLButtonElement>('.bouton-applis')!, menu = h.querySelector<HTMLElement>('#menu-applis')!;
  const ouvrir = (o: boolean, focus = false) => {
    menu.hidden = !o; bouton.setAttribute('aria-expanded', String(o));
    if (o && focus) (menu.querySelector<HTMLElement>('[aria-current]') ?? menu.querySelector<HTMLElement>('a'))?.focus();
  };
  bouton.addEventListener('click', () => ouvrir(menu.hasAttribute('hidden'), true));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hasAttribute('hidden')) { ouvrir(false); bouton.focus(); } });
  addEventListener('pointerdown', (e) => { if (!menu.hasAttribute('hidden') && !h.contains(e.target as Node)) ouvrir(false); });
  if (nuit) brancherNuit(toucheN); else appliquerNuit();
  compacterTelephone(h, () => !menu.hasAttribute('hidden'));
}

/** Au téléphone : texte d'introduction replié sur deux lignes, en-tête qui s'efface en descendant. */
const petitEcran = matchMedia('(max-width: 600px), (max-height: 520px)');
function compacterTelephone(h: HTMLElement, menuOuvert: () => boolean) {
  const replier = () => {
    if (!petitEcran.matches) return;
    document.querySelectorAll<HTMLElement>('.page > .intro:not([data-repli])').forEach((p) => {
      p.dataset.repli = '1';
      p.classList.add('repliee');
      if (p.scrollHeight <= p.clientHeight + 2) { p.classList.remove('repliee'); return; }
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'lire-suite'; b.textContent = 'Lire la suite';
      b.addEventListener('click', () => { p.classList.remove('repliee'); b.remove(); });
      p.after(b);
    });
  };
  // Les pages remplissent leur contenu juste après l'en-tête
  requestAnimationFrame(() => requestAnimationFrame(replier));
  let dernier = scrollY;
  addEventListener('scroll', () => {
    const y = scrollY;
    if (!petitEcran.matches || menuOuvert() || y < 80) h.classList.remove('efface');
    else if (y > dernier + 6) h.classList.add('efface');
    else if (y < dernier - 6) h.classList.remove('efface');
    dernier = y;
  }, { passive: true });
}
