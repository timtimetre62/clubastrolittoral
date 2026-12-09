// La machine à remonter le temps de la lumière.
import { entete, esc, $, chargerEtoiles, chargerConstellations, nomConstellation, nomEtoileFr, couleurCI, lieuCourant, lire, ecrire, type Etoile } from './commun';
import { anneesEntre, etoilesPourAge, HISTOIRE, anneeDepart, cardinal } from './calculs';
import { matriceEqjHor, mul, azAltDeVec, vecRaDec } from '../astro';

entete('lumiere.html');
const lieu = lieuCourant();
const app = document.createElement('main');
app.className = 'page';
document.body.append(app);
const style = document.createElement('style');
style.textContent = `
  .machine { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr); gap: 20px; align-items: stretch; margin-bottom: 26px; }
  .saisie { display: flex; flex-direction: column; gap: 12px; justify-content: center; }
  .saisie input { font-size: 22px; }
  .reponse { border-radius: 20px; padding: clamp(18px, 3vw, 32px); background: radial-gradient(circle at 80% 30%, #2b3d9c 0, #0e1540 60%, #070b1d 100%); position: relative; overflow: hidden; min-height: 260px; }
  .reponse .rayon { position: absolute; left: 0; right: 0; top: 50%; height: 2px; background: linear-gradient(90deg, transparent, #ffd16699, transparent); animation: file 3s linear infinite; }
  @keyframes file { from { transform: translateX(-100%); } to { transform: translateX(100%); } }
  .reponse .etoile-g { width: 90px; height: 90px; border-radius: 50%; float: right; margin: 0 0 10px 16px; }
  .reponse h2 { font-size: clamp(26px, 3.6vw, 40px); line-height: 1.1; margin: 0 0 10px; position: relative; }
  .reponse p { position: relative; color: #dfe6ff; margin: 6px 0; }
  .reponse .autres { color: var(--doux); font-size: 15px; }
  .route { list-style: none; margin: 0; padding: 0; border-left: 2px solid #ffd16655; }
  .route li { position: relative; padding: 10px 0 12px 22px; }
  .route li::before { content: ''; position: absolute; left: -7px; top: 18px; width: 12px; height: 12px; border-radius: 50%; background: var(--pt, #fff); box-shadow: 0 0 10px var(--pt, #fff); }
  .route .an { color: var(--accent); font-weight: 700; font-variant-numeric: tabular-nums; margin-right: 8px; }
  .route small { color: var(--doux); display: block; }
  @media (max-width: 760px) { .machine { grid-template-columns: minmax(0, 1fr); } }`;
document.head.append(style);

app.innerHTML = `
  <h1>Le voyage de la lumière</h1>
  <p class="intro">La lumière des étoiles voyage pendant des années avant d’arriver dans nos yeux. Donnez une date, et découvrez quelle étoile
    vous envoie ce soir une lumière partie ce jour-là.</p>
  <div class="machine">
    <form class="panneau saisie" id="f">
      <label>Votre date de naissance (ou n’importe quelle date)
        <input type="date" id="date" min="1900-01-01" required /></label>
      <label>Ou une année du passé <input type="number" id="annee" placeholder="ex. 1789" min="-3000" max="2020" /></label>
      <button class="principal">Remonter le temps</button>
      <p class="note">Les distances viennent du satellite Hipparcos. Au-delà de quelques centaines d’années-lumière, elles sont approximatives.</p>
    </form>
    <div class="reponse" id="rep"><span class="rayon"></span><h2>Entrez une date…</h2></div>
  </div>
  <h2>Sur la route de la lumière</h2>
  <p class="note">Pour chaque moment d’histoire, une étoile visible d’ici dont la lumière est partie à cette époque.</p>
  <ul class="route" id="route"></ul>`;

let etoiles: Etoile[] = [];

function ouVoir(e: Etoile): string {
  const now = new Date(), soir = new Date(now); soir.setHours(22, 0, 0, 0);
  const t = now.getHours() >= 18 || now.getHours() < 6 ? now : soir;
  const { az, alt } = azAltDeVec(mul(matriceEqjHor(t, lieu), vecRaDec(e.ra, e.dec)));
  const quand = t === now ? 'En ce moment' : 'Ce soir à 22 h';
  return alt > 5 ? `${quand}, elle est à ${alt.toFixed(0)}° de hauteur vers le ${cardinal(az)} (constellation : ${esc(nomConstellation(e.con))}).`
    : `Elle se trouve dans la constellation : ${esc(nomConstellation(e.con))}, sous l’horizon ${t === now ? 'en ce moment' : 'ce soir à 22 h'} : à guetter à une autre saison.`;
}

