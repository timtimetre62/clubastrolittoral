// Page d'accueil des outils du club.
import './commun'; // styles communs ; pas de barre de navigation sur le menu lui-même
import { ILLUSTRATIONS } from './illustrations';


const app = document.createElement('main');
app.className = 'page';
document.body.append(app);
const style = document.createElement('style');
style.textContent = `
  .tuiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr)); gap: 16px; }
  .tuile { display: grid; grid-template-rows: 200px auto; border-radius: 18px; overflow: hidden; background: var(--fond2); border: 1px solid var(--bord); color: var(--texte); text-decoration: none; transition: transform .15s; }
  .tuile:hover { transform: translateY(-3px); border-color: #5a6ac0; }
  .tuile svg { width: 100%; height: 100%; display: block; }
  .tuile div { padding: 14px 16px 18px; }
  .tuile b { font-size: 20px; display: block; margin-bottom: 4px; }
  .tuile span { color: var(--doux); font-size: 15px; }`;
document.head.append(style);

const ciel = (contenu: string, fond = '#0b1438') => `<svg viewBox="0 0 340 170" preserveAspectRatio="xMidYMid slice"><rect width="340" height="170" fill="${fond}"/>${
  Array.from({ length: 40 }, (_, i) => `<circle cx="${(i * 97) % 340}" cy="${(i * 53) % 170}" r="${i % 7 === 0 ? 1.4 : 0.7}" fill="#fff" opacity=".6"/>`).join('')}${contenu}</svg>`;

