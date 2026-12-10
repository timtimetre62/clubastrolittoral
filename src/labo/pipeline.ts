// La chaîne complète, sans interface : masters, préparation de chaque brute, analyse, alignement et empilement.
import { aligner, decrire, IDENTITE, type Affine } from './alignement';
import { cartePixelsChauds, corrigerPixels, dematricer, superPixel } from './bayer';
import { detecterEtoiles, type Etoile } from './etoiles';
import { luminance, plan, reduire, type Bayer, type Image, type ImageLue, type InfosPose } from './image';
import { empiler, methodeConseillee, normes, type ParamsPile } from './pile';
import { reechantillonner } from './reechantillonnage';
import { modeliserFond } from './retouche';
import { autoRGBA, type RGBA } from './rendu';
import { bruitPixel, medianeEnPlace, statsRobustes } from './stats';
import { creerStock } from './stockage';

export type Categorie = 'lumiere' | 'dark' | 'flat' | 'offset' | 'darkflat';
export const NOMS_CATEGORIES: Record<Categorie, string> = { lumiere: 'Brutes (lumières)', dark: 'Darks', flat: 'Flats', offset: 'Offsets (bias)', darkflat: 'Dark-flats' };

export interface Source { id: string; nom: string; categorie: Categorie; lire(): Promise<ImageLue> }

export interface OptionsPrepa {
  dematricage: 'bilineaire' | 'superpixel';
  /** Motif imposé ('auto' : celui du fichier ; 'aucun' : traiter comme mono). */
  bayer: Bayer | 'auto' | 'aucun';
  cosmetique: boolean;
  binning: 1 | 2;
}
export const PREPA_DEFAUT: OptionsPrepa = { dematricage: 'bilineaire', bayer: 'auto', cosmetique: true, binning: 1 };

export interface Masters { offset?: Image; dark?: Image; flat?: Image; darkflat?: Image; carteChauds?: Uint8Array; notes: string[]; expoDark?: number }

type Progres = (f: number, texte: string) => void;

/** Devine la catégorie d'après le nom du fichier (« dark », « flat », « bias », « offset »…). */
export function categorieParNom(nom: string): Categorie | undefined {
  const n = nom.toLowerCase();
  if (/dark.?flat|flat.?dark|darkflat/.test(n)) return 'darkflat';
  if (/bias|offset/.test(n)) return 'offset';
  if (/dark|noir/.test(n)) return 'dark';
  if (/flat|plu/.test(n)) return 'flat';
  if (/light|lumi|brute/.test(n)) return 'lumiere';
  return undefined;
}

const motifDe = (im: ImageLue, o: OptionsPrepa): Bayer | undefined => (o.bayer === 'aucun' ? undefined : o.bayer === 'auto' ? im.bayer : im.c === 1 ? o.bayer : undefined);

const memeTaille = (a: Image | undefined, b: Image) => !!a && a.w === b.w && a.h === b.h && a.c === b.c;

/** Combine une série de poses de calibration (sans alignement). */
async function combinerSerie(src: Source[], mode: 'aucune' | 'multiplicative', soustraire: Image | undefined, progres: Progres, nom: string): Promise<Image | undefined> {
  if (!src.length) return undefined;
  const premiere = await src[0].lire();
  if (src.length === 1) {
    // Un seul fichier : c'est déjà un master (fait dans Siril, DSS ou au club)
    if (soustraire && memeTaille(soustraire, premiere)) for (let i = 0; i < premiere.data.length; i++) premiere.data[i] -= soustraire.data[i];
    return premiere;
  }
  const { w, h, c } = premiere, stock = await creerStock(src.length, w, h, c);
  const stats: { mediane: number[]; sigma: number[] }[] = [];
  try {
    for (let i = 0; i < src.length; i++) {
      progres(i / src.length, `${nom} : lecture ${i + 1} / ${src.length}`);
      const im = i === 0 ? premiere : await src[i].lire();
      if (im.w !== w || im.h !== h || im.c !== c) throw new Error(`${src[i].nom} n’a pas la même taille que les autres (${im.w}×${im.h} au lieu de ${w}×${h}).`);
      if (soustraire && memeTaille(soustraire, im)) for (let k = 0; k < im.data.length; k++) im.data[k] -= soustraire.data[k];
      const s = Array.from({ length: c }, (_, k) => statsRobustes(plan(im, k), 50_000));
      stats.push({ mediane: s.map((x) => x.mediane), sigma: s.map((x) => x.sigma) });
      await stock.ecrire(i, im);
    }
    const params: ParamsPile = { methode: src.length >= 6 ? 'winsor' : 'mediane', kBas: 3, kHaut: 3, normalisation: mode, ponderer: false };
    const r = await empiler(stock, w, h, c, params, normes(stats, 0, mode), src.map(() => 1), (f) => progres(f, `${nom} : combinaison`));
    return r.image;
  } finally { await stock.liberer(); }
}

