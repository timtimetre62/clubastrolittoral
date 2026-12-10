// Retouche de l'image empilée : gradient, couleurs, étirement, saturation, bruit, netteté.
// Tout est décrit par des paramètres : le même réglage s'applique à l'aperçu, à la loupe 100 % et à l'export.
import { nouvelleImage, plan, type Image } from './image';
import { medianeEnPlace } from './stats';
import type { Etoile } from './etoiles';

// ---------------------------------------------------------------- Modèle de fond (gradient de pollution lumineuse)

export interface Echantillon { x: number; y: number; garde: boolean }
export interface ModeleFond { degre: number; coefs: number[][]; moyenne: number[]; echantillons: Echantillon[] }

const termes = (d: number) => { const t: [number, number][] = []; for (let s = 0; s <= d; s++) for (let i = 0; i <= s; i++) t.push([s - i, i]); return t; };

function resoudre(A: number[][], b: number[]): number[] | null {
  const n = b.length, m = A.map((l, k) => [...l, b[k]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r;
    [m[c], m[p]] = [m[p], m[c]];
    if (Math.abs(m[c][c]) < 1e-14) return null;
    for (let r = 0; r < n; r++) if (r !== c) { const f = m[r][c] / m[c][c]; for (let k = c; k <= n; k++) m[r][k] -= f * m[c][k]; }
  }
  return m.map((l, k) => l[n] / l[k]);
}

/** Échantillonne le fond sur une grille (en évitant étoiles et nébuleuses) et ajuste un polynôme par canal. */
export function modeliserFond(im: Image, opts: { degre: number; grille: number; tolerance: number; exclus?: Set<number> }): ModeleFond {
  const { w, h, c } = im, g = opts.grille, gy = Math.max(3, Math.round((g * h) / w));
  const r = Math.max(2, Math.floor(Math.min(w / g, h / gy) / 3));
  const vals: number[][] = [], pos: Echantillon[] = [], tmp = new Float32Array((2 * r + 1) ** 2);
  for (let j = 0; j < gy; j++) for (let i = 0; i < g; i++) {
    const cx = Math.round(((i + 0.5) * w) / g), cy = Math.round(((j + 0.5) * h) / gy), v: number[] = [];
    let ok = true;
    for (let k = 0; k < c && ok; k++) {
      const p = plan(im, k);
      let m = 0;
      for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        const q = p[y * w + x];
        if (q === q) tmp[m++] = q;
      }
      if (m < tmp.length * 0.6) { ok = false; break; }
      // médiane des valeurs sous la médiane + 2σ : les étoiles de la boîte sont ignorées
      const med = medianeEnPlace(tmp, m);
      v.push(med);
    }
    if (!ok) continue;
    pos.push({ x: cx, y: cy, garde: !opts.exclus?.has(j * g + i) });
    vals.push(v);
  }
  const lum = vals.map((v) => v.reduce((a, b) => a + b, 0) / v.length);
  const T = termes(opts.degre), nT = T.length;
  const u = pos.map((p) => (2 * p.x) / w - 1), vv = pos.map((p) => (2 * p.y) / h - 1);
  const ajuster = (y: number[]) => {
    const A = Array.from({ length: nT }, () => new Array(nT).fill(0)), b = new Array(nT).fill(0);
    pos.forEach((p, k) => {
      if (!p.garde) return;
      const f = T.map(([a, e]) => u[k] ** a * vv[k] ** e);
      for (let i = 0; i < nT; i++) { b[i] += f[i] * y[k]; for (let jj = 0; jj < nT; jj++) A[i][jj] += f[i] * f[jj]; }
    });
    return resoudre(A, b) ?? [y.reduce((a, b2) => a + b2, 0) / y.length, ...new Array(nT - 1).fill(0)];
  };
  const evalue = (co: number[], k: number) => T.reduce((s, [a, e], t) => s + co[t] * u[k] ** a * vv[k] ** e, 0);
  // Rejet des boîtes trop lumineuses (nébuleuse, galaxie, grosse étoile), en trois passes
  {
    const l = Float32Array.from(lum.filter((_, k) => pos[k].garde)), med = medianeEnPlace(l.slice());
    const mad = medianeEnPlace(l.map((x) => Math.abs(x - med))) * 1.4826 || 1e-6;
    pos.forEach((p, k) => { if (lum[k] > med + opts.tolerance * 2 * mad) p.garde = false; });
  }
  for (let passe = 0; passe < 3; passe++) {
    const co = ajuster(lum), res = lum.map((y, k) => y - evalue(co, k));
    const rg = Float32Array.from(res.filter((_, k) => pos[k].garde)), sd = medianeEnPlace(rg.map(Math.abs)) * 1.4826 || 1e-6;
    pos.forEach((p, k) => { if (p.garde && res[k] > opts.tolerance * sd) p.garde = false; });
    if (pos.filter((p) => p.garde).length < nT * 2) { pos.forEach((p) => (p.garde = true)); break; }
  }
  const coefs = Array.from({ length: c }, (_, k) => ajuster(vals.map((v) => v[k])));
  const moyenne = coefs.map((co) => {
    let s = 0, n = 0;
    for (let y = -1; y <= 1; y += 0.1) for (let x = -1; x <= 1; x += 0.1) { s += T.reduce((a, [p, e], t) => a + co[t] * x ** p * y ** e, 0); n++; }
    return s / n;
  });
  return { degre: opts.degre, coefs, moyenne, echantillons: pos };
}

