import { describe, it, expect } from 'vitest';
import {
  normaliserObjet, numeroMessier, statsCarnet, badgesActivite, creerFiche, lireFiche, lireFichier, fusionnerFiche, creerPack,
  nomFichier, tailleReduite, CLUB_VIDE, type Profil, type Observation, type Photo,
} from '../src/outils/membres-calc';

const profil = (id: string, pseudo: string, maj = 1): Profil => ({ id, pseudo, depuis: '2025-09', instrument: 'Newton 200/1000', pratique: ['visuel'], bio: '', couleur: '#ffd166', maj });
const obs = (id: string, objet: string, date: string, partage = true, auteur = 'a'): Observation => ({
  id, auteur, auteurPseudo: 'Alice', date, lieu: 'Terrain', objet, instrument: '', oculaire: '', ciel: 4, turbulence: 3, notes: '', partage, maj: 1,
});
const IMG = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
const photo = (id: string, auteur = 'a'): Photo => ({ id, auteur, auteurPseudo: 'Alice', titre: 'M42', objet: 'M42', date: '2026-12-01', materiel: '', poses: '', traitement: '', image: IMG, vignette: IMG, maj: 1 });

describe('noms d’objets', () => {
  it('normalise les catalogues courants', () => {
    expect(normaliserObjet(' m 31 ')).toBe('M31');
    expect(normaliserObjet('Messier 042')).toBe('M42');
    expect(normaliserObjet('ngc7000')).toBe('NGC 7000');
    expect(normaliserObjet('ic 434')).toBe('IC 434');
    expect(normaliserObjet('sh2-155')).toBe('Sh2-155');
    expect(normaliserObjet('Jupiter')).toBe('Jupiter');
  });
  it('reconnaît un numéro Messier, même suivi du nom', () => {
    expect(numeroMessier('M31 Galaxie d’Andromède')).toBe(31);
    expect(numeroMessier('m 110')).toBe(110);
    expect(numeroMessier('M111')).toBeNull();
    expect(numeroMessier('Mars')).toBeNull();
  });
});

describe('carnet', () => {
  it('compte les nuits de midi à midi et les objets distincts', () => {
    const s = statsCarnet([
      obs('1', 'M31', '2026-12-09T22:00'), obs('2', 'M31 Galaxie d’Andromède', '2026-12-10T01:30'), obs('3', 'Jupiter', '2026-12-10T21:00'),
    ]);
    expect(s.observations).toBe(3);
    expect(s.objets).toBe(2);
    expect(s.nuits).toBe(2);
    expect([...s.messier]).toEqual([31]);
    expect(s.derniere).toBe('2026-12-10T21:00');
  });
  it('donne les badges d’activité', () => {
    const b = badgesActivite(Array.from({ length: 10 }, (_, i) => obs(String(i), `M${i + 1}`, `2026-12-0${(i % 5) + 1}T22:00`)), [photo('p')]);
    const gagne = (id: string) => b.find((x) => x.id === id)!.gagne;
    expect(gagne('premiere')).toBe(true);
    expect(gagne('nuits5')).toBe(true);
    expect(gagne('messier10')).toBe(true);
    expect(gagne('messier55')).toBe(false);
    expect(gagne('photo')).toBe(true);
  });
});

