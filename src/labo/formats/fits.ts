// Lecture et écriture du format FITS (images astronomiques) : entiers 8, 16, 32 bits et flottants, mono, Bayer ou RVB.
import { MOTIFS_BAYER, decalerBayer, retournerVerticalement, type Bayer, type ImageLue, type InfosPose, type Image } from '../image';

export type EnteteFits = Record<string, string | number | boolean>;

const BLOC = 2880;

function lireCarte(c: string): [string, string | number | boolean] | null {
  const cle = c.slice(0, 8).trim();
  if (!cle || cle === 'COMMENT' || cle === 'HISTORY' || c[8] !== '=') return null;
  let v = c.slice(10).trim();
  if (v.startsWith("'")) {
    // Chaîne : les apostrophes doublées valent une apostrophe
    let s = '', i = 1;
    while (i < v.length) {
      if (v[i] === "'") { if (v[i + 1] === "'") { s += "'"; i += 2; continue; } break; }
      s += v[i++];
    }
    return [cle, s.trimEnd()];
  }
  const barre = v.indexOf('/');
  if (barre >= 0) v = v.slice(0, barre).trim();
  if (v === 'T') return [cle, true];
  if (v === 'F') return [cle, false];
  const n = Number(v.replace(/D/i, 'E'));
  return [cle, Number.isFinite(n) ? n : v];
}

/** Lit les en-têtes successifs ; renvoie l'en-tête et la position des données. */
function lireEntete(o: Uint8Array, debut: number): { entete: EnteteFits; donnees: number } | null {
  const entete: EnteteFits = {};
  let p = debut;
  while (p + BLOC <= o.length) {
    for (let i = 0; i < 36; i++) {
      const c = String.fromCharCode(...o.subarray(p + i * 80, p + i * 80 + 80));
      if (c.startsWith('END') && c.slice(3).trim() === '') return { entete, donnees: p + BLOC };
      const kv = lireCarte(c);
      if (kv && !(kv[0] in entete)) entete[kv[0]] = kv[1];
    }
    p += BLOC;
  }
  return null;
}

const taille = (e: EnteteFits) => {
  const n = Number(e.NAXIS) || 0;
  if (!n) return 0;
  let t = Math.abs(Number(e.BITPIX)) / 8;
  for (let i = 1; i <= n; i++) t *= Number(e['NAXIS' + i]) || 0;
  return (t + (Number(e.PCOUNT) || 0)) * (Number(e.GCOUNT) || 1);
};

const num = (e: EnteteFits, ...cles: string[]) => {
  for (const c of cles) { const v = e[c]; if (typeof v === 'number' && Number.isFinite(v)) return v; if (typeof v === 'string' && v.trim() && Number.isFinite(Number(v))) return Number(v); }
  return undefined;
};
const txt = (e: EnteteFits, ...cles: string[]) => {
  for (const c of cles) { const v = e[c]; if (typeof v === 'string' && v.trim()) return v.trim(); }
  return undefined;
};

/** Type de pose d'après IMAGETYP / FRAME (« Light Frame », « DARK », « Flat Field », « Bias »…). */
export function typeDePose(s: string | undefined): InfosPose['type'] {
  if (!s) return undefined;
  const t = s.toLowerCase();
  if (/dark ?flat|flat ?dark/.test(t)) return 'darkflat';
  if (/bias|offset|zero/.test(t)) return 'offset';
  if (/dark/.test(t)) return 'dark';
  if (/flat/.test(t)) return 'flat';
  if (/light|object|science/.test(t)) return 'lumiere';
  return undefined;
}

export function infosFits(e: EnteteFits): InfosPose {
  return {
    exposition: num(e, 'EXPTIME', 'EXPOSURE', 'EXP_TIME'),
    gain: num(e, 'GAIN', 'EGAIN_SET'),
    iso: num(e, 'ISOSPEED', 'ISO'),
    temperature: num(e, 'CCD-TEMP', 'CCD_TEMP', 'SENSOR-TEMP', 'TEMPERAT'),
    date: txt(e, 'DATE-OBS', 'DATE-LOC', 'DATE'),
    instrument: txt(e, 'TELESCOP'),
    camera: txt(e, 'INSTRUME', 'CAMERA'),
    objet: txt(e, 'OBJECT', 'OBJNAME'),
    filtre: txt(e, 'FILTER'),
    type: typeDePose(txt(e, 'IMAGETYP', 'FRAME', 'FRAMETYP')),
    focale: num(e, 'FOCALLEN', 'FOCAL'),
    pixel: num(e, 'XPIXSZ', 'PIXSIZE1', 'PIXSIZE'),
    binning: num(e, 'XBINNING', 'BINNING'),
  };
}

