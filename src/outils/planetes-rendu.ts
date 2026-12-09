// Rendu réaliste des planètes : sphère éclairée pixel par pixel, assombrissement centre-bord, bandes nuageuses,
// anneaux de Saturne avec leurs divisions et les ombres, phase. Utilisé par le simulateur de cadrage.

const DEG = Math.PI / 180;

// ---------------------------------------------------------------- Bruit 3D (sans couture sur la sphère)

function hash(x: number, y: number, z: number, graine: number) {
  let h = (x * 374761393 + y * 668265263 + z * 2147483647 + graine * 144665) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function bruit3(x: number, y: number, z: number, graine: number) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const fx = x - xi, fy = y - yi, fz = z - zi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  const c = (dx: number, dy: number, dz: number) => hash(xi + dx, yi + dy, zi + dz, graine);
  return l(l(l(c(0, 0, 0), c(1, 0, 0), u), l(c(0, 1, 0), c(1, 1, 0), u), v), l(l(c(0, 0, 1), c(1, 0, 1), u), l(c(0, 1, 1), c(1, 1, 1), u), v), w);
}
/** Somme de plusieurs octaves, entre 0 et 1 environ. */
export function fbm(x: number, y: number, z: number, octaves = 4, graine = 1) {
  let s = 0, a = 0.5, f = 1, t = 0;
  for (let o = 0; o < octaves; o++) { s += a * bruit3(x * f, y * f, z * f, graine + o); t += a; a *= 0.5; f *= 2.03; }
  return s / t;
}

type RGB = [number, number, number];
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const lisse = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Profil de couleur par latitude, interpolé. */
function profil(table: [number, RGB][], lat: number): RGB {
  if (lat >= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i++) {
    if (lat >= table[i][0]) {
      const [l0, c0] = table[i - 1], [l1, c1] = table[i];
      return mix(c1, c0, lisse(0, 1, (lat - l1) / (l0 - l1)));
    }
  }
  return table[table.length - 1][1];
}

// ---------------------------------------------------------------- Cartes photographiques

/** Cartes équirectangulaires (Solar System Scope, CC BY 4.0, d'après les missions de la NASA). */
interface Carte { w: number; h: number; d: Uint8ClampedArray }
const CARTES = new Map<string, Carte>();
let anneauCarte: Carte | null = null;
const FICHIERS: Record<string, string> = { jupiter: 'jupiter.jpg', saturne: 'saturne.jpg', mars: 'mars.jpg', lune: 'lune.jpg', mercure: 'mercure.jpg', uranus: 'uranus.jpg', neptune: 'neptune.jpg', soleil: 'soleil.jpg' };

async function lireImage(url: string): Promise<Carte> {
  const im = new Image(); im.src = url; await im.decode();
  const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
  const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(im, 0, 0);
  return { w: c.width, h: c.height, d: g.getImageData(0, 0, c.width, c.height).data };
}

/** Charge les cartes une fois ; le rendu reste procédural tant qu'elles ne sont pas là (ou hors connexion). */
export async function chargerCartes(base: string): Promise<boolean> {
  const res = await Promise.allSettled([
    ...Object.entries(FICHIERS).map(async ([cle, f]) => CARTES.set(cle, await lireImage(base + f))),
    lireImage(base + 'anneaux-saturne.png').then((c) => { anneauCarte = c; }),
  ]);
  cache.clear();
  return res.some((r) => r.status === 'fulfilled');
}

function echantillon(c: Carte, u: number, v: number): [number, number, number, number] {
  const x = (((u % 1) + 1) % 1) * c.w - 0.5, y = Math.min(c.h - 1, Math.max(0, v * c.h - 0.5));
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const out: [number, number, number, number] = [0, 0, 0, 0];
  for (const [dx, dy, wgt] of [[0, 0, (1 - fx) * (1 - fy)], [1, 0, fx * (1 - fy)], [0, 1, (1 - fx) * fy], [1, 1, fx * fy]]) {
    const xi = (x0 + dx + c.w) % c.w, yi = Math.min(c.h - 1, y0 + dy), o = (yi * c.w + xi) * 4;
    for (let k = 0; k < 4; k++) out[k] += c.d[o + k] * wgt;
  }
  return out;
}