describe('fiches du club', () => {
  it('la fiche exportée ne contient que les observations partagées', () => {
    const f = creerFiche(profil('a', 'Alice'), { faites: { l1: '2026-12-01' }, quiz: {} }, [obs('1', 'M42', '2026-12-01T22:00'), obs('2', 'M45', '2026-12-01T22:10', false)], [photo('p')]);
    expect(f.observations.map((o) => o.id)).toEqual(['1']);
    expect(lireFiche(JSON.parse(JSON.stringify(f))).observations).toHaveLength(1);
  });
  it('refuse un fichier qui n’est pas une fiche', () => {
    expect(() => lireFiche({ format: 'autre' })).toThrow();
    expect(() => lireFiche({ format: 'clubastro-fiche', profil: { id: 'x', pseudo: '  ' } })).toThrow();
  });
  it('force l’auteur, borne les notes et écarte les images douteuses', () => {
    const f = lireFiche({
      format: 'clubastro-fiche', profil: profil('b', 'Bruno'), progression: { faites: { l1: 'x' }, quiz: { l1: 7 } },
      observations: [{ ...obs('1', 'M1', '2026-01-01T20:00', true, 'quelquun-dautre'), ciel: 99 }],
      photos: [photo('ok', 'z'), { ...photo('ko'), image: 'javascript:alert(1)' }],
    });
    expect(f.observations[0].auteur).toBe('b');
    expect(f.observations[0].auteurPseudo).toBe('Bruno');
    expect(f.observations[0].ciel).toBe(5);
    expect(f.progression.quiz.l1).toBe(1);
    expect(f.photos.map((p) => p.id)).toEqual(['ok']);
    expect(f.photos[0].auteur).toBe('b');
  });
  it('une nouvelle fiche remplace ce que l’on savait du membre', () => {
    const p = profil('a', 'Alice');
    let club = fusionnerFiche(CLUB_VIDE, { ...creerFiche(p, { faites: {}, quiz: {} }, [obs('1', 'M42', 'x'), obs('2', 'M45', 'y')], []), exporte: '2026-12-01T00:00:00Z' });
    club = fusionnerFiche(club, { ...creerFiche({ ...p, maj: 2 }, { faites: {}, quiz: {} }, [obs('2', 'M45', 'y')], [photo('p')]), exporte: '2026-12-02T00:00:00Z' });
    club = fusionnerFiche(club, creerFiche(profil('b', 'Bruno'), { faites: {}, quiz: {} }, [obs('3', 'M1', 'z', true, 'b')], []));
    expect(club.observations.map((o) => o.id).sort()).toEqual(['2', '3']);
    expect(club.photos).toHaveLength(1);
    expect(Object.keys(club.membres).sort()).toEqual(['a', 'b']);
  });
  it('une fiche plus ancienne ne remplace pas une plus récente', () => {
    const p = profil('a', 'Alice', 5);
    const recente = fusionnerFiche(CLUB_VIDE, { ...creerFiche(p, { faites: {}, quiz: {} }, [obs('1', 'M42', 'x')], []), exporte: '2026-12-05T00:00:00Z' });
    const vieille = fusionnerFiche(recente, { ...creerFiche({ ...p, maj: 1 }, { faites: {}, quiz: {} }, [], []), exporte: '2026-11-01T00:00:00Z' });
    expect(vieille.observations).toHaveLength(1);
  });
  it('le pack du club se relit en autant de fiches que de membres', () => {
    let club = fusionnerFiche(CLUB_VIDE, creerFiche(profil('a', 'Alice'), { faites: {}, quiz: {} }, [obs('1', 'M42', 'x')], [photo('p')]));
    club = fusionnerFiche(club, creerFiche(profil('b', 'Bruno'), { faites: {}, quiz: {} }, [obs('2', 'M1', 'y', true, 'b')], []));
    const fiches = lireFichier(JSON.parse(JSON.stringify(creerPack(club))));
    expect(fiches.map((f) => f.profil.pseudo).sort()).toEqual(['Alice', 'Bruno']);
    expect(fiches.find((f) => f.profil.id === 'a')!.photos).toHaveLength(1);
  });
});

describe('utilitaires', () => {
  it('nom de fichier sans accents ni espaces', () => {
    expect(nomFichier('fiche-club-astro', 'Jean-Hélène Dupré', new Date(2026, 11, 10))).toBe('fiche-club-astro-jean-helene-dupre-2026-12-10.json');
  });
  it('réduit une image en gardant ses proportions', () => {
    expect(tailleReduite(6000, 4000, 1600)).toEqual([1600, 1067]);
    expect(tailleReduite(800, 600, 1600)).toEqual([800, 600]);
  });
});
