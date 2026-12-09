// Étoiles filantes et bolides : ce soir, ciel animé, comptage IMO, signalement de bolide, couleurs et matière.
import * as A from 'astronomy-engine';
import { entete, esc, $, lieuCourant, lire, ecrire, chargerEtoiles, couleurCI, type Etoile } from './commun';
import {
  ESSAIMS_IMO, essaimsDeLaNuit, sporadiques, horizontal, zhrObserve, radiantDuJour, actif, zhrDuJour, associerBolide,
  classeVitesse, couleurMeteore, RAIES, poidsRaies, couleurLongueurOnde, COULEURS_TEMOIN, METEORITES,
  type Essaim, type EssaimDuSoir, type PointCiel,
} from './meteores-calc';
import { cardinal } from './calculs';

entete('meteores.html');
const lieu = lieuCourant();
const obs = new A.Observer(lieu.lat, lieu.lon, lieu.alt);
const RAD = Math.PI / 180;
const fmtHeure = (d: Date) => d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
const fmtJour = (d: Date) => d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
const nf = (x: number, n = 0) => x.toLocaleString('fr-FR', { maximumFractionDigits: n, minimumFractionDigits: n });
const rgb = (c: number[], a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

const app = document.createElement('main');
app.className = 'page';
document.body.append(app);
const style = document.createElement('style');
style.textContent = `
  .onglets { display: flex; gap: 6px; flex-wrap: wrap; margin: 6px 0 18px; }
  .onglets button[aria-selected=true] { background: var(--accent); color: #1b1500; border-color: var(--accent); font-weight: 700; }
  .vue[hidden] { display: none; }
  .dome-fig { aspect-ratio: 1; min-height: 0; max-width: 640px; width: 100%; margin: 0 auto; background: none; }
  .ciel-grand { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); gap: 22px; align-items: start; }
  .horloge { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; margin-top: 10px; color: var(--doux); font-size: 15px; }
  .horloge b { color: var(--texte); font-variant-numeric: tabular-nums; font-size: 20px; }
  .essaim { display: grid; grid-template-columns: 12px minmax(0, 1fr) auto; gap: 12px; padding: 12px 4px; border-bottom: 1px solid #ffffff12; align-items: start; }
  .essaim i { width: 12px; height: 12px; border-radius: 50%; margin-top: 7px; }
  .essaim b { font-size: 19px; }
  .essaim small { color: var(--doux); display: block; }
  .essaim .taux { text-align: right; font-size: 26px; font-weight: 800; color: var(--accent); line-height: 1.1; }
  .essaim .taux span { display: block; font-size: 13px; font-weight: 400; color: var(--doux); }
  .frise { position: relative; height: 210px; margin-top: 6px; }
  .frise svg { width: 100%; height: 100%; display: block; }
  .gros { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 200px), 1fr)); gap: 12px; margin: 14px 0; }
  .gros button { min-height: 120px; flex-direction: column; justify-content: center; font-size: 20px; font-weight: 700; border-width: 2px; border-radius: 18px; }
  .gros button span { font-size: 40px; font-variant-numeric: tabular-nums; }
  .gros button small { font-size: 13px; font-weight: 400; color: var(--doux); }
  .gros button:active { transform: scale(.97); }
  .mags { display: flex; gap: 4px; flex-wrap: wrap; align-items: center; }
  .mags button { min-width: 44px; justify-content: center; padding: 6px 8px; }
  .mags button[aria-pressed=true], .puces button[aria-pressed=true] { background: #2c3c8a; border-color: #8a9ae0; }
  .chrono-cpt { font-size: 32px; font-weight: 800; font-variant-numeric: tabular-nums; }
  .etat { display: flex; gap: 24px; flex-wrap: wrap; align-items: baseline; margin: 10px 0; }
  .etat div small { display: block; color: var(--doux); font-size: 13px; }
  .puces { display: flex; gap: 6px; flex-wrap: wrap; }
  .puces button { padding: 6px 12px; }
  .puces button i { width: 14px; height: 14px; border-radius: 50%; border: 1px solid #fff5; }
  .form-bolide { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 210px), 1fr)); gap: 12px; margin-bottom: 12px; }
  .case { flex-direction: row; align-items: center; gap: 8px; color: var(--texte); }
  .case input { width: 20px; height: 20px; }
  .resultat { border-left: 4px solid var(--accent); padding: 4px 0 4px 14px; margin: 12px 0; }
  .resultat h3 { margin: 0 0 4px; }
  .carnet li { padding: 8px 0; border-bottom: 1px solid #ffffff12; }
  .spectre-fig { min-height: 0; height: 190px; }
  .meteore-fig { min-height: 0; height: 150px; }
  .raies { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr)); gap: 10px; }
  .raie { background: var(--fond2); border: 1px solid var(--bord); border-radius: 12px; padding: 10px 12px; display: grid; grid-template-columns: 42px minmax(0, 1fr); gap: 10px; }
  .raie .el { width: 42px; height: 42px; border-radius: 10px; display: grid; place-items: center; font-weight: 800; color: #000; font-size: 18px; }
  .raie small { color: var(--doux); display: block; }
  .barre-met { display: flex; height: 38px; border-radius: 10px; overflow: hidden; margin: 10px 0; }
  .barre-met div { display: grid; place-items: center; font-size: 13px; font-weight: 700; color: #000; overflow: hidden; white-space: nowrap; }
  .cartes-met { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr)); gap: 12px; }
  .cartes-met div { background: var(--fond2); border: 1px solid var(--bord); border-radius: 12px; padding: 12px 14px; }
  .cartes-met b { display: flex; align-items: center; gap: 8px; }
  .cartes-met i { width: 16px; height: 16px; border-radius: 4px; flex: none; }
  .cartes-met p { margin: 6px 0 0; color: var(--doux); font-size: 15px; }
  .vitesses { display: flex; gap: 6px; flex-wrap: wrap; margin: 8px 0; }
  @media (max-width: 900px) { .ciel-grand { grid-template-columns: minmax(0, 1fr); } }`;
document.head.append(style);

// ---------------------------------------------------------------- La nuit à venir

function nuitAVenir(now: Date): [Date, Date] {
  const cherche = (dir: number, t: Date, h: number) => A.SearchAltitude(A.Body.Sun, obs, dir, t, 2, h)?.date ?? null;
  for (const h of [-12, -6]) {
    let soir = cherche(-1, new Date(now.getTime() - 16 * 3600e3), h);
    let matin = soir && cherche(+1, soir, h);
    if (soir && matin && matin < now) { soir = cherche(-1, now, h); matin = soir && cherche(+1, soir, h); }
    if (soir && matin) return [soir, matin];
  }
  const s = new Date(now); s.setHours(22, 0, 0, 0);
  return [s, new Date(s.getTime() + 7 * 3600e3)];
}
const maintenant = new Date();
const [soir, matin] = nuitAVenir(maintenant);
const nuitEnCours = maintenant >= soir && maintenant <= matin;

const LM: [number, string][] = [[4.5, 'Ville éclairée (Lm 4,5)'], [5.5, 'Périphérie, Boulonnais (Lm 5,5)'], [6, 'Campagne (Lm 6)'], [6.5, 'Ciel parfait (Lm 6,5)']];
let lm = lire('meteoLm', 5.5);
const COULEURS_ESSAIM = ['#ffd166', '#7fb2ff', '#5fd39a', '#ff8a5c', '#c08bff', '#5fe3d9'];
const couleurEssaim = (code: string) => code === 'SPO' ? '#a3b0d8' : COULEURS_ESSAIM[ESSAIMS_IMO.findIndex((e) => e.code === code) % COULEURS_ESSAIM.length];

app.innerHTML = `
  <h1>Étoiles filantes et bolides</h1>
  <p class="intro">Les essaims actifs, le ciel animé de la nuit, le comptage façon IMO, le signalement d’un bolide et ce que racontent leurs couleurs. Calculé pour ${esc(lieu.nom ?? 'votre lieu')}.</p>
  <div class="onglets" role="tablist">
    <button role="tab" data-v="soir">Ce soir</button><button role="tab" data-v="compter">Compter</button>
    <button role="tab" data-v="bolide">J’ai vu un bolide !</button><button role="tab" data-v="couleurs">Couleurs et matière</button>
  </div>
  <section class="vue" id="v-soir"></section><section class="vue" id="v-compter"></section>
  <section class="vue" id="v-bolide"></section><section class="vue" id="v-couleurs"></section>`;

let vue = lire('meteoVue', 'soir');
function montrer(v: string) {
  vue = v; ecrire('meteoVue', v);
  document.querySelectorAll<HTMLElement>('[data-v]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.v === v)));
  document.querySelectorAll<HTMLElement>('.vue').forEach((s) => (s.hidden = s.id !== `v-${v}`));
  if (v === 'bolide') dessinerDomeBolide();
  if (v === 'couleurs') dessinerSpectre();
}
document.querySelectorAll<HTMLElement>('[data-v]').forEach((b) => b.addEventListener('click', () => montrer(b.dataset.v!)));

// ---------------------------------------------------------------- Dôme du ciel (projection azimutale, nord en haut, est à gauche)

let etoiles: Etoile[] = [];
interface Dome { cx: number; cy: number; R: number }
const domeDe = (w: number, h: number): Dome => ({ cx: w / 2, cy: h / 2, R: Math.min(w, h) / 2 - 26 });
function versXY(d: Dome, alt: number, az: number): [number, number] {
  const r = ((90 - alt) / 90) * d.R;
  return [d.cx - r * Math.sin(az * RAD), d.cy - r * Math.cos(az * RAD)];
}
function depuisXY(d: Dome, x: number, y: number): PointCiel | null {
  const dx = x - d.cx, dy = y - d.cy, r = Math.hypot(dx, dy);
  if (r > d.R) return null;
  return { alt: 90 - (r / d.R) * 90, az: ((Math.atan2(-dx, -dy) / RAD) + 360) % 360 };
}

function preparer(c: HTMLCanvasElement) {
  const dpr = window.devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight;
  if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
  const ctx = c.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}

function fondDome(ctx: CanvasRenderingContext2D, d: Dome, date: Date, radiants: { e: Essaim; ra: number; dec: number }[]) {
  const g = ctx.createRadialGradient(d.cx, d.cy, 0, d.cx, d.cy, d.R);
  g.addColorStop(0, '#060a1f'); g.addColorStop(0.8, '#0b1336'); g.addColorStop(1, '#1a2450');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(d.cx, d.cy, d.R, 0, 2 * Math.PI); ctx.fill();
  ctx.strokeStyle = '#ffffff14'; ctx.lineWidth = 1;
  for (const a of [30, 60]) { ctx.beginPath(); ctx.arc(d.cx, d.cy, ((90 - a) / 90) * d.R, 0, 2 * Math.PI); ctx.stroke(); }
  for (const e of etoiles) {
    if (e.mag > 4.8) continue;
    const h = horizontal(e.ra, e.dec, date, lieu);
    if (h.alt <= 0) continue;
    const [x, y] = versXY(d, h.alt, h.az);
    ctx.fillStyle = rgb(couleurCI(e.ci), Math.min(1, 0.35 + (5 - e.mag) / 5));
    ctx.beginPath(); ctx.arc(x, y, Math.max(0.6, 2.6 - e.mag * 0.45), 0, 2 * Math.PI); ctx.fill();
  }
  for (const r of radiants) {
    const h = horizontal(r.ra, r.dec, date, lieu);
    if (h.alt < -5) continue;
    const [x, y] = versXY(d, Math.max(h.alt, 0), h.az);
    ctx.strokeStyle = couleurEssaim(r.e.code); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, 9, 0, 2 * Math.PI); ctx.stroke();
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; ctx.beginPath(); ctx.moveTo(x + 12 * Math.cos(a), y + 12 * Math.sin(a)); ctx.lineTo(x + 18 * Math.cos(a), y + 18 * Math.sin(a)); ctx.stroke(); }
    ctx.fillStyle = couleurEssaim(r.e.code); ctx.font = '600 14px system-ui'; ctx.textAlign = 'left';
    ctx.fillText(r.e.nom + (h.alt < 0 ? ' (sous l’horizon)' : ''), x + 20, y + 5);
  }
  ctx.strokeStyle = '#5a6ac0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(d.cx, d.cy, d.R, 0, 2 * Math.PI); ctx.stroke();
  ctx.fillStyle = '#d6def8'; ctx.font = '700 15px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const [t, az] of [['N', 0], ['E', 90], ['S', 180], ['O', 270]] as [string, number][]) {
    const [x, y] = versXY(d, -10, az); ctx.fillText(t, x, y);
  }
  ctx.textBaseline = 'alphabetic';
}

