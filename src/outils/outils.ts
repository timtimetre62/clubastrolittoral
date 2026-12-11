// Page d'accueil du club : ciel animé, bandeau « ce soir » et tuiles des applis.
import * as A from 'astronomy-engine';
import './commun'; // styles communs ; pas de barre de navigation sur le menu lui-même
import { lieuCourant, esc, RUBRIQUES, boutonNuit, brancherNuit } from './commun';
import { ILLUSTRATIONS } from './illustrations';
import { ESSAIMS_IMO, zhrDuJour } from './meteores-calc';

const lieu = lieuCourant();
const obs = new A.Observer(lieu.lat, lieu.lon, lieu.alt);
const mouvement = !matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------------------------------------------------------------- Tuiles

const TUILES: [string, string, string, string][] = [
  ['planetarium.html', 'Planétarium 3D', 'Le ciel en direct depuis le terrain, de l’horizon jusqu’aux vraies photos des galaxies : visite guidée commentée, mode projection et mode nuit.', 'Émerveiller'],
  ['formation.html', 'Parcours de formation', 'Quatre niveaux, du premier regard au ciel jusqu’à l’astrophoto : leçons courtes, calculateurs, mini-quiz, badges et mode projection pour les séances au local.', 'Se former'],
  ['membres.html', 'Espace membres', 'Votre fiche de membre, votre progression et vos badges, votre carnet d’observation, le carnet commun et la galerie photo du club.', 'Le club'],
  ['carte.html', 'Carte du ciel et soirées', 'Le ciel en direct depuis le terrain du club, la météo et le programme de la soirée d’observation avec les objets à viser.', 'Préparer la soirée'],
  ['quiz.html', 'Astro-Quiz du club', 'Le quiz à jouer ensemble sur grand écran, chacun répond sur son téléphone. Trois niveaux, profils et classement.', 'Animer'],
  ['compte.html', 'Rendez-vous du ciel', 'Compte à rebours des éclipses, étoiles filantes, oppositions et passages de l’ISS au-dessus du club.', 'Préparer la soirée'],
  ['meteores.html', 'Étoiles filantes et bolides', 'Les essaims de la nuit, le comptage façon IMO, le signalement d’un bolide et ce que racontent ses couleurs.', 'Observer'],
  ['aurores.html', 'Aurores boréales', 'Prévisions en direct, ovale auroral sur le globe et simulation de notre horizon nord selon l’indice Kp.', 'Observer'],
  ['polaire.html', 'Mise en station', 'Où placer la Polaire dans le viseur ce soir, et un entraînement chronométré aux vis d’altitude et d’azimut.', 'Se former'],
  ['atelier.html', 'Atelier des réglages', 'Collimater un Newton et faire la mise au point au masque de Bahtinov, sans risquer le matériel ni attendre la nuit.', 'Se former'],
  ['traitement.html', 'Labo de traitement', 'D’une brute presque noire à l’image finale : calibration, empilement, gradient, étirement et couleurs, étape par étape.', 'Se former'],
  ['seance.html', 'Mode animateur', 'Composez une séance avec les leçons du parcours et projetez-la au local, questions à la salle et mode nuit compris.', 'Animer'],
  ['labo.html', 'Labo astrophoto', 'Vos propres poses (FITS, RAW, TIFF, JPEG) calibrées, triées, alignées et empilées dans le navigateur, puis révélées : gradient, couleurs, étirement.', 'Astrophoto'],
  ['cadrage.html', 'Simulateur de cadrage', 'Un objet, tous les télescopes et caméras du club : voyez lequel cadre le mieux avant la soirée.', 'Astrophoto'],
  ['lumiere.html', 'Le voyage de la lumière', 'Entrez votre date de naissance : quelle étoile vous envoie ce soir une lumière partie ce jour-là ?', 'Émerveiller'],
  ['chant.html', 'Le ciel qui chante', 'Les étoiles d’une constellation transformées en musique : la hauteur, l’éclat et la couleur deviennent des notes.', 'Émerveiller'],
  ['echelle.html', 'Le système solaire sur la côte', 'Posez le Soleil sur la plage et découvrez où placer chaque planète pour une promenade à l’échelle.', 'Émerveiller'],
];

