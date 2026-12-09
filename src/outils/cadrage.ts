// Simulateur de cadrage : un objet du ciel vu par chaque couple télescope + caméra du club.
import { entete, esc, $, lire, ecrire } from './commun';
import { chargerDso, titreDso, designation, NOMS_FAMILLES, type Dso } from '../dso';
import { INSTRUMENTS_CLUB, CAMERAS_CLUB, SELECTION } from '../soiree';
import { champCapteur, verdictCadrage, avisEchantillonnage, melangeur } from './calculs';
import { DEG } from '../astro';

entete('cadrage.html');
const app = document.createElement('main');
app.className = 'page';
document.body.append(app);
const style = document.createElement('style');
style.textContent = `
  .cmd-cadrage { display: grid; grid-template-columns: minmax(0, 2fr) repeat(2, minmax(0, 1fr)); gap: 12px; align-items: end; margin-bottom: 8px; }
  .cmd-cadrage input[type=search], .cmd-cadrage select { width: 100%; }
  .info-objet { color: var(--doux); margin: 8px 0 18px; }
  .cases { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 14px; }
  .case { background: var(--fond2); border: 1px solid var(--bord); border-radius: 14px; overflow: hidden; display: flex; flex-direction: column; }
  .case canvas { width: 100%; display: block; background: #01020a; }
  .case div { padding: 10px 12px 12px; display: grid; gap: 2px; }
  .case b { font-size: 16px; }
  .case small { color: var(--doux); font-size: 13px; }
  .verdict { font-size: 13px; font-weight: 700; justify-self: start; padding: 2px 10px; border-radius: 99px; margin-top: 4px; }
  .verdict.bon { background: #5fd39a; color: #06210f; } .verdict.grand { background: #ffd166; color: #2a1d00; }
  .verdict.trop { background: #ff6b6b; color: #2a0505; } .verdict.petit { background: #2a3670; color: var(--texte); }
  .case.meilleur { border-color: var(--accent); box-shadow: 0 0 0 2px #ffd16655; }
  label.case-lune { flex-direction: row; align-items: center; gap: 8px; color: var(--texte); }
  label.case-lune input { width: 20px; height: 20px; accent-color: var(--accent); }
  @media (max-width: 760px) { .cmd-cadrage { grid-template-columns: minmax(0, 1fr); } }`;
document.head.append(style);

const r = lire('cadrage', { objet: 'M 42', camera: 'tous', reducteur: false, lune: false });
app.innerHTML = `
  <h1>Simulateur de cadrage</h1>
  <p class="intro">Choisissez un objet : voici comment il apparaîtrait avec chaque télescope et chaque caméra du club, à la bonne échelle.
    Le cadre doré désigne le meilleur choix.</p>
  <div class="cmd-cadrage">
    <label>Objet <input type="search" id="objet" list="liste-objets" value="${esc(r.objet)}" placeholder="M 42, NGC 7000, Pléiades…" /></label>
    <label>Caméra <select id="camera"><option value="tous">Toutes les caméras du ciel profond</option>${CAMERAS_CLUB.map((c) => `<option value="${c.id}">${esc(c.nom)}</option>`).join('')}</select></label>
    <div><label class="case-lune"><input type="checkbox" id="reducteur" ${r.reducteur ? 'checked' : ''}/> Réducteur 0,8×</label>
      <label class="case-lune"><input type="checkbox" id="lune" ${r.lune ? 'checked' : ''}/> Montrer la pleine Lune à la même échelle</label></div>
  </div>
  <datalist id="liste-objets"></datalist>
  <p class="info-objet" id="info">Chargement du catalogue…</p>
  <div class="cases" id="cases"></div>
  <p class="note">Objets dessinés d’après leur taille, leur forme et leur orientation dans le catalogue ; l’aspect réel en photo dépend du temps de pose.
    Fond d’étoiles faibles illustratif.</p>`;
$<HTMLSelectElement>('#camera').value = r.camera;

let objets: Dso[] = [];
const parNom = new Map<string, number>();