// ---------------------------------------------------------------- Vue « Ce soir » et ciel animé

let duSoir: EssaimDuSoir[] = [];
function calculerSoir() { duSoir = essaimsDeLaNuit(soir, matin, lieu, lm); }
calculerSoir();

function vueSoir() {
  const spo = sporadiques(new Date(matin.getTime() - 2 * 3600e3), lieu, lm);
  const titre = nuitEnCours ? 'Cette nuit' : `La nuit du ${fmtJour(soir)}`;
  $('#v-soir').innerHTML = `
    <div class="ciel-grand">
      <div>
        <div class="fig dome-fig"><canvas id="ciel"></canvas></div>
        <div class="horloge">Ciel simulé à <b id="heure-sim"></b><span id="vitesse-sim"></span>
          <button id="acc">×1 temps réel</button><button id="pause-sim">Pause</button></div>
      </div>
      <div>
        <h2>${titre}</h2>
        <p class="note">Nuit noire de ${fmtHeure(soir)} à ${fmtHeure(matin)}. Taux = météores que <em>vous</em> verrez par heure au meilleur moment, Lune comprise.</p>
        <label style="max-width: 340px">Qualité du ciel<select id="lm">${LM.map(([v, t]) => `<option value="${v}" ${v === lm ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        <div id="liste-soir">${duSoir.map((x) => `<div class="essaim"><i style="background:${couleurEssaim(x.e.code)}"></i>
          <div><b>${esc(x.e.nom)}</b><small>ZHR ${nf(x.zhr)} ce soir (${x.e.zhr} au maximum, le ${new Date(Date.UTC(2000, x.e.max[0] - 1, x.e.max[1])).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}) · radiant ${esc(x.e.radiant)}, ${x.hauteurMax > 0 ? `jusqu’à ${nf(x.hauteurMax)}° de hauteur` : 'sous l’horizon cette nuit'}
          · ${x.e.v} km/s, vitesse ${classeVitesse(x.e.v)}</small><small>${esc(x.e.note)}</small>
          ${x.hrMax > 0.5 ? `<small>Meilleur moment : <b style="font-size:inherit">${fmtHeure(x.meilleure)}</b></small>` : ''}</div>
          <div class="taux">${x.hrMax >= 1 ? nf(x.hrMax) : '< 1'}<span>par heure</span></div></div>`).join('')}
          <div class="essaim"><i style="background:${couleurEssaim('SPO')}"></i><div><b>Sporadiques</b><small>Météores isolés qui ne viennent d’aucun essaim, un peu plus nombreux en fin de nuit.</small></div><div class="taux">${nf(spo)}<span>par heure</span></div></div>
        </div>
        ${duSoir.length ? '' : '<p>Aucun essaim majeur actif : seulement les sporadiques. Prochains rendez-vous sur la frise ci-dessous.</p>'}
      </div>
    </div>
    <h2 style="margin-top:26px">L’année des étoiles filantes</h2>
    <p class="note">Chaque bande court du début à la fin de l’activité, sa hauteur suit le ZHR attendu. Le trait doré marque aujourd’hui.</p>
    <div class="frise">${frise()}</div>`;
  $('#lm').addEventListener('change', (e) => { lm = +(e.target as HTMLSelectElement).value; ecrire('meteoLm', lm); calculerSoir(); vueSoir(); });
  $('#acc').addEventListener('click', () => { acc = acc === 60 ? 1 : 60; majHorloge(); });
  $('#pause-sim').addEventListener('click', (ev) => { pauseSim = !pauseSim; (ev.target as HTMLElement).textContent = pauseSim ? 'Reprendre' : 'Pause'; });
  majHorloge();
}

function frise(): string {
  const W = 1200, H = 210, an = maintenant.getFullYear(), t0 = Date.UTC(an, 0, 1), t1 = Date.UTC(an + 1, 0, 1);
  const x = (t: number) => ((t - t0) / (t1 - t0)) * W;
  const y = (z: number) => H - 30 - (Math.log10(1 + z) / Math.log10(151)) * (H - 50);
  let s = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Activité des essaims sur l’année">`;
  for (let m = 0; m < 12; m++) {
    const xm = x(Date.UTC(an, m, 1));
    s += `<line x1="${xm}" y1="0" x2="${xm}" y2="${H - 24}" stroke="#ffffff12"/><text x="${xm + 4}" y="${H - 6}" fill="#a3b0d8" font-size="15">${new Date(an, m, 1).toLocaleDateString('fr-FR', { month: 'short' })}</text>`;
  }
  for (const e of ESSAIMS_IMO) {
    const pts: string[] = [];
    for (let t = t0; t <= t1; t += 86400e3 / 4) {
      const z = zhrDuJour(e, new Date(t));
      pts.push(`${x(t).toFixed(1)},${y(z).toFixed(1)}`);
    }
    s += `<polyline points="${pts.join(' ')}" fill="none" stroke="${couleurEssaim(e.code)}" stroke-width="2.5" opacity=".9"/>`;
    const tm = Date.UTC(an, e.max[0] - 1, e.max[1]);
    s += `<text x="${Math.max(22, Math.min(W - 22, x(tm)))}" y="${y(e.zhr) - 6}" fill="${couleurEssaim(e.code)}" font-size="14" text-anchor="middle" font-weight="700">${e.code}</text>`;
  }
  s += `<line x1="${x(maintenant.getTime())}" y1="0" x2="${x(maintenant.getTime())}" y2="${H - 24}" stroke="#ffd166" stroke-width="3"/></svg>`;
  return s;
}

// Simulation : météores émis depuis les radiants réels, au taux attendu (accéléré ×60).
interface Trace { pts: PointCiel[]; t: number; duree: number; couleur: number[]; eclat: number; bolide: boolean }
let traces: Trace[] = [];
let acc = 60, pauseSim = false;
let tSim = nuitEnCours ? maintenant.getTime() : (duSoir.find((x) => x.hrMax > 1)?.meilleure ?? new Date(soir.getTime() + 3 * 3600e3)).getTime();
let dernier = performance.now();

function majHorloge() {
  const h = document.getElementById('heure-sim');
  if (h) h.textContent = fmtHeure(new Date(tSim));
  const v = document.getElementById('vitesse-sim');
  if (v) v.textContent = acc === 60 ? '1 seconde = 1 minute' : 'en temps réel';
  const b = document.getElementById('acc');
  if (b) b.textContent = acc === 60 ? '×1 temps réel' : '×60 accéléré';
}

const vec = (p: PointCiel) => [Math.cos(p.alt * RAD) * Math.cos(p.az * RAD), Math.cos(p.alt * RAD) * Math.sin(p.az * RAD), Math.sin(p.alt * RAD)];
const pointDe = (v: number[]): PointCiel => ({ alt: Math.asin(Math.max(-1, Math.min(1, v[2]))) / RAD, az: ((Math.atan2(v[1], v[0]) / RAD) + 360) % 360 });

function lancer(radiant: PointCiel | null, v: number, date: Date) {
  const bolide = Math.random() < 0.035;
  let R: number[], U: number[], d0: number;
  if (radiant) {
    R = vec(radiant);
    // Direction perpendiculaire au hasard autour du radiant.
    const a = [Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5];
    const k = a[0] * R[0] + a[1] * R[1] + a[2] * R[2];
    U = a.map((x, i) => x - k * R[i]); const l = Math.hypot(...U); U = U.map((x) => x / l);
    d0 = 8 + Math.random() * 70;
  } else {
    const p = { alt: 15 + Math.random() * 75, az: Math.random() * 360 };
    R = vec({ alt: p.alt - 30 + Math.random() * 20, az: p.az + Math.random() * 60 - 30 });
    const P = vec(p), k = P[0] * R[0] + P[1] * R[1] + P[2] * R[2];
    U = P.map((x, i) => x - k * R[i]); const l = Math.hypot(...U); U = U.map((x) => x / l);
    d0 = Math.acos(Math.max(-1, Math.min(1, k))) / RAD;
  }
  // Longueur : courte près du radiant (vue de face), plus longue loin de lui ; plus longue pour les bolides.
  const L = (bolide ? 25 + Math.random() * 30 : 6 + Math.random() * 18) * Math.sin(Math.min(90, d0 + 10) * RAD);
  const pts: PointCiel[] = [];
  for (let i = 0; i <= 20; i++) {
    const th = (d0 + (L * i) / 20) * RAD;
    pts.push(pointDe(R.map((x, k) => Math.cos(th) * x + Math.sin(th) * U[k])));
  }
  if (pts.every((p) => p.alt < 2)) return;
  const duree = (bolide ? 2.5 + Math.random() * 2 : 0.25 + Math.random() * 0.5) * (40 / Math.max(15, v)) ** 0.6;
  traces.push({ pts, t: 0, duree, couleur: couleurMeteore(v), eclat: bolide ? 1 : 0.35 + Math.random() * 0.55, bolide });
  void date;
}

function animer(now: number) {
  const dt = Math.min(0.1, (now - dernier) / 1000);
  dernier = now;
  const c = document.getElementById('ciel') as HTMLCanvasElement | null;
  if (c && vue === 'soir' && !document.hidden) {
    if (!pauseSim) {
      tSim += dt * 1000 * acc;
      if (tSim > matin.getTime()) tSim = soir.getTime();
      const date = new Date(tSim);
      const lmEff = lm;
      for (const x of duSoir) {
        const rd = radiantDuJour(x.e, date);
        const h = horizontal(rd.ra, rd.dec, date, lieu);
        const hr = h.alt > 0 ? (zhrDuJour(x.e, date) * Math.sin(h.alt * RAD)) / x.e.r ** (6.5 - lmEff) : 0;
        if (Math.random() < (hr / 3600) * dt * acc) lancer(h, x.e.v, date);
      }
      if (Math.random() < (sporadiques(date, lieu, lmEff) / 3600) * dt * acc) lancer(null, 20 + Math.random() * 45, date);
      for (const t of traces) t.t += dt;
      traces = traces.filter((t) => t.t < t.duree + (t.bolide ? 3 : 0.6));
      if (Math.floor(tSim / 60000) !== Math.floor((tSim - dt * 1000 * acc) / 60000)) majHorloge();
    }
    const { ctx, w, h } = preparer(c);
    const d = domeDe(w, h);
    ctx.clearRect(0, 0, w, h);
    fondDome(ctx, d, new Date(tSim), duSoir.map((x) => ({ e: x.e, ...radiantDuJour(x.e, new Date(tSim)) })));
    ctx.save(); ctx.beginPath(); ctx.arc(d.cx, d.cy, d.R, 0, 2 * Math.PI); ctx.clip();
    for (const t of traces) dessinerTrace(ctx, d, t);
    ctx.restore();
  }
  requestAnimationFrame(animer);
}

function dessinerTrace(ctx: CanvasRenderingContext2D, d: Dome, t: Trace) {
  const f = Math.min(1, t.t / t.duree), n = t.pts.length - 1;
  const tete = Math.round(f * n);
  const xy = t.pts.map((p) => versXY(d, p.alt, p.az));
  const fondu = t.t > t.duree ? Math.max(0, 1 - (t.t - t.duree) / (t.bolide ? 3 : 0.6)) : 1;
  const queue = Math.max(0, tete - (t.bolide ? n : 8));
  ctx.lineCap = 'round';
  for (let i = queue; i < tete; i++) {
    const a = ((i - queue + 1) / Math.max(1, tete - queue)) * fondu * t.eclat;
    ctx.strokeStyle = rgb(t.couleur, a);
    ctx.lineWidth = (t.bolide ? 4 : 1.6) * (0.4 + 0.6 * a);
    ctx.beginPath(); ctx.moveTo(xy[i][0], xy[i][1]); ctx.lineTo(xy[i + 1][0], xy[i + 1][1]); ctx.stroke();
  }
  if (t.t <= t.duree) {
    const [x, y] = xy[tete];
    const r = t.bolide ? 7 + 6 * Math.sin(f * Math.PI) : 2.2;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 4);
    g.addColorStop(0, rgb([255, 255, 255], t.eclat)); g.addColorStop(0.25, rgb(t.couleur, 0.8 * t.eclat)); g.addColorStop(1, rgb(t.couleur, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 4, 0, 2 * Math.PI); ctx.fill();
    if (t.bolide && f > 0.7) { // fragmentation en fin de course
      for (let k = 1; k <= 3; k++) {
        const [fx, fy] = xy[Math.max(0, tete - k)];
        ctx.fillStyle = rgb([255, 160, 80], 0.8); ctx.beginPath(); ctx.arc(fx + k * 2, fy - k, 2, 0, 2 * Math.PI); ctx.fill();
      }
    }
  }
}

// ---------------------------------------------------------------- Comptage (méthode IMO)

interface Tir { t: number; code: string; mag: number | null }
interface Session { debut: number | null; fin: number | null; pauses: [number, number | null][]; lm: number; k: number; tirs: Tir[] }
let ses = lire<Session>('comptageMeteores', { debut: null, fin: null, pauses: [], lm, k: 0, tirs: [] });
let magChoisie: number | null = null;
const sauver = () => ecrire('comptageMeteores', ses);

function teffH(s: Session, now = Date.now()): number {
  if (!s.debut) return 0;
  const fin = s.fin ?? now;
  const pause = s.pauses.reduce((a, [p0, p1]) => a + ((p1 ?? fin) - p0), 0);
  return Math.max(0, (fin - s.debut - pause) / 3600e3);
}
const enPause = () => ses.pauses.some(([, p1]) => p1 === null);
const codesComptage = () => [...duSoir.filter((x) => x.hauteurMax > 0).map((x) => x.e.code), 'SPO'];
const essaimDe = (code: string) => ESSAIMS_IMO.find((e) => e.code === code);

function vueCompter() {
  const codes = codesComptage();
  const enCours = ses.debut !== null && ses.fin === null;
  $('#v-compter').innerHTML = `
    <p class="intro">Allongé, regard vers le haut, tapez sur le bouton de l’essaim à chaque météore. L’appli calcule le temps effectif d’observation et le ZHR, comme les observateurs de l’IMO. Les pauses (café, nuages) ne comptent pas.</p>
    <div class="ligne">
      <label>Magnitude limite (étoile la plus faible visible)<input id="c-lm" type="number" min="3" max="7.5" step="0.1" value="${ses.lm}" style="width: 8em"></label>
      <label>Part du ciel masquée (nuages, arbres) : <b id="c-kv">${Math.round(ses.k * 100)} %</b><input id="c-k" type="range" min="0" max="0.6" step="0.05" value="${ses.k}" style="width: 220px"></label>
      ${!enCours ? `<button class="principal" id="c-go">${ses.debut ? 'Nouvelle séance' : 'Commencer le comptage'}</button>` : `<button id="c-pause">${enPause() ? 'Reprendre' : 'Pause'}</button><button id="c-fin">Terminer</button><button id="c-annul" ${ses.tirs.length ? '' : 'disabled'}>Annuler le dernier</button>`}
    </div>
    ${enCours ? `<div class="etat"><div><small>Temps effectif</small><span class="chrono-cpt" id="c-teff">0:00:00</span></div><div><small>Météores</small><span class="chrono-cpt">${ses.tirs.length}</span></div><div><small>Magnitude du prochain (facultatif)</small>
      <div class="mags">${[-3, -2, -1, 0, 1, 2, 3, 4, 5, 6].map((m) => `<button data-m="${m}" aria-pressed="${magChoisie === m}">${m > 0 ? '+' + m : m}</button>`).join('')}</div></div></div>
      <div class="gros">${codes.map((c, i) => { const e = essaimDe(c); const n = ses.tirs.filter((t) => t.code === c).length;
        return `<button data-c="${c}" style="border-color:${couleurEssaim(c)}" ${enPause() ? 'disabled' : ''}>${esc(e?.nom ?? 'Sporadique')}<span>${n}</span><small>touche ${i + 1}</small></button>`; }).join('')}</div>` : ''}
    <div id="c-res"></div>`;
  $('#c-lm').addEventListener('change', (e) => { ses.lm = +(e.target as HTMLInputElement).value; sauver(); resultats(); });
  $('#c-k').addEventListener('input', (e) => { ses.k = +(e.target as HTMLInputElement).value; $('#c-kv').textContent = `${Math.round(ses.k * 100)} %`; sauver(); resultats(); });
  document.getElementById('c-go')?.addEventListener('click', () => {
    if (ses.tirs.length && !confirmerNouvelle()) return;
    ses = { debut: Date.now(), fin: null, pauses: [], lm: ses.lm, k: ses.k, tirs: [] }; sauver(); vueCompter();
  });
  document.getElementById('c-pause')?.addEventListener('click', () => {
    const p = ses.pauses.find(([, p1]) => p1 === null);
    if (p) p[1] = Date.now(); else ses.pauses.push([Date.now(), null]);
    sauver(); vueCompter();
  });
  document.getElementById('c-fin')?.addEventListener('click', () => {
    const p = ses.pauses.find(([, p1]) => p1 === null); if (p) p[1] = Date.now();
    ses.fin = Date.now(); sauver(); vueCompter();
  });
  document.getElementById('c-annul')?.addEventListener('click', () => { ses.tirs.pop(); sauver(); vueCompter(); });
  document.querySelectorAll<HTMLElement>('[data-m]').forEach((b) => b.addEventListener('click', () => { magChoisie = magChoisie === +b.dataset.m! ? null : +b.dataset.m!; vueCompter(); }));
  document.querySelectorAll<HTMLElement>('[data-c]').forEach((b) => b.addEventListener('click', () => compter(b.dataset.c!)));
  resultats();
}

function confirmerNouvelle(): boolean {
  // Pas de boîte de dialogue : un second appui dans les 4 s confirme.
  const b = document.getElementById('c-go')!;
  if (b.dataset.ok === '1') return true;
  b.dataset.ok = '1'; b.textContent = 'Appuyez encore pour effacer la séance précédente';
  setTimeout(() => { b.dataset.ok = ''; b.textContent = 'Nouvelle séance'; }, 4000);
  return false;
}

function compter(code: string) {
  if (ses.debut === null || ses.fin !== null || enPause()) return;
  ses.tirs.push({ t: Date.now(), code, mag: magChoisie });
  magChoisie = null; sauver();
  navigator.vibrate?.(40);
  vueCompter();
}
document.addEventListener('keydown', (e) => {
  if (vue !== 'compter' || (e.target as HTMLElement).tagName === 'INPUT') return;
  const i = Number(e.key) - 1;
  const codes = codesComptage();
  if (i >= 0 && i < codes.length) compter(codes[i]);
});

function resultats() {
  const el = document.getElementById('c-res');
  if (!el) return;
  if (!ses.debut) { el.innerHTML = ''; return; }
  const teff = teffH(ses);
  const milieu = new Date((ses.debut + (ses.fin ?? Date.now())) / 2);
  const lignes = [...new Set([...codesComptage(), ...ses.tirs.map((t) => t.code)])].map((c) => {
    const e = essaimDe(c);
    const n = ses.tirs.filter((t) => t.code === c).length;
    if (!e) return { c, nom: 'Sporadiques', n, h: null, z: null };
    const rd = radiantDuJour(e, milieu);
    const h = horizontal(rd.ra, rd.dec, milieu, lieu).alt;
    return { c, nom: e.nom, n, h, z: zhrObserve(n, teff, ses.lm, h, e.r, ses.k) };
  });
  el.innerHTML = `<div class="panneau" style="margin-top:14px"><h2>${ses.fin ? 'Bilan de la séance' : 'En direct'}</h2>
    <p class="note">Début ${fmtHeure(new Date(ses.debut))}${ses.fin ? `, fin ${fmtHeure(new Date(ses.fin))}` : ''} · temps effectif ${nf(teff, 2)} h · Lm ${nf(ses.lm, 1)} · ${Math.round(ses.k * 100)} % du ciel masqué. Le ZHR devient fiable au-delà d’une heure et de 10 météores.</p>
    <div class="scroll"><table><tr><th>Essaim</th><th class="n">Météores</th><th class="n">Radiant</th><th class="n">ZHR</th></tr>
    ${lignes.map((l) => `<tr><td><span class="pastille" style="display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:8px;background:${couleurEssaim(l.c)}"></span>${esc(l.nom)}</td><td class="n">${l.n}</td>
      <td class="n">${l.h === null ? '' : `${nf(l.h)}°`}</td><td class="n">${l.h !== null && l.h <= 0 ? 'radiant couché' : teff < 0.25 ? (l.h === null ? '—' : 'après 15 min') : l.z ? `${nf(l.z.zhr)} ± ${nf(l.z.erreur)}` : '—'}</td></tr>`).join('')}</table></div>
    <div class="ligne" style="margin-top:12px"><button id="c-copie">Copier le rapport</button><button id="c-csv">Télécharger les météores (CSV)</button>
    <a class="bouton" href="https://www.imo.net/observations/methods/visual-observation/major/report/" target="_blank" rel="noopener">Envoyer à l’IMO (mode d’emploi)</a></div></div>`;
  $('#c-copie').addEventListener('click', () => {
    const txt = [`Comptage de météores — ${lieu.nom ?? ''} (${nf(lieu.lat, 2)}° N, ${nf(lieu.lon, 2)}° E)`,
      `Début ${new Date(ses.debut!).toISOString().slice(0, 16)} TU, fin ${new Date(ses.fin ?? Date.now()).toISOString().slice(0, 16)} TU`,
      `Teff ${teff.toFixed(2)} h, Lm ${ses.lm.toFixed(1)}, F ${(1 / (1 - ses.k)).toFixed(2)}`,
      ...lignes.map((l) => `${l.c} : ${l.n}${l.z ? ` — ZHR ${Math.round(l.z.zhr)} ± ${Math.round(l.z.erreur)}` : ''}`)].join('\n');
    navigator.clipboard?.writeText(txt);
    $('#c-copie').textContent = 'Rapport copié ✓';
  });
  $('#c-csv').addEventListener('click', () => {
    const csv = 'heure_TU;essaim;magnitude\n' + ses.tirs.map((t) => `${new Date(t.t).toISOString()};${t.code};${t.mag ?? ''}`).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = `meteores-${new Date(ses.debut!).toISOString().slice(0, 10)}.csv`;
    a.click();
  });
}
setInterval(() => {
  const el = document.getElementById('c-teff');
  if (!el || vue !== 'compter') return;
  const s = Math.floor(teffH(ses) * 3600);
  el.textContent = `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}, 1000);

// ---------------------------------------------------------------- J'ai vu un bolide !

interface Bolide { date: string; debut: PointCiel | null; fin: PointCiel | null; duree: number; mag: number; couleurs: string[]; frag: boolean; trainee: boolean; son: boolean }
const MAGS: [number, string][] = [[-3, 'Comme Jupiter (−3)'], [-4, 'Comme Vénus (−4)'], [-6, 'Plus que Vénus (−6)'], [-8, 'Comme un quartier de Lune (−8)'], [-10, 'Ombres portées (−10)'], [-12, 'Comme la pleine Lune (−12)'], [-15, 'Éclaire le paysage (−15)'], [-18, 'Éblouissant, presque le jour (−18)']];
const localISO = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60e3).toISOString().slice(0, 16);
let bol: Bolide = { date: localISO(new Date()), debut: null, fin: null, duree: 3, mag: -6, couleurs: [], frag: false, trainee: false, son: false };
let carnet = lire<(Bolide & { id: number })[]>('carnetBolides', []);

function vueBolide() {
  $('#v-bolide').innerHTML = `
    <p class="intro">Un bolide est un météore plus brillant que Vénus (magnitude −4). Notez tout de suite ce que vous avez vu : touchez le ciel au point d’apparition puis au point de disparition.</p>
    <div class="ciel-grand">
      <div><div class="fig dome-fig"><canvas id="dome-b"></canvas></div><p class="note" id="aide-b" style="text-align:center"></p></div>
      <div>
        <div class="form-bolide">
          <label>Date et heure<input type="datetime-local" id="b-date" value="${bol.date}"></label>
          <label>Durée (secondes)<input type="number" id="b-duree" min="0.2" max="30" step="0.5" value="${bol.duree}"></label>
          <label>Éclat<select id="b-mag">${MAGS.map(([m, t]) => `<option value="${m}" ${m === bol.mag ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        </div>
        <label>Couleurs vues</label>
        <div class="puces" style="margin:6px 0 12px">${COULEURS_TEMOIN.map(([n, c]) => `<button data-coul="${n}" aria-pressed="${bol.couleurs.includes(n)}"><i style="background:${c}"></i>${n}</button>`).join('')}</div>
        <div class="ligne" style="margin-bottom:10px">
          <label class="case"><input type="checkbox" id="b-frag" ${bol.frag ? 'checked' : ''}>Il s’est fragmenté</label>
          <label class="case"><input type="checkbox" id="b-train" ${bol.trainee ? 'checked' : ''}>Traînée restée visible</label>
          <label class="case"><input type="checkbox" id="b-son" ${bol.son ? 'checked' : ''}>Bruit entendu</label>
        </div>
        <div id="b-res"></div>
      </div>
    </div>
    <h2 style="margin-top:24px">Le carnet de bolides du club</h2><ul class="carnet" id="carnet"></ul>
    <div class="panneau" style="margin-top:16px"><h2>Pourquoi signaler ?</h2>
      <p>Chaque témoignage aide à reconstituer la trajectoire et, parfois, à retrouver une météorite. Le 13 février 2023, l’astéroïde 2023 CX1 est tombé en Normandie : grâce aux caméras du réseau FRIPON et aux témoins, des fragments ont été ramassés à Saint-Pierre-le-Viger, à 150 km d’ici.</p>
      <div class="ligne"><a class="bouton" href="http://fireballs.imo.net/?org=uzaybimer" target="_blank" rel="noopener">Formulaire Vigie-Ciel (français)</a>
      <a class="bouton" href="https://fireballs.imo.net/" target="_blank" rel="noopener">Formulaire IMO</a>
      <a class="bouton" href="https://www.imo.net/observations/fireballs/fireball-report-program/" target="_blank" rel="noopener">En savoir plus</a></div></div>`;
  const maj = () => { analyser(); dessinerDomeBolide(); };
  $('#b-date').addEventListener('change', (e) => { bol.date = (e.target as HTMLInputElement).value; maj(); });
  $('#b-duree').addEventListener('change', (e) => { bol.duree = +(e.target as HTMLInputElement).value; analyser(); });
  $('#b-mag').addEventListener('change', (e) => { bol.mag = +(e.target as HTMLSelectElement).value; analyser(); });
  for (const [id, k] of [['b-frag', 'frag'], ['b-train', 'trainee'], ['b-son', 'son']] as const) $(`#${id}`).addEventListener('change', (e) => { bol[k] = (e.target as HTMLInputElement).checked; analyser(); });
  document.querySelectorAll<HTMLElement>('[data-coul]').forEach((b) => b.addEventListener('click', () => {
    const n = b.dataset.coul!;
    bol.couleurs = bol.couleurs.includes(n) ? bol.couleurs.filter((x) => x !== n) : [...bol.couleurs, n];
    b.setAttribute('aria-pressed', String(bol.couleurs.includes(n))); analyser();
  }));
  const c = $('#dome-b') as HTMLCanvasElement;
  c.addEventListener('click', (ev) => {
    const r = c.getBoundingClientRect();
    const p = depuisXY(domeDe(r.width, r.height), ev.clientX - r.left, ev.clientY - r.top);
    if (!p) return;
    if (!bol.debut || bol.fin) { bol.debut = p; bol.fin = null; } else bol.fin = p;
    maj();
  });
  maj(); afficherCarnet();
}

const dateBolide = () => new Date(bol.date || Date.now());

function dessinerDomeBolide() {
  const c = document.getElementById('dome-b') as HTMLCanvasElement | null;
  if (!c || !c.clientWidth) return;
  const { ctx, w, h } = preparer(c);
  const d = domeDe(w, h), date = dateBolide();
  ctx.clearRect(0, 0, w, h);
  fondDome(ctx, d, date, ESSAIMS_IMO.filter((e) => actif(e, date)).map((e) => ({ e, ...radiantDuJour(e, date) })));
  const aide = document.getElementById('aide-b');
  if (aide) aide.textContent = !bol.debut ? 'Touchez le point où il est apparu.' : !bol.fin ? 'Touchez maintenant le point où il a disparu.' : 'Touchez à nouveau pour recommencer.';
  if (!bol.debut) return;
  const [x0, y0] = versXY(d, bol.debut.alt, bol.debut.az);
  ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(x0, y0, 6, 0, 2 * Math.PI); ctx.fill();
  if (!bol.fin) return;
  // Trace en arc de grand cercle, et son prolongement en arrière (là où doit se trouver le radiant).
  const s = vec(bol.debut), e = vec(bol.fin);
  const k = s[0] * e[0] + s[1] * e[1] + s[2] * e[2], ang = Math.acos(Math.max(-1, Math.min(1, k)));
  let U = e.map((x, i) => x - k * s[i]); const l = Math.hypot(...U) || 1; U = U.map((x) => x / l);
  const arc = (a0: number, a1: number) => { const pts: [number, number][] = []; for (let i = 0; i <= 40; i++) { const a = a0 + (a1 - a0) * i / 40; const p = pointDe(s.map((x, j) => Math.cos(a) * x + Math.sin(a) * U[j])); if (p.alt >= -2) pts.push(versXY(d, p.alt, p.az)); } return pts; };
  ctx.setLineDash([6, 6]); ctx.strokeStyle = '#ffffff70'; ctx.lineWidth = 1.5; ctx.beginPath();
  arc(0, -100 * RAD).forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); ctx.setLineDash([]);
  const pts = arc(0, ang);
  const coul = bol.couleurs.length ? COULEURS_TEMOIN.find(([n]) => n === bol.couleurs[0])![1] : '#ffffff';
  const g = ctx.createLinearGradient(x0, y0, pts[pts.length - 1][0], pts[pts.length - 1][1]);
  g.addColorStop(0, '#ffffff30'); g.addColorStop(1, coul);
  ctx.strokeStyle = g; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
  const [x1, y1] = pts[pts.length - 1];
  ctx.fillStyle = coul; ctx.beginPath(); ctx.arc(x1, y1, 8, 0, 2 * Math.PI); ctx.fill();
}

function analyser() {
  const el = document.getElementById('b-res');
  if (!el) return;
  const date = dateBolide();
  const html: string[] = [];
  const type = bol.mag <= -17 ? 'Superbolide !' : bol.mag <= -4 ? 'C’est bien un bolide.' : 'Un beau météore brillant, juste sous le seuil des bolides.';
  html.push(`<div class="resultat"><h3>${type}</h3><p>${bol.mag <= -8 ? 'Un objet de plusieurs centimètres à quelques décimètres, qui s’est vaporisé vers 80 à 30 km d’altitude.' : 'Probablement un caillou de la taille d’une bille à une noix.'}
    ${bol.son ? ' Un son entendu en même temps que le passage est un phénomène « électrophonique » (ondes radio converties en son près de vous) ; un grondement quelques minutes après signale un objet descendu très bas : signalez-le vite.' : ''}
    ${bol.frag ? ' La fragmentation indique un objet fragile qui se brise sous la pression de l’air.' : ''}${bol.trainee ? ' La traînée persistante est de l’air ionisé qui brille encore, souvent vert (oxygène) : signe d’un objet rapide.' : ''}</p></div>`);
  if (bol.debut && bol.fin) {
    const cands = associerBolide(bol.debut, bol.fin, date, lieu);
    const angle = Math.acos(Math.max(-1, Math.min(1, vec(bol.debut).reduce((a, x, i) => a + x * vec(bol.fin!)[i], 0)))) / RAD;
    const vitAng = angle / Math.max(0.2, bol.duree);
    html.push(`<div class="resultat"><h3>${cands.length ? `Il vient probablement des ${esc(cands[0].e.nom)}` : 'Un bolide sporadique'}</h3><p>
      Du ${cardinal(bol.debut.az)} (${nf(bol.debut.alt)}° de haut) vers le ${cardinal(bol.fin.az)} (${nf(bol.fin.alt)}°), sur ${nf(angle)}° en ${nf(bol.duree, 1)} s, soit ${nf(vitAng, 1)}° par seconde.
      ${cands.length ? `Son trajet prolongé en arrière passe à ${nf(cands[0].ecart)}° du radiant ${esc(cands[0].e.radiant)}. Entrée dans l’atmosphère à ${cands[0].e.v} km/s, un météore ${classeVitesse(cands[0].e.v)}. ${esc(cands[0].e.note)}`
        : `Son trajet prolongé en arrière ne rejoint aucun radiant actif ce jour-là : c’est un débris isolé, souvent d’origine astéroïdale. Ce sont eux qui donnent parfois des météorites.`}
      ${cands.length > 1 ? `<br>Autre possibilité : ${cands.slice(1).map((c) => esc(c.e.nom)).join(', ')}.` : ''}</p></div>`);
  }
  if (bol.couleurs.length) {
    html.push(`<div class="resultat"><h3>Ce que disent ses couleurs</h3><ul>${bol.couleurs.map((n) => {
      const c = COULEURS_TEMOIN.find(([x]) => x === n)!; return `<li><b style="color:${c[1]}">${n}</b> : ${c[2]}</li>`; }).join('')}</ul></div>`);
  }
  html.push(`<div class="ligne"><button class="principal" id="b-save">Ajouter au carnet du club</button><button id="b-copie">Copier le récit pour le formulaire</button></div>`);
  el.innerHTML = html.join('');
  $('#b-save').addEventListener('click', () => { carnet = [{ ...bol, id: Date.now() }, ...carnet]; ecrire('carnetBolides', carnet); afficherCarnet(); $('#b-save').textContent = 'Ajouté ✓'; });
  $('#b-copie').addEventListener('click', () => { navigator.clipboard?.writeText(recit(bol)); $('#b-copie').textContent = 'Récit copié ✓'; });
}

function recit(b: Bolide): string {
  const d = new Date(b.date);
  return [`Bolide observé le ${d.toLocaleString('fr-FR')} (${d.toISOString().slice(0, 16)} TU) depuis ${lieu.nom ?? ''} (${nf(lieu.lat, 2)}° N, ${nf(lieu.lon, 2)}° E).`,
    b.debut ? `Apparition : azimut ${Math.round(b.debut.az)}° (${cardinal(b.debut.az)}), hauteur ${Math.round(b.debut.alt)}°.` : '',
    b.fin ? `Disparition : azimut ${Math.round(b.fin.az)}° (${cardinal(b.fin.az)}), hauteur ${Math.round(b.fin.alt)}°.` : '',
    `Durée ${b.duree} s, magnitude estimée ${b.mag}.`, b.couleurs.length ? `Couleurs : ${b.couleurs.join(', ')}.` : '',
    b.frag ? 'Fragmentation observée.' : '', b.trainee ? 'Traînée persistante.' : '', b.son ? 'Son entendu.' : ''].filter(Boolean).join('\n');
}

function afficherCarnet() {
  const ul = document.getElementById('carnet');
  if (!ul) return;
  ul.innerHTML = carnet.length ? carnet.map((b) => `<li><b>${new Date(b.date).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })}</b> · magnitude ${b.mag}${b.debut && b.fin ? ` · du ${cardinal(b.debut.az)} vers le ${cardinal(b.fin.az)}` : ''}${b.couleurs.length ? ` · ${b.couleurs.join(', ')}` : ''}
    <button data-suppr="${b.id}" style="min-height:32px;padding:2px 10px;margin-left:8px">Retirer</button></li>`).join('') : '<li class="note">Aucun bolide noté sur cet appareil pour l’instant.</li>';
  ul.querySelectorAll<HTMLElement>('[data-suppr]').forEach((x) => x.addEventListener('click', () => { carnet = carnet.filter((b) => b.id !== +x.dataset.suppr!); ecrire('carnetBolides', carnet); afficherCarnet(); }));
}

// ---------------------------------------------------------------- Couleurs et matière

let vitesse = 59;
const PRESETS: [string, number][] = [['Alpha Capricornides', 23], ['Taurides', 28], ['Géminides', 35], ['Quadrantides', 41], ['Perséides', 59], ['Léonides', 71]];

function vueCouleurs() {
  const raiesUniques = RAIES.filter((r, i) => RAIES.findIndex((x) => x.el === r.el) === i);
  $('#v-couleurs').innerHTML = `
    <p class="intro">Un météore n’est pas un caillou qui brûle : il se vaporise à plus de 2 000 °C et ses atomes, avec ceux de l’air, émettent chacun leur couleur. Faites varier la vitesse d’entrée dans l’atmosphère.</p>
    <div class="panneau">
      <label>Vitesse d’entrée : <b id="vit-v"></b><input type="range" id="vit" min="11" max="72" step="1" value="${vitesse}"></label>
      <div class="vitesses">${PRESETS.map(([n, v]) => `<button data-vit="${v}">${n} · ${v} km/s</button>`).join('')}</div>
      <div class="fig meteore-fig"><canvas id="met"></canvas></div>
      <h3 style="margin:14px 0 4px">Son spectre</h3>
      <div class="fig spectre-fig"><canvas id="spectre"></canvas></div>
      <p class="note">Les spectres sont obtenus en plaçant un réseau de diffraction devant l’objectif d’une caméra, par exemple un Star Analyser vissé sur une caméra du club.</p>
    </div>
    <h2 style="margin-top:22px">Les éléments qui colorent les météores</h2>
    <div class="raies">${raiesUniques.map((r) => { const c = couleurLongueurOnde(r.nm); return `<div class="raie"><div class="el" style="background:${rgb(c)};color:${c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11 > 110 ? '#000' : '#fff'}">${r.el}</div><div><b>${esc(r.nom)}</b> · ${r.nm} nm<small>${r.source === 'air' ? 'Vient de l’air' : 'Vient du météoroïde'}. ${esc(r.role)}</small></div></div>`; }).join('')}</div>
    <h2 style="margin-top:22px">De quoi sont faits les météoroïdes ?</h2>
    <div class="grille2"><div>
      <p><b>Les étoiles filantes des essaims</b> sont des poussières de comètes : des grains poreux et fragiles de silicates, de carbone et de glace perdue, de la taille d’un grain de sable à un petit pois, d’une densité proche du liège. Ils se vaporisent entièrement vers 100 km d’altitude.</p>
      <p><b>Les Géminides et les Quadrantides</b> font exception : elles viennent d’astéroïdes (3200 Phaéton et 2003 EH1), d’où des grains plus denses qui descendent plus bas et durent plus longtemps.</p>
      <p><b>Les bolides</b> sont plus gros, de la noix au rocher. Les plus solides, souvent d’origine astéroïdale, survivent parfois à la traversée : on ramasse alors une météorite, couverte d’une croûte de fusion noire.</p>
    </div><div class="panneau"><h3 style="margin-top:0">Les météorites tombées sur Terre</h3>
      <div class="barre-met">${METEORITES.map((m) => `<div style="flex:${m.part};background:${m.couleur}" title="${esc(m.nom)}">${m.part >= 4 ? `${m.part} %` : ''}</div>`).join('')}</div>
      <p class="note">Part des chutes observées par famille.</p></div></div>
    <div class="cartes-met" style="margin-top:14px">${METEORITES.map((m) => `<div><b><i style="background:${m.couleur}"></i>${esc(m.nom)} · ${m.part} %</b><p>${esc(m.matiere)}</p><p>${esc(m.origine)}</p></div>`).join('')}</div>`;
  const vit = $('#vit') as HTMLInputElement;
  const maj = () => { vitesse = +vit.value; $('#vit-v').textContent = `${vitesse} km/s, ${classeVitesse(vitesse)}`; dessinerSpectre(); };
  vit.addEventListener('input', maj);
  document.querySelectorAll<HTMLElement>('[data-vit]').forEach((b) => b.addEventListener('click', () => { vit.value = b.dataset.vit!; maj(); }));
  maj();
}

function dessinerSpectre() {
  const c = document.getElementById('spectre') as HTMLCanvasElement | null;
  if (!c || !c.clientWidth) return;
  const { ctx, w, h } = preparer(c);
  ctx.fillStyle = '#02030a'; ctx.fillRect(0, 0, w, h);
  const x = (nm: number) => 20 + ((nm - 380) / (700 - 380)) * (w - 40);
  // Fond continu faible (rayonnement thermique des gouttelettes)
  for (let nm = 380; nm <= 700; nm += 2) { ctx.fillStyle = rgb(couleurLongueurOnde(nm), 0.1); ctx.fillRect(x(nm), 22, x(nm + 2) - x(nm) + 0.5, h - 70); }
  const p = poidsRaies(vitesse);
  RAIES.forEach((r, i) => {
    const c2 = couleurLongueurOnde(r.nm), xx = x(r.nm), a = p[i];
    const g = ctx.createLinearGradient(xx - 10, 0, xx + 10, 0);
    g.addColorStop(0, rgb(c2, 0)); g.addColorStop(0.5, rgb(c2, Math.min(1, a * 1.1))); g.addColorStop(1, rgb(c2, 0));
    ctx.fillStyle = g; ctx.fillRect(xx - 10, 22, 20, h - 70);
    ctx.fillStyle = rgb([255, 255, 255], 0.25 + 0.75 * a); ctx.fillRect(xx - 1, 22, 2, h - 70);
    ctx.fillStyle = a > 0.05 ? '#eef2ff' : '#5a6488'; ctx.font = '700 14px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(r.el, xx, 16);
    ctx.fillStyle = '#a3b0d8'; ctx.font = '12px system-ui';
    ctx.fillText(String(r.nm), xx, h - 32);
  });
  ctx.fillStyle = '#a3b0d8'; ctx.font = '13px system-ui'; ctx.textAlign = 'left';
  ctx.fillText('violet', 20, h - 10); ctx.textAlign = 'right'; ctx.fillText('rouge · longueur d’onde en nanomètres', w - 20, h - 10);
  dessinerMeteoreCouleur();
}

let animMet = 0;
function dessinerMeteoreCouleur() {
  cancelAnimationFrame(animMet);
  const c = document.getElementById('met') as HTMLCanvasElement | null;
  if (!c || !c.clientWidth) return;
  const t0 = performance.now(), coul = couleurMeteore(vitesse), duree = 1.6 * (40 / vitesse) ** 0.6;
  const pas = (now: number) => {
    if (vue !== 'couleurs') return;
    const { ctx, w, h } = preparer(c);
    ctx.fillStyle = '#040817'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) { ctx.fillStyle = '#ffffff55'; ctx.fillRect((i * 137) % w, (i * 71) % h, 1.2, 1.2); }
    const f = ((now - t0) / 1000 / (duree + 0.8)) % 1, g = Math.min(1, f * (duree + 0.8) / duree);
    const x0 = w * 0.08, y0 = h * 0.2, x1 = w * 0.92, y1 = h * 0.8;
    const xt = x0 + (x1 - x0) * g, yt = y0 + (y1 - y0) * g;
    const fade = f * (duree + 0.8) > duree ? 1 - (f * (duree + 0.8) - duree) / 0.8 : 1;
    const gr = ctx.createLinearGradient(x0, y0, xt, yt);
    gr.addColorStop(0, rgb(coul, 0)); gr.addColorStop(1, rgb(coul, fade));
    ctx.strokeStyle = gr; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x0 + (xt - x0) * 0.4, y0 + (yt - y0) * 0.4); ctx.lineTo(xt, yt); ctx.stroke();
    if (fade === 1) {
      const rg = ctx.createRadialGradient(xt, yt, 0, xt, yt, 26);
      rg.addColorStop(0, '#fff'); rg.addColorStop(0.3, rgb(coul, 0.9)); rg.addColorStop(1, rgb(coul, 0));
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(xt, yt, 26, 0, 2 * Math.PI); ctx.fill();
    }
    animMet = requestAnimationFrame(pas);
  };
  animMet = requestAnimationFrame(pas);
}

// ---------------------------------------------------------------- Démarrage

vueSoir(); vueCompter(); vueBolide(); vueCouleurs();
montrer(vue);
chargerEtoiles().then((e) => { etoiles = e; dessinerDomeBolide(); }).catch(() => { /* ciel sans étoiles */ });
requestAnimationFrame(animer);
window.addEventListener('resize', () => { dessinerDomeBolide(); dessinerSpectre(); });
