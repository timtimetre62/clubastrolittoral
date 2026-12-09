// Prépare public/outils/etoiles.json à partir du catalogue HYG (v4.1, licence CC BY-SA 4.0,
// © David Nash / astronexus, https://github.com/astronexus/HYG-Database).
// Usage : node scripts/build-etoiles-distances.mjs chemin/vers/hygdata_v41.csv
// Sortie : étoiles jusqu'à la magnitude 6,5 :
// [hip, nom, bayer/flamsteed, constellation, mag, indice de couleur, ra°, dec°, distance en années-lumière (0 si inconnue), type spectral]
import { readFileSync, writeFileSync } from 'node:fs';

const fichier = process.argv[2];
if (!fichier) { console.error('Chemin du fichier HYG manquant'); process.exit(1); }
const lignes = readFileSync(fichier, 'utf8').split('\n');
const tete = JSON.parse(`[${lignes[0]}]`);
const col = Object.fromEntries(tete.map((n, i) => [n, i]));
const champs = (l) => {
  const res = []; let cur = '', guill = false;
  for (const c of l) {
    if (c === '"') guill = !guill;
    else if (c === ',' && !guill) { res.push(cur); cur = ''; }
    else cur += c;
  }
  res.push(cur);
  return res;
};
const PC_AL = 3.26156;
const r = (x, d) => Math.round(x * 10 ** d) / 10 ** d;
const sortie = [];
for (const l of lignes.slice(2)) {
  if (!l) continue;
  const f = champs(l);
  const mag = parseFloat(f[col.mag]);
  if (!(mag <= 6.5)) continue;
  const dist = parseFloat(f[col.dist]);
  const al = dist > 0 && dist < 100000 ? r(dist * PC_AL, 1) : 0;
  const bayer = f[col.bayer] || f[col.flam] || '';
  sortie.push([
    parseInt(f[col.hip]) || 0, f[col.proper] || '', bayer, f[col.con] || '', r(mag, 2), r(parseFloat(f[col.ci]) || 0, 2),
    r(parseFloat(f[col.ra]) * 15, 4), r(parseFloat(f[col.dec]), 4), al, (f[col.spect] || '').slice(0, 6),
  ]);
}
sortie.sort((a, b) => a[4] - b[4]);
writeFileSync(new URL('../public/outils/etoiles.json', import.meta.url), JSON.stringify(sortie));
console.log(`${sortie.length} étoiles, ${sortie.filter((e) => e[8]).length} avec distance`);
