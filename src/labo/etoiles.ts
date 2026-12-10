// Détection et mesure des étoiles : position au dixième de pixel, flux, finesse (FWHM), rondeur.
import { bruitPixel, medianeEnPlace } from './stats';

export interface Etoile { x: number; y: number; flux: number; pic: number; fwhm: number; rondeur: number; sature: boolean }

export interface FondCarte { cellule: number; nx: number; ny: number; v: Float32Array }

/** Carte du fond de ciel : médiane par cellule, lissée, interpolée ensuite. */
export function carteFond(d: Float32Array, w: number, h: number, cellule = 64): FondCarte {
  const nx = Math.max(1, Math.ceil(w / cellule)), ny = Math.max(1, Math.ceil(h / cellule)), v = new Float32Array(nx * ny);
  const tmp = new Float32Array(cellule * cellule);
  for (let cy = 0; cy < ny; cy++) for (let cx = 0; cx < nx; cx++) {
    let m = 0;
    for (let y = cy * cellule; y < Math.min(h, (cy + 1) * cellule); y += 2) for (let x = cx * cellule; x < Math.min(w, (cx + 1) * cellule); x += 2) tmp[m++] = d[y * w + x];
    v[cy * nx + cx] = medianeEnPlace(tmp, m);
  }
  // Lissage médian 3×3 des cellules (une grosse étoile ne doit pas creuser le fond)
  const l = new Float32Array(v.length), t: number[] = [];
  for (let cy = 0; cy < ny; cy++) for (let cx = 0; cx < nx; cx++) {
    t.length = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const x = cx + i, y = cy + j; if (x >= 0 && y >= 0 && x < nx && y < ny) t.push(v[y * nx + x]); }
    l[cy * nx + cx] = medianeEnPlace(t);
  }
  return { cellule, nx, ny, v: l };
}

export function fondEn(f: FondCarte, x: number, y: number): number {
  const u = Math.max(0, Math.min(f.nx - 1, x / f.cellule - 0.5)), v = Math.max(0, Math.min(f.ny - 1, y / f.cellule - 0.5));
  const i = Math.floor(u), j = Math.floor(v), i1 = Math.min(f.nx - 1, i + 1), j1 = Math.min(f.ny - 1, j + 1), fx = u - i, fy = v - j;
  const a = f.v[j * f.nx + i], b = f.v[j * f.nx + i1], c = f.v[j1 * f.nx + i], e = f.v[j1 * f.nx + i1];
  return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + e * fx) * fy;
}

export interface Detection { etoiles: Etoile[]; total: number; fond: number; bruit: number; fwhm: number; rondeur: number }

