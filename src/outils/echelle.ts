// Le système solaire à l'échelle, posé sur la carte de la côte.
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { entete, esc, $, lieuCourant, lire, ecrire } from './commun';
import { echelle, objetComparable, pointA, fmtLongueur, KM_ANNEE_LUMIERE, PROXIMA_AL } from './calculs';

entete('echelle.html');

const TAILLES: [number, string][] = [[0.04, 'une balle de ping-pong (4 cm)'], [0.22, 'un ballon de foot (22 cm)'], [0.65, 'un ballon de gym (65 cm)'], [1, 'une boule de 1 m'], [3, 'une montgolfière miniature (3 m)']];
const LIEUX: [string, number, number][] = [
  ['Terrain du club', lieuCourant().lat, lieuCourant().lon],
  ['Plage de Boulogne-sur-Mer', 50.7272, 1.5960],
  ['Plage de Wimereux', 50.7690, 1.6075],
];

const app = document.createElement('main');
app.className = 'page';
document.body.append(app);
const style = document.createElement('style');
style.textContent = `
  .carte-echelle { min-height: min(68vh, 620px); }
  .cmd-echelle { display: flex; flex-direction: column; gap: 12px; }
  .cmd-echelle select { width: 100%; }
  .tab-echelle td:first-child { font-weight: 700; white-space: nowrap; }
  .tab-echelle i { display: inline-block; width: 12px; height: 12px; border-radius: 50%; margin-right: 6px; vertical-align: -1px; }
  .fait { background: #ffd16614; border-left: 4px solid var(--accent); padding: 12px 14px; border-radius: 10px; margin: 0; }
  .leaflet-container { background: #0b1230; font: inherit; }
  .leaflet-touch .leaflet-bar a { width: 44px; height: 44px; line-height: 44px; font-size: 22px; }
  .etiq { background: #070b1dcc; color: #fff; border: 1px solid #ffffff40; border-radius: 6px; padding: 2px 6px; white-space: nowrap; font-size: 13px; }`;
document.head.append(style);

app.innerHTML = `
  <h1>Le système solaire à l’échelle sur la côte</h1>
  <p class="intro">Posez le Soleil où vous voulez sur la carte (touchez la carte), choisissez sa taille, et découvrez où il faudrait placer chaque planète.
    De quoi organiser une vraie promenade des planètes avec le club.</p>
  <div class="grille2">
    <div class="fig carte-echelle"><div id="carte" style="position:absolute;inset:0"></div></div>
    <div class="panneau cmd-echelle">
      <label>Le Soleil est… <select id="taille">${TAILLES.map(([m, t]) => `<option value="${m}">${t}</option>`).join('')}</select></label>
      <label>Il est posé… <select id="lieu">${LIEUX.map(([t], i) => `<option value="${i}">${t}</option>`).join('')}<option value="-1">Là où j’ai touché la carte</option></select></label>
      <label>Direction de la promenade : <span id="cap-t"></span><input id="cap" type="range" min="0" max="359" step="1" /></label>
      <p class="fait" id="fait"></p>
    </div>
  </div>
  <div class="scroll" style="margin-top:18px"><table class="tab-echelle" id="tab"></table></div>
  <p class="note">Fond de carte © contributeurs OpenStreetMap. Distances moyennes au Soleil ; les orbites réelles sont légèrement elliptiques.</p>`;

const r = lire('echelle', { taille: 1, lieu: 1, cap: 200, lat: LIEUX[1][1], lon: LIEUX[1][2] });
$<HTMLSelectElement>('#taille').value = String(r.taille);
$<HTMLSelectElement>('#lieu').value = String(r.lieu);
$<HTMLInputElement>('#cap').value = String(r.cap);

const carte = L.map('carte', { zoomControl: true, attributionControl: true }).setView([r.lat, r.lon], 14);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(carte);
const calque = L.layerGroup().addTo(carte);
let soleil: [number, number] = [r.lat, r.lon];

const CAPS = ['nord', 'nord-est', 'est', 'sud-est', 'sud', 'sud-ouest', 'ouest', 'nord-ouest'];

