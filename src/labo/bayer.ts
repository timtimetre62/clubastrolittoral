// Capteurs couleur : correction des pixels chauds sur la mosaïque, puis dématriçage (bilinéaire ou super-pixel).
import { couleurBayer, nouvelleImage, plan, type Bayer, type Image } from './image';
import { bruitPixel } from './stats';

/** Correction cosmétique : remplace les pixels chauds ou morts isolés par la moyenne de leurs voisins de même couleur. */
export function corrigerPixels(im: Image, bayer: Bayer | undefined, kappa = 6, carte?: Uint8Array): number {
  const { w, h } = im, d = im.data, pas = bayer ? 2 : 1;
  const sigma = Math.max(1e-6, bruitPixel(d, w, h) * (bayer ? 1.6 : 1));
  let n = 0;
  const m4 = new Float32Array(4);
  for (let y = 2 * pas; y < h - 2 * pas; y++) for (let x = 2 * pas; x < w - 2 * pas; x++) {
    const i = y * w + x, v = d[i];
    if (carte && carte[i]) { d[i] = (d[i - pas] + d[i + pas] + d[i - pas * w] + d[i + pas * w]) / 4; n++; continue; }
    // médiane des 4 voisins de même couleur (moyenne des deux du milieu)
    m4[0] = d[i - pas]; m4[1] = d[i + pas]; m4[2] = d[i - pas * w]; m4[3] = d[i + pas * w];
    if (m4[0] > m4[1]) { const t = m4[0]; m4[0] = m4[1]; m4[1] = t; }
    if (m4[2] > m4[3]) { const t = m4[2]; m4[2] = m4[3]; m4[3] = t; }
    const med = (Math.max(m4[0], m4[2]) + Math.min(m4[1], m4[3])) / 2, ex = v - med;
    if (ex > kappa * sigma) {
      // Une étoile éclaire aussi les pixels voisins immédiats ; un pixel chaud est seul
      const proches = bayer ? (d[i - 1] + d[i + 1] + d[i - w] + d[i + w]) / 4 - med : Math.max(d[i - 1], d[i + 1], d[i - w], d[i + w]) - med;
      if (proches < ex * (bayer ? 0.18 : 0.22)) { d[i] = med; n++; }
    } else if (-ex > kappa * sigma && v < med * 0.5) { d[i] = med; n++; }
  }
  return n;
}

/** Carte des pixels chauds d'un master dark (pour les corriger dans chaque brute, même faibles). */
export function cartePixelsChauds(dark: Image, kappa = 8): Uint8Array {
  const { w, h } = dark, d = dark.data, s = Math.max(1e-6, bruitPixel(d, w, h)), carte = new Uint8Array(w * h);
  const ech = Float32Array.from({ length: Math.min(d.length, 100_000) }, (_, k) => d[Math.floor((k * d.length) / Math.min(d.length, 100_000))]).sort();
  const med = ech[ech.length >> 1];
  for (let i = 0; i < d.length; i++) if (d[i] - med > kappa * s) carte[i] = 1;
  return carte;
}

/** Super-pixel : chaque bloc 2×2 donne un pixel RVB (résolution divisée par 2, aucun artefact, très rapide). */
export function superPixel(im: Image, motif: Bayer): Image {
  const w = im.w >> 1, h = im.h >> 1, out = nouvelleImage(w, h, 3), d = im.data, W = im.w;
  const R = plan(out, 0), G = plan(out, 1), B = plan(out, 2);
  const pos: number[][] = [[], [], []];
  for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) pos[couleurBayer(motif, i, j)].push(j * W + i);
  const [r0] = pos[0], [b0] = pos[2], [g0, g1] = pos[1];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = 2 * y * W + 2 * x, k = y * w + x;
    R[k] = d[o + r0]; B[k] = d[o + b0]; G[k] = (d[o + g0] + d[o + g1]) / 2;
  }
  return out;
}

/** Dématriçage bilinéaire pleine résolution, avec bords traités. */
export function dematricer(im: Image, motif: Bayer): Image {
  const { w, h } = im, d = im.data, out = nouvelleImage(w, h, 3), n = w * h;
  const o = out.data;
  // Couleur de chaque position du motif 2×2
  const coul = [couleurBayer(motif, 0, 0), couleurBayer(motif, 1, 0), couleurBayer(motif, 0, 1), couleurBayer(motif, 1, 1)];
  const lent = (x: number, y: number) => {
    const s = [0, 0, 0], c = [0, 0, 0];
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const xx = x + i, yy = y + j;
      if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
      const k = coul[(yy & 1) * 2 + (xx & 1)];
      if (k === coul[(y & 1) * 2 + (x & 1)] && (i || j)) continue;
      s[k] += d[yy * w + xx]; c[k]++;
    }
    const p = y * w + x;
    for (let k = 0; k < 3; k++) o[k * n + p] = c[k] ? s[k] / c[k] : 0;
  };
  for (let y = 0; y < h; y++) {
    if (y === 0 || y === h - 1) { for (let x = 0; x < w; x++) lent(x, y); continue; }
    lent(0, y); lent(w - 1, y);
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x, k = coul[(y & 1) * 2 + (x & 1)], v = d[p];
      const croix = (d[p - 1] + d[p + 1] + d[p - w] + d[p + w]) / 4;
      const diag = (d[p - w - 1] + d[p - w + 1] + d[p + w - 1] + d[p + w + 1]) / 4;
      const horiz = (d[p - 1] + d[p + 1]) / 2, vert = (d[p - w] + d[p + w]) / 2;
      if (k === 1) {
        // Vert : rouge et bleu sont à gauche/droite ou en haut/bas selon la ligne
        const kh = coul[(y & 1) * 2 + ((x + 1) & 1)];
        o[n + p] = v;
        o[kh * n + p] = horiz;
        o[(2 - kh) * n + p] = vert;
      } else {
        o[k * n + p] = v;
        o[n + p] = croix;
        o[(2 - k) * n + p] = diag;
      }
    }
  }
  return out;
}

/** Équilibre des deux verts d'une mosaïque (certains capteurs ont un léger écart qui laisse une trame). */
export function egaliserVerts(im: Image, motif: Bayer) {
  const { w, h } = im, d = im.data;
  let s1 = 0, s2 = 0, n1 = 0, n2 = 0;
  for (let y = 0; y < h; y += 3) for (let x = 0; x < w; x += 3) {
    if (couleurBayer(motif, x, y) !== 1) continue;
    if (y & 1) { s2 += d[y * w + x]; n2++; } else { s1 += d[y * w + x]; n1++; }
  }
  const m1 = s1 / Math.max(1, n1), m2 = s2 / Math.max(1, n2);
  if (!(m1 > 0 && m2 > 0) || Math.abs(m1 / m2 - 1) < 0.002) return;
  const f = m1 / m2;
  for (let y = 1; y < h; y += 2) for (let x = 0; x < w; x++) if (couleurBayer(motif, x, y) === 1) d[y * w + x] *= f;
}
