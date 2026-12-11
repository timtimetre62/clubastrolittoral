// Traitement d'image guidé : d'une brute presque noire à l'image finale, étape par étape, sur une nébuleuse simulée.
import { entete, $ } from './commun';
import { etirer, gainEmpilement } from './formation-calc';

entete('traitement.html');
const nf = (x: number, n = 0) => x.toLocaleString('fr-FR', { maximumFractionDigits: n, minimumFractionDigits: n });
const W = 420, H = 280, N = W * H;

const app = document.createElement('main');
app.className = 'page';
document.body.append(app);
const style = document.createElement('style');
style.textContent = `
  .labo { display: grid; grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr); gap: 22px; align-items: start; }
  .ecran { position: relative; border-radius: 16px; overflow: hidden; background: #000; box-shadow: 0 0 0 1px #ffffff1a, 0 30px 70px -30px #000; }
  .ecran canvas { display: block; width: 100%; height: auto; image-rendering: auto; }
  .ecran .etiquette { position: absolute; left: 12px; top: 10px; background: #000a; padding: 3px 10px; border-radius: 8px; font-size: 13px; color: #dfe6ff; }
  .hist { width: 100%; height: 110px; display: block; border-radius: 10px; background: #02040d; margin-top: 12px; }
  .etapes-guide { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 14px; }
  .etapes-guide button { min-height: 44px; padding: 4px 12px; font-size: 14px; }
  .etapes-guide button[aria-current=true] { background: var(--accent); color: #1b1500; border-color: var(--accent); font-weight: 700; }
  .explication { font-size: 17px; min-height: 6.5em; }
  .explication b { color: #fff; }
  .reglages { display: grid; gap: 12px; }
  .reglages fieldset { border: 1px solid #ffffff1a; border-radius: 14px; padding: 10px 14px 12px; margin: 0; display: grid; gap: 8px; }
  .reglages legend { color: var(--accent); font-weight: 700; font-size: 14px; padding: 0 6px; }
  .reglages .coche { flex-direction: row; align-items: center; gap: 8px; color: var(--texte); }
  .reglages .curseur { display: grid; grid-template-columns: 110px minmax(0, 1fr) 54px; gap: 8px; align-items: center; color: var(--doux); font-size: 14px; }
  .reglages .curseur output { text-align: right; font-variant-numeric: tabular-nums; color: var(--texte); }
  .r { accent-color: #ff6b6b; } .v { accent-color: #5fd39a; } .b { accent-color: #7fb2ff; }
  @media (max-width: 950px) { .labo { grid-template-columns: minmax(0, 1fr); } }`;
document.head.append(style);

app.innerHTML = `
  <h1>Labo de traitement</h1>
  <p class="intro">Une nébuleuse photographiée avec une caméra couleur, du ciel de la côte jusqu’à l’image finale. Suivez les six étapes du guide, puis jouez librement avec les réglages. Les données sont simulées, mais chaque défaut est celui d’une vraie brute.</p>
  <div class="labo">
    <div>
      <div class="ecran"><canvas id="img" width="${W}" height="${H}"></canvas><span class="etiquette" id="etiquette">Brute</span></div>
      <canvas class="hist" id="hist" width="840" height="220" aria-label="Histogramme"></canvas>
      <div class="ligne" style="margin-top:12px"><button id="avant">Maintenir pour voir la brute</button></div>
    </div>
    <div style="display:grid;gap:18px">
      <section class="panneau">
        <h2>Le guide</h2>
        <div class="etapes-guide" id="guide"></div>
        <div class="explication" id="explication"></div>
        <div class="ligne"><button class="principal" id="suivant">Étape suivante →</button></div>
      </section>
      <section class="panneau reglages">
        <fieldset><legend>Calibration et empilement</legend>
          <label class="coche"><input type="checkbox" id="darks"> Soustraire les darks</label>
          <label class="coche"><input type="checkbox" id="flats"> Diviser par les flats</label>
          <label class="curseur">Poses<input type="range" id="poses" min="0" max="8" value="0"><output id="o-poses">1</output></label>
        </fieldset>
        <fieldset><legend>Fond de ciel</legend>
          <label class="coche"><input type="checkbox" id="gradient"> Retirer le gradient de pollution lumineuse</label>
        </fieldset>
        <fieldset><legend>Étirement de l’histogramme</legend>
          <label class="curseur">Point noir<input type="range" id="noir" min="0" max="0.3" step="0.001" value="0"><output id="o-noir"></output></label>
          <label class="curseur">Tons moyens<input type="range" id="milieu" min="0.001" max="0.5" step="0.001" value="0.5"><output id="o-milieu"></output></label>
          <label class="curseur">Point blanc<input type="range" id="blanc" min="0.2" max="1" step="0.005" value="1"><output id="o-blanc"></output></label>
          <div class="ligne"><button id="auto">Étirement automatique</button><button id="lineaire">Revenir au linéaire</button></div>
        </fieldset>
        <fieldset><legend>Couleurs</legend>
          <label class="curseur">Rouge<input class="r" type="range" id="gr" min="0.5" max="2" step="0.01" value="1"><output id="o-gr"></output></label>
          <label class="curseur">Vert<input class="v" type="range" id="gv" min="0.5" max="2" step="0.01" value="1"><output id="o-gv"></output></label>
          <label class="curseur">Bleu<input class="b" type="range" id="gb" min="0.5" max="2" step="0.01" value="1"><output id="o-gb"></output></label>
          <div class="ligne"><button id="neutre">Neutraliser le fond</button></div>
        </fieldset>
      </section>
    </div>
  </div>`;