function majour(recadrer: boolean) {
  const taille = +$<HTMLSelectElement>('#taille').value, cap = +$<HTMLInputElement>('#cap').value;
  const choixLieu = +$<HTMLSelectElement>('#lieu').value;
  if (choixLieu >= 0) soleil = [LIEUX[choixLieu][1], LIEUX[choixLieu][2]];
  ecrire('echelle', { taille, lieu: choixLieu, cap, lat: soleil[0], lon: soleil[1] });
  $('#cap-t').textContent = `vers le ${CAPS[Math.round(cap / 45) % 8]} (${cap}°)`;
  const corps = echelle(taille);
  calque.clearLayers();
  const bornes = L.latLngBounds([soleil, soleil]);
  for (const c of corps) {
    if (c.distanceM > 0) L.circle(soleil, { radius: c.distanceM, color: c.couleur, weight: 1.5, opacity: 0.55, fill: false, dashArray: '4 6' }).addTo(calque);
    const pos = c.distanceM > 0 ? pointA(soleil[0], soleil[1], c.distanceM, cap) : soleil;
    bornes.extend(pos);
    L.circleMarker(pos, { radius: c.nom === 'Soleil' ? 11 : 6, color: '#fff', weight: 2, fillColor: c.couleur, fillOpacity: 1 })
      .bindTooltip(`${esc(c.nom)} · ${fmtLongueur(c.tailleMm / 1000)}`, { permanent: true, direction: 'right', className: 'etiq', offset: [8, 0] })
      .bindPopup(`<b>${esc(c.nom)}</b><br>${c.nom === 'Soleil' ? 'Point de départ' : `à ${fmtLongueur(c.distanceM)} du Soleil`}<br>taille : ${fmtLongueur(c.tailleMm / 1000)}, comme ${objetComparable(c.tailleMm)}`)
      .addTo(calque);
  }
  if (recadrer) carte.fitBounds(bornes.pad(0.08), { maxZoom: 15 });
  etiquettes();
  $('#tab').innerHTML = `<tr><th>Astre</th><th class="n">Taille à l’échelle</th><th>Comme…</th><th class="n">Distance du Soleil</th><th class="n">À pied (5 km/h)</th><th class="n">Lumière (vraie)</th></tr>`
    + corps.map((c) => `<tr><td><i style="background:${c.couleur}"></i>${esc(c.nom)}</td><td class="n">${fmtLongueur(c.tailleMm / 1000)}</td><td>${objetComparable(c.tailleMm)}</td>
      <td class="n">${c.distanceM ? fmtLongueur(c.distanceM) : '—'}</td><td class="n">${c.distanceM ? dureeMarche(c.distanceM) : '—'}</td>
      <td class="n">${c.aKm ? dureeLumiere(c.aKm) : '—'}</td></tr>`).join('');
  const proxima = (PROXIMA_AL * KM_ANNEE_LUMIERE * taille) / 1392700;
  $('#fait').innerHTML = `À cette échelle, la Terre est ${objetComparable(corps[3].tailleMm)} à ${fmtLongueur(corps[3].distanceM)} du Soleil, et Neptune est à ${fmtLongueur(corps[8].distanceM)}.
    L’étoile la plus proche, Proxima du Centaure, serait à <b>${fmtLongueur(proxima)}</b>${proxima > 40075000 ? ', plus que le tour de la Terre !' : proxima > 1000000 ? ', bien au-delà de l’Europe !' : '.'}`;
}
const dureeMarche = (m: number) => { const min = Math.round(m / 5000 * 60); return min < 60 ? `${Math.max(1, min)} min` : `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}`; };
const dureeLumiere = (km: number) => { const s = km / 299792.458; return s < 3600 ? `${Math.floor(s / 60)} min ${String(Math.round(s % 60)).padStart(2, '0')} s` : `${Math.floor(s / 3600)} h ${String(Math.round((s % 3600) / 60)).padStart(2, '0')}`; };

/** Masque les étiquettes qui se chevaucheraient au niveau de zoom actuel (elles restent au toucher). */
function etiquettes() {
  let dernier: L.Point | null = null;
  calque.eachLayer((l) => {
    if (!(l instanceof L.CircleMarker) || l instanceof L.Circle) return;
    const p = carte.latLngToContainerPoint(l.getLatLng()), t = l.getTooltip();
    const libre = !dernier || p.distanceTo(dernier) > 34;
    if (t) t.setOpacity(libre ? 1 : 0);
    if (libre) dernier = p;
  });
}
carte.on('zoomend', etiquettes);
carte.on('click', (e: L.LeafletMouseEvent) => {
  soleil = [e.latlng.lat, e.latlng.lng];
  $<HTMLSelectElement>('#lieu').value = '-1';
  majour(false);
});
$('#taille').addEventListener('change', () => majour(true));
$('#lieu').addEventListener('change', () => majour(true));
$('#cap').addEventListener('input', () => majour(false));
majour(true);
