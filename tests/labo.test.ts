import { describe, it, expect } from 'vitest';
import { lireFits, ecrireFits, ecrireFits16, typeDePose } from '../src/labo/formats/fits';
import { ecrireTiff16, lireTiff } from '../src/labo/formats/tiff';
import { motifDepuisFilters } from '../src/labo/formats/raw';
import { decalerBayer, nouvelleImage, plan } from '../src/labo/image';
import { dematricer, superPixel, corrigerPixels } from '../src/labo/bayer';
import { detecterEtoiles } from '../src/labo/etoiles';
import { aligner, appliquer, decrire, type Affine } from '../src/labo/alignement';
import { combiner, methodeConseillee, type ParamsPile } from '../src/labo/pile';
import { modeliserFond, mtf, milieuPour, zoneCommune } from '../src/labo/retouche';
import { genererDemo } from '../src/labo/demo';
import { analyser, construireMasters, empilerLumieres, PREPA_DEFAUT, categorieParNom, type Source } from '../src/labo/pipeline';

function champ(w: number, h: number, etoiles: { x: number; y: number; f: number }[], fwhm = 2.6, bruit = 0.002, graine = 3) {
  let g = graine;
  const r = () => ((g = (g * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const gauss = () => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r());
  const d = new Float32Array(w * h), s2 = (fwhm / 2.3548) ** 2;
  for (let i = 0; i < d.length; i++) d[i] = 0.05 + bruit * gauss();
  for (const e of etoiles) for (let y = Math.floor(e.y - 8); y <= e.y + 8; y++) for (let x = Math.floor(e.x - 8); x <= e.x + 8; x++) {
    if (x < 0 || y < 0 || x >= w || y >= h) continue;
    d[y * w + x] += (e.f / (2 * Math.PI * s2)) * Math.exp(-((x - e.x) ** 2 + (y - e.y) ** 2) / (2 * s2));
  }
  return d;
}

describe('formats', () => {
  it('relit un FITS 16 bits et 32 bits flottant à l’identique', () => {
    const im = nouvelleImage(37, 21, 1);
    im.data.forEach((_, i) => (im.data[i] = (i % 97) / 96));
    const a = lireFits(ecrireFits16(im, { BAYERPAT: 'RGGB', EXPTIME: 120, IMAGETYP: 'Light Frame' }));
    expect(a.w).toBe(37); expect(a.h).toBe(21); expect(a.bayer).toBe('RGGB');
    expect(a.infos.exposition).toBe(120); expect(a.infos.type).toBe('lumiere');
    for (let i = 0; i < im.data.length; i++) expect(Math.abs(a.data[i] - im.data[i])).toBeLessThan(1 / 60000);
    const rgb = nouvelleImage(5, 4, 3); rgb.data.forEach((_, i) => (rgb.data[i] = i / 60));
    const b = lireFits(ecrireFits(rgb, { OBJECT: "M 42 l'Orion" }));
    expect(b.c).toBe(3); expect(b.infos.objet).toBe("M 42 l'Orion");
    expect(Array.from(b.data)).toEqual(Array.from(rgb.data));
  });
  it('retourne une image BOTTOM-UP et décale le motif', () => {
    const im = nouvelleImage(2, 3, 1); im.data.set([1, 2, 3, 4, 5, 6].map((x) => x / 10));
    const a = lireFits(ecrireFits16(im, { ROWORDER: 'BOTTOM-UP', BAYERPAT: 'RGGB' }));
    expect(Math.round(a.data[0] * 10)).toBe(5);
    expect(a.bayer).toBe('GBRG');
    expect(decalerBayer('RGGB', 1, 0)).toBe('GRBG');
  });
  it('reconnaît les types de pose', () => {
    expect(typeDePose('Dark Frame')).toBe('dark'); expect(typeDePose('FLAT')).toBe('flat'); expect(typeDePose('Bias Frame')).toBe('offset');
    expect(typeDePose('DarkFlat')).toBe('darkflat'); expect(categorieParNom('M31_Light_0001.fit')).toBe('lumiere');
    expect(categorieParNom('offset_12.cr2')).toBe('offset');
  });
  it('lit un TIFF 16 bits qu’il a écrit', async () => {
    const im = nouvelleImage(9, 7, 3); im.data.forEach((_, i) => (im.data[i] = (i % 50) / 49));
    const t = await lireTiff(ecrireTiff16(im));
    expect(t.c).toBe(3);
    for (let i = 0; i < im.data.length; i++) expect(Math.abs(t.data[i] - im.data[i])).toBeLessThan(1e-4);
  });
  it('déduit le motif de Bayer du masque LibRaw', () => {
    expect(motifDepuisFilters(0x94949494, 'RGBG')).toBe('RGGB');
    expect(motifDepuisFilters(0x16161616, 'RGBG')).toBe('BGGR');
    expect(motifDepuisFilters(0x61616161, 'RGBG')).toBe('GRBG');
    expect(motifDepuisFilters(0x49494949, 'RGBG')).toBe('GBRG');
    expect(motifDepuisFilters(9)).toBeUndefined();
  });
});

describe('capteur couleur', () => {
  it('dématrice une surface uniforme sans trame', () => {
    const im = nouvelleImage(16, 12, 1);
    for (let y = 0; y < 12; y++) for (let x = 0; x < 16; x++) im.data[y * 16 + x] = [0.6, 0.3, 0.3, 0.1][(y & 1) * 2 + (x & 1)];
    const d = dematricer(im, 'RGGB');
    for (let y = 1; y < 11; y++) for (let x = 1; x < 15; x++) {
      expect(plan(d, 0)[y * 16 + x]).toBeCloseTo(0.6); expect(plan(d, 1)[y * 16 + x]).toBeCloseTo(0.3); expect(plan(d, 2)[y * 16 + x]).toBeCloseTo(0.1);
    }
    const s = superPixel(im, 'RGGB');
    expect(s.w).toBe(8); expect(plan(s, 2)[0]).toBeCloseTo(0.1);
  });
  it('corrige un pixel chaud sans toucher une étoile', () => {
    const w = 64, h = 64, im = { w, h, c: 1 as const, data: champ(w, h, [{ x: 40.3, y: 20.6, f: 3 }]) };
    const etoile = im.data[21 * w + 40];
    im.data[10 * w + 10] = 0.9;
    const n = corrigerPixels(im, undefined, 6);
    expect(n).toBeGreaterThanOrEqual(1);
    expect(im.data[10 * w + 10]).toBeLessThan(0.1);
    expect(im.data[21 * w + 40]).toBe(etoile);
  });
});

describe('étoiles et alignement', () => {
  let g = 11;
  const r = () => ((g = (g * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const ciel = Array.from({ length: 120 }, () => ({ x: 20 + r() * 560, y: 20 + r() * 360, f: 0.05 + r() ** 3 * 4 }));
  it('trouve les étoiles au dixième de pixel et mesure la FWHM', () => {
    const d = champ(600, 400, ciel, 3);
    const det = detecterEtoiles(d, 600, 400);
    expect(det.etoiles.length).toBeGreaterThan(80);
    expect(det.fwhm).toBeGreaterThan(2.8); expect(det.fwhm).toBeLessThan(3.25);
    const erreurs = det.etoiles.slice(0, 30).map((e) => Math.min(...ciel.map((v) => Math.hypot(v.x - e.x, v.y - e.y)))).sort((a, b) => a - b);
    expect(erreurs[15]).toBeLessThan(0.05);
  });
  it('retrouve une rotation de 180° (méridien) avec dérive', () => {
    const t: Affine = (() => { const a = Math.PI + 0.01, c = Math.cos(a), s = Math.sin(a); return [c, -s, 600 - 7, s, c, 400 + 4]; })();
    const vus = ciel.map((e) => { const [x, y] = appliquer(t, e.x, e.y); return { ...e, x, y }; }).filter((e) => e.x > 10 && e.y > 10 && e.x < 590 && e.y < 390);
    const A = detecterEtoiles(champ(600, 400, ciel, 2.8, 0.002, 5), 600, 400), B = detecterEtoiles(champ(600, 400, vus, 3.1, 0.002, 9), 600, 400);
    const res = aligner(A.etoiles, B.etoiles)!;
    expect(res).not.toBeNull();
    expect(res.appariees).toBeGreaterThan(40);
    expect(res.rms).toBeLessThan(0.3);
    const d = decrire(res.t);
    expect(Math.abs(Math.abs(d.rotation) - 179.43)).toBeLessThan(0.05);
    const [x, y] = appliquer(res.t, 300, 200), [x2, y2] = appliquer(t, 300, 200);
    expect(Math.hypot(x - x2, y - y2)).toBeLessThan(0.2);
  });
});

describe('empilement', () => {
  const p = (m: ParamsPile['methode'], k = 3): ParamsPile => ({ methode: m, kBas: k, kHaut: k, normalisation: 'aucune', ponderer: false });
  const rej: [number, number] = [0, 0];
  it('rejette la traînée d’un satellite', () => {
    const v = Float32Array.from([0.1, 0.102, 0.098, 0.101, 0.099, 0.1, 0.103, 0.097, 0.1, 0.9, 0.101, 0.099]);
    for (const m of ['sigma', 'winsor'] as const) {
      const r = combiner(v.slice(), new Float32Array(12).fill(1), 12, p(m), rej);
      expect(r).toBeCloseTo(0.1, 2); expect(rej[1]).toBe(1);
    }
    expect(combiner(v.slice(), new Float32Array(12).fill(1), 12, p('moyenne'), rej)).toBeGreaterThan(0.15);
    expect(combiner(Float32Array.from([1, 5, 3]), new Float32Array(3).fill(1), 3, p('mediane'), rej)).toBe(3);
  });
  it('conseille une méthode selon le nombre d’images', () => {
    expect(methodeConseillee(2)).toBe('moyenne'); expect(methodeConseillee(4)).toBe('percentile');
    expect(methodeConseillee(15)).toBe('winsor'); expect(methodeConseillee(60)).toBe('sigma');
  });
});

describe('retouche', () => {
  it('modélise un gradient et ignore la nébuleuse', () => {
    const w = 300, h = 200, im = nouvelleImage(w, h, 1);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) im.data[y * w + x] = 0.1 + 0.05 * (x / w) + 0.03 * (y / h) ** 2 + 0.2 * Math.exp(-((x - 150) ** 2 + (y - 100) ** 2) / 800);
    const m = modeliserFond(im, { degre: 2, grille: 12, tolerance: 2 });
    expect(m.echantillons.filter((e) => !e.garde).length).toBeGreaterThan(0);
    const u = (2 * 20) / w - 1, v = (2 * 180) / h - 1, attendu = 0.1 + 0.05 * (20 / w) + 0.03 * (180 / h) ** 2;
    const T = [[0, 0], [1, 0], [0, 1], [2, 0], [1, 1], [0, 2]];
    const val = T.reduce((s, [a, e], t) => s + m.coefs[0][t] * u ** a * v ** e, 0);
    expect(Math.abs(val - attendu)).toBeLessThan(0.003);
  });
  it('fonction de transfert des tons moyens', () => {
    expect(mtf(0.5, 0.5)).toBeCloseTo(0.5); expect(mtf(0, 0.1)).toBe(0); expect(mtf(1, 0.1)).toBe(1);
    const m = milieuPour(0.02, 0.25); expect(mtf(0.02, m)).toBeCloseTo(0.25);
  });
  it('trouve la zone commune après alignement', () => {
    const w = 50, h = 40, c = new Uint16Array(w * h).fill(5);
    for (let y = 0; y < h; y++) for (let x = 0; x < 6; x++) c[y * w + x] = 3;
    const z = zoneCommune(c, w, h, 5);
    expect(z.x).toBe(6); expect(z.w).toBe(44); expect(z.h).toBe(40);
  });
});

describe('chaîne complète sur les images d’exemple', () => {
  it('calibre, écarte les mauvaises images, aligne malgré le méridien et empile', async () => {
    const fichiers = genererDemo({ w: 480, h: 320, lumieres: 10, darks: 4, flats: 4, offsets: 4 });
    const sources: Source[] = fichiers.map((f, i) => ({ id: String(i), nom: f.nom, categorie: f.categorie, lire: async () => lireFits(f.buf) }));
    const masters = await construireMasters(sources, () => {});
    expect(masters.dark && masters.flat && masters.offset).toBeTruthy();
    const { analyses, ref } = await analyser(sources, masters, PREPA_DEFAUT, () => {});
    expect(ref).toBeGreaterThanOrEqual(0);
    const floue = analyses.find((a) => a.nom.endsWith('_004.fits'))!, voilee = analyses.find((a) => a.nom.endsWith('_009.fits'))!;
    expect(floue.garder).toBe(false);
    expect(voilee.garder).toBe(false);
    const retournees = analyses.filter((a) => a.garder && Math.abs(a.rotation ?? 0) > 170);
    expect(retournees.length).toBeGreaterThan(0);
    expect(analyses.filter((a) => a.garder).every((a) => (a.rms ?? 9) < 0.6)).toBe(true);
    const res = await empilerLumieres(sources, analyses, ref, masters, PREPA_DEFAUT, {}, () => {});
    expect(res.n).toBe(analyses.filter((a) => a.garder).length);
    expect(res.bruitPile).toBeLessThan(res.bruitUnitaire / 1.8);
    let rejHaut = 0; for (const v of res.rejetsHaut) rejHaut += v;
    expect(rejHaut).toBeGreaterThan(400); // la traînée du satellite
  }, 120_000);
});
