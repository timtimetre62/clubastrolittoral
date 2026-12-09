import { describe, it, expect } from 'vitest';
import {
  GAMMES, frequence, volume, evenementsCiel, decompte, passagesISS, echelle, objetComparable, pointA, fmtLongueur,
  etoilesPourAge, anneesEntre, anneeDepart, HISTOIRE, champCapteur, verdictCadrage, avisEchantillonnage, melangeur, cardinal,
} from '../src/outils/calculs';
import { LIEU_CLUB } from '../src/soiree';

describe('le ciel qui chante', () => {
  it('monte en fréquence avec la hauteur et reste dans la gamme', () => {
    expect(frequence(0, GAMMES.pentatonique)).toBeCloseTo(110);
    expect(frequence(1, GAMMES.pentatonique)).toBeGreaterThan(frequence(0.5, GAMMES.pentatonique));
    expect(frequence(1, GAMMES.pentatonique)).toBeLessThan(110 * 8);
    expect(volume(-1.4)).toBe(1);
    expect(volume(5)).toBeLessThan(volume(1));
  });
});

describe('rendez-vous du ciel', () => {
  const ev = evenementsCiel(LIEU_CLUB, new Date('2027-01-01T00:00:00Z'), 365);
  it('trouve l’éclipse partielle de Soleil du 2 août 2027 visible depuis le club', () => {
    const e = ev.find((x) => x.titre.startsWith('Éclipse de Soleil'));
    expect(e).toBeDefined();
    expect(e!.date.toISOString().slice(0, 10)).toBe('2027-08-02');
  });
  it('liste les Perséides, les Géminides, l’opposition de Mars et 12 ou 13 pleines Lunes', () => {
    expect(ev.some((x) => x.titre.includes('Perséides'))).toBe(true);
    expect(ev.some((x) => x.titre.includes('Géminides'))).toBe(true);
    const mars = ev.find((x) => x.titre === 'Opposition de Mars');
    expect(mars?.date.toISOString().slice(0, 7)).toBe('2027-02');
    const pl = ev.filter((x) => x.titre === 'Pleine Lune').length;
    expect(pl).toBeGreaterThanOrEqual(12);
    expect(pl).toBeLessThanOrEqual(13);
    for (let i = 1; i < ev.length; i++) expect(ev[i].date.getTime()).toBeGreaterThanOrEqual(ev[i - 1].date.getTime());
  });
  it('décompte lisible', () => {
    expect(decompte(3 * 86400e3 + 4 * 3600e3 + 12 * 60e3)).toBe('3 j 4 h 12 min');
    expect(decompte(-5)).toBe('maintenant');
    expect(cardinal(180)).toBe('S');
  });
  it('calcule des passages visibles de l’ISS cohérents', () => {
    const l1 = '1 25544U 98067A   19156.50900463  .00003075  00000-0  59442-4 0  9992';
    const l2 = '2 25544  51.6433  59.2583 0008217  16.4489 347.6017 15.51174618173442';
    const p = passagesISS(l1, l2, LIEU_CLUB, new Date('2019-06-01T12:00:00Z'), 24 * 14);
    expect(p.length).toBeGreaterThan(0);
    for (const x of p) {
      expect(x.hMax).toBeGreaterThanOrEqual(10);
      expect(x.hMax).toBeLessThanOrEqual(90);
      expect(x.max.getTime()).toBeGreaterThanOrEqual(x.debut.getTime());
      expect(x.fin.getTime() - x.debut.getTime()).toBeLessThan(12 * 60e3);
    }
  });
});

describe('système solaire à l’échelle', () => {
  it('place la Terre à environ 107 m d’un Soleil de 1 m', () => {
    const e = echelle(1);
    const terre = e.find((x) => x.nom === 'Terre')!;
    expect(terre.distanceM).toBeCloseTo(107.4, 0);
    expect(terre.tailleMm).toBeCloseTo(9.16, 1);
    expect(objetComparable(terre.tailleMm)).toBe('une bille');
  });
  it('pointA parcourt la bonne distance', () => {
    const [lat] = pointA(50, 1.7, 111195, 0); // 1° de latitude vers le nord
    expect(lat).toBeCloseTo(51, 2);
    expect(fmtLongueur(1500)).toBe('1,5 km');
    expect(fmtLongueur(0.009)).toBe('9 mm');
  });
});

describe('voyage de la lumière', () => {
  const etoiles = [
    { nom: 'Véga', mag: 0.03, dec: 38.8, al: 25 }, { nom: 'Altaïr', mag: 0.76, dec: 8.9, al: 16.7 },
    { nom: 'Faible', mag: 5.5, dec: 20, al: 25.2 }, { nom: 'Australe', mag: 1, dec: -60, al: 25 },
  ];
  it('trouve les étoiles visibles à la bonne distance, les plus brillantes d’abord', () => {
    expect(etoilesPourAge(etoiles, 25.1, 50.75).map((e) => e.nom)).toEqual(['Véga', 'Faible']);
  });
  it('compte les années et dates les départs', () => {
    expect(anneesEntre(new Date('2000-01-01'), new Date('2025-01-01'))).toBeCloseTo(25, 1);
    expect(Math.round(anneeDepart(433, new Date('2026-12-09')))).toBe(1594);
    expect(HISTOIRE.every(([a], i) => i === 0 || a < HISTOIRE[i - 1][0])).toBe(true);
  });
});

describe('simulateur de cadrage', () => {
  it('champ, verdict et échantillonnage', () => {
    expect(champCapteur(23.5, 1200)).toBeCloseTo(67.3, 0);
    expect(verdictCadrage(0.6).classe).toBe('bon');
    expect(verdictCadrage(1.2).classe).toBe('trop');
    expect(avisEchantillonnage(3.76, 800).val).toBeCloseTo(0.97, 2);
    expect(avisEchantillonnage(2.9, 2280).avis).toContain('binning');
    const a = melangeur(42), b = melangeur(42);
    expect(a()).toBe(b());
  });
});
