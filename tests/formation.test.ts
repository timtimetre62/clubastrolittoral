import { describe, it, expect } from 'vitest';
import {
  positionPolaire, texteHorloge, decalageAuPole, deriveMax, noteStation, echantillonnage, regle500, grossissement,
  pupilleSortie, gainLumiere, pouvoirSeparateur, gainEmpilement, verdictEchantillonnage, champDeg, zoneCritique, VIS_120, mtf, etirer, erreurCollimation,
} from '../src/outils/formation-calc';
import { NIVEAUX, TOUTES_LECONS } from '../src/outils/formation-data';

describe('mise en station', () => {
  it('la Polaire est à environ 0,63° du pôle en 2026', () => {
    const p = positionPolaire(new Date('2026-12-09T21:00:00Z'), 1.7);
    expect(p.distance).toBeGreaterThan(0.6);
    expect(p.distance).toBeLessThan(0.66);
  });
  it('le viseur retourne le cadran de 6 heures', () => {
    const p = positionPolaire(new Date('2026-03-01T20:00:00Z'), 1.7);
    expect((p.horlogeOeil + 6) % 12).toBeCloseTo(p.horlogeViseur, 6);
  });
  it('au passage supérieur, la Polaire est au-dessus du pôle (12 h à l’œil nu)', () => {
    // Angle horaire nul : x = 0, y = +distance
    const o = decalageAuPole(2.53, 89.36, 2.53);
    expect(o.x).toBeCloseTo(0, 6);
    expect(o.y).toBeCloseTo(0.64, 2);
    // Six heures plus tard, elle est passée à l'ouest : à gauche face au nord (9 h)
    const w = decalageAuPole(2.53, 89.36, 8.53);
    expect(w.x).toBeLessThan(-0.6);
  });
  it('l’angle horaire avance d’environ 15° par heure', () => {
    const a = positionPolaire(new Date('2026-12-09T20:00:00Z'), 1.7).angleHoraire;
    const b = positionPolaire(new Date('2026-12-09T21:00:00Z'), 1.7).angleHoraire;
    expect(((b - a + 24) % 24)).toBeCloseTo(1.0027, 3);
  });
  it('affiche l’heure du cadran', () => {
    expect(texteHorloge(4.5)).toBe('4 h 30');
    expect(texteHorloge(0.25)).toBe('12 h 15');
    expect(texteHorloge(11.999)).toBe('12 h 00');
  });
  it('dérive : 5′ d’erreur en 2 min donnent environ 2,6″', () => {
    expect(deriveMax(5, 120)).toBeCloseTo(2.62, 1);
    expect(deriveMax(0, 600)).toBe(0);
  });
  it('note la mise en station', () => {
    expect(noteStation(1).niveau).toBe(3);
    expect(noteStation(4).niveau).toBe(2);
    expect(noteStation(10).niveau).toBe(1);
    expect(noteStation(40).niveau).toBe(0);
  });
});

describe('optique et astrophoto', () => {
  it('formules des leçons', () => {
    expect(grossissement(1000, 25)).toBe(40);
    expect(pupilleSortie(200, 40)).toBe(5);
    expect(gainLumiere(200) / gainLumiere(100)).toBeCloseTo(4, 6);
    expect(pouvoirSeparateur(200)).toBeCloseTo(0.58, 2);
    expect(echantillonnage(3.76, 1000)).toBeCloseTo(0.776, 2);
    expect(regle500(20)).toBe(25);
    expect(regle500(24, 1.5)).toBeCloseTo(13.9, 1);
    expect(gainEmpilement(100)).toBe(10);
    expect(champDeg(36, 50)).toBeCloseTo(39.6, 1);
  });
  it('verdict d’échantillonnage pour 3″ de turbulence', () => {
    expect(verdictEchantillonnage(3.5)).toBe('sous');
    expect(verdictEchantillonnage(1.3)).toBe('bon');
    expect(verdictEchantillonnage(0.5)).toBe('sur');
  });
});

describe('parcours', () => {
  it('quatre niveaux, identifiants uniques, réponses valides', () => {
    expect(NIVEAUX).toHaveLength(4);
    const ids = TOUTES_LECONS.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const l of TOUTES_LECONS) {
      expect(l.quiz.length).toBeGreaterThanOrEqual(2);
      for (const q of l.quiz) expect(q.bonne).toBeLessThan(q.choix.length);
    }
  });
});

describe('atelier et traitement', () => {
  it('zone de mise au point critique', () => {
    expect(zoneCritique(5)).toBeCloseTo(67.1, 1);
    expect(zoneCritique(10)).toBeCloseTo(268.4, 1);
  });
  it('les trois vis à 120° s’annulent quand on les tourne toutes', () => {
    const s = VIS_120.reduce((a, v) => ({ x: a.x + v.x, y: a.y + v.y }), { x: 0, y: 0 });
    expect(Math.hypot(s.x, s.y)).toBeLessThan(1e-9);
  });
  it('courbe des tons moyens', () => {
    expect(mtf(0.3, 0.5)).toBeCloseTo(0.3, 6);
    expect(mtf(0.25, 0.25)).toBeCloseTo(0.5, 6);
    expect(mtf(0.05, 0.1)).toBeGreaterThan(0.3);
    expect(etirer(0.1, 0.1, 0.5, 1)).toBe(0);
    expect(erreurCollimation({ x: 0, y: 0 }, { x: 0, y: 0 })).toBe(0);
  });
});
