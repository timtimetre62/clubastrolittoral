// Simulateur de mise en station : où mettre la Polaire dans le viseur, et entraînement aux vis d'altitude et d'azimut.
import { entete, esc, $, lieuCourant, lire, ecrire, chargerEtoiles, nomEtoileFr, chargerConstellations } from './commun';
import {
  positionPolaire, texteHorloge, versDate, tempsSideral, decalageAuPole, deriveMax, noteStation, echantillonnage,
} from './formation-calc';

entete('polaire.html');
const lieu = lieuCourant();
const nf = (x: number, n = 0) => x.toLocaleString('fr-FR', { maximumFractionDigits: n, minimumFractionDigits: n });
const CHAMP = 2.4; // rayon du champ affiché, en degrés

const app = document.createElement('main');
app.className = 'page';
document.body.append(app);
const style = document.createElement('style');
style.textContent = `
  .station { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); gap: 22px; align-items: start; }
  .viseur { position: relative; aspect-ratio: 1; border-radius: 50%; overflow: hidden; background: #000; max-width: 640px; width: 100%; margin: 0 auto;
    box-shadow: 0 0 0 10px #0b0f22, 0 0 0 12px #2a3670, 0 40px 90px -30px #000; touch-action: none; cursor: grab; }
  .viseur:active { cursor: grabbing; }
  .viseur canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
  .bascule { display: inline-flex; border-radius: 12px; overflow: hidden; border: 1px solid var(--bord); }
  .bascule button { border: 0; border-radius: 0; min-height: 40px; }
  .bascule button[aria-pressed=true] { background: #2c3c8a; color: #fff; }
  .horloge-grande { font-size: clamp(40px, 6vw, 64px); font-weight: 850; line-height: 1; letter-spacing: -.02em; font-variant-numeric: tabular-nums;
    background: linear-gradient(100deg, #fff, #ffd98a); -webkit-background-clip: text; background-clip: text; color: transparent; }
  .chiffres { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin: 14px 0; }
  .chiffres div { background: #00000033; border: 1px solid #ffffff14; border-radius: 12px; padding: 10px 12px; }
  .chiffres small { display: block; color: var(--doux); font-size: 13px; }
  .chiffres b { font-size: 19px; font-variant-numeric: tabular-nums; }
  .vis { display: grid; grid-template-columns: repeat(3, 64px); grid-template-rows: repeat(3, 56px); gap: 6px; justify-content: center; margin: 12px auto; }
  .vis button { justify-content: center; font-size: 22px; padding: 0; }
  .vis .centre { display: grid; place-items: center; font-size: 12px; color: var(--doux); text-align: center; line-height: 1.2; }
  .vis-legende { display: flex; justify-content: space-between; font-size: 13px; color: var(--doux); }
  .resultat { border-radius: 16px; padding: 16px 18px; margin-top: 14px; }
  .resultat.n3 { background: linear-gradient(120deg, #135c3c, #0b2a2a); } .resultat.n2 { background: linear-gradient(120deg, #1e4f6e, #0c2236); }
  .resultat.n1 { background: linear-gradient(120deg, #5c4a13, #2a200b); } .resultat.n0 { background: linear-gradient(120deg, #5c1e1e, #2a0b0b); }
  .resultat b.gros { font-size: 34px; display: block; line-height: 1.1; }
  .etapes { counter-reset: e; list-style: none; padding: 0; margin: 0; display: grid; gap: 10px; }
  .etapes li { counter-increment: e; position: relative; padding-left: 44px; }
  .etapes li::before { content: counter(e); position: absolute; left: 0; top: 0; width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center;
    background: linear-gradient(135deg, #ffd166, #ff9e6b); color: #1b1500; font-weight: 800; }
  .chrono { font-variant-numeric: tabular-nums; color: var(--doux); }
  @media (max-width: 900px) { .station { grid-template-columns: minmax(0, 1fr); } }`;
document.head.append(style);