export function valeurFond(m: ModeleFond, k: number, u: number, v: number) {
  const T = termes(m.degre);
  let s = 0;
  for (let t = 0; t < T.length; t++) s += m.coefs[k][t] * u ** T[t][0] * v ** T[t][1];
  return s;
}

// ---------------------------------------------------------------- Couleurs

export interface CalibCouleur { fond: number[]; gain: number[] }

/** Fond de chaque canal (médiane des boîtes gardées) et gains qui rendent blanche l'étoile moyenne. */
export function calibrerCouleurs(im: Image, etoiles: Etoile[], fondParCanal: number[]): CalibCouleur {
  if (im.c === 1) return { fond: [fondParCanal[0] ?? 0], gain: [1] };
  const { w, h } = im, rapR: number[] = [], rapB: number[] = [], anneau: number[] = [];
  for (const e of etoiles.filter((s) => !s.sature).slice(0, 150)) {
    const r = Math.max(3, Math.ceil(e.fwhm * 1.6)), r2 = r + 6, f = [0, 0, 0];
    const x0 = Math.round(e.x), y0 = Math.round(e.y);
    if (x0 - r2 < 0 || y0 - r2 < 0 || x0 + r2 >= w || y0 + r2 >= h) continue;
    let ok = true;
    for (let k = 0; k < 3 && ok; k++) {
      const p = plan(im, k);
      // fond local : médiane d'un anneau autour de l'étoile (insensible au gradient)
      anneau.length = 0;
      for (let j = -r2; j <= r2; j++) for (let i = -r2; i <= r2; i++) { const d2 = i * i + j * j; if (d2 > (r + 2) ** 2 && d2 <= r2 * r2) anneau.push(p[(y0 + j) * w + x0 + i]); }
      const fl = medianeEnPlace(anneau);
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
        if (i * i + j * j > r * r) continue;
        const q = p[(y0 + j) * w + x0 + i];
        if (q !== q || fl !== fl) { ok = false; break; }
        f[k] += q - fl;
      }
    }
    if (!ok || f[1] <= 0 || f[0] <= 0 || f[2] <= 0) continue;
    rapR.push(f[0] / f[1]); rapB.push(f[2] / f[1]);
  }
  if (rapR.length < 5) return { fond: fondParCanal, gain: [1, 1, 1] };
  const mr = medianeEnPlace(rapR), mb = medianeEnPlace(rapB);
  return { fond: fondParCanal, gain: [1 / mr, 1, 1 / mb] };
}

// ---------------------------------------------------------------- Étirement