/** Dessine l'objet au centre d'un champ de `lw` × `lh` minutes d'arc. */
function dessiner(cv: HTMLCanvasElement, o: Dso, taille: number, lw: number, lh: number, lune: boolean) {
  const W = cv.clientWidth || 260, H = Math.round(W * (lh / lw)), dpr = devicePixelRatio || 1;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.height = `${H}px`;
  const g = cv.getContext('2d')!;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = '#01020a'; g.fillRect(0, 0, W, H);
  const px = W / lw; // pixels par minute d'arc
  const alea = melangeur(o.ra * 1000 + o.dec);
  // fond d'étoiles faibles (densité constante par minute d'arc carrée, plafonnée)
  const n = Math.min(900, Math.round(lw * lh * 0.35));
  for (let i = 0; i < n; i++) {
    const m = alea();
    g.fillStyle = `rgba(${200 + alea() * 55},${200 + alea() * 55},255,${0.25 + m * 0.6})`;
    g.beginPath(); g.arc(alea() * W, alea() * H, m > 0.97 ? 1.6 : 0.6 + m * 0.6, 0, 7); g.fill();
  }
  const cx = W / 2, cy = H / 2;
  const a = (taille / 2) * px, b = o.min > 0 && o.maj > 0 ? a * (o.min / o.maj) : a;
  g.save(); g.translate(cx, cy); g.rotate(-(o.pa || 0) * DEG);
  const blob = (x: number, y: number, rx: number, ry: number, coul: string, alpha: number) => {
    g.save(); g.translate(x, y); g.scale(1, ry / rx);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx);
    gr.addColorStop(0, coul.replace('A', String(alpha))); gr.addColorStop(1, coul.replace('A', '0'));
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rx, 0, 7); g.fill(); g.restore();
  };
  switch (o.famille) {
    case 'gal':
      blob(0, 0, a, Math.max(1, b), 'rgba(255,236,210,A)', 0.55);
      blob(0, 0, a * 0.35, Math.max(1, b * 0.35), 'rgba(255,246,230,A)', 0.9);
      break;
    case 'gc':
      for (let i = 0; i < 700; i++) { const rr = a * Math.abs(alea() + alea() + alea() - 1.5) / 1.5, t = alea() * 7; g.fillStyle = 'rgba(255,240,215,.8)'; g.fillRect(Math.cos(t) * rr, Math.sin(t) * rr, 1.2, 1.2); }
      blob(0, 0, a * 0.4, a * 0.4, 'rgba(255,240,215,A)', 0.8);
      break;
    case 'oc':
      for (let i = 0; i < 60; i++) { const rr = a * Math.sqrt(alea()), t = alea() * 7, m = alea(); g.fillStyle = m > 0.5 ? '#cfe0ff' : '#fff1d6'; g.beginPath(); g.arc(Math.cos(t) * rr, Math.sin(t) * rr, 1 + m * 2.2, 0, 7); g.fill(); }
      break;
    case 'pn':
      g.strokeStyle = 'rgba(120,230,220,.85)'; g.lineWidth = Math.max(1.5, a * 0.35); g.beginPath(); g.ellipse(0, 0, Math.max(2, a * 0.75), Math.max(2, b * 0.75), 0, 0, 7); g.stroke();
      break;
    case 'dn':
      blob(0, 0, a, b, 'rgba(0,0,0,A)', 0.9);
      break;
    default: // nébuleuses, rémanents
      for (let i = 0; i < 26; i++) {
        const t = alea() * 7, rr = a * 0.65 * Math.sqrt(alea()), s = a * (0.25 + alea() * 0.45);
        blob(Math.cos(t) * rr, Math.sin(t) * rr * (b / a), s, s * (0.6 + alea() * 0.6), alea() > 0.8 ? 'rgba(120,170,255,A)' : 'rgba(255,90,120,A)', 0.22);
      }
      blob(0, 0, a * 0.3, b * 0.3, 'rgba(255,200,210,A)', 0.35);
  }
  g.restore();
  if (lune) {
    g.strokeStyle = 'rgba(255,255,255,.7)'; g.setLineDash([5, 5]); g.lineWidth = 1.2;
    g.beginPath(); g.arc(cx, cy, 15.5 * px, 0, 7); g.stroke(); g.setLineDash([]);
  }
}