/** Détecte les étoiles d'un plan de luminance. */
export function detecterEtoiles(d: Float32Array, w: number, h: number, opts: { kappa?: number; max?: number; marge?: number } = {}): Detection {
  const kappa = opts.kappa ?? 5, max = opts.max ?? 400, marge = opts.marge ?? 8;
  const fc = carteFond(d, w, h);
  const bruit = Math.max(1e-7, bruitPixel(d, w, h));
  // Lissage binomial 3×3 : le bruit baisse d'un facteur 0,375, les étoiles ressortent
  const s = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const p = y * w + x;
    s[p] = (4 * d[p] + 2 * (d[p - 1] + d[p + 1] + d[p - w] + d[p + w]) + d[p - w - 1] + d[p - w + 1] + d[p + w - 1] + d[p + w + 1]) / 16;
  }
  const seuil = kappa * bruit * 0.375;
  let vmax = 0;
  for (let i = 0; i < d.length; i += 3) if (d[i] > vmax) vmax = d[i];
  const satur = vmax * 0.97;
  const candidats: number[] = [];
  const R = 3;
  for (let y = marge; y < h - marge; y++) {
    // fond interpolé par ligne de cellules (assez précis pour le seuil)
    for (let x = marge; x < w - marge; x++) {
      const p = y * w + x, v = s[p];
      if (v - fondEn(fc, x, y) < seuil) continue;
      let maxLocal = true;
      for (let j = -R; j <= R && maxLocal; j++) for (let i = -R; i <= R; i++) {
        if (!i && !j) continue;
        const q = s[p + j * w + i];
        if (q > v || (q === v && (j < 0 || (j === 0 && i < 0)))) { maxLocal = false; break; }
      }
      if (maxLocal) candidats.push(p);
    }
  }
  const etoiles: Etoile[] = [], anneau: number[] = [];
  for (const p of candidats) {
    let cx = p % w, cy = (p - cx) / w;
    // Fond local : médiane d'un anneau autour du candidat (juste, même au milieu d'une nébuleuse)
    anneau.length = 0;
    for (let j = -11; j <= 11; j++) for (let i = -11; i <= 11; i++) {
      const d2 = i * i + j * j, x = cx + i, y = cy + j;
      if (d2 >= 64 && d2 <= 121 && x >= 0 && y >= 0 && x < w && y < h) anneau.push(d[y * w + x]);
    }
    const f0 = anneau.length > 20 ? medianeEnPlace(anneau) : fondEn(fc, cx, cy);
    let flux = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, pic = 0, nsat = 0;
    const r = 6;
    for (let it = 0; it < 2; it++) {
      flux = sx = sy = sxx = syy = sxy = pic = 0; nsat = 0;
      const x0 = Math.round(cx), y0 = Math.round(cy);
      if (x0 - r < 0 || y0 - r < 0 || x0 + r >= w || y0 + r >= h) { flux = 0; break; }
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
        if (i * i + j * j > r * r) continue;
        const v = d[(y0 + j) * w + x0 + i];
        if (v >= satur) nsat++;
        const a = v - f0 - bruit; // on ne garde que ce qui dépasse le bruit
        if (a <= 0) continue;
        if (v - f0 > pic) pic = v - f0;
        flux += a; sx += a * i; sy += a * j;
      }
      if (flux <= 0) break;
      const mx = sx / flux, my = sy / flux;
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
        if (i * i + j * j > r * r) continue;
        const a = d[(y0 + j) * w + x0 + i] - f0 - bruit;
        if (a <= 0) continue;
        const dx = i - mx, dy = j - my;
        sxx += a * dx * dx; syy += a * dy * dy; sxy += a * dx * dy;
      }
      cx = x0 + mx; cy = y0 + my;
    }
    if (flux <= 0 || pic < kappa * bruit) continue;
    const a = sxx / flux, b = syy / flux, c = sxy / flux;
    const tr = (a + b) / 2, det = Math.sqrt(Math.max(0, ((a - b) / 2) ** 2 + c * c));
    const l1 = tr + det, l2 = Math.max(1e-6, tr - det);
    // Les moments sur une fenêtre seuillée sous-estiment la largeur : correction empirique pour une gaussienne
    const sigma = Math.sqrt(tr) * 1.03;
    const fwhm = 2.3548 * sigma;
    const rondeur = Math.sqrt(l2 / l1);
    if (fwhm < 0.9 || fwhm > 25) continue; // rayon cosmique, pixel chaud ou tache diffuse
    if (rondeur < 0.4 && nsat <= 1) continue; // traînée de satellite, bord de nébuleuse : pas une étoile
    etoiles.push({ x: cx, y: cy, flux, pic, fwhm, rondeur, sature: nsat > 1 });
  }
  // Les « étoiles » bien plus larges que les autres sont des grumeaux de nébuleuse ou des galaxies
  {
    const t = Float32Array.from(etoiles.filter((e) => !e.sature).slice(0, 300).map((e) => e.fwhm));
    const m = t.length >= 8 ? medianeEnPlace(t) : 0;
    if (m) for (let k = etoiles.length - 1; k >= 0; k--) if (!etoiles[k].sature && etoiles[k].fwhm > 2.2 * m) etoiles.splice(k, 1);
  }
  etoiles.sort((a, b) => b.flux - a.flux);
  // Deux maxima trop proches = la même étoile (ou une double serrée) : on garde la plus brillante
  const gardees: Etoile[] = [];
  let total = 0;
  for (const e of etoiles) {
    if (gardees.some((g) => (g.x - e.x) ** 2 + (g.y - e.y) ** 2 < 9)) continue;
    total++;
    if (gardees.length < max) gardees.push(e);
  }
  const fines = gardees.filter((e) => !e.sature).slice(0, 150);
  const fw = Float32Array.from(fines.map((e) => e.fwhm)), ro = Float32Array.from(fines.map((e) => e.rondeur));
  let fond = 0;
  { const t = Float32Array.from(fc.v); fond = medianeEnPlace(t); }
  return { etoiles: gardees, total, fond, bruit, fwhm: fw.length ? medianeEnPlace(fw) : NaN, rondeur: ro.length ? medianeEnPlace(ro) : NaN };
}
