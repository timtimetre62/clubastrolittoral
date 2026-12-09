// Aurores boréales : prévision Kp en direct (NOAA), ovale sur le globe, simulation de l'horizon nord du club.
import * as A from 'astronomy-engine';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import terreUrl from 'world-atlas/land-110m.json?url';
import { entete, esc, $, lieuCourant, lire, ecrire } from './commun';
import {
  kpNecessaire, latGeomag, hauteurApparente, distanceOvale, ovaleModele, verdictAurore, echelleG, lirePrevisionKp,
  lireNoaa, probaOvation, AURORES_HISTORIQUES, couleurLongueurOnde, type PrevisionKp,
} from './meteores-calc';
import { melangeur } from './calculs';

entete('aurores.html');
const lieu = lieuCourant();
const obs = new A.Observer(lieu.lat, lieu.lon, lieu.alt);
const RAD = Math.PI / 180;
const nf = (x: number, n = 0) => x.toLocaleString('fr-FR', { maximumFractionDigits: n, minimumFractionDigits: n });
const fmtHeure = (d: Date) => d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
const fmtJour = (d: Date) => d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' });
const rgb = (c: number[], a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const kpTxt = (k: number) => nf(k, 1).replace(/,0$/, '');

const kpPhoto = kpNecessaire(lieu.lat, lieu.lon, 'photo');
const kpOeil = kpNecessaire(lieu.lat, lieu.lon, 'oeil');
const gm = latGeomag(lieu.lat, lieu.lon);

const app = document.createElement('main');
app.className = 'page';
document.body.append(app);
const style = document.createElement('style');
style.textContent = `
  .alerte { border-radius: 20px; padding: clamp(18px, 3vw, 28px); margin-bottom: 20px; display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 18px; align-items: center; }
  .alerte h2 { font-size: clamp(24px, 3.4vw, 36px); margin: 0 0 6px; line-height: 1.1; }
  .alerte p { margin: 0; max-width: 70ch; }
  .alerte.rien { background: linear-gradient(120deg, #141d4a, #0a1030); }
  .alerte.surveiller { background: linear-gradient(120deg, #2b3a1a, #142016); }
  .alerte.photo { background: linear-gradient(120deg, #135c3c, #0b2a2a 70%, #3a1640); }
  .alerte.oeil { background: linear-gradient(120deg, #19a35f, #0e4a46 60%, #7a1d5a); }
  .jauge { text-align: center; min-width: 140px; }
  .jauge b { display: block; font-size: 64px; line-height: 1; font-weight: 800; }
  .jauge small { color: #dfe6ff; }
  .chiffres { display: flex; gap: 28px; flex-wrap: wrap; margin-top: 12px; }
  .chiffres div small { display: block; color: #c6d0f0; font-size: 13px; }
  .chiffres div b { font-size: 22px; font-variant-numeric: tabular-nums; }
  .horizon-fig { min-height: 0; aspect-ratio: 21 / 8; }
  .commandes { display: flex; gap: 14px; flex-wrap: wrap; align-items: flex-end; margin: 10px 0 4px; }
  .commandes label { min-width: 260px; flex: 1; max-width: 460px; }
  .commandes .bascule button[aria-pressed=true] { background: #2c3c8a; border-color: #8a9ae0; }
  .globe-fig { aspect-ratio: 1; min-height: 0; max-width: 560px; margin: 0 auto; width: 100%; background: none; }
  .kp-fig { min-height: 0; height: 240px; background: none; }
  .kp-fig svg { width: 100%; height: 100%; }
  .couleurs-a { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 250px), 1fr)); gap: 10px; }
  .couleurs-a div { border-radius: 12px; padding: 12px 14px; background: var(--fond2); border: 1px solid var(--bord); border-left-width: 6px; }
  .couleurs-a small { display: block; color: var(--doux); }
  .histoire li { margin-bottom: 6px; }
  @media (max-width: 700px) { .alerte { grid-template-columns: minmax(0, 1fr); } }`;
document.head.append(style);

app.innerHTML = `
  <h1>Aurores boréales</h1>
  <p class="intro">Peut-on voir une aurore depuis ${esc(lieu.nom ?? 'chez nous')} ? Prévisions en direct de la NOAA, ovale auroral sur le globe et simulation de notre horizon nord. Ici, à ${nf(gm, 1)}° de latitude géomagnétique, il faut une forte tempête : Kp ${kpPhoto === null ? '> 9' : kpTxt(kpPhoto)} pour la photo, Kp ${kpOeil === null ? '> 9' : kpTxt(kpOeil)} à l’œil nu.</p>
  <div id="alerte" class="alerte rien"><div><h2>Lecture des prévisions…</h2></div></div>
  <h2>Notre horizon nord</h2>
  <p class="note">Faites varier l’indice Kp pour voir à quelle hauteur l’aurore monterait au-dessus de la mer, face au nord. L’appareil photo révèle des couleurs que l’œil, la nuit, perçoit à peine.</p>
  <div class="commandes">
    <label>Indice Kp : <b id="kp-v"></b><input type="range" id="kp" min="0" max="9" step="0.33" value="7"></label>
    <div class="bascule ligne"><button data-mode="oeil">À l’œil nu</button><button data-mode="photo">En photo</button></div>
  </div>
  <div class="fig horizon-fig"><canvas id="horizon"></canvas></div>
  <p class="note" id="horizon-note"></p>
  <div class="grille2" style="margin-top:22px">
    <section><h2>Prévision de l’indice Kp sur 3 jours</h2><div class="fig kp-fig" id="kp-graph"><p class="note">Chargement…</p></div>
      <p class="note">Valeurs NOAA par tranches de 3 heures, en heure locale. Les lignes indiquent le seuil photo et le seuil œil nu pour le club.</p></section>
    <section><h2>L’ovale auroral</h2><div class="fig globe-fig"><canvas id="globe"></canvas></div><p class="note" id="globe-note"></p></section>
  </div>
  <h2 style="margin-top:22px">Pourquoi ces couleurs ?</h2>
  <p class="intro">Le vent solaire précipite des électrons dans la haute atmosphère, qui font briller l’oxygène et l’azote. Chaque gaz, à chaque altitude, a sa couleur. C’est la même raie verte de l’oxygène que dans la traînée des météores rapides.</p>
  <div class="couleurs-a">
    <div style="border-left-color:${rgb(couleurLongueurOnde(558))}"><b>Vert · oxygène 557,7 nm</b><small>Entre 100 et 250 km. La couleur la plus fréquente, la plus visible à l’œil.</small></div>
    <div style="border-left-color:#ff4a4a"><b>Rouge · oxygène 630 nm</b><small>Au-dessus de 250 km. C’est elle qu’on voit depuis la France : le haut de l’aurore dépasse l’horizon.</small></div>
    <div style="border-left-color:#ff6fd0"><b>Rose · azote</b><small>Bordure basse des rideaux lors des tempêtes intenses, vers 90 km.</small></div>
    <div style="border-left-color:#7a7aff"><b>Bleu et violet · azote ionisé 391 et 428 nm</b><small>Sommets éclairés par le Soleil, juste après le crépuscule.</small></div>
  </div>
  <div class="grille2" style="margin-top:22px">
    <section class="panneau"><h2>Réussir la photo depuis le Boulonnais</h2><ul>
      <li>Un horizon nord dégagé et sombre : le Cap Blanc-Nez, les dunes de la Slack ou la plage face à la mer du Nord.</li>
      <li>Au téléphone : mode nuit, pose de 3 à 10 secondes, appareil posé. L’écran montre souvent ce que l’œil ne voit pas.</li>
      <li>À l’appareil photo : grand-angle, f/2,8, 1 600 à 3 200 ISO, 5 à 15 secondes, mise au point sur une étoile.</li>
      <li>Vérifiez le vent solaire : une composante Bz franchement négative (vers le sud) pendant plus d’une heure ouvre la porte aux aurores.</li>
    </ul><div class="ligne"><a class="bouton" href="https://www.swpc.noaa.gov/products/aurora-30-minute-forecast" target="_blank" rel="noopener">Prévision NOAA 30 min</a>
      <a class="bouton" href="https://www.swpc.noaa.gov/products/planetary-k-index" target="_blank" rel="noopener">Indice Kp NOAA</a></div></section>
    <section><h2>Elles sont venues jusqu’ici</h2><ul class="histoire">${AURORES_HISTORIQUES.map(([d, t]) => `<li><b>${d}</b> · ${esc(t)}</li>`).join('')}</ul></section>
  </div>`;

// ---------------------------------------------------------------- Nuit à venir

function nuitAVenir(now: Date): [Date, Date] {
  const ch = (dir: number, t: Date) => A.SearchAltitude(A.Body.Sun, obs, dir, t, 2, -12)?.date ?? null;
  let soir = ch(-1, new Date(now.getTime() - 16 * 3600e3)), matin = soir && ch(+1, soir);
  if (soir && matin && matin < now) { soir = ch(-1, now); matin = soir && ch(+1, soir); }
  if (soir && matin) return [soir, matin];
  const s = new Date(now); s.setHours(22, 0, 0, 0);
  return [s, new Date(s.getTime() + 6 * 3600e3)];
}
const [soir, matin] = nuitAVenir(new Date());

// ---------------------------------------------------------------- Données NOAA (avec cache de 15 min)

const NOAA = 'https://services.swpc.noaa.gov/';
async function charger<T>(chemin: string, cle: string): Promise<T> {
  const c = lire<{ t: number; d: T } | null>(cle, null);
  if (c && Date.now() - c.t < 15 * 60e3) return c.d;
  try {
    const r = await fetch(NOAA + chemin);
    if (!r.ok) throw new Error(String(r.status));
    const txt = (await r.text()).trim();
    let d: T;
    try { d = JSON.parse(txt) as T; } catch { d = JSON.parse(`[${txt}]`) as T; } // anciens fichiers « résumé » sans crochets
    if (cle !== 'ovation') ecrire(cle, { t: Date.now(), d }); // l'ovale est trop gros pour le stockage local
    return d;
  } catch (e) {
    if (c) return c.d;
    throw e;
  }
}
const premier = (brut: unknown) => { const l = lireNoaa(Array.isArray(brut) ? brut : [brut]); return l[l.length - 1] ?? {}; };

let prevision: PrevisionKp[] = [];
let kpChoisi = 7, modeVue: 'oeil' | 'photo' = lire('auroreMode', 'photo');
let ovation: [number, number, number][] | null = null;
let ovationHeure = '';

async function demarrer() {
  try {
    prevision = lirePrevisionKp(await charger<unknown>('products/noaa-planetary-k-index-forecast.json', 'kpPrevision'));
  } catch { prevision = []; }
  let bz: number | null = null, bt: number | null = null, vit: number | null = null;
  try { const m = premier(await charger('products/summary/solar-wind-mag-field.json', 'ventMag')); bz = Number(m.bz_gsm ?? m.Bz); bt = Number(m.bt ?? m.Bt); } catch { /* indisponible */ }
  try { const s = premier(await charger('products/summary/solar-wind-speed.json', 'ventVit')); vit = Number(s.proton_speed ?? s.WindSpeed); } catch { /* indisponible */ }
  alerte(bz, bt, vit);
  grapheKp();
  try {
    const o = await charger<{ 'Forecast Time'?: string; coordinates: [number, number, number][] }>('json/ovation_aurora_latest.json', 'ovation');
    ovation = o.coordinates; ovationHeure = o['Forecast Time'] ?? '';
  } catch { ovation = null; }
  sourceGlobe = ovation ? 'direct' : 'modele';
  dessinerGlobe();
}

function alerte(bz: number | null, bt: number | null, vit: number | null) {
  const el = $('#alerte');
  if (!prevision.length) {
    el.className = 'alerte rien';
    el.innerHTML = `<div><h2>Prévisions indisponibles</h2><p>Les données de la NOAA n’ont pas pu être chargées (connexion internet nécessaire). La simulation et l’ovale théorique restent utilisables.</p></div>`;
    return;
  }
  const now = Date.now();
  const actuel = [...prevision].reverse().find((p) => p.date.getTime() <= now && p.nature !== 'prévu') ?? prevision[0];
  const nuit = prevision.filter((p) => p.date.getTime() + 3 * 3600e3 > soir.getTime() && p.date < matin);
  const kpNuit = Math.max(0, ...nuit.map((p) => p.kp));
  const max3j = prevision.filter((p) => p.date.getTime() > now).reduce((a, p) => (p.kp > a.kp ? p : a), { kp: 0, date: new Date() } as PrevisionKp);
  const niv = verdictAurore(lieu.lat, lieu.lon, kpNuit);
  const TXT = {
    rien: ['Pas d’aurore attendue chez nous', `Kp ${kpTxt(kpNuit)} au plus fort de la nuit : l’ovale reste au-dessus de la Scandinavie et de l’Écosse.`],
    surveiller: ['À surveiller', `Kp jusqu’à ${kpTxt(kpNuit)} cette nuit : il manque encore un peu pour le Boulonnais, mais une poussée reste possible. Gardez un œil sur le vent solaire.`],
    photo: ['Aurore possible en photo !', `Kp ${kpTxt(kpNuit)} attendu cette nuit : pointez un appareil photo vers le nord, au ras de l’horizon, loin des lumières.`],
    oeil: ['Alerte aurore : visible à l’œil nu !', `Kp ${kpTxt(kpNuit)} attendu : tempête géomagnétique majeure. Sortez dès la nuit tombée et regardez vers le nord.`],
  }[niv];
  el.className = `alerte ${niv}`;
  el.innerHTML = `<div><h2>${TXT[0]}</h2><p>${TXT[1]}</p>
    <div class="chiffres"><div><small>Kp actuel</small><b>${kpTxt(actuel.kp)}</b> ${echelleG(actuel.kp)}</div>
    <div><small>Nuit noire</small><b>${fmtHeure(soir)} – ${fmtHeure(matin)}</b></div>
    <div><small>Maximum sur 3 jours</small><b>Kp ${kpTxt(max3j.kp)}</b> ${max3j.kp ? `${fmtJour(max3j.date)} ${fmtHeure(max3j.date)}` : ''}</div>
    ${bz !== null && Number.isFinite(bz) ? `<div><small>Champ du vent solaire (Bz)</small><b style="color:${bz <= -10 ? '#5fd39a' : 'inherit'}">${nf(bz, 0)} nT</b>${bt !== null && Number.isFinite(bt) ? ` <small style="display:inline">sur ${nf(bt)} nT</small>` : ''}</div>` : ''}
    ${vit !== null && Number.isFinite(vit) ? `<div><small>Vitesse du vent solaire</small><b>${nf(vit)} km/s</b></div>` : ''}</div></div>
    <div class="jauge"><b>${kpTxt(kpNuit)}</b><small>Kp max cette nuit</small></div>`;
  kpChoisi = Math.max(kpNuit, 5);
  ($('#kp') as HTMLInputElement).value = String(kpChoisi);
  majKp();
}

function grapheKp() {
  const el = $('#kp-graph');
  if (!prevision.length) { el.innerHTML = '<p class="note">Prévision indisponible hors connexion.</p>'; return; }
  const pts = prevision.filter((p) => p.date.getTime() > Date.now() - 24 * 3600e3);
  const W = 720, H = 240, g = 34, bw = (W - g - 8) / pts.length;
  const y = (k: number) => H - 26 - (k / 9) * (H - 40);
  const couleur = (k: number) => k >= 7 ? '#ff5c8a' : k >= 5 ? '#ffd166' : k >= 4 ? '#c9e36b' : '#5fd39a';
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Indice Kp prévu">`;
  for (let k = 0; k <= 9; k += 3) s += `<line x1="${g}" x2="${W}" y1="${y(k)}" y2="${y(k)}" stroke="#ffffff14"/><text x="${g - 8}" y="${y(k) + 5}" fill="#a3b0d8" font-size="14" text-anchor="end">${k}</text>`;
  pts.forEach((p, i) => {
    const x = g + i * bw;
    s += `<rect x="${x + 1}" y="${y(p.kp)}" width="${bw - 2}" height="${y(0) - y(p.kp)}" rx="2" fill="${couleur(p.kp)}" opacity="${p.nature === 'prévu' ? 0.65 : 1}"><title>${fmtJour(p.date)} ${fmtHeure(p.date)} : Kp ${kpTxt(p.kp)} (${p.nature})</title></rect>`;
    if (p.date.getHours() < 3 && i > 0) s += `<line x1="${x}" x2="${x}" y1="10" y2="${H - 22}" stroke="#ffffff30"/><text x="${x + 4}" y="${H - 6}" fill="#a3b0d8" font-size="14">${fmtJour(p.date)}</text>`;
  });
  for (const [k, t, c] of [[kpPhoto, 'photo', '#5fe3d9'], [kpOeil, 'œil nu', '#ff8ad8']] as [number | null, string, string][]) {
    if (k === null) continue;
    s += `<line x1="${g}" x2="${W}" y1="${y(k)}" y2="${y(k)}" stroke="${c}" stroke-dasharray="6 5" stroke-width="2"/><text x="${W - 4}" y="${y(k) - 6}" fill="${c}" font-size="14" text-anchor="end">seuil ${t} au club</text>`;
  }
  const xn = g + pts.findIndex((p) => p.date.getTime() > Date.now()) * bw;
  if (xn > g) s += `<line x1="${xn}" x2="${xn}" y1="6" y2="${H - 22}" stroke="#ffd166" stroke-width="2"/><text x="${xn + 4}" y="20" fill="#ffd166" font-size="13">maintenant</text>`;
  el.innerHTML = s + '</svg>';
}

// ---------------------------------------------------------------- Horizon nord simulé

const alea = melangeur(7);
const ETOILES_H = Array.from({ length: 260 }, () => ({ x: alea(), y: alea() ** 1.3, m: alea() }));

function majKp() {
  kpChoisi = +($('#kp') as HTMLInputElement).value;
  $('#kp-v').textContent = `${kpTxt(Math.round(kpChoisi * 3) / 3)} ${echelleG(kpChoisi)}`;
  document.querySelectorAll<HTMLElement>('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === modeVue)));
  const d = distanceOvale(lieu.lat, lieu.lon, kpChoisi);
  const hRouge = hauteurApparente(d, 400), hVert = hauteurApparente(d, 220);
  const seuil = modeVue === 'photo' ? kpPhoto : kpOeil;
  $('#horizon-note').textContent = seuil !== null && kpChoisi + 0.01 < seuil
    ? `Kp ${kpTxt(Math.round(kpChoisi * 3) / 3)} : l’ovale passe à ${nf(Math.round(d / 10) * 10)} km au nord, trop loin. ${modeVue === 'oeil' ? 'Rien de visible à l’œil nu.' : 'Même l’appareil photo ne verra rien.'}`
    : `Kp ${kpTxt(Math.round(kpChoisi * 3) / 3)} : l’ovale est à ${d > 0 ? `${nf(Math.round(d / 10) * 10)} km au nord` : 'la verticale du club'}. Le rouge monte à ${nf(Math.max(0, hRouge))}° au-dessus de l’horizon${hVert > 0 ? `, le vert à ${nf(hVert)}°` : ', le vert reste caché sous l’horizon'}.`;
  if (sourceGlobe === 'modele') dessinerGlobe();
}
$('#kp').addEventListener('input', () => { sourceGlobe = 'modele'; majKp(); });
document.querySelectorAll<HTMLElement>('[data-mode]').forEach((b) => b.addEventListener('click', () => { modeVue = b.dataset.mode as 'oeil' | 'photo'; ecrire('auroreMode', modeVue); majKp(); }));

function preparer(c: HTMLCanvasElement) {
  const dpr = window.devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight;
  if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
  const ctx = c.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}

function dessinerHorizon(t: number) {
  const c = $('#horizon') as HTMLCanvasElement;
  const { ctx, w, h } = preparer(c);
  const yH = h * 0.78, champ = 140, degPx = w / champ; // champ horizontal 140°, même échelle en hauteur
  const ciel = ctx.createLinearGradient(0, 0, 0, yH);
  ciel.addColorStop(0, '#02040c'); ciel.addColorStop(1, '#0b1430');
  ctx.fillStyle = ciel; ctx.fillRect(0, 0, w, yH);
  for (const e of ETOILES_H) { ctx.fillStyle = `rgba(255,255,255,${0.25 + 0.6 * e.m})`; ctx.fillRect(e.x * w, e.y * yH, e.m > 0.9 ? 2 : 1.2, e.m > 0.9 ? 2 : 1.2); }
  // Étoile Polaire, plein nord à la hauteur de la latitude.
  const yPol = yH - lieu.lat * degPx;
  if (yPol > 0) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(w / 2, yPol, 2.4, 0, 2 * Math.PI); ctx.fill(); ctx.fillStyle = '#a3b0d8'; ctx.font = '13px system-ui'; ctx.textAlign = 'center'; ctx.fillText('Polaire', w / 2, yPol - 8); }

  const seuilPhoto = kpPhoto ?? 9.5;
  const force = Math.max(0, Math.min(1, (kpChoisi - seuilPhoto + 0.8) / 2.5));
  const oeil = modeVue === 'oeil';
  const visOeil = oeil ? Math.max(0, Math.min(1, (kpChoisi - (kpOeil ?? 9.5) + 0.6) / 2)) : 1;
  const intens = force * visOeil;
  const reflets: [number, number, number, number][] = [];
  if (intens > 0.01) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const d0 = distanceOvale(lieu.lat, lieu.lon, kpChoisi);
    const col = 3;
    for (let x = 0; x < w; x += col) {
      const az = (x / w - 0.5) * champ;
      const d = d0 / Math.max(0.35, Math.cos(az * RAD * 0.9)); // l'ovale s'éloigne sur les côtés
      const hBas = hauteurApparente(d, 100), hVert = hauteurApparente(d, 230), hHaut = hauteurApparente(d, 420);
      if (hHaut <= 0) continue;
      // Rayons : ondulations lentes qui se déplacent, comme les rideaux.
      const rai = 0.55 + 0.45 * Math.sin(x * 0.045 + t * 0.0007) * Math.sin(x * 0.013 - t * 0.0004) + 0.25 * Math.sin(x * 0.21 + t * 0.002);
      const a = Math.max(0, Math.min(1, rai)) * intens;
      const ybas = yH - Math.max(-1, hBas) * degPx, yvert = yH - hVert * degPx, yhaut = yH - hHaut * degPx;
      const g = ctx.createLinearGradient(0, ybas, 0, yhaut);
      const vert = oeil ? [150, 200, 170] : [60, 255, 120], rouge = oeil ? [150, 110, 120] : [255, 40, 70], rose = oeil ? [170, 150, 170] : [255, 90, 200];
      const fVert = Math.max(0, Math.min(1, (ybas - yvert) / Math.max(1, ybas - yhaut)));
      if (hBas > 0 && kpChoisi >= 8.3) g.addColorStop(0, rgb(rose, 0.5 * a)); else g.addColorStop(0, rgb(hVert > 0 ? vert : rouge, (hVert > 0 ? 0.55 : 0.35) * a));
      if (hVert > 0) g.addColorStop(fVert * 0.8, rgb(vert, 0.45 * a));
      g.addColorStop(Math.min(0.97, Math.max(0.05, fVert + 0.08)), rgb(rouge, (oeil ? 0.25 : 0.45) * a));
      g.addColorStop(1, rgb(rouge, 0));
      ctx.fillStyle = g; ctx.fillRect(x, yhaut, col, Math.min(ybas, yH) - yhaut);
      reflets.push([x, yhaut, Math.min(ybas, yH), a]);
    }
    // Lueur diffuse au ras de l'horizon
    const lueur = ctx.createLinearGradient(0, yH - 40 * degPx * 0.3, 0, yH);
    lueur.addColorStop(0, rgb(oeil ? [120, 110, 120] : [255, 50, 80], 0)); lueur.addColorStop(1, rgb(oeil ? [120, 120, 120] : [255, 50, 80], 0.25 * intens));
    ctx.fillStyle = lueur; ctx.fillRect(0, yH - 40 * degPx * 0.3, w, 40 * degPx * 0.3);
    ctx.restore();
  }
  // Mer et reflets
  const mer = ctx.createLinearGradient(0, yH, 0, h);
  mer.addColorStop(0, '#0a1226'); mer.addColorStop(1, '#03060f');
  ctx.fillStyle = mer; ctx.fillRect(0, yH, w, h - yH);
  if (reflets.length) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const [x, , , a] of reflets) {
      const g = ctx.createLinearGradient(0, yH, 0, h);
      g.addColorStop(0, rgb(oeil ? [120, 150, 140] : [60, 220, 120], 0.18 * a)); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(x, yH + 2 + 2 * Math.sin(x * 0.3 + t * 0.003), 3, h - yH);
    }
    ctx.restore();
  }
  // Falaise du Cap Blanc-Nez à gauche et dune avec observateurs à droite
  ctx.fillStyle = '#010205';
  ctx.beginPath(); ctx.moveTo(0, yH - h * 0.2); ctx.quadraticCurveTo(w * 0.1, yH - h * 0.22, w * 0.17, yH - h * 0.05); ctx.lineTo(w * 0.22, yH); ctx.lineTo(0, yH); ctx.closePath(); ctx.fill();
  ctx.fillRect(0, yH, w * 0.22, h);
  ctx.beginPath(); ctx.moveTo(w * 0.62, h); ctx.quadraticCurveTo(w * 0.8, h * 0.84, w, h * 0.86); ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
  // Observateur et télescope
  const ox = w * 0.84, oy = h * 0.86;
  ctx.beginPath(); ctx.arc(ox, oy - 34, 5, 0, 2 * Math.PI); ctx.fill(); ctx.fillRect(ox - 4, oy - 29, 8, 22);
  ctx.save(); ctx.translate(ox + 22, oy - 18); ctx.rotate(-0.6); ctx.fillRect(-3, -16, 6, 26); ctx.restore();
  ctx.lineWidth = 2; ctx.strokeStyle = '#010205'; ctx.beginPath(); ctx.moveTo(ox + 22, oy - 12); ctx.lineTo(ox + 14, oy); ctx.moveTo(ox + 22, oy - 12); ctx.lineTo(ox + 30, oy); ctx.stroke();
  // Repères
  ctx.fillStyle = '#d6def8'; ctx.font = '700 15px system-ui'; ctx.textAlign = 'center';
  for (const [t2, az] of [['NO', -45], ['N', 0], ['NE', 45]] as [string, number][]) ctx.fillText(t2, w / 2 + az * degPx, yH + 20);
  ctx.fillStyle = '#a3b0d8'; ctx.font = '13px system-ui'; ctx.textAlign = 'left';
  for (const a of [10, 20, 30]) { const yy = yH - a * degPx; if (yy > 10) { ctx.fillText(`${a}°`, w * 0.23, yy + 4); ctx.fillStyle = '#ffffff10'; ctx.fillRect(w * 0.26, yy, w * 0.74, 1); ctx.fillStyle = '#a3b0d8'; } }
}