// ---------------------------------------------------------------- Scène simulée (données linéaires)

let graine = 2024;
const r = () => ((graine = (graine * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const gauss = () => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r());

const signal = new Float32Array(N * 3), bruit = new Float32Array(N * 3), thermique = new Float32Array(N), vignette = new Float32Array(N), pollution = new Float32Array(N);
const DOMINANTE = [0.78, 1.12, 0.74]; // capteur couleur : le vert domine
const TEINTE_POLLUTION = [1, 0.72, 0.42]; // éclairage public orangé

/** Bruit de valeur lissé (deux octaves) pour la texture des nuages. */
const grille = (n: number) => Array.from({ length: (n + 2) * (n + 2) }, () => r());
const octaves = [[6, grille(6)], [14, grille(14)]] as [number, number[]][];
function texture(u: number, v: number) {
  let t = 0, a = 0.65;
  for (const [n, gr] of octaves) {
    const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), L = n + 2, at = (a1: number, b1: number) => gr[(j + b1) * L + i + a1];
    t += a * ((at(0, 0) * (1 - sx) + at(1, 0) * sx) * (1 - sy) + (at(0, 1) * (1 - sx) + at(1, 1) * sx) * sy);
    a = 0.35;
  }
  return t;
}

(function scene() {
  // Nébuleuse en émission : hydrogène rouge, cœur d'oxygène bleu-vert, bandes sombres
  const nuages: [number, number, number, number, number, number[]][] = [
    [0.5, 0.5, 0.2, 0.13, 0.09, [1, 0.28, 0.38]], [0.4, 0.42, 0.1, 0.08, 0.07, [1, 0.3, 0.4]], [0.62, 0.58, 0.12, 0.09, 0.06, [1, 0.25, 0.35]],
    [0.52, 0.48, 0.06, 0.05, 0.08, [0.35, 0.8, 1]], [0.3, 0.65, 0.09, 0.12, 0.035, [1, 0.3, 0.45]],
  ];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x / W, v = y / H, i = y * W + x;
    let R = 0, G = 0, B = 0;
    for (const [cx, cy, sx, sy, a, c] of nuages) {
      const d = ((u - cx) / sx) ** 2 + ((v - cy) / sy) ** 2;
      const f = 1.8 * a * Math.exp(-d / 2) * (0.35 + 1.1 * texture(u, v));
      R += f * c[0]; G += f * c[1]; B += f * c[2];
    }
    const sombre = 1 - 0.7 * Math.exp(-(((u - 0.47 - 0.15 * (v - 0.5)) / 0.025) ** 2)) * Math.exp(-(((v - 0.52) / 0.18) ** 2));
    signal[i * 3] = R * sombre; signal[i * 3 + 1] = G * sombre; signal[i * 3 + 2] = B * sombre;
    // Vignetage et deux « donuts » de poussière
    const rr = Math.hypot(u - 0.5, (v - 0.5) * (H / W)) / 0.6;
    let vg = 1 - 0.45 * rr * rr;
    for (const [dx, dy, dr] of [[0.22, 0.3, 0.035], [0.74, 0.72, 0.028]]) {
      const dd = Math.hypot(u - dx, (v - dy) * (H / W));
      if (dd < dr) vg *= dd > dr * 0.45 ? 0.86 : 0.93;
    }
    vignette[i] = vg;
    pollution[i] = 0.05 + 0.07 * (1 - v) + 0.03 * u;
    thermique[i] = 0.012;
    for (let c = 0; c < 3; c++) bruit[i * 3 + c] = gauss();
  }
  // Étoiles : beaucoup de faibles, quelques brillantes, couleurs variées
  for (let k = 0; k < 420; k++) {
    const x0 = r() * W, y0 = r() * H, m = r() ** 10 * 1.5 + 0.004, ci = r();
    const col = ci < 0.2 ? [0.75, 0.85, 1] : ci > 0.8 ? [1, 0.8, 0.55] : [1, 0.95, 0.88];
    const s = 0.7 + Math.sqrt(m) * 0.7;
    for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) {
      const x = Math.round(x0) + dx, y = Math.round(y0) + dy;
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const f = m * Math.exp(-((x - x0) ** 2 + (y - y0) ** 2) / (2 * s * s)), i = y * W + x;
      for (let c = 0; c < 3; c++) signal[i * 3 + c] += f * col[c];
    }
  }
  // Pixels chauds
  for (let k = 0; k < 260; k++) thermique[Math.floor(r() * N)] += 0.3 + r() * 0.7;
})();

