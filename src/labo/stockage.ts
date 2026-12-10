// Stockage des images alignées pendant l'empilement. Chaque image est compactée sur 16 bits (pas de quantification
// bien plus fin que le bruit), gardée en mémoire si ça tient, sinon sur le disque privé du navigateur (OPFS).
// Disposition : pour chaque ligne, le rouge, puis le vert, puis le bleu ; une bande de lignes se lit d'un bloc.
import { plan, type Image } from './image';

export interface Stock {
  readonly n: number;
  ecrire(i: number, im: Image): Promise<void>;
  /** Lit les lignes [y0, y1) de l'image i dans out (taille (y1 - y0)·w·c). Les pixels sans donnée valent NaN. */
  lire(i: number, y0: number, y1: number, out: Float32Array): Promise<void>;
  liberer(): Promise<void>;
  readonly lieu: 'mémoire' | 'disque';
}

/** Compacte une image : 0 = pas de donnée, 1…65535 = valeur entre min et max de l'image. */
function compacter(im: Image): { u: Uint16Array; min: number; pas: number } {
  const { w, h, c } = im, u = new Uint16Array(w * h * c);
  let min = Infinity, max = -Infinity;
  for (const v of im.data) if (v === v) { if (v < min) min = v; if (v > max) max = v; }
  if (!(max > min)) { max = min + 1e-6; if (min === Infinity) min = 0; }
  const pas = (max - min) / 65534, inv = 1 / pas;
  for (let k = 0; k < c; k++) {
    const p = plan(im, k);
    for (let y = 0; y < h; y++) {
      const o = (y * c + k) * w;
      for (let x = 0; x < w; x++) { const v = p[y * w + x]; u[o + x] = v === v ? 1 + Math.round((v - min) * inv) : 0; }
    }
  }
  return { u, min, pas };
}

function decompacter(u: Uint16Array, min: number, pas: number, out: Float32Array) {
  const base = min - pas;
  for (let i = 0; i < u.length; i++) { const v = u[i]; out[i] = v === 0 ? NaN : base + v * pas; }
}

interface Poignee { write(b: ArrayBufferView, o: { at: number }): number; read(b: ArrayBufferView, o: { at: number }): number; flush(): void; close(): void; truncate(n: number): void }

class StockMixte implements Stock {
  lieu: 'mémoire' | 'disque' = 'mémoire';
  private memoire: (Uint16Array | null)[] = [];
  private poignees: (Poignee | null)[] = [];
  private noms: string[] = [];
  private min: number[] = [];
  private pas: number[] = [];
  private tampon: Uint16Array | null = null;
  constructor(public n: number, private w: number, private c: number, private dossier: FileSystemDirectoryHandle | null, private prefixe: string) {}

  async ecrire(i: number, im: Image) {
    const { u, min, pas } = compacter(im);
    this.min[i] = min; this.pas[i] = pas;
    if (this.dossier) {
      try {
        const nom = `${this.prefixe}-${i}.u16`;
        const fh = await this.dossier.getFileHandle(nom, { create: true });
        const p = await (fh as unknown as { createSyncAccessHandle(): Promise<Poignee> }).createSyncAccessHandle();
        this.noms[i] = nom;
        try { p.truncate(0); p.write(u, { at: 0 }); p.flush(); }
        catch (e) { p.close(); throw e; }
        this.poignees[i] = p; this.memoire[i] = null; this.lieu = 'disque';
        return;
      } catch { this.dossier = null; /* disque plein ou refusé : on continue en mémoire */ }
    }
    this.memoire[i] = u; this.poignees[i] = null;
  }

  async lire(i: number, y0: number, y1: number, out: Float32Array) {
    const n = (y1 - y0) * this.w * this.c, m = this.memoire[i];
    if (m) { decompacter(m.subarray(y0 * this.w * this.c, y0 * this.w * this.c + n), this.min[i], this.pas[i], out); return; }
    if (!this.tampon || this.tampon.length < n) this.tampon = new Uint16Array(n);
    const t = this.tampon.subarray(0, n);
    this.poignees[i]!.read(t, { at: y0 * this.w * this.c * 2 });
    decompacter(t, this.min[i], this.pas[i], out);
  }

  async liberer() {
    for (const p of this.poignees) try { p?.close(); } catch { /* déjà fermé */ }
    if (this.noms.length) {
      const racine = await navigator.storage.getDirectory().catch(() => null);
      const dossier = racine && (await racine.getDirectoryHandle('labo-empilement').catch(() => null));
      for (const nom of this.noms) if (nom && dossier) await dossier.removeEntry(nom).catch(() => undefined);
    }
    this.poignees = []; this.noms = []; this.memoire = [];
  }
}

let compteur = 0;
/** Mémoire jusqu'à ~1 Go de données compactées, disque au-delà quand le navigateur le permet (et mémoire si le disque refuse). */
export async function creerStock(n: number, w: number, h: number, c: number, limite = 1e9): Promise<Stock> {
  const octets = n * w * h * c * 2;
  let dossier: FileSystemDirectoryHandle | null = null;
  if (octets > limite && typeof navigator !== 'undefined' && navigator.storage?.getDirectory) {
    try {
      const racine = await navigator.storage.getDirectory();
      const d = await racine.getDirectoryHandle('labo-empilement', { create: true });
      // Nettoie les restes d'une session interrompue
      const anciens: string[] = [];
      for await (const [nom] of (d as unknown as { entries(): AsyncIterable<[string, unknown]> }).entries()) anciens.push(nom);
      for (const nom of anciens) await d.removeEntry(nom).catch(() => undefined);
      const test = await d.getFileHandle('test', { create: true });
      if ('createSyncAccessHandle' in test) dossier = d;
      await d.removeEntry('test').catch(() => undefined);
    } catch { dossier = null; }
  }
  return new StockMixte(n, w, c, dossier, `pile${++compteur}`);
}
