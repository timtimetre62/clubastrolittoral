// Le ciel qui chante : chaque étoile devient une note. Hauteur = position, volume = éclat, timbre = couleur.
import { entete, esc, $, chargerEtoiles, chargerConstellations, nomConstellation, nomEtoileFr, couleurCI, lieuCourant, lire, ecrire, type Etoile } from './commun';
import { matriceEqjHor, mul, azAltDeVec, vecRaDec, DEG } from '../astro';
import { GAMMES, frequence, volume } from './calculs';

entete('chant.html');

const app = document.createElement('main');
app.className = 'page';
document.body.append(app);
app.innerHTML = `
  <h1>Le ciel qui chante</h1>
  <p class="intro">Chaque étoile devient une note : plus elle est haute dans la figure, plus la note est aiguë ; plus elle brille, plus elle sonne fort ;
    les étoiles bleues tintent comme des cloches, les rouges ronronnent comme un violoncelle.</p>
  <div class="grille2">
    <div class="fig chant-fig"><canvas id="toile"></canvas></div>
    <div class="panneau chant-cmd">
      <label>Que faire chanter ?
        <select id="choix"><option value="soir">Le ciel de ce soir au-dessus du club</option></select></label>
      <div class="ligne">
        <label>Gamme <select id="gamme"><option value="pentatonique">Pentatonique (douce)</option><option value="majeure">Majeure</option><option value="mystere">Mystérieuse</option></select></label>
        <label>Tempo <input id="tempo" type="range" min="4" max="30" value="12" /></label>
      </div>
      <div class="ligne"><button class="principal" id="jouer">▶ Faire chanter</button><button id="stop" disabled>■ Arrêter</button></div>
      <p id="joue" class="note joue">Touchez « Faire chanter » et montez le son.</p>
      <ul class="legende-chant">
        <li><i style="background:rgb(155,176,255)"></i> Étoile bleue, très chaude : son clair de cloche</li>
        <li><i style="background:rgb(255,244,220)"></i> Étoile jaune comme le Soleil : son de flûte</li>
        <li><i style="background:rgb(255,170,110)"></i> Étoile rouge, plus froide : son grave et chaud</li>
      </ul>
    </div>
  </div>`;

const style = document.createElement('style');
style.textContent = `
  .chant-fig { min-height: min(70vh, 620px); }
  .chant-cmd { display: flex; flex-direction: column; gap: 14px; }
  .chant-cmd select { width: 100%; }
  .joue { min-height: 3em; font-size: 16px; color: var(--texte); }
  .legende-chant { list-style: none; padding: 0; margin: 0; display: grid; gap: 6px; font-size: 14px; color: var(--doux); }
  .legende-chant i { display: inline-block; width: 12px; height: 12px; border-radius: 50%; margin-right: 6px; vertical-align: middle; }`;
document.head.append(style);

interface Point { e: Etoile; x: number; y: number; flash: number }
let points: Point[] = [], lignes: [number, number][][] = [], titre = '';
let lecture: { t0: number; duree: number; prochain: number; ordre: Point[] } | null = null;
let ctxAudio: AudioContext | null = null;

const toile = $<HTMLCanvasElement>('#toile');
const g = toile.getContext('2d')!;

/** Projection gnomonique autour d'une direction, x vers l'est à gauche comme dans le ciel. */
function projeter(ra: number, dec: number, ra0: number, dec0: number): [number, number] | null {
  const a = ra * DEG, d = dec * DEG, a0 = ra0 * DEG, d0 = dec0 * DEG;
  const c = Math.sin(d0) * Math.sin(d) + Math.cos(d0) * Math.cos(d) * Math.cos(a - a0);
  if (c <= 0.2) return null;
  return [-(Math.cos(d) * Math.sin(a - a0)) / c, (Math.cos(d0) * Math.sin(d) - Math.sin(d0) * Math.cos(d) * Math.cos(a - a0)) / c];
}