const TUILES: [string, string, string, string][] = [
  ['carte.html', 'Carte du ciel et soirées', 'Le ciel en direct depuis le terrain du club, la météo et le programme de la soirée d’observation avec les objets à viser.',
    ciel('<path d="M0 140 Q170 118 340 140 V170 H0z" fill="#0a2a1c"/><polyline points="70,40 110,62 150,55 190,80 235,72 270,100" fill="none" stroke="#7f95e8" stroke-width="1.5"/>' + [[70, 40], [110, 62], [150, 55], [190, 80], [235, 72], [270, 100]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.5" fill="#fff"/>`).join('') + '<circle cx="290" cy="35" r="13" fill="#f3e9c6"/><circle cx="284" cy="31" r="13" fill="#0b1438"/><g transform="translate(60 138) rotate(-35)"><rect x="-6" y="-34" width="12" height="40" rx="2" fill="#cfd8e3"/></g><path d="M58 140 l-10 22 M58 140 l10 22" stroke="#cfd8e3" stroke-width="2.5"/>', '#0b1438')],
  ['compte.html', 'Rendez-vous du ciel', 'Compte à rebours des éclipses, étoiles filantes, oppositions et passages de l’ISS au-dessus du club.',
    ciel('<g transform="translate(170 85) rotate(-15)"><rect x="-55" y="-4" width="110" height="8" rx="2" fill="#cfd8e3"/><rect x="-10" y="-14" width="20" height="28" rx="3" fill="#e9eef5"/>' + [-48, -30, 30, 48].map((x) => `<rect x="${x - 7}" y="-48" width="14" height="40" fill="#3d6fb6" stroke="#9cc0f0"/><rect x="${x - 7}" y="8" width="14" height="40" fill="#3d6fb6" stroke="#9cc0f0"/>`).join('') + '</g>', '#0d2b37')],
  ['cadrage.html', 'Simulateur de cadrage', 'Un objet, tous les télescopes et caméras du club : voyez lequel cadre le mieux avant la soirée.',
    ciel('<rect x="110" y="45" width="120" height="80" fill="none" stroke="#ffd166" stroke-width="2"/><ellipse cx="170" cy="85" rx="48" ry="16" fill="#ffe9cf" opacity=".35" transform="rotate(-30 170 85)"/><ellipse cx="170" cy="85" rx="16" ry="6" fill="#fff6e6" opacity=".9" transform="rotate(-30 170 85)"/>')],
  ['lumiere.html', 'Le voyage de la lumière', 'Entrez votre date de naissance : quelle étoile vous envoie ce soir une lumière partie ce jour-là ?',
    ciel('<line x1="20" y1="120" x2="300" y2="60" stroke="#ffd166" stroke-width="2" stroke-dasharray="6 6"/><circle cx="300" cy="60" r="14" fill="#fff4d0"/><circle cx="300" cy="60" r="32" fill="#ffd166" opacity=".2"/><circle cx="34" cy="118" r="9" fill="#4f8fe8"/>', '#140f38')],
  ['chant.html', 'Le ciel qui chante', 'Les étoiles d’une constellation transformées en musique : la hauteur, l’éclat et la couleur deviennent des notes.',
    ciel('<polyline points="60,120 110,70 160,95 210,50 270,80" fill="none" stroke="#8fa8ff" stroke-width="1.5"/>' + [[60, 120], [110, 70], [160, 95], [210, 50], [270, 80]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="#fff"/><circle cx="${x}" cy="${y}" r="14" fill="#8fa8ff" opacity=".25"/>`).join('') + '<path d="M290 120v-30l18-5v28" stroke="#ffd166" stroke-width="3" fill="none"/><circle cx="286" cy="121" r="6" fill="#ffd166"/><circle cx="304" cy="114" r="6" fill="#ffd166"/>', '#1a0f3a')],
  ['echelle.html', 'Le système solaire sur la côte', 'Posez le Soleil sur la plage et découvrez où placer chaque planète pour une promenade à l’échelle.',
    '<svg viewBox="0 0 340 170" preserveAspectRatio="xMidYMid slice"><rect width="340" height="170" fill="#1d5f8a"/><path d="M0 120 C80 100 140 140 220 115 S320 100 340 110 V170 H0z" fill="#e8d39a"/><circle cx="60" cy="118" r="16" fill="#ffcf4a"/>' + [[100, 3, '#4f8fe8'], [140, 2.5, '#e0623a'], [200, 8, '#d9b58a'], [260, 7, '#e9d29a'], [310, 5, '#5a7ff0']].map(([x, r, c]) => `<circle cx="${x}" cy="${118 - (x as number) * 0.02}" r="${r}" fill="${c}"/>`).join('') + '</svg>'],
  ['meteores.html', 'Étoiles filantes et bolides', 'Les essaims de la nuit, le comptage façon IMO, le signalement d’un bolide et ce que racontent ses couleurs.',
    ciel('<g stroke-linecap="round">' + [[300, 20, 150, '#ffe9a8', 3], [250, 30, 70, '#b8ffd0', 2], [320, 70, 60, '#ffffff', 1.5], [200, 15, 50, '#c9d4ff', 1.5]].map(([x, y, l, c, e]) => `<line x1="${x}" y1="${y}" x2="${(x as number) - (l as number)}" y2="${(y as number) + (l as number) * 0.55}" stroke="${c}" stroke-width="${e}" opacity=".9"/>`).join('') + '</g><circle cx="150" cy="102" r="9" fill="#fff"/><circle cx="150" cy="102" r="22" fill="#9dffb8" opacity=".35"/><circle cx="150" cy="102" r="40" fill="#9dffb8" opacity=".12"/>', '#0a0f2e')],
  ['aurores.html', 'Aurores boréales', 'Prévisions en direct, ovale auroral sur le globe et simulation de notre horizon nord selon l’indice Kp.',
    '<svg viewBox="0 0 340 170" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="au" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#3dff8a" stop-opacity=".9"/><stop offset=".55" stop-color="#3dff8a" stop-opacity=".35"/><stop offset="1" stop-color="#ff3a6a" stop-opacity="0"/></linearGradient></defs><rect width="340" height="170" fill="#050a1c"/>' + Array.from({ length: 34 }, (_, i) => `<rect x="${i * 10}" y="${30 + 25 * Math.sin(i / 3)}" width="9" height="${100 - 25 * Math.sin(i / 3)}" fill="url(#au)" opacity="${0.5 + 0.5 * Math.abs(Math.sin(i * 1.7))}"/>`).join('') + '<rect y="130" width="340" height="40" fill="#07101f"/><path d="M0 120 Q40 112 70 132 L80 170 H0z" fill="#010205"/></svg>'],
  ['quiz.html', 'Astro-Quiz du club', 'Le quiz à jouer ensemble sur grand écran, chacun répond sur son téléphone.',
    ciel(['#e5484d', '#3e7bfa', '#e8a400', '#20a464'].map((c, i) => `<rect x="${70 + (i % 2) * 104}" y="${30 + Math.floor(i / 2) * 58}" width="96" height="50" rx="10" fill="${c}"/>`).join(''))],
];

const ORDRE = ['carte.html', 'quiz.html', 'compte.html', 'meteores.html', 'aurores.html', 'cadrage.html', 'lumiere.html', 'chant.html', 'echelle.html'];
app.innerHTML = `
  <h1>Club Astro Littoral</h1>
  <p class="intro">Toutes les applis du club : préparer les soirées, animer les réunions et émerveiller les membres. Tout fonctionne dans le navigateur, sur ordinateur comme sur téléphone.</p>
  <div class="tuiles">${ORDRE.map((u) => TUILES.find((t) => t[0] === u)!).map(([u, t, d, svg]) => `<a class="tuile" href="${u}">${ILLUSTRATIONS[u]?.() ?? svg}<div><b>${t}</b><span>${d}</span></div></a>`).join('')}</div>`;