export class ErreurFormat extends Error {}

/** Lit le premier HDU image d'un fichier FITS et normalise les valeurs entre 0 et 1. */
export function lireFits(buf: ArrayBuffer): ImageLue & { entete: EnteteFits } {
  const o = new Uint8Array(buf);
  if (String.fromCharCode(...o.subarray(0, 6)) !== 'SIMPLE') throw new ErreurFormat('Ce fichier ne commence pas comme un FITS (mot SIMPLE absent).');
  let pos = 0, h = lireEntete(o, 0);
  let primaire: EnteteFits | null = null;
  while (h) {
    const e = h.entete;
    if (!primaire) primaire = e;
    const nax = Number(e.NAXIS) || 0;
    if (e.XTENSION === 'BINTABLE' && e.ZIMAGE) throw new ErreurFormat('FITS compressé (.fz) : décompressez-le d’abord (Siril : « Enregistrer sous » en FITS non compressé).');
    if (nax >= 2 && (!e.XTENSION || e.XTENSION === 'IMAGE')) { pos = h.donnees; break; }
    const t = taille(e);
    const suivant = h.donnees + Math.ceil(t / BLOC) * BLOC;
    h = suivant < o.length ? lireEntete(o, suivant) : null;
  }
  if (!h) throw new ErreurFormat('Aucune image dans ce fichier FITS.');
  const e = { ...primaire, ...h.entete };
  const bitpix = Number(e.BITPIX), w = Number(e.NAXIS1), hh = Number(e.NAXIS2), n3 = Number(e.NAXIS) >= 3 ? Number(e.NAXIS3) || 1 : 1;
  if (!w || !hh) throw new ErreurFormat('Dimensions absentes de l’en-tête FITS.');
  const c = n3 >= 3 ? 3 : 1, n = w * hh * c;
  const oct = Math.abs(bitpix) / 8;
  if (pos + n * oct > o.length) throw new ErreurFormat('Fichier FITS tronqué : les données sont incomplètes.');
  const dv = new DataView(buf, pos, n * oct);
  const bzero = num(e, 'BZERO') ?? 0, bscale = num(e, 'BSCALE') ?? 1;
  const data = new Float32Array(n);
  let echelle = 1;
  switch (bitpix) {
    case 8: for (let i = 0; i < n; i++) data[i] = dv.getUint8(i) * bscale + bzero; echelle = 255; break;
    case 16: for (let i = 0; i < n; i++) data[i] = dv.getInt16(i * 2) * bscale + bzero; echelle = bzero >= 32768 || bzero === 0 ? 65535 : 32767; break;
    case 32: for (let i = 0; i < n; i++) data[i] = dv.getInt32(i * 4) * bscale + bzero; echelle = 4294967295; break;
    case -32: for (let i = 0; i < n; i++) data[i] = dv.getFloat32(i * 4); break;
    case -64: for (let i = 0; i < n; i++) data[i] = dv.getFloat64(i * 8); break;
    default: throw new ErreurFormat(`Profondeur FITS non prise en charge (BITPIX = ${bitpix}).`);
  }
  if (bitpix === 16 && bzero === 0) {
    // Entiers signés sans décalage : on ramène 0…32767 (rare, mais vu sur de vieilles caméras)
    for (let i = 0; i < n; i++) if (data[i] < 0) data[i] += 65536;
    echelle = 65535;
  }
  if (bitpix < 0) {
    // Flottants : déjà entre 0 et 1, ou en ADU sur 16 bits selon le logiciel
    let max = 0;
    for (let i = 0; i < n; i += 7) { const v = data[i]; if (v === v && v > max) max = v; }
    for (let i = 0; i < n; i++) if (data[i] !== data[i]) data[i] = 0;
    echelle = max <= 1.5 ? 1 : max <= 65535 * 1.02 ? 65535 : max;
    if (num(e, 'DATAMAX') && max > 1.5) echelle = Math.max(echelle, Number(e.DATAMAX));
  }
  if (echelle !== 1) { const inv = 1 / echelle; for (let i = 0; i < n; i++) data[i] *= inv; }
  const bitsUtiles = bitpix > 0 ? bitpix : 32;

  // Mosaïque de Bayer : BAYERPAT (NINA, SharpCap, ASIAIR), COLORTYP, CFATYPE, avec décalages éventuels
  let bayer: Bayer | undefined;
  const motif = (txt(e, 'BAYERPAT', 'COLORTYP', 'CFATYPE', 'CFA-PAT') ?? '').toUpperCase().replace(/[^RGB]/g, '');
  if (c === 1 && MOTIFS_BAYER.includes(motif as Bayer)) {
    bayer = decalerBayer(motif as Bayer, num(e, 'XBAYROFF', 'BAYOFFX') ?? 0, num(e, 'YBAYROFF', 'BAYOFFY') ?? 0);
  }
  const im: ImageLue & { entete: EnteteFits } = { w, h: hh, c, data, bayer, infos: infosFits(e), format: 'FITS', bits: bitsUtiles, entete: e };
  // FITS place l'origine en bas ; la plupart des logiciels de capture écrivent de haut en bas et le disent (ROWORDER).
  if (String(e.ROWORDER ?? '').toUpperCase() === 'BOTTOM-UP') {
    retournerVerticalement(im);
    if (bayer && hh % 2 === 1) im.bayer = decalerBayer(bayer, 0, 1);
  }
  return im;
}

