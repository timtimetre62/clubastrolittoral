// Ré-échantillonnage d'une image dans le repère de la référence (interpolation bicubique avec garde-fou).
import { appliquer, type Affine } from './alignement';
import { nouvelleImage, plan, type Image } from './image';

const cr = (t: number) => {
  // Noyau de Catmull-Rom
  const a = Math.abs(t);
  return a < 1 ? 1.5 * a * a * a - 2.5 * a * a + 1 : a < 2 ? -0.5 * a * a * a + 2.5 * a * a - 4 * a + 2 : 0;
};

/**
 * Chaque pixel de sortie (repère de la référence) va chercher sa valeur dans l'image via t.
 * Hors de l'image : NaN (pas de donnée), ignoré ensuite par l'empilement.
 */
export function reechantillonner(im: Image, t: Affine, w = im.w, h = im.h, mode: 'bicubique' | 'bilineaire' = 'bicubique'): Image {
  const out = nouvelleImage(w, h, im.c), W = im.w, H = im.h;
  // Translation entière pure : simple copie
  if (t[0] === 1 && t[1] === 0 && t[3] === 0 && t[4] === 1 && Number.isInteger(t[2]) && Number.isInteger(t[5])) {
    for (let k = 0; k < im.c; k++) {
      const s = plan(im, k), d = plan(out, k);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const xs = x + t[2], ys = y + t[5];
        d[y * w + x] = xs >= 0 && ys >= 0 && xs < W && ys < H ? s[ys * W + xs] : NaN;
      }
    }
    return out;
  }
  const plans = Array.from({ length: im.c }, (_, k) => plan(im, k)), dst = Array.from({ length: im.c }, (_, k) => plan(out, k));
  const wx = new Float32Array(4), wy = new Float32Array(4);
  for (let y = 0; y < h; y++) {
    let [xs, ys] = appliquer(t, 0, y);
    const ax = t[0], ay = t[3];
    for (let x = 0; x < w; x++, xs += ax, ys += ay) {
      const p = y * w + x;
      if (xs < -0.5 || ys < -0.5 || xs > W - 0.5 || ys > H - 0.5) { for (let k = 0; k < im.c; k++) dst[k][p] = NaN; continue; }
      const x0 = Math.floor(xs), y0 = Math.floor(ys), fx = xs - x0, fy = ys - y0;
      if (mode === 'bilineaire' || x0 < 1 || y0 < 1 || x0 >= W - 2 || y0 >= H - 2) {
        const xa = Math.max(0, Math.min(W - 1, x0)), xb = Math.max(0, Math.min(W - 1, x0 + 1));
        const ya = Math.max(0, Math.min(H - 1, y0)), yb = Math.max(0, Math.min(H - 1, y0 + 1));
        for (let k = 0; k < im.c; k++) {
          const s = plans[k];
          dst[k][p] = (s[ya * W + xa] * (1 - fx) + s[ya * W + xb] * fx) * (1 - fy) + (s[yb * W + xa] * (1 - fx) + s[yb * W + xb] * fx) * fy;
        }
        continue;
      }
      for (let i = 0; i < 4; i++) { wx[i] = cr(fx - (i - 1)); wy[i] = cr(fy - (i - 1)); }
      for (let k = 0; k < im.c; k++) {
        const s = plans[k];
        let v = 0;
        for (let j = 0; j < 4; j++) {
          const o = (y0 - 1 + j) * W + x0 - 1;
          v += wy[j] * (wx[0] * s[o] + wx[1] * s[o + 1] + wx[2] * s[o + 2] + wx[3] * s[o + 3]);
        }
        // Garde-fou : pas d'anneau sombre autour des étoiles brillantes
        const a = s[y0 * W + x0], b = s[y0 * W + x0 + 1], c = s[(y0 + 1) * W + x0], d = s[(y0 + 1) * W + x0 + 1];
        const mn = Math.min(a, b, c, d), mx = Math.max(a, b, c, d);
        dst[k][p] = v < mn ? mn : v > mx ? mx : v;
      }
    }
  }
  return out;
}
