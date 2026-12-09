import { describe, it, expect } from 'vitest';
import { QUESTIONS } from '../src/quiz/questions';
import { tirer, points, corriger, classement, rang, repartition, codePartie, nettoyerNom, questionValide, majProfils, profilsTries, cleProfil, type Joueur } from '../src/quiz/jeu';

describe('banque de questions', () => {
  it('a des questions valides et uniques dans chaque niveau', () => {
    for (const q of QUESTIONS) expect(questionValide(q), q.id).toBe(true);
    expect(new Set(QUESTIONS.map((q) => q.id)).size).toBe(QUESTIONS.length);
    expect(new Set(QUESTIONS.map((q) => q.q)).size).toBe(QUESTIONS.length);
    for (const n of [1, 2, 3]) expect(QUESTIONS.filter((q) => q.niveau === n).length).toBeGreaterThanOrEqual(20);
  });
  it('ne met pas toujours la bonne réponse au même endroit', () => {
    const pos = new Set(QUESTIONS.filter((q) => q.choix.length === 4).map((q) => q.bonne));
    expect(pos.size).toBe(4);
  });
});

describe('tirage', () => {
  it('respecte niveaux et nombre, du plus facile au plus dur', () => {
    const t = tirer(QUESTIONS, [1, 3], 10, 42);
    expect(t).toHaveLength(10);
    expect(t.every((q) => q.niveau !== 2)).toBe(true);
    for (let i = 1; i < t.length; i++) expect(t[i].niveau).toBeGreaterThanOrEqual(t[i - 1].niveau);
  });
});

describe('points et classement', () => {
  it('donne 1000 pour une réponse instantanée, 500 au gong, plus la série', () => {
    expect(points(0, 20000, 1)).toBe(1000);
    expect(points(20000, 20000, 1)).toBe(500);
    expect(points(0, 20000, 3)).toBe(1200);
    expect(points(0, 20000, 20)).toBe(1500);
  });
  it('corrige, cumule et classe les joueurs', () => {
    const q = QUESTIONS[0];
    const j = (id: string): Joueur => ({ id, nom: id, score: 0, serie: 0, justes: 0, connecte: true });
    const joueurs = new Map([['a', j('a')], ['b', j('b')], ['c', j('c')]]);
    const fausse = (q.bonne + 1) % q.choix.length;
    const b = corriger(joueurs, q, [{ joueur: 'a', choix: q.bonne, ms: 1000 }, { joueur: 'b', choix: q.bonne, ms: 9000 }, { joueur: 'c', choix: fausse, ms: 500 }], 20000);
    expect(b.find((x) => x.joueur === 'c')!.gagnes).toBe(0);
    expect(classement(joueurs.values()).map((x) => x.id)).toEqual(['a', 'b', 'c']);
    expect(rang(joueurs.values(), 'b')).toBe(2);
    expect(repartition(q, [{ joueur: 'a', choix: q.bonne, ms: 0 }, { joueur: 'c', choix: fausse, ms: 0 }]).reduce((s, x) => s + x, 0)).toBe(2);
    expect(joueurs.get('a')!.justes).toBe(1);
    expect(joueurs.get('c')!.justes).toBe(0);
    // sans réponse : série remise à zéro
    corriger(joueurs, q, [], 20000);
    expect(joueurs.get('a')!.serie).toBe(0);
    expect(joueurs.get('a')!.justes).toBe(1);
  });
});

describe('divers', () => {
  it('code de partie et pseudo', () => {
    expect(codePartie()).toMatch(/^[A-HJ-NP-Z]{4}$/);
    expect(nettoyerNom('  <b>Galilée</b> du 62 et bien plus  ')).toBe('bGalilée/b du 62');
  });
});

describe('profils des membres', () => {
  const j = (nom: string, score: number, justes: number): Joueur => ({ id: nom, nom, score, serie: 0, justes, connecte: true });
  it('cumule les parties, reconnaît le pseudo et compte les victoires', () => {
    let p = majProfils({}, [j('Galilée', 3000, 4), j('Hypatie', 2000, 3)], 5, new Date('2026-12-10T20:00:00Z'));
    p = majProfils(p, [j('galilée ', 1000, 2), j('Hypatie', 4000, 5)], 5, new Date('2026-12-17T20:00:00Z'));
    const g = p[cleProfil('Galilée')];
    expect(g).toMatchObject({ parties: 2, questions: 10, justes: 6, points: 4000, meilleur: 3000, victoires: 1 });
    expect(p[cleProfil('Hypatie')]).toMatchObject({ justes: 8, victoires: 1, meilleur: 4000 });
    const t = profilsTries(p);
    expect(t[0].nom).toBe('Hypatie');
    expect(t[1].taux).toBeCloseTo(0.6);
  });
  it('pas de victoire quand on joue seul', () => {
    expect(majProfils({}, [j('Solo', 500, 1)], 5, new Date())[cleProfil('Solo')].victoires).toBe(0);
  });
});