function chercher(depuis: Date, etiquette: string) {
  const ans = anneesEntre(depuis, new Date());
  if (ans < 4.3) { $('#rep').innerHTML = '<span class="rayon"></span><h2>Trop récent !</h2><p>Même l’étoile la plus proche, Proxima du Centaure, est à 4,2 années-lumière.</p>'; return; }
  let liste = etoilesPourAge(etoiles, ans, lieu.lat, 0.02);
  if (!liste.length) liste = etoilesPourAge(etoiles, ans, lieu.lat, 0.06, 6.5);
  const e = liste[0];
  if (!e) { $('#rep').innerHTML = `<span class="rayon"></span><h2>Pas d’étoile à ${Math.round(ans)} années-lumière visible à l’œil nu</h2>`; return; }
  const [r, v, b] = couleurCI(e.ci);
  $('#rep').innerHTML = `<span class="rayon"></span>
    <div class="etoile-g" style="background:radial-gradient(circle, #fff 0, rgb(${r},${v},${b}) 30%, rgba(${r},${v},${b},0) 70%)"></div>
    <p>${esc(etiquette)}, il y a ${ans.toFixed(1).replace('.', ',')} ans…</p>
    <h2>${esc(nomEtoileFr(e))}</h2>
    <p>Sa lumière, qui arrive ce soir dans vos yeux, est partie à ce moment-là : elle est à ${e.al.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} années-lumière.
      Magnitude ${e.mag.toLocaleString('fr-FR')}${e.mag > 4.5 ? ', visible sous un ciel bien noir ou aux jumelles' : ''}.</p>
    <p>${ouVoir(e)}</p>
    ${liste.length > 1 ? `<p class="autres">Autres messagères du même moment : ${liste.slice(1, 4).map((x) => esc(nomEtoileFr(x))).join(', ')}.</p>` : ''}`;
}

function route() {
  const now = new Date();
  $('#route').innerHTML = HISTOIRE.map(([an, quoi]) => {
    const ans = now.getUTCFullYear() - an;
    const e = etoilesPourAge(etoiles, ans, lieu.lat, 0.03, 4.5)[0] ?? etoilesPourAge(etoiles, ans, lieu.lat, 0.06, 6)[0];
    if (!e) return '';
    const [r, v, b] = couleurCI(e.ci);
    const dep = Math.round(anneeDepart(e.al, now));
    return `<li style="--pt:rgb(${r},${v},${b})"><span class="an">${an < 0 ? `${-an} av. J.-C.` : an}</span>${esc(quoi)}
      <small>La lumière de ${esc(nomEtoileFr(e))} (${esc(nomConstellation(e.con))}, à ${Math.round(e.al).toLocaleString('fr-FR')} années-lumière) partait ${Math.abs(dep - an) <= 2 ? 'au même moment' : `vers ${dep < 0 ? `${-dep} av. J.-C.` : dep}`}.</small></li>`;
  }).join('');
}

$('#f').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const an = $<HTMLInputElement>('#annee').value;
  const d = $<HTMLInputElement>('#date').value;
  if (an) { chercher(new Date(Date.UTC(+an, 6, 1)), `En ${+an < 0 ? `${-an} av. J.-C.` : an}`); ecrire('lumiere', { annee: an }); return; }
  if (d) { const [y, m, j] = d.split('-').map(Number); chercher(new Date(y, m - 1, j), `Le ${new Date(y, m - 1, j).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}`); ecrire('lumiere', { date: d }); }
});
$('#annee').addEventListener('input', () => { $<HTMLInputElement>('#date').required = !$<HTMLInputElement>('#annee').value; });

(async () => {
  [etoiles] = await Promise.all([chargerEtoiles(), chargerConstellations()]);
  route();
  const memo = lire<{ date?: string; annee?: string }>('lumiere', { annee: '1969' });
  if (memo.date) $<HTMLInputElement>('#date').value = memo.date;
  if (memo.annee) $<HTMLInputElement>('#annee').value = memo.annee, $<HTMLInputElement>('#date').required = false;
  $<HTMLFormElement>('#f').requestSubmit();
})().catch(() => { $('#rep').innerHTML = '<h2>Impossible de charger les étoiles.</h2>'; });
