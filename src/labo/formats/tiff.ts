// TIFF 8, 16 et 32 bits (sorties de DeepSkyStacker, Siril, Photoshop…) : lecture et écriture 16 bits.
import { nouvelleImage, plan, type Image, type ImageLue } from '../image';
import { ErreurFormat } from './fits';

const TYPES: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 6: 1, 7: 1, 8: 2, 9: 4, 10: 8, 11: 4, 12: 8, 16: 8 };

function lzw(src: Uint8Array, attendu: number): Uint8Array {
  const out = new Uint8Array(attendu);
  let o = 0, bits = 0, acc = 0, i = 0, taille = 9;
  let table: Uint8Array[] = [];
  const reset = () => { table = Array.from({ length: 258 }, (_, k) => new Uint8Array([k])); taille = 9; };
  reset();
  let prec: Uint8Array | null = null;
  while (o < attendu) {
    while (bits < taille && i < src.length) { acc = ((acc << 8) | src[i++]) >>> 0; bits += 8; }
    if (bits < taille) break;
    const code = (acc >>> (bits - taille)) & ((1 << taille) - 1);
    bits -= taille;
    if (code === 257) break;
    if (code === 256) { reset(); prec = null; continue; }
    let ent: Uint8Array;
    if (code < table.length) ent = table[code];
    else if (prec) { ent = new Uint8Array(prec.length + 1); ent.set(prec); ent[prec.length] = prec[0]; }
    else break;
    out.set(ent.subarray(0, Math.min(ent.length, attendu - o)), o); o += ent.length;
    if (prec) { const n = new Uint8Array(prec.length + 1); n.set(prec); n[prec.length] = ent[0]; table.push(n); }
    prec = ent;
    if (table.length + 1 >= 1 << taille && taille < 12) taille++;
  }
  return out;
}

function packbits(src: Uint8Array, attendu: number): Uint8Array {
  const out = new Uint8Array(attendu);
  let i = 0, o = 0;
  while (i < src.length && o < attendu) {
    const n = (src[i++] << 24) >> 24;
    if (n >= 0) { out.set(src.subarray(i, i + n + 1), o); i += n + 1; o += n + 1; }
    else if (n !== -128) { out.fill(src[i++], o, o - n + 1); o += -n + 1; }
  }
  return out;
}

async function inflate(src: Uint8Array): Promise<Uint8Array> {
  const ds = new DecompressionStream('deflate');
  const flux = new Blob([src as BlobPart]).stream().pipeThrough(ds);
  return new Uint8Array(await new Response(flux).arrayBuffer());
}