// ---------------------------------------------------------------- Surfaces

// Bandes de Jupiter (latitude en degrés, du nord au sud) : zones claires et bandes sombres.
const JUPITER: [number, RGB][] = [
  [60, [150, 140, 128]], [45, [168, 152, 132]], [40, [150, 124, 102]], [35, [214, 200, 178]], [28, [222, 210, 186]], [25, [158, 116, 88]],
  [21, [150, 108, 80]], [19, [232, 220, 198]], [16, [226, 212, 190]], [14, [160, 98, 66]], [9, [150, 92, 62]], [6, [214, 196, 168]],
  [0, [240, 228, 206]], [-5, [232, 218, 192]], [-8, [176, 116, 78]], [-12, [160, 102, 68]], [-18, [168, 112, 78]], [-20, [230, 216, 192]],
  [-26, [236, 224, 202]], [-29, [162, 126, 100]], [-33, [170, 134, 108]], [-36, [218, 206, 186]], [-42, [206, 194, 174]], [-48, [160, 148, 134]], [-70, [140, 132, 122]],
];
const SATURNE: [number, RGB][] = [
  [80, [128, 132, 128]], [74, [150, 154, 146]], [62, [176, 178, 162]], [48, [212, 196, 156]], [36, [222, 204, 160]], [28, [198, 172, 122]],
  [20, [216, 192, 140]], [12, [236, 220, 176]], [0, [242, 226, 184]], [-12, [236, 220, 176]], [-20, [212, 188, 136]], [-28, [200, 174, 124]],
  [-38, [222, 204, 160]], [-55, [208, 190, 150]], [-75, [168, 160, 140]],
];
// Grandes taches sombres de Mars (latitude, longitude, rayon en degrés, intensité)
const MARS: [number, number, number, number][] = [
  [10, 70, 14, 0.9], [-5, 30, 18, 0.7], [-15, -10, 22, 0.75], [-25, 60, 16, 0.6], [-20, 120, 20, 0.6], [15, -40, 12, 0.6],
  [-30, -60, 18, 0.55], [40, 20, 14, 0.5], [-10, 170, 16, 0.6], [25, 150, 12, 0.45],
];
// Mers lunaires (latitude, longitude, rayon)
const MERS: [number, number, number][] = [
  [33, -16, 16], [28, 17, 9], [8, 31, 11], [17, 59, 6], [-8, 51, 9], [-21, -17, 10], [18, -50, 22], [-5, -35, 10], [56, 0, 20], [-15, 35, 6], [-24, -39, 6], [2, -20, 5],
];

