// JPEG, PNG, WebP : décodés par le navigateur, puis linéarisés (on défait la courbe sRGB) pour que l'empilement soit juste.
import { nouvelleImage, plan, type ImageLue, type InfosPose } from '../image';
import { linealiserSRGB } from './tiff';

/** Quelques EXIF utiles d'un JPEG : temps de pose, ISO, date, appareil. */
export function exifJpeg(buf: ArrayBuffer): InfosPose {
  const dv = new DataView(buf), infos: InfosPose = {};
  if (dv.byteLength < 4 || dv.getUint16(0) !== 0xffd8) return infos;
  let p = 2;
  while (p + 4 < dv.byteLength) {
    const m = dv.getUint16(p), l = dv.getUint16(p + 2);
    if (m === 0xffe1 && dv.getUint32(p + 4) === 0x45786966) {
      const t = p + 10, le = dv.getUint16(t) === 0x4949;
      const lireIfd = (off: number, f: (tag: number, type: number, val: number, cnt: number) => void) => {
        if (t + off + 2 > dv.byteLength) return;
        const n = dv.getUint16(t + off, le);
        for (let k = 0; k < n; k++) {
          const e = t + off + 2 + k * 12;
          if (e + 12 > dv.byteLength) return;
          f(dv.getUint16(e, le), dv.getUint16(e + 2, le), e + 8, dv.getUint32(e + 4, le));
        }
      };
      const chaine = (e: number, cnt: number) => {
        const o = cnt > 4 ? t + dv.getUint32(e, le) : e;
        let s = ''; for (let i = 0; i < cnt - 1 && o + i < dv.byteLength; i++) s += String.fromCharCode(dv.getUint8(o + i));
        return s.trim();
      };
      const rationnel = (e: number) => { const o = t + dv.getUint32(e, le); return dv.getUint32(o, le) / dv.getUint32(o + 4, le); };
      let exif = 0;
      lireIfd(dv.getUint32(t + 4, le), (tag, _ty, e, cnt) => {
        if (tag === 0x8769) exif = dv.getUint32(e, le);
        if (tag === 0x0110) infos.camera = chaine(e, cnt);
      });
      if (exif) lireIfd(exif, (tag, ty, e, cnt) => {
        if (tag === 0x829a) infos.exposition = rationnel(e);
        if (tag === 0x8827) infos.iso = ty === 3 ? dv.getUint16(e, le) : dv.getUint32(e, le);
        if (tag === 0x9003) { const s = chaine(e, cnt); infos.date = s.replace(/^(\d{4}):(\d\d):(\d\d) /, '$1-$2-$3T'); }
        if (tag === 0x920a) infos.focale = rationnel(e);
      });
      break;
    }
    if ((m & 0xff00) !== 0xff00) break;
    p += 2 + l;
  }
  return infos;
}

export async function lireImageStandard(fichier: Blob, nom: string): Promise<ImageLue> {
  const bmp = await createImageBitmap(fichier, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' } as ImageBitmapOptions);
  const { width: w, height: h } = bmp;
  const cv = new OffscreenCanvas(w, h), ctx = cv.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(bmp, 0, 0);
  bmp.close();
  const px = ctx.getImageData(0, 0, w, h).data;
  // Une photo noir et blanc reste mono : moins de mémoire, même résultat
  let gris = true;
  for (let i = 0; i < px.length && gris; i += 4 * 97) if (px[i] !== px[i + 1] || px[i] !== px[i + 2]) gris = false;
  const im = nouvelleImage(w, h, gris ? 1 : 3), n = w * h;
  for (let k = 0; k < im.c; k++) { const p = plan(im, k); for (let i = 0; i < n; i++) p[i] = px[i * 4 + k] / 255; }
  linealiserSRGB(im.data);
  const ext = nom.split('.').pop()!.toLowerCase();
  const infos = ext === 'jpg' || ext === 'jpeg' ? exifJpeg(await fichier.slice(0, 256 * 1024).arrayBuffer()) : {};
  return { ...im, infos, format: ext === 'jpg' ? 'JPEG' : ext.toUpperCase(), bits: 8, linearisee: true };
}
