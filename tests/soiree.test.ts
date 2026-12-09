import { describe, it, expect } from 'vitest';
import { nuit, vecRaDec } from '../src/astro';
import {
  LIEU_CLUB, chronologie, fenetres, bornesNuit, lireMeteo, noteHeure, verdictNuit, indexerSelection, objetsDuSoir,
  conseilVisuel, conseilPhoto, SELECTION, type HeureMeteo,
} from '../src/soiree';
import type { Dso } from '../src/dso';

import * as A from 'astronomy-engine';

// Soir de la nouvelle Lune de décembre 2026 : nuit noire presque toute la nuit
const nl = A.SearchMoonPhase(0, new Date('2026-12-01T00:00:00Z'), 40)!.date;
const date = new Date(Date.UTC(nl.getUTCFullYear(), nl.getUTCMonth(), nl.getUTCDate(), 20));
const n = nuit(date, LIEU_CLUB);
const [debut, fin] = bornesNuit(n, date);
const tr = chronologie(debut, fin, LIEU_CLUB);

describe('chronologie de la nuit', () => {
  it('commence au crépuscule, passe par la nuit noire et finit à l’aube', () => {
    expect(['jour', 'civil']).toContain(tr[0].etat);
    expect(tr[tr.length - 1].etat).toBe('civil');
    expect(tr.some((x) => x.etat === 'noire')).toBe(true);
    const noires = fenetres(tr, ['noire']);
    const total = noires.reduce((s, f) => s + f.minutes, 0);
    expect(total).toBeGreaterThan(11 * 60); // nuit de décembre à 50° N : plus de 11 h de nuit noire
    const astro = (n.debutAstro!.getTime() - n.finAstro!.getTime()) / 60e3;
    expect(total).toBeLessThanOrEqual(astro + 20);
  });
  it('fenêtres : regroupe les tranches consécutives', () => {
    const t = (m: number) => new Date(Date.UTC(2026, 0, 1, 0, m));
    const f = fenetres([
      { t: t(0), soleil: -20, lune: -5, etat: 'noire' }, { t: t(10), soleil: -20, lune: -5, etat: 'noire' },
      { t: t(20), soleil: -20, lune: 5, etat: 'lune' }, { t: t(30), soleil: -20, lune: -5, etat: 'noire' },
    ], ['noire']);
    expect(f).toHaveLength(2);
    expect(f[0].minutes).toBe(20);
    expect(f[1].minutes).toBe(10);
  });
});

describe('météo', () => {
  const h = (nuages: number, bas = 0, autre: Partial<HeureMeteo> = {}): HeureMeteo => ({
    t: new Date(), nuages, bas, moyens: 0, hauts: 0, humidite: 70, rosee: 0, temp: 5, vent: 10, rafales: 15, ...autre,
  });
  it('note un ciel clair haut et un ciel couvert bas', () => {
    expect(noteHeure(h(0))).toBe(100);
    expect(noteHeure(h(100, 100))).toBe(0);
    expect(noteHeure(h(0, 0, { rafales: 50 }))).toBe(80);
  });
  it('lit la réponse Open-Meteo et donne un verdict', () => {
    const t0 = Math.floor(debut.getTime() / 1000);
    const N = 16, arr = (v: number) => Array(N).fill(v);
    const heures = lireMeteo({ hourly: {
      time: Array.from({ length: N }, (_, i) => t0 + i * 3600), cloud_cover: arr(10), cloud_cover_low: arr(0),
      cloud_cover_mid: arr(5), cloud_cover_high: arr(10), relative_humidity_2m: arr(80), dew_point_2m: arr(4),
      temperature_2m: arr(5), wind_speed_10m: arr(10), wind_gusts_10m: arr(20),
    } });
    const v = verdictNuit(heures, debut, fin)!;
    expect(v.classe).toBe('bon');
    expect(v.buee).toBe(true); // 5 °C pour un point de rosée à 4 °C
  });
});

// Le catalogue n'existe qu'après « npm run data » : ces tests sont sautés sinon.
const fichiers = import.meta.glob('../public/data/dso.json', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const texte = Object.values(fichiers)[0];

describe.skipIf(!texte)('sélection du soir', () => {
  const raw = JSON.parse(texte ?? '[]') as
    [number, number, number, Dso['famille'], string, number, number, number, string, string, string][];
  const objets: Dso[] = raw.map(([ra, dec, mag, famille, type, maj, min, pa, ids, nom, morpho]) => {
    const l = ids.split('|').map((x) => x.split(':') as [string, string]);
    return { ra, dec, v: vecRaDec(ra, dec), mag, famille, type, maj, min, pa, ids: l, cats: new Set(l.map((x) => x[0])), nom, morpho };
  });
  const index = indexerSelection(objets);
  it('retrouve tous les objets de la sélection dans le catalogue', () => {
    expect(SELECTION.filter((c) => !index.has(c.id)).map((c) => c.id)).toEqual([]);
  });
  it('propose M42 et les Pléiades en décembre, pas la Lagune', () => {
    const r = objetsDuSoir(objets, index, tr, LIEU_CLUB).map((x) => x.choix.id);
    expect(r).toContain('M 42');
    expect(r).toContain('M 45');
    expect(r).not.toContain('M 8');
  });
});

describe('conseil de matériel du club', () => {
  it('visuel : grand télescope pour les petits objets, courte focale pour les grands', () => {
    expect(conseilVisuel(1.4).ins.diametre).toBe(600); // M57
    expect(conseilVisuel(190).note).toBeDefined(); // M31
    expect(conseilVisuel(110).ins.focale).toBeLessThanOrEqual(750); // Pléiades
  });
  it('photo : cadre M42 et signale la mosaïque pour M31', () => {
    const m42 = conseilPhoto(90)!;
    expect(m42.mosaique).toBe(false);
    expect(m42.remplissage).toBeGreaterThan(0.4);
    expect(conseilPhoto(190)!.mosaique).toBe(true);
    expect(conseilPhoto(5)!.ins.diametre).toBe(600);
  });
});