export const mtf = (x: number, m: number) => (x <= 0 ? 0 : x >= 1 ? 1 : ((m - 1) * x) / ((2 * m - 1) * x - m));
/** Tons moyens qui envoient x0 sur la valeur cible. */
export const milieuPour = (x0: number, cible: number) => (x0 <= 0 ? 0.5 : (x0 * (cible - 1)) / (2 * cible * x0 - cible - x0));

export interface ParamsRetouche {
  fond: { actif: boolean; degre: number; tolerance: number; grille: number };
  couleurs: { neutraliser: boolean; etoiles: boolean; r: number; v: number; b: number };
  scnr: number;
  etirement: { auto: boolean; cible: number; noir: number; milieu: number; blanc: number; protection: number; preserver: boolean };
  saturation: number;
  bruit: { chroma: number; lum: number };
  nettete: number;
  recadrage: boolean;
}

export const RETOUCHE_DEFAUT: ParamsRetouche = {
  fond: { actif: true, degre: 2, tolerance: 2, grille: 14 },
  couleurs: { neutraliser: true, etoiles: true, r: 1, v: 1, b: 1 },
  scnr: 0.5,
  etirement: { auto: true, cible: 0.2, noir: 0, milieu: 0.5, blanc: 1, protection: 30, preserver: true },
  saturation: 1.35,
  bruit: { chroma: 0.6, lum: 0.25 },
  nettete: 0,
  recadrage: true,
};

/** Où se trouve le morceau traité dans l'image complète (aperçu réduit ou loupe 100 %). */
export interface Cadre { ox: number; oy: number; f: number; W: number; H: number }

export interface Contexte { modele: ModeleFond | null; couleur: CalibCouleur | null }

/** Étapes linéaires : gradient puis couleurs. Modifie une copie. */
export function lineaire(im: Image, p: ParamsRetouche, ctx: Contexte, cadre: Cadre): Image {
  const out: Image = { ...im, data: im.data.slice() }, { w, h, c } = out;
  for (let k = 0; k < c; k++) {
    const d = plan(out, k);
    const m = p.fond.actif ? ctx.modele : null;
    const T = m ? termes(m.degre) : [];
    const fondK = ctx.couleur?.fond[k] ?? 0;
    const neutre = c === 3 && p.couleurs.neutraliser && ctx.couleur;
    const cible = neutre ? ctx.couleur!.fond.reduce((a, b) => a + b, 0) / 3 : fondK;
    const g = (c === 3 && p.couleurs.etoiles && ctx.couleur ? ctx.couleur.gain[k] : 1) * (c === 3 ? [p.couleurs.r, p.couleurs.v, p.couleurs.b][k] : 1);
    const ligne = new Float64Array(w);
    for (let y = 0; y < h; y++) {
      const v = (2 * (cadre.oy + (y + 0.5) * cadre.f)) / cadre.H - 1;
      if (m) for (let x = 0; x < w; x++) {
        const u = (2 * (cadre.ox + (x + 0.5) * cadre.f)) / cadre.W - 1;
        let s = 0;
        for (let t = 0; t < T.length; t++) s += m.coefs[k][t] * u ** T[t][0] * v ** T[t][1];
        ligne[x] = s - m.moyenne[k];
      }
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        let val = d[i];
        if (val !== val) { d[i] = 0; continue; }
        if (m) val -= ligne[x];
        // le fond du canal est ramené à la cible commune, le signal au-dessus est multiplié par le gain
        d[i] = (val - fondK) * g + cible;
      }
    }
  }
  return out;
}

