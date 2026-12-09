// Planificateur de soirée d'observation : chronologie de la nuit, météo,
// sélection d'objets du soir par niveau et conseil de matériel du club.
import * as A from 'astronomy-engine';
import { observateur, matriceEqjHor, mul, azAltDeVec, type Lieu, type Nuit } from './astro';
import type { Dso, Famille } from './dso';
import type { Instrument, Camera } from './materiel';

// ---------------------------------------------------------------- Le club

export const LIEU_CLUB: Lieu = { lat: 50.75, lon: 1.70, alt: 50, nom: 'Club Astro Littoral (Pernes-lès-Boulogne)' };

/** Parc d'instruments et de caméras du club (caméras : données constructeur). */
export const INSTRUMENTS_CLUB: Instrument[] = [
  { id: 'club-107', nom: 'Lunette 107/700', type: 'telescope', diametre: 107, focale: 700 },
  { id: 'club-150', nom: 'Newton 150/750', type: 'telescope', diametre: 150, focale: 750 },
  { id: 'club-200', nom: 'Newton 200/800', type: 'telescope', diametre: 200, focale: 800 },
  { id: 'club-250', nom: 'Télescope 250/1200', type: 'telescope', diametre: 250, focale: 1200 },
  { id: 'club-600', nom: 'Télescope 600 mm f/3,8', type: 'telescope', diametre: 600, focale: 2280 },
];
export const CAMERAS_CLUB: Camera[] = [
  { id: 'club-2600', nom: 'ZWO ASI2600MC Pro', largeur: 23.5, hauteur: 15.7, pixel: 3.76 },
  { id: 'club-585', nom: 'ZWO ASI585MC', largeur: 11.2, hauteur: 6.3, pixel: 2.9 },
  { id: 'club-uranus', nom: 'Player One Uranus-C Pro', largeur: 11.2, hauteur: 6.3, pixel: 2.9 },
  { id: 'club-305', nom: 'SVBony SV305 Pro (planétaire)', largeur: 5.6, hauteur: 3.2, pixel: 2.9 },
];

// ---------------------------------------------------------------- Chronologie de la nuit

export type EtatCiel = 'jour' | 'civil' | 'nautique' | 'astro' | 'noire' | 'lune';

export interface Tranche { t: Date; soleil: number; lune: number; etat: EtatCiel }

/** Hauteur géométrique (sans réfraction), comme les définitions des crépuscules. */
const hauteurCorps = (b: A.Body, t: Date, obs: A.Observer) => {
  const eq = A.Equator(b, t, obs, true, true);
  return A.Horizon(t, obs, eq.ra, eq.dec).altitude;
};

/** État du ciel toutes les `pas` minutes entre deux instants. */
export function chronologie(debut: Date, fin: Date, lieu: Lieu, pas = 10): Tranche[] {
  const obs = observateur(lieu);
  const milieu = new Date((debut.getTime() + fin.getTime()) / 2);
  const phase = A.Illumination(A.Body.Moon, milieu).phase_fraction;
  const res: Tranche[] = [];
  for (let ms = debut.getTime(); ms <= fin.getTime(); ms += pas * 60e3) {
    const t = new Date(ms);
    const soleil = hauteurCorps(A.Body.Sun, t, obs);
    const lune = hauteurCorps(A.Body.Moon, t, obs);
    const etat: EtatCiel = soleil > -0.833 ? 'jour' : soleil > -6 ? 'civil' : soleil > -12 ? 'nautique'
      : soleil > -18 ? 'astro' : lune > 0 && phase > 0.08 ? 'lune' : 'noire';
    res.push({ t, soleil, lune, etat });
  }
  return res;
}

export interface Fenetre { debut: Date; fin: Date; minutes: number }

