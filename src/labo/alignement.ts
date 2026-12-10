// Alignement par les étoiles : triangles semblables entre deux images, vote, RANSAC, puis ajustement affine.
import type { Etoile } from './etoiles';

/** Transformation affine : x' = a·x + b·y + c, y' = d·x + e·y + f (de la référence vers l'image). */
export type Affine = [number, number, number, number, number, number];
export const IDENTITE: Affine = [1, 0, 0, 0, 1, 0];

export const appliquer = (t: Affine, x: number, y: number): [number, number] => [t[0] * x + t[1] * y + t[2], t[3] * x + t[4] * y + t[5]];

export function inverser(t: Affine): Affine {
  const [a, b, c, d, e, f] = t, det = a * e - b * d;
  return [e / det, -b / det, (b * f - c * e) / det, -d / det, a / det, (c * d - a * f) / det];
}

/** Rotation (degrés), échelle et décalage d'une transformation, pour l'affichage. */
export function decrire(t: Affine) {
  const [a, b, c, d, e, f] = t;
  return { rotation: (Math.atan2(d - b, a + e) * 180) / Math.PI, echelle: Math.sqrt(Math.abs(a * e - b * d)), dx: c, dy: f };
}

type P = { x: number; y: number };

/** Similitude (rotation, échelle, translation) par moindres carrés. */
export function similitude(src: P[], dst: P[]): Affine | null {
  const n = src.length;
  if (n < 2) return null;
  let sx = 0, sy = 0, dx = 0, dy = 0;
  for (let i = 0; i < n; i++) { sx += src[i].x; sy += src[i].y; dx += dst[i].x; dy += dst[i].y; }
  sx /= n; sy /= n; dx /= n; dy /= n;
  let num1 = 0, num2 = 0, den = 0;
  for (let i = 0; i < n; i++) {
    const x = src[i].x - sx, y = src[i].y - sy, u = dst[i].x - dx, v = dst[i].y - dy;
    num1 += x * u + y * v; num2 += x * v - y * u; den += x * x + y * y;
  }
  if (den === 0) return null;
  const a = num1 / den, b = num2 / den;
  return [a, -b, dx - a * sx + b * sy, b, a, dy - b * sx - a * sy];
}

/** Affine complète (6 paramètres) par moindres carrés. */
export function affine(src: P[], dst: P[]): Affine | null {
  const n = src.length;
  if (n < 3) return null;
  // Équations normales 3×3, résolues pour x' puis y'
  let sxx = 0, sxy = 0, syy = 0, sx = 0, sy = 0;
  let bx0 = 0, bx1 = 0, bx2 = 0, by0 = 0, by1 = 0, by2 = 0;
  for (let i = 0; i < n; i++) {
    const { x, y } = src[i], u = dst[i].x, v = dst[i].y;
    sxx += x * x; sxy += x * y; syy += y * y; sx += x; sy += y;
    bx0 += x * u; bx1 += y * u; bx2 += u; by0 += x * v; by1 += y * v; by2 += v;
  }
  const M = [[sxx, sxy, sx], [sxy, syy, sy], [sx, sy, n]];
  const res = (b: number[]) => {
    const m = M.map((l, k) => [...l, b[k]]);
    for (let c = 0; c < 3; c++) {
      let p = c;
      for (let r = c + 1; r < 3; r++) if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r;
      [m[c], m[p]] = [m[p], m[c]];
      if (Math.abs(m[c][c]) < 1e-12) return null;
      for (let r = 0; r < 3; r++) if (r !== c) { const f = m[r][c] / m[c][c]; for (let k = c; k < 4; k++) m[r][k] -= f * m[c][k]; }
    }
    return [m[0][3] / m[0][0], m[1][3] / m[1][1], m[2][3] / m[2][2]];
  };
  const X = res([bx0, bx1, bx2]), Y = res([by0, by1, by2]);
  if (!X || !Y) return null;
  return [X[0], X[1], X[2], Y[0], Y[1], Y[2]];
}

interface Triangle { i: number; j: number; k: number; u: number; v: number }

/** Triangles formés par chaque étoile et ses voisines les plus proches ; invariants (b/c, a/c). */
function triangles(e: P[], voisins = 6): Triangle[] {
  const out: Triangle[] = [], vus = new Set<string>();
  for (let i = 0; i < e.length; i++) {
    const proches = e.map((q, k) => [k, (q.x - e[i].x) ** 2 + (q.y - e[i].y) ** 2]).filter(([k]) => k !== i)
      .sort((a, b) => a[1] - b[1]).slice(0, voisins).map(([k]) => k);
    for (let a = 0; a < proches.length; a++) for (let b = a + 1; b < proches.length; b++) {
      const t = [i, proches[a], proches[b]].sort((x, y) => x - y), cle = t.join(',');
      if (vus.has(cle)) continue;
      vus.add(cle);
      const [p, q, r] = t.map((k) => e[k]);
      // côtés opposés à chaque sommet
      const cotes = [[Math.hypot(q.x - r.x, q.y - r.y), t[0]], [Math.hypot(p.x - r.x, p.y - r.y), t[1]], [Math.hypot(p.x - q.x, p.y - q.y), t[2]]].sort((x, y) => x[0] - y[0]);
      const c = cotes[2][0];
      if (c < 8) continue; // trop petit : imprécis
      const u = cotes[1][0] / c, v = cotes[0][0] / c;
      if (v < 0.12) continue; // triangle plat : invariant instable
      // sommets rangés par côté opposé croissant : correspondance directe entre deux triangles semblables
      out.push({ i: cotes[0][1], j: cotes[1][1], k: cotes[2][1], u, v });
    }
  }
  return out;
}

