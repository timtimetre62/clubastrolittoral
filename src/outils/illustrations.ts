// Illustrations des tuiles du menu : scènes SVG dessinées à la main (400 × 220), sans image externe.
import { laboReel } from '../labo/illustration';

const W = 400, H = 220;

/** Générateur pseudo-aléatoire déterministe : les étoiles restent à la même place d'une visite à l'autre. */
function alea(graine: number) {
  let s = graine >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

/** Champ d'étoiles : petites, quelques brillantes avec halo et aigrettes. */
function etoiles(id: string, graine: number, n: number, yMax = H, teintes = ['#ffffff', '#cfe0ff', '#fff1d6']) {
  const r = alea(graine);
  let s = '';
  for (let i = 0; i < n; i++) {
    const x = r() * W, y = r() ** 1.15 * yMax, m = r(), c = teintes[Math.floor(r() * teintes.length)];
    if (m > 0.965) {
      s += `<g opacity=".95"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5" fill="url(#${id}-halo)"/>`
        + `<path d="M${x - 6} ${y}h12M${x} ${y - 6}v12" stroke="${c}" stroke-width=".6" opacity=".8"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.4" fill="${c}"/></g>`;
    } else s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(0.35 + m * 0.75).toFixed(2)}" fill="${c}" opacity="${(0.35 + m * 0.6).toFixed(2)}"/>`;
  }
  return s;
}