export async function construireMasters(sources: Source[], progres: Progres): Promise<Masters> {
  const de = (c: Categorie) => sources.filter((s) => s.categorie === c);
  const notes: string[] = [];
  const offset = await combinerSerie(de('offset'), 'aucune', undefined, progres, 'Master offset');
  const darkflat = await combinerSerie(de('darkflat'), 'aucune', undefined, progres, 'Master dark-flat');
  const dark = await combinerSerie(de('dark'), 'aucune', undefined, progres, 'Master dark');
  // Flats : on retire d'abord leur propre signal de lecture (dark-flat, sinon offset)
  const sousFlat = darkflat ?? offset;
  if (de('flat').length && !sousFlat) notes.push('Flats sans offset ni dark-flat : la correction du vignetage sera approximative. Ajoutez des offsets (poses les plus courtes possible, cache sur l’instrument).');
  let flat = await combinerSerie(de('flat'), 'multiplicative', sousFlat, progres, 'Master flat');
  if (flat) {
    const s = statsRobustes(flat.data, 200_000);
    if (s.mediane <= 0) { notes.push('Le master flat est vide ou noir : il est ignoré.'); flat = undefined; }
    else { const inv = 1 / s.mediane; for (let i = 0; i < flat.data.length; i++) flat.data[i] = Math.max(0.05, flat.data[i] * inv); }
  }
  let carteChauds: Uint8Array | undefined;
  if (dark) {
    const ref = offset && memeTaille(offset, dark) ? { ...dark, data: dark.data.map((v, i) => v - offset.data[i]) } : dark;
    carteChauds = cartePixelsChauds(ref);
    let n = 0; for (const v of carteChauds) n += v;
    notes.push(`${n.toLocaleString('fr-FR')} pixels chauds repérés dans le master dark.`);
  }
  const expoDark = de('dark').length ? (await de('dark')[0].lire()).infos.exposition : undefined;
  return { offset, dark, flat, darkflat, carteChauds, notes, expoDark };
}

/** Calibre, corrige et dématrice une brute : on obtient une image linéaire prête à mesurer. */
export function preparer(im: ImageLue, m: Masters, o: OptionsPrepa): Image {
  const d = im.data;
  if (memeTaille(m.dark, im)) { const k = m.dark!.data; for (let i = 0; i < d.length; i++) d[i] -= k[i]; }
  else if (memeTaille(m.offset, im)) { const k = m.offset!.data; for (let i = 0; i < d.length; i++) d[i] -= k[i]; }
  if (memeTaille(m.flat, im)) { const f = m.flat!.data; for (let i = 0; i < d.length; i++) d[i] /= f[i]; }
  const motif = motifDe(im, o);
  if (im.c === 1 && o.cosmetique) corrigerPixels(im, motif, 6, m.carteChauds && m.carteChauds.length === d.length ? m.carteChauds : undefined);
  let out: Image = im;
  if (motif && im.c === 1) out = o.dematricage === 'superpixel' ? superPixel(im, motif) : dematricer(im, motif);
  if (o.binning === 2) out = reduire(out, 2);
  return { w: out.w, h: out.h, c: out.c, data: out.data };
}

export interface Analyse {
  id: string; nom: string; ok: boolean; erreur?: string;
  w: number; h: number; c: 1 | 3;
  etoiles: Etoile[]; nEtoiles: number; fwhm: number; rondeur: number; fond: number; bruit: number;
  stats: { mediane: number[]; sigma: number[] };
  infos: InfosPose; vignette?: RGBA;
  t?: Affine; appariees?: number; rms?: number; rotation?: number; dx?: number; dy?: number;
  /** Signal des étoiles par rapport aux meilleures images (1 = ciel le plus transparent de la série). */
  transparence?: number;
  qualite: number; garder: boolean; raison?: string;
}

const statsCanaux = (im: Image) => {
  const s = Array.from({ length: im.c }, (_, k) => statsRobustes(plan(im, k), 120_000));
  return { mediane: s.map((x) => x.mediane), sigma: s.map((x) => x.sigma) };
};