// ---------------------------------------------------------------- Styles de l'accueil

const style = document.createElement('style');
style.textContent = `
  body { background: #03050f; }
  #fond { position: fixed; inset: 0; width: 100%; height: 100%; z-index: -1; display: block; }
  .page { position: relative; }
  .heros { min-height: min(78vh, 720px); display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); gap: clamp(20px, 4vw, 56px); align-items: center; padding: clamp(20px, 6vh, 70px) 0 30px; }
  .surtitre { display: inline-flex; align-items: center; gap: 10px; font-size: 14px; letter-spacing: .14em; text-transform: uppercase; color: #9fb2ff; margin-bottom: 18px; }
  .surtitre svg { width: 34px; height: 34px; }
  .titre { font-size: clamp(46px, 8.4vw, 112px); line-height: .92; letter-spacing: -.035em; font-weight: 850; margin: 0 0 22px; text-wrap: balance;
    background: linear-gradient(100deg, #ffffff 0%, #dfe6ff 35%, #ffd98a 55%, #ff9ec9 75%, #9fb2ff 100%); background-size: 220% 100%;
    -webkit-background-clip: text; background-clip: text; color: transparent; animation: reflet 9s ease-in-out infinite alternate; }
  @keyframes reflet { from { background-position: 0% 0; } to { background-position: 100% 0; } }
  .accroche { font-size: clamp(18px, 1.6vw, 21px); color: #c3ccef; max-width: 46ch; margin: 0 0 28px; }
  .actions { display: flex; gap: 12px; flex-wrap: wrap; }
  .actions a { font-size: 17px; padding: 14px 22px; border-radius: 14px; font-weight: 700; }
  .actions .cta { background: linear-gradient(135deg, #ffd166, #ff9e6b); color: #1d1200; border: 0; box-shadow: 0 10px 34px -8px #ffb36b99; }
  .actions .cta:hover { box-shadow: 0 14px 44px -6px #ffb36bcc; transform: translateY(-1px); }
  .actions .verre { background: #ffffff10; border: 1px solid #ffffff2a; backdrop-filter: blur(8px); }
  .ce-soir { position: relative; border-radius: 24px; padding: 22px; background: linear-gradient(160deg, #ffffff14, #ffffff06); border: 1px solid #ffffff24;
    backdrop-filter: blur(14px) saturate(1.3); -webkit-backdrop-filter: blur(14px) saturate(1.3); box-shadow: 0 30px 80px -30px #000c, inset 0 1px 0 #ffffff22; }
  .ce-soir h2 { font-size: 14px; letter-spacing: .14em; text-transform: uppercase; color: #9fb2ff; margin: 0 0 14px; display: flex; justify-content: space-between; }
  .ce-soir h2 time { color: #fff; letter-spacing: 0; font-variant-numeric: tabular-nums; font-size: 15px; }
  .lune { display: grid; grid-template-columns: 92px minmax(0, 1fr); gap: 16px; align-items: center; margin-bottom: 16px; }
  .lune svg { width: 92px; height: 92px; filter: drop-shadow(0 0 18px #fff3c855); }
  .lune b { font-size: 22px; display: block; }
  .lune small, .soir-ligne small { color: var(--doux); font-size: 14px; }
  .soir-grille { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .soir-ligne { background: #00000033; border: 1px solid #ffffff12; border-radius: 14px; padding: 10px 12px; }
  .soir-ligne b { display: block; font-size: 19px; font-variant-numeric: tabular-nums; }
  .soir-ligne.large { grid-column: 1 / -1; display: flex; gap: 12px; align-items: center; }
  .soir-ligne.large i { flex: none; width: 10px; height: 10px; border-radius: 50%; background: #ffd166; box-shadow: 0 0 12px #ffd166; animation: pouls 2s infinite; }
  @keyframes pouls { 50% { opacity: .35; } }
  .rubrique { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; margin: 26px 0 16px; }
  .rubrique h2 { font-size: clamp(26px, 3vw, 34px); margin: 0; letter-spacing: -.01em; }
  .rubrique span { color: var(--doux); }
  .tuiles { display: grid; grid-auto-flow: dense; grid-template-columns: repeat(auto-fill, minmax(min(100%, 330px), 1fr)); gap: 20px; perspective: 1400px; }
  .tuile { --mx: 50%; --my: 50%; --rx: 0deg; --ry: 0deg; position: relative; display: grid; grid-template-rows: 210px auto; border-radius: 22px; overflow: hidden; isolation: isolate;
    background: linear-gradient(180deg, #121a3f, #0b1130); border: 1px solid #ffffff1c; color: var(--texte); text-decoration: none;
    transform: rotateX(var(--rx)) rotateY(var(--ry)); transform-style: preserve-3d; transition: transform .25s ease-out, box-shadow .25s, border-color .25s;
    box-shadow: 0 18px 40px -24px #000; opacity: 0; translate: 0 26px; animation: entree .8s cubic-bezier(.2,.8,.2,1) forwards; }
  .tuile::after { content: ''; position: absolute; inset: 0; border-radius: inherit; pointer-events: none; z-index: 2;
    background: radial-gradient(420px circle at var(--mx) var(--my), #ffffff22, transparent 45%); opacity: 0; transition: opacity .3s; }
  .tuile:hover, .tuile:focus-visible { border-color: #ffd16688; box-shadow: 0 30px 60px -24px #000, 0 0 0 1px #ffd16633, 0 0 60px -20px #ffd16666; }
  .tuile:hover::after { opacity: 1; }
  .tuile svg { width: 100%; height: 100%; display: block; transition: transform .6s cubic-bezier(.2,.8,.2,1); }
  .tuile:hover svg { transform: scale(1.06); }
  .tuile .texte { padding: 16px 18px 20px; position: relative; }
  .tuile .etiquette { display: inline-block; font-size: 12px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: #ffd166; margin-bottom: 6px; }
  .tuile b { font-size: 21px; display: block; margin-bottom: 6px; }
  .tuile .desc { color: var(--doux); font-size: 15px; }
  .tuile .fleche { position: absolute; right: 16px; top: 16px; width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; background: #ffffff10; color: #fff; transition: background .2s, transform .2s; }
  .tuile:hover .fleche { background: #ffd166; color: #1d1200; transform: translateX(3px); }
  .tuile.vedette { grid-column: span 2; grid-template-rows: 300px auto; }
  @keyframes entree { to { opacity: 1; translate: 0 0; } }
  .filtres { display: flex; gap: 8px; flex-wrap: wrap; margin: -4px 0 18px; }
  .filtres button { border-radius: 999px; padding: 6px 16px; background: #ffffff0d; border-color: #ffffff22; font-size: 15px; }
  .filtres button[aria-pressed=true] { background: linear-gradient(135deg, #ffd16633, #ff9ec922); border-color: #ffd16688; color: #fff; }
  .tuile[hidden] { display: none; }
  .surtitre .bouton-nuit { margin-left: auto; letter-spacing: 0; text-transform: none; font-size: 15px; color: var(--texte); }
  .surtitre .bouton-nuit svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 1.8; }
  .pied { margin-top: 48px; padding-top: 20px; border-top: 1px solid #ffffff14; color: var(--doux); font-size: 14px; display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
  @media (max-width: 900px) { .heros { grid-template-columns: minmax(0, 1fr); min-height: 0; } .tuile.vedette { grid-column: auto; grid-template-rows: 210px auto; } }
  @media (max-width: 600px), (max-height: 520px) {
    .heros { padding-top: 12px; gap: 18px; }
    .titre { font-size: clamp(38px, 11vw, 56px); margin-bottom: 12px; }
    .accroche { font-size: 16px; margin-bottom: 16px; }
    .actions a { padding: 11px 16px; font-size: 16px; }
    .rubrique { margin-top: 18px; }
  }
  @media (max-width: 600px) {
    .surtitre { width: 100%; }
    .tuile, .tuile.vedette { grid-template-rows: 130px auto; }
    .tuile b { font-size: 19px; }
    .filtres { flex-wrap: nowrap; overflow-x: auto; margin-inline: calc(-1 * max(16px, 4vw)); padding-inline: max(16px, 4vw); scrollbar-width: none; }
    .filtres button { flex: none; }
  }
  @media (prefers-reduced-motion: reduce) { .tuile { opacity: 1; translate: 0 0; } }`;
