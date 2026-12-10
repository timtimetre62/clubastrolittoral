// Moteur du labo, dans un fil d'exécution à part : l'interface reste fluide pendant les calculs.
// Les images ne quittent jamais l'appareil.
import { lireFits, ErreurFormat, infosFits, type EnteteFits } from './formats/fits';
import { lireTiff, ecrireTiff16 } from './formats/tiff';
import { lireImageStandard, exifJpeg } from './formats/standard';
import { EXTENSIONS_RAW } from './formats/raw';
import { ecrireFits } from './formats/fits';
import { apercu, luminance, recadrer, type Image, type ImageLue, type InfosPose } from './image';
import { analyser, construireMasters, empilerLumieres, preparer, type Analyse, type Categorie, type Masters, type OptionsPrepa, type ResultatEmpilement, type Source } from './pipeline';
import { detecterEtoiles, type Etoile } from './etoiles';
import { calibrerCouleurs, etirementAuto, lineaire, modeliserFond, nonLineaire, zoneCommune, type Cadre, type CalibCouleur, type ModeleFond, type ParamsRetouche } from './retouche';
import { autoRGBA, histoRVB, versRGBA } from './rendu';
import { genererDemo } from './demo';
import type { ParamsPile } from './pile';
import { plan } from './image';
import { medianeEnPlace } from './stats';

interface Fichier { id: string; nom: string; file: Blob; categorie: Categorie }

const ctx = self as unknown as { postMessage(m: unknown, t?: Transferable[]): void; onmessage: ((e: MessageEvent) => void) | null };
let fichiers: Fichier[] = [];
let masters: Masters | null = null, cleMasters = '';
let analyses: Analyse[] = [], refIdx = -1, prepaCourante: OptionsPrepa | null = null;
let pile: ResultatEmpilement | null = null;
let base: Image | null = null, petit: Image | null = null, cadrePetit: Cadre | null = null, zone = { x: 0, y: 0, w: 0, h: 0 };
let etoilesBase: Etoile[] = [], gains: number[] | null = null;
let modele: ModeleFond | null = null, cleModele = '', couleur: CalibCouleur | null = null;

const progres = (f: number, texte: string) => ctx.postMessage({ t: 'progres', f, texte });
const ext = (nom: string) => nom.split('.').pop()!.toLowerCase();

// ---------------------------------------------------------------- Lecture des fichiers

let rid = 0;
const attenteRaw = new Map<number, { ok: (im: ImageLue) => void; ko: (e: Error) => void }>();

async function lire(f: Fichier): Promise<ImageLue> {
  const e = ext(f.nom);
  try {
    if (['fits', 'fit', 'fts'].includes(e)) return lireFits(await f.file.arrayBuffer());
    if (['tif', 'tiff'].includes(e)) return await lireTiff(await f.file.arrayBuffer());
    if (['jpg', 'jpeg', 'png', 'webp'].includes(e)) return await lireImageStandard(f.file, f.nom);
    if (EXTENSIONS_RAW.includes(e)) {
      // LibRaw tourne depuis la page (il a son propre fil) : on lui demande le décodage
      const id = ++rid;
      return await new Promise<ImageLue>((ok, ko) => { attenteRaw.set(id, { ok, ko }); ctx.postMessage({ t: 'raw', rid: id, file: f.file, nom: f.nom }); });
    }
    if (e === 'xisf') throw new ErreurFormat('Format XISF (PixInsight) : exportez en FITS pour l’utiliser ici.');
    if (e === 'ser' || e === 'avi' || e === 'mp4') throw new ErreurFormat('Vidéo planétaire : ce labo traite des poses du ciel profond (FITS, RAW, TIFF, JPEG). Pour les planètes, AutoStakkert reste l’outil adapté.');
    throw new ErreurFormat(`Format .${e} non reconnu.`);
  } catch (err) {
    throw new Error(`${f.nom} : ${(err as Error).message}`);
  }
}

const sources = (): Source[] => fichiers.map((f) => ({ id: f.id, nom: f.nom, categorie: f.categorie, lire: () => lire(f) }));

