// Atelier : collimation d'un Newton et mise au point au masque de Bahtinov, pour apprendre les gestes avant la nuit.
import { entete, $, lire, ecrire } from './commun';
import { VIS_120, erreurCollimation, zoneCritique } from './formation-calc';

entete('atelier.html');
const nf = (x: number, n = 0) => x.toLocaleString('fr-FR', { maximumFractionDigits: n, minimumFractionDigits: n });
const mouvement = !matchMedia('(prefers-reduced-motion: reduce)').matches;

const app = document.createElement('main');
app.className = 'page';
document.body.append(app);
const style = document.createElement('style');
style.textContent = `
  .onglets { display: flex; gap: 6px; flex-wrap: wrap; margin: 6px 0 18px; }
  .onglets button[aria-selected=true] { background: var(--accent); color: #1b1500; border-color: var(--accent); font-weight: 700; }
  .atelier { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); gap: 22px; align-items: start; }
  .rond { position: relative; aspect-ratio: 1; border-radius: 50%; overflow: hidden; background: #000; max-width: 600px; width: 100%; margin: 0 auto;
    box-shadow: 0 0 0 10px #15192c, 0 0 0 12px #2a3670, 0 40px 90px -30px #000; }
  .carre { position: relative; aspect-ratio: 1; border-radius: 18px; overflow: hidden; background: #000; max-width: 600px; width: 100%; margin: 0 auto; box-shadow: 0 0 0 1px #ffffff1a, 0 40px 90px -30px #000; }
  .rond canvas, .carre canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
  .vis-groupe { display: grid; gap: 8px; margin: 12px 0; }
  .vis-groupe .une { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; gap: 8px; align-items: center; }
  .vis-groupe .une span { color: var(--doux); }
  .vis-groupe button { min-width: 56px; justify-content: center; font-size: 18px; }
  .etape { display: flex; gap: 10px; align-items: baseline; }
  .etape b.num { flex: none; width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center; background: var(--accent); color: #1b1500; font-size: 14px; }
  .resultat { border-radius: 16px; padding: 16px 18px; margin-top: 14px; }
  .resultat.ok { background: linear-gradient(120deg, #135c3c, #0b2a2a); } .resultat.moyen { background: linear-gradient(120deg, #5c4a13, #2a200b); } .resultat.ko { background: linear-gradient(120deg, #5c1e1e, #2a0b0b); }
  .resultat b.gros { font-size: 30px; display: block; line-height: 1.1; }
  .mini { width: 150px; height: 150px; border-radius: 12px; background: #000; display: block; box-shadow: 0 0 0 1px #ffffff1a; }
  .test-etoile { display: flex; gap: 14px; align-items: center; margin-top: 14px; }
  .mise-au-point { display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; margin: 14px 0 6px; }
  .mise-au-point button { min-width: 62px; justify-content: center; font-size: 18px; }
  @media (max-width: 900px) { .atelier { grid-template-columns: minmax(0, 1fr); } }`;
document.head.append(style);