document.head.append(style);

// ---------------------------------------------------------------- Le ciel de ce soir

function nuitNoire(now: Date): [Date, Date] | null {
  const ch = (dir: number, t: Date) => A.SearchAltitude(A.Body.Sun, obs, dir, t, 2, -12)?.date ?? null;
  let soir = ch(-1, new Date(now.getTime() - 16 * 3600e3)), matin = soir && ch(+1, soir);
  if (soir && matin && matin < now) { soir = ch(-1, now); matin = soir && ch(+1, soir); }
  return soir && matin ? [soir, matin] : null;
}

function dessinLune(phase: number): string {
  // phase : élongation 0 (nouvelle) → 180 (pleine) → 360
  const R = 40, croissante = phase < 180, f = Math.cos((phase * Math.PI) / 180);
  const rx = Math.abs(f) * R, gibbeuse = (croissante ? phase : 360 - phase) > 90;
  const eclairee = `M0 ${-R} A${R} ${R} 0 0 1 0 ${R} A${rx.toFixed(2)} ${R} 0 0 ${gibbeuse ? 1 : 0} 0 ${-R}z`;
  return `<svg viewBox="-46 -46 92 92" aria-hidden="true"><defs><radialGradient id="l-sol" cx=".4" cy=".4"><stop offset="0" stop-color="#fffbea"/><stop offset="1" stop-color="#d9cfae"/></radialGradient></defs>
    <circle r="${R}" fill="#1a2140"/><circle r="${R}" fill="none" stroke="#ffffff1a"/>
    <path d="${eclairee}" fill="url(#l-sol)" transform="${croissante ? '' : 'scale(-1 1)'}"/>
    <g fill="#00000018"><circle cx="-12" cy="-10" r="7"/><circle cx="10" cy="12" r="9"/><circle cx="14" cy="-16" r="4"/><circle cx="-16" cy="16" r="5"/></g></svg>`;
}