function surface(cle: string, lat: number, lon: number, n: [number, number, number], rotation = 0): RGB {
  const carte = CARTES.get(cle);
  if (carte) {
    const e = echantillon(carte, (lon + rotation + 180) / 360, (90 - lat) / 180);
    return [e[0], e[1], e[2]];
  }
  const [x, y, z] = n;
  switch (cle) {
    case 'jupiter': {
      const t = fbm(x * 3, y * 14, z * 3, 4, 7), t2 = fbm(x * 9, y * 30, z * 9, 3, 11);
      const latB = lat + (t - 0.5) * 3.2 + (t2 - 0.5) * 1.2;
      let c = profil(JUPITER, latB);
      // Festons bleu-gris au bord sud de la bande équatoriale nord
      const f = lisse(0.62, 0.78, fbm(x * 6, y * 22, z * 6, 3, 23)) * Math.exp(-(((lat - 5.5) / 2.2) ** 2));
      c = mix(c, [118, 112, 118], f * 0.7);
      c = c.map((v) => v * (0.94 + 0.12 * t2)) as RGB;
      // Grande Tache rouge (latitude 22,5° S), avec son anneau clair
      const dl = (((lon - 25) + 540) % 360) - 180, d = Math.hypot(dl / 12, (lat + 22.5) / 5.6);
      if (d < 1.6) {
        c = mix(c, [232, 214, 196], lisse(1.6, 1.1, d) * 0.6);
        c = mix(c, [196, 108, 78], lisse(1.05, 0.7, d) * (0.85 + 0.15 * t));
      }
      return c;
    }
    case 'saturne': {
      const t = fbm(x * 2, y * 18, z * 2, 3, 5);
      const c = profil(SATURNE, lat + (t - 0.5) * 2.5);
      return c.map((v) => v * (0.95 + 0.1 * t)) as RGB;
    }
    case 'mars': {
      let c: RGB = [214, 118, 70];
      const t = fbm(x * 4, y * 4, z * 4, 5, 3);
      let s = 0;
      for (const [la, lo, r, k] of MARS) {
        const dl = (((lon - lo) + 540) % 360) - 180;
        s = Math.max(s, k * Math.exp(-((dl * Math.cos(la * DEG)) ** 2 + (lat - la) ** 2) / (2 * r * r)));
      }
      c = mix(c, [96, 56, 40], Math.min(1, s * (0.7 + 0.9 * t)));
      if (lat > 77 + (t - 0.5) * 6 || lat < -82 + (t - 0.5) * 6) c = [248, 244, 238];
      return c;
    }
    case 'lune': {
      let c: RGB = [196, 192, 182];
      const t = fbm(x * 6, y * 6, z * 6, 5, 9);
      let s = 0;
      for (const [la, lo, r] of MERS) {
        const dl = (((lon - lo) + 540) % 360) - 180;
        s = Math.max(s, Math.exp(-((dl * Math.cos(la * DEG)) ** 2 + (lat - la) ** 2) / (2 * r * r)));
      }
      c = mix(c, [104, 102, 98], lisse(0.3, 0.7, s + (t - 0.5) * 0.9));
      c = c.map((v) => v * (0.92 + 0.16 * fbm(x * 18, y * 18, z * 18, 2, 13))) as RGB;
      // Tycho et ses rais, Copernic
      for (const [la, lo, r, k] of [[-43, -11, 2, 1], [10, -20, 1.6, 0.7], [-9, -15, 1.2, 0.5]]) {
        const d = Math.hypot((lon - lo) * Math.cos(la * DEG), lat - la);
        c = mix(c, [246, 244, 238], k * lisse(r * 1.5, r * 0.4, d));
      }
      return c;
    }
    case 'venus': {
      const t = fbm(x * 3, y * 6, z * 3, 3, 4);
      return mix([248, 240, 214], [228, 214, 180], t * 0.5);
    }
    case 'mercure': {
      const t = fbm(x * 8, y * 8, z * 8, 5, 6);
      return mix([182, 172, 160], [120, 112, 104], lisse(0.4, 0.7, t));
    }
    case 'uranus': return mix([190, 230, 234], [160, 210, 218], lisse(-30, 60, lat) * 0.6);
    case 'neptune': {
      const t = fbm(x * 3, y * 10, z * 3, 3, 8);
      return mix([78, 120, 214], [120, 160, 236], lisse(0.6, 0.75, t) * 0.5);
    }
    case 'soleil': {
      const t = fbm(x * 25, y * 25, z * 25, 2, 2);
      let c: RGB = [255, 244, 214];
      c = c.map((v) => v * (0.93 + 0.1 * t)) as RGB;
      for (const [la, lo, r] of [[14, -20, 1.6], [-18, 25, 2.2], [10, 40, 1.1]]) {
        const d = Math.hypot((lon - lo) * Math.cos(la * DEG), lat - la);
        c = mix(c, [170, 110, 60], lisse(r * 2.2, r * 1.2, d) * 0.5);
        c = mix(c, [40, 22, 12], lisse(r, r * 0.55, d));
      }
      return c;
    }
    default: return [200, 200, 200];
  }
}

/** Assombrissement centre-bord propre à chaque astre (coefficient de la loi linéaire). */
const ASSOMBRISSEMENT: Record<string, number> = { jupiter: 0.55, saturne: 0.55, uranus: 0.7, neptune: 0.65, venus: 0.25, mars: 0.15, mercure: 0.05, lune: 0, soleil: 0.6 };