/** Infos rapides sans tout décoder : en-tête FITS, EXIF JPEG. */
async function inventaire(f: Fichier): Promise<{ id: string; infos: InfosPose; w?: number; h?: number; bayer?: string; c?: number; bits?: number }> {
  const e = ext(f.nom);
  if (['fits', 'fit', 'fts'].includes(e)) {
    const tete = new Uint8Array(await f.file.slice(0, 2880 * 12).arrayBuffer()), en: EnteteFits = {};
    for (let p = 0; p + 80 <= tete.length; p += 80) {
      const c = String.fromCharCode(...tete.subarray(p, p + 80));
      if (c.startsWith('END ') || c.trim() === 'END') break;
      const m = c.match(/^([A-Z0-9_-]{1,8})\s*=\s*('(?:[^']|'')*'|[^/]*)/);
      if (m) { const v = m[2].trim(); en[m[1]] = v.startsWith("'") ? v.slice(1, -1).replace(/''/g, "'").trim() : v === 'T' ? true : v === 'F' ? false : Number.isFinite(Number(v)) ? Number(v) : v; }
    }
    return { id: f.id, infos: infosFits(en), w: Number(en.NAXIS1), h: Number(en.NAXIS2), c: Number(en.NAXIS3) >= 3 ? 3 : 1, bits: Number(en.BITPIX), bayer: String(en.BAYERPAT ?? en.COLORTYP ?? '').replace(/[^RGB]/g, '') || undefined };
  }
  if (['jpg', 'jpeg'].includes(e)) return { id: f.id, infos: exifJpeg(await f.file.slice(0, 256 * 1024).arrayBuffer()) };
  return { id: f.id, infos: {} };
}

// ---------------------------------------------------------------- Étapes

async function obtenirMasters() {
  const cle = fichiers.filter((f) => f.categorie !== 'lumiere').map((f) => f.id + f.categorie).join('|');
  if (!masters || cle !== cleMasters) { masters = await construireMasters(sources(), progres); cleMasters = cle; }
  return masters;
}

function resumeAnalyse(a: Analyse) {
  const { etoiles, ...reste } = a;
  return { ...reste, etoiles: etoiles.slice(0, 120).map((e) => [Math.round(e.x * 10) / 10, Math.round(e.y * 10) / 10, Math.round(e.fwhm * 10) / 10]) };
}

async function etapeAnalyser(prepa: OptionsPrepa) {
  const m = await obtenirMasters();
  prepaCourante = prepa;
  const r = await analyser(sources(), m, prepa, progres);
  analyses = r.analyses; refIdx = r.ref; pile = null; base = null;
  // Avertissements utiles sur la calibration
  const notes = [...m.notes];
  const expoL = analyses.find((a) => a.infos.exposition)?.infos.exposition;
  if (m.dark && m.expoDark && expoL && Math.abs(m.expoDark - expoL) > 0.05 * expoL) notes.push(`Les darks (${m.expoDark} s) n’ont pas la durée des brutes (${expoL} s) : faites-les à la même durée et à la même température.`);
  const tailleCal = m.dark ?? m.flat ?? m.offset;
  if (tailleCal && analyses[0]?.ok) {
    const f0 = fichiers.find((f) => f.categorie === 'lumiere');
    if (f0) { const b = await lire(f0); if (b.w !== tailleCal.w || b.h !== tailleCal.h) notes.push(`Les fichiers de calibration (${tailleCal.w}×${tailleCal.h}) n’ont pas la taille des brutes (${b.w}×${b.h}) : ils sont ignorés.`); }
  }
  if (!fichiers.some((f) => f.categorie === 'dark') && fichiers.some((f) => f.categorie === 'lumiere')) notes.push('Pas de darks : les pixels chauds sont corrigés automatiquement, mais le signal thermique reste.');
  return { analyses: analyses.map(resumeAnalyse), ref: refIdx, notes, masters: { dark: !!m.dark, flat: !!m.flat, offset: !!m.offset, darkflat: !!m.darkflat } };
}

async function etapeEmpiler(garder: string[], refId: string | null, params: Partial<ParamsPile>) {
  if (!prepaCourante || !masters) throw new Error('Lancez d’abord l’analyse.');
  for (const a of analyses) a.garder = garder.includes(a.id) && !!a.t;
  let ref = refIdx;
  if (refId) {
    const i = analyses.findIndex((a) => a.id === refId);
    if (i >= 0 && i !== refIdx) throw new Error('Changer de référence demande une nouvelle analyse.');
  }
  if (!analyses[ref]?.garder) analyses[ref].garder = true;
  pile = await empilerLumieres(sources(), analyses, ref, masters, prepaCourante, params, progres);
  const { w, h } = pile.image;
  zone = zoneCommune(pile.couverture, w, h, Math.max(1, Math.ceil(pile.n * 0.9)));
  await preparerRetouche(true);
  const infos = analyses[ref].infos;
  return {
    n: pile.n, w, h, c: pile.image.c, zone, expositionTotale: pile.expositionTotale, bruitUnitaire: pile.bruitUnitaire, bruitPile: pile.bruitPile,
    lieu: pile.lieu, params: pile.params, objet: infos.objet, focale: infos.focale, pixel: infos.pixel, nEtoiles: etoilesBase.length,
    gains, rejets: rapportRejets(),
  };
}