function afficher() {
  const saisie = $<HTMLInputElement>('#objet').value.trim();
  const i = parNom.get(saisie.toLowerCase());
  const camera = $<HTMLSelectElement>('#camera').value, red = $<HTMLInputElement>('#reducteur').checked, lune = $<HTMLInputElement>('#lune').checked;
  ecrire('cadrage', { objet: saisie, camera, reducteur: red, lune });
  if (i === undefined) { $('#info').textContent = 'Objet introuvable : essayez M 42, NGC 7000, IC 434…'; $('#cases').innerHTML = ''; return; }
  const o = objets[i];
  const choix = SELECTION.find((c) => o.ids.some(([, d]) => d === c.id));
  const taille = choix?.taille ?? (o.maj || 2);
  $('#info').innerHTML = `<b>${esc(titreDso(o))}</b> · ${NOMS_FAMILLES[o.famille]} · ${taille >= 60 ? `${(taille / 60).toFixed(1).replace('.', ',')}°` : `${taille.toFixed(taille < 10 ? 1 : 0).replace('.', ',')}′`}${o.mag < 99 ? ` · magnitude ${o.mag.toFixed(1).replace('.', ',')}` : ''}${choix ? ` · ${esc(choix.note)}` : ''}`;
  const cams = CAMERAS_CLUB.filter((c) => (camera === 'tous' ? c.largeur >= 8 : c.id === camera));
  const combos = INSTRUMENTS_CLUB.flatMap((ins) => cams.map((cam) => {
    const F = ins.focale * (red ? 0.8 : 1);
    const lw = champCapteur(cam.largeur, F), lh = champCapteur(cam.hauteur, F);
    return { ins, cam, F, lw, lh, remplissage: taille / lw, ech: avisEchantillonnage(cam.pixel, F) };
  }));
  const meilleur = combos.reduce((m, c) => (Math.abs(Math.log(c.remplissage / 0.65)) + (c.remplissage > 0.95 ? 3 : 0) < Math.abs(Math.log(m.remplissage / 0.65)) + (m.remplissage > 0.95 ? 3 : 0) ? c : m));
  $('#cases').innerHTML = combos.map((c, k) => {
    const v = verdictCadrage(c.remplissage);
    return `<article class="case ${c === meilleur ? 'meilleur' : ''}"><canvas data-k="${k}"></canvas><div>
      <b>${esc(c.ins.nom)}${red ? ' + réd. 0,8×' : ''}</b><small>${esc(c.cam.nom)} · F = ${Math.round(c.F)} mm</small>
      <small>Champ ${fmtMin(c.lw)} × ${fmtMin(c.lh)} · ${c.ech.val.toFixed(2).replace('.', ',')}″/pixel, ${c.ech.avis}</small>
      <span class="verdict ${v.classe}">${c === meilleur ? '★ ' : ''}${v.mot}</span></div></article>`;
  }).join('');
  document.querySelectorAll<HTMLCanvasElement>('#cases canvas').forEach((cv) => { const c = combos[+cv.dataset.k!]; dessiner(cv, o, taille, c.lw, c.lh, lune); });
}
const fmtMin = (m: number) => (m >= 60 ? `${(m / 60).toFixed(1).replace('.', ',')}°` : `${Math.round(m)}′`);

(async () => {
  objets = await chargerDso();
  objets.forEach((o, i) => {
    for (const [, d] of o.ids) if (!parNom.has(d.toLowerCase())) parNom.set(d.toLowerCase(), i);
    if (o.nom && !parNom.has(o.nom.toLowerCase())) parNom.set(o.nom.toLowerCase(), i);
  });
  const vedettes = objets.filter((o) => o.cats.has('M') || o.cats.has('C'));
  $('#liste-objets').innerHTML = vedettes.map((o) => `<option value="${esc(designation(o))}">${esc(o.nom || '')}</option>`).join('');
  afficher();
})().catch(() => { $('#info').textContent = 'Impossible de charger le catalogue.'; });

$('#objet').addEventListener('change', afficher);
['#camera', '#reducteur', '#lune'].forEach((s) => $(s).addEventListener('change', afficher));
let attente = 0;
window.addEventListener('resize', () => { clearTimeout(attente); attente = window.setTimeout(afficher, 200); });
