import { describe, expect, it } from 'vitest';
import * as A from 'astronomy-engine';
import {
  matriceCiel, appliquer, appliquerT, azAltScene, sceneAzAlt, vecRaDec, raDecDeVec, baseTangente, ecart, uvCielEntier,
  magLimiteCiel, magLimite, masseAir, corpsDuCiel, etapesVisibles, champPourObjet, interpAz, urlImage,
} from '../src/planetarium/calc';

const lieu = { lat: 50.6862, lon: 1.6862, alt: 100, nom: 'test' };
const date = new Date('2026-12-10T21:00:00Z');

describe('repères du planétarium', () => {
  it('place Véga comme astronomy-engine (hauteur, azimut)', () => {
    const ra = 279.2347, dec = 38.7837;
    const m = matriceCiel(date, lieu);
    const { az, alt } = azAltScene(appliquer(m, vecRaDec(ra, dec)));
    // Référence : coordonnées de la date puis Horizon sans réfraction
    const obs = new A.Observer(lieu.lat, lieu.lon, lieu.alt);
    A.DefineStar(A.Body.Star1, ra / 15, dec, 25);
    const eq = A.Equator(A.Body.Star1, date, obs, true, false);
    const h = A.Horizon(date, obs, eq.ra, eq.dec);
    expect(alt).toBeCloseTo(h.altitude, 1);
    expect(az).toBeCloseTo(h.azimuth, 1);
  });

  it('la caméra par défaut (-z) regarde le nord, x vers l’est, y au zénith', () => {
    expect(azAltScene([0, 0, -1])).toEqual({ az: 0, alt: 0 });
    expect(azAltScene([1, 0, 0]).az).toBeCloseTo(90);
    expect(azAltScene([0, 1, 0]).alt).toBeCloseTo(90);
    const v = sceneAzAlt(123, 34);
    const r = azAltScene(v);
    expect(r.az).toBeCloseTo(123); expect(r.alt).toBeCloseTo(34);
  });

  it('la transposée ramène la scène en J2000', () => {
    const m = matriceCiel(date, lieu);
    const v = vecRaDec(83.8, -5.4);
    const w = appliquerT(m, appliquer(m, v));
    expect(ecart(v, w)).toBeLessThan(1e-5);
    const { ra, dec } = raDecDeVec(w);
    expect(ra).toBeCloseTo(83.8); expect(dec).toBeCloseTo(-5.4);
  });

  it('le pôle nord céleste est à la hauteur de la latitude, plein nord', () => {
    const m = matriceCiel(date, lieu);
    const { az, alt } = azAltScene(appliquer(m, [0, 0, 1]));
    expect(alt).toBeCloseTo(lieu.lat, 0);
    expect(Math.min(az, 360 - az)).toBeLessThan(1);
  });

  it('la base tangente est orthonormée, est vers les ascensions droites croissantes', () => {
    const { c, est, nord } = baseTangente(210, 54);
    const d = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    expect(d(c, est)).toBeCloseTo(0); expect(d(c, nord)).toBeCloseTo(0); expect(d(est, nord)).toBeCloseTo(0);
    const plus = raDecDeVec([c[0] + est[0] * 1e-3, c[1] + est[1] * 1e-3, c[2] + est[2] * 1e-3]);
    expect(plus.ra).toBeGreaterThan(210);
    const haut = raDecDeVec([c[0] + nord[0] * 1e-3, c[1] + nord[1] * 1e-3, c[2] + nord[2] * 1e-3]);
    expect(haut.dec).toBeGreaterThan(54);
  });

  it('carte du ciel entier : ra 0 au centre, est à gauche, nord en haut', () => {
    expect(uvCielEntier(0, 0)).toEqual([0.5, 0.5]);
    expect(uvCielEntier(90, 0)[0]).toBeCloseTo(0.25);
    expect(uvCielEntier(270, 0)[0]).toBeCloseTo(0.75);
    expect(uvCielEntier(0, 90)[1]).toBeCloseTo(1);
  });
});