function rapportRejets() {
  if (!pile) return null;
  let b = 0, h = 0;
  for (let i = 0; i < pile.rejetsHaut.length; i++) { b += pile.rejetsBas[i]; h += pile.rejetsHaut[i]; }
  const tot = pile.rejetsHaut.length * pile.n * pile.image.c;
  return { bas: b / tot, haut: h / tot };
}

let recadrageCourant: boolean | null = null;
async function preparerRetouche(nouveau: boolean, recadrage = true) {
  if (!pile) return;
  if (!nouveau && recadrage === recadrageCourant) return;
  recadrageCourant = recadrage;
  const im = pile.image;
  base = recadrage && zone.w > 32 && zone.h > 32 ? recadrer(im, zone.x, zone.y, zone.w, zone.h) : im;
  petit = apercu(base, 1400);
  cadrePetit = { ox: 0, oy: 0, f: base.w / petit.w, W: base.w, H: base.h };
  if (nouveau || !etoilesBase.length) {
    const L = luminance(base).map((v) => (v !== v ? 0 : v));
    etoilesBase = detecterEtoiles(L, base.w, base.h, { max: 300 }).etoiles;
    gains = base.c === 3 ? calibrerCouleurs(base, etoilesBase, [0, 0, 0]).gain : null;
  }
  modele = null; cleModele = ''; couleur = null;
}

function contexte(p: ParamsRetouche) {
  const cle = JSON.stringify([p.fond, recadrageCourant]);
  if (cle !== cleModele || !couleur) {
    modele = p.fond.actif ? modeliserFond(petit!, { degre: p.fond.degre, grille: p.fond.grille, tolerance: p.fond.tolerance }) : null;
    // Fond de chaque canal après retrait du gradient : sert à neutraliser la dominante du ciel
    const sans = lineaire(petit!, { ...p, couleurs: { ...p.couleurs, neutraliser: false, etoiles: false, r: 1, v: 1, b: 1 } }, { modele, couleur: null }, cadrePetit!);
    const fond = Array.from({ length: sans.c }, (_, k) => { const d = plan(sans, k); const e: number[] = []; for (let i = 0; i < d.length; i += 5) e.push(d[i]); return medianeEnPlace(e); });
    couleur = { fond, gain: gains ?? fond.map(() => 1) };
    cleModele = cle;
  }
  return { modele, couleur };
}

function etirement(lin: Image, p: ParamsRetouche) {
  if (p.etirement.auto) return etirementAuto(lin, p.etirement.cible, p.etirement.protection);
  return { noir: p.etirement.noir, milieu: p.etirement.milieu, blanc: p.etirement.blanc };
}

async function etapeRetoucher(p: ParamsRetouche, brut: boolean) {
  if (!pile) throw new Error('Pas encore d’image empilée.');
  await preparerRetouche(false, p.recadrage);
  if (brut) { const r = autoRGBA(petit!, 1400); return { rgba: r, w: r.w, h: r.h }; }
  const c = contexte(p);
  const lin = lineaire(petit!, p, c, cadrePetit!);
  const et = etirement(lin, p);
  const fin = nonLineaire(lin, p, et, cadrePetit!.f);
  const rgba = versRGBA(fin);
  const f = cadrePetit!.f;
  return {
    rgba, w: rgba.w, h: rgba.h, histo: histoRVB(fin), etirement: et, couleur: c.couleur,
    echantillons: c.modele?.echantillons.map((e) => [e.x, e.y, e.garde ? 1 : 0]) ?? [], f, base: { w: base!.w, h: base!.h },
  };
}

async function etapeLoupe(p: ParamsRetouche, u: number, v: number, L: number, H: number) {
  if (!pile || !base) throw new Error('Pas encore d’image empilée.');
  const c = contexte(p);
  const w = Math.min(L, base.w), h = Math.min(H, base.h);
  const x0 = Math.max(0, Math.min(base.w - w, Math.round(u * base.w - w / 2))), y0 = Math.max(0, Math.min(base.h - h, Math.round(v * base.h - h / 2)));
  const morceau = recadrer(base, x0, y0, w, h);
  const linP = lineaire(petit!, p, c, cadrePetit!), et = etirement(linP, p);
  const lin = lineaire(morceau, p, c, { ox: x0, oy: y0, f: 1, W: base.w, H: base.h });
  return { rgba: versRGBA(nonLineaire(lin, p, et, 1)), x0, y0, w, h };
}

