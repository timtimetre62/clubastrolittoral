// Empilement : normalisation des images, puis combinaison pixel par pixel avec rejet des valeurs aberrantes
// (satellites, avions, rayons cosmiques), bande par bande pour tenir en mémoire.
import { nouvelleImage, plan, type Image } from './image';
import type { Stock } from './stockage';

export type Methode = 'moyenne' | 'mediane' | 'sigma' | 'winsor' | 'percentile';
export type Normalisation = 'aucune' | 'additive' | 'multiplicative';

export interface ParamsPile { methode: Methode; kBas: number; kHaut: number; normalisation: Normalisation; ponderer: boolean }

export const NOMS_METHODES: Record<Methode, string> = {
  moyenne: 'Moyenne simple', mediane: 'Médiane', sigma: 'Moyenne avec rejet sigma', winsor: 'Rejet sigma winsorisé', percentile: 'Rejet par percentile',
};

/** Méthode conseillée selon le nombre d'images (mêmes repères que Siril et DeepSkyStacker). */
export function methodeConseillee(n: number): Methode {
  if (n < 3) return 'moyenne';
  if (n < 6) return 'percentile';
  if (n < 30) return 'winsor';
  return 'sigma';
}

function trierInsertion(v: Float32Array, w: Float32Array, n: number) {
  for (let i = 1; i < n; i++) {
    const x = v[i], y = w[i];
    let j = i - 1;
    while (j >= 0 && v[j] > x) { v[j + 1] = v[j]; w[j + 1] = w[j]; j--; }
    v[j + 1] = x; w[j + 1] = y;
  }
}

const medTrie = (v: Float32Array, a: number, b: number) => { const n = b - a, m = a + (n >> 1); return n & 1 ? v[m] : (v[m - 1] + v[m]) / 2; };

/**
 * Combine n valeurs (déjà normalisées) ; renvoie la valeur et compte les rejets bas/haut dans rej.
 * v et poids sont modifiés (tri).
 */
export function combiner(v: Float32Array, poids: Float32Array, n: number, p: ParamsPile, rej: [number, number]): number {
  rej[0] = rej[1] = 0;
  if (n === 0) return NaN;
  if (n === 1) return v[0];
  if (p.methode === 'moyenne') { let s = 0, sw = 0; for (let i = 0; i < n; i++) { s += v[i] * poids[i]; sw += poids[i]; } return s / sw; }
  trierInsertion(v, poids, n);
  if (p.methode === 'mediane') return medTrie(v, 0, n);
  let a = 0, b = n;
  if (p.methode === 'percentile') {
    const m = medTrie(v, 0, n);
    while (a < b - 1 && v[a] < m - p.kBas * Math.abs(m) - 1e-6) a++;
    while (b > a + 1 && v[b - 1] > m + p.kHaut * Math.abs(m) + 1e-6) b--;
  } else if (p.methode === 'sigma') {
    for (let it = 0; it < 10 && b - a > 2; it++) {
      const m = medTrie(v, a, b);
      let s = 0, s2 = 0;
      for (let i = a; i < b; i++) { s += v[i]; s2 += v[i] * v[i]; }
      const k = b - a, sd = Math.sqrt(Math.max(0, (s2 - (s * s) / k) / (k - 1)));
      if (sd === 0) break;
      const a0 = a, b0 = b;
      while (a < b - 2 && v[a] < m - p.kBas * sd) a++;
      while (b > a + 2 && v[b - 1] > m + p.kHaut * sd) b--;
      if (a === a0 && b === b0) break;
    }
  } else if (p.methode === 'winsor') {
    // Écart-type robuste : on « rabote » les extrêmes à ±1,5σ jusqu'à stabilité (Huber), puis on rejette à kσ
    let m = medTrie(v, 0, n), sd = 0;
    {
      let s = 0, s2 = 0;
      for (let i = 0; i < n; i++) { s += v[i]; s2 += v[i] * v[i]; }
      sd = Math.sqrt(Math.max(0, (s2 - (s * s) / n) / (n - 1)));
    }
    for (let it = 0; it < 10 && sd > 0; it++) {
      const lo = m - 1.5 * sd, hi = m + 1.5 * sd;
      let s = 0, s2 = 0;
      for (let i = 0; i < n; i++) { const x = v[i] < lo ? lo : v[i] > hi ? hi : v[i]; s += x; s2 += x * x; }
      const nsd = 1.134 * Math.sqrt(Math.max(0, (s2 - (s * s) / n) / (n - 1)));
      m = s / n;
      if (Math.abs(nsd - sd) < sd * 5e-4) { sd = nsd; break; }
      sd = nsd;
    }
    if (sd > 0) {
      while (a < b - 2 && v[a] < m - p.kBas * sd) a++;
      while (b > a + 2 && v[b - 1] > m + p.kHaut * sd) b--;
    }
  }
  rej[0] = a; rej[1] = n - b;
  let s = 0, sw = 0;
  for (let i = a; i < b; i++) { s += v[i] * poids[i]; sw += poids[i]; }
  return s / sw;
}