// ---------------------------------------------------------------- Réglages et rendu

interface Reglages { darks: boolean; flats: boolean; poses: number; gradient: boolean; noir: number; milieu: number; blanc: number; gains: number[] }
const etat: Reglages = { darks: false, flats: false, poses: 1, gradient: false, noir: 0, milieu: 0.5, blanc: 1, gains: [1, 1, 1] };
let autoEtirement = false;
const lineaire = new Float32Array(N * 3);
const SIGMA = 0.028;
const EXPOSITION = 0.22; // une brute réelle n'occupe que le bas de la dynamique
const FOND = 0.02; // lueur du ciel naturelle, que le retrait du gradient laisse en place

function calculerLineaire(e: Reglages) {
  const k = SIGMA / gainEmpilement(e.poses);
  for (let i = 0; i < N; i++) {
    const vg = e.flats ? 1 : vignette[i];
    for (let c = 0; c < 3; c++) {
      let v = (signal[i * 3 + c] + FOND + (e.gradient ? 0 : pollution[i] * TEINTE_POLLUTION[c])) * DOMINANTE[c] * vg;
      if (!e.darks) v += thermique[i];
      v += bruit[i * 3 + c] * k * Math.sqrt(0.4 + v) * (e.flats ? 1 / vignette[i] : 1);
      lineaire[i * 3 + c] = v * e.gains[c] * EXPOSITION;
    }
  }
}

/** Fond de ciel : médiane et dispersion de chaque couche, pour l'étirement et la neutralisation automatiques. */
function statistiques() {
  const pas = 7, ech: number[][] = [[], [], []];
  for (let i = 0; i < N; i += pas) for (let c = 0; c < 3; c++) ech[c].push(lineaire[i * 3 + c]);
  return ech.map((t) => {
    t.sort((a, b) => a - b);
    const med = t[t.length >> 1];
    const ecarts = t.map((x) => Math.abs(x - med)).sort((a, b) => a - b);
    return { med, mad: ecarts[ecarts.length >> 1] * 1.4826 };
  });
}

function etirementAuto() {
  const s = statistiques();
  const med = (s[0].med + s[1].med + s[2].med) / 3, mad = (s[0].mad + s[1].mad + s[2].mad) / 3;
  const noir = Math.max(0, med - 2.8 * mad);
  const x0 = Math.min(0.99, Math.max(1e-4, (med - noir) / (1 - noir))), t = 0.14;
  etat.noir = noir; etat.blanc = 1;
  etat.milieu = Math.min(0.5, Math.max(0.001, (x0 * (t - 1)) / (2 * t * x0 - t - x0)));
}

const img = $<HTMLCanvasElement>('#img'), g = img.getContext('2d')!, donnees = g.createImageData(W, H);
const histo = [new Uint32Array(256), new Uint32Array(256), new Uint32Array(256)];