/** Intervalles continus où l'état du ciel est dans `etats`. */
export function fenetres(tr: Tranche[], etats: EtatCiel[], pas = 10): Fenetre[] {
  const res: Fenetre[] = [];
  let cur: Fenetre | null = null;
  for (const x of tr) {
    if (etats.includes(x.etat)) {
      if (!cur) { cur = { debut: x.t, fin: x.t, minutes: 0 }; res.push(cur); }
      cur.fin = x.t;
      cur.minutes = (cur.fin.getTime() - cur.debut.getTime()) / 60e3 + pas;
    } else cur = null;
  }
  return res;
}

/** Bornes de la soirée : coucher du Soleil → lever, avec repli si absent. */
export function bornesNuit(n: Nuit, date: Date): [Date, Date] {
  const debut = n.coucherSoleil ?? new Date(date.getTime() - 6 * 3600e3);
  const fin = n.leverSoleil ?? new Date(debut.getTime() + 14 * 3600e3);
  return [debut, fin];
}

// ---------------------------------------------------------------- Météo (Open-Meteo, sans clé)

export interface HeureMeteo {
  t: Date; nuages: number; bas: number; moyens: number; hauts: number;
  humidite: number; rosee: number; temp: number; vent: number; rafales: number;
}

const CHAMPS = 'cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,relative_humidity_2m,dew_point_2m,temperature_2m,wind_speed_10m,wind_gusts_10m';