app.innerHTML = `
  <h1>Mise en station</h1>
  <p class="intro">Où placer la Polaire dans le viseur polaire ce soir, et un entraînement pour apprendre à la poser sur son repère avec les seules vis d’altitude et d’azimut de la monture. Calculé pour ${esc(lieu.nom ?? 'le terrain du club')} (latitude ${nf(lieu.lat, 2)}°).</p>
  <div class="station">
    <div>
      <div class="viseur" id="viseur"><canvas id="cv"></canvas></div>
      <div style="display:flex;justify-content:center;gap:10px;margin-top:16px;flex-wrap:wrap">
        <div class="bascule" role="group" aria-label="Sens de l’image">
          <button data-vue="viseur" aria-pressed="true">Dans le viseur (image retournée)</button><button data-vue="oeil" aria-pressed="false">À l’œil nu, face au nord</button>
        </div>
      </div>
    </div>
    <div style="display:grid;gap:18px">
      <section class="panneau">
        <h2>Où mettre la Polaire</h2>
        <div class="ligne"><label>Heure d’observation<input type="datetime-local" id="quand"></label><button id="maintenant">Maintenant</button></div>
        <p style="margin:14px 0 4px" id="phrase"></p>
        <div class="horloge-grande" id="horloge">—</div>
        <div class="chiffres">
          <div><small>Distance au pôle</small><b id="dist">—</b></div>
          <div><small>Angle horaire de la Polaire</small><b id="ah">—</b></div>
        </div>
        <p class="note">Le repère orange du cadran montre l’endroit exact. Les réticules diffèrent d’une marque à l’autre, mais le principe est toujours le même : le petit cercle a le rayon de la distance Polaire-pôle.</p>
      </section>
      <section class="panneau">
        <h2>Entraînement</h2>
        <p class="note" id="consigne">La monture a été posée au jugé. Ramenez la Polaire sur le repère orange avec les vis, puis validez.</p>
        <div class="vis-legende"><span>Vis d’altitude : ▲ ▼</span><span>Vis d’azimut : ◀ ▶</span></div>
        <div class="vis">
          <span></span><button data-v="0,1" aria-label="Monter l’axe polaire">▲</button><span></span>
          <button data-v="-1,0" aria-label="Tourner l’axe vers l’ouest">◀</button><div class="centre"><label style="font-size:12px;gap:2px">Pas<select id="pas" style="padding:2px 4px;font-size:13px"><option value="10">gros</option><option value="2" selected>moyen</option><option value="0.5">fin</option></select></label></div><button data-v="1,0" aria-label="Tourner l’axe vers l’est">▶</button>
          <span></span><button data-v="0,-1" aria-label="Descendre l’axe polaire">▼</button><span></span>
        </div>
        <p class="note" style="text-align:center">Au clavier : flèches (Maj pour le pas fin). Vous pouvez aussi faire glisser le ciel dans le viseur.</p>
        <div class="ligne" style="justify-content:center"><button class="principal" id="valider">Valider ma mise en station</button><button id="nouveau">Nouvel exercice</button></div>
        <p class="chrono" style="text-align:center;margin:8px 0 0" id="chrono"></p>
        <div id="resultat"></div>
      </section>
    </div>
  </div>
  <section class="panneau" style="margin-top:22px">
    <h2>La méthode, pas à pas</h2>
    <ol class="etapes">
      <li><b>Trépied à niveau</b>, le pied marqué « N » tourné vers le nord. La boussole indique le nord magnétique, à peine 1° du nord géographique ici : c’est sans importance, le viseur fera le reste.</li>
      <li><b>Échelle de latitude sur ${nf(lieu.lat, 0)}°</b> : l’axe polaire pointe alors à quelques degrés près vers la Polaire, qui doit apparaître dans le viseur.</li>
      <li><b>Tourner l’axe d’ascension droite</b> pour que le 12 du réticule soit en haut (ou utiliser le niveau à bulle du viseur, si votre monture en a un).</li>
      <li><b>Lire l’heure de la Polaire</b> ci-dessus, puis la poser sur ce repère avec les vis d’altitude et d’azimut, sans toucher au tube. Resserrer les vis sans forcer, puis vérifier.</li>
    </ol>
    <p class="note" style="margin-top:14px">Pourquoi un cercle ? La Polaire est à environ 0,6° du pôle nord céleste et tourne autour en un jour sidéral (23 h 56). Le viseur, lui, vise le pôle exact. La plupart des viseurs polaires donnent une image retournée : en haut devient en bas, et la gauche devient la droite.</p>
  </section>
  <section class="panneau" style="margin-top:22px">
    <h2>Ce que coûte une erreur</h2>
    <div class="ligne">
      <label>Erreur de mise en station (′)<input type="number" id="err" value="5" min="0" max="120" step="0.5" style="width:110px"></label>
      <label>Pose (s)<input type="number" id="pose" value="120" min="1" max="1800" style="width:110px"></label>
      <label>Focale (mm)<input type="number" id="foc" value="600" min="50" max="4000" style="width:110px"></label>
      <label>Pixel (µm)<input type="number" id="pix" value="3.76" min="1" max="15" step="0.01" style="width:110px"></label>
    </div>
    <p id="derive" style="margin:14px 0 0"></p>
  </section>`;