function etapeRejets() {
  if (!pile || !base) throw new Error('Pas encore d’image empilée.');
  const { w, h } = pile.image, n = pile.n;
  // Image grise (empilement) avec les rejets hauts en rouge et les rejets bas en bleu
  const gris = autoRGBA({ w, h, c: 1, data: luminance(pile.image).map((x) => (x !== x ? 0 : x)) }, Math.max(w, h));
  const px = gris.px;
  let maxH = 1;
  for (let i = 0; i < w * h; i++) if (pile.rejetsHaut[i] > maxH) maxH = pile.rejetsHaut[i];
  for (let i = 0; i < w * h; i++) {
    // un rejet dans tous les canaux à la fois = un vrai intrus (satellite, avion) ; le bruit ne touche qu'un canal
    const c = pile.image.c, hh = pile.rejetsHaut[i] >= c ? pile.rejetsHaut[i] / c : 0, bb = pile.rejetsBas[i] >= c ? pile.rejetsBas[i] / c : 0;
    const g = px[i * 4] * 0.45;
    px[i * 4] = Math.min(255, g + (hh > 0 ? 120 + 135 * Math.min(1, hh / Math.max(1, n * 0.15)) : 0));
    px[i * 4 + 1] = g;
    px[i * 4 + 2] = Math.min(255, g + (bb > 0 ? 90 + 120 * Math.min(1, bb / Math.max(1, n * 0.15)) : 0));
  }
  void maxH;
  // réduit pour l'écran
  const f = Math.max(1, Math.ceil(Math.max(w, h) / 1400)), W2 = Math.floor(w / f), H2 = Math.floor(h / f), out = new Uint8ClampedArray(W2 * H2 * 4);
  for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) {
    // max sur le bloc pour garder les fines traînées visibles
    let r = 0, g = 0, b = 0;
    for (let j = 0; j < f; j++) for (let i = 0; i < f; i++) { const q = ((y * f + j) * w + x * f + i) * 4; r = Math.max(r, px[q]); g = Math.max(g, px[q + 1]); b = Math.max(b, px[q + 2]); }
    const o = (y * W2 + x) * 4; out[o] = r; out[o + 1] = g; out[o + 2] = b; out[o + 3] = 255;
  }
  return { rgba: { w: W2, h: H2, px: out }, w: W2, h: H2 };
}

async function etapeExporter(format: string, p: ParamsRetouche) {
  if (!pile || !base) throw new Error('Pas encore d’image empilée.');
  const ref = analyses[refIdx];
  const nomBase = `${(ref?.infos.objet || 'empilement').replace(/[^\p{L}\p{N}_-]+/gu, '-')}_${pile.n}x${ref?.infos.exposition ?? ''}s`;
  if (format === 'fits') {
    const im = { ...base, data: base.data.map((v) => (v !== v ? 0 : v)) };
    const entete: EnteteFits = { NCOMBINE: pile.n, STACKCNT: pile.n, EXPTIME: pile.expositionTotale || 0, LIVETIME: pile.expositionTotale || 0, IMAGETYP: 'Master Light' };
    if (ref?.infos.objet) entete.OBJECT = ref.infos.objet;
    if (ref?.infos.focale) entete.FOCALLEN = ref.infos.focale;
    if (ref?.infos.pixel) entete.XPIXSZ = ref.infos.pixel * (prepaCourante?.dematricage === 'superpixel' ? 2 : 1) * (prepaCourante?.binning ?? 1);
    if (ref?.infos.date) entete['DATE-OBS'] = ref.infos.date;
    return { buf: ecrireFits(im, entete), nom: `${nomBase}_lineaire.fits`, mime: 'application/fits' };
  }
  progres(0.1, 'Traitement en pleine résolution…');
  const c = contexte(p);
  const linP = lineaire(petit!, p, c, cadrePetit!), et = etirement(linP, p);
  const lin = lineaire(base, p, c, { ox: 0, oy: 0, f: 1, W: base.w, H: base.h });
  progres(0.5, 'Étirement et finitions…');
  const fin = nonLineaire(lin, p, et, 1);
  progres(0.85, 'Écriture du fichier…');
  if (format === 'tiff') return { buf: ecrireTiff16(fin), nom: `${nomBase}.tif`, mime: 'image/tiff' };
  const r = versRGBA(fin), cv = new OffscreenCanvas(r.w, r.h);
  cv.getContext('2d')!.putImageData(new ImageData(r.px as Uint8ClampedArray<ArrayBuffer>, r.w, r.h), 0, 0);
  const jpeg = format === 'jpeg';
  const blob = await cv.convertToBlob({ type: jpeg ? 'image/jpeg' : 'image/png', quality: 0.93 });
  return { buf: await blob.arrayBuffer(), nom: `${nomBase}.${jpeg ? 'jpg' : 'png'}`, mime: blob.type };
}