const defsCommuns = (id: string, haut: string, bas: string) => `
  <linearGradient id="${id}-ciel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${haut}"/><stop offset="1" stop-color="${bas}"/></linearGradient>
  <radialGradient id="${id}-halo"><stop offset="0" stop-color="#fff" stop-opacity=".7"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  <filter id="${id}-flou" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter>
  <filter id="${id}-lueur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;

const svg = (contenu: string) => `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${contenu}</svg>`;

// ---------------------------------------------------------------- Carte du ciel et soirées

function carte() {
  const id = 'ic';
  // Orion, ses étoiles colorées et la Voie lactée au-dessus d'un télescope sur la colline.
  const orion: [number, number, number, string][] = [
    [212, 40, 3.2, '#ffb36b'], [268, 52, 2.4, '#cfe0ff'], [230, 88, 1.8, '#dfe8ff'], [242, 85, 1.9, '#dfe8ff'], [254, 82, 1.8, '#dfe8ff'],
    [208, 132, 2.2, '#dfe8ff'], [276, 128, 3, '#a9c4ff'],
  ];
  const lignes = [[0, 1], [0, 2], [1, 4], [2, 3], [3, 4], [2, 5], [4, 6]];
  return svg(`<defs>${defsCommuns(id, '#050a24', '#1c2a63')}
      <linearGradient id="${id}-vl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9fb4ff" stop-opacity="0"/><stop offset=".5" stop-color="#c9b8ff" stop-opacity=".35"/><stop offset="1" stop-color="#9fb4ff" stop-opacity="0"/></linearGradient>
      <linearGradient id="${id}-col" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16243f"/><stop offset="1" stop-color="#060a14"/></linearGradient>
      <radialGradient id="${id}-lampe"><stop offset="0" stop-color="#ff3b3b" stop-opacity=".8"/><stop offset="1" stop-color="#ff3b3b" stop-opacity="0"/></radialGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#${id}-ciel)"/>
    <path d="M-20 40 C90 70 170 120 420 140 L420 190 C200 170 90 120 -20 90z" fill="url(#${id}-vl)" filter="url(#${id}-flou)"/>
    ${etoiles(id, 3, 170, 170)}
    <g stroke="#8fa8ff" stroke-width="1" opacity=".55">${lignes.map(([a, b]) => `<line x1="${orion[a][0]}" y1="${orion[a][1]}" x2="${orion[b][0]}" y2="${orion[b][1]}"/>`).join('')}</g>
    <g filter="url(#${id}-lueur)">${orion.map(([x, y, r, c]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`).join('')}</g>
    <circle cx="238" cy="104" r="6" fill="#ff7fb0" opacity=".25" filter="url(#${id}-flou)"/>
    <g transform="translate(345 38)"><circle r="15" fill="#f6ecc8"/><circle cx="-6" cy="-4" r="15" fill="#0b1436"/><circle r="26" fill="#f6ecc8" opacity=".08"/></g>
    <path d="M0 176 C60 160 120 170 180 178 S320 160 400 168 V220 H0z" fill="url(#${id}-col)"/>
    <path d="M0 196 C80 186 160 200 260 194 S360 186 400 192 V220 H0z" fill="#03060d"/>
    <g transform="translate(78 186)" fill="#03060d" stroke="#2c3e66" stroke-width=".8">
      <rect x="-14" y="-6" width="28" height="10" rx="1.5"/>
      <g transform="rotate(34)"><rect x="-6" y="-58" width="13" height="56" rx="2"/><rect x="-7.5" y="-60" width="16" height="6" rx="1.5"/></g>
    </g>
    <g transform="translate(112 196)" fill="#03060d"><circle cx="0" cy="-32" r="5"/><path d="M-6 -26 h12 l3 26 h-18z"/></g>
    <circle cx="121" cy="178" r="16" fill="url(#${id}-lampe)"/><circle cx="121" cy="178" r="1.8" fill="#ff6b6b"/>`);
}

// ---------------------------------------------------------------- Astro-Quiz

function quiz() {
  const id = 'iq';
  const formes = [
    ['#e5484d', '<path d="M0 -11 L11 9 H-11z" fill="#fff"/>'],
    ['#3e7bfa', '<path d="M0 -11 L11 0 L0 11 L-11 0z" fill="#fff"/>'],
    ['#e8a400', '<circle r="10" fill="#fff"/>'],
    ['#20a464', '<rect x="-9" y="-9" width="18" height="18" rx="2" fill="#fff"/>'],
  ];
  const conf = alea(9);
  return svg(`<defs>${defsCommuns(id, '#120a36', '#2a1660')}
      <linearGradient id="${id}-faisceau" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9a8" stop-opacity=".35"/><stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/></linearGradient>
      <radialGradient id="${id}-pl" cx=".35" cy=".35"><stop offset="0" stop-color="#ffd9a0"/><stop offset=".6" stop-color="#e0904a"/><stop offset="1" stop-color="#7a3d1c"/></radialGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#${id}-ciel)"/>${etoiles(id, 5, 70)}
    <path d="M60 0 L20 220 H140z" fill="url(#${id}-faisceau)"/><path d="M340 0 L260 220 H380z" fill="url(#${id}-faisceau)"/>
    <g transform="translate(200 52)"><ellipse rx="44" ry="10" fill="none" stroke="#f3d7a0" stroke-width="3" opacity=".85" transform="rotate(-14)"/>
      <circle r="24" fill="url(#${id}-pl)"/><path d="M-22 -8 A24 24 0 0 1 22 -8" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="3"/>
      <path d="M-44 10 A44 10 0 0 0 44 -10" transform="rotate(-14)" fill="none" stroke="#f3d7a0" stroke-width="3"/>
      <text y="9" text-anchor="middle" font-family="system-ui" font-weight="900" font-size="26" fill="#fff">?</text></g>
    ${formes.map(([c, f], i) => { const x = 104 + (i % 2) * 104, y = 106 + Math.floor(i / 2) * 52;
      return `<g transform="translate(${x} ${y})"><rect x="-2" y="2" width="96" height="44" rx="10" fill="#000" opacity=".3"/><rect width="96" height="44" rx="10" fill="${c}"/><rect width="96" height="14" rx="10" fill="#fff" opacity=".12"/><g transform="translate(24 22)">${f}</g><rect x="44" y="17" width="36" height="5" rx="2.5" fill="#fff" opacity=".7"/><rect x="44" y="26" width="24" height="5" rx="2.5" fill="#fff" opacity=".45"/></g>`; }).join('')}
    ${Array.from({ length: 26 }, () => { const x = conf() * W, y = conf() * 200, c = ['#ffd166', '#e5484d', '#3e7bfa', '#5fd39a', '#fff'][Math.floor(conf() * 5)];
      return `<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="5" height="2.5" fill="${c}" transform="rotate(${(conf() * 180).toFixed(0)} ${x.toFixed(0)} ${y.toFixed(0)})" opacity=".85"/>`; }).join('')}`);
}

// ---------------------------------------------------------------- Rendez-vous du ciel

function compte() {
  const id = 'ir';
  const cx = 200, cy = 104;
  return svg(`<defs>${defsCommuns(id, '#03050f', '#0d1734')}
      <radialGradient id="${id}-cou"><stop offset=".3" stop-color="#fff8e0" stop-opacity=".95"/><stop offset=".45" stop-color="#ffe2a0" stop-opacity=".5"/><stop offset="1" stop-color="#ffb84a" stop-opacity="0"/></radialGradient>
      <radialGradient id="${id}-perle"><stop offset="0" stop-color="#fff"/><stop offset=".25" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#${id}-ciel)"/>${etoiles(id, 11, 90)}
    <g stroke="#ffd166" stroke-linecap="round">${Array.from({ length: 60 }, (_, i) => {
      const a = (i / 60) * 2 * Math.PI - Math.PI / 2, r1 = i % 5 ? 82 : 76, r2 = 88, on = i < 44;
      return `<line x1="${(cx + r1 * Math.cos(a)).toFixed(1)}" y1="${(cy + r1 * Math.sin(a)).toFixed(1)}" x2="${(cx + r2 * Math.cos(a)).toFixed(1)}" y2="${(cy + r2 * Math.sin(a)).toFixed(1)}" stroke-width="${i % 5 ? 1.5 : 3}" opacity="${on ? 0.95 : 0.2}"/>`; }).join('')}</g>
    <circle cx="${cx}" cy="${cy}" r="70" fill="url(#${id}-cou)"/>
    <g opacity=".55" stroke="#fff3d0" stroke-width="1.2">${Array.from({ length: 18 }, (_, i) => { const a = i * 20 * Math.PI / 180, l = 44 + (i % 3) * 9;
      return `<line x1="${(cx + 31 * Math.cos(a)).toFixed(1)}" y1="${(cy + 31 * Math.sin(a)).toFixed(1)}" x2="${(cx + l * Math.cos(a)).toFixed(1)}" y2="${(cy + l * Math.sin(a)).toFixed(1)}"/>`; }).join('')}</g>
    <circle cx="${cx}" cy="${cy}" r="30" fill="#05070f"/>
    <circle cx="${cx + 20}" cy="${cy - 22}" r="9" fill="url(#${id}-perle)"/>
    <text x="${cx}" y="208" text-anchor="middle" font-family="system-ui" font-weight="800" font-size="17" fill="#ffd166" letter-spacing="1">J − 3  ·  04 : 12 : 58</text>
    <g transform="translate(330 44) rotate(-24)" filter="url(#${id}-lueur)"><rect x="-22" y="-2" width="44" height="4" rx="1" fill="#dbe3ee"/><rect x="-5" y="-6" width="10" height="12" rx="2" fill="#eef2f8"/>
      ${[-17, -9, 9, 17].map((x) => `<rect x="${x - 3}" y="-18" width="6" height="15" fill="#4f82c8"/><rect x="${x - 3}" y="3" width="6" height="15" fill="#4f82c8"/>`).join('')}</g>
    <path d="M250 70 Q300 50 316 50" stroke="#5fe3d9" stroke-width="1.2" stroke-dasharray="3 4" fill="none" opacity=".7"/>`);
}

// ---------------------------------------------------------------- Étoiles filantes et bolides

function meteores() {
  const id = 'im';
  const rx = 330, ry = 26; // radiant
  const traces: [number, number, number, string, number][] = [
    [250, 60, 70, '#e8fff0', 1.6], [300, 80, 60, '#ffffff', 1.3], [210, 40, 50, '#dfe8ff', 1.2], [355, 85, 45, '#fff3d0', 1.1], [270, 30, 40, '#ffffff', 1],
  ];
  const tr = (x: number, y: number, l: number) => { const dx = x - rx, dy = y - ry, n = Math.hypot(dx, dy); return [x + (dx / n) * l, y + (dy / n) * l]; };
  return svg(`<defs>${defsCommuns(id, '#040820', '#142458')}
      <linearGradient id="${id}-bol" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd27a" stop-opacity="0"/><stop offset=".45" stop-color="#ffb35a" stop-opacity=".7"/><stop offset=".8" stop-color="#9dffb8"/><stop offset="1" stop-color="#eafff0"/></linearGradient>
      <radialGradient id="${id}-tete"><stop offset="0" stop-color="#fff"/><stop offset=".3" stop-color="#c8ffd8" stop-opacity=".9"/><stop offset="1" stop-color="#7dffa8" stop-opacity="0"/></radialGradient>
      <linearGradient id="${id}-dune" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#121a33"/><stop offset="1" stop-color="#05070f"/></linearGradient>
      ${traces.map(([, , , c], i) => `<linearGradient id="${id}-t${i}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c}" stop-opacity="0"/><stop offset="1" stop-color="${c}"/></linearGradient>`).join('')}</defs>
    <rect width="${W}" height="${H}" fill="url(#${id}-ciel)"/>${etoiles(id, 21, 140, 180)}
    <circle cx="${rx}" cy="${ry}" r="16" fill="#c9b8ff" opacity=".18" filter="url(#${id}-flou)"/>
    <g stroke-linecap="round">${traces.map(([x, y, l, , e], i) => { const [x2, y2] = tr(x, y, l);
      return `<line x1="${x}" y1="${y}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="url(#${id}-t${i})" stroke-width="${e}"/><circle cx="${x2.toFixed(1)}" cy="${y2.toFixed(1)}" r="${e}" fill="#fff"/>`; }).join('')}</g>
    <path d="M370 14 L128 132" stroke="url(#${id}-bol)" stroke-width="7" stroke-linecap="round" filter="url(#${id}-lueur)"/>
    <path d="M370 14 L128 132" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".7"/>
    <circle cx="124" cy="134" r="30" fill="url(#${id}-tete)"/><circle cx="124" cy="134" r="5" fill="#fff"/>
    <g fill="#ffb35a">${[[112, 142, 2.2], [104, 146, 1.6], [116, 150, 1.4], [98, 140, 1.1]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>
    <path d="M0 178 C70 164 150 182 230 174 S360 168 400 176 V220 H0z" fill="url(#${id}-dune)"/>
    <path d="M0 176 C70 162 150 180 230 172" stroke="#9dffb8" stroke-opacity=".12" fill="none"/>
    <g fill="#03050c"><path d="M298 190 q4 -18 7 0z"/><path d="M308 192 q3 -14 6 0z"/><path d="M60 188 q3 -16 6 0z"/></g>`);
}

// ---------------------------------------------------------------- Aurores boréales

function aurores() {
  const id = 'ia';
  const r = alea(4);
  const rideaux = (y0: number, amp: number, h: number, op: number, decal: number) => Array.from({ length: 80 }, (_, i) => {
    const x = i * 5 + decal, y = y0 + amp * Math.sin(i / 9 + decal) + 8 * Math.sin(i / 3.3), hh = h * (0.7 + 0.5 * r());
    return `<rect x="${x}" y="${(y - hh).toFixed(1)}" width="5.4" height="${hh.toFixed(1)}" fill="url(#${id}-rid)" opacity="${(op * (0.45 + 0.55 * r())).toFixed(2)}"/>`;
  }).join('');
  return svg(`<defs>${defsCommuns(id, '#02040c', '#0b1a2a')}
      <linearGradient id="${id}-rid" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ff6fd0" stop-opacity=".9"/><stop offset=".08" stop-color="#46ff95"/><stop offset=".5" stop-color="#2fe38a" stop-opacity=".55"/><stop offset=".8" stop-color="#ff3d6e" stop-opacity=".35"/><stop offset="1" stop-color="#ff3d6e" stop-opacity="0"/></linearGradient>
      <linearGradient id="${id}-mer" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d3a32"/><stop offset="1" stop-color="#020509"/></linearGradient>
      <filter id="${id}-voile"><feGaussianBlur stdDeviation="1.6"/></filter></defs>
    <rect width="${W}" height="${H}" fill="url(#${id}-ciel)"/>${etoiles(id, 31, 120, 150)}
    <g filter="url(#${id}-voile)">${rideaux(150, 22, 110, 0.9, 0)}${rideaux(130, 30, 80, 0.5, 3)}</g>
    <rect y="150" width="${W}" height="70" fill="url(#${id}-mer)"/>
    <g opacity=".35" filter="url(#${id}-voile)">${Array.from({ length: 40 }, (_, i) => `<rect x="${i * 10}" y="${152 + (i % 3)}" width="6" height="${20 + (i * 7) % 26}" fill="#46ff95" opacity="${0.2 + ((i * 37) % 10) / 20}"/>`).join('')}</g>
    ${Array.from({ length: 9 }, (_, i) => `<line x1="${20 + i * 45}" y1="${170 + (i % 3) * 12}" x2="${44 + i * 45}" y2="${170 + (i % 3) * 12}" stroke="#7dffc0" stroke-opacity=".2"/>`).join('')}
    <path d="M0 120 C30 116 54 124 72 138 L92 152 L96 220 H0z" fill="#010306"/>
    <g transform="translate(330 150)" fill="#010306"><rect x="-4" y="-44" width="8" height="44"/><rect x="-6" y="-50" width="12" height="7" rx="1"/><path d="M-3 -50 L0 -56 L3 -50z"/></g>
    <path d="M300 152 L360 152 L400 158 V164 H290z" fill="#010306"/>
    <path d="M326 103 L240 92 M334 103 L400 88" stroke="#fff6c8" stroke-width="10" stroke-opacity=".08"/><circle cx="330" cy="103" r="2.5" fill="#fff6c8"/>`);
}

// ---------------------------------------------------------------- Simulateur de cadrage

function cadrage() {
  const id = 'ix';
  const bras = (rot: number) => `<path d="M0 0 C 18 -6 34 4 46 20 C 52 30 50 42 40 48" fill="none" stroke="url(#${id}-bras)" stroke-width="10" stroke-linecap="round" opacity=".55" transform="rotate(${rot})" filter="url(#${id}-flou2)"/>`;
  return svg(`<defs>${defsCommuns(id, '#060818', '#121a3f')}
      <radialGradient id="${id}-noyau"><stop offset="0" stop-color="#fff7e6"/><stop offset=".35" stop-color="#ffd9a6" stop-opacity=".8"/><stop offset="1" stop-color="#ffb070" stop-opacity="0"/></radialGradient>
      <linearGradient id="${id}-bras" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe3c0"/><stop offset="1" stop-color="#8fb0ff"/></linearGradient>
      <filter id="${id}-flou2"><feGaussianBlur stdDeviation="2.5"/></filter></defs>
    <rect width="${W}" height="${H}" fill="url(#${id}-ciel)"/>${etoiles(id, 41, 120)}
    <g transform="translate(200 110) scale(1.35 .62) rotate(-28)">${bras(0)}${bras(180)}${bras(90)}${bras(270)}
      <circle r="48" fill="#a8b8ff" opacity=".12" filter="url(#${id}-flou)"/></g>
    <ellipse cx="200" cy="110" rx="40" ry="18" fill="url(#${id}-noyau)" transform="rotate(-20 200 110)"/>
    <g fill="#ff8ac0" opacity=".7">${[[166, 104], [236, 112], [214, 88], [182, 126]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.6"/>`).join('')}</g>
    <g stroke="#ffd166" stroke-width="2.5" fill="none">
      <path d="M120 62 v-12 h16 M280 62 v-12 h-16 M120 158 v12 h16 M280 158 v12 h-16"/></g>
    <rect x="120" y="50" width="160" height="120" fill="none" stroke="#ffd166" stroke-width=".8" stroke-dasharray="3 5" opacity=".6"/>
    <rect x="148" y="74" width="104" height="72" fill="none" stroke="#5fe3d9" stroke-width="1.2" opacity=".55"/>
    <g stroke="#ffffff" stroke-opacity=".35"><line x1="200" y1="100" x2="200" y2="120"/><line x1="190" y1="110" x2="210" y2="110"/></g>
    <g font-family="system-ui" font-size="11" font-weight="600"><text x="126" y="44" fill="#ffd166">ASI 2600 · 200/800</text><text x="252" y="70" fill="#5fe3d9" text-anchor="end">585</text>
      <text x="274" y="186" fill="#a3b0d8" text-anchor="end">M 31 · 1,22″/px</text></g>`);
}

// ---------------------------------------------------------------- Voyage de la lumière

function lumiere() {
  const id = 'il';
  const pts = Array.from({ length: 9 }, (_, i) => 40 + i * 36);
  return svg(`<defs>${defsCommuns(id, '#0b0626', '#241250')}
      <radialGradient id="${id}-etoile"><stop offset="0" stop-color="#fff"/><stop offset=".2" stop-color="#fff2c4"/><stop offset=".5" stop-color="#ffc86a" stop-opacity=".45"/><stop offset="1" stop-color="#ff9a3c" stop-opacity="0"/></radialGradient>
      <radialGradient id="${id}-terre" cx=".35" cy=".35"><stop offset="0" stop-color="#9fd0ff"/><stop offset=".5" stop-color="#2f6fd0"/><stop offset="1" stop-color="#0d2050"/></radialGradient>
      <linearGradient id="${id}-rayon" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe2a0" stop-opacity=".8"/><stop offset="1" stop-color="#ffe2a0" stop-opacity=".05"/></linearGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#${id}-ciel)"/>${etoiles(id, 51, 110)}
    <path d="M336 52 L58 168 L66 180 L340 62z" fill="url(#${id}-rayon)" opacity=".5"/>
    ${pts.map((x, i) => { const t = (x - 40) / 300, y = 172 - t * 116; return `<circle cx="${(372 - x + 30).toFixed(0)}" cy="${y.toFixed(0)}" r="${2.4 - i * 0.12}" fill="#fff4cf" opacity="${0.95 - i * 0.07}" filter="url(#${id}-lueur)"/>`; }).join('')}
    <circle cx="340" cy="56" r="54" fill="url(#${id}-etoile)"/>
    <g stroke="#fff6d8" stroke-width="1.2" opacity=".85"><line x1="340" y1="18" x2="340" y2="94"/><line x1="302" y1="56" x2="378" y2="56"/></g>
    <circle cx="340" cy="56" r="7" fill="#fff"/>
    <circle cx="62" cy="174" r="24" fill="#4f8fe8" opacity=".25" filter="url(#${id}-flou)"/>
    <circle cx="62" cy="174" r="17" fill="url(#${id}-terre)"/>
    <path d="M50 166 q6 -4 10 2 q4 6 10 2 M54 180 q6 2 12 -2" stroke="#5fd39a" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"/>
    <g font-family="system-ui" font-weight="700" fill="#e9dcff" font-size="11" opacity=".85">
      <text x="300" y="132">1985</text><text x="208" y="152">2001</text><text x="120" y="190">2026</text></g>
    <g stroke="#e9dcff" opacity=".5"><line x1="296" y1="112" x2="296" y2="122"/><line x1="214" y1="130" x2="214" y2="140"/></g>`);
}

// ---------------------------------------------------------------- Le ciel qui chante

function chant() {
  const id = 'ih';
  const pts: [number, number][] = [[64, 140], [118, 88], [170, 112], [226, 62], [288, 96], [336, 70]];
  const onde = Array.from({ length: 101 }, (_, i) => { const x = i * 4; const env = Math.exp(-(((x - 200) / 120) ** 2)); return `${x},${(186 + 14 * env * Math.sin(x / 6) * Math.cos(x / 23)).toFixed(1)}`; }).join(' ');
  return svg(`<defs>${defsCommuns(id, '#0e0630', '#2b0f55')}
      <radialGradient id="${id}-note"><stop offset="0" stop-color="#fff"/><stop offset=".3" stop-color="#d4c4ff" stop-opacity=".8"/><stop offset="1" stop-color="#9b7bff" stop-opacity="0"/></radialGradient>
      <linearGradient id="${id}-onde" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5fe3d9" stop-opacity="0"/><stop offset=".5" stop-color="#ffd166"/><stop offset="1" stop-color="#ff7fb0" stop-opacity="0"/></linearGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#${id}-ciel)"/>${etoiles(id, 61, 90, 170)}
    ${pts.map(([x, y], i) => [0, 1, 2].map((k) => `<circle cx="${x}" cy="${y}" r="${10 + k * 9 + (i % 2) * 3}" fill="none" stroke="#b9a4ff" stroke-opacity="${0.35 - k * 0.1}"/>`).join('')).join('')}
    <polyline points="${pts.map((p) => p.join(',')).join(' ')}" fill="none" stroke="#a48bff" stroke-width="1.6" opacity=".7"/>
    ${pts.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="16" fill="url(#${id}-note)"/><circle cx="${x}" cy="${y}" r="${3.4 - (i % 3) * 0.5}" fill="#fff"/>`).join('')}
    ${pts.map(([x, y]) => `<line x1="${x}" y1="${y + 14}" x2="${x}" y2="176" stroke="#d4c4ff" stroke-opacity=".18" stroke-dasharray="2 4"/>`).join('')}
    <polyline points="${onde}" fill="none" stroke="url(#${id}-onde)" stroke-width="2.2" filter="url(#${id}-lueur)"/>
    <g fill="#ffd166" filter="url(#${id}-lueur)"><path d="M352 120 v-34 l22 -6 v30" stroke="#ffd166" stroke-width="3.5" fill="none"/><ellipse cx="347" cy="121" rx="7" ry="5.5" transform="rotate(-20 347 121)"/><ellipse cx="369" cy="114" rx="7" ry="5.5" transform="rotate(-20 369 114)"/>
      <path d="M30 70 v-26" stroke="#ff9ec9" stroke-width="3" fill="none"/><path d="M30 44 q10 4 12 14" stroke="#ff9ec9" stroke-width="3" fill="none"/><ellipse cx="25" cy="71" rx="6" ry="4.6" fill="#ff9ec9" transform="rotate(-20 25 71)"/></g>`);
}

// ---------------------------------------------------------------- Système solaire sur la côte

function echelle() {
  const id = 'ie';
  const planetes: [number, number, string, string][] = [
    [106, 3, '#c9b9a6', '#7c6c5c'], [128, 4.4, '#ffe0a8', '#c09050'], [152, 4.6, '#7fb8ff', '#2a5fb0'], [178, 3.6, '#ff8a5c', '#a3401f'],
    [236, 12.5, '#f0d2a8', '#a87a4c'], [298, 10.5, '#f3e2b0', '#b0904c'], [346, 7.2, '#bff0f6', '#5aa4b8'], [382, 7, '#7f9fff', '#2f4fb0'],
  ];
  return svg(`<defs>${defsCommuns(id, '#0e4a78', '#2a8ab8')}
      <linearGradient id="${id}-mer" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0c3f6e"/><stop offset="1" stop-color="#1f7fa8"/></linearGradient>
      <linearGradient id="${id}-sable" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f1dfae"/><stop offset="1" stop-color="#d8bd7f"/></linearGradient>
      <radialGradient id="${id}-soleil" cx=".4" cy=".4"><stop offset="0" stop-color="#fffbe0"/><stop offset=".45" stop-color="#ffd54a"/><stop offset="1" stop-color="#f08a1c"/></radialGradient>
      <radialGradient id="${id}-aura"><stop offset=".5" stop-color="#ffd54a" stop-opacity=".5"/><stop offset="1" stop-color="#ffd54a" stop-opacity="0"/></radialGradient>
      ${planetes.map(([, , c1, c2], i) => `<radialGradient id="${id}-p${i}" cx=".35" cy=".35"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></radialGradient>`).join('')}</defs>
    <rect width="${W}" height="${H}" fill="url(#${id}-mer)"/>
    ${Array.from({ length: 14 }, (_, i) => `<path d="M${(i * 53) % 400} ${20 + i * 7} q10 -4 20 0" stroke="#bfe6ff" stroke-opacity=".35" fill="none"/>`).join('')}
    <path d="M0 118 C70 104 130 128 210 116 S340 100 400 110 V220 H0z" fill="#e9f6ff" opacity=".55"/>
    <path d="M0 124 C70 110 130 134 210 122 S340 106 400 116 V220 H0z" fill="url(#${id}-sable)"/>
    <path d="M58 170 C120 160 180 176 250 166 S360 156 400 162" stroke="#a88a50" stroke-width="1.5" stroke-dasharray="2 6" fill="none" opacity=".8"/>
    ${[[90, 176], [104, 172], [140, 170], [154, 167]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2.6" ry="4" fill="#b8975a" opacity=".6" transform="rotate(-70 ${x} ${y})"/>`).join('')}
    <circle cx="52" cy="146" r="44" fill="url(#${id}-aura)"/><circle cx="52" cy="146" r="27" fill="url(#${id}-soleil)"/>
    <ellipse cx="58" cy="172" rx="22" ry="4" fill="#000" opacity=".12"/>
    ${planetes.map(([x, r], i) => { const y = 166 - (x - 58) * 0.03 - 0.0 * i;
      return `<ellipse cx="${x}" cy="${(y + r + 2).toFixed(1)}" rx="${r * 1.2}" ry="${(r * 0.35).toFixed(1)}" fill="#000" opacity=".15"/><circle cx="${x}" cy="${y.toFixed(1)}" r="${r}" fill="url(#${id}-p${i})"/>${i === 5 ? `<ellipse cx="${x}" cy="${y.toFixed(1)}" rx="${r * 1.9}" ry="${(r * 0.5).toFixed(1)}" fill="none" stroke="#e8d6a0" stroke-width="1.6" transform="rotate(-16 ${x} ${y.toFixed(1)})"/>` : ''}`; }).join('')}
    <g transform="translate(206 150)"><rect x="-1" y="-30" width="2" height="30" fill="#6b4a2a"/><path d="M1 -30 h18 l-4 5 l4 5 h-18z" fill="#e5484d"/></g>
    <g font-family="system-ui" font-weight="700" font-size="11" fill="#5a3e14"><text x="222" y="208" text-anchor="middle">Soleil de 1 m : Jupiter à 560 m</text></g>`);
}

// ---------------------------------------------------------------- Parcours de formation

function formation() {
  const id = 'if';
  const marches: [number, number, string, string][] = [[62, 150, '#7fb2ff', '1'], [142, 124, '#ffd166', '2'], [222, 98, '#5fd39a', '3'], [302, 72, '#ff9ec9', '4']];
  return svg(`<defs>${defsCommuns(id, '#050716', '#1a1f52')}
      <linearGradient id="${id}-chemin" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#7fb2ff"/><stop offset=".5" stop-color="#ffd166"/><stop offset="1" stop-color="#ff9ec9"/></linearGradient>
      <radialGradient id="${id}-gloire"><stop offset="0" stop-color="#ffd166" stop-opacity=".55"/><stop offset="1" stop-color="#ffd166" stop-opacity="0"/></radialGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#${id}-ciel)"/>${etoiles(id, 77, 130)}
    <circle cx="352" cy="46" r="60" fill="url(#${id}-gloire)"/>
    <path d="M14 190 Q 34 176 ${marches.map(([x, y]) => `${x} ${y}`).join(' T ')} T 360 44" stroke="url(#${id}-chemin)" stroke-width="4" fill="none" stroke-dasharray="1 9" stroke-linecap="round" opacity=".9"/>
    ${marches.map(([x, y, c, t]) => `<g transform="translate(${x} ${y})" filter="url(#${id}-lueur)"><circle r="17" fill="${c}"/><circle r="13" fill="none" stroke="#0a0d1f" stroke-opacity=".4" stroke-dasharray="2 2.5"/>
      <text y="6" text-anchor="middle" font-family="system-ui" font-weight="900" font-size="17" fill="#0a0d1f">${t}</text></g>`).join('')}
    <g transform="translate(360 44)" filter="url(#${id}-lueur)"><path d="M0 -16 l4.7 10 11 1.3 -8.2 7.5 2.2 10.8 -9.7 -5.4 -9.7 5.4 2.2 -10.8 -8.2 -7.5 11 -1.3z" fill="#fff2c4"/></g>
    <g font-family="system-ui" font-weight="700" font-size="10.5" fill="#dfe6ff" opacity=".9">
      <text x="62" y="180" text-anchor="middle">Ciel</text><text x="142" y="154" text-anchor="middle">Instrument</text><text x="222" y="128" text-anchor="middle">Observer</text><text x="302" y="102" text-anchor="middle">Astrophoto</text></g>`);
}

// ---------------------------------------------------------------- Mise en station

function polaire() {
  const id = 'ip';
  const cx = 200, cy = 110, R = 92, r = 34;
  return svg(`<defs>${defsCommuns(id, '#03040c', '#0b1030')}
      <radialGradient id="${id}-champ"><stop offset="0" stop-color="#0d1430"/><stop offset=".85" stop-color="#060918"/><stop offset="1" stop-color="#000"/></radialGradient>
      <clipPath id="${id}-clip"><circle cx="${cx}" cy="${cy}" r="${R}"/></clipPath></defs>
    <rect width="${W}" height="${H}" fill="url(#${id}-ciel)"/>${etoiles(id, 19, 70)}
    <circle cx="${cx}" cy="${cy}" r="${R + 10}" fill="#0b0f22" stroke="#2a3670" stroke-width="2"/>
    <circle cx="${cx}" cy="${cy}" r="${R}" fill="url(#${id}-champ)"/>
    <g clip-path="url(#${id}-clip)">${etoiles(id + 'b', 5, 40)}
      <g stroke="#ff4d4d" stroke-width="1.3" fill="none" opacity=".9">
        <path d="M${cx - R} ${cy}h${2 * R}M${cx} ${cy - R}v${2 * R}"/><circle cx="${cx}" cy="${cy}" r="${r}"/><circle cx="${cx}" cy="${cy}" r="${r * 2}" stroke-dasharray="3 5" opacity=".6"/>
        ${Array.from({ length: 12 }, (_, h) => { const a = (h / 12) * 2 * Math.PI; return `<path d="M${(cx + Math.sin(a) * r * 0.82).toFixed(1)} ${(cy - Math.cos(a) * r * 0.82).toFixed(1)}L${(cx + Math.sin(a) * r * 1.18).toFixed(1)} ${(cy - Math.cos(a) * r * 1.18).toFixed(1)}"/>`; }).join('')}
      </g>
      <g font-family="system-ui" font-weight="700" font-size="11" fill="#ff6b6b" text-anchor="middle"><text x="${cx}" y="${cy - r * 1.55 + 4}">12</text><text x="${cx + r * 1.55}" y="${cy + 4}">3</text><text x="${cx}" y="${cy + r * 1.55 + 4}">6</text><text x="${cx - r * 1.55}" y="${cy + 4}">9</text></g>
      <circle cx="${(cx + Math.sin(2.2) * r).toFixed(1)}" cy="${(cy - Math.cos(2.2) * r).toFixed(1)}" r="8" fill="none" stroke="#ffb347" stroke-width="2.2"/>
      <g filter="url(#${id}-lueur)"><circle cx="${(cx + Math.sin(2.2) * r).toFixed(1)}" cy="${(cy - Math.cos(2.2) * r).toFixed(1)}" r="3.2" fill="#fff"/></g>
    </g>
    <circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="#000" stroke-opacity=".6" stroke-width="10"/>
    <g font-family="system-ui" font-weight="800" fill="#fff"><text x="24" y="196" font-size="13" fill="#9fb2ff">Polaire à</text><text x="24" y="214" font-size="17">4 h 15</text></g>`);
}

// ---------------------------------------------------------------- Atelier des réglages

function atelier() {
  const id = 'ia';
  const cx = 120, cy = 112;
  const aigrette = (a: number, dy: number, o: number) => `<g transform="translate(296 112) rotate(${a})"><path d="M-88 ${dy}H88" stroke="#fff" stroke-width="6" opacity="${o * 0.18}" filter="url(#${id}-flou)"/><path d="M-88 ${dy}H88" stroke="url(#${id}-aig)" stroke-width="1.8"/></g>`;
  return svg(`<defs>${defsCommuns(id, '#05060d', '#121735')}
      <radialGradient id="${id}-prim"><stop offset="0" stop-color="#a9b2c8"/><stop offset=".8" stop-color="#6c7389"/><stop offset="1" stop-color="#454b5e"/></radialGradient>
      <linearGradient id="${id}-aig" gradientUnits="userSpaceOnUse" x1="-88" y1="0" x2="88" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
      <radialGradient id="${id}-etoile"><stop offset="0" stop-color="#fff"/><stop offset=".4" stop-color="#fff"/><stop offset="1" stop-color="#cfe0ff" stop-opacity="0"/></radialGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#${id}-ciel)"/>${etoiles(id, 88, 60)}
    <circle cx="${cx}" cy="${cy}" r="92" fill="#14161f" stroke="#2a3670" stroke-width="3"/>
    <circle cx="${cx}" cy="${cy}" r="66" fill="#3a3e4c"/><circle cx="${cx}" cy="${cy}" r="60" fill="url(#${id}-prim)"/>
    ${[90, 210, 330].map((a) => { const t = (a * Math.PI) / 180; return `<rect x="-6" y="-3" width="12" height="8" fill="#20232e" transform="translate(${(cx + Math.cos(t) * 60).toFixed(1)} ${(cy - Math.sin(t) * 60).toFixed(1)}) rotate(${90 - a})"/>`; }).join('')}
    <g stroke="#141720" stroke-width="2.5">${[45, 135, 225, 315].map((a) => { const t = (a * Math.PI) / 180; return `<path d="M${cx} ${cy}L${(cx + Math.cos(t) * 58).toFixed(1)} ${(cy + Math.sin(t) * 58).toFixed(1)}"/>`; }).join('')}</g>
    <circle cx="${cx}" cy="${cy}" r="22" fill="#0d0f16"/><circle cx="${cx}" cy="${cy}" r="5" fill="#b8bfd0"/><circle cx="${cx}" cy="${cy}" r="2.6" fill="#000"/>
    <circle cx="${cx}" cy="${cy}" r="8.5" fill="none" stroke="#fff" stroke-width="2"/>
    <circle cx="${cx}" cy="${cy}" r="66" fill="none" stroke="#c9cfdd" stroke-width="1.5"/>
    <rect x="212" y="28" width="168" height="168" rx="14" fill="#000" stroke="#ffffff22"/>
    ${aigrette(18, 0, 1)}${aigrette(-18, 0, 1)}${aigrette(0, 0, 1.2)}
    <circle cx="296" cy="112" r="12" fill="url(#${id}-etoile)"/>
    <g font-family="system-ui" font-weight="700" font-size="11" fill="#dfe6ff"><text x="${cx}" y="214" text-anchor="middle">Collimation</text><text x="296" y="214" text-anchor="middle">Masque de Bahtinov</text></g>`);
}

// ---------------------------------------------------------------- Labo de traitement

function traitement() {
  const id = 'it';
  const neb = (pref: string, brut: boolean) => `<g>
      <ellipse cx="0" cy="0" rx="62" ry="40" fill="${brut ? '#5a6b40' : '#e0405e'}" opacity="${brut ? 0.25 : 0.55}" filter="url(#${id}-flou)"/>
      <ellipse cx="-14" cy="-8" rx="34" ry="22" fill="${brut ? '#6c7a48' : '#ff6b88'}" opacity="${brut ? 0.25 : 0.6}" filter="url(#${id}-flou)"/>
      <ellipse cx="6" cy="2" rx="16" ry="12" fill="${brut ? '#7d8a5a' : '#6fd6ff'}" opacity="${brut ? 0.3 : 0.75}" filter="url(#${id}-flou)"/>
      <path d="M-4 -40 C 4 -10 -8 10 6 40" stroke="#000" stroke-width="7" opacity=".45" filter="url(#${pref}-f2)" fill="none"/></g>`;
  return svg(`<defs>${defsCommuns(id, '#05060d', '#0d1230')}
      <linearGradient id="${id}-pollu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a5a2a" stop-opacity=".7"/><stop offset="1" stop-color="#3a3a1a" stop-opacity=".2"/></linearGradient>
      <radialGradient id="${id}-vig"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".75"/></radialGradient>
      <filter id="${id}-f2"><feGaussianBlur stdDeviation="3"/></filter>
      <filter id="${id}-grain"><feTurbulence type="fractalNoise" baseFrequency="1.6" numOctaves="1" seed="3"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .55 0"/></filter>
      <clipPath id="${id}-g"><rect width="200" height="${H}"/></clipPath><clipPath id="${id}-d"><rect x="200" width="200" height="${H}"/></clipPath></defs>
    <g clip-path="url(#${id}-g)"><rect width="${W}" height="${H}" fill="#14170d"/><rect width="${W}" height="${H}" fill="url(#${id}-pollu)"/>
      <g transform="translate(200 104)">${neb(id, true)}</g>${etoiles(id + 'g', 9, 70, H, ['#e8ffd0'])}
      <rect width="${W}" height="${H}" filter="url(#${id}-grain)" opacity=".5"/><rect width="${W}" height="${H}" fill="url(#${id}-vig)"/>
      <circle cx="70" cy="60" r="12" fill="none" stroke="#000" stroke-width="5" opacity=".25"/></g>
    <g clip-path="url(#${id}-d)"><rect width="${W}" height="${H}" fill="#04050c"/>
      <g transform="translate(200 104)">${neb(id, false)}</g>${etoiles(id + 'd', 9, 70)}</g>
    <path d="M200 0V${H}" stroke="#ffd166" stroke-width="2"/><circle cx="200" cy="104" r="12" fill="#ffd166"/><path d="M195 104h10M197 100l-4 4 4 4M203 100l4 4-4 4" stroke="#1b1500" stroke-width="2" fill="none"/>
    <g transform="translate(14 178)"><rect width="372" height="34" rx="8" fill="#000a"/>
      <path d="M8 30 C 30 30 34 6 46 6 C 60 6 64 28 120 30 H364" stroke="#ff5a5a" stroke-width="1.5" fill="none" opacity=".8"/>
      <path d="M8 30 C 60 30 90 10 140 8 C 190 8 220 26 364 29" stroke="#5a8cff" stroke-width="1.5" fill="none" opacity=".8"/>
      <path d="M8 30 C 70 30 110 4 170 6 C 230 8 260 26 364 29" stroke="#4fd08a" stroke-width="1.5" fill="none" opacity=".8"/></g>
    <g font-family="system-ui" font-weight="800" font-size="11" fill="#fff"><text x="12" y="20">BRUTE</text><text x="388" y="20" text-anchor="end">TRAITÉE</text></g>`);
}

// ---------------------------------------------------------------- Mode animateur

function seance() {
  const id = 'is';
  return svg(`<defs>${defsCommuns(id, '#0a0c1c', '#151a3a')}
      <linearGradient id="${id}-ecran" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1b2260"/><stop offset="1" stop-color="#0a0f33"/></linearGradient>
      <linearGradient id="${id}-faisceau" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#cfe0ff" stop-opacity=".35"/><stop offset="1" stop-color="#cfe0ff" stop-opacity="0"/></linearGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#${id}-ciel)"/>
    <path d="M200 206 L92 30 H308z" fill="url(#${id}-faisceau)"/>
    <rect x="86" y="18" width="228" height="128" rx="6" fill="url(#${id}-ecran)" stroke="#ffffff33"/>
    
    <text x="104" y="44" font-family="system-ui" font-size="9" font-weight="700" fill="#ffd166" letter-spacing="1.5">NIVEAU 2 · INSTRUMENT</text>
    <text x="104" y="70" font-family="system-ui" font-size="20" font-weight="850" fill="#fff">Choisir son</text>
    <text x="104" y="94" font-family="system-ui" font-size="20" font-weight="850" fill="#fff">grossissement</text>
    <rect x="104" y="106" width="96" height="16" rx="5" fill="#135c3c" stroke="#5fd39a"/><text x="112" y="118" font-family="system-ui" font-size="10" font-weight="700" fill="#fff">B · 120 ×</text>
    <rect x="206" y="106" width="90" height="16" rx="5" fill="#ffffff14"/><text x="214" y="118" font-family="system-ui" font-size="10" fill="#cfd6f5">A · 12 ×</text>
    <circle cx="270" cy="62" r="16" fill="#ffd166" opacity=".9"/><circle cx="270" cy="62" r="24" fill="none" stroke="#ffd166" stroke-opacity=".3" stroke-width="2"/>
    <rect x="96" y="136" width="208" height="4" rx="2" fill="#ffffff1a"/><rect x="96" y="136" width="120" height="4" rx="2" fill="#ffd166"/>
    <g fill="#05060f">${[[40, 30], [84, 34], [128, 28], [172, 32], [228, 30], [272, 34], [316, 28], [360, 32]].map(([x, r]) => `<circle cx="${x}" cy="${206 - r * 0.6}" r="${r * 0.5}"/><ellipse cx="${x}" cy="${226}" rx="${r * 0.9}" ry="${r * 0.7}"/>`).join('')}</g>
    <g transform="translate(200 206)"><rect x="-14" y="-6" width="28" height="12" rx="3" fill="#2a3670"/><circle r="3.5" fill="#cfe0ff"/></g>`);
}

// ---------------------------------------------------------------- Espace membres

function membres() {
  const id = 'im';
  // Une carte de membre avec ses badges, et trois photos du club épinglées comme des polaroïds.
  const photo = (x: number, y: number, rot: number, fond: string) => `<g transform="translate(${x} ${y}) rotate(${rot})">
    <rect x="-42" y="-38" width="84" height="84" rx="3" fill="#f4f1e8"/><rect x="-36" y="-32" width="72" height="62" fill="${fond}"/></g>`;
  return svg(`<defs>${defsCommuns(id, '#060818', '#1c1a4a')}
      <radialGradient id="${id}-neb" cx=".45" cy=".5"><stop offset="0" stop-color="#ff9ec9"/><stop offset=".45" stop-color="#9b4fd4" stop-opacity=".7"/><stop offset="1" stop-color="#0b0a20"/></radialGradient>
      <radialGradient id="${id}-gal" cx=".5" cy=".5"><stop offset="0" stop-color="#fff6d8"/><stop offset=".3" stop-color="#cdb9ff" stop-opacity=".6"/><stop offset="1" stop-color="#05060f"/></radialGradient>
      <linearGradient id="${id}-carte" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1d2a66"/><stop offset="1" stop-color="#0e1438"/></linearGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#${id}-ciel)"/>${etoiles(id, 314, 120)}
    ${photo(268, 74, 8, `url(#${id}-neb)`)}${photo(338, 118, -6, `url(#${id}-gal)`)}
    <g transform="translate(286 150) rotate(-3)"><rect x="-42" y="-38" width="84" height="84" rx="3" fill="#f4f1e8"/><rect x="-36" y="-32" width="72" height="62" fill="#05060f"/>
      <circle cx="0" cy="-2" r="20" fill="#e9dfc4"/><circle cx="7" cy="-2" r="20" fill="#05060f" opacity=".85"/></g>
    <g transform="translate(34 46)">
      <rect width="184" height="132" rx="16" fill="url(#${id}-carte)" stroke="#ffffff33"/>
      <circle cx="38" cy="40" r="22" fill="#ffd166" filter="url(#${id}-lueur)"/><text x="38" y="47" text-anchor="middle" font-family="system-ui" font-weight="900" font-size="18" fill="#0a0d1f">CA</text>
      <rect x="70" y="26" width="92" height="10" rx="5" fill="#ffffffcc"/><rect x="70" y="44" width="64" height="7" rx="3.5" fill="#ffffff55"/>
      <rect x="16" y="76" width="152" height="6" rx="3" fill="#ffffff1a"/><rect x="16" y="76" width="104" height="6" rx="3" fill="#ffd166"/>
      ${['#7fb2ff', '#ffd166', '#5fd39a', '#ff9ec9'].map((c, i) => `<circle cx="${30 + i * 36}" cy="108" r="12" fill="${c}"${i < 3 ? '' : ' opacity=".3"'}/><path d="M${30 + i * 36} 101 l2.2 4.6 5 .6 -3.7 3.4 1 5 -4.5 -2.5 -4.5 2.5 1 -5 -3.7 -3.4 5 -.6z" fill="#0a0d1f" opacity=".75"/>`).join('')}
    </g>`);
}

// ---------------------------------------------------------------- Planétarium 3D

function planetarium() {
  const id = 'ipl';
  // La voûte vue depuis le terrain, constellations et Voie lactée, et une loupe qui plonge sur une galaxie.
  const r = alea(77);
  let galaxie = '';
  for (let i = 0; i < 260; i++) {
    const t = r() * 7, bras = i % 2 ? Math.PI : 0, d = 3 + t * 6.5 + r() * 5;
    const a = t * 0.9 + bras + (r() - 0.5) * 0.5;
    galaxie += `<circle cx="${(Math.cos(a) * d).toFixed(1)}" cy="${(Math.sin(a) * d * 0.55).toFixed(1)}" r="${(0.5 + r() * 1.1).toFixed(2)}" fill="${r() > 0.7 ? '#ffc6e0' : '#cfe0ff'}" opacity="${(0.35 + r() * 0.5).toFixed(2)}"/>`;
  }
  return svg(`<defs>${defsCommuns(id, '#02030c', '#14205a')}
      <radialGradient id="${id}-voie" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#e9dcff" stop-opacity=".5"/><stop offset="1" stop-color="#e9dcff" stop-opacity="0"/></radialGradient>
      <radialGradient id="${id}-coeur"><stop offset="0" stop-color="#fff6dd"/><stop offset=".35" stop-color="#ffd9a0" stop-opacity=".8"/><stop offset="1" stop-color="#ffd9a0" stop-opacity="0"/></radialGradient>
      <clipPath id="${id}-loupe"><circle cx="300" cy="78" r="50"/></clipPath>
      <linearGradient id="${id}-sol" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#070a16"/><stop offset="1" stop-color="#010207"/></linearGradient></defs>
    <rect width="400" height="220" fill="url(#${id}-ciel)"/>
    <ellipse cx="170" cy="110" rx="230" ry="34" transform="rotate(-28 170 110)" fill="url(#${id}-voie)" filter="url(#${id}-flou)"/>
    ${etoiles(id, 31, 170, 190)}
    <g stroke="#7f9fe8" stroke-width=".9" opacity=".7" fill="none"><path d="M40 70l34 18 30-6 26 22M74 88l-8 34M148 40l22 26 30-4 18 24"/></g>
    <g fill="#fff"><circle cx="40" cy="70" r="1.8"/><circle cx="74" cy="88" r="2.2"/><circle cx="104" cy="82" r="1.6"/><circle cx="130" cy="104" r="1.9"/><circle cx="66" cy="122" r="1.5"/><circle cx="148" cy="40" r="1.7"/><circle cx="170" cy="66" r="2.4" fill="#ffd7a8"/><circle cx="200" cy="62" r="1.6"/><circle cx="218" cy="86" r="1.8"/></g>
    <circle cx="246" cy="128" r="5" fill="#f3d9a6"/><ellipse cx="246" cy="128" rx="10" ry="3" fill="none" stroke="#f3d9a6" stroke-width="1.2" transform="rotate(-18 246 128)"/>
    <text x="256" y="146" font-family="system-ui" font-size="9" font-weight="700" fill="#ffe3a1">Saturne</text>
    <g clip-path="url(#${id}-loupe)"><rect x="240" y="20" width="120" height="120" fill="#03040c"/>${etoiles(id + 'l', 9, 40, 140).replace(/cx="([\d.]+)"/g, (_m, x) => `cx="${(250 + Number(x) / 4).toFixed(1)}"`)}
      <g transform="translate(300 78) rotate(-30)"><ellipse rx="38" ry="15" fill="url(#${id}-coeur)" opacity=".55"/>${galaxie}<circle r="5" fill="url(#${id}-coeur)"/></g></g>
    <circle cx="300" cy="78" r="50" fill="none" stroke="#ffd166" stroke-width="2.2"/><path d="M335 113l26 26" stroke="#ffd166" stroke-width="6" stroke-linecap="round"/>
    <text x="252" y="20" font-family="system-ui" font-size="9" font-weight="700" fill="#ffd166" letter-spacing="1.5">M 31 · ZOOM × 400</text>
    <path d="M0 196c30-8 50-4 74-10 10-12 14-2 22-8 8-14 12-4 18-10 40 4 70 0 104 6 30-4 60 2 90-4 22 2 44-6 92 0v50H0z" fill="url(#${id}-sol)"/>
    <g fill="#ffd166" font-family="system-ui" font-weight="800" font-size="12" text-anchor="middle"><text x="96" y="214">SO</text><text x="200" y="214">S</text><text x="304" y="214">SE</text></g>`);
}

export const ILLUSTRATIONS: Record<string, () => string> = {
  'planetarium.html': planetarium,
  'carte.html': carte, 'quiz.html': quiz, 'compte.html': compte, 'meteores.html': meteores, 'aurores.html': aurores,
  'cadrage.html': cadrage, 'formation.html': formation, 'membres.html': membres, 'polaire.html': polaire, 'atelier.html': atelier, 'traitement.html': traitement, 'labo.html': laboReel, 'seance.html': seance, 'lumiere.html': lumiere, 'chant.html': chant, 'echelle.html': echelle,
};
