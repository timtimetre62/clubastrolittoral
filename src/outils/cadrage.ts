// Simulateur de cadrage : un objet du ciel vu par chaque couple télescope + caméra du club.
import { entete, esc, $, lire, ecrire } from './commun';
import { chargerDso, titreDso, designation, NOMS_FAMILLES, type Dso } from '../dso';
import { INSTRUMENTS_CLUB, CAMERAS_CLUB, SELECTION } from '../soiree';
import { champCapteur, verdictCadrage, avisEchantillonnage, melangeur } from './calculs';
import { DEG } from '../astro';
import { PLANETES, planeteParNom, etatPlanete, verdictPlanetaire, type EtatPlanete } from './planetes-calc';
import { lieuCourant } from './commun';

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
  .vue { position: relative; overflow: hidden; }
  .vue img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0; transition: opacity .6s; }
  .vue img.ok { opacity: 1; }
  .vue .anneau-lune { position: absolute; left: 50%; top: 50%; aspect-ratio: 1; translate: -50% -50%; border: 1.5px dashed #ffffffcc; border-radius: 50%; pointer-events: none; }
  .planetes-rapides { display: flex; gap: 4px; flex-wrap: wrap; }
  .planetes-rapides button { min-height: 36px; padding: 4px 10px; font-size: 14px; }
  .alerte-soleil { color: #ff8a5c; font-weight: 700; }
  .vue .chargement { position: absolute; right: 8px; bottom: 6px; font-size: 11px; color: #ffffffaa; }
  .case > div:last-child { padding: 10px 12px 12px; display: grid; gap: 2px; }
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

const r = lire<{ objet: string; camera: string; reducteur: boolean; lune: boolean; photos?: boolean; barlow?: number }>('cadrage', { objet: 'M 42', camera: 'tous', reducteur: false, lune: false, photos: true, barlow: 1 });
const ceSoir = () => { const d = new Date(); if (d.getHours() >= 6) d.setHours(22, 0, 0, 0); return d; };
const localISO = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60e3).toISOString().slice(0, 16);
app.innerHTML = `
  <h1>Simulateur de cadrage</h1>
  <p class="intro">Choisissez un objet : voici comment il apparaîtrait avec chaque télescope et chaque caméra du club, à la bonne échelle.
    Le cadre doré désigne le meilleur choix.</p>
  <div class="cmd-cadrage">
    <label>Objet <input type="search" id="objet" list="liste-objets" value="${esc(r.objet)}" placeholder="M 42, Jupiter, NGC 7000, Lune…" /></label>
    <label>Caméra <select id="camera"><option value="tous">Toutes les caméras adaptées</option>${CAMERAS_CLUB.map((c) => `<option value="${c.id}">${esc(c.nom)}</option>`).join('')}</select></label>
    <div><label class="case-lune"><input type="checkbox" id="reducteur" ${r.reducteur ? 'checked' : ''}/> Réducteur 0,8×</label>
      <label class="case-lune"><input type="checkbox" id="lune" ${r.lune ? 'checked' : ''}/> Montrer la pleine Lune à la même échelle</label>
      <label class="case-lune"><input type="checkbox" id="photos" ${r.photos !== false ? 'checked' : ''}/> Vraies photos du ciel (relevé DSS)</label></div>
  </div>
  <div class="ligne" style="margin-bottom:8px">
    <label>Barlow <select id="barlow">${[1, 2, 2.5, 3, 4, 5].map((b) => `<option value="${b}" ${b === (r.barlow ?? 1) ? 'selected' : ''}>${b === 1 ? 'Sans' : `×${String(b).replace('.', ',')}`}</option>`).join('')}</select></label>
    <label id="bloc-date" hidden>Date d’observation <input type="datetime-local" id="date-obs" value="${localISO(ceSoir())}"></label>
    <div class="planetes-rapides">${PLANETES.map((p) => `<button data-pl="${p.nom}">${p.nom}</button>`).join('')}</div>
  </div>
  <datalist id="liste-objets"></datalist>
  <p class="info-objet" id="info">Chargement du catalogue…</p>
  <div class="cases" id="cases"></div>
  <p class="note">Photos : relevé du ciel DSS2 en couleur (Digitized Sky Survey, plaques du Mont Palomar et de l’UK Schmidt), découpées à la taille exacte de chaque champ par le service hips2fits du CDS de Strasbourg, nord en haut, est à gauche.
    Catalogue d’objets : catalogue du ciel profond de Stellarium (Messier, Caldwell, NGC, IC, Barnard, Sharpless…), près de 16 000 objets compilés d’après SIMBAD et NED. Sans connexion, l’objet est dessiné d’après sa taille et son orientation dans le catalogue.</p>`;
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
  g.save(); g.translate(cx, cy); g.rotate((-90 - (o.pa || 0)) * DEG); // angle de position compté du nord vers l'est, est à gauche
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
  const pl = planeteParNom(saisie);
  $('#bloc-date').hidden = !pl;
  if (pl) { afficherPlanete(pl.cle); return; }
  const i = parNom.get(saisie.toLowerCase());
  const camera = $<HTMLSelectElement>('#camera').value, red = $<HTMLInputElement>('#reducteur').checked, lune = $<HTMLInputElement>('#lune').checked;
  const photos = $<HTMLInputElement>('#photos').checked;
  const barlow = +$<HTMLSelectElement>('#barlow').value;
  ecrire('cadrage', { objet: saisie, camera, reducteur: red, lune, photos, barlow });
  if (i === undefined) { $('#info').textContent = 'Objet introuvable : essayez M 42, Jupiter, NGC 7000, IC 434…'; $('#cases').innerHTML = ''; return; }
  const o = objets[i];
  const choix = SELECTION.find((c) => o.ids.some(([, d]) => d === c.id));
  const taille = choix?.taille ?? (o.maj || 2);
  $('#info').innerHTML = `<b>${esc(titreDso(o))}</b> · ${NOMS_FAMILLES[o.famille]} · ${taille >= 60 ? `${(taille / 60).toFixed(1).replace('.', ',')}°` : `${taille.toFixed(taille < 10 ? 1 : 0).replace('.', ',')}′`}${o.mag < 99 ? ` · magnitude ${o.mag.toFixed(1).replace('.', ',')}` : ''}${choix ? ` · ${esc(choix.note)}` : ''}`;
  const cams = CAMERAS_CLUB.filter((c) => (camera === 'tous' ? c.largeur >= 8 : c.id === camera));
  const combos = INSTRUMENTS_CLUB.flatMap((ins) => cams.map((cam) => {
    const F = ins.focale * (red ? 0.8 : 1) * barlow;
    const lw = champCapteur(cam.largeur, F), lh = champCapteur(cam.hauteur, F);
    return { ins, cam, F, lw, lh, remplissage: taille / lw, ech: avisEchantillonnage(cam.pixel, F) };
  }));
  const meilleur = combos.reduce((m, c) => (Math.abs(Math.log(c.remplissage / 0.65)) + (c.remplissage > 0.95 ? 3 : 0) < Math.abs(Math.log(m.remplissage / 0.65)) + (m.remplissage > 0.95 ? 3 : 0) ? c : m));
  $('#cases').innerHTML = combos.map((c, k) => {
    const v = verdictCadrage(c.remplissage);
    return `<article class="case ${c === meilleur ? 'meilleur' : ''}"><div class="vue"><canvas data-k="${k}"></canvas>${photos ? `<img data-k="${k}" alt="Photo du champ ${esc(c.ins.nom)} avec ${esc(c.cam.nom)}"><span class="chargement">photo…</span>` : ''}${lune ? `<span class="anneau-lune" style="width:${(3100 / c.lw).toFixed(1)}%"></span>` : ''}</div><div>
      <b>${esc(c.ins.nom)}${red ? ' + réd. 0,8×' : ''}${barlow > 1 ? ` + Barlow ×${String(barlow).replace('.', ',')}` : ''}</b><small>${esc(c.cam.nom)} · F = ${Math.round(c.F)} mm</small>
      <small>Champ ${fmtMin(c.lw)} × ${fmtMin(c.lh)} · ${c.ech.val.toFixed(2).replace('.', ',')}″/pixel, ${c.ech.avis}</small>
      <span class="verdict ${v.classe}">${c === meilleur ? '★ ' : ''}${v.mot}</span></div></article>`;
  }).join('');
  document.querySelectorAll<HTMLCanvasElement>('#cases canvas').forEach((cv) => { const c = combos[+cv.dataset.k!]; dessiner(cv, o, taille, c.lw, c.lh, false); });
  document.querySelectorAll<HTMLImageElement>('#cases img').forEach((im) => {
    const c = combos[+im.dataset.k!];
    const w = Math.min(900, Math.round((im.parentElement!.clientWidth || 300) * Math.min(2, devicePixelRatio || 1)));
    const h = Math.round(w * (c.lh / c.lw));
    const fin = () => im.parentElement?.querySelector('.chargement')?.remove();
    im.onload = () => { im.classList.add('ok'); fin(); };
    im.onerror = () => { fin(); im.remove(); }; // hors connexion : on garde le dessin
    im.src = urlPhoto(o.ra, o.dec, c.lw / 60, w, h);
  });
}
/** Découpe du relevé DSS2 couleur à la taille exacte du champ (service hips2fits du CDS). */
const urlPhoto = (ra: number, dec: number, fovDeg: number, w: number, h: number) =>
  `https://alasky.cds.unistra.fr/hips-image-services/hips2fits?hips=${encodeURIComponent('CDS/P/DSS2/color')}&width=${w}&height=${h}&fov=${fovDeg.toFixed(4)}&projection=TAN&coordsys=icrs&ra=${ra.toFixed(5)}&dec=${dec.toFixed(5)}&format=jpg`;
const fmtMin = (m: number) => (m >= 60 ? `${(m / 60).toFixed(1).replace('.', ',')}°` : `${Math.round(m)}′`);

(async () => {
  objets = await chargerDso();
  objets.forEach((o, i) => {
    for (const [, d] of o.ids) if (!parNom.has(d.toLowerCase())) parNom.set(d.toLowerCase(), i);
    if (o.nom && !parNom.has(o.nom.toLowerCase())) parNom.set(o.nom.toLowerCase(), i);
  });
  const vedettes = objets.filter((o) => o.cats.has('M') || o.cats.has('C'));
  $('#liste-objets').innerHTML = PLANETES.map((p) => `<option value="${p.nom}">${p.cle === 'soleil' ? 'Filtre solaire obligatoire' : p.cle === 'lune' ? 'Notre satellite' : 'Planète'}</option>`).join('') + vedettes.map((o) => `<option value="${esc(designation(o))}">${esc(o.nom || '')}</option>`).join('');
  afficher();
})().catch(() => { $('#info').textContent = 'Impossible de charger le catalogue.'; });

$('#objet').addEventListener('change', afficher);
['#camera', '#reducteur', '#lune', '#photos', '#barlow', '#date-obs'].forEach((s) => $(s).addEventListener('change', afficher));
let attente = 0;
window.addEventListener('resize', () => { clearTimeout(attente); attente = window.setTimeout(afficher, 200); });

document.querySelectorAll<HTMLElement>('[data-pl]').forEach((b) => b.addEventListener('click', () => { $<HTMLInputElement>('#objet').value = b.dataset.pl!; afficher(); }));

// ---------------------------------------------------------------- Planètes, Lune et Soleil

const nf = (x: number, n = 0) => x.toLocaleString('fr-FR', { maximumFractionDigits: n, minimumFractionDigits: n });

function afficherPlanete(cle: string) {
  const p = PLANETES.find((x) => x.cle === cle)!;
  const camera = $<HTMLSelectElement>('#camera').value, red = $<HTMLInputElement>('#reducteur').checked, lune = $<HTMLInputElement>('#lune').checked;
  const barlow = +$<HTMLSelectElement>('#barlow').value;
  ecrire('cadrage', { objet: p.nom, camera, reducteur: red, lune, photos: $<HTMLInputElement>('#photos').checked, barlow });
  const date = new Date($<HTMLInputElement>('#date-obs').value || Date.now());
  const e = etatPlanete(p, date, lieuCourant());
  const grand = p.cle === 'soleil' || p.cle === 'lune';
  const tailleMin = e.diametre / 60;
  const quand = date.toLocaleString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  $('#info').innerHTML = `<b>${p.nom}</b> le ${quand} · diamètre ${e.diametre >= 120 ? `${nf(tailleMin, 1)}′` : `${nf(e.diametre, 1)}″`}`
    + (p.cle !== 'soleil' ? ` · magnitude ${nf(e.magnitude, 1)} · éclairée à ${Math.round(e.eclairee * 100)} %` : '')
    + (e.anneaux !== null ? ` · anneaux inclinés de ${nf(Math.abs(e.anneaux), 1)}°` : '')
    + ` · ${e.hauteur > 0 ? `à ${nf(e.hauteur)}° au-dessus de l’horizon` : 'sous l’horizon à cette heure'}`
    + (p.cle === 'soleil' ? ' · <span class="alerte-soleil">Filtre solaire pleine ouverture obligatoire !</span>' : '');
  const cams = CAMERAS_CLUB.filter((c) => camera === 'tous' || c.id === camera);
  const combos = INSTRUMENTS_CLUB.flatMap((ins) => cams.map((cam) => {
    const F = ins.focale * (red ? 0.8 : 1) * barlow;
    const lw = champCapteur(cam.largeur, F), lh = champCapteur(cam.hauteur, F);
    const remplissage = tailleMin / lw;
    const v = grand ? { ...verdictCadrage(remplissage), barlow: 1 } : verdictPlanetaire(F, ins.diametre, cam.pixel, remplissage);
    return { ins, cam, F, lw, lh, remplissage, v, ech: avisEchantillonnage(cam.pixel, F) };
  }));
  const score = (c: typeof combos[number]) => grand ? Math.abs(Math.log(c.remplissage / 0.7)) + (c.remplissage > 0.95 ? 3 : 0)
    : (c.v.classe === 'bon' ? 0 : 2) + Math.abs(Math.log((c.F / c.ins.diametre) / (5 * c.cam.pixel))) - Math.log(c.ins.diametre) * 0.3;
  const meilleur = combos.reduce((m, c) => (score(c) < score(m) ? c : m));
  $('#cases').innerHTML = combos.map((c, k) => `<article class="case ${c === meilleur ? 'meilleur' : ''}"><div class="vue"><canvas data-k="${k}"></canvas>${lune && !grand ? `<span class="anneau-lune" style="width:${(3100 / c.lw).toFixed(1)}%"></span>` : ''}</div><div>
      <b>${esc(c.ins.nom)}${red ? ' + réd. 0,8×' : ''}${barlow > 1 ? ` + Barlow ×${String(barlow).replace('.', ',')}` : ''}</b><small>${esc(c.cam.nom)} · F = ${Math.round(c.F)} mm · F/D ${nf(c.F / c.ins.diametre, 1)}</small>
      <small>Champ ${fmtMin(c.lw)} × ${fmtMin(c.lh)} · ${c.ech.val.toFixed(2).replace('.', ',')}″/pixel · ${p.nom} ${grand ? `occupe ${Math.round(c.remplissage * 100)} % de la largeur` : `fait ${nf(e.diametre / c.ech.val)} pixels`}</small>
      <span class="verdict ${c.v.classe}">${c === meilleur ? '★ ' : ''}${c.v.mot}</span></div></article>`).join('');
  document.querySelectorAll<HTMLCanvasElement>('#cases canvas').forEach((cv) => { const c = combos[+cv.dataset.k!]; dessinerPlanete(cv, e, c.lw, c.lh, c.ech.val); });
}

/**
 * Dessine la planète à l'échelle au centre du champ (nord en haut, est à gauche).
 * Si elle est petite dans le capteur, on montre un zoom aux vrais pixels de la caméra,
 * avec en médaillon le champ complet.
 */
function dessinerPlanete(cv: HTMLCanvasElement, e: EtatPlanete, lw: number, lh: number, echelle: number) {
  const W = cv.clientWidth || 260, H = Math.round(W * (lh / lw)), dpr = devicePixelRatio || 1;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.height = `${H}px`;
  const g = cv.getContext('2d')!;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const pxChamp = W / lw / 60;
  const part = (e.diametre * pxChamp) / W;
  if (part >= 0.2) { peindre(g, e, W, H, pxChamp, true); return; }
  // Zoom : la planète occupe 40 % de la largeur, rendue aux pixels réels du capteur.
  const largeurArc = e.diametre / 0.4, zoom = (lw * 60) / largeurArc;
  const pw = Math.max(4, Math.round(largeurArc / echelle)), ph = Math.max(3, Math.round(pw * H / W));
  const oc = document.createElement('canvas'); oc.width = pw; oc.height = ph;
  peindre(oc.getContext('2d')!, e, pw, ph, 1 / echelle, false);
  g.imageSmoothingEnabled = pw > W; g.drawImage(oc, 0, 0, W, H);
  g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(6, 6, 150, 20);
  g.fillStyle = '#ffd166'; g.font = '600 11px system-ui'; g.textAlign = 'left'; g.fillText(`Zoom ×${Math.round(zoom)} · pixels réels`, 12, 20);
  // Médaillon : le champ complet du capteur
  const mw = Math.round(W * 0.32), mh = Math.round(mw * H / W), mx = W - mw - 6, my = H - mh - 6;
  g.save(); g.translate(mx, my); g.beginPath(); g.rect(0, 0, mw, mh); g.clip();
  peindre(g, e, mw, mh, mw / lw / 60, false);
  g.strokeStyle = '#ffd166'; g.lineWidth = 1; const cw = mw / zoom;
  g.strokeRect(mw / 2 - cw / 2, mh / 2 - (cw * H / W) / 2, Math.max(2, cw), Math.max(2, cw * H / W));
  g.restore(); g.strokeStyle = '#ffffff66'; g.strokeRect(mx, my, mw, mh);
}

function peindre(g: CanvasRenderingContext2D, e: EtatPlanete, W: number, H: number, px: number, etoiles: boolean) {
  g.fillStyle = e.p.cle === 'soleil' ? '#000' : '#01020a'; g.fillRect(0, 0, W, H);
  const cx = W / 2, cy = H / 2, R = (e.diametre / 2) * px;
  const alea = melangeur(e.p.rayon);
  if (etoiles && e.p.cle !== 'soleil') for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(255,255,255,${0.15 + alea() * 0.4})`; g.fillRect(alea() * W, alea() * H, 1, 1); }
  // Satellites de Jupiter
  for (const s of e.satellites) {
    const x = cx - s.dx * px, y = cy - s.dy * px;
    if (x < -5 || x > W + 5 || y < -5 || y > H + 5) continue;
    if (!s.devant && Math.hypot(s.dx, s.dy) < e.diametre / 2) continue; // caché derrière Jupiter
    g.fillStyle = '#fff6e0'; g.beginPath(); g.arc(x, y, Math.max(W > 120 ? 1.2 : 0.8, 1.6 * px), 0, 7); g.fill();
    if (R < 40 && W > 120) { g.fillStyle = '#a3b0d8'; g.font = '10px system-ui'; g.textAlign = 'center'; g.fillText(s.nom, x, y - 6); }
  }
  if (R < 2) { // trop petit : un point brillant
    if (!etoiles) { g.fillStyle = e.p.couleurs[0]; g.beginPath(); g.arc(cx, cy, Math.max(1, R), 0, 7); g.fill(); return; }
    const gr = g.createRadialGradient(cx, cy, 0, cx, cy, 8);
    gr.addColorStop(0, '#fff'); gr.addColorStop(0.3, e.p.couleurs[0]); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, 8, 0, 7); g.fill();
    g.fillStyle = '#a3b0d8'; g.font = '12px system-ui'; g.textAlign = 'center'; g.fillText(`${e.p.nom} : ${nf(R * 2, 1)} pixel`, cx, cy + 22);
    return;
  }
  const ry = R * (1 - e.p.aplati);
  const disque = (couleurs: string[]) => {
    const gr = g.createRadialGradient(cx - R * 0.3, cy - ry * 0.3, R * 0.1, cx, cy, R);
    gr.addColorStop(0, couleurs[0]); gr.addColorStop(1, couleurs[1]);
    g.fillStyle = gr; g.beginPath(); g.ellipse(cx, cy, R, ry, 0, 0, 7); g.fill();
  };
  // Anneaux de Saturne : moitié arrière, planète, moitié avant
  const anneaux = (moitie: 'arriere' | 'avant') => {
    if (e.anneaux === null) return;
    const s = Math.max(0.02, Math.abs(Math.sin(e.anneaux * DEG)));
    g.save(); g.beginPath();
    if (moitie === 'arriere') g.rect(0, 0, W, cy); else g.rect(0, cy, W, H);
    g.clip();
    for (const [r1, r2, c] of [[1.24, 1.53, 'rgba(200,180,140,.45)'], [1.53, 1.95, 'rgba(240,222,180,.95)'], [2.03, 2.27, 'rgba(220,200,160,.85)']] as [number, number, string][]) {
      // Anneau plat vu en biais : couronne écrasée verticalement par sin(inclinaison)
      g.fillStyle = c; g.beginPath();
      g.ellipse(cx, cy, r2 * R, r2 * R * s, 0, 0, 7); g.ellipse(cx, cy, r1 * R, r1 * R * s, 0, 0, 7, true);
      g.fill('evenodd');
    }
    g.restore();
  };
  anneaux('arriere');
  g.save(); g.beginPath(); g.ellipse(cx, cy, R, ry, 0, 0, 7); g.clip();
  disque(e.p.couleurs);
  switch (e.p.cle) {
    case 'soleil':
      for (const [x, y, t] of [[-0.3, 0.1, 0.05], [0.35, -0.2, 0.035], [0.1, 0.45, 0.025]]) { g.fillStyle = '#4a2a10'; g.beginPath(); g.arc(cx + x * R, cy + y * R, t * R, 0, 7); g.fill(); }
      { const lim = g.createRadialGradient(cx, cy, R * 0.6, cx, cy, R); lim.addColorStop(0, 'rgba(0,0,0,0)'); lim.addColorStop(1, 'rgba(120,40,0,.55)'); g.fillStyle = lim; g.fillRect(cx - R, cy - R, 2 * R, 2 * R); }
      break;
    case 'lune':
      for (const [x, y, t] of [[-0.25, -0.25, 0.28], [0.2, -0.35, 0.2], [0.3, 0.05, 0.18], [-0.05, 0.1, 0.22], [-0.4, 0.2, 0.16]]) { g.fillStyle = 'rgba(90,88,80,.45)'; g.beginPath(); g.ellipse(cx + x * R, cy + y * R, t * R, t * R * 0.8, 0.4, 0, 7); g.fill(); }
      g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.arc(cx - 0.1 * R, cy + 0.6 * R, 0.05 * R, 0, 7); g.fill(); // Tycho
      break;
    case 'jupiter':
      for (const [y, h, c] of [[-0.62, 0.1, 'rgba(150,100,70,.45)'], [-0.32, 0.16, 'rgba(160,100,60,.6)'], [0.12, 0.18, 'rgba(160,95,55,.65)'], [0.5, 0.08, 'rgba(150,105,75,.4)']] as [number, number, string][]) {
        g.fillStyle = c; g.fillRect(cx - R, cy + y * ry, 2 * R, h * ry);
      }
      g.fillStyle = 'rgba(190,90,60,.85)'; g.beginPath(); g.ellipse(cx + 0.3 * R, cy + 0.4 * ry, 0.13 * R, 0.07 * R, 0, 0, 7); g.fill(); // Grande Tache rouge
      break;
    case 'saturne':
      for (const [y, h] of [[-0.3, 0.12], [0.15, 0.1]]) { g.fillStyle = 'rgba(170,130,70,.35)'; g.fillRect(cx - R, cy + y * ry, 2 * R, h * ry); }
      break;
    case 'mars':
      for (const [x, y, t] of [[-0.2, 0.1, 0.3], [0.25, -0.1, 0.2], [0.05, 0.4, 0.18]]) { g.fillStyle = 'rgba(110,50,30,.5)'; g.beginPath(); g.ellipse(cx + x * R, cy + y * R, t * R, t * R * 0.6, 0.3, 0, 7); g.fill(); }
      g.fillStyle = '#fbf7f2'; g.beginPath(); g.ellipse(cx, cy - 0.88 * R, 0.32 * R, 0.14 * R, 0, 0, 7); g.fill(); // calotte polaire
      break;
  }
  // Phase : ombre côté opposé au Soleil
  if (e.p.cle !== 'soleil' && e.eclairee < 0.995) {
    const th = e.angleSoleil * DEG, k = e.eclairee;
    g.save(); g.translate(cx, cy); g.rotate(Math.atan2(-Math.cos(th), -Math.sin(th))); // +x vers le Soleil
    const rx = Math.abs(R * (2 * k - 1));
    g.fillStyle = 'rgba(2,3,10,.96)'; g.beginPath();
    g.arc(0, 0, R + 1, -Math.PI / 2, Math.PI / 2, true);
    g.ellipse(0, 0, rx, R + 1, 0, Math.PI / 2, -Math.PI / 2, k < 0.5);
    g.fill(); g.restore();
  }
  g.restore();
  anneaux('avant');
  if (e.p.cle === 'soleil') { g.strokeStyle = 'rgba(255,200,120,.25)'; g.lineWidth = 6; g.beginPath(); g.arc(cx, cy, R + 3, 0, 7); g.stroke(); }
}
