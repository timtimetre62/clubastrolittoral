// Espace membres : fiches, carnet d'observation, galerie et fusion des fiches du club (sans DOM, testé).
import type { Progression } from './formation-calc';

export interface Profil {
  id: string;
  pseudo: string;
  /** Mois d'arrivée au club, « 2024-09 ». */
  depuis: string;
  instrument: string;
  pratique: ('visuel' | 'astrophoto' | 'dessin' | 'grand public')[];
  bio: string;
  couleur: string;
  maj: number;
}

export interface Observation {
  id: string;
  auteur: string;
  auteurPseudo: string;
  /** Date et heure locales, « 2026-12-09T22:30 ». */
  date: string;
  lieu: string;
  objet: string;
  instrument: string;
  oculaire: string;
  /** Transparence du ciel, de 1 (voilé) à 5 (excellent). */
  ciel: number;
  /** Stabilité de l'image, de 1 (très turbulent) à 5 (parfaite). */
  turbulence: number;
  notes: string;
  partage: boolean;
  maj: number;
}

export interface Photo {
  id: string;
  auteur: string;
  auteurPseudo: string;
  titre: string;
  objet: string;
  date: string;
  materiel: string;
  poses: string;
  traitement: string;
  /** Image JPEG réduite (data URL) et sa vignette. */
  image: string;
  vignette: string;
  maj: number;
}

export interface FicheMembre {
  format: 'clubastro-fiche';
  version: 1;
  exporte: string;
  profil: Profil;
  progression: Progression;
  observations: Observation[];
  photos: Photo[];
}

export interface PackClub { format: 'clubastro-pack'; version: 1; exporte: string; fiches: FicheMembre[] }

/** Ce que l'appareil connaît du club : les fiches reçues des autres membres, la sienne comprise. */
export interface EtatClub {
  membres: Record<string, { profil: Profil; progression: Progression; recu: string }>;
  observations: Observation[];
  photos: Photo[];
}

export const CLUB_VIDE: EtatClub = { membres: {}, observations: [], photos: [] };

let compteur = 0;
export const nouvelId = (p: string) => `${p}-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}${(compteur++).toString(36)}`;

export const COULEURS = ['#ffd166', '#7fb2ff', '#ff9ec9', '#5fd39a', '#c9a0ff', '#ff9e6b', '#6be3e8'];

// ---------------------------------------------------------------- Noms d'objets

/** « m 31 » → « M31 », « ngc7000 » → « NGC 7000 », « ic 434 » → « IC 434 ». Le reste est gardé tel quel. */
export function normaliserObjet(s: string): string {
  const t = s.trim().replace(/\s+/g, ' ');
  const m = t.match(/^(m|messier)\s*(\d{1,3})$/i);
  if (m) return `M${+m[2]}`;
  const c = t.match(/^(ngc|ic|caldwell|c|sh ?2|ldn|lbn|barnard|b|abell|arp|mel|cr)\s*-?\s*(\d{1,5})$/i);
  if (!c) return t;
  const k = c[1].toLowerCase().replace(' ', '');
  const forme: Record<string, string> = { ngc: 'NGC ', ic: 'IC ', caldwell: 'C', c: 'C', sh2: 'Sh2-', ldn: 'LDN ', lbn: 'LBN ', barnard: 'B', b: 'B', abell: 'Abell ', arp: 'Arp ', mel: 'Mel ', cr: 'Cr ' };
  return `${forme[k]}${+c[2]}`;
}

/** Numéro Messier d'un objet noté dans le carnet (« M42 », « M 42 — Orion »), sinon null. */
export function numeroMessier(objet: string): number | null {
  const m = objet.match(/^\s*m(?:essier)?\s*(\d{1,3})\b/i);
  const n = m ? +m[1] : NaN;
  return n >= 1 && n <= 110 ? n : null;
}

// ---------------------------------------------------------------- Statistiques et badges

export interface StatsCarnet { observations: number; objets: number; nuits: number; messier: Set<number>; derniere: string | null }