app.innerHTML = `
  <h1>Atelier des réglages</h1>
  <p class="intro">Les deux gestes qui font la différence entre une image molle et une image piquée, à apprendre ici avant de les faire de nuit, sur le terrain.</p>
  <div class="onglets" role="tablist"><button role="tab" data-o="colli" aria-selected="true">Collimation d’un Newton</button><button role="tab" data-o="bahti" aria-selected="false">Mise au point au masque de Bahtinov</button></div>
  <section id="colli">
    <div class="atelier">
      <div><div class="rond"><canvas id="cv-colli"></canvas></div><p class="note" style="text-align:center">Vue à travers un bouchon de collimation, dans le porte-oculaire.</p></div>
      <div style="display:grid;gap:18px">
        <section class="panneau">
          <h2>Réglez le télescope</h2>
          <p class="etape"><b class="num">1</b><span><b>Le secondaire d’abord</b> : ses trois petites vis centrent le reflet du miroir primaire (avec ses trois pinces) dans le contour du miroir secondaire.</span></p>
          <div class="vis-groupe" id="vis-sec"></div>
          <p class="etape"><b class="num">2</b><span><b>Le primaire ensuite</b> : ses trois grosses molettes, à l’arrière du tube, amènent le point sombre du bouchon au centre de la pastille du primaire.</span></p>
          <div class="vis-groupe" id="vis-pri"></div>
          <div class="ligne"><button class="principal" id="valider-colli">Vérifier ma collimation</button><button id="nouveau-colli">Nouveau télescope déréglé</button></div>
          <div id="res-colli"></div>
          <div class="test-etoile"><canvas class="mini" id="cv-etoile" width="150" height="150"></canvas><p class="note" style="margin:0">Le test sur étoile : une étoile légèrement défocalisée montre l’ombre du secondaire. Elle doit être bien au centre du disque.</p></div>
        </section>
      </div>
    </div>
  </section>
  <section id="bahti" hidden>
    <div class="atelier">
      <div><div class="carre"><canvas id="cv-bahti"></canvas></div><p class="note" style="text-align:center">Image d’une étoile brillante sur l’écran de la caméra, masque de Bahtinov en place.</p></div>
      <div style="display:grid;gap:18px">
        <section class="panneau">
          <h2>Faites la mise au point</h2>
          <p>Le masque transforme l’étoile en trois aigrettes. La mise au point est parfaite quand l’<b>aigrette du milieu</b> passe exactement par le <b>centre du X</b> formé par les deux autres.</p>
          <div class="ligne"><label>Instrument<select id="fd"><option value="4">Newton F/4</option><option value="5" selected>Newton F/5</option><option value="7">Lunette F/7</option><option value="10">Schmidt-Cassegrain F/10</option></select></label>
            <label style="flex-direction:row;align-items:center;gap:8px;color:var(--texte)"><input type="checkbox" id="turbu" checked> Turbulence</label></div>
          <div class="mise-au-point" role="group" aria-label="Molette de mise au point">
            <button data-f="-100" aria-label="Rentrer beaucoup">«</button><button data-f="-10" aria-label="Rentrer un peu">‹</button><button data-f="10" aria-label="Sortir un peu">›</button><button data-f="100" aria-label="Sortir beaucoup">»</button>
          </div>
          <p class="note" style="text-align:center;margin:0">Au clavier : flèches gauche et droite (Maj pour aller vite). La molette de la souris marche aussi sur l’image.</p>
          <div class="ligne" style="justify-content:center;margin-top:12px"><button class="principal" id="valider-bahti">Valider la mise au point</button><button id="nouveau-bahti">Recommencer</button></div>
          <div id="res-bahti"></div>
        </section>
        <section class="panneau">
          <h2>Quelle précision faut-il ?</h2>
          <p id="zone" style="margin:0"></p>
        </section>
      </div>
    </div>
  </section>`;

// ---------------------------------------------------------------- Onglets

document.querySelectorAll<HTMLButtonElement>('[data-o]').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('[data-o]').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
  $('#colli').hidden = b.dataset.o !== 'colli'; $('#bahti').hidden = b.dataset.o !== 'bahti';
  dessinerColli(); dessinerBahti();
}));

function preparer(cv: HTMLCanvasElement) {
  const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
  if (!r.width) return null;
  cv.width = r.width * dpr; cv.height = r.height * dpr;
  const g = cv.getContext('2d')!;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { g, W: r.width };
}

// ---------------------------------------------------------------- Collimation

type V = { x: number; y: number };
let sec: V = { x: 0, y: 0 }, pri: V = { x: 0, y: 0 }, colliFini = false;
const PAS = 0.012;

function nouvelleColli() {
  const alea = (min: number, max: number) => { const a = Math.random() * 2 * Math.PI, r = min + Math.random() * (max - min); return { x: r * Math.cos(a), y: r * Math.sin(a) }; };
  sec = alea(0.05, 0.11); pri = alea(0.06, 0.13); colliFini = false;
  $('#res-colli').innerHTML = '';
  dessinerColli();
}

function visHTML(prefixe: string, noms: string[]) {
  return noms.map((n, i) => `<div class="une"><span>${n}</span><button data-vis="${prefixe},${i},-1" aria-label="${n} : dévisser">↺</button><button data-vis="${prefixe},${i},1" aria-label="${n} : visser">↻</button></div>`).join('');
}
$('#vis-sec').innerHTML = visHTML('s', ['Vis du haut', 'Vis de gauche', 'Vis de droite']);
$('#vis-pri').innerHTML = visHTML('p', ['Molette A', 'Molette B', 'Molette C']);
document.querySelectorAll<HTMLButtonElement>('[data-vis]').forEach((b) => b.addEventListener('click', () => {
  if (colliFini) return;
  const [q, i, s] = b.dataset.vis!.split(','), v = VIS_120[Number(i)], k = Number(s) * PAS;
  if (q === 's') sec = { x: sec.x + v.x * k, y: sec.y + v.y * k };
  else pri = { x: pri.x + v.x * k, y: pri.y + v.y * k };
  dessinerColli();
}));