// ---------------------------------------------------------------- Anneaux de Saturne

/** Opacité et couleur de l'anneau à une distance r (en rayons équatoriaux). */
function anneau(r: number): [number, RGB] | null {
  if (r < 1.24 || r > 2.27) return null;
  if (anneauCarte) {
    // La bande va du bord intérieur de l'anneau C (1,24 R) au bord extérieur de l'anneau A (2,27 R).
    const u = 60 / 1024 + ((r - 1.24) / 1.03) * (912 / 1024);
    const e = echantillon(anneauCarte, u, 0.5), a = e[3] / 255, l = (e[0] + e[1] + e[2]) / 3 / 120;
    return [a, [Math.min(255, 228 * l), Math.min(255, 212 * l), Math.min(255, 178 * l)]];
  }
  if (r < 1.53) return [0.04 + 0.08 * (r - 1.24) / 0.29, [170, 158, 136]]; // anneau C, ténu
  if (r < 1.95) return [0.82 + 0.16 * Math.sin(((r - 1.53) / 0.42) * Math.PI), [236, 222, 188]]; // anneau B, le plus brillant
  if (r < 2.03) return [0.06, [90, 84, 74]]; // division de Cassini
  if (r > 2.205 && r < 2.218) return [0.08, [120, 112, 100]]; // division d'Encke
  return [0.62 - 0.12 * (r - 2.03) / 0.24, [214, 200, 168]]; // anneau A
}

export interface ParamRendu {
  cle: string; aplati: number;
  /** Inclinaison du pôle nord vers nous (degrés) ; pour Saturne, l'ouverture des anneaux. */
  inclinaison: number;
  /** Fraction éclairée (0 à 1). */
  eclairee: number;
  /** Direction du Soleil dans l'image, en radians (0 = vers la droite, sens horaire à l'écran). */
  dirSoleil: number;
  /** Rotation de la planète sur elle-même (degrés), pour faire défiler les détails avec l'heure. */
  rotation?: number;
}

const cache = new Map<string, HTMLCanvasElement>();

