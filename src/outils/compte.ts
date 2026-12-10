// Rendez-vous du ciel : compte à rebours des prochains événements et passages de l'ISS.
import { entete, esc, $, lieuCourant, lire, ecrire } from './commun';
import { evenementsCiel, passagesISS, decompte, cardinal, type Evenement, type Passage } from './calculs';

entete('compte.html');

const lieu = lieuCourant();
const app = document.createElement('main');
app.className = 'page';
document.body.append(app);

const style = document.createElement('style');
style.textContent = `
  .heros { display: grid; grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr); gap: 16px; margin-bottom: 22px; }
  .carte-ev { border-radius: 20px; padding: clamp(18px, 3vw, 30px); position: relative; overflow: hidden; min-height: 230px; display: flex; flex-direction: column; justify-content: flex-end; gap: 6px; }
  .carte-ev.grand { background: radial-gradient(circle at 85% 20%, #3b4fb8 0, #141d4a 45%, #0a1030 100%); }
  .carte-ev.iss { background: radial-gradient(circle at 80% 15%, #1f6f6a 0, #0d2b37 55%, #081723 100%); }
  .carte-ev svg.deco { position: absolute; right: -10px; top: -10px; width: 55%; max-width: 260px; opacity: .9; }
  .carte-ev > :not(svg) { position: relative; text-shadow: 0 1px 8px #000a; } /* le texte passe devant le dessin */
  .carte-ev .quoi { font-size: 15px; color: var(--doux); }
  .carte-ev h2 { font-size: clamp(24px, 3.4vw, 38px); line-height: 1.1; margin: 0; max-width: 18ch; }
  .chrono-ev { font-size: clamp(30px, 5vw, 56px); font-weight: 800; font-variant-numeric: tabular-nums; letter-spacing: -.02em; color: var(--accent); white-space: nowrap; }
  .carte-ev p { margin: 0; color: #dfe6ff; max-width: 60ch; }
  .filtres { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 10px; }
  .filtres button[aria-pressed=true] { background: #2c3c8a; border-color: #6a7ad0; }
  .liste-ev { list-style: none; margin: 0; padding: 0; }
  .liste-ev li { display: grid; grid-template-columns: 8.5em minmax(0, 1fr) auto; gap: 14px; align-items: baseline; padding: 12px 4px; border-bottom: 1px solid #ffffff12; }
  .liste-ev time { color: var(--doux); font-variant-numeric: tabular-nums; white-space: nowrap; }
  .liste-ev b { display: block; }
  .liste-ev small { color: var(--doux); }
  .liste-ev .dans { color: var(--accent); white-space: nowrap; font-variant-numeric: tabular-nums; font-size: 15px; }
  .pastille { display: inline-block; width: 10px; height: 10px; border-radius: 50%; margin-right: 8px; }
  .t-eclipse { background: #ff8a5c; } .t-etoiles-filantes { background: #ffd166; } .t-planete { background: #7fb2ff; } .t-lune { background: #e6e6f0; } .t-saison { background: #5fd39a; } .t-iss { background: #5fe3d9; }
  .iss-table td, .iss-table th { white-space: nowrap; }
  @media (max-width: 760px) { .heros { grid-template-columns: minmax(0, 1fr); } .carte-ev svg.deco { width: 42%; opacity: .5; } .liste-ev li { grid-template-columns: minmax(0, 1fr); gap: 2px; } }`;
document.head.append(style);