function nomPhase(phase: number): string {
  if (phase < 10 || phase > 350) return 'Nouvelle Lune';
  if (phase < 80) return 'Premier croissant';
  if (phase < 100) return 'Premier quartier';
  if (phase < 170) return 'Lune gibbeuse croissante';
  if (phase < 190) return 'Pleine Lune';
  if (phase < 260) return 'Lune gibbeuse décroissante';
  if (phase < 280) return 'Dernier quartier';
  return 'Dernier croissant';
}

const fmtH = (d: Date) => d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

function panneauSoir(): string {
  const now = new Date();
  const phase = A.MoonPhase(now);
  const illum = A.Illumination(A.Body.Moon, now).phase_fraction;
  const nuit = nuitNoire(now);
  const coucher = A.SearchRiseSet(A.Body.Sun, obs, -1, new Date(now.getTime() - 12 * 3600e3), 2)?.date;
  const essaim = ESSAIMS_IMO.map((e) => ({ e, z: zhrDuJour(e, now) })).filter((x) => x.z >= 2).sort((a, b) => b.z - a.z)[0];
  // Planètes visibles au milieu de la nuit noire
  const milieu = nuit ? new Date((nuit[0].getTime() + nuit[1].getTime()) / 2) : now;
  const planetes = ([[A.Body.Venus, 'Vénus'], [A.Body.Mars, 'Mars'], [A.Body.Jupiter, 'Jupiter'], [A.Body.Saturn, 'Saturne']] as [A.Body, string][])
    .filter(([b]) => [nuit?.[0] ?? now, milieu, nuit?.[1] ?? now].some((t) => { const eq = A.Equator(b, t, obs, true, true); return A.Horizon(t, obs, eq.ra, eq.dec).altitude > 10; }))
    .map(([, n]) => n);
  return `<div class="ce-soir">
    <h2><span>Ce soir au club</span><time id="horloge">${fmtH(now)}</time></h2>
    <div class="lune">${dessinLune(phase)}<div><b>${nomPhase(phase)}</b><small>éclairée à ${Math.round(illum * 100)} % · ${illum < 0.35 ? 'belle nuit pour le ciel profond' : illum > 0.75 ? 'parfaite pour observer la Lune elle-même' : 'gênante en début de nuit'}</small></div></div>
    <div class="soir-grille">
      <div class="soir-ligne"><small>Coucher du Soleil</small><b>${coucher ? fmtH(coucher) : '—'}</b></div>
      <div class="soir-ligne"><small>Nuit noire</small><b>${nuit ? `${fmtH(nuit[0])} → ${fmtH(nuit[1])}` : 'pas cette nuit'}</b></div>
      <div class="soir-ligne large"><i></i><div><small>À voir</small><b style="font-size:17px">${planetes.length ? esc(planetes.join(', ')) : 'Ciel profond'}${essaim ? ` · ${esc(essaim.e.nom)}` : ''}</b></div></div>
    </div></div>`;
}