describe('éclat du ciel', () => {
  it('la magnitude limite monte avec la nuit et le zoom', () => {
    expect(magLimiteCiel(10)).toBeLessThan(0);
    expect(magLimiteCiel(-6)).toBeCloseTo(2);
    expect(magLimiteCiel(-25)).toBeCloseTo(6.3);
    expect(magLimite(60, -25, 0, 0)).toBeCloseTo(6.3);
    expect(magLimite(1, -25, 0, 0)).toBeGreaterThan(10);
    expect(magLimite(60, -25, 0, 2)).toBeLessThan(5);
  });
  it('la masse d’air vaut 1 au zénith et ~38 à l’horizon', () => {
    expect(masseAir(90)).toBeCloseTo(1, 2);
    expect(masseAir(0)).toBeGreaterThan(30);
  });
});

describe('système solaire', () => {
  const corps = corpsDuCiel(date, lieu);
  it('donne les 9 astres avec des tailles apparentes plausibles', () => {
    expect(corps.map((c) => c.id)).toEqual(['soleil', 'lune', 'mercure', 'venus', 'mars', 'jupiter', 'saturne', 'uranus', 'neptune']);
    const deg = (r: number) => (2 * r * 180) / Math.PI;
    expect(deg(corps[0].rayon)).toBeGreaterThan(0.52); expect(deg(corps[0].rayon)).toBeLessThan(0.55);
    expect(deg(corps[1].rayon)).toBeGreaterThan(0.48); expect(deg(corps[1].rayon)).toBeLessThan(0.58);
    expect(deg(corps[5].rayon) * 3600).toBeGreaterThan(30); expect(deg(corps[5].rayon) * 3600).toBeLessThan(51);
  });
  it('la Lune tourne sa face visible vers la Terre', () => {
    const l = corps[1];
    const versTerre = [-l.v[0], -l.v[1], -l.v[2]];
    const d = l.meridien[0] * versTerre[0] + l.meridien[1] * versTerre[1] + l.meridien[2] * versTerre[2];
    expect(d).toBeGreaterThan(0.97);
  });
  it('la direction du Soleil depuis la Lune donne la bonne phase', () => {
    const l = corps[1];
    const versTerre = [-l.v[0], -l.v[1], -l.v[2]];
    const cosI = l.versSoleil[0] * versTerre[0] + l.versSoleil[1] * versTerre[1] + l.versSoleil[2] * versTerre[2];
    expect((1 + cosI) / 2).toBeCloseTo(l.phase, 1);
  });
});

describe('visite et outils', () => {
  it('ne garde que les étapes assez hautes', () => {
    const m = matriceCiel(date, lieu);
    const etapes = [
      { id: 'pole', v: [0, 0, 1] as [number, number, number], priorite: 1 },
      { id: 'sud', v: [0, 0, -1] as [number, number, number], priorite: 0 },
    ];
    expect(etapesVisibles(etapes, m).map((e) => e.id)).toEqual(['pole']);
  });
  it('choisit un champ adapté à l’objet', () => {
    expect(champPourObjet(190)).toBeCloseTo(8.2, 0); // M 31
    expect(champPourObjet(0)).toBeCloseTo(1.2);
    expect(champPourObjet(1)).toBeCloseTo(0.12);
  });
  it('interpole l’azimut par le plus court chemin', () => {
    expect(interpAz(350, 10, 0.5)).toBeCloseTo(0);
    expect(interpAz(10, 350, 0.5)).toBeCloseTo(0);
  });
  it('construit une adresse hips2fits valide', () => {
    const u = new URL(urlImage('CDS/P/DSS2/color', 83.82, -5.39, 1.5, 800));
    expect(u.searchParams.get('hips')).toBe('CDS/P/DSS2/color');
    expect(u.searchParams.get('projection')).toBe('TAN');
    expect(u.searchParams.get('width')).toBe('800');
  });
});
