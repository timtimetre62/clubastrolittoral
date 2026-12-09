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

import {
  ESSAIMS_IMO, actif, zhrDuJour, tauxAttendu, zhrObserve, ecartRadiant, associerBolide, horizontal, essaimsDeLaNuit,
  latGeomag, kpNecessaire, hauteurAurore, verdictAurore, lirePrevisionKp, lireNoaa, probaOvation, couleurMeteore, poidsRaies, RAIES, ovaleModele,
} from '../src/outils/meteores-calc';

describe('étoiles filantes', () => {
  const gem = ESSAIMS_IMO.find((e) => e.code === 'GEM')!;
  const qua = ESSAIMS_IMO.find((e) => e.code === 'QUA')!;
  it('connaît les périodes d’activité, y compris à cheval sur deux années', () => {
    expect(actif(gem, new Date('2026-12-14T00:00Z'))).toBe(true);
    expect(actif(gem, new Date('2026-12-25T00:00Z'))).toBe(false);
    expect(actif(qua, new Date('2026-12-30T00:00Z'))).toBe(true);
    expect(actif(qua, new Date('2027-01-04T00:00Z'))).toBe(true);
    expect(zhrDuJour(gem, new Date('2026-12-14T12:00Z'))).toBeCloseTo(150, 0);
    expect(zhrDuJour(gem, new Date('2026-12-10T12:00Z'))).toBeLessThan(30);
  });
  it('calcule le taux attendu et le ZHR à la manière de l’IMO', () => {
    expect(tauxAttendu(100, 90, 6.5, 2.2)).toBeCloseTo(100);
    expect(tauxAttendu(100, 30, 6.5, 2.2)).toBeCloseTo(50);
    expect(tauxAttendu(100, -5, 6.5, 2.2)).toBe(0);
    // 50 météores en 1 h, radiant à 30°, Lm 6,5, ciel dégagé : ZHR 100 ± 14
    const z = zhrObserve(50, 1, 6.5, 30, 2.2)!;
    expect(z.zhr).toBeCloseTo(100);
    expect(z.erreur).toBeCloseTo(100 / Math.sqrt(50));
    expect(zhrObserve(50, 1, 6.5, 30, 2.2, 0.5)!.zhr).toBeCloseTo(200);
  });
  it('trouve les Géminides la nuit du 13 au 14 décembre au club', () => {
    const n = essaimsDeLaNuit(new Date('2026-12-13T17:30Z'), new Date('2026-12-14T06:30Z'), LIEU_CLUB, 6);
    expect(n[0].e.code).toBe('GEM');
    expect(n[0].hauteurMax).toBeGreaterThan(60);
    expect(n[0].hrMax).toBeGreaterThan(40);
  });
  it('associe un bolide au radiant situé sur le prolongement de sa trace', () => {
    const d = new Date('2026-12-14T00:00Z');
    const r = horizontal(gem.ra, gem.dec, d, LIEU_CLUB);
    // Bolide qui s'éloigne du radiant vers le zénith
    const debut = { az: r.az, alt: r.alt + 10 }, fin = { az: r.az, alt: r.alt + 25 };
    expect(ecartRadiant(debut, fin, r).recul).toBeGreaterThan(0);
    expect(associerBolide(debut, fin, d, LIEU_CLUB)[0].e.code).toBe('GEM');
    // Le même bolide dans l'autre sens s'approche du radiant : impossible.
    expect(associerBolide(fin, debut, d, LIEU_CLUB).some((c) => c.e.code === 'GEM')).toBe(false);
  });
  it('donne aux météores lents une teinte chaude et aux rapides une teinte froide', () => {
    const [r1, , b1] = couleurMeteore(20), [r2, , b2] = couleurMeteore(70);
    expect(r1 - b1).toBeGreaterThan(r2 - b2);
    const ca = RAIES.findIndex((r) => r.el === 'Ca');
    expect(poidsRaies(70)[ca]).toBeGreaterThan(poidsRaies(15)[ca]);
  });
});