// ---------------------------------------------------------------- Globe

let terre: [number, number][][] = [];
let sourceGlobe: 'direct' | 'modele' = 'modele';
const CENTRE = { lat: 64, lon: -8 };

function proj(lat: number, lon: number, R: number, cx: number, cy: number): [number, number, boolean] {
  const p = lat * RAD, l = (lon - CENTRE.lon) * RAD, p0 = CENTRE.lat * RAD;
  const cosc = Math.sin(p0) * Math.sin(p) + Math.cos(p0) * Math.cos(p) * Math.cos(l);
  return [cx + R * Math.cos(p) * Math.sin(l), cy - R * (Math.cos(p0) * Math.sin(p) - Math.sin(p0) * Math.cos(p) * Math.cos(l)), cosc > 0];
}

function dessinerGlobe() {
  const c = document.getElementById('globe') as HTMLCanvasElement | null;
  if (!c || !c.clientWidth) return;
  const { ctx, w, h } = preparer(c);
  const R = Math.min(w, h) / 2 - 6, cx = w / 2, cy = h / 2;
  ctx.clearRect(0, 0, w, h);
  const halo = ctx.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 1.04);
  halo.addColorStop(0, '#2a4a9a40'); halo.addColorStop(1, '#2a4a9a00');
  ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(cx, cy, R * 1.04, 0, 2 * Math.PI); ctx.fill();
  ctx.fillStyle = '#0a1a3a'; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 2 * Math.PI); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, 2 * Math.PI); ctx.clip();
  // Terres
  ctx.fillStyle = '#25384f'; ctx.strokeStyle = '#4d6a8a'; ctx.lineWidth = 0.7;
  for (const anneau of terre) {
    ctx.beginPath(); let ouvert = false;
    for (const [lo, la] of anneau) {
      const [x, y, vis] = proj(la, lo, R, cx, cy);
      if (!vis) { ouvert = false; continue; }
      if (!ouvert) { ctx.moveTo(x, y); ouvert = true; } else ctx.lineTo(x, y);
    }
    ctx.fill(); ctx.stroke();
  }
  // Nuit : ombre là où le Soleil est sous l'horizon.
  const date = new Date();
  const sol = A.Equator(A.Body.Sun, date, new A.Observer(0, 0, 0), true, true);
  const gst = A.SiderealTime(date);
  const latS = sol.dec, lonS = (((sol.ra - gst) * 15 + 540) % 360) - 180;
  for (let la = -10; la <= 90; la += 2) {
    for (let lo = -180; lo < 180; lo += 2) {
      const cz = Math.sin(la * RAD) * Math.sin(latS * RAD) + Math.cos(la * RAD) * Math.cos(latS * RAD) * Math.cos((lo - lonS) * RAD);
      if (cz > 0.1) continue;
      const [x, y, vis] = proj(la + 1, lo + 1, R, cx, cy);
      if (!vis) continue;
      ctx.fillStyle = `rgba(0,0,8,${cz < -0.1 ? 0.45 : 0.25})`;
      ctx.fillRect(x - 4, y - 4, 8, 8);
    }
  }
  // Ovale auroral
  ctx.globalCompositeOperation = 'lighter';
  const points: [number, number, number][] = [];
  if (sourceGlobe === 'direct' && ovation) {
    for (const [lo, la, p] of ovation) if (la >= 30 && p >= 3) points.push([lo > 180 ? lo - 360 : lo, la, p]);
  } else {
    for (let la = 30; la <= 90; la += 1) for (let lo = -180; lo < 180; lo += 1) { const p = ovaleModele(la, lo, kpChoisi, date); if (p >= 3) points.push([lo, la, p]); }
  }
  for (const [lo, la, p] of points) {
    const [x, y, vis] = proj(la, lo, R, cx, cy);
    if (!vis) continue;
    const a = Math.min(1, p / 60);
    ctx.fillStyle = p > 50 ? `rgba(255,80,120,${0.35 * a})` : `rgba(60,255,130,${0.35 * a})`;
    const s = (R / 90) * 1.6;
    ctx.fillRect(x - s / 2, y - s / 2, s, s);
  }
  ctx.globalCompositeOperation = 'source-over';
  // Le club
  const [x, y] = proj(lieu.lat, lieu.lon, R, cx, cy);
  ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(x, y, 5, 0, 2 * Math.PI); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.beginPath(); ctx.arc(x, y, 10, 0, 2 * Math.PI); ctx.stroke();
  ctx.font = '700 14px system-ui'; ctx.textAlign = 'left'; ctx.fillText('Club', x + 13, y + 5);
  ctx.restore();
  ctx.strokeStyle = '#5a6ac0'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 2 * Math.PI); ctx.stroke();
  const note = document.getElementById('globe-note');
  if (note) {
    const proba = sourceGlobe === 'direct' && ovation ? probaOvation(ovation, lieu.lat, lieu.lon) : null;
    note.innerHTML = sourceGlobe === 'direct'
      ? `Prévision OVATION de la NOAA pour ${ovationHeure ? fmtHeure(new Date(ovationHeure.endsWith('Z') ? ovationHeure : ovationHeure + 'Z')) : 'la prochaine demi-heure'}. Probabilité maximale dans notre ciel nord : ${proba} %. <button id="g-modele" style="min-height:32px;padding:2px 10px">Voir le modèle selon Kp</button>`
      : `Ovale théorique pour Kp ${kpTxt(Math.round(kpChoisi * 3) / 3)} (modèle simplifié), zone de nuit assombrie. ${ovation ? '<button id="g-direct" style="min-height:32px;padding:2px 10px">Revenir aux données en direct</button>' : ''}`;
    document.getElementById('g-modele')?.addEventListener('click', () => { sourceGlobe = 'modele'; dessinerGlobe(); });
    document.getElementById('g-direct')?.addEventListener('click', () => { sourceGlobe = 'direct'; dessinerGlobe(); });
  }
}

fetch(terreUrl).then((r) => r.json()).then((topo: Topology<{ land: GeometryCollection }>) => {
  const f = feature(topo, topo.objects.land) as unknown as { features: { geometry: { type: string; coordinates: number[][][] | number[][][][] } }[] };
  for (const ft of f.features) {
    const g = ft.geometry;
    const polys = (g.type === 'Polygon' ? [g.coordinates] : g.coordinates) as number[][][][];
    for (const p of polys) for (const anneau of p) terre.push(anneau as [number, number][]);
  }
  dessinerGlobe();
}).catch(() => { terre = []; });

// ---------------------------------------------------------------- Démarrage

majKp();
const boucle = (t: number) => { if (!document.hidden) dessinerHorizon(t); requestAnimationFrame(boucle); };
requestAnimationFrame(boucle);
window.addEventListener('resize', () => dessinerGlobe());
demarrer();
