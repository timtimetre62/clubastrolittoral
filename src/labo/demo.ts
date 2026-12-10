// Images d'exemple : une nébuleuse « photographiée » avec une caméra couleur, avec tous les défauts d'une vraie séance
// (dérive, retournement au méridien, gradient, vignetage, poussières, pixels chauds, satellite, une image floue, un nuage).
import { couleurBayer, nouvelleImage, type Bayer } from './image';
import { ecrireFits16 } from './formats/fits';

export interface FichierDemo { nom: string; buf: ArrayBuffer; categorie: 'lumiere' | 'dark' | 'flat' | 'offset' }

export interface OptionsDemo { w?: number; h?: number; lumieres?: number; darks?: number; flats?: number; offsets?: number; graine?: number }

export function genererDemo(o: OptionsDemo = {}, progres?: (f: number) => void): FichierDemo[] {
  const W = o.w ?? 960, H = o.h ?? 640, nL = o.lumieres ?? 12, nD = o.darks ?? 6, nF = o.flats ?? 6, nO = o.offsets ?? 6;
  let graine = o.graine ?? 7;
  const r = () => ((graine = (graine * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const gauss = () => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r());
  const motif: Bayer = 'RGGB';
  const BIAS = 0.0195, BRUIT_LECTURE = 0.0009;
  // Champ d'étoiles dans le repère du ciel (un peu plus grand que l'image pour la dérive)
  const etoiles = Array.from({ length: 900 }, () => {
    const m = r() ** 2.6; // beaucoup de faibles, peu de brillantes
    const bv = -0.2 + r() * 1.8;
    const coul = bv < 0.3 ? [0.75, 0.9, 1.15] : bv < 0.8 ? [1, 1, 0.95] : [1.2, 0.95, 0.65];
    return { x: -60 + r() * (W + 120), y: -60 + r() * (H + 120), f: 0.002 + m * 1.6, coul };
  });
  // Nébuleuse en émission : Hα rouge, cœur OIII bleu-vert, bande sombre
  const nuages: [number, number, number, number, number, number[]][] = [
    [0.52, 0.5, 0.17, 0.12, 0.018, [1, 0.25, 0.32]], [0.42, 0.42, 0.08, 0.07, 0.012, [1, 0.3, 0.4]],
    [0.6, 0.58, 0.1, 0.09, 0.01, [1, 0.22, 0.3]], [0.53, 0.48, 0.05, 0.045, 0.012, [0.3, 0.85, 1]],
  ];
  const neb = (u: number, v: number) => {
    const out = [0, 0, 0];
    for (const [cx, cy, sx, sy, a, c] of nuages) {
      const d = ((u - cx) / sx) ** 2 + ((v - cy) / sy) ** 2;
      if (d > 30) continue;
      const t = 0.6 + 0.4 * Math.sin(u * 37 + v * 11) * Math.cos(v * 29 - u * 7);
      const f = a * Math.exp(-d / 2) * t;
      out[0] += f * c[0]; out[1] += f * c[1]; out[2] += f * c[2];
    }
    const sombre = 1 - 0.75 * Math.exp(-(((u - 0.5 - 0.2 * (v - 0.5)) / 0.02) ** 2)) * Math.exp(-(((v - 0.5) / 0.15) ** 2));
    return out.map((x) => x * sombre);
  };
  // Défauts fixes du capteur et de l'optique
  const chauds = Array.from({ length: 260 }, () => [Math.floor(r() * W), Math.floor(r() * H), 0.05 + r() * 0.6] as const);
  const champPlat = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const rr = Math.hypot(x / W - 0.5, (y / H - 0.5) * (H / W)) / 0.6;
    let f = 1 - 0.38 * rr * rr;
    for (const [dx, dy, dr] of [[0.25, 0.3, 0.04], [0.72, 0.7, 0.03]]) {
      const dd = Math.hypot(x / W - dx, (y / H - dy) * (H / W));
      if (dd < dr) f *= dd > dr * 0.45 ? 0.82 : 0.9;
    }
    champPlat[y * W + x] = f;
  }
  const reponse = [0.8, 1, 0.7]; // sensibilité du capteur par couleur (le vert domine)
  const sortie: FichierDemo[] = [];
  const total = nL + nD + nF + nO;
  const fits = (cfa: Float32Array, entete: Record<string, string | number>) =>
    ecrireFits16({ w: W, h: H, c: 1, data: cfa }, { BAYERPAT: motif, ROWORDER: 'TOP-DOWN', XPIXSZ: 3.76, FOCALLEN: 750, INSTRUME: 'Exemple ASI couleur', GAIN: 100, ...entete });
  const bruitLecture = (cfa: Float32Array) => { for (let i = 0; i < cfa.length; i++) cfa[i] += BIAS + BRUIT_LECTURE * gauss(); };
  const thermique = (cfa: Float32Array, t: number) => { for (const [x, y, a] of chauds) cfa[y * W + x] += a * t / 120; for (let i = 0; i < cfa.length; i++) cfa[i] += 0.0006 * t / 120; };

  for (let n = 0; n < nL; n++) {
    // Dérive lente, petite rotation de champ, et retournement au méridien pour la seconde moitié
    const flip = n >= nL / 2;
    const ang = ((flip ? 180 : 0) + (n - nL / 2) * 0.06) * Math.PI / 180;
    const dx = 6 + n * 2.3 + gauss(), dy = -4 + n * 1.4 + gauss();
    const ca = Math.cos(ang), sa = Math.sin(ang), cxI = W / 2, cyI = H / 2;
    // ciel → image
    const versImage = (x: number, y: number): [number, number] => [ca * (x - cxI) - sa * (y - cyI) + cxI + dx, sa * (x - cxI) + ca * (y - cyI) + cyI + dy];
    const versCiel = (x: number, y: number): [number, number] => { const X = x - cxI - dx, Y = y - cyI - dy; return [ca * X + sa * Y + cxI, -sa * X + ca * Y + cyI]; };
    const fwhm = n === 3 ? 6.5 : 2.4 + 0.5 * r();
    const transparence = n === 8 ? 0.45 : 1; // un voile nuageux
    const s2 = (fwhm / 2.3548) ** 2;
    const rgb = nouvelleImage(W, H, 3), d = rgb.data, N = W * H;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const [u, v] = versCiel(x, y), c = neb(u / W, v / H);
      // pollution lumineuse orangée, plus forte en bas
      const pol = 0.012 + 0.02 * (y / H) + 0.006 * (x / W);
      const i = y * W + x;
      d[i] = c[0] * transparence + pol * 1; d[i + N] = c[1] * transparence + pol * 0.75; d[i + 2 * N] = c[2] * transparence + pol * 0.45;
    }
    for (const e of etoiles) {
      const [x, y] = versImage(e.x, e.y), R = Math.ceil(fwhm * 2.2);
      if (x < -R || y < -R || x > W + R || y > H + R) continue;
      const amp = (e.f * transparence) / (2 * Math.PI * s2);
      for (let j = Math.max(0, Math.floor(y - R)); j <= Math.min(H - 1, Math.ceil(y + R)); j++) for (let i = Math.max(0, Math.floor(x - R)); i <= Math.min(W - 1, Math.ceil(x + R)); i++) {
        const g = amp * Math.exp(-((i - x) ** 2 + (j - y) ** 2) / (2 * s2)), p = j * W + i;
        d[p] += g * e.coul[0]; d[p + N] += g * e.coul[1]; d[p + 2 * N] += g * e.coul[2];
      }
    }
    if (n === 5) {
      // un satellite traverse l'image
      for (let x = 0; x < W; x++) { const y = 0.15 * H + x * 0.55; for (let j = -2; j <= 2; j++) { const yy = Math.round(y) + j; if (yy >= 0 && yy < H) { const p = yy * W + x; const g = 0.5 * Math.exp(-(j * j) / 0.8); d[p] += g; d[p + N] += g; d[p + 2 * N] += g; } } }
    }
    const cfa = new Float32Array(N);
    const gainPose = 2.2; // 120 s
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const k = couleurBayer(motif, x, y), p = y * W + x;
      const sig = d[k * N + p] * reponse[k] * champPlat[p] * gainPose * 0.35;
      cfa[p] = sig + Math.sqrt(Math.max(0, sig) * 0.00004) * gauss();
    }
    thermique(cfa, 120);
    bruitLecture(cfa);
    sortie.push({ nom: `Nebuleuse-exemple_Light_120s_${String(n + 1).padStart(3, '0')}.fits`, buf: fits(cfa, { IMAGETYP: 'Light Frame', EXPTIME: 120, 'CCD-TEMP': -10, OBJECT: 'Nebuleuse exemple', 'DATE-OBS': new Date(Date.UTC(2026, 11, 12, 21, 0) + n * 130_000).toISOString().slice(0, 19) }), categorie: 'lumiere' });
    progres?.(sortie.length / total);
  }
  for (let n = 0; n < nD; n++) {
    const cfa = new Float32Array(W * H);
    for (let i = 0; i < cfa.length; i++) cfa[i] = Math.sqrt(0.0006 * 0.00004) * gauss();
    thermique(cfa, 120); bruitLecture(cfa);
    sortie.push({ nom: `exemple_Dark_120s_${String(n + 1).padStart(3, '0')}.fits`, buf: fits(cfa, { IMAGETYP: 'Dark Frame', EXPTIME: 120, 'CCD-TEMP': -10 }), categorie: 'dark' });
    progres?.(sortie.length / total);
  }
  for (let n = 0; n < nF; n++) {
    const cfa = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const p = y * W + x, sig = 0.42 * champPlat[p] * reponse[couleurBayer(motif, x, y)];
      cfa[p] = sig + Math.sqrt(sig * 0.00004) * gauss();
    }
    bruitLecture(cfa);
    sortie.push({ nom: `exemple_Flat_${String(n + 1).padStart(3, '0')}.fits`, buf: fits(cfa, { IMAGETYP: 'Flat Field', EXPTIME: 0.8 }), categorie: 'flat' });
    progres?.(sortie.length / total);
  }
  for (let n = 0; n < nO; n++) {
    const cfa = new Float32Array(W * H);
    bruitLecture(cfa);
    sortie.push({ nom: `exemple_Bias_${String(n + 1).padStart(3, '0')}.fits`, buf: fits(cfa, { IMAGETYP: 'Bias Frame', EXPTIME: 0.0001 }), categorie: 'offset' });
    progres?.(sortie.length / total);
  }
  return sortie;
}
