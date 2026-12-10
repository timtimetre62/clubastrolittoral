// Passage à l'écran : image 0…1 vers pixels RGBA, et étirement automatique pour un coup d'œil rapide.
import { apercu, plan, type Image } from './image';
import { mtf, milieuPour } from './retouche';
import { statsRobustes } from './stats';

export interface RGBA { w: number; h: number; px: Uint8ClampedArray }

export function versRGBA(im: Image): RGBA {
  const n = im.w * im.h, px = new Uint8ClampedArray(n * 4), d = im.data;
  for (let i = 0; i < n; i++) {
    const r = d[i], g = im.c === 3 ? d[i + n] : r, b = im.c === 3 ? d[i + 2 * n] : r;
    px[i * 4] = r * 255 + 0.5; px[i * 4 + 1] = g * 255 + 0.5; px[i * 4 + 2] = b * 255 + 0.5; px[i * 4 + 3] = 255;
  }
  return { w: im.w, h: im.h, px };
}

/** Étirement automatique canal par canal (neutralise aussi la dominante) : pour les vignettes et l'aperçu d'une brute. */
export function autoRGBA(im: Image, maxCote: number, cible = 0.22): RGBA {
  const a = apercu(im, maxCote), out: Image = { ...a, data: new Float32Array(a.data.length) };
  for (let k = 0; k < a.c; k++) {
    const p = plan(a, k), o = plan(out, k), s = statsRobustes(p, 60_000);
    const noir = Math.max(s.min, s.mediane - 2.8 * s.sigma), blanc = Math.max(noir + 1e-6, Math.min(1, s.max));
    const m = milieuPour((s.mediane - noir) / (blanc - noir), cible);
    for (let i = 0; i < p.length; i++) { const v = p[i]; o[i] = v !== v ? 0 : mtf((v - noir) / (blanc - noir), m); }
  }
  return versRGBA(out);
}

/** Histogramme RVB (ou mono) d'une image affichable, en 256 classes. */
export function histoRVB(im: Image): number[][] {
  const n = im.w * im.h, out: number[][] = [];
  for (let k = 0; k < im.c; k++) {
    const h = new Array(256).fill(0), p = plan(im, k);
    for (let i = 0; i < n; i++) h[Math.max(0, Math.min(255, Math.round(p[i] * 255)))]++;
    out.push(h);
  }
  void n;
  return out;
}