function carte(cle: string, v: string | number | boolean, commentaire = ''): string {
  let val: string;
  if (typeof v === 'boolean') val = (v ? 'T' : 'F').padStart(20);
  else if (typeof v === 'number') val = (Number.isInteger(v) ? String(v) : v.toPrecision(10).replace(/\.?0+$/, '').replace('e', 'E')).padStart(20);
  else val = `'${v.replace(/'/g, "''").replace(/[^\x20-\x7e]/g, '?').padEnd(8)}'`.padEnd(20);
  const c = `${cle.padEnd(8)}= ${val}${commentaire ? ' / ' + commentaire.replace(/[^\x20-\x7e]/g, '?') : ''}`;
  return c.slice(0, 80).padEnd(80);
}

/** Écrit une image en FITS flottant 32 bits (valeurs 0…1), lisible par Siril, PixInsight, ASTAP… */
export function ecrireFits(im: Image, extra: EnteteFits = {}): ArrayBuffer {
  const cartes = [
    carte('SIMPLE', true, 'conforme au standard FITS'), carte('BITPIX', -32, 'flottants IEEE 32 bits'), carte('NAXIS', im.c === 3 ? 3 : 2),
    carte('NAXIS1', im.w), carte('NAXIS2', im.h), ...(im.c === 3 ? [carte('NAXIS3', 3)] : []),
    carte('BZERO', 0), carte('BSCALE', 1), carte('ROWORDER', 'TOP-DOWN', 'premiere ligne = haut de l image'),
    ...Object.entries(extra).map(([k, v]) => carte(k.toUpperCase().slice(0, 8), v)),
    carte('PROGRAM', 'Labo astrophoto - Club Astro Littoral'),
  ];
  let tete = cartes.join('') + 'END'.padEnd(80);
  tete = tete.padEnd(Math.ceil(tete.length / BLOC) * BLOC, ' ');
  const n = im.data.length, octets = Math.ceil((n * 4) / BLOC) * BLOC;
  const out = new ArrayBuffer(tete.length + octets), u = new Uint8Array(out);
  for (let i = 0; i < tete.length; i++) u[i] = tete.charCodeAt(i);
  const dv = new DataView(out, tete.length);
  for (let i = 0; i < n; i++) dv.setFloat32(i * 4, im.data[i]);
  return out;
}

/** Écrit une image brute 16 bits entière (pour les tests : comme une caméra). */
export function ecrireFits16(im: Image, extra: EnteteFits = {}): ArrayBuffer {
  const cartes = [carte('SIMPLE', true), carte('BITPIX', 16), carte('NAXIS', im.c === 3 ? 3 : 2), carte('NAXIS1', im.w), carte('NAXIS2', im.h),
    ...(im.c === 3 ? [carte('NAXIS3', 3)] : []), carte('BZERO', 32768), carte('BSCALE', 1),
    ...Object.entries(extra).map(([k, v]) => carte(k.toUpperCase().slice(0, 8), v))];
  let tete = cartes.join('') + 'END'.padEnd(80);
  tete = tete.padEnd(Math.ceil(tete.length / BLOC) * BLOC, ' ');
  const n = im.data.length, out = new ArrayBuffer(tete.length + Math.ceil((n * 2) / BLOC) * BLOC), u = new Uint8Array(out);
  for (let i = 0; i < tete.length; i++) u[i] = tete.charCodeAt(i);
  const dv = new DataView(out, tete.length);
  for (let i = 0; i < n; i++) dv.setInt16(i * 2, Math.round(Math.max(0, Math.min(1, im.data[i])) * 65535) - 32768);
  return out;
}