// ---------------------------------------------------------------- Page

const fleche = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
const embleme = `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="#ffffff0d" stroke="#9fb2ff55"/><path d="M6 27 q7 -4 14 0 t14 0" stroke="#7fb2ff" stroke-width="2" fill="none"/><path d="M6 31 q7 -4 14 0 t14 0" stroke="#7fb2ff88" stroke-width="2" fill="none"/><path d="M14 22 L26 12" stroke="#ffd166" stroke-width="4" stroke-linecap="round"/><circle cx="29" cy="9" r="1.6" fill="#fff"/></svg>`;

const canvas = document.createElement('canvas');
canvas.id = 'fond';
document.body.prepend(canvas);
const app = document.createElement('main');
app.className = 'page';
document.body.append(app);

app.innerHTML = `
  <section class="heros">
    <div>
      <div class="surtitre">${embleme}<span>Pernes-lès-Boulogne · Côte d’Opale</span>${boutonNuit('nuit-accueil')}</div>
      <h1 class="titre">Club Astro Littoral</h1>
      <p class="accroche">Toutes les applis du club pour préparer les soirées, animer les réunions et émerveiller les membres. Sur ordinateur, grand écran ou téléphone.</p>
      <div class="actions"><a class="bouton cta" href="carte.html">Ouvrir la carte du ciel ${fleche}</a><a class="bouton verre" href="formation.html">Se former</a><a class="bouton verre" href="quiz.html">Lancer l’Astro-Quiz</a></div>
    </div>
    ${panneauSoir()}
  </section>
  <div class="rubrique"><h2 id="titre-applis">Les applis du club</h2><span>${TUILES.length} applis, sans installation</span></div>
  <div class="filtres" role="group" aria-label="Afficher les applis d’une rubrique">${['Toutes', ...RUBRIQUES].filter((r) => r === 'Toutes' || TUILES.some(([, , , c]) => c === r))
    .map((r, i) => `<button type="button" data-rubrique="${r}" aria-pressed="${i === 0}">${r}</button>`).join('')}</div>
  <div class="tuiles" aria-labelledby="titre-applis">${TUILES.map(([u, t, d, cat], i) => `<a class="tuile${i === 0 ? ' vedette' : ''}" data-rubrique="${cat}" href="${u}" style="animation-delay:${(0.08 * i + 0.15).toFixed(2)}s">
    ${ILLUSTRATIONS[u]?.() ?? ''}<div class="texte"><span class="etiquette">${cat}</span><b>${t}</b><span class="desc">${d}</span><span class="fleche">${fleche}</span></div></a>`).join('')}</div>
  <footer class="pied"><span>${esc(lieu.nom ?? 'Club Astro Littoral')} · ${lieu.lat.toFixed(2).replace('.', ',')}° N, ${lieu.lon.toFixed(2).replace('.', ',')}° E</span><span>Calculs astronomiques : astronomy-engine · étoiles : catalogue HYG</span></footer>`;

