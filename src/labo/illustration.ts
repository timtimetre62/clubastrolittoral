// Tuile du menu : une pile de brutes bruitées qui deviennent une galaxie nette.
export function laboReel(): string {
  let s = 91;
  const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const pts = (n: number, x0: number, w: number, h: number) => Array.from({ length: n }, () => `<circle cx="${(x0 + r() * w).toFixed(1)}" cy="${(r() * h).toFixed(1)}" r="${(0.3 + r() * 0.9).toFixed(2)}" fill="#fff" opacity="${(0.3 + r() * 0.6).toFixed(2)}"/>`).join('');
  const brute = (dx: number, dy: number, o: number) => `<g transform="translate(${dx} ${dy})" opacity="${o}"><rect width="120" height="84" rx="6" fill="#151a10" stroke="#ffffff30"/>
      <ellipse cx="60" cy="42" rx="26" ry="9" fill="#7c8a5a" opacity=".35" transform="rotate(-20 60 42)"/>
      <rect width="120" height="84" rx="6" fill="url(#lr-grain)" opacity=".55"/></g>`;
  return `<svg viewBox="0 0 400 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>
      <linearGradient id="lr-ciel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#060815"/><stop offset="1" stop-color="#121a42"/></linearGradient>
      <radialGradient id="lr-gal"><stop offset="0" stop-color="#fff6dc"/><stop offset=".25" stop-color="#ffd9a0" stop-opacity=".9"/><stop offset=".6" stop-color="#8fb0ff" stop-opacity=".35"/><stop offset="1" stop-color="#5a7cff" stop-opacity="0"/></radialGradient>
      <pattern id="lr-grain" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#000" opacity=".2"/><circle cx="1" cy="2" r=".7" fill="#fff" opacity=".35"/><circle cx="4" cy="5" r=".5" fill="#fff" opacity=".25"/></pattern>
      <filter id="lr-flou" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.5"/></filter></defs>
    <rect width="400" height="220" fill="url(#lr-ciel)"/>${pts(70, 0, 400, 220)}
    ${brute(18, 74, 0.55)}${brute(30, 62, 0.75)}${brute(42, 50, 1)}
    <path d="M176 92 h44 m-10 -10 l10 10 -10 10" stroke="#ffd166" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <g transform="translate(236 26)"><rect width="150" height="132" rx="8" fill="#03040b" stroke="#ffd16688"/>
      ${pts(26, 4, 142, 128)}
      <g transform="translate(75 66) rotate(-24)"><ellipse rx="62" ry="17" fill="url(#lr-gal)" filter="url(#lr-flou)"/><ellipse rx="34" ry="8" fill="url(#lr-gal)"/>
      <path d="M-50 4 C -20 14 20 -14 50 -4" stroke="#3a2a40" stroke-width="2.5" fill="none" opacity=".7"/><circle r="4" fill="#fff8e6"/></g></g>
    <g font-family="system-ui" font-weight="800" font-size="11" fill="#fff"><text x="42" y="152">VOS BRUTES</text><text x="311" y="176" text-anchor="middle">VOTRE IMAGE</text></g></svg>`;
}