// ---------------------------------------------------------------- Données

interface EtoileCiel { ra: number; dec: number; mag: number; nom: string }
let ciel: EtoileCiel[] = [];
let vue: 'viseur' | 'oeil' = 'viseur';
let choisie: Date | null = null; // null = maintenant
let erreur = { x: 0, y: 0 }; // décalage de l'axe de la monture par rapport au pôle, en degrés (face au nord)
let debut = 0, termine = false;

const instant = () => choisie ?? new Date();
const enLocal = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60e3).toISOString().slice(0, 16);

function nouvelExercice() {
  const a = Math.random() * 2 * Math.PI, r = 0.45 + Math.random() * 0.9;
  erreur = { x: r * Math.cos(a), y: r * Math.sin(a) };
  debut = performance.now(); termine = false;
  $('#resultat').innerHTML = '';
  $('#consigne').textContent = 'La monture a été posée au jugé. Ramenez la Polaire sur le repère orange avec les vis, puis validez.';
  dessiner();
}

// ---------------------------------------------------------------- Rendu

const cv = $<HTMLCanvasElement>('#cv');
const g = cv.getContext('2d')!;

function dessiner() {
  const d = instant();
  const pos = positionPolaire(d, lieu.lon);
  $('#horloge').textContent = texteHorloge(vue === 'viseur' ? pos.horlogeViseur : pos.horlogeOeil);
  $('#phrase').textContent = vue === 'viseur'
    ? `Le ${d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })} à ${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}, dans un viseur qui retourne l’image, la Polaire se place à :`
    : `Le ${d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })} à ${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}, à l’œil nu face au nord, la Polaire est par rapport au pôle à :`;
  $('#dist').textContent = `${nf(pos.distance, 2)}° (${nf(pos.distance * 60, 0)}′)`;
  const ah = pos.angleHoraire;
  $('#ah').textContent = `${Math.floor(ah)} h ${String(Math.floor((ah % 1) * 60)).padStart(2, '0')} min`;

  const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
  if (!r.width) return;
  cv.width = r.width * dpr; cv.height = r.height * dpr;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const W = r.width, c = W / 2, k = c / CHAMP; // pixels par degré
  const sens = vue === 'viseur' ? -1 : 1;
  const ecran = (x: number, y: number) => [c + sens * x * k, c - sens * y * k] as const;

  // Fond du ciel
  const fond = g.createRadialGradient(c, c, 0, c, c, c);
  fond.addColorStop(0, '#0a0f24'); fond.addColorStop(0.85, '#050817'); fond.addColorStop(1, '#000');
  g.fillStyle = fond; g.fillRect(0, 0, W, W);

  // Étoiles (position par rapport à l'axe de la monture)
  const lst = tempsSideral(d, lieu.lon);
  for (const e of ciel) {
    const p = versDate(e.ra, e.dec, d);
    const o = decalageAuPole(p.ra, p.dec, lst);
    const [x, y] = ecran(o.x - erreur.x, o.y - erreur.y);
    if (Math.hypot(x - c, y - c) > c + 6) continue;
    const rayon = Math.max(0.7, 4.2 - e.mag * 0.55);
    if (e.mag < 3) {
      const h = g.createRadialGradient(x, y, 0, x, y, rayon * 5);
      h.addColorStop(0, '#fff8'); h.addColorStop(1, '#fff0');
      g.fillStyle = h; g.beginPath(); g.arc(x, y, rayon * 5, 0, 2 * Math.PI); g.fill();
    }
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, rayon, 0, 2 * Math.PI); g.fill();
    if (e.mag < 2.5) { g.fillStyle = '#cfe0ff'; g.font = '600 13px system-ui'; g.fillText('Polaire', x + 10, y - 8); }
  }

  // Réticule éclairé en rouge (centré sur l'axe de la monture)
  g.strokeStyle = '#ff4d4d'; g.fillStyle = '#ff6b6b'; g.lineWidth = 1.2; g.globalAlpha = 0.85;
  g.beginPath(); g.moveTo(c - c * 0.92, c); g.lineTo(c + c * 0.92, c); g.moveTo(c, c - c * 0.92); g.lineTo(c, c + c * 0.92); g.stroke();
  const rp = pos.distance * k;
  g.beginPath(); g.arc(c, c, rp, 0, 2 * Math.PI); g.stroke();
  g.beginPath(); g.arc(c, c, rp * 2.2, 0, 2 * Math.PI); g.setLineDash([3, 5]); g.stroke(); g.setLineDash([]);
  g.font = '700 14px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let h = 0; h < 12; h++) {
    const a = (h / 12) * 2 * Math.PI, sx = Math.sin(a), cy = -Math.cos(a);
    g.beginPath(); g.moveTo(c + sx * rp * 0.86, c + cy * rp * 0.86); g.lineTo(c + sx * rp * 1.14, c + cy * rp * 1.14); g.stroke();
    if (h % 3 === 0) g.fillText(String(h || 12), c + sx * rp * 1.6, c + cy * rp * 1.6);
  }
  g.globalAlpha = 1;

  // Repère : où la Polaire doit se trouver
  const ang = ((vue === 'viseur' ? pos.horlogeViseur : pos.horlogeOeil) / 12) * 2 * Math.PI;
  const tx = c + Math.sin(ang) * rp, ty = c - Math.cos(ang) * rp;
  g.strokeStyle = '#ffb347'; g.lineWidth = 2.5;
  g.beginPath(); g.arc(tx, ty, 9, 0, 2 * Math.PI); g.stroke();
  g.beginPath(); g.moveTo(c, c); g.lineTo(tx, ty); g.globalAlpha = 0.5; g.stroke(); g.globalAlpha = 1;

  // Vignetage de l'oculaire
  const v = g.createRadialGradient(c, c, c * 0.8, c, c, c);
  v.addColorStop(0, '#0000'); v.addColorStop(1, '#000c');
  g.fillStyle = v; g.fillRect(0, 0, W, W);
}