export function statsCarnet(obs: Observation[]): StatsCarnet {
  // « M31 » et « M31 Galaxie d'Andromède » sont le même objet.
  const objets = new Set(obs.map((o) => { const m = numeroMessier(o.objet); return m ? `m${m}` : normaliserObjet(o.objet).toLocaleLowerCase('fr'); }));
  // Une nuit d'observation va de midi à midi : 1 h du matin compte pour la veille.
  const nuits = new Set(obs.map((o) => {
    const d = new Date(o.date);
    if (Number.isNaN(d.getTime())) return o.date.slice(0, 10);
    d.setHours(d.getHours() - 12);
    return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  }));
  const messier = new Set(obs.map((o) => numeroMessier(o.objet)).filter((n): n is number => n !== null));
  const derniere = obs.length ? obs.map((o) => o.date).sort().at(-1)! : null;
  return { observations: obs.length, objets: objets.size, nuits: nuits.size, messier, derniere };
}

export interface Badge { id: string; titre: string; detail: string; couleur: string; gagne: boolean }

/** Badges d'activité du club, en plus des quatre badges de niveau du parcours de formation. */
export function badgesActivite(obs: Observation[], photos: Photo[]): Badge[] {
  const s = statsCarnet(obs);
  const b = (id: string, titre: string, detail: string, couleur: string, gagne: boolean): Badge => ({ id, titre, detail, couleur, gagne });
  return [
    b('premiere', 'Première lumière', 'Noter sa première observation', '#7fb2ff', s.observations >= 1),
    b('nuits5', 'Oiseau de nuit', 'Observer pendant 5 nuits', '#c9a0ff', s.nuits >= 5),
    b('objets25', 'Promeneur du ciel', '25 objets différents', '#5fd39a', s.objets >= 25),
    b('messier10', 'Apprenti Messier', '10 objets de Messier', '#ffd166', s.messier.size >= 10),
    b('messier55', 'Demi-marathon', '55 objets de Messier', '#ff9e6b', s.messier.size >= 55),
    b('messier110', 'Marathon Messier', 'Les 110 objets de Messier', '#ff6b6b', s.messier.size >= 110),
    b('photo', 'Premier cliché', 'Partager une photo dans la galerie', '#ff9ec9', photos.length >= 1),
  ];
}

// ---------------------------------------------------------------- Fiches : export, contrôle, fusion

const texte = (v: unknown, max = 4000) => (typeof v === 'string' ? v.slice(0, max) : '');
const nombre = (v: unknown, min: number, max: number, defaut: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : defaut);
const imageSure = (v: unknown) => (typeof v === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v) ? v : '');

export function creerFiche(profil: Profil, progression: Progression, observations: Observation[], photos: Photo[], maintenant = new Date()): FicheMembre {
  return {
    format: 'clubastro-fiche', version: 1, exporte: maintenant.toISOString(), profil, progression,
    observations: observations.filter((o) => o.partage && o.auteur === profil.id),
    photos: photos.filter((p) => p.auteur === profil.id),
  };
}

function nettoyerProfil(p: Record<string, unknown>): Profil {
  if (typeof p.id !== 'string' || !p.id || typeof p.pseudo !== 'string' || !p.pseudo.trim()) throw new Error('fiche sans membre');
  const pratiques = ['visuel', 'astrophoto', 'dessin', 'grand public'] as const;
  return {
    id: texte(p.id, 80), pseudo: texte(p.pseudo, 40).trim(), depuis: texte(p.depuis, 7), instrument: texte(p.instrument, 120),
    pratique: Array.isArray(p.pratique) ? pratiques.filter((x) => (p.pratique as unknown[]).includes(x)) : [],
    bio: texte(p.bio, 600), couleur: /^#[0-9a-f]{6}$/i.test(String(p.couleur)) ? String(p.couleur) : COULEURS[0], maj: nombre(p.maj, 0, 1e14, 0),
  };
}

function nettoyerProgression(p: unknown): Progression {
  const r: Progression = { faites: {}, quiz: {} };
  if (!p || typeof p !== 'object') return r;
  const { faites, quiz } = p as Record<string, unknown>;
  if (faites && typeof faites === 'object') for (const [k, v] of Object.entries(faites)) if (typeof v === 'string') r.faites[k.slice(0, 40)] = v.slice(0, 30);
  if (quiz && typeof quiz === 'object') for (const [k, v] of Object.entries(quiz)) if (typeof v === 'number') r.quiz[k.slice(0, 40)] = nombre(v, 0, 1, 0);
  return r;
}