function dessinerColli() {
  const p = preparer($<HTMLCanvasElement>('#cv-colli'));
  if (!p) return;
  const { g, W } = p, c = W / 2, R = c;
  // Intérieur du porte-oculaire
  g.fillStyle = '#0c0d12'; g.fillRect(0, 0, W, W);
  const tube = g.createRadialGradient(c, c, R * 0.6, c, c, R);
  tube.addColorStop(0, '#1d2030'); tube.addColorStop(1, '#050508');
  g.fillStyle = tube; g.beginPath(); g.arc(c, c, R * 0.97, 0, 2 * Math.PI); g.fill();
  // Contour du secondaire (porté par son support)
  const Rs = R * 0.66, Rp = R * 0.6;
  g.fillStyle = '#3a3e4c'; g.beginPath(); g.arc(c, c, Rs + 6, 0, 2 * Math.PI); g.fill();
  g.save(); g.beginPath(); g.arc(c, c, Rs, 0, 2 * Math.PI); g.clip();
  g.fillStyle = '#151824'; g.fillRect(0, 0, W, W);
  // Reflet du primaire, déplacé par l'inclinaison du secondaire
  const px = c + sec.x * R * 2.2, py = c + sec.y * R * 2.2;
  const prim = g.createRadialGradient(px, py, 0, px, py, Rp);
  prim.addColorStop(0, '#9aa3b8'); prim.addColorStop(0.8, '#6c7389'); prim.addColorStop(1, '#4a5064');
  g.fillStyle = prim; g.beginPath(); g.arc(px, py, Rp, 0, 2 * Math.PI); g.fill();
  // Les trois pinces du primaire
  g.fillStyle = '#20232e';
  for (const a of [90, 210, 330]) {
    const t = (a * Math.PI) / 180;
    g.save(); g.translate(px + Math.cos(t) * Rp, py - Math.sin(t) * Rp); g.rotate(-t + Math.PI / 2);
    g.fillRect(-R * 0.05, -R * 0.02, R * 0.1, R * 0.07); g.restore();
  }
  // Reflet du secondaire et de l'araignée, déplacé par l'inclinaison du primaire
  const sx = px + pri.x * R * 2.4, sy = py + pri.y * R * 2.4;
  g.save(); g.beginPath(); g.arc(px, py, Rp, 0, 2 * Math.PI); g.clip();
  g.strokeStyle = '#141720'; g.lineWidth = Math.max(2, R * 0.018);
  for (let k = 0; k < 4; k++) { const t = (k * Math.PI) / 2 + Math.PI / 4; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + Math.cos(t) * R * 2, sy + Math.sin(t) * R * 2); g.stroke(); }
  g.restore();
  g.fillStyle = '#0d0f16'; g.beginPath(); g.arc(sx, sy, R * 0.24, 0, 2 * Math.PI); g.fill();
  // Reflet du bouchon : point sombre entouré d'un anneau clair
  g.fillStyle = '#b8bfd0'; g.beginPath(); g.arc(sx, sy, R * 0.055, 0, 2 * Math.PI); g.fill();
  g.fillStyle = '#000'; g.beginPath(); g.arc(sx, sy, R * 0.03, 0, 2 * Math.PI); g.fill();
  // Pastille au centre du primaire
  g.strokeStyle = '#fff'; g.lineWidth = R * 0.022; g.beginPath(); g.arc(px, py, R * 0.085, 0, 2 * Math.PI); g.stroke();
  g.restore();
  // Bord du secondaire
  g.strokeStyle = '#c9cfdd'; g.lineWidth = 2; g.beginPath(); g.arc(c, c, Rs, 0, 2 * Math.PI); g.stroke();
  // Vignetage
  const v = g.createRadialGradient(c, c, R * 0.75, c, c, R);
  v.addColorStop(0, '#0000'); v.addColorStop(1, '#000d');
  g.fillStyle = v; g.fillRect(0, 0, W, W);
  dessinerEtoileTest();
}