async function demarrer() {
  const [etoiles, cons] = await Promise.all([chargerEtoiles(), chargerConstellations()]);
  const sel = $<HTMLSelectElement>('#choix');
  const tri = [...cons].sort((a, b) => a.fr.localeCompare(b.fr, 'fr'));
  sel.insertAdjacentHTML('beforeend', tri.filter((c) => c.lines.length).map((c) => `<option value="${esc(c.id)}">${esc(c.fr)}</option>`).join(''));
  const pref = lire('chantChoix', 'Ori');
  if ([...sel.options].some((o) => o.value === pref)) sel.value = pref;
  $<HTMLSelectElement>('#gamme').value = lire('chantGamme', 'pentatonique');

  const preparer = () => {
    arreter();
    const id = sel.value;
    ecrire('chantChoix', id);
    if (id === 'soir') {
      // Les étoiles jusqu'à la magnitude 3,5 au-dessus de l'horizon, vues en projection azimutale.
      const lieu = lieuCourant(), m = matriceEqjHor(new Date(), lieu);
      points = etoiles.filter((e) => e.mag <= 3.5).flatMap((e) => {
        const { az, alt } = azAltDeVec(mul(m, vecRaDec(e.ra, e.dec)));
        if (alt < 5) return [];
        const r = (90 - alt) / 90;
        return [{ e, x: -Math.sin(az * DEG) * r, y: Math.cos(az * DEG) * r, flash: 0 }];
      });
      lignes = [];
      titre = `Le ciel de ${new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}, ${points.length} étoiles`;
    } else {
      const c = cons.find((x) => x.id === id)!;
      const membres = etoiles.filter((e) => e.con === id && e.mag <= 5.2);
      const pts = c.lines.flat();
      const v = pts.reduce((s, [ra, dec]) => { const w = vecRaDec(ra, dec); return [s[0] + w[0], s[1] + w[1], s[2] + w[2]]; }, [0, 0, 0]);
      const ra0 = (Math.atan2(v[1], v[0]) / DEG + 360) % 360, dec0 = Math.atan2(v[2], Math.hypot(v[0], v[1])) / DEG;
      points = membres.flatMap((e) => { const p = projeter(e.ra, e.dec, ra0, dec0); return p ? [{ e, x: p[0], y: p[1], flash: 0 }] : []; });
      lignes = c.lines.map((l) => l.map(([ra, dec]) => projeter(ra, dec, ra0, dec0)).filter((p): p is [number, number] => !!p));
      titre = `${nomConstellation(id)}, ${points.length} étoiles`;
    }
    $('#joue').textContent = titre;
    dessiner(0);
  };
  sel.addEventListener('change', preparer);
  $('#gamme').addEventListener('change', (e) => ecrire('chantGamme', (e.target as HTMLSelectElement).value));
  preparer();
}

function cadre() {
  const W = toile.clientWidth, H = toile.clientHeight, dpr = devicePixelRatio || 1;
  if (toile.width !== Math.round(W * dpr)) { toile.width = Math.round(W * dpr); toile.height = Math.round(H * dpr); }
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const xs = [...points.map((p) => p.x), ...lignes.flat().map((p) => p[0])], ys = [...points.map((p) => p.y), ...lignes.flat().map((p) => p[1])];
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const s = Math.min((W - 60) / (maxX - minX || 1), (H - 60) / (maxY - minY || 1));
  const cx = W / 2 - ((minX + maxX) / 2) * s, cy = H / 2 + ((minY + maxY) / 2) * s;
  return { W, H, X: (x: number) => cx + x * s, Y: (y: number) => cy - y * s, minX, maxX };
}

function dessiner(progres: number) {
  if (!points.length) return;
  const { W, H, X, Y, minX, maxX } = cadre();
  const fond = g.createRadialGradient(W / 2, H * 0.4, 0, W / 2, H / 2, Math.max(W, H) * 0.75);
  fond.addColorStop(0, '#0d1638'); fond.addColorStop(1, '#02040d');
  g.fillStyle = fond; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(140,170,255,.35)'; g.lineWidth = 1.2;
  for (const l of lignes) { g.beginPath(); l.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)))); g.stroke(); }
  if (lecture) {
    const xb = X(minX + (maxX - minX) * progres);
    const grad = g.createLinearGradient(xb - 40, 0, xb, 0);
    grad.addColorStop(0, 'rgba(255,209,102,0)'); grad.addColorStop(1, 'rgba(255,209,102,.25)');
    g.fillStyle = grad; g.fillRect(xb - 40, 0, 40, H);
    g.fillStyle = 'rgba(255,209,102,.8)'; g.fillRect(xb, 0, 2, H);
  }
  for (const p of points) {
    const [r, v, b] = couleurCI(p.e.ci);
    const rayon = Math.max(1.2, 5.5 - p.e.mag * 0.9) * (1 + p.flash * 1.8);
    if (p.flash > 0) {
      const halo = g.createRadialGradient(X(p.x), Y(p.y), 0, X(p.x), Y(p.y), rayon * 6);
      halo.addColorStop(0, `rgba(${r},${v},${b},${0.6 * p.flash})`); halo.addColorStop(1, `rgba(${r},${v},${b},0)`);
      g.fillStyle = halo; g.beginPath(); g.arc(X(p.x), Y(p.y), rayon * 6, 0, 7); g.fill();
    }
    g.fillStyle = `rgb(${r},${v},${b})`;
    g.beginPath(); g.arc(X(p.x), Y(p.y), rayon, 0, 7); g.fill();
  }
}

