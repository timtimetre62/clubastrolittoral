// Image de travail du labo : flottants 32 bits, valeurs linéaires entre 0 et 1, plans séparés (R, puis V, puis B).

export type Bayer = 'RGGB' | 'BGGR' | 'GRBG' | 'GBRG';
export const MOTIFS_BAYER: Bayer[] = ['RGGB', 'BGGR', 'GRBG', 'GBRG'];

export interface Image {
  w: number;
  h: number;
  /** 1 (mono ou mosaïque de Bayer) ou 3 (couleur). */
  c: 1 | 3;
  /** Plans séparés : le canal k commence à k·w·h. */
  data: Float32Array;
}

/** Ce que l'on sait d'une prise de vue, lu dans l'en-tête FITS ou les EXIF. */
export interface InfosPose {
  exposition?: number; // s
  gain?: number;
  iso?: number;
  temperature?: number; // °C capteur
  date?: string; // ISO
  instrument?: string;
  camera?: string;
  objet?: string;
  filtre?: string;
  type?: 'lumiere' | 'dark' | 'flat' | 'offset' | 'darkflat';
  focale?: number; // mm
  pixel?: number; // µm
  binning?: number;
}

export interface ImageLue extends Image {
  /** Motif de la matrice de Bayer si l'image est une mosaïque brute d'un capteur couleur. */
  bayer?: Bayer;
  infos: InfosPose;
  /** Format d'origine, pour l'affichage. */
  format: string;
  /** Profondeur d'origine (8, 12, 14, 16, 32…). */
  bits: number;
  /** Les données venaient d'un fichier non linéaire (JPEG, PNG…) et ont été linéarisées. */
  linearisee?: boolean;
}

export const nouvelleImage = (w: number, h: number, c: 1 | 3): Image => ({ w, h, c, data: new Float32Array(w * h * c) });
export const plan = (im: Image, k: number) => im.data.subarray(k * im.w * im.h, (k + 1) * im.w * im.h);
export const copie = (im: Image): Image => ({ w: im.w, h: im.h, c: im.c, data: im.data.slice() });

/** Luminance (moyenne des canaux) d'une image couleur ; l'image elle-même si mono. */
export function luminance(im: Image): Float32Array {
  if (im.c === 1) return im.data;
  const n = im.w * im.h, out = new Float32Array(n), d = im.data;
  for (let i = 0; i < n; i++) out[i] = (d[i] + d[i + n] + d[i + 2 * n]) / 3;
  return out;
}

/** Couleur du pixel (0 R, 1 V, 2 B) d'une mosaïque de Bayer. */
export function couleurBayer(motif: Bayer, x: number, y: number): 0 | 1 | 2 {
  const ch = motif[(y & 1) * 2 + (x & 1)];
  return ch === 'R' ? 0 : ch === 'G' ? 1 : 2;
}

/** Décale le motif quand on retire une ligne ou une colonne en haut ou à gauche (recadrage, ROWORDER). */
export function decalerBayer(motif: Bayer, dx: number, dy: number): Bayer {
  const m = motif.split('');
  let g = [[m[0], m[1]], [m[2], m[3]]];
  if (dx & 1) g = g.map((l) => [l[1], l[0]]);
  if (dy & 1) g = [g[1], g[0]];
  return (g[0].join('') + g[1].join('')) as Bayer;
}

/** Retourne l'image de haut en bas (convention FITS « BOTTOM-UP »). */
export function retournerVerticalement(im: Image) {
  const { w, h } = im, ligne = new Float32Array(w);
  for (let k = 0; k < im.c; k++) {
    const p = plan(im, k);
    for (let y = 0; y < h >> 1; y++) {
      const a = p.subarray(y * w, y * w + w), b = p.subarray((h - 1 - y) * w, (h - y) * w);
      ligne.set(a); a.set(b); b.set(ligne);
    }
  }
}

/** Réduit une image par un facteur entier (moyenne des blocs), pour l'aperçu ou le binning. */
export function reduire(im: Image, f: number): Image {
  if (f <= 1) return im;
  const w = Math.floor(im.w / f), h = Math.floor(im.h / f), out = nouvelleImage(w, h, im.c), inv = 1 / (f * f);
  for (let k = 0; k < im.c; k++) {
    const src = plan(im, k), dst = plan(out, k);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let s = 0;
      for (let j = 0; j < f; j++) { const o = (y * f + j) * im.w + x * f; for (let i = 0; i < f; i++) s += src[o + i]; }
      dst[y * w + x] = s * inv;
    }
  }
  return out;
}

/** Réduit à une largeur maximale (aperçu), facteur réel avec moyenne par zone. */
export function apercu(im: Image, maxCote: number): Image {
  const f = Math.max(im.w, im.h) / maxCote;
  if (f <= 1) return im;
  const w = Math.max(1, Math.round(im.w / f)), h = Math.max(1, Math.round(im.h / f)), out = nouvelleImage(w, h, im.c);
  for (let k = 0; k < im.c; k++) {
    const src = plan(im, k), dst = plan(out, k);
    for (let y = 0; y < h; y++) {
      const y0 = Math.floor(y * f), y1 = Math.max(y0 + 1, Math.min(im.h, Math.floor((y + 1) * f)));
      for (let x = 0; x < w; x++) {
        const x0 = Math.floor(x * f), x1 = Math.max(x0 + 1, Math.min(im.w, Math.floor((x + 1) * f)));
        let s = 0;
        for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) s += src[j * im.w + i];
        dst[y * w + x] = s / ((y1 - y0) * (x1 - x0));
      }
    }
  }
  return out;
}

/** Recadre une image (rectangle en pixels). */
export function recadrer(im: Image, x0: number, y0: number, w: number, h: number): Image {
  const out = nouvelleImage(w, h, im.c);
  for (let k = 0; k < im.c; k++) {
    const s = plan(im, k), d = plan(out, k);
    for (let y = 0; y < h; y++) d.set(s.subarray((y + y0) * im.w + x0, (y + y0) * im.w + x0 + w), y * w);
  }
  return out;
}