/** Image de l'astre (et de ses anneaux) pour un rayon équatorial R en pixels. */
export function rendreAstre(p: ParamRendu, R: number): HTMLCanvasElement {
  const Rr = Math.max(2, Math.round(R * 4) / 4);
  const cle = `${p.cle}|${CARTES.has(p.cle) ? 'c' : 'p'}|${Math.round(p.rotation ?? 0)}|${Rr}|${p.inclinaison.toFixed(1)}|${p.eclairee.toFixed(3)}|${p.dirSoleil.toFixed(2)}`;
  const deja = cache.get(cle);
  if (deja) return deja;
  if (cache.size > 40) cache.clear();
  const ext = p.cle === 'saturne' ? 2.3 : 1.02;
  const w = Math.ceil(2 * ext * Rr) + 2, h = p.cle === 'saturne' ? Math.ceil(2 * Rr * Math.max(1.02, 2.3 * Math.abs(Math.sin(p.inclinaison * DEG)))) + 2 : w;
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d')!, img = g.createImageData(w, h), d = img.data;
  const B = p.inclinaison * DEG, cB = Math.cos(B), sB = Math.sin(B), sBr = Math.sign(sB || 1) * Math.max(0.004, Math.abs(sB));
  const alpha = Math.acos(Math.max(-1, Math.min(1, 2 * p.eclairee - 1)));
  const S: [number, number, number] = [Math.sin(alpha) * Math.cos(p.dirSoleil), -Math.sin(alpha) * Math.sin(p.dirSoleil), Math.cos(alpha)];
  const u = ASSOMBRISSEMENT[p.cle] ?? 0.4, k = 1 / (1 - p.aplati);
  const cx = w / 2, cy = h / 2, ss = Rr > 60 ? 1 : 2; // suréchantillonnage 2 × 2 pour des bords nets
  // Projection de l'axe du Soleil sur le plan des anneaux, pour l'ombre des anneaux sur le globe et du globe sur les anneaux.
  const ombreGlobe = (px: number, py: number, pz: number) => {
    const ps = px * S[0] + py * S[1] + pz * S[2];
    if (ps > 0) return false;
    const qx = px - ps * S[0], qy = py - ps * S[1], qz = pz - ps * S[2];
    return qx * qx + qy * qy * k * k + qz * qz < 1;
  };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    let r = 0, gg = 0, b = 0, a = 0;
    for (let sj = 0; sj < ss; sj++) for (let si = 0; si < ss; si++) {
      const x = (i + (si + 0.5) / ss - cx) / Rr, y = -(j + (sj + 0.5) / ss - cy) / Rr;
      // Globe (ellipsoïde aplati selon l'axe des pôles)
      let zG = -Infinity, cG: RGB | null = null, aG = 1;
      const yy = y * k, q = 1 - x * x - yy * yy;
      if (q >= 0) {
        const z = Math.sqrt(q);
        zG = z;
        const by = yy * cB + z * sB, bz = -yy * sB + z * cB;
        const lat = Math.asin(Math.max(-1, Math.min(1, by))) / DEG, lon = Math.atan2(x, bz) / DEG;
        let c = surface(p.cle, lat, lon, [x, by, bz], p.rotation ?? 0);
        const mu = z, ld = 1 - u * (1 - Math.sqrt(mu));
        const ns = x * S[0] + yy * S[1] + z * S[2];
        let lum = ld * lisse(-0.02, 0.06, ns);
        if (p.cle === 'mars') c = mix(c, [236, 226, 236], (1 - mu) ** 3 * 0.4); // brume au limbe
        if (p.cle === 'soleil' && !CARTES.has('soleil')) c = mix(c, [255, 150, 60], (1 - mu) ** 1.5 * 0.6);
        // Ombre des anneaux sur le globe
        if (p.cle === 'saturne') {
          const sy = S[1] * cB + S[2] * sB;
          if (Math.abs(sy) > 1e-3) {
            const t = -(yy * cB + z * sB) / sy;
            if (t > 0) { const ra = anneau(Math.hypot(x + t * S[0], yy + t * S[1], z + t * S[2])); if (ra) lum *= 1 - ra[0] * 0.85; }
          }
        }
        cG = c.map((v) => v * lum) as RGB;
        aG = p.cle === 'soleil' ? 1 : lisse(-0.02, 0.06, ns);
      }
      // Anneaux : intersection du rayon de visée avec le plan équatorial
      let cA: RGB | null = null, oA = 0, zA = -Infinity;
      if (p.cle === 'saturne') {
        const t = -y * cB / sBr; // profondeur (vers l'observateur) du point du plan
        const rr = Math.hypot(x, y, t);
        const ra = anneau(rr);
        if (ra) {
          zA = t; oA = 1 - Math.pow(1 - Math.min(0.97, ra[0]), 1 / Math.max(0.08, Math.abs(sBr)) ** 0.5);
          const ombre = ombreGlobe(x, y, t) ? 0.12 : 1;
          cA = ra[1].map((v) => v * ombre) as RGB;
        }
      }
      let px: RGB = [0, 0, 0], pa = 0;
      if (cG && cA && zA > zG) { px = mix(cG, cA, oA); pa = 1; } // anneau devant le globe
      else if (cG) { px = cG; pa = cA ? Math.max(aG, oA) : aG; if (cA && aG < 1) px = mix(cA, cG, aG); }
      else if (cA) { px = cA; pa = oA; }
      r += px[0] * pa; gg += px[1] * pa; b += px[2] * pa; a += pa;
    }
    const o = (j * w + i) * 4, n = ss * ss;
    if (a > 0) { d[o] = r / a; d[o + 1] = gg / a; d[o + 2] = b / a; d[o + 3] = (a / n) * 255; }
  }
  g.putImageData(img, 0, 0);
  cache.set(cle, cv);
  return cv;
}