async function exporterMaster(quel: 'dark' | 'flat' | 'offset' | 'darkflat') {
  const m = masters?.[quel];
  if (!m) throw new Error('Ce master n’existe pas encore.');
  return { buf: ecrireFits(m, { IMAGETYP: `Master ${quel}` }), nom: `master-${quel}.fits`, mime: 'application/fits' };
}

async function apercuFichier(id: string, prepa: OptionsPrepa, calibrer: boolean) {
  const f = fichiers.find((x) => x.id === id);
  if (!f) throw new Error('Fichier introuvable.');
  const brut = await lire(f);
  const infos = { w: brut.w, h: brut.h, c: brut.c, bayer: brut.bayer, format: brut.format, bits: brut.bits, linearisee: brut.linearisee, infos: brut.infos };
  const im = calibrer && f.categorie === 'lumiere' ? preparer(brut, await obtenirMasters(), prepa) : preparer(brut, { notes: [] }, { ...prepa, cosmetique: false });
  const det = f.categorie === 'lumiere' ? detecterEtoiles(luminance(im), im.w, im.h, { max: 300 }) : null;
  const r = autoRGBA(im, 1400);
  return { rgba: r, w: r.w, h: r.h, infos, imW: im.w, imH: im.h, etoiles: det?.etoiles.slice(0, 300).map((e) => [e.x, e.y, e.fwhm]) ?? [], fwhm: det?.fwhm, nEtoiles: det?.total };
}

// ---------------------------------------------------------------- Messages

ctx.onmessage = async (e: MessageEvent) => {
  const m = e.data;
  if (m.t === 'rawReponse') {
    const a = attenteRaw.get(m.rid);
    attenteRaw.delete(m.rid);
    if (!a) return;
    if (m.erreur) a.ko(new Error(m.erreur)); else a.ok(m.image);
    return;
  }
  const repondre = (r: unknown, tr: Transferable[] = []) => ctx.postMessage({ t: 'reponse', req: m.req, r }, tr);
  try {
    switch (m.t) {
      case 'fichiers': {
        fichiers = m.liste;
        const infos = [];
        for (const f of fichiers) infos.push(await inventaire(f).catch(() => ({ id: f.id, infos: {} })));
        repondre(infos); break;
      }
      case 'categorie': { const f = fichiers.find((x) => x.id === m.id); if (f) f.categorie = m.categorie; repondre(true); break; }
      case 'demo': {
        const d = genererDemo({}, (f) => progres(f, 'Fabrication des images d’exemple…'));
        repondre(d, d.map((x) => x.buf)); break;
      }
      case 'apercu': { const r = await apercuFichier(m.id, m.prepa, m.calibrer); repondre(r, [r.rgba.px.buffer]); break; }
      case 'analyser': { const r = await etapeAnalyser(m.prepa); repondre(r, r.analyses.flatMap((a) => (a.vignette ? [a.vignette.px.buffer] : []))); break; }
      case 'empiler': repondre(await etapeEmpiler(m.garder, m.ref, m.params)); break;
      case 'retoucher': { const r = await etapeRetoucher(m.params, !!m.brut); repondre(r, [r.rgba.px.buffer]); break; }
      case 'loupe': { const r = await etapeLoupe(m.params, m.u, m.v, m.L, m.H); repondre(r, [r.rgba.px.buffer]); break; }
      case 'rejets': { const r = etapeRejets(); repondre(r, [r.rgba.px.buffer]); break; }
      case 'exporter': { const r = await etapeExporter(m.format, m.params); repondre(r, [r.buf]); break; }
      case 'master': { const r = await exporterMaster(m.quel); repondre(r, [r.buf]); break; }
      default: throw new Error('Demande inconnue : ' + m.t);
    }
  } catch (err) {
    ctx.postMessage({ t: 'reponse', req: m.req, erreur: (err as Error).message || String(err) });
  }
};