/** Point noir et tons moyens automatiques (à la façon de l'auto-STF de PixInsight) sur une image linéaire. */
export function etirementAuto(im: Image, cible: number, protection: number) {
  const { w, h, c } = im, n = w * h, pas = Math.max(1, Math.floor(n / 150_000)), e: number[] = [];
  for (let i = 0; i < n; i += pas) { let s = 0; for (let k = 0; k < c; k++) s += im.data[k * n + i]; e.push(s / c); }
  const a = Float32Array.from(e), med = medianeEnPlace(a.slice());
  const mad = medianeEnPlace(a.map((x) => Math.abs(x - med))) * 1.4826;
  // Point blanc au maximum : la protection des étoiles (arcsinh) compresse les hautes lumières sans les écrêter
  let blanc = med + 1e-4;
  for (let i = 0; i < a.length; i++) if (a[i] > blanc) blanc = a[i];
  blanc = Math.min(1, blanc);
  const noir = Math.max(0, med - 2.8 * mad);
  const x0 = asinhN((med - noir) / Math.max(1e-6, blanc - noir), protection);
  return { noir, blanc, milieu: Math.max(1e-4, Math.min(0.5, milieuPour(x0, cible))) };
}

const asinhN = (x: number, b: number) => (b <= 0.01 ? x : Math.asinh(b * x) / Math.asinh(b));

function flouGauss(src: Float32Array, w: number, h: number, sigma: number): Float32Array {
  if (sigma < 0.3) return src.slice();
  const r = Math.ceil(sigma * 3), k = new Float32Array(2 * r + 1);
  let s = 0;
  for (let i = -r; i <= r; i++) { k[i + r] = Math.exp(-(i * i) / (2 * sigma * sigma)); s += k[i + r]; }
  for (let i = 0; i < k.length; i++) k[i] /= s;
  const tmp = new Float32Array(w * h), out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = 0;
    for (let i = -r; i <= r; i++) { const xx = x + i < 0 ? -x - i : x + i >= w ? 2 * w - x - i - 2 : x + i; v += k[i + r] * src[y * w + Math.max(0, Math.min(w - 1, xx))]; }
    tmp[y * w + x] = v;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = 0;
    for (let i = -r; i <= r; i++) { const yy = y + i < 0 ? -y - i : y + i >= h ? 2 * h - y - i - 2 : y + i; v += k[i + r] * tmp[Math.max(0, Math.min(h - 1, yy)) * w + x]; }
    out[y * w + x] = v;
  }
  return out;
}

