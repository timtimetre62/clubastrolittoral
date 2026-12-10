// Statistiques robustes : médiane, écart absolu médian, bruit, sur des millions de pixels sans tout trier.

/** k-ième plus petit élément (algorithme de sélection rapide de Hoare) ; modifie le tableau. */
export function selection(a: Float32Array | number[], k: number, debut = 0, fin = a.length - 1): number {
  let l = debut, r = fin;
  while (r > l) {
    const piv = a[(l + r) >> 1];
    let i = l, j = r;
    while (i <= j) {
      while (a[i] < piv) i++;
      while (a[j] > piv) j--;
      if (i <= j) { const t = a[i]; a[i] = a[j]; a[j] = t; i++; j--; }
    }
    if (k <= j) r = j; else if (k >= i) l = i; else break;
  }
  return a[k];
}

/** Médiane (modifie le tableau). */
export function medianeEnPlace(a: Float32Array | number[], n = a.length): number {
  if (n === 0) return NaN;
  const m = n >> 1, v = selection(a, m, 0, n - 1);
  if (n & 1) return v;
  let max = -Infinity;
  for (let i = 0; i < m; i++) if (a[i] > max) max = a[i];
  return (max + v) / 2;
}
export const mediane = (a: ArrayLike<number>) => medianeEnPlace(Float32Array.from(a));

/** Échantillon régulier d'au plus n valeurs finies (ignore les pixels morts à 0 exactement si demandé). */
export function echantillon(d: Float32Array, n = 200_000, sauf0 = false): Float32Array {
  const pas = Math.max(1, Math.floor(d.length / n)), out = new Float32Array(Math.ceil(d.length / pas));
  let m = 0;
  for (let i = 0; i < d.length; i += pas) { const v = d[i]; if (v === v && (!sauf0 || v !== 0)) out[m++] = v; }
  return out.subarray(0, m);
}

export interface Stats { mediane: number; mad: number; sigma: number; min: number; max: number; moyenne: number }

/** Médiane, MAD et bruit estimé (σ ≈ 1,4826·MAD) d'un plan, sur un échantillon. */
export function statsRobustes(d: Float32Array, n = 200_000): Stats {
  const e = echantillon(d, n);
  let min = Infinity, max = -Infinity, s = 0;
  for (let i = 0; i < e.length; i++) { const v = e[i]; if (v < min) min = v; if (v > max) max = v; s += v; }
  const med = medianeEnPlace(e);
  for (let i = 0; i < e.length; i++) e[i] = Math.abs(e[i] - med);
  const mad = medianeEnPlace(e);
  return { mediane: med, mad, sigma: 1.4826 * mad, min, max, moyenne: s / Math.max(1, e.length) };
}

/** Bruit par différences de pixels voisins (insensible aux nébuleuses et gradients) : MAD des différences / √2. */
export function bruitPixel(d: Float32Array, w: number, h: number): number {
  const pas = Math.max(1, Math.floor((w * h) / 400_000)), out: number[] = [];
  for (let i = 0; i + 1 < w * h; i += pas) { if ((i % w) === w - 1) continue; out.push(d[i + 1] - d[i]); }
  const a = Float32Array.from(out), m = medianeEnPlace(a.slice());
  for (let i = 0; i < a.length; i++) a[i] = Math.abs(a[i] - m);
  return (1.4826 * medianeEnPlace(a)) / Math.SQRT2;
}

/** Histogramme sur [0, 1] en n classes. */
export function histogramme(d: Float32Array, n = 256, pas = 1): Uint32Array {
  const h = new Uint32Array(n);
  for (let i = 0; i < d.length; i += pas) {
    const v = d[i];
    const k = v <= 0 ? 0 : v >= 1 ? n - 1 : Math.floor(v * n);
    h[k]++;
  }
  return h;
}