export function urlMeteo(lieu: Lieu): string {
  return `https://api.open-meteo.com/v1/forecast?latitude=${lieu.lat.toFixed(3)}&longitude=${lieu.lon.toFixed(3)}`
    + `&hourly=${CHAMPS}&timeformat=unixtime&timezone=UTC&forecast_days=7&wind_speed_unit=kmh`;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function lireMeteo(json: any): HeureMeteo[] {
  const h = json?.hourly;
  if (!h || !Array.isArray(h.time)) throw new Error('Réponse météo inattendue');
  return h.time.map((s: number, i: number) => ({
    t: new Date(s * 1000), nuages: h.cloud_cover[i] ?? 100, bas: h.cloud_cover_low[i] ?? 0,
    moyens: h.cloud_cover_mid[i] ?? 0, hauts: h.cloud_cover_high[i] ?? 0, humidite: h.relative_humidity_2m[i] ?? 0,
    rosee: h.dew_point_2m[i] ?? 0, temp: h.temperature_2m[i] ?? 0, vent: h.wind_speed_10m[i] ?? 0, rafales: h.wind_gusts_10m[i] ?? 0,
  }));
}

/** Prévisions, gardées 1 h en mémoire locale (et servies hors connexion). */
export async function chargerMeteo(lieu: Lieu): Promise<{ heures: HeureMeteo[]; recu: Date; hors: boolean }> {
  const cle = `meteo:${lieu.lat.toFixed(2)},${lieu.lon.toFixed(2)}`;
  let cache: { recu: number; json: unknown } | null = null;
  try { cache = JSON.parse(localStorage.getItem(cle) ?? 'null'); } catch { cache = null; }
  if (cache && Date.now() - cache.recu < 3600e3) return { heures: lireMeteo(cache.json), recu: new Date(cache.recu), hors: false };
  try {
    const r = await fetch(urlMeteo(lieu));
    if (!r.ok) throw new Error(String(r.status));
    const json = await r.json();
    const heures = lireMeteo(json);
    try { localStorage.setItem(cle, JSON.stringify({ recu: Date.now(), json })); } catch { /* plein */ }
    return { heures, recu: new Date(), hors: false };
  } catch (e) {
    if (cache) return { heures: lireMeteo(cache.json), recu: new Date(cache.recu), hors: true };
    throw e;
  }
}

/** Qualité d'une heure pour l'observation, de 0 (bouché) à 100 (parfait). */
export function noteHeure(h: HeureMeteo): number {
  // Les nuages bas et moyens gênent plus que les voiles d'altitude.
  const couvert = Math.min(100, Math.max(h.nuages * 0.6 + Math.max(h.bas, h.moyens) * 0.4, h.bas, h.moyens * 0.9, h.hauts * 0.6));
  let n = 100 - couvert;
  if (h.humidite > 90) n -= 10;
  if (h.rafales > 45) n -= 20; else if (h.rafales > 30) n -= 10;
  return Math.max(0, Math.min(100, Math.round(n)));
}

export interface Verdict { note: number; titre: string; classe: 'bon' | 'moyen' | 'mauvais'; buee: boolean; vent: number }

/** Verdict pour les heures de nuit (Soleil sous −12°) de la soirée. */
export function verdictNuit(heures: HeureMeteo[], debut: Date, fin: Date): Verdict | null {
  const h = heures.filter((x) => x.t >= debut && x.t <= fin);
  if (!h.length) return null;
  const notes = h.map(noteHeure);
  // On regarde surtout les meilleures heures : une soirée avec 3 h dégagées vaut le déplacement.
  const tri = [...notes].sort((a, b) => b - a);
  const top = tri.slice(0, Math.max(3, Math.ceil(tri.length / 3)));
  const note = Math.round(top.reduce((s, x) => s + x, 0) / top.length);
  const buee = h.some((x) => x.temp - x.rosee < 2);
  const vent = Math.max(...h.map((x) => x.rafales));
  const [titre, classe] = note >= 70 ? ['Belle nuit en vue', 'bon'] : note >= 40 ? ['Éclaircies possibles', 'moyen'] : ['Ciel couvert, soirée compromise', 'mauvais'];
  return { note, titre, classe: classe as Verdict['classe'], buee, vent };
}

// ---------------------------------------------------------------- Sélection d'objets

export type Niveau = 'debutant' | 'confirme' | 'astrophoto';
export const NOMS_NIVEAUX: Record<Niveau, string> = { debutant: 'Débutant', confirme: 'Confirmé', astrophoto: 'Astrophoto' };

interface Choix { id: string; n: Niveau[]; taille?: number; note: string }

/** Les incontournables du ciel, par niveau (taille en minutes d'arc si le catalogue est incomplet). */
export const SELECTION: Choix[] = [
  { id: 'M 45', n: ['debutant', 'astrophoto'], note: 'Les Pléiades : superbes aux jumelles ou au plus petit grossissement. En photo, voiles bleus de poussière.' },
  { id: 'M 42', n: ['debutant', 'confirme', 'astrophoto'], note: 'La grande nébuleuse d’Orion, la plus spectaculaire de l’hiver. Cherchez le Trapèze au centre.' },
  { id: 'M 31', n: ['debutant', 'astrophoto'], taille: 190, note: 'La galaxie d’Andromède, à 2,5 millions d’années-lumière. Faible grossissement obligatoire.' },
  { id: 'NGC 869', n: ['debutant', 'astrophoto'], taille: 60, note: 'Le double amas de Persée : deux écrins d’étoiles dans le même champ.' },
  { id: 'M 44', n: ['debutant'], note: 'La Crèche, grand amas du Cancer, idéal aux jumelles et à la lunette.' },
  { id: 'M 13', n: ['debutant', 'confirme', 'astrophoto'], note: 'Le grand amas d’Hercule : des centaines de milliers d’étoiles se résolvent au 250 et au 600.' },
  { id: 'M 57', n: ['debutant', 'confirme'], note: 'L’anneau de la Lyre : un petit beignet de fumée, grossir au moins 100 fois.' },
  { id: 'M 27', n: ['debutant', 'confirme', 'astrophoto'], note: 'Dumbbell, la nébuleuse planétaire en forme de pomme trognon.' },
  { id: 'M 81', n: ['debutant', 'confirme', 'astrophoto'], note: 'Le couple M81 et M82 dans la Grande Ourse, deux galaxies dans le même champ.' },
  { id: 'M 82', n: ['confirme', 'astrophoto'], note: 'La galaxie du Cigare, en pleine flambée de formation d’étoiles.' },
  { id: 'M 35', n: ['debutant'], note: 'Bel amas ouvert des Gémeaux, avec le petit NGC 2158 à côté.' },
  { id: 'M 36', n: ['debutant'], note: 'Trio d’amas du Cocher avec M37 et M38, à balayer au chercheur.' },
  { id: 'M 37', n: ['debutant', 'confirme'], note: 'Le plus riche des trois amas du Cocher, une poussière d’étoiles.' },
  { id: 'M 11', n: ['debutant'], note: 'L’amas du Canard sauvage, très dense, dans l’Écu de Sobieski.' },
  { id: 'M 8', n: ['debutant', 'astrophoto'], note: 'La Lagune, basse sur l’horizon sud depuis le littoral : à viser au plus haut.' },
  { id: 'M 22', n: ['debutant'], note: 'Gros amas globulaire du Sagittaire, bas mais lumineux.' },
  { id: 'M 92', n: ['confirme'], note: 'L’autre globulaire d’Hercule, souvent oublié et pourtant magnifique.' },
  { id: 'M 3', n: ['confirme'], note: 'Globulaire brillant des Chiens de chasse, se résout au 250.' },
  { id: 'M 5', n: ['confirme'], note: 'Un des plus beaux globulaires du ciel, dans le Serpent.' },
  { id: 'M 15', n: ['confirme'], note: 'Globulaire de Pégase au cœur très concentré.' },
  { id: 'M 2', n: ['confirme'], note: 'Globulaire du Verseau, riche et rond.' },
  { id: 'M 51', n: ['confirme', 'astrophoto'], note: 'Les Chiens de chasse : la galaxie du Tourbillon et sa compagne. Les bras se devinent au 600.' },
  { id: 'M 101', n: ['confirme', 'astrophoto'], note: 'Galaxie du Moulinet, grande et diffuse : il faut un ciel sans Lune.' },
  { id: 'M 33', n: ['confirme', 'astrophoto'], note: 'La galaxie du Triangle, très étendue et pâle. Faible grossissement.' },
  { id: 'M 1', n: ['confirme', 'astrophoto'], note: 'La nébuleuse du Crabe, reste de la supernova de 1054.' },
  { id: 'M 97', n: ['confirme'], note: 'La nébuleuse du Hibou : deux yeux sombres avec un filtre OIII.' },
  { id: 'M 64', n: ['confirme'], note: 'Galaxie de l’Œil noir, sa bande de poussière se voit au 250.' },
  { id: 'M 104', n: ['confirme', 'astrophoto'], note: 'Le Sombrero, basse depuis chez nous mais inoubliable.' },
  { id: 'M 65', n: ['confirme', 'astrophoto'], taille: 40, note: 'Le triplet du Lion (M65, M66, NGC 3628) dans un même champ.' },
  { id: 'M 106', n: ['confirme', 'astrophoto'], note: 'Grande spirale des Chiens de chasse au noyau actif.' },
  { id: 'M 78', n: ['confirme', 'astrophoto'], note: 'Nébuleuse par réflexion d’Orion, comme une comète figée.' },
  { id: 'M 20', n: ['confirme', 'astrophoto'], note: 'La Trifide, rouge et bleue en photo, découpée de bandes sombres.' },
  { id: 'M 16', n: ['astrophoto'], note: 'La nébuleuse de l’Aigle et ses Piliers de la création.' },
  { id: 'M 17', n: ['confirme', 'astrophoto'], note: 'Le Cygne (ou Oméga) du Sagittaire, très lumineuse au filtre UHC.' },
  { id: 'M 103', n: ['debutant'], note: 'Petit amas de Cassiopée en forme de flèche.' },
  { id: 'NGC 457', n: ['debutant'], note: 'L’amas E.T. (ou de la Chouette) : deux yeux brillants et des bras écartés.' },
  { id: 'NGC 7662', n: ['confirme'], note: 'La Boule de neige bleue, planétaire qui tient bien le fort grossissement.' },
  { id: 'NGC 6543', n: ['confirme'], note: 'L’Œil de chat, planétaire turquoise près du pôle de l’écliptique.' },
  { id: 'NGC 2392', n: ['confirme'], note: 'La nébuleuse de l’Esquimau, un visage dans une capuche.' },
  { id: 'NGC 891', n: ['confirme', 'astrophoto'], note: 'Galaxie vue par la tranche, son disque de poussière est un défi pour le 600.' },
  { id: 'NGC 4565', n: ['confirme', 'astrophoto'], taille: 16, note: 'La galaxie de l’Aiguille, une fine lame de lumière.' },
  { id: 'NGC 7000', n: ['astrophoto'], note: 'North America : immense, à faire à la courte focale ou au filtre Hα.' },
  { id: 'IC 5070', n: ['astrophoto'], note: 'Le Pélican, voisin de North America, riche en piliers sombres.' },
  { id: 'NGC 6960', n: ['astrophoto'], note: 'Les Dentelles du Cygne, filaments d’une supernova vieille de 10 000 ans.' },
  { id: 'NGC 6992', n: ['confirme', 'astrophoto'], note: 'Les Dentelles est, magnifiques en visuel avec un filtre OIII.' },
  { id: 'IC 1396', n: ['astrophoto'], taille: 170, note: 'La Trompe d’éléphant dans Céphée, grande nébuleuse à poser longtemps.' },
  { id: 'IC 1805', n: ['astrophoto'], taille: 150, note: 'La nébuleuse du Cœur, avec sa voisine l’Âme (IC 1848).' },
  { id: 'IC 1848', n: ['astrophoto'], taille: 150, note: 'La nébuleuse de l’Âme, ou du Fœtus.' },
  { id: 'NGC 281', n: ['astrophoto'], note: 'La nébuleuse Pacman, cible idéale pour une caméra couleur et un filtre duo-bande.' },
  { id: 'NGC 7635', n: ['astrophoto'], note: 'La nébuleuse de la Bulle, une bulle soufflée par une étoile géante.' },
  { id: 'NGC 2237', n: ['astrophoto'], taille: 80, note: 'La Rosette, grande fleur rouge de la Licorne.' },
  { id: 'NGC 2264', n: ['astrophoto'], taille: 60, note: 'L’amas de l’Arbre de Noël et la nébuleuse du Cône.' },
  { id: 'IC 434', n: ['astrophoto'], note: 'La Tête de Cheval et la Flamme : le classique de l’hiver.' },
  { id: 'IC 405', n: ['astrophoto'], note: 'La nébuleuse de l’Étoile flamboyante dans le Cocher.' },
  { id: 'NGC 1499', n: ['astrophoto'], note: 'La nébuleuse California, très grande et faible : courte focale et Hα.' },
];

export interface Recommande {
  dso: Dso; index: number; choix: Choix; taille: number;
  hMax: number; tMax: Date; azMax: number; minutes: number; score: number;
}

const sensibleLune = (f: Famille) => !['oc', 'gc', 'pn'].includes(f);

/** Trouve l'objet du catalogue par sa désignation (M 42, NGC 7000, IC 434…). */
export function indexerSelection(objets: Dso[]): Map<string, number> {
  const voulu = new Set(SELECTION.map((c) => c.id));
  const m = new Map<string, number>();
  objets.forEach((o, i) => { for (const [, d] of o.ids) if (voulu.has(d) && !m.has(d)) m.set(d, i); });
  return m;
}

/**
 * Objets recommandés pour la soirée : on suit leur hauteur toute la nuit
 * (Soleil sous −12°) et on compte le temps passé au-dessus de 30°, en
 * comptant à moitié les moments où la Lune gêne les objets diffus.
 */
export function objetsDuSoir(objets: Dso[], index: Map<string, number>, tr: Tranche[], lieu: Lieu, niveau?: Niveau, pas = 10): Recommande[] {
  const nuit = tr.filter((x) => x.soleil < -12);
  const echant = nuit.filter((_, i) => i % 2 === 0); // toutes les 20 min
  const mats = echant.map((x) => matriceEqjHor(x.t, lieu));
  const res: Recommande[] = [];
  for (const choix of SELECTION) {
    const i = index.get(choix.id);
    if (i === undefined) continue;
    const o = objets[i];
    let hMax = -90, tMax = echant[0]?.t ?? new Date(), azMax = 0, minutes = 0, score = 0;
    echant.forEach((x, k) => {
      const { az, alt } = azAltDeVec(mul(mats[k], o.v));
      if (alt > hMax) { hMax = alt; tMax = x.t; azMax = az; }
      if (alt >= 30) {
        minutes += pas * 2;
        score += pas * 2 * (x.etat === 'lune' && sensibleLune(o.famille) ? 0.5 : x.etat === 'noire' || x.etat === 'lune' ? 1 : 0.6);
      }
    });
    if (hMax < 20) continue;
    if (minutes === 0) score = hMax; // bas toute la nuit : en fin de liste
    // En visuel, les objets brillants passent devant : ce sont eux qui émerveillent.
    if (niveau && niveau !== 'astrophoto' && o.mag < 99) score *= Math.min(1.4, Math.max(0.7, 1 + (7 - o.mag) * 0.08));
    if (niveau && !choix.n.includes(niveau)) continue;
    res.push({ dso: o, index: i, choix, taille: choix.taille ?? o.maj, hMax, tMax, azMax, minutes, score });
  }
  return res.sort((a, b) => b.score - a.score || b.hMax - a.hMax);
}

// ---------------------------------------------------------------- Conseil de matériel

/** Instrument du club pour le visuel : le plus grand diamètre dont le champ (oculaire 32 mm, 52°) contient deux fois l'objet. */
export function conseilVisuel(taille: number, instruments = INSTRUMENTS_CLUB): { ins: Instrument; G: number; note?: string } {
  const champ = (i: Instrument) => (52 * 32) / i.focale * 60; // minutes d'arc
  const ok = instruments.filter((i) => champ(i) >= 2 * Math.max(taille, 1));
  if (ok.length) {
    const ins = ok.reduce((a, b) => (b.diametre > a.diametre ? b : a));
    return { ins, G: Math.round(ins.focale / 32) };
  }
  const ins = instruments.reduce((a, b) => (b.focale < a.focale ? b : a));
  return { ins, G: Math.round(ins.focale / 32), note: 'objet très étendu, idéal aussi aux jumelles' };
}

export interface ConseilPhoto { ins: Instrument; cam: Camera; remplissage: number; champ: [number, number]; echantillonnage: number; mosaique: boolean }

/** Couple instrument + caméra du club qui cadre l'objet au mieux (≈ 65 % de la largeur). */
export function conseilPhoto(taille: number, instruments = INSTRUMENTS_CLUB, cameras = CAMERAS_CLUB): ConseilPhoto | null {
  const ang = (mm: number, F: number) => (2 * Math.atan(mm / (2 * F)) * 180) / Math.PI * 60;
  let best: ConseilPhoto | null = null, bestEcart = Infinity;
  for (const ins of instruments) for (const cam of cameras) {
    if (cam.largeur < 8) continue; // capteur planétaire
    const champ: [number, number] = [ang(cam.largeur, ins.focale), ang(cam.hauteur, ins.focale)];
    const remplissage = Math.max(taille, 1) / champ[0];
    const ecart = Math.abs(Math.log(remplissage / 0.65)) + (remplissage > 0.95 ? 3 : 0);
    if (ecart < bestEcart) {
      bestEcart = ecart;
      best = { ins, cam, remplissage, champ, echantillonnage: (206.265 * cam.pixel) / ins.focale, mosaique: remplissage > 0.95 };
    }
  }
  return best;
}