/** Mesure chaque brute, choisit la meilleure comme référence, calcule l'alignement de toutes les autres. */
export async function analyser(sources: Source[], m: Masters, o: OptionsPrepa, progres: Progres): Promise<{ analyses: Analyse[]; ref: number }> {
  const lum = sources.filter((s) => s.categorie === 'lumiere'), analyses: Analyse[] = [];
  for (let i = 0; i < lum.length; i++) {
    const s = lum[i];
    progres(i / lum.length, `Analyse de ${s.nom} (${i + 1} / ${lum.length})`);
    try {
      const brute = await s.lire();
      const infos = brute.infos, im = preparer(brute, m, o);
      const L = luminance(im), det = detecterEtoiles(L, im.w, im.h);
      analyses.push({
        id: s.id, nom: s.nom, ok: true, w: im.w, h: im.h, c: im.c, etoiles: det.etoiles.slice(0, 250), nEtoiles: det.total,
        fwhm: det.fwhm, rondeur: det.rondeur, fond: det.fond, bruit: det.bruit, stats: statsCanaux(im), infos,
        vignette: autoRGBA(im, 220), qualite: 0, garder: true,
      });
    } catch (e) {
      analyses.push({ id: s.id, nom: s.nom, ok: false, erreur: (e as Error).message, w: 0, h: 0, c: 1, etoiles: [], nEtoiles: 0, fwhm: NaN, rondeur: NaN, fond: NaN, bruit: NaN, stats: { mediane: [], sigma: [] }, infos: {}, qualite: 0, garder: false, raison: 'Illisible' });
    }
    await new Promise((r) => setTimeout(r, 0));
  }
  const ok = analyses.filter((a) => a.ok && a.nEtoiles >= 4);
  analyses.filter((a) => a.ok && a.nEtoiles < 4).forEach((a) => { a.garder = false; a.raison = 'Pas assez d’étoiles'; });
  if (!ok.length) return { analyses, ref: -1 };
  // Taille de travail la plus fréquente : les autres ne peuvent pas être empilées avec
  const tailles = new Map<string, number>();
  ok.forEach((a) => tailles.set(`${a.w}x${a.h}x${a.c}`, (tailles.get(`${a.w}x${a.h}x${a.c}`) ?? 0) + 1));
  const taille = [...tailles.entries()].sort((a, b) => b[1] - a[1])[0][0];
  const med = (f: (a: Analyse) => number) => medianeEnPlace(ok.map(f).filter((x) => x === x));
  const mf = med((a) => a.fwhm), mn = med((a) => a.nEtoiles), mr = med((a) => a.rondeur), mfond = med((a) => a.fond);
  for (const a of ok) {
    // Qualité : étoiles fines, beaucoup d'étoiles, peu de bruit (sur 100 pour la meilleure)
    a.qualite = (Math.min(1.3, a.nEtoiles / mn) / (a.fwhm / mf) ** 2) / Math.max(0.3, a.bruit / medianeEnPlace(ok.map((x) => x.bruit)));
    if (`${a.w}x${a.h}x${a.c}` !== taille) { a.garder = false; a.raison = 'Taille différente des autres'; }
    else if (a.fwhm > mf * 1.5) { a.garder = false; a.raison = 'Étoiles floues (mise au point, turbulence, vent)'; }
    else if (a.nEtoiles < mn * 0.4) { a.garder = false; a.raison = 'Peu d’étoiles (nuage, buée, transparence)'; }
    else if (mr > 0.7 && a.rondeur < mr - 0.2) { a.garder = false; a.raison = 'Étoiles allongées (suivi, vent)'; }
    else if (a.fond > mfond * 2.5 && a.fond - mfond > 0.02) { a.garder = false; a.raison = 'Fond de ciel très clair (Lune, aube, phares)'; }
  }
  const qmax = Math.max(...ok.map((a) => a.qualite));
  ok.forEach((a) => (a.qualite = (100 * a.qualite) / qmax));
  const candidates = ok.filter((a) => a.garder);
  const refA = (candidates.length ? candidates : ok).reduce((b, a) => (a.qualite > b.qualite ? a : b));
  const ref = analyses.indexOf(refA);
  for (const a of ok) {
    if (a === refA) { a.t = IDENTITE; a.appariees = a.etoiles.length; a.rms = 0; a.rotation = 0; a.dx = 0; a.dy = 0; a.transparence = 1; continue; }
    const r = aligner(refA.etoiles, a.etoiles);
    if (!r) { a.garder = false; a.raison = 'Alignement impossible (pas assez d’étoiles communes)'; continue; }
    const d = decrire(r.t);
    // Transparence : rapport des flux des mêmes étoiles (non saturées) entre cette image et la référence
    const rap = r.paires.filter(([i, j]) => !refA.etoiles[i].sature && !a.etoiles[j].sature).map(([i, j]) => a.etoiles[j].flux / refA.etoiles[i].flux);
    Object.assign(a, { t: r.t, appariees: r.appariees, rms: r.rms, rotation: d.rotation, dx: d.dx, dy: d.dy, transparence: rap.length >= 5 ? medianeEnPlace(rap) : 1 });
    if (r.rms > 1.5) { a.garder = false; a.raison = 'Alignement imprécis (champ déformé ?)'; }
  }
  // Transparences relatives aux meilleures images de la série (la référence peut être un peu voilée)
  const tr = ok.filter((a) => a.transparence !== undefined).map((a) => a.transparence!).sort((x, y) => x - y);
  const tRef = tr[Math.min(tr.length - 1, Math.floor(tr.length * 0.85))] || 1;
  for (const a of ok) {
    if (a.transparence === undefined) continue;
    a.transparence = Math.min(1.2, a.transparence / tRef);
    a.qualite *= Math.min(1, a.transparence) ** 2;
    if (a.garder && a.transparence < 0.6) { a.garder = false; a.raison = 'Ciel voilé (nuage, buée) : étoiles bien plus faibles'; }
  }
  const qmax2 = Math.max(...ok.map((a) => a.qualite));
  ok.forEach((a) => (a.qualite = (100 * a.qualite) / qmax2));
  progres(1, 'Analyse terminée');
  return { analyses, ref };
}