export async function lireTiff(buf: ArrayBuffer): Promise<ImageLue> {
  const dv = new DataView(buf), u = new Uint8Array(buf);
  const le = dv.getUint16(0) === 0x4949;
  if (!le && dv.getUint16(0) !== 0x4d4d) throw new ErreurFormat('Ce fichier n’est pas un TIFF.');
  if (dv.getUint16(2, le) !== 42) throw new ErreurFormat('TIFF « BigTIFF » non pris en charge.');
  const ifd = dv.getUint32(4, le), n = dv.getUint16(ifd, le);
  const tags: Record<number, number[]> = {};
  for (let k = 0; k < n; k++) {
    const p = ifd + 2 + k * 12, tag = dv.getUint16(p, le), type = dv.getUint16(p + 2, le), cnt = dv.getUint32(p + 4, le);
    const sz = TYPES[type] ?? 1, off = sz * cnt > 4 ? dv.getUint32(p + 8, le) : p + 8, vals: number[] = [];
    for (let j = 0; j < Math.min(cnt, 1 << 20); j++) {
      const q = off + j * sz;
      vals.push(sz === 1 ? dv.getUint8(q) : sz === 2 ? dv.getUint16(q, le) : type === 5 ? dv.getUint32(q, le) / dv.getUint32(q + 4, le) : dv.getUint32(q, le));
    }
    tags[tag] = vals;
  }
  const w = tags[256][0], h = tags[257][0], bps = tags[258]?.[0] ?? 1, spp = tags[277]?.[0] ?? 1, comp = tags[259]?.[0] ?? 1;
  const pred = tags[317]?.[0] ?? 1, planaire = (tags[284]?.[0] ?? 1) === 2, fmt = tags[339]?.[0] ?? 1;
  if (![8, 16, 32].includes(bps)) throw new ErreurFormat(`TIFF ${bps} bits non pris en charge.`);
  if (![1, 5, 8, 32946, 32773].includes(comp)) throw new ErreurFormat('Compression TIFF non prise en charge (utilisez « sans compression » ou LZW/ZIP).');
  const oct = bps / 8, c: 1 | 3 = spp >= 3 ? 3 : 1;
  const tuile = !!tags[322];
  const tw = tuile ? tags[322][0] : w, th = tuile ? tags[323][0] : (tags[278]?.[0] ?? h);
  const offs = tuile ? tags[324] : tags[273], tailles = tuile ? tags[325] : tags[279];
  const im = nouvelleImage(w, h, c);
  const parLigne = tuile ? Math.ceil(w / tw) : 1, plansParBloc = planaire ? 1 : spp;
  const blocsParPlan = tuile ? parLigne * Math.ceil(h / th) : Math.ceil(h / th);
  const max = fmt === 3 ? 1 : 2 ** bps - 1;
  for (let b = 0; b < offs.length; b++) {
    const s = planaire ? Math.floor(b / blocsParPlan) : 0, bb = b % blocsParPlan;
    const bx = tuile ? (bb % parLigne) * tw : 0, by = tuile ? Math.floor(bb / parLigne) * th : bb * th;
    const lignes = tuile ? th : Math.min(th, h - by), larg = tuile ? tw : w, attendu = larg * lignes * plansParBloc * oct;
    let d: Uint8Array = u.subarray(offs[b], offs[b] + tailles[b]);
    if (comp === 5) d = lzw(d, attendu);
    else if (comp === 8 || comp === 32946) d = await inflate(d);
    else if (comp === 32773) d = packbits(d, attendu);
    const v = new DataView(d.buffer, d.byteOffset, d.byteLength);
    const lit = (i: number) => oct === 1 ? v.getUint8(i) : oct === 2 ? v.getUint16(i * 2, le) : fmt === 3 ? v.getFloat32(i * 4, le) : v.getUint32(i * 4, le);
    const val = new Float64Array(larg * plansParBloc);
    for (let y = 0; y < lignes && by + y < h; y++) {
      for (let i = 0; i < larg * plansParBloc; i++) val[i] = lit(y * larg * plansParBloc + i);
      if (pred === 2 && fmt !== 3) {
        const mod = 2 ** bps;
        for (let i = plansParBloc; i < val.length; i++) val[i] = (val[i] + val[i - plansParBloc]) % mod;
      }
      for (let x = 0; x < larg && bx + x < w; x++) {
        const dst = (by + y) * w + bx + x;
        if (planaire) { if (s < c) plan(im, s)[dst] = val[x] / max; }
        else for (let k = 0; k < c; k++) plan(im, k)[dst] = val[x * spp + k] / max;
      }
    }
  }
  if (fmt === 3) { let m = 0; for (let i = 0; i < im.data.length; i += 5) m = Math.max(m, im.data[i]); if (m > 1.5) { const inv = 1 / (m <= 65535 ? 65535 : m); for (let i = 0; i < im.data.length; i++) im.data[i] *= inv; } }
  // Un TIFF 8 bits vient presque toujours d'un logiciel photo : courbe sRGB à défaire
  const lin = bps === 8;
  if (lin) linealiserSRGB(im.data);
  return { ...im, infos: {}, format: 'TIFF', bits: bps, linearisee: lin };
}

/** Courbe sRGB inverse : ramène des valeurs « photo » vers la lumière reçue. */
export function linealiserSRGB(d: Float32Array) {
  const t = new Float32Array(256);
  for (let i = 0; i < 256; i++) { const v = i / 255; t[i] = v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }
  for (let i = 0; i < d.length; i++) {
    const v = d[i], k = v * 255;
    if (Math.abs(k - Math.round(k)) < 1e-4) d[i] = t[Math.round(k)];
    else d[i] = v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  }
}

/** TIFF 16 bits sans compression, RVB ou gris, valeurs déjà étirées ou linéaires (0…1). */
export function ecrireTiff16(im: Image): ArrayBuffer {
  const { w, h, c } = im, nTags = 11, ifd = 8, debutDonnees = ifd + 2 + nTags * 12 + 4 + 16;
  const taille = w * h * c * 2, out = new ArrayBuffer(debutDonnees + taille), dv = new DataView(out);
  dv.setUint16(0, 0x4949); dv.setUint16(2, 42, true); dv.setUint32(4, ifd, true);
  dv.setUint16(ifd, nTags, true);
  const bpsOff = ifd + 2 + nTags * 12 + 4;
  const tags: [number, number, number, number][] = [
    [256, 4, 1, w], [257, 4, 1, h], [258, 3, c, c === 3 ? bpsOff : 16], [259, 3, 1, 1], [262, 3, 1, c === 3 ? 2 : 1],
    [273, 4, 1, debutDonnees], [277, 3, 1, c], [278, 4, 1, h], [279, 4, 1, taille], [284, 3, 1, 1], [339, 3, 1, 1],
  ];
  tags.forEach(([t, ty, n, v], k) => {
    const p = ifd + 2 + k * 12;
    dv.setUint16(p, t, true); dv.setUint16(p + 2, ty, true); dv.setUint32(p + 4, n, true);
    if (ty === 3 && n === 1) dv.setUint16(p + 8, v, true); else dv.setUint32(p + 8, v, true);
  });
  dv.setUint32(ifd + 2 + nTags * 12, 0, true);
  for (let k = 0; k < 3; k++) dv.setUint16(bpsOff + k * 2, 16, true);
  const n = w * h;
  for (let i = 0; i < n; i++) for (let k = 0; k < c; k++) {
    const v = im.data[k * n + i];
    dv.setUint16(debutDonnees + (i * c + k) * 2, Math.round(Math.max(0, Math.min(1, v)) * 65535), true);
  }
  return out;
}