function rendre(montrerBrute = false) {
  const e: Reglages = montrerBrute ? { darks: false, flats: false, poses: 1, gradient: false, noir: etat.noir, milieu: etat.milieu, blanc: etat.blanc, gains: [1, 1, 1] } : etat;
  calculerLineaire(e);
  if (autoEtirement && !montrerBrute) etirementAuto();
  histo.forEach((h) => h.fill(0));
  const d = donnees.data;
  for (let i = 0; i < N; i++) for (let c = 0; c < 3; c++) {
    const v = Math.round(etirer(lineaire[i * 3 + c], etat.noir, etat.milieu, etat.blanc) * 255);
    d[i * 4 + c] = v; histo[c][v]++;
  }
  for (let i = 0; i < N; i++) d[i * 4 + 3] = 255;
  g.putImageData(donnees, 0, 0);
  $('#etiquette').textContent = montrerBrute ? 'Brute' : etiquette();
  dessinerHisto();
  synchroniser();
}

function etiquette() {
  const morceaux = [`${etat.poses} pose${etat.poses > 1 ? 's' : ''}`];
  if (etat.darks || etat.flats) morceaux.push('calibrée');
  if (etat.gradient) morceaux.push('fond corrigé');
  if (etat.milieu < 0.49 || etat.noir > 0) morceaux.push('étirée');
  return morceaux.join(' · ');
}

function dessinerHisto() {
  const cv = $<HTMLCanvasElement>('#hist'), h = cv.getContext('2d')!, w = cv.width, ht = cv.height;
  h.fillStyle = '#02040d'; h.fillRect(0, 0, w, ht);
  const max = Math.max(...histo.flatMap((t) => Array.from(t).slice(1, 255)));
  h.globalCompositeOperation = 'lighter';
  ['#ff5a5a', '#4fd08a', '#5a8cff'].forEach((col, c) => {
    h.fillStyle = col + 'aa'; h.beginPath(); h.moveTo(0, ht);
    for (let k = 0; k < 256; k++) h.lineTo((k / 255) * w, ht - (Math.sqrt(histo[c][k] / max)) * (ht - 8));
    h.lineTo(w, ht); h.fill();
  });
  h.globalCompositeOperation = 'source-over';
  h.fillStyle = '#a3b0d8'; h.font = '20px system-ui';
  h.fillText('Histogramme de l’image affichée : sombre à gauche, clair à droite', 14, 28);
}

function synchroniser() {
  const val = (id: string, v: number | boolean) => { const el = $<HTMLInputElement>(`#${id}`); if (typeof v === 'boolean') el.checked = v; else el.value = String(v); };
  val('darks', etat.darks); val('flats', etat.flats); val('gradient', etat.gradient);
  val('poses', Math.log2(etat.poses)); val('noir', etat.noir); val('milieu', etat.milieu); val('blanc', etat.blanc);
  val('gr', etat.gains[0]); val('gv', etat.gains[1]); val('gb', etat.gains[2]);
  $('#o-poses').textContent = String(etat.poses);
  $('#o-noir').textContent = nf(etat.noir, 3); $('#o-milieu').textContent = nf(etat.milieu, 3); $('#o-blanc').textContent = nf(etat.blanc, 2);
  $('#o-gr').textContent = nf(etat.gains[0], 2); $('#o-gv').textContent = nf(etat.gains[1], 2); $('#o-gb').textContent = nf(etat.gains[2], 2);
}

function neutraliser() {
  // Rend le fond gris neutre en égalisant les médianes des trois couches (référence : le vert).
  const avant = [...etat.gains];
  calculerLineaire(etat);
  const s = statistiques();
  etat.gains = [0, 1, 2].map((c) => Math.min(2, Math.max(0.5, (avant[c] * s[1].med) / Math.max(1e-6, s[c].med))));
  // Le vert garde son gain : on ne fait que ramener rouge et bleu à son niveau.
  etat.gains[1] = avant[1];
}

// ---------------------------------------------------------------- Guide