export interface ResultatEmpilement {
  image: Image; couverture: Uint16Array; rejetsBas: Uint16Array; rejetsHaut: Uint16Array;
  n: number; expositionTotale: number; bruitUnitaire: number; bruitPile: number; lieu: string; params: ParamsPile;
}

/** Re-prépare chaque brute retenue, l'aligne sur la référence et empile le tout. */
export async function empilerLumieres(sources: Source[], analyses: Analyse[], ref: number, m: Masters, o: OptionsPrepa,
  params: Partial<ParamsPile>, progres: Progres): Promise<ResultatEmpilement> {
  const choisies = analyses.filter((a) => a.ok && a.garder && a.t);
  if (!choisies.length) throw new Error('Aucune image retenue pour l’empilement.');
  const r = analyses[ref], { w, h, c } = r;
  const p: ParamsPile = { methode: methodeConseillee(choisies.length), kBas: 3, kHaut: 3, normalisation: 'additive', ponderer: true, ...params };
  const stock = await creerStock(choisies.length, w, h, c);
  try {
    const stats: { mediane: number[]; sigma: number[] }[] = [], bruits: number[] = [], pentes: [number, number][][] = [];
    let expo = 0;
    for (let i = 0; i < choisies.length; i++) {
      const a = choisies[i], s = sources.find((x) => x.id === a.id)!;
      progres((i / choisies.length) * 0.75, `Alignement de ${a.nom} (${i + 1} / ${choisies.length})`);
      const im = preparer(await s.lire(), m, o);
      const al = a === r ? im : reechantillonner(im, a.t!, w, h);
      stats.push(a.stats);
      // Pente du fond de cette image une fois alignée : la pollution lumineuse tourne avec le champ (méridien, rotation)
      if (p.normalisation === 'additive') {
        const mf = modeliserFond(al, { degre: 1, grille: 10, tolerance: 2 });
        pentes.push(mf.coefs.map((co) => [co[1] ?? 0, co[2] ?? 0] as [number, number]));
      }
      bruits.push(bruitPixel(luminance(im), im.w, im.h));
      expo += a.infos.exposition ?? 0;
      await stock.ecrire(i, al);
      await new Promise((res) => setTimeout(res, 0));
    }
    const iref = Math.max(0, choisies.indexOf(r));
    const nrm = normes(stats, iref, p.normalisation);
    if (pentes.length === choisies.length) nrm.forEach((nm, i) => (nm.pente = pentes[i].map(([px, py], k) => [px * nm.echelle[k] - pentes[iref][k][0], py * nm.echelle[k] - pentes[iref][k][1]] as [number, number])));
    // Poids : inverse de la variance du bruit une fois l'image ramenée à l'échelle de la référence
    // et du signal reçu (transparence) : un poids proportionnel au carré du rapport signal sur bruit
    const poids = choisies.map((a, i) => { const b = bruits[i] * (nrm[i].echelle.reduce((x, y) => x + y, 0) / c), t = Math.min(1, a.transparence ?? 1); return p.ponderer && b > 0 ? (t * t) / (b * b) : 1; });
    const pm = Math.max(...poids);
    const res = await empiler(stock, w, h, c, p, nrm, poids.map((x) => x / pm), (f) => progres(0.75 + f * 0.25, 'Empilement'));
    const L = luminance(res.image), Lp = L.map((v) => (v !== v ? 0 : v));
    return { ...res, n: choisies.length, expositionTotale: expo, bruitUnitaire: bruits[iref], bruitPile: bruitPixel(Lp, w, h), lieu: stock.lieu, params: p };
  } finally { await stock.liberer(); }
}