/** Normalisation de chaque image (et chaque canal) vers la référence. */
export interface Norme {
  decalage: Float32Array; echelle: Float32Array;
  /** Pente du gradient de fond à retirer par canal ([pente x, pente y] en coordonnées -1…1), pour égaliser les gradients. */
  pente?: [number, number][];
}

export function normes(stats: { mediane: number[]; sigma: number[] }[], ref: number, mode: Normalisation): Norme[] {
  return stats.map((s) => {
    const c = s.mediane.length, d = new Float32Array(c), e = new Float32Array(c).fill(1);
    for (let k = 0; k < c; k++) {
      const r = stats[ref];
      if (mode === 'additive') {
        e[k] = s.sigma[k] > 0 ? r.sigma[k] / s.sigma[k] : 1;
        d[k] = r.mediane[k] - s.mediane[k] * e[k];
      } else if (mode === 'multiplicative') {
        e[k] = s.mediane[k] > 0 ? r.mediane[k] / s.mediane[k] : 1;
      }
    }
    return { decalage: d, echelle: e };
  });
}

export interface ResultatPile { image: Image; couverture: Uint16Array; rejetsBas: Uint16Array; rejetsHaut: Uint16Array }

/** Empile les n images d'un stock, bande par bande. */
export async function empiler(stock: Stock, w: number, h: number, c: 1 | 3, p: ParamsPile, nrm: Norme[], poids: number[],
  progres?: (f: number) => void, budget = 192e6): Promise<ResultatPile> {
  const n = stock.n, out = nouvelleImage(w, h, c), couverture = new Uint16Array(w * h), rb = new Uint16Array(w * h), rh = new Uint16Array(w * h);
  const bande = Math.max(1, Math.min(h, Math.floor(budget / (n * w * c * 4))));
  const tampons = Array.from({ length: n }, () => new Float32Array(bande * w * c));
  const v = new Float32Array(n), pw = new Float32Array(n), dec = new Float32Array(n), px = new Float32Array(n), rej: [number, number] = [0, 0];
  const plans = Array.from({ length: c }, (_, k) => plan(out, k));
  for (let y0 = 0; y0 < h; y0 += bande) {
    const y1 = Math.min(h, y0 + bande);
    for (let i = 0; i < n; i++) await stock.lire(i, y0, y1, tampons[i]);
    for (let y = y0; y < y1; y++) for (let k = 0; k < c; k++) {
      const o = ((y - y0) * c + k) * w, vy = (2 * (y + 0.5)) / h - 1;
      // décalage de chaque image pour cette ligne (gradient de fond égalisé si demandé)
      for (let i = 0; i < n; i++) { const pt = nrm[i].pente?.[k]; dec[i] = nrm[i].decalage[k] - (pt ? pt[1] * vy : 0); px[i] = pt ? pt[0] : 0; }
      for (let x = 0; x < w; x++) {
        let m = 0;
        const ux = (2 * (x + 0.5)) / w - 1;
        for (let i = 0; i < n; i++) {
          const val = tampons[i][o + x];
          if (val !== val) continue; // pas de donnée (bord après alignement)
          v[m] = val * nrm[i].echelle[k] + dec[i] - px[i] * ux;
          pw[m] = poids[i]; m++;
        }
        const r = combiner(v, pw, m, p, rej);
        const q = y * w + x;
        plans[k][q] = r;
        if (k === 0) couverture[q] = m;
        rb[q] += rej[0]; rh[q] += rej[1];
      }
    }
    progres?.(y1 / h);
    await new Promise((r) => setTimeout(r, 0));
  }
  return { image: out, couverture, rejetsBas: rb, rejetsHaut: rh };
}