function jouerNote(p: Point, minY: number, maxY: number) {
  if (!ctxAudio) return;
  const gamme = GAMMES[$<HTMLSelectElement>('#gamme').value] ?? GAMMES.pentatonique;
  const f = frequence((p.y - minY) / (maxY - minY || 1), gamme);
  const t = ctxAudio.currentTime, vol = volume(p.e.mag) * 0.35;
  const o = ctxAudio.createOscillator(), env = ctxAudio.createGain(), filtre = ctxAudio.createBiquadFilter();
  // Couleur → timbre : bleu = sinus brillant et long, jaune = triangle, rouge = dent de scie filtrée.
  o.type = p.e.ci < 0.3 ? 'sine' : p.e.ci < 1 ? 'triangle' : 'sawtooth';
  filtre.type = 'lowpass'; filtre.frequency.value = p.e.ci < 1 ? 6000 : 900;
  o.frequency.value = f;
  const tenue = p.e.ci < 0.3 ? 2.2 : p.e.ci < 1 ? 1.4 : 1.0;
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(vol, t + 0.02);
  env.gain.exponentialRampToValueAtTime(0.0008, t + tenue);
  o.connect(filtre).connect(env).connect(ctxAudio.destination);
  o.start(t); o.stop(t + tenue + 0.05);
  p.flash = 1;
  $('#joue').textContent = `${nomEtoileFr(p.e)} · magnitude ${p.e.mag.toLocaleString('fr-FR', { maximumFractionDigits: 1 })}${p.e.al ? ` · à ${Math.round(p.e.al).toLocaleString('fr-FR')} années-lumière` : ''}`;
}

function boucle() {
  if (!lecture) return;
  const ecoule = (performance.now() - lecture.t0) / 1000;
  const progres = Math.min(1, ecoule / lecture.duree);
  const { minX, maxX } = { minX: Math.min(...points.map((p) => p.x)), maxX: Math.max(...points.map((p) => p.x)) };
  const ys = points.map((p) => p.y), minY = Math.min(...ys), maxY = Math.max(...ys);
  while (lecture.prochain < lecture.ordre.length && (lecture.ordre[lecture.prochain].x - minX) / (maxX - minX || 1) <= progres) {
    jouerNote(lecture.ordre[lecture.prochain++], minY, maxY);
  }
  for (const p of points) p.flash = Math.max(0, p.flash - 0.03);
  dessiner(progres);
  if (progres < 1 || points.some((p) => p.flash > 0)) requestAnimationFrame(boucle);
  else arreter();
}

function arreter() {
  lecture = null;
  points.forEach((p) => (p.flash = 0));
  $<HTMLButtonElement>('#jouer').disabled = false;
  $<HTMLButtonElement>('#stop').disabled = true;
  dessiner(0);
}

$('#jouer').addEventListener('click', async () => {
  try { ctxAudio ??= new AudioContext(); await ctxAudio.resume(); } catch { $('#joue').textContent = 'Le son n’est pas disponible sur cet appareil.'; return; }
  const tempo = +$<HTMLInputElement>('#tempo').value;
  const ordre = [...points].sort((a, b) => a.x - b.x);
  lecture = { t0: performance.now(), duree: Math.max(6, ordre.length / tempo * 2.2), prochain: 0, ordre };
  $<HTMLButtonElement>('#jouer').disabled = true;
  $<HTMLButtonElement>('#stop').disabled = false;
  requestAnimationFrame(boucle);
});
$('#stop').addEventListener('click', arreter);
const ro = new ResizeObserver(() => dessiner(0));
ro.observe(toile);
demarrer().catch(() => { $('#joue').textContent = 'Impossible de charger les étoiles.'; });