brancherNuit();

// Filtres par rubrique : 17 tuiles, c'est long à faire défiler au téléphone.
const filtres = app.querySelectorAll<HTMLButtonElement>('.filtres button');
filtres.forEach((b) => b.addEventListener('click', () => {
  const r = b.dataset.rubrique!;
  filtres.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  app.querySelectorAll<HTMLElement>('.tuile').forEach((t) => {
    t.hidden = r !== 'Toutes' && t.dataset.rubrique !== r;
    t.style.animation = 'none'; t.style.opacity = '1'; t.style.translate = '0 0';
  });
}));

setInterval(() => { const h = document.getElementById('horloge'); if (h) h.textContent = fmtH(new Date()); }, 20e3);

// Relief des tuiles qui suit le pointeur.
if (mouvement) {
  document.querySelectorAll<HTMLElement>('.tuile').forEach((t) => {
    t.addEventListener('pointermove', (e) => {
      const r = t.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      t.style.setProperty('--mx', `${x * 100}%`); t.style.setProperty('--my', `${y * 100}%`);
      t.style.setProperty('--ry', `${(x - 0.5) * 7}deg`); t.style.setProperty('--rx', `${(0.5 - y) * 7}deg`);
    });
    t.addEventListener('pointerleave', () => { t.style.setProperty('--rx', '0deg'); t.style.setProperty('--ry', '0deg'); });
  });
}

// ---------------------------------------------------------------- Ciel animé en fond

interface Point { x: number; y: number; z: number; m: number; c: string; p: number }
interface Filante { x: number; y: number; vx: number; vy: number; t: number; d: number }
let points: Point[] = [], filantes: Filante[] = [];
let pX = 0, pY = 0, cibleX = 0, cibleY = 0;
const ctx = canvas.getContext('2d')!;

function initCiel() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const n = Math.round((innerWidth * innerHeight) / 2600);
  const teintes = ['#ffffff', '#cfe0ff', '#fff1d6', '#ffd9b0', '#b8ccff'];
  let s = 12345;
  const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  points = Array.from({ length: n }, () => ({ x: r() * innerWidth, y: r() * innerHeight, z: 0.2 + r() * 0.8, m: r(), c: teintes[Math.floor(r() * teintes.length)], p: r() * 6.28 }));
}