const lisse = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Étapes non linéaires : étirement, vert, saturation, bruit, netteté. f = taille d'un pixel traité en pixels réels. */
export function nonLineaire(im: Image, p: ParamsRetouche, et: { noir: number; milieu: number; blanc: number }, f: number): Image {
  const { w, h, c } = im, n = w * h, out = nouvelleImage(w, h, c), d = im.data, o = out.data;
  const { noir, milieu, blanc } = et, b = p.etirement.protection, inv = 1 / Math.max(1e-6, blanc - noir);
  const courbe = (x: number) => mtf(asinhN(Math.max(0, Math.min(1, (x - noir) * inv)), b), milieu);
  if (c === 1 || !p.etirement.preserver) {
    // table de correspondance : rapide et identique partout
    for (let i = 0; i < d.length; i++) o[i] = courbe(d[i]);
  } else {
    // Couleurs préservées : on étire la luminance et on garde les rapports R:V:B
    for (let i = 0; i < n; i++) {
      const r = d[i], g = d[i + n], bb = d[i + 2 * n];
      const L = (r + g + bb) / 3, Ln = courbe(L);
      const base = noir;
      const ratio = L - base > 1e-9 ? Ln / (L - base) : 0;
      let R = Math.max(0, (r - base) * ratio), G = Math.max(0, (g - base) * ratio), B = Math.max(0, (bb - base) * ratio);
      const mx = Math.max(R, G, B);
      if (mx > 1) { R /= mx; G /= mx; B /= mx; }
      o[i] = R; o[i + n] = G; o[i + 2 * n] = B;
    }
  }
  if (c === 3) {
    // Retrait du vert (SCNR, neutre moyen) : aucun objet du ciel profond n'est vert
    if (p.scnr > 0) for (let i = 0; i < n; i++) { const m = (o[i] + o[i + 2 * n]) / 2; if (o[i + n] > m) o[i + n] = o[i + n] * (1 - p.scnr) + m * p.scnr; }
    // Bruit de chrominance : on lisse les couleurs, pas les détails
    if (p.bruit.chroma > 0) {
      const L = new Float32Array(n);
      for (let i = 0; i < n; i++) L[i] = (o[i] + o[i + n] + o[i + 2 * n]) / 3;
      const s = (0.6 + 3 * p.bruit.chroma) / f;
      const cr = flouGauss(o.subarray(0, n).map((v, i) => v - L[i]), w, h, s);
      const cb = flouGauss(o.subarray(2 * n).map((v, i) => v - L[i]), w, h, s);
      for (let i = 0; i < n; i++) {
        // sur les étoiles et zones lumineuses on garde la couleur d'origine
        const k = 1 - lisse(0.35, 0.75, L[i]) * 0.8;
        const R = o[i] - L[i], B = o[i + 2 * n] - L[i];
        const R2 = R + (cr[i] - R) * k, B2 = B + (cb[i] - B) * k;
        o[i] = L[i] + R2; o[i + 2 * n] = L[i] + B2; o[i + n] = 3 * L[i] - o[i] - o[i + 2 * n];
      }
    }
    if (p.saturation !== 1) for (let i = 0; i < n; i++) {
      const L = (o[i] + o[i + n] + o[i + 2 * n]) / 3, s = 1 + (p.saturation - 1) * lisse(0.04, 0.22, L);
      o[i] = L + (o[i] - L) * s; o[i + n] = L + (o[i + n] - L) * s; o[i + 2 * n] = L + (o[i + 2 * n] - L) * s;
    }
  }
  if (p.bruit.lum > 0 || p.nettete > 0) {
    const L = new Float32Array(n);
    for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < c; k++) s += o[k * n + i]; L[i] = s / c; }
    const fondL = medianeEnPlace(L.filter((_, i) => i % 7 === 0));
    const flou = p.bruit.lum > 0 ? flouGauss(L, w, h, (0.7 + 1.6 * p.bruit.lum) / f) : L;
    const fin = p.nettete > 0 ? flouGauss(L, w, h, 1.4 / f) : L;
    for (let i = 0; i < n; i++) {
      // le fond de ciel est lissé, les zones riches en signal gardent leur grain fin
      const masque = 1 - lisse(fondL + 0.02, fondL + 0.28, L[i]);
      let Ln = L[i] + (flou[i] - L[i]) * p.bruit.lum * masque;
      Ln += (L[i] - fin[i]) * p.nettete * 2.5 * lisse(fondL + 0.05, fondL + 0.4, L[i]);
      const dl = Ln - L[i];
      for (let k = 0; k < c; k++) o[k * n + i] += dl;
    }
  }
  for (let i = 0; i < o.length; i++) o[i] = o[i] < 0 ? 0 : o[i] > 1 ? 1 : o[i];
  return out;
}

/** Rectangle où toutes (ou presque) les images se recouvrent, pour retirer les bords après alignement. */
export function zoneCommune(couverture: Uint16Array, w: number, h: number, seuil: number) {
  let x0 = 0, x1 = w, y0 = 0, y1 = h;
  const manque = (fixe: number, a: number, b: number, ligne: boolean) => {
    let k = 0;
    for (let i = a; i < b; i++) if (couverture[ligne ? fixe * w + i : i * w + fixe] < seuil) k++;
    return k / Math.max(1, b - a);
  };
  // On retire à chaque tour le bord le plus incomplet, jusqu'à ce que les quatre soient pleins
  for (let it = 0; it < w + h; it++) {
    const c = [manque(y0, x0, x1, true), manque(y1 - 1, x0, x1, true), manque(x0, y0, y1, false), manque(x1 - 1, y0, y1, false)];
    const m = Math.max(...c);
    if (m <= 0.002 || x1 - x0 < 16 || y1 - y0 < 16) break;
    const k = c.indexOf(m);
    if (k === 0) y0++; else if (k === 1) y1--; else if (k === 2) x0++; else x1--;
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