describe('aurores', () => {
  it('situe le club vers 52° de latitude géomagnétique et demande une forte tempête', () => {
    expect(latGeomag(LIEU_CLUB.lat, LIEU_CLUB.lon)).toBeGreaterThan(51);
    expect(latGeomag(LIEU_CLUB.lat, LIEU_CLUB.lon)).toBeLessThan(54);
    expect(kpNecessaire(LIEU_CLUB.lat, LIEU_CLUB.lon, 'photo')).toBeGreaterThanOrEqual(6.5);
    expect(kpNecessaire(LIEU_CLUB.lat, LIEU_CLUB.lon, 'oeil')!).toBeGreaterThan(kpNecessaire(LIEU_CLUB.lat, LIEU_CLUB.lon, 'photo')!);
    expect(kpNecessaire(69.6, 18.9, 'oeil')).toBeLessThan(2); // Tromsø
    expect(verdictAurore(LIEU_CLUB.lat, LIEU_CLUB.lon, 3)).toBe('rien');
    expect(verdictAurore(LIEU_CLUB.lat, LIEU_CLUB.lon, 9)).toBe('oeil');
  });
  it('fait monter l’aurore dans le ciel quand Kp augmente', () => {
    expect(hauteurAurore(LIEU_CLUB.lat, LIEU_CLUB.lon, 9)).toBeGreaterThan(hauteurAurore(LIEU_CLUB.lat, LIEU_CLUB.lon, 7));
    expect(ovaleModele(68, 20, 3, new Date('2026-12-09T23:00Z'))).toBeGreaterThan(ovaleModele(50, 2, 3, new Date('2026-12-09T23:00Z')));
  });
  it('lit les formats NOAA, nouveau (2026) comme ancien', () => {
    const nouveau = [{ time_tag: '2026-02-19T00:00:00', kp: 3.33, observed: 'observed', noaa_scale: null }, { time_tag: '2026-02-19T03:00:00', kp: 7, observed: 'predicted', noaa_scale: 'G3' }];
    const ancien = [['time_tag', 'kp', 'observed', 'noaa_scale'], ['2026-02-19 00:00:00', '3.33', 'observed', null]];
    expect(lirePrevisionKp(nouveau)[1]).toMatchObject({ kp: 7, nature: 'prévu' });
    expect(lirePrevisionKp(ancien)[0].date.toISOString()).toBe('2026-02-19T00:00:00.000Z');
    expect(lireNoaa({})).toEqual([]);
    expect(probaOvation([[2, 55, 12], [2, 70, 80], [100, 56, 90]], 50.75, 1.7)).toBe(12);
  });
});

import { PLANETES, planeteParNom, etatPlanete, verdictPlanetaire, anglePosition } from '../src/outils/planetes-calc';

describe('planètes dans le cadrage', () => {
  it('reconnaît les noms tapés, avec ou sans accent', () => {
    expect(planeteParNom('Vénus')?.cle).toBe('venus');
    expect(planeteParNom('venus')?.cle).toBe('venus');
    expect(planeteParNom('la Lune')?.cle).toBe('lune');
    expect(planeteParNom('M 42')).toBeUndefined();
  });
  it('donne les bonnes tailles apparentes', () => {
    const d = new Date('2026-01-10T22:00:00Z'); // Jupiter à l'opposition le 10 janvier 2026
    const j = etatPlanete(PLANETES.find((p) => p.cle === 'jupiter')!, d, LIEU_CLUB);
    expect(j.diametre).toBeGreaterThan(45); expect(j.diametre).toBeLessThan(48);
    expect(j.satellites).toHaveLength(4);
    expect(Math.max(...j.satellites.map((s) => Math.abs(s.dx)))).toBeLessThan(1000); // Callisto à moins de ~10′
    const l = etatPlanete(PLANETES.find((p) => p.cle === 'lune')!, d, LIEU_CLUB);
    expect(l.diametre / 60).toBeGreaterThan(29); expect(l.diametre / 60).toBeLessThan(34);
    const s = etatPlanete(PLANETES.find((p) => p.cle === 'saturne')!, d, LIEU_CLUB);
    expect(s.anneaux).not.toBeNull();
  });
  it('conseille la bonne Barlow', () => {
    // 200/800 (F/D 4) avec une caméra à pixels de 2,9 µm : F/D idéal 14,5, soit une Barlow ×3,5 environ
    const v = verdictPlanetaire(800, 200, 2.9, 0.05);
    expect(v.classe).toBe('petit'); expect(v.barlow).toBe(3.5);
    expect(verdictPlanetaire(800 * 3.5, 200, 2.9, 0.1).classe).toBe('bon');
    expect(anglePosition(0, 0, 0, 1)).toBeCloseTo(0); expect(anglePosition(0, 0, 1, 0)).toBeCloseTo(90);
  });
});