export interface ResultatAlignement { t: Affine; appariees: number; rms: number; paires: [number, number][] }

/**
 * Trouve la transformation qui envoie les étoiles de la référence sur celles de l'image.
 * Résiste aux rotations quelconques (retournement au méridien), aux décalages et à un léger changement d'échelle.
 */
export function aligner(ref: Etoile[], img: Etoile[], opts: { tolerance?: number } = {}): ResultatAlignement | null {
  const tol = opts.tolerance ?? 2.5;
  const A = ref.slice(0, 45), B = img.slice(0, 45);
  if (A.length < 4 || B.length < 4) return null;
  const tA = triangles(A), tB = triangles(B);
  // Recherche par fenêtre sur u (triés), puis v
  tA.sort((p, q) => p.u - q.u);
  const votes = new Map<number, number>();
  const eps = 0.008;
  for (const tb of tB) {
    let lo = 0, hi = tA.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (tA[m].u < tb.u - eps) lo = m + 1; else hi = m; }
    for (let k = lo; k < tA.length && tA[k].u <= tb.u + eps; k++) {
      const ta = tA[k];
      if (Math.abs(ta.v - tb.v) > eps) continue;
      for (const [x, y] of [[ta.i, tb.i], [ta.j, tb.j], [ta.k, tb.k]]) { const c = x * 1000 + y; votes.set(c, (votes.get(c) ?? 0) + 1); }
    }
  }
  const paires = [...votes.entries()].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 80)
    .map(([c]) => [Math.floor(c / 1000), c % 1000] as [number, number]);
  if (paires.length < 2) return null;
  // RANSAC sur des paires de correspondances (une similitude se définit avec deux étoiles)
  let meilleure: Affine | null = null, meilleurN = 0;
  const essais = Math.min(600, (paires.length * (paires.length - 1)) / 2);
  let graine = 12345;
  const alea = (n: number) => ((graine = (graine * 1103515245 + 12345) & 0x7fffffff) % n);
  for (let e = 0; e < essais; e++) {
    let p = alea(paires.length), q = alea(paires.length);
    if (essais === (paires.length * (paires.length - 1)) / 2) { p = 0; q = 1 + (e % (paires.length - 1)); }
    if (p === q) continue;
    const s = similitude([A[paires[p][0]], A[paires[q][0]]], [B[paires[p][1]], B[paires[q][1]]]);
    if (!s) continue;
    const ech = Math.hypot(s[0], s[3]);
    if (ech < 0.8 || ech > 1.25) continue;
    let n = 0;
    for (const [i, j] of paires) { const [x, y] = appliquer(s, A[i].x, A[i].y); if ((x - B[j].x) ** 2 + (y - B[j].y) ** 2 < tol * tol) n++; }
    if (n > meilleurN) { meilleurN = n; meilleure = s; }
  }
  if (!meilleure || meilleurN < 3) return null;
  // Affinage : on apparie toutes les étoiles par plus proche voisin, puis moindres carrés (trois passes),
  // en écartant les paires douteuses (étoiles doubles mal séparées, pixels chauds restants)
  let t = meilleure;
  let src: P[] = [], dst: P[] = [], idx: [number, number][] = [];
  const R = ref.slice(0, 200), I = img.slice(0, 250);
  for (let passe = 0; passe < 4; passe++) {
    src = []; dst = []; idx = [];
    const prises = new Set<number>(), d2s: number[] = [];
    R.forEach((a, ia) => {
      const [x, y] = appliquer(t, a.x, a.y);
      let best = -1, bd = tol * tol;
      I.forEach((b, k) => { const d2 = (b.x - x) ** 2 + (b.y - y) ** 2; if (d2 < bd && !prises.has(k)) { bd = d2; best = k; } });
      if (best >= 0) { prises.add(best); src.push(a); dst.push(I[best]); idx.push([ia, best]); d2s.push(bd); }
    });
    if (passe >= 1 && src.length > 12) {
      const tri = [...d2s].sort((a, b) => a - b), lim = Math.max(0.04, 9 * tri[tri.length >> 1]);
      const garde = d2s.map((d) => d <= lim);
      src = src.filter((_, k) => garde[k]); dst = dst.filter((_, k) => garde[k]); idx = idx.filter((_, k) => garde[k]);
    }
    const nt = src.length >= 12 ? affine(src, dst) : similitude(src, dst);
    if (!nt) break;
    t = nt;
  }
  let se = 0;
  for (let k = 0; k < src.length; k++) { const [x, y] = appliquer(t, src[k].x, src[k].y); se += (x - dst[k].x) ** 2 + (y - dst[k].y) ** 2; }
  if (src.length < 4) return null;
  return { t, appariees: src.length, rms: Math.sqrt(se / src.length), paires: idx };
}