/** Contrôle une fiche reçue (fichier d'un autre membre) : seuls les champs connus sont gardés, et les auteurs sont forcés à ceux de la fiche. */
export function lireFiche(brut: unknown): FicheMembre {
  if (!brut || typeof brut !== 'object' || (brut as { format?: unknown }).format !== 'clubastro-fiche') throw new Error('ce fichier n’est pas une fiche de membre du club');
  const f = brut as Record<string, unknown>;
  const profil = nettoyerProfil((f.profil ?? {}) as Record<string, unknown>);
  const auteur = { auteur: profil.id, auteurPseudo: profil.pseudo };
  const liste = (v: unknown) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') as Record<string, unknown>[] : []);
  const observations: Observation[] = liste(f.observations).filter((o) => typeof o.id === 'string' && typeof o.objet === 'string').slice(0, 5000).map((o) => ({
    id: texte(o.id, 80), date: texte(o.date, 16), lieu: texte(o.lieu, 120), objet: texte(o.objet, 120), instrument: texte(o.instrument, 120),
    oculaire: texte(o.oculaire, 80), ciel: nombre(o.ciel, 1, 5, 3), turbulence: nombre(o.turbulence, 1, 5, 3), notes: texte(o.notes),
    partage: true, maj: nombre(o.maj, 0, 1e14, 0), ...auteur,
  }));
  const photos: Photo[] = liste(f.photos).filter((p) => typeof p.id === 'string' && imageSure(p.image)).slice(0, 300).map((p) => ({
    id: texte(p.id, 80), titre: texte(p.titre, 120), objet: texte(p.objet, 120), date: texte(p.date, 16), materiel: texte(p.materiel, 200),
    poses: texte(p.poses, 120), traitement: texte(p.traitement, 600), image: imageSure(p.image), vignette: imageSure(p.vignette) || imageSure(p.image),
    maj: nombre(p.maj, 0, 1e14, 0), ...auteur,
  }));
  return { format: 'clubastro-fiche', version: 1, exporte: texte(f.exporte, 30), profil, progression: nettoyerProgression(f.progression), observations, photos };
}

/** Lit un fichier reçu : une fiche, ou un pack de fiches rassemblées par l'animateur. */
export function lireFichier(brut: unknown): FicheMembre[] {
  if (brut && typeof brut === 'object' && (brut as { format?: unknown }).format === 'clubastro-pack') {
    const fiches = (brut as { fiches?: unknown }).fiches;
    if (!Array.isArray(fiches)) throw new Error('pack du club vide');
    return fiches.map(lireFiche);
  }
  return [lireFiche(brut)];
}

/**
 * Ajoute une fiche à ce que l'appareil connaît du club. La fiche remplace tout ce que l'appareil savait de ce membre
 * (une observation retirée du partage disparaît aussi), sauf si elle est plus ancienne que la dernière reçue.
 */
export function fusionnerFiche(club: EtatClub, fiche: FicheMembre, recu = new Date()): EtatClub {
  const id = fiche.profil.id, avant = club.membres[id];
  if (avant && avant.profil.maj > fiche.profil.maj && fiche.exporte < avant.recu) return club;
  return {
    membres: { ...club.membres, [id]: { profil: fiche.profil, progression: fiche.progression, recu: fiche.exporte || recu.toISOString() } },
    observations: [...club.observations.filter((o) => o.auteur !== id), ...fiche.observations],
    photos: [...club.photos.filter((p) => p.auteur !== id), ...fiche.photos],
  };
}

export function creerPack(club: EtatClub, maintenant = new Date()): PackClub {
  return {
    format: 'clubastro-pack', version: 1, exporte: maintenant.toISOString(),
    fiches: Object.values(club.membres).map((m) => ({
      format: 'clubastro-fiche', version: 1, exporte: m.recu, profil: m.profil, progression: m.progression,
      observations: club.observations.filter((o) => o.auteur === m.profil.id), photos: club.photos.filter((p) => p.auteur === m.profil.id),
    })),
  };
}

/** Nom de fichier lisible : « fiche-club-astro-jean-pierre-2026-12-10.json ». */
export function nomFichier(prefixe: string, pseudo: string, d = new Date()): string {
  const slug = pseudo.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'membre';
  const j = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return `${prefixe}-${slug}-${j}.json`;
}

/** Taille réduite d'une image pour la galerie, en gardant les proportions. */
export function tailleReduite(l: number, h: number, max: number): [number, number] {
  const k = Math.min(1, max / Math.max(l, h));
  return [Math.round(l * k), Math.round(h * k)];
}