function dessinerEtoileTest() {
  const cv = $<HTMLCanvasElement>('#cv-etoile'), g = cv.getContext('2d')!, W = cv.width, c = W / 2;
  g.fillStyle = '#000'; g.fillRect(0, 0, W, W);
  const ex = (pri.x * 2 + sec.x * 0.8) * 120, ey = (pri.y * 2 + sec.y * 0.8) * 120;
  const halo = g.createRadialGradient(c, c, 0, c, c, 46);
  halo.addColorStop(0, '#fff6e8'); halo.addColorStop(0.85, '#ffe7c0'); halo.addColorStop(1, '#ffe7c000');
  g.fillStyle = halo; g.beginPath(); g.arc(c, c, 46, 0, 2 * Math.PI); g.fill();
  for (let k = 1; k < 5; k++) { g.strokeStyle = '#00000022'; g.beginPath(); g.arc(c, c, 46 - k * 8, 0, 2 * Math.PI); g.stroke(); }
  g.fillStyle = '#000'; g.beginPath(); g.arc(c + ex, c + ey, 15, 0, 2 * Math.PI); g.fill();
}

$('#valider-colli').addEventListener('click', () => {
  colliFini = true;
  const e = erreurCollimation(sec, pri), es = Math.hypot(sec.x, sec.y), ep = Math.hypot(pri.x, pri.y);
  const cls = e < 0.02 ? 'ok' : e < 0.05 ? 'moyen' : 'ko';
  const conseil = es > ep && es > 0.012 ? 'Le reflet du primaire n’est pas encore centré : reprenez les vis du secondaire.' : ep > 0.012 ? 'Le point du bouchon n’est pas encore dans la pastille : reprenez les molettes du primaire.' : 'Les deux miroirs sont bien alignés.';
  if (cls === 'ok') ecrire('collimationReussie', (lire<number>('collimationReussie', 0)) + 1);
  $('#res-colli').innerHTML = `<div class="resultat ${cls}"><b class="gros">${cls === 'ok' ? 'Collimation parfaite' : cls === 'moyen' ? 'Presque' : 'Encore déréglé'}</b><p style="margin:6px 0 0">${conseil} ${cls === 'ok' ? 'Les images planétaires seront piquées.' : 'Un Newton mal collimaté donne des étoiles en virgule et des planètes molles.'}</p></div>`;
});
$('#nouveau-colli').addEventListener('click', nouvelleColli);

// ---------------------------------------------------------------- Bahtinov

let defocus = 0, bahtiFini = false;
const ANGLE = (18 * Math.PI) / 180;

function nouveauBahti() {
  defocus = (Math.random() < 0.5 ? -1 : 1) * (350 + Math.random() * 600);
  bahtiFini = false;
  $('#res-bahti').innerHTML = '';
  majZone();
}

function majZone() {
  const fd = Number($<HTMLSelectElement>('#fd').value), z = zoneCritique(fd);
  $('#zone').innerHTML = `À F/${fd}, la zone de mise au point critique fait environ <b>±${nf(z / 2, 0)} µm</b> autour du point idéal (${nf(z, 0)} µm en tout). C’est l’épaisseur d’un cheveu ou moins : impossible à l’œil, facile au masque. Plus l’instrument est ouvert (F/D petit), plus la tolérance est serrée : elle varie comme le carré du rapport F/D. La température qui baisse dans la nuit fait aussi bouger la mise au point : on la vérifie toutes les heures.`;
}

