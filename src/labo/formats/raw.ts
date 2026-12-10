// RAW des appareils photo (CR2, CR3, NEF, ARW, DNG, RAF…) : décodés par LibRaw (WebAssembly), chargé seulement si besoin.
import type { Bayer, ImageLue } from '../image';
import { MOTIFS_BAYER, nouvelleImage, plan } from '../image';

export const EXTENSIONS_RAW = ['cr2', 'cr3', 'crw', 'nef', 'nrw', 'arw', 'srf', 'sr2', 'dng', 'raf', 'orf', 'rw2', 'pef', 'srw', 'x3f', 'erf', 'kdc', 'mrw', '3fr', 'iiq', 'rwl'];

type LibRawCtor = new () => {
  open(b: Uint8Array, s?: Record<string, unknown>): Promise<void>;
  metadata(full?: boolean): Promise<Record<string, any> | undefined>;
  imageData(): Promise<{ width: number; height: number; colors: number; bits: number; data: Uint8Array | Uint16Array } | undefined>;
  rawImageData(): Promise<{ raw_width: number; raw_height: number; top_margin: number; left_margin: number; width: number; height: number; data: Uint16Array } | undefined>;
  dispose(): void;
};
let module: Promise<LibRawCtor> | null = null;
const charger = () => (module ??= import('libraw-wasm').then((m) => m.default as unknown as LibRawCtor));

/** Motif de Bayer d'après le masque « filters » de LibRaw/dcraw et la description des couleurs. */
export function motifDepuisFilters(filters: number, cdesc = 'RGBG'): Bayer | undefined {
  if (!filters || filters < 1000) return undefined; // 0 : pas de mosaïque, 9 : X-Trans
  let m = '';
  for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) m += cdesc[(filters >>> ((((r << 1) & 14) | (c & 1)) << 1)) & 3] ?? '?';
  return MOTIFS_BAYER.includes(m as Bayer) ? (m as Bayer) : undefined;
}

/**
 * Lit un RAW. Par défaut on garde la mosaïque brute du capteur (comme un FITS de caméra couleur) :
 * darks, flats et dématriçage se font ensuite exactement comme pour une caméra astro.
 */
export async function lireRaw(buf: ArrayBuffer, nom: string): Promise<ImageLue> {
  const LibRaw = await charger();
  const lr = new LibRaw();
  try {
    await lr.open(new Uint8Array(buf), { outputBps: 16, gamm: [1, 1], noAutoBright: true, useCameraWb: false, useAutoWb: false, outputColor: 0, userQual: 0, useCameraMatrix: 0 });
    const meta = (await lr.metadata(true)) ?? {};
    const col = meta.color_data ?? {};
    const infos = {
      exposition: meta.shutter || undefined, iso: meta.iso_speed || undefined,
      date: meta.timestamp instanceof Date && !isNaN(+meta.timestamp) ? meta.timestamp.toISOString() : undefined,
      camera: [meta.camera_make, meta.camera_model].filter(Boolean).join(' ') || undefined, focale: meta.focal_len || undefined,
    };
    const motif = motifDepuisFilters(Number(meta.filters ?? 0), String(meta.cdesc ?? 'RGBG'));
    const raw = motif ? await lr.rawImageData().catch(() => undefined) : undefined;
    if (motif && raw?.data?.length) {
      const { raw_width: rw, top_margin: tm, left_margin: lm, width: w, height: h, data } = raw;
      let noir = Number(col.black) || 0;
      // Sans niveau de noir annoncé, on le mesure dans les colonnes masquées du capteur quand il y en a
      if (!noir && lm >= 8) {
        const v: number[] = [];
        for (let y = tm; y < tm + h; y += 7) for (let x = 2; x < lm - 2; x += 3) v.push(data[y * rw + x]);
        v.sort((a, b) => a - b); noir = v[v.length >> 1] ?? 0;
      }
      let max = Number(col.maximum) || 0;
      if (!max) { max = 0; for (let i = 0; i < data.length; i += 13) if (data[i] > max) max = data[i]; }
      const im = nouvelleImage(w, h, 1), d = im.data, inv = 1 / Math.max(1, max - noir);
      for (let y = 0; y < h; y++) {
        const o = (y + tm) * rw + lm;
        for (let x = 0; x < w; x++) d[y * w + x] = (data[o + x] - noir) * inv;
      }
      const bits = Number(col.raw_bps) || Math.ceil(Math.log2(max + 1));
      return { ...im, bayer: motif, infos, format: 'RAW ' + (nom.split('.').pop() ?? '').toUpperCase(), bits };
    }
    // X-Trans, Foveon… : on laisse LibRaw dématricer, en linéaire 16 bits
    const img = await lr.imageData();
    if (!img) throw new Error('LibRaw n’a pas pu décoder ce fichier.');
    const { width: w, height: h, colors } = img, src = img.data as Uint16Array, n = w * h;
    const im = nouvelleImage(w, h, colors >= 3 ? 3 : 1), div = img.bits === 8 ? 255 : 65535;
    for (let k = 0; k < im.c; k++) { const p = plan(im, k); for (let i = 0; i < n; i++) p[i] = src[i * colors + k] / div; }
    return { ...im, infos, format: 'RAW ' + (nom.split('.').pop() ?? '').toUpperCase(), bits: img.bits };
  } finally {
    lr.dispose();
  }
}