// ---------------------------------------------------------------- Interactions

function bouger(dx: number, dy: number) {
  if (termine) return;
  erreur = { x: erreur.x + dx, y: erreur.y + dy };
  dessiner();
}

document.querySelectorAll<HTMLButtonElement>('[data-vue]').forEach((b) => b.addEventListener('click', () => {
  vue = b.dataset.vue as typeof vue;
  document.querySelectorAll('[data-vue]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  dessiner();
}));
document.querySelectorAll<HTMLButtonElement>('[data-v]').forEach((b) => b.addEventListener('click', () => {
  const [x, y] = b.dataset.v!.split(',').map(Number), pas = Number($<HTMLSelectElement>('#pas').value) / 60;
  bouger(x * pas, y * pas);
}));
addEventListener('keydown', (e) => {
  if ((e.target as HTMLElement).closest('input, select')) return;
  const dir: Record<string, [number, number]> = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
  const v = dir[e.key]; if (!v) return;
  e.preventDefault();
  const pas = (e.shiftKey ? 0.5 : Number($<HTMLSelectElement>('#pas').value)) / 60;
  bouger(v[0] * pas, v[1] * pas);
});

// Glisser le ciel : on déplace la monture dans le sens qui fait suivre le doigt.
const viseur = $('#viseur');
let glisse: { x: number; y: number } | null = null;
viseur.addEventListener('pointerdown', (e) => { glisse = { x: e.clientX, y: e.clientY }; viseur.setPointerCapture(e.pointerId); });
viseur.addEventListener('pointermove', (e) => {
  if (!glisse) return;
  const k = viseur.clientWidth / 2 / CHAMP, sens = vue === 'viseur' ? -1 : 1;
  bouger(-sens * (e.clientX - glisse.x) / k, sens * (e.clientY - glisse.y) / k);
  glisse = { x: e.clientX, y: e.clientY };
});
viseur.addEventListener('pointerup', () => { glisse = null; });

$('#valider').addEventListener('click', () => {
  if (termine) return;
  termine = true;
  const err = Math.hypot(erreur.x, erreur.y) * 60, duree = (performance.now() - debut) / 1000;
  const note = noteStation(err);
  const record = lire<number | null>('stationRecord', null);
  const nouveau = note.niveau > 0 && (record === null || err < record);
  if (nouveau) ecrire('stationRecord', err);
  const d2 = deriveMax(err, 120);
  $('#resultat').innerHTML = `<div class="resultat n${note.niveau}">
    <small>Erreur restante</small><b class="gros">${nf(err, err < 10 ? 1 : 0)}′</b>
    <p style="margin:6px 0">${note.texte}</p>
    <p class="note" style="color:#dfe6ff;margin:0">Fait en ${Math.floor(duree / 60)} min ${String(Math.round(duree % 60)).padStart(2, '0')} s. Une pose de 2 min dériverait au pire de ${nf(d2, 1)}″.${nouveau ? ' Nouveau record sur cet appareil !' : record !== null ? ` Votre record : ${nf(record, 1)}′.` : ''}</p></div>`;
  $('#consigne').textContent = 'Exercice terminé. Lancez-en un nouveau pour vous améliorer.';
  ($<HTMLInputElement>('#err')).value = nf(err, 1).replace(',', '.');
  majDerive();
});
$('#nouveau').addEventListener('click', nouvelExercice);

const quand = $<HTMLInputElement>('#quand');
quand.value = enLocal(new Date());
quand.addEventListener('input', () => { choisie = quand.value ? new Date(quand.value) : null; dessiner(); });
$('#maintenant').addEventListener('click', () => { choisie = null; quand.value = enLocal(new Date()); dessiner(); });

setInterval(() => {
  if (!choisie) quand.value = enLocal(new Date());
  if (!termine) { const s = (performance.now() - debut) / 1000; $('#chrono').textContent = `Chrono : ${Math.floor(s / 60)} min ${String(Math.floor(s % 60)).padStart(2, '0')} s`; }
  if (!choisie) dessiner();
}, 1000);

function majDerive() {
  const err = Number($<HTMLInputElement>('#err').value) || 0, pose = Number($<HTMLInputElement>('#pose').value) || 0;
  const foc = Number($<HTMLInputElement>('#foc').value) || 1, pix = Number($<HTMLInputElement>('#pix').value) || 1;
  const d = deriveMax(err, pose), e = echantillonnage(pix, foc), px = d / e;
  $('#derive').innerHTML = `Pendant ${nf(pose)} s, une étoile peut dériver jusqu’à <b>${nf(d, 1)}″</b>, soit <b>${nf(px, 1)} pixel${px >= 2 ? 's' : ''}</b> avec un échantillonnage de ${nf(e, 2)}″/pixel. `
    + (px < 1 ? 'Invisible : les étoiles restent rondes.' : px < 2 ? 'À la limite : un autoguidage la corrigera sans peine.' : 'Les étoiles seront allongées sans autoguidage : améliorez la mise en station ou raccourcissez les poses.');
}
['#err', '#pose', '#foc', '#pix'].forEach((s) => $(s).addEventListener('input', majDerive));
majDerive();

addEventListener('resize', dessiner);
nouvelExercice();

// Étoiles autour du pôle, depuis le catalogue du club.
Promise.all([chargerEtoiles(), chargerConstellations()]).then(([etoiles]) => {
  ciel = etoiles.filter((e) => e.dec > 90 - CHAMP - 2).map((e) => ({ ra: e.ra / 15, dec: e.dec, mag: e.mag, nom: nomEtoileFr(e) }));
  // La Polaire au J2000 du catalogue Hipparcos (le reste suffit à la précision du dessin).
  const pol = ciel.find((e) => e.mag < 2.5);
  if (pol) { pol.ra = 37.9546 / 15; pol.dec = 89.26411; }
  dessiner();
}).catch(() => {
  ciel = [{ ra: 37.9546 / 15, dec: 89.26411, mag: 2, nom: 'Polaire' }];
  dessiner();
});