function dessinerBahti(t = 0) {
  const p = preparer($<HTMLCanvasElement>('#cv-bahti'));
  if (!p) return;
  const { g, W } = p, c = W / 2;
  const fd = Number($<HTMLSelectElement>('#fd').value);
  const agite = ($<HTMLInputElement>('#turbu')).checked && mouvement;
  const jx = agite ? Math.sin(t / 97) * 1.2 + Math.sin(t / 41) * 0.8 : 0, jy = agite ? Math.cos(t / 83) * 1.2 + Math.sin(t / 37) * 0.7 : 0;
  const x0 = c + jx, y0 = c + jy;
  g.fillStyle = '#000'; g.fillRect(0, 0, W, W);
  // Fond de ciel granuleux
  g.fillStyle = '#ffffff08';
  for (let i = 0; i < 300; i++) g.fillRect((i * 7919) % W, (i * 104729) % W, 1, 1);
  const decal = (defocus / fd) * 0.32 * (W / 600) + (agite ? Math.sin(t / 53) * 0.8 : 0);
  const long = W * 0.48;
  const aigrette = (angle: number, dy: number, lum: number) => {
    g.save(); g.translate(x0, y0); g.rotate(angle);
    const grad = g.createLinearGradient(-long, 0, long, 0);
    grad.addColorStop(0, '#fff0'); grad.addColorStop(0.42, `rgba(255,255,255,${lum})`); grad.addColorStop(0.5, '#fff'); grad.addColorStop(0.58, `rgba(255,255,255,${lum})`); grad.addColorStop(1, '#fff0');
    g.strokeStyle = grad;
    for (const [lw, a] of [[9, 0.12], [4, 0.35], [1.6, 1]] as [number, number][]) { g.globalAlpha = a; g.lineWidth = lw; g.beginPath(); g.moveTo(-long, dy); g.lineTo(long, dy); g.stroke(); }
    g.restore(); g.globalAlpha = 1;
  };
  aigrette(ANGLE, 0, 0.55); aigrette(-ANGLE, 0, 0.55); aigrette(0, decal, 0.7);
  // L'étoile, d'autant plus étalée qu'on est loin de la mise au point
  const r = 5 + Math.abs(defocus) * 0.022 * (5 / fd) * (W / 600);
  const h = g.createRadialGradient(x0, y0, 0, x0, y0, r * 2.2);
  h.addColorStop(0, '#fff'); h.addColorStop(0.35, '#fff'); h.addColorStop(0.6, '#e8eeffaa'); h.addColorStop(1, '#e8eeff00');
  g.fillStyle = h; g.beginPath(); g.arc(x0, y0, r * 2.2, 0, 2 * Math.PI); g.fill();
}

function tourner(dx: number) {
  if (bahtiFini) return;
  defocus += dx;
  if (!mouvement) dessinerBahti();
}
document.querySelectorAll<HTMLButtonElement>('[data-f]').forEach((b) => b.addEventListener('click', () => tourner(Number(b.dataset.f))));
$('#cv-bahti').addEventListener('wheel', (e) => { e.preventDefault(); tourner(Math.sign((e as WheelEvent).deltaY) * 10); }, { passive: false });
addEventListener('keydown', (e) => {
  if ($('#bahti').hidden || (e.target as HTMLElement).closest('input, select')) return;
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); tourner((e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 100 : 10)); }
});
$('#fd').addEventListener('input', () => { majZone(); dessinerBahti(); });
$('#turbu').addEventListener('input', () => dessinerBahti());
$('#valider-bahti').addEventListener('click', () => {
  bahtiFini = true;
  const fd = Number($<HTMLSelectElement>('#fd').value), z = zoneCritique(fd) / 2, e = Math.abs(defocus);
  const cls = e <= z ? 'ok' : e <= z * 3 ? 'moyen' : 'ko';
  $('#res-bahti').innerHTML = `<div class="resultat ${cls}"><small>Écart au point idéal</small><b class="gros">${nf(e, 0)} µm</b>
    <p style="margin:6px 0 0">${cls === 'ok' ? `Dans la zone critique (±${nf(z, 0)} µm) : étoiles les plus fines possibles.` : cls === 'moyen' ? `Proche, mais hors de la zone critique (±${nf(z, 0)} µm) : les étoiles seront un peu gonflées.` : 'Trop loin : l’aigrette du milieu n’était pas centrée dans le X.'}
    ${defocus > 0 ? 'Le porte-oculaire était trop sorti.' : defocus < 0 ? 'Le porte-oculaire était trop rentré.' : ''}</p></div>`;
});
$('#nouveau-bahti').addEventListener('click', nouveauBahti);

// ---------------------------------------------------------------- Démarrage

nouvelleColli();
nouveauBahti();
if (mouvement) {
  const boucle = (t: number) => { if (!$('#bahti').hidden) dessinerBahti(t); requestAnimationFrame(boucle); };
  requestAnimationFrame(boucle);
}
addEventListener('resize', () => { dessinerColli(); dessinerBahti(); });