const ETAPES: { titre: string; texte: string; faire: () => void }[] = [
  { titre: '1. La brute', texte: 'Voici une pose de 2 minutes, telle que la caméra l’enregistre. Elle paraît presque noire : les données sont <b>linéaires</b>, la nébuleuse n’occupe que les premiers pour cent de la dynamique. L’histogramme est collé à gauche. Rien n’est raté : il faut l’étirer.',
    faire: () => { Object.assign(etat, { darks: false, flats: false, poses: 1, gradient: false, noir: 0, milieu: 0.5, blanc: 1, gains: [1, 1, 1] }); autoEtirement = false; } },
  { titre: '2. Premier étirement', texte: 'Un étirement automatique révèle tout… y compris les défauts : <b>bruit</b> granuleux, <b>pixels chauds</b>, <b>vignetage</b> (coins sombres), deux <b>ombres de poussières</b>, un <b>dégradé orangé</b> de pollution lumineuse et une <b>dominante verte</b> du capteur couleur.',
    faire: () => { autoEtirement = true; } },
  { titre: '3. Calibration', texte: 'Les <b>darks</b> retirent les pixels chauds et le signal thermique. Les <b>flats</b> corrigent le vignetage et effacent les ombres de poussières. Regardez les coins et les deux anneaux disparaître.',
    faire: () => { etat.darks = true; etat.flats = true; autoEtirement = true; } },
  { titre: '4. Empilement', texte: '64 poses de 2 minutes, soit un peu plus de 2 heures : le bruit est divisé par <b>√64 = 8</b>. Les extensions faibles de la nébuleuse sortent enfin du fond. Faites varier le curseur « Poses » pour comparer.',
    faire: () => { etat.poses = 64; autoEtirement = true; } },
  { titre: '5. Retrait du gradient', texte: 'Le logiciel modélise le fond de ciel (Siril : « Extraction du gradient ») et le soustrait. Le dégradé orangé de l’éclairage public disparaît, le fond devient uniforme.',
    faire: () => { etat.gradient = true; autoEtirement = true; } },
  { titre: '6. Couleurs', texte: 'Dernière étape : <b>neutraliser le fond</b> pour qu’il soit gris, ce qui corrige la dominante verte du capteur. Le rouge de l’hydrogène et le bleu-vert de l’oxygène apparaissent. Ajustez ensuite l’étirement à votre goût, sans brûler les étoiles.',
    faire: () => { autoEtirement = true; rendre(); neutraliser(); autoEtirement = true; } },
];
let etape = 0;
$('#guide').innerHTML = ETAPES.map((e, i) => `<button data-e="${i}">${e.titre}</button>`).join('');
function allerA(i: number) {
  etape = i;
  ETAPES[i].faire();
  $('#explication').innerHTML = ETAPES[i].texte;
  document.querySelectorAll('[data-e]').forEach((b, k) => b.setAttribute('aria-current', String(k === i)));
  $<HTMLButtonElement>('#suivant').textContent = i < ETAPES.length - 1 ? 'Étape suivante →' : 'Recommencer';
  rendre();
}
document.querySelectorAll<HTMLButtonElement>('[data-e]').forEach((b) => b.addEventListener('click', () => allerA(Number(b.dataset.e))));
$('#suivant').addEventListener('click', () => allerA(etape < ETAPES.length - 1 ? etape + 1 : 0));

// ---------------------------------------------------------------- Réglages libres

const coche = (id: keyof Reglages) => $(`#${id}`).addEventListener('input', (e) => { (etat as unknown as Record<string, boolean>)[id] = (e.target as HTMLInputElement).checked; rendre(); });
coche('darks'); coche('flats'); coche('gradient');
$('#poses').addEventListener('input', (e) => { etat.poses = 2 ** Number((e.target as HTMLInputElement).value); rendre(); });
for (const id of ['noir', 'milieu', 'blanc'] as const) $(`#${id}`).addEventListener('input', (e) => { autoEtirement = false; etat[id] = Number((e.target as HTMLInputElement).value); rendre(); });
(['gr', 'gv', 'gb'] as const).forEach((id, c) => $(`#${id}`).addEventListener('input', (e) => { etat.gains[c] = Number((e.target as HTMLInputElement).value); rendre(); }));
$('#auto').addEventListener('click', () => { autoEtirement = true; rendre(); });
$('#lineaire').addEventListener('click', () => { autoEtirement = false; Object.assign(etat, { noir: 0, milieu: 0.5, blanc: 1 }); rendre(); });
$('#neutre').addEventListener('click', () => { neutraliser(); rendre(); });
const avant = $('#avant');
const montrer = (v: boolean) => (e: Event) => { e.preventDefault(); rendre(v); };
avant.addEventListener('pointerdown', montrer(true));
['pointerup', 'pointerleave', 'pointercancel'].forEach((t) => avant.addEventListener(t, montrer(false)));

allerA(0);