function dessinerCiel(t: number) {
  const w = innerWidth, h = innerHeight;
  pX += (cibleX - pX) * 0.04; pY += (cibleY - pY) * 0.04;
  const fond = ctx.createLinearGradient(0, 0, 0, h);
  fond.addColorStop(0, '#02030b'); fond.addColorStop(0.55, '#070c26'); fond.addColorStop(1, '#141b4a');
  ctx.fillStyle = fond; ctx.fillRect(0, 0, w, h);
  // Nébuleuses
  for (const [x, y, r, c] of [[0.82, 0.18, 0.45, '#6a3fd422'], [0.12, 0.65, 0.5, '#1f6fd01c'], [0.55, 0.95, 0.6, '#ff6fa814']] as [number, number, number, string][]) {
    const g = ctx.createRadialGradient(x * w + pX * 20, y * h + pY * 20, 0, x * w + pX * 20, y * h + pY * 20, r * Math.max(w, h));
    g.addColorStop(0, c); g.addColorStop(1, '#00000000');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }
  // Voie lactée : bande diagonale diffuse
  ctx.save(); ctx.translate(w / 2 + pX * 12, h / 2 + pY * 12); ctx.rotate(-0.42);
  const vl = ctx.createLinearGradient(0, -h * 0.22, 0, h * 0.22);
  vl.addColorStop(0, '#9fb4ff00'); vl.addColorStop(0.5, '#c8bcff17'); vl.addColorStop(1, '#9fb4ff00');
  ctx.fillStyle = vl; ctx.fillRect(-w, -h * 0.22, w * 2, h * 0.44); ctx.restore();
  // Étoiles scintillantes avec parallaxe
  for (const e of points) {
    const x = e.x + pX * 26 * e.z, y = e.y + pY * 26 * e.z;
    const sc = mouvement ? 0.65 + 0.35 * Math.sin(t * 0.0016 * (0.5 + e.m) + e.p) : 1;
    const a = (0.25 + 0.75 * e.z * e.m) * sc;
    ctx.globalAlpha = a; ctx.fillStyle = e.c;
    const r = e.m > 0.985 ? 1.7 : 0.4 + e.z * 0.9;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
    if (e.m > 0.985) { ctx.globalAlpha = a * 0.25; ctx.beginPath(); ctx.arc(x, y, r * 4, 0, 6.283); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
  // Étoiles filantes
  if (mouvement && Math.random() < 0.006 && filantes.length < 2) {
    const ang = 0.35 + Math.random() * 0.5, v = 9 + Math.random() * 6;
    filantes.push({ x: Math.random() * w * 0.9 + w * 0.1, y: Math.random() * h * 0.45, vx: -Math.cos(ang) * v, vy: Math.sin(ang) * v, t: 0, d: 40 + Math.random() * 30 });
  }
  for (const f of filantes) {
    f.t++; f.x += f.vx; f.y += f.vy;
    const a = Math.sin((f.t / f.d) * Math.PI);
    const g = ctx.createLinearGradient(f.x, f.y, f.x - f.vx * 12, f.y - f.vy * 12);
    g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(180,200,255,0)');
    ctx.strokeStyle = g; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(f.x - f.vx * 12, f.y - f.vy * 12); ctx.stroke();
    ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.beginPath(); ctx.arc(f.x, f.y, 1.6, 0, 6.283); ctx.fill();
  }
  filantes = filantes.filter((f) => f.t < f.d);
  // Lueur d'horizon (le littoral)
  const hz = ctx.createLinearGradient(0, h * 0.75, 0, h);
  hz.addColorStop(0, '#00000000'); hz.addColorStop(1, '#2a3a8a33');
  ctx.fillStyle = hz; ctx.fillRect(0, h * 0.75, w, h * 0.25);
}

initCiel();
// Sur téléphone, la barre d'adresse qui apparaît au défilement déclenche « resize » :
// on ne recalcule le ciel (coûteux) que si la largeur change vraiment (rotation, fenêtre).
let largeurCiel = innerWidth;
addEventListener('resize', () => { if (innerWidth !== largeurCiel) { largeurCiel = innerWidth; initCiel(); } });
addEventListener('pointermove', (e) => { cibleX = e.clientX / innerWidth - 0.5; cibleY = e.clientY / innerHeight - 0.5; });
const boucle = (t: number) => { if (!document.hidden) dessinerCiel(t); if (mouvement) requestAnimationFrame(boucle); };
requestAnimationFrame(boucle);