const DECO: Record<string, string> = {
  eclipse: '<svg class="deco" viewBox="0 0 200 200"><defs><radialGradient id="cor"><stop offset=".55" stop-color="#fff6d0"/><stop offset="1" stop-color="#fff6d0" stop-opacity="0"/></radialGradient></defs><circle cx="110" cy="90" r="80" fill="url(#cor)"/><circle cx="110" cy="90" r="46" fill="#ffcf6b"/><circle cx="96" cy="84" r="46" fill="#0b1236"/></svg>',
  'etoiles-filantes': '<svg class="deco" viewBox="0 0 200 200"><g stroke-linecap="round">' + [[180, 20, 90], [150, 60, 70], [190, 90, 60], [120, 10, 50]].map(([x, y, l]) => `<line x1="${x}" y1="${y}" x2="${x - l}" y2="${y + l * 0.6}" stroke="#fff" stroke-width="3" stroke-opacity=".9"/><circle cx="${x}" cy="${y}" r="3.5" fill="#fff"/>`).join('') + '</g></svg>',
  planete: '<svg class="deco" viewBox="0 0 200 200"><circle cx="115" cy="85" r="48" fill="#e9c27d"/><path d="M67 85a48 48 0 0 0 96 0" fill="#c89a55"/><ellipse cx="115" cy="85" rx="90" ry="22" fill="none" stroke="#f3dcae" stroke-width="7" transform="rotate(-18 115 85)"/></svg>',
  lune: '<svg class="deco" viewBox="0 0 200 200"><circle cx="115" cy="85" r="55" fill="#eceae0"/><circle cx="95" cy="70" r="10" fill="#d4d1c4"/><circle cx="130" cy="105" r="14" fill="#d4d1c4"/><circle cx="135" cy="62" r="6" fill="#d4d1c4"/></svg>',
  saison: '<svg class="deco" viewBox="0 0 200 200"><circle cx="115" cy="85" r="40" fill="#ffd166"/>' + Array.from({ length: 12 }, (_, i) => `<line x1="115" y1="85" x2="${115 + 75 * Math.cos(i * Math.PI / 6)}" y2="${85 + 75 * Math.sin(i * Math.PI / 6)}" stroke="#ffd166" stroke-width="4" stroke-dasharray="0 52 30"/>`).join('') + '</svg>',
  iss: '<svg class="deco" viewBox="0 0 200 200"><g transform="rotate(-20 110 90)"><rect x="60" y="84" width="100" height="10" rx="3" fill="#cfd8e3"/><rect x="100" y="70" width="22" height="38" rx="4" fill="#e9eef5"/>' + [62, 82, 138, 158].map((x) => `<rect x="${x - 8}" y="40" width="16" height="44" fill="#3d6fb6" stroke="#9cc0f0"/><rect x="${x - 8}" y="94" width="16" height="44" fill="#3d6fb6" stroke="#9cc0f0"/>`).join('') + '</g></svg>',
};

const fmtDate = (d: Date) => d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
const fmtDateLong = (d: Date) => d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const fmtHeure = (d: Date) => d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

app.innerHTML = `
  <h1>Rendez-vous du ciel</h1>
  <p class="intro">Les prochains événements à ne pas manquer depuis ${esc(lieu.nom ?? 'votre lieu')} : éclipses, étoiles filantes, planètes, Lune et passages de la Station spatiale internationale.</p>
  <div class="heros"><div id="h-ev" class="carte-ev grand"></div><div id="h-iss" class="carte-ev iss"><p class="quoi">Station spatiale internationale</p><h2>Recherche des prochains passages…</h2></div></div>
  <div class="grille2">
    <section><h2>Les 12 prochains mois</h2><div class="filtres" id="filtres"></div><ul class="liste-ev" id="liste"></ul></section>
    <section class="panneau"><h2>Passages visibles de l’ISS</h2><p class="note">Un point très brillant qui traverse le ciel en quelques minutes, sans clignoter. Heures locales, prévisions sur 3 jours.</p><div class="scroll"><table class="iss-table" id="iss"></table></div></section>
  </div>`;

const evenements = evenementsCiel(lieu, new Date(), 366);
const TYPES: [string, string][] = [['tout', 'Tout'], ['eclipse', 'Éclipses'], ['etoiles-filantes', 'Étoiles filantes'], ['planete', 'Planètes'], ['lune', 'Lune'], ['saison', 'Saisons']];
let filtre = lire('compteFiltre', 'tout');

function liste() {
  $('#filtres').innerHTML = TYPES.map(([k, t]) => `<button data-f="${k}" aria-pressed="${k === filtre}">${t}</button>`).join('');
  document.querySelectorAll<HTMLElement>('[data-f]').forEach((b) => b.addEventListener('click', () => { filtre = b.dataset.f!; ecrire('compteFiltre', filtre); liste(); }));
  const ev = evenements.filter((e) => (filtre === 'tout' ? e.importance >= 2 || e.type === 'lune' : e.type === filtre));
  $('#liste').innerHTML = ev.map((e) => `<li><time datetime="${e.date.toISOString()}">${fmtDate(e.date)}</time>
    <span><b><i class="pastille t-${e.type}"></i>${esc(e.titre)}</b><small>${esc(e.detail)}</small></span>
    <span class="dans" data-t="${e.date.getTime()}"></span></li>`).join('') || '<li>Aucun événement de ce type dans l’année.</li>';
  tic();
}

function heros(e: Evenement | undefined) {
  if (!e) { $('#h-ev').innerHTML = '<h2>Aucun grand événement dans l’année</h2>'; return; }
  $('#h-ev').innerHTML = `${DECO[e.type] ?? ''}<p class="quoi">Prochain grand rendez-vous · ${fmtDateLong(e.date)}</p><h2>${esc(e.titre)}</h2>
    <div class="chrono-ev" data-t="${e.date.getTime()}"></div><p>${esc(e.detail)}</p>`;
}
heros(evenements.find((e) => e.importance === 3));
liste();

function tic() {
  const now = Date.now();
  document.querySelectorAll<HTMLElement>('[data-t]').forEach((el) => { el.textContent = (el.classList.contains('chrono-ev') ? '' : 'dans ') + decompte(+el.dataset.t! - now); });
}
setInterval(tic, 1000);

// ---------------------------------------------------------------- ISS

async function chargerTLE(): Promise<[string, string]> {
  const cache = lire<{ t: number; l: [string, string] } | null>('tleISS', null);
  if (cache && Date.now() - cache.t < 12 * 3600e3) return cache.l;
  const sources: (() => Promise<[string, string]>)[] = [
    async () => {
      const txt = await (await fetch('https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=TLE')).text();
      const l = txt.trim().split(/\r?\n/).map((x) => x.trim());
      if (!l[1]?.startsWith('1 ') || !l[2]?.startsWith('2 ')) throw new Error('TLE');
      return [l[1], l[2]];
    },
    async () => {
      const j = await (await fetch('https://api.wheretheiss.at/v1/satellites/25544/tles')).json();
      if (!String(j.line1).startsWith('1 ')) throw new Error('TLE');
      return [j.line1, j.line2];
    },
  ];
  for (const s of sources) {
    try { const l = await s(); ecrire('tleISS', { t: Date.now(), l }); return l; } catch { /* source suivante */ }
  }
  if (cache) return cache.l; // ancien, mieux que rien
  throw new Error('TLE indisponible');
}

(async () => {
  let passages: Passage[] = [];
  try {
    const [l1, l2] = await chargerTLE();
    passages = passagesISS(l1, l2, lieu, new Date(), 72);
  } catch {
    $('#h-iss').innerHTML = `${DECO.iss}<p class="quoi">Station spatiale internationale</p><h2>Passages indisponibles</h2><p>Il faut une connexion internet pour récupérer l’orbite de l’ISS.</p>`;
    $('#iss').innerHTML = '';
    return;
  }
  const p = passages[0];
  $('#h-iss').innerHTML = p
    ? `${DECO.iss}<p class="quoi">Prochain passage visible de l’ISS · ${fmtDate(p.debut)}</p><h2>${fmtHeure(p.debut)}, du ${cardinal(p.azDebut)} vers le ${cardinal(p.azFin)}</h2>
       <div class="chrono-ev" data-t="${p.debut.getTime()}"></div><p>Jusqu’à ${p.hMax.toFixed(0)}° de hauteur, magnitude ${p.magnitude.toLocaleString('fr-FR')}.</p>`
    : `${DECO.iss}<p class="quoi">Station spatiale internationale</p><h2>Pas de passage visible dans les 3 prochains jours</h2><p>L’ISS passe bien au-dessus de nous, mais de jour ou dans l’ombre de la Terre.</p>`;
  $('#iss').innerHTML = passages.length
    ? `<tr><th>Jour</th><th>Début</th><th>Au plus haut</th><th>Fin</th><th class="n">Mag.</th></tr>${passages.map((x) => `<tr><td>${fmtDate(x.debut)}</td>
        <td>${fmtHeure(x.debut)} <small>${cardinal(x.azDebut)}</small></td><td>${fmtHeure(x.max)} <small>${x.hMax.toFixed(0)}°</small></td>
        <td>${fmtHeure(x.fin)} <small>${cardinal(x.azFin)}</small></td><td class="n">${x.magnitude.toLocaleString('fr-FR')}</td></tr>`).join('')}`
    : '<tr><td>Aucun passage visible dans les 3 prochains jours.</td></tr>';
  tic();
})();
