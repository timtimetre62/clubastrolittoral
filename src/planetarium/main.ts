// Planétarium 3D du club : le ciel en temps réel depuis le terrain, de l'horizon jusqu'aux
// vraies images des galaxies, pour la soirée d'observation comme pour la projection au local.
import * as THREE from 'three';
import * as A from 'astronomy-engine';
import '../outils/commun';
import { $, esc, lire, ecrire, lieuCourant, entete, NOMS_FR, basculerNuit as basculerNuitCommun } from '../outils/commun';
import { chargerDonnees, type DonneesCiel } from '../data';
import { chargerDso, visibleAuZoom, accepte, FILTRE_DEFAUT, NOMS_FAMILLES, COULEURS, designation, type Dso } from '../dso';
import { evenements, evenementsFixe, constellationDe, type Vec3, type Mat3 } from '../astro';
import {
  DEG, matriceCiel, appliquer, appliquerT, azAltScene, sceneAzAlt, raDecDeVec, ecart, corpsDuCiel, magLimite, perteLune,
  masseAir, urlImage, urlCielEntier, RELEVES, champPourObjet, etapesVisibles, lisse, interpAz, type CorpsCiel, type Etape,
} from './calc';
import {
  creerCouches, remplirEtoiles, remplirConstellations, creerPlanetes, majPlanetes, majCeleste, creerImageCiel, type ImageCiel,
} from './scene';
import { RECITS_DSO, RECITS_ETOILES, RECITS_CORPS, type Recit } from './textes';
import './planetarium.css';

document.body.classList.add('planetarium');
entete('planetarium.html', { toucheN: false }); // la touche N est gérée plus bas avec les autres raccourcis
const lieu = lieuCourant();
const MOUVEMENT = !matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------------------------------------------------------------- Icônes

const ico = (d: string) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICONES = {
  cons: ico('<path d="M4 18l5-7 5 3 6-9"/><circle cx="4" cy="18" r="1.6" fill="currentColor"/><circle cx="9" cy="11" r="1.6" fill="currentColor"/><circle cx="14" cy="14" r="1.6" fill="currentColor"/><circle cx="20" cy="5" r="1.6" fill="currentColor"/>'),
  noms: ico('<path d="M4 7V5h16v2M12 5v14M9 19h6"/>'),
  eq: ico('<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18M5 7h14M5 17h14"/>'),
  az: ico('<path d="M2 17h20"/><path d="M4 17a8 8 0 0 1 16 0"/><path d="M12 9v8M7 11l2 6M17 11l-2 6"/>'),
  ecl: ico('<circle cx="12" cy="12" r="3"/><path d="M2 15c5-4 15-4 20-6" stroke-dasharray="2 2.5"/>'),
  voie: ico('<path d="M3 17c4-2 6-8 18-10"/><path d="M5 20c5-3 8-8 16-9" opacity=".6"/><circle cx="8" cy="8" r="1" fill="currentColor"/><circle cx="17" cy="16" r="1" fill="currentColor"/>'),
  dso: ico('<ellipse cx="12" cy="12" rx="9" ry="4" transform="rotate(-25 12 12)"/><circle cx="12" cy="12" r="1.8" fill="currentColor"/>'),
  img: ico('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>'),
  sol: ico('<path d="M2 16l5-4 4 3 5-5 6 6v4H2z" fill="currentColor" opacity=".35"/><path d="M2 16l5-4 4 3 5-5 6 6"/>'),
  atmo: ico('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
  nuit: ico('<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>'),
  visite: ico('<circle cx="12" cy="12" r="9"/><path d="M10 8l6 4-6 4z" fill="currentColor"/>'),
  proj: ico('<rect x="2" y="5" width="20" height="12" rx="2"/><path d="M8 21h8M12 17v4"/>'),
  plein: ico('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
  gyro: ico('<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/><path d="M3 8c-1 2-1 6 0 8M21 8c1 2 1 6 0 8"/>'),
  reg: ico('<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>'),
  aide: ico('<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14"/><circle cx="12" cy="17.5" r=".6" fill="currentColor"/>'),
  loupe: ico('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>'),
};

// ---------------------------------------------------------------- État

interface Couches { cons: boolean; noms: boolean; eq: boolean; az: boolean; ecl: boolean; voie: boolean; dso: boolean; img: boolean; sol: boolean; atmo: boolean }
interface Reglages { couches: Couches; pollution: number; releve: string; scint: boolean; taille: number; duree: number }
const REG_DEFAUT: Reglages = {
  couches: { cons: true, noms: true, eq: false, az: false, ecl: false, voie: true, dso: true, img: true, sol: true, atmo: true },
  pollution: 1, releve: 'dss', scint: true, taille: 1, duree: 16,
};
const sauve = lire<Partial<Reglages>>('planetarium', {});
const reg: Reglages = { ...REG_DEFAUT, ...sauve, couches: { ...REG_DEFAUT.couches, ...(sauve.couches ?? {}) } };
const sauver = () => ecrire('planetarium', reg);

type Selection =
  | { type: 'etoile'; i: number }
  | { type: 'dso'; o: Dso }
  | { type: 'corps'; id: string }
  | { type: 'cons'; id: string };

const VITESSES = [-86400, -3600, -600, -60, -10, 0, 1, 10, 60, 600, 3600, 86400];
const etat = {
  t: Date.now(), tempsReel: true, iVitesse: 6,
  az: 180, alt: 28, fov: 75,
  suivi: null as Vec3 | null, // direction J2000 à garder au centre (comme une monture motorisée)
  selection: null as Selection | null,
  nuitRouge: lire<{ on: boolean }>('nuitRouge', { on: false }).on,
  gyro: false, projection: false,
};

// ---------------------------------------------------------------- Interface

const scene = document.createElement('main');
scene.className = 'scene';
scene.innerHTML = `
  <canvas class="gl" aria-label="Ciel en 3D depuis ${esc(lieu.nom ?? 'le terrain du club')}"></canvas>
  <canvas class="etiquettes" aria-hidden="true"></canvas>
  <div class="pl-haut">
    <div class="recherche"><input id="recherche" type="search" placeholder="Chercher : Jupiter, M 31, Véga, Orion…" autocomplete="off" aria-label="Chercher un astre" aria-controls="resultats" aria-expanded="false"/>${ICONES.loupe}<ul id="resultats" class="resultats verre" role="listbox"></ul></div>
    <button id="b-outils" class="verre" aria-expanded="false" aria-controls="pl-outils">${ICONES.reg}<span>Outils</span></button>
    <div class="lieu-badge verre">Depuis <b>${esc(lieu.nom ?? 'le terrain du club')}</b></div>
  </div>
  <div class="etat-image verre" id="etat-image" role="status"></div>
  <div class="conseil verre" id="conseil" role="status"></div>
  <div class="pl-outils verre" id="pl-outils" role="toolbar" aria-label="Affichage">
    <div class="tete-feuille"><b>Affichage et outils</b><button id="b-outils-fermer" aria-label="Fermer les outils">✕</button></div>
    ${[
      ['cons', 'Constellations', 'C'], ['noms', 'Noms', 'L'], ['dso', 'Ciel profond', 'D'], ['img', 'Vraies images au zoom', 'I'],
      ['voie', 'Voie lactée', 'M'], ['eq', 'Grille équatoriale', 'E'], ['az', 'Grille azimutale', 'Z'], ['ecl', 'Écliptique', 'K'],
      ['sol', 'Sol et paysage', 'G'], ['atmo', 'Atmosphère', 'A'],
    ].map(([k, t, kb]) => `<button data-couche="${k}" aria-pressed="false" aria-label="${t}">${ICONES[k as keyof typeof ICONES]}<span class="bulle">${t}<kbd>${kb}</kbd></span></button>`).join('')}
    <hr/>
    <button id="b-visite" aria-label="Visite guidée">${ICONES.visite}<span class="bulle">Visite guidée<kbd>V</kbd></span></button>
    <button id="b-nuit" aria-pressed="false" aria-label="Mode nuit rouge">${ICONES.nuit}<span class="bulle">Mode nuit rouge<kbd>N</kbd></span></button>
    <button id="b-proj" aria-pressed="false" aria-label="Mode projection">${ICONES.proj}<span class="bulle">Mode projection<kbd>P</kbd></span></button>
    <button id="b-plein" aria-label="Plein écran">${ICONES.plein}<span class="bulle">Plein écran<kbd>F</kbd></span></button>
    <button id="b-gyro" aria-pressed="false" aria-label="Pointer le téléphone vers le ciel" hidden>${ICONES.gyro}<span class="bulle">Pointer le ciel</span></button>
    <button id="b-reg" aria-pressed="false" aria-label="Réglages">${ICONES.reg}<span class="bulle">Réglages</span></button>
    <button id="b-aide" aria-label="Aide et raccourcis">${ICONES.aide}<span class="bulle">Aide<kbd>?</kbd></span></button>
  </div>
  <aside class="fiche verre" id="fiche" aria-live="polite"></aside>
  <section class="reglages verre" id="reglages" aria-label="Réglages">
    <h2>Réglages</h2><button class="fermer" id="reg-fermer" aria-label="Fermer les réglages">✕</button>
    <label>Pollution lumineuse <input type="range" id="r-pollution" min="0" max="3" step="0.25"/><small class="note" id="r-pollution-t"></small></label>
    <label>Images du zoom profond <select id="r-releve">${RELEVES.map((r) => `<option value="${r.id}">${esc(r.nom)}</option>`).join('')}</select></label>
    <label>Taille des étoiles <input type="range" id="r-taille" min="0.6" max="2" step="0.1"/></label>
    <label>Durée de chaque étape de la visite <select id="r-duree"><option value="10">10 s</option><option value="16">16 s</option><option value="25">25 s</option><option value="40">40 s</option></select></label>
    <label style="flex-direction:row;align-items:center;gap:10px"><input type="checkbox" id="r-scint"/> Scintillement des étoiles</label>
    <p class="note">Lieu : ${esc(lieu.nom ?? '')} (${lieu.lat.toFixed(3).replace('.', ',')}° N, ${lieu.lon.toFixed(3).replace('.', ',')}° E). Pour le changer, choisissez un autre lieu dans la <a href="carte.html">carte du ciel</a>.</p>
  </section>
  <div class="pl-bas">
    <div class="horloge verre">
      <div class="date" id="date" title="Changer la date et l’heure" role="button" tabindex="0"><b id="heure">--:--</b><small id="jour"></small></div>
      <input type="datetime-local" id="saisie-date" hidden aria-label="Date et heure"/>
      <div class="boutons">
        <button id="t-moins" aria-label="Remonter le temps plus vite">◀◀</button>
        <button id="t-pause" aria-label="Pause ou lecture">⏸</button>
        <button id="t-plus" aria-label="Avancer le temps plus vite">▶▶</button>
        <button id="t-maintenant">Maintenant</button>
      </div>
      <span class="vitesse" id="vitesse">temps réel</span>
    </div>
    <div class="visee verre" id="visee"></div>
  </div>
  <section class="visite verre" id="visite" aria-live="polite"></section>
  <div class="aide" id="aide"><div class="verre">
    <h2>Le planétarium du club</h2>
    <p class="note">Faites glisser pour regarder autour de vous, molette ou pincement pour zoomer. Touchez un astre pour sa fiche. En zoomant sur une galaxie ou une nébuleuse, la vraie photo du ciel apparaît.</p>
    <dl>
      <dt>← → ↑ ↓</dt><dd>Tourner la tête</dd><dt>+ / −</dt><dd>Zoomer, dézoomer</dd>
      <dt>Espace</dt><dd>Pause / reprise du temps</dd><dt>[ ]</dt><dd>Ralentir, accélérer le temps</dd><dt>0</dt><dd>Revenir à maintenant</dd>
      <dt>C L D I M</dt><dd>Constellations, noms, ciel profond, images, Voie lactée</dd>
      <dt>E Z K</dt><dd>Grilles équatoriale et azimutale, écliptique</dd><dt>G A</dt><dd>Sol, atmosphère</dd>
      <dt>N</dt><dd>Mode nuit rouge</dd><dt>P F</dt><dd>Mode projection, plein écran</dd>
      <dt>V</dt><dd>Visite guidée (puis ← → pour changer d’étape)</dd>
      <dt>1 à 8</dt><dd>Regarder vers N, NE, E, SE, S, SO, O, NO</dd><dt>Échap</dt><dd>Fermer, quitter</dd>
    </dl>
    <p class="credits">Étoiles : Hipparcos et Tycho via d3-celestial (BSD). Ciel profond : catalogue de Stellarium (GPL). Positions : astronomy-engine (MIT). Voie lactée : panorama d’Axel Mellinger. Images du zoom : relevés DSS2, Pan-STARRS1, Finkbeiner H-alpha, AllWISE et Gaia, servis par hips2fits (CDS, Strasbourg). Planètes : Solar System Scope (CC BY 4.0). Rendu 3D : three.js (MIT).</p>
    <p><button id="aide-fermer">Fermer</button></p>
  </div></div>
  <div class="chargement" id="chargement">Préparation du ciel…</div>`;
document.body.appendChild(scene);

// Au téléphone, la barre d'outils est repliée : le bouton « Outils » ouvre une feuille en bas de l'écran,
// avec le nom de chaque bouton. Les couches restent ouvertes pour en cocher plusieurs ; les autres actions referment.
const boutonOutils = scene.querySelector<HTMLButtonElement>('#b-outils')!;
const ouvrirOutils = (o: boolean) => { scene.classList.toggle('outils-ouverts', o); boutonOutils.setAttribute('aria-expanded', String(o)); };
boutonOutils.addEventListener('click', () => ouvrirOutils(!scene.classList.contains('outils-ouverts')));
scene.querySelector('#b-outils-fermer')!.addEventListener('click', () => ouvrirOutils(false));
scene.querySelector('#reg-fermer')!.addEventListener('click', () => scene.querySelector<HTMLButtonElement>('#b-reg')!.click());
scene.querySelector('#pl-outils')!.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest('button');
  if (b && !b.dataset.couche && b.id !== 'b-outils-fermer') ouvrirOutils(false);
});
scene.addEventListener('pointerdown', (e) => {
  if (scene.classList.contains('outils-ouverts') && !(e.target as HTMLElement).closest('#pl-outils, #b-outils')) ouvrirOutils(false);
});

const glCanvas = $<HTMLCanvasElement>('canvas.gl', scene);
const lab = $<HTMLCanvasElement>('canvas.etiquettes', scene);
const ctx = lab.getContext('2d')!;

// ---------------------------------------------------------------- Rendu 3D

const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.setClearColor(0x000000, 1);
const camera = new THREE.PerspectiveCamera(60, 1, 0.01, 20);
camera.rotation.order = 'YXZ';
const C = creerCouches();
let W = 1, H = 1, DPR = 1;

function redimensionner() {
  const r = scene.getBoundingClientRect();
  W = Math.max(1, r.width); H = Math.max(1, r.height);
  DPR = Math.min(2, window.devicePixelRatio || 1);
  renderer.setPixelRatio(DPR);
  renderer.setSize(W, H, false);
  lab.width = Math.round(W * DPR); lab.height = Math.round(H * DPR);
  camera.aspect = W / H;
}
new ResizeObserver(redimensionner).observe(scene);
redimensionner();

const FOV_MIN = 0.004, FOV_MAX = 120;
/** Le champ « etat.fov » porte sur la plus petite dimension de l'écran. */
function champVertical(): number {
  const f = Math.min(etat.fov, W >= H ? Math.min(FOV_MAX, (2 * Math.atan(Math.tan(80 * DEG) * H / W)) / DEG) : FOV_MAX);
  return W >= H ? f : (2 * Math.atan(Math.tan((f / 2) * DEG) * H / W)) / DEG;
}
const pxParRad = () => H / (2 * Math.tan((camera.fov / 2) * DEG));
const degParPx = () => camera.fov / H;

// ---------------------------------------------------------------- Données

let D: DonneesCiel;
let DSO: Dso[] = [];
let corps: CorpsCiel[] = [];
let tCorps = 0;
let M: Mat3 = matriceCiel(new Date(), lieu);
const genitifs = new Map<string, string>();
const consParId = new Map<string, DonneesCiel['constellations'][number]>();
const idxHip = new Map<number, number>();

function nomEtoile(i: number): string {
  const hip = D.etoiles.hip[i];
  const n = D.noms[hip];
  if (!n) return `HIP ${hip}`;
  const [propre, bayer, flam, c] = n;
  const des = bayer || flam ? `${bayer || flam} ${genitifs.get(c) ?? c}` : '';
  const fr = propre ? (NOMS_FR[propre] ?? propre) : '';
  return fr || des || `HIP ${hip}`;
}
const nomCourtEtoile = (i: number): string => {
  const n = D.noms[D.etoiles.hip[i]];
  return n?.[0] ? (NOMS_FR[n[0]] ?? n[0]) : '';
};
const vEtoile = (i: number): Vec3 => [D.etoiles.vec[i * 3], D.etoiles.vec[i * 3 + 1], D.etoiles.vec[i * 3 + 2]];

// ---------------------------------------------------------------- Voie lactée (panorama du CDS, gardé en cache pour le terrain)

const MATRICE_GAL = new THREE.Matrix3().set(
  -0.0548755604, -0.8734370902, -0.4838350155,
  0.4941094279, -0.4448296300, 0.7469822445,
  -0.8676661490, -0.1980763734, 0.4559837762,
);
C.voie.uniforms.uMatGal.value = MATRICE_GAL;

async function chargerVoieLactee() {
  const largeur = Math.min(renderer.capabilities.maxTextureSize, matchMedia('(pointer: coarse)').matches ? 2048 : 4096);
  const url = urlCielEntier('CDS/P/Mellinger/color', largeur);
  try {
    let rep: Response | undefined;
    const cache = 'caches' in window ? await caches.open('planetarium-ciel-v1') : null;
    rep = await cache?.match(url);
    if (!rep) {
      rep = await fetch(url, { mode: 'cors' });
      if (!rep.ok) throw new Error(String(rep.status));
      cache?.put(url, rep.clone()).catch(() => {});
    }
    const bmp = await createImageBitmap(await rep.blob(), { imageOrientation: 'flipY' });
    const tex = new THREE.Texture(bmp);
    tex.flipY = false; // déjà retournée par createImageBitmap
    tex.colorSpace = THREE.NoColorSpace;
    tex.wrapS = THREE.RepeatWrapping; tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;
    tex.needsUpdate = true;
    C.voie.uniforms.uTex.value = tex;
    C.voie.uniforms.uPrete.value = 1;
  } catch { /* hors connexion : le modèle de secours reste affiché */ }
}

// ---------------------------------------------------------------- Images réelles au zoom (hips2fits)

const images: ImageCiel[] = [];
let imageEnCours = false, dernierMouvement = 0;
const etatImage = $('#etat-image', scene);
const chargeurTex = new THREE.TextureLoader();
chargeurTex.setCrossOrigin('anonymous');

function releve() { return RELEVES.find((r) => r.id === reg.releve) ?? RELEVES[0]; }

function viderImages() {
  for (const im of images) { C.images.remove(im.mesh); im.mesh.geometry.dispose(); (im.mat.uniforms.uTex.value as THREE.Texture).dispose(); im.mat.dispose(); }
  images.length = 0;
}

/** Faut-il une nouvelle image pour couvrir la vue actuelle avec assez de détails ? */
function gererImages(now: number, obscurite: number) {
  const actif = reg.couches.img && etat.fov < 26 && obscurite > 0.05;
  for (const im of images) im.cible = actif ? 1 : 0;
  if (!actif) { etatImage.classList.remove('visible'); return; }
  if (imageEnCours || now - dernierMouvement < 450) return;
  const diag = (2 * Math.atan(Math.tan((camera.fov / 2) * DEG) * Math.hypot(W, H) / H)) / DEG;
  const besoin = Math.min(30, diag * 1.15);
  const centre = appliquerT(M, directionCentre());
  const { ra, dec } = raDecDeVec(centre);
  const couvre = images.some((im) => im.releve === reg.releve && im.fov >= besoin && im.fov <= besoin * 2.6 &&
    ecart(centre, raDecToVec(im.ra, im.dec)) + besoin / 2 <= im.fov / 2 * 1.02);
  if (couvre) { etatImage.classList.remove('visible'); return; }
  const fov = Math.min(30, besoin * 1.25);
  const px = Math.min(2048, renderer.capabilities.maxTextureSize, Math.max(512, Math.round(Math.max(W, H) * DPR * 1.3 * fov / diag / 64) * 64));
  const rel = releve();
  imageEnCours = true;
  etatImage.textContent = `Image réelle : ${rel.nom}, chargement…`;
  etatImage.classList.add('visible');
  chargeurTex.load(urlImage(rel.hips, ra, dec, fov, px), (tex) => {
    imageEnCours = false;
    tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = 4;
    if (rel.id !== reg.releve) { tex.dispose(); return; }
    const { mesh, mat } = creerImageCiel(tex, ra, dec, fov);
    images.push({ mesh, mat, cible: 1, ra, dec, fov, releve: rel.id, nee: performance.now() });
    C.images.add(mesh);
    // Les plus fines par-dessus ; on garde les 6 dernières
    images.sort((a, b) => b.fov - a.fov).forEach((im, i) => { im.mesh.renderOrder = 2 + i * 0.001; });
    while (images.length > 6) {
      const vieille = images.reduce((a, b) => (a.nee < b.nee ? a : b));
      images.splice(images.indexOf(vieille), 1);
      C.images.remove(vieille.mesh); vieille.mesh.geometry.dispose(); tex !== vieille.mat.uniforms.uTex.value && (vieille.mat.uniforms.uTex.value as THREE.Texture).dispose(); vieille.mat.dispose();
    }
    etatImage.textContent = `Image réelle : ${rel.credit}`;
    setTimeout(() => etatImage.classList.remove('visible'), 3500);
  }, undefined, () => {
    imageEnCours = false;
    etatImage.textContent = 'Image réelle indisponible (pas de connexion ?)';
    dernierMouvement = performance.now() + 8000; // on réessaie plus tard
    setTimeout(() => etatImage.classList.remove('visible'), 3000);
  });
}
const raDecToVec = (ra: number, dec: number): Vec3 => [Math.cos(dec * DEG) * Math.cos(ra * DEG), Math.cos(dec * DEG) * Math.sin(ra * DEG), Math.sin(dec * DEG)];

// ---------------------------------------------------------------- Caméra et projection écran

function directionCentre(): Vec3 { return sceneAzAlt(etat.az, etat.alt); }
const vTmp = new THREE.Vector3(), avant = new THREE.Vector3();

/** Position à l'écran (px CSS) d'une direction de la scène, ou null si hors champ. */
function ecran(v: Vec3, marge = 40): [number, number] | null {
  vTmp.set(v[0], v[1], v[2]);
  if (vTmp.dot(avant) < 0.05) return null;
  vTmp.project(camera);
  const x = (vTmp.x + 1) / 2 * W, y = (1 - vTmp.y) / 2 * H;
  if (x < -marge || y < -marge || x > W + marge || y > H + marge) return null;
  return [x, y];
}
/** Direction de la scène sous un point de l'écran. */
function directionEcran(x: number, y: number): Vec3 {
  vTmp.set((x / W) * 2 - 1, 1 - (y / H) * 2, 0.5).unproject(camera).normalize();
  return [vTmp.x, vTmp.y, vTmp.z];
}

// ---------------------------------------------------------------- Interactions

const pointeurs = new Map<number, { x: number; y: number }>();
let glisse = false, depart = { x: 0, y: 0 }, pinceDist = 0, inertie = { az: 0, alt: 0 }, dernierPointeur = { x: 0, y: 0, t: 0 };

function bougerVue(dx: number, dy: number) {
  const k = degParPx();
  etat.az = (etat.az - dx * k / Math.max(0.25, Math.cos(etat.alt * DEG)) + 360) % 360;
  etat.alt = Math.max(-89.5, Math.min(89.5, etat.alt + dy * k));
}
function apresMouvement() {
  dernierMouvement = performance.now();
  // À fort grossissement, la vue suit les étoiles comme une monture motorisée
  etat.suivi = etat.fov < 15 ? appliquerT(M, directionCentre()) : null;
}
function zoomer(facteur: number, x = W / 2, y = H / 2) {
  const avantZ = azAltScene(directionEcran(x, y));
  etat.fov = Math.max(FOV_MIN, Math.min(FOV_MAX, etat.fov * facteur));
  majCamera();
  const apresZ = azAltScene(directionEcran(x, y));
  etat.az = (etat.az + (((avantZ.az - apresZ.az + 540) % 360) - 180) + 360) % 360;
  etat.alt = Math.max(-89.5, Math.min(89.5, etat.alt + avantZ.alt - apresZ.alt));
  apresMouvement();
}

scene.addEventListener('pointerdown', (e) => {
  if ((e.target as HTMLElement).closest('.verre, button, input')) return;
  scene.setPointerCapture(e.pointerId);
  pointeurs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointeurs.size === 1) { glisse = false; depart = { x: e.clientX, y: e.clientY }; inertie = { az: 0, alt: 0 }; }
  if (pointeurs.size === 2) { const [a, b] = [...pointeurs.values()]; pinceDist = Math.hypot(a.x - b.x, a.y - b.y); }
  dernierPointeur = { x: e.clientX, y: e.clientY, t: performance.now() };
  annulerAnimation();
});
scene.addEventListener('pointermove', (e) => {
  reveilProjection();
  const p = pointeurs.get(e.pointerId);
  if (!p) return;
  if (pointeurs.size === 2) {
    p.x = e.clientX; p.y = e.clientY;
    const [a, b] = [...pointeurs.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinceDist > 0) { const r = scene.getBoundingClientRect(); zoomer(pinceDist / d, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top); }
    pinceDist = d; glisse = true;
    return;
  }
  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  if (!glisse && Math.hypot(e.clientX - depart.x, e.clientY - depart.y) > 5) { glisse = true; scene.classList.add('saisie'); quitterGyro(); }
  if (glisse) {
    bougerVue(dx, dy);
    const t = performance.now(), dt = Math.max(1, t - dernierPointeur.t);
    inertie = { az: dx / dt * 16, alt: dy / dt * 16 };
    dernierPointeur = { x: e.clientX, y: e.clientY, t };
    apresMouvement();
  }
  p.x = e.clientX; p.y = e.clientY;
});
const finPointeur = (e: PointerEvent) => {
  if (!pointeurs.has(e.pointerId)) return;
  pointeurs.delete(e.pointerId);
  scene.classList.remove('saisie');
  if (pointeurs.size === 0 && !glisse) {
    const r = scene.getBoundingClientRect();
    choisir(e.clientX - r.left, e.clientY - r.top);
  }
  if (performance.now() - dernierPointeur.t > 80 || !MOUVEMENT) inertie = { az: 0, alt: 0 };
  pinceDist = 0;
};
scene.addEventListener('pointerup', finPointeur);
scene.addEventListener('pointercancel', finPointeur);
scene.addEventListener('wheel', (e) => {
  if ((e.target as HTMLElement).closest('.verre')) return;
  e.preventDefault();
  const r = scene.getBoundingClientRect();
  const d = e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY;
  zoomer(Math.exp(d * 0.0015), e.clientX - r.left, e.clientY - r.top);
  annulerAnimation();
}, { passive: false });
scene.addEventListener('dblclick', (e) => {
  if ((e.target as HTMLElement).closest('.verre')) return;
  const r = scene.getBoundingClientRect();
  const s = etat.selection;
  if (s) allerVers(vSelection(s), champSelection(s));
  else { const d = azAltScene(directionEcran(e.clientX - r.left, e.clientY - r.top)); animer(d.az, d.alt, etat.fov / 2.5); }
});

// ---------------------------------------------------------------- Animations de la caméra

let anim: { t0: number; dur: number; az0: number; alt0: number; fov0: number; cible: () => { az: number; alt: number }; fov1: number; fovMid: number; fin?: () => void } | null = null;
function annulerAnimation() { anim = null; }
function animer(az: number, alt: number, fov: number, dur = 1600, fin?: () => void) {
  animerVers(() => ({ az, alt }), fov, dur, fin);
}
function animerVers(cible: () => { az: number; alt: number }, fov1: number, dur: number, fin?: () => void) {
  quitterGyro();
  const c = cible();
  const dist = ecart(sceneAzAlt(etat.az, etat.alt), sceneAzAlt(c.az, c.alt));
  const fovMid = dist > Math.max(etat.fov, fov1) * 0.8 ? Math.min(90, Math.max(etat.fov, fov1, dist * 1.1)) : Math.max(etat.fov, fov1);
  anim = { t0: performance.now(), dur: MOUVEMENT ? dur : 1, az0: etat.az, alt0: etat.alt, fov0: etat.fov, cible, fov1, fovMid, fin };
}
function pasAnimation(now: number) {
  if (!anim) return;
  const u = Math.min(1, (now - anim.t0) / anim.dur), e = lisse(u);
  const c = anim.cible();
  etat.az = interpAz(anim.az0, c.az, e);
  etat.alt = anim.alt0 + (c.alt - anim.alt0) * e;
  // Zoom logarithmique, en reculant d'abord pour les grands déplacements
  const l0 = Math.log(anim.fov0), l1 = Math.log(anim.fov1), lm = Math.log(anim.fovMid);
  etat.fov = Math.exp(u < 0.5 ? l0 + (lm - l0) * lisse(u * 2) : lm + (l1 - lm) * lisse(u * 2 - 1));
  dernierMouvement = now;
  if (u >= 1) { const f = anim.fin; anim = null; etat.suivi = etat.fov < 15 ? appliquerT(M, directionCentre()) : null; f?.(); }
}
/** Centre la vue sur une direction J2000, en la suivant pendant le trajet. */
function allerVers(vJ: Vec3, fov: number, dur = 2200, fin?: () => void) {
  animerVers(() => azAltScene(appliquer(M, vJ)), fov, dur, () => { etat.suivi = vJ; fin?.(); });
}

// ---------------------------------------------------------------- Sélection et fiche

const fiche = $('#fiche', scene);

function vSelection(s: Selection): Vec3 {
  switch (s.type) {
    case 'etoile': return vEtoile(s.i);
    case 'dso': return s.o.v;
    case 'corps': return corps.find((k) => k.id === s.id)!.v;
    case 'cons': return consParId.get(s.id)!.posV;
  }
}
function champSelection(s: Selection): number {
  switch (s.type) {
    case 'etoile': return 3;
    case 'dso': return champPourObjet(s.o.maj);
    case 'corps': { const k = corps.find((x) => x.id === s.id)!; return Math.max(0.02, Math.min(30, (2 * k.rayon / DEG) * (k.id === 'lune' || k.id === 'soleil' ? 1.6 : 4))); }
    case 'cons': return 50;
  }
}

/** Astre le plus proche du point touché. */
function choisir(x: number, y: number) {
  const dS = directionEcran(x, y), dJ = appliquerT(M, dS);
  const seuil = 16 * degParPx();
  let best: { s: Selection; score: number } | null = null;
  const garder = (s: Selection, d: number, bonus = 0) => { const score = d / seuil - bonus; if (d < seuil * 1.6 && (!best || score < best.score)) best = { s, score }; };
  for (const k of corps) {
    const r = k.rayon / DEG;
    const d = Math.max(0, ecart(dJ, k.v) - r);
    garder({ type: 'corps', id: k.id }, d, 0.6);
  }
  for (const p of pointables) garder(p.s, ecart(dJ, p.v) - p.r, 0.25);
  const lim = magLimCourante;
  const cosS = Math.cos(seuil * 1.6 * DEG);
  for (let i = 0; i < D.etoiles.n; i++) {
    if (D.etoiles.mag[i] > lim) continue;
    const dot = D.etoiles.vec[i * 3] * dJ[0] + D.etoiles.vec[i * 3 + 1] * dJ[1] + D.etoiles.vec[i * 3 + 2] * dJ[2];
    if (dot < cosS) continue;
    garder({ type: 'etoile', i }, Math.acos(Math.min(1, dot)) / DEG, (lim - D.etoiles.mag[i]) * 0.08);
  }
  selectionner(best ? (best as { s: Selection }).s : null);
}

const fmtH = (d: Date | null) => (d ? d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '—');
const nf = (x: number, n = 1) => x.toLocaleString('fr-FR', { maximumFractionDigits: n, minimumFractionDigits: n });
const fmtLumiere = (km: number) => { const min = km / 299792.458 / 60; return min < 1 ? `${nf(min * 60, 1)} s` : min < 90 ? `${nf(min, 0)} min` : `${Math.floor(min / 60)} h ${String(Math.round(min % 60)).padStart(2, '0')}`; };
const fmtAngle = (deg: number) => (deg >= 1 ? `${nf(deg, 1)}°` : deg * 60 >= 1 ? `${nf(deg * 60, 1)}′` : `${nf(deg * 3600, 1)}″`);
const fmtRa = (ra: number) => { const h = ra / 15; const hh = Math.floor(h), mm = Math.floor((h - hh) * 60), ss = Math.round(((h - hh) * 60 - mm) * 60); return `${hh} h ${String(mm).padStart(2, '0')} min ${String(ss % 60).padStart(2, '0')} s`; };
const fmtDec = (dec: number) => { const s = dec < 0 ? '−' : '+'; const a = Math.abs(dec); const d = Math.floor(a), m = Math.round((a - d) * 60); return `${s}${d}° ${String(m % 60).padStart(2, '0')}′`; };
const POINTS_CARD = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO'];
const cardinal = (az: number) => POINTS_CARD[Math.round(az / 22.5) % 16];

function recitDe(s: Selection): Recit | null {
  if (s.type === 'dso') return RECITS_DSO[designation(s.o)] ?? null;
  if (s.type === 'etoile') return RECITS_ETOILES[D.etoiles.hip[s.i]] ?? null;
  return null;
}
function titreSelection(s: Selection): string {
  switch (s.type) {
    case 'etoile': return RECITS_ETOILES[D.etoiles.hip[s.i]]?.titre ?? nomEtoile(s.i);
    case 'dso': return RECITS_DSO[designation(s.o)]?.titre ?? (s.o.nom || designation(s.o));
    case 'corps': return corps.find((k) => k.id === s.id)!.nom;
    case 'cons': return consParId.get(s.id)!.fr;
  }
}

function selectionner(s: Selection | null) {
  etat.selection = s;
  if (!s) { fiche.classList.remove('ouverte'); return; }
  $('#reglages', scene).classList.remove('ouvert'); $('#b-reg', scene).setAttribute('aria-pressed', 'false');
  remplirFiche(s);
  fiche.classList.add('ouverte');
}

function remplirFiche(s: Selection) {
  const date = new Date(etat.t);
  const v = vSelection(s);
  const { az, alt } = azAltScene(appliquer(M, v));
  const { ra, dec } = raDecDeVec(v);
  const rec = recitDe(s);
  let sous = '', lignes: [string, string][] = [], texte = rec?.texte ?? '', photo = '';
  let ev: ReturnType<typeof evenements> | null = null;
  const debut = new Date(etat.t - 12 * 3600e3);
  if (s.type === 'etoile') {
    const i = s.i, n = D.noms[D.etoiles.hip[i]];
    const des = n && (n[1] || n[2]) ? `${n[1] || n[2]} ${genitifs.get(n[3]) ?? n[3]}` : '';
    sous = ['Étoile', des && des !== titreSelection(s) ? des : '', `HIP ${D.etoiles.hip[i]}`].filter(Boolean).join(' · ');
    lignes.push(['Magnitude', nf(D.etoiles.mag[i], 2)], ['Couleur (B−V)', nf(D.etoiles.bv[i], 2)]);
    if (rec?.distance) lignes.push(['Distance', rec.distance]);
    ev = evenementsFixe(ra, dec, lieu, debut);
  } else if (s.type === 'dso') {
    const o = s.o;
    sous = [NOMS_FAMILLES[o.famille], o.ids.map((x) => x[1]).slice(0, 3).join(' · ')].join(' · ');
    if (o.mag < 99) lignes.push(['Magnitude', nf(o.mag, 1)]);
    if (o.maj > 0) lignes.push(['Taille', o.min > 0 && o.min !== o.maj ? `${fmtAngle(o.maj / 60)} × ${fmtAngle(o.min / 60)}` : fmtAngle(o.maj / 60)]);
    if (rec?.distance) lignes.push(['Distance', rec.distance]);
    if (o.morpho) lignes.push(['Morphologie', o.morpho]);
    ev = evenementsFixe(ra, dec, lieu, debut);
    const champ = champPourObjet(o.maj);
    photo = `<div class="photo"><img alt="${esc(titreSelection(s))}, image du relevé ${esc(releve().nom)}" src="${esc(urlImage(releve().hips, o.ra, o.dec, champ, 640))}" onerror="this.parentElement.style.display='none'"/><small>${esc(releve().nom)} · champ ${fmtAngle(champ)}</small></div>`;
  } else if (s.type === 'corps') {
    const k = corps.find((x) => x.id === s.id)!;
    sous = k.id === 'soleil' ? 'Étoile' : k.id === 'lune' ? `Satellite · ${A.MoonPhase(date) < 180 ? 'croissante' : 'décroissante'}, éclairée à ${Math.round(k.phase * 100)} %` : `Planète · éclairée à ${Math.round(k.phase * 100)} %`;
    lignes.push(['Magnitude', nf(k.mag, 1)], ['Diamètre apparent', fmtAngle((2 * k.rayon) / DEG)]);
    const km = k.dist * A.KM_PER_AU;
    lignes.push(['Distance', km < 2e6 ? `${Math.round(km).toLocaleString('fr-FR')} km` : `${nf(km / 1e6, 1)} millions de km`]);
    lignes.push(['Temps de lumière', fmtLumiere(km)]);
    texte = RECITS_CORPS[k.id] ?? '';
    ev = evenements(k.body, lieu, debut);
  } else {
    const c = consParId.get(s.id)!;
    sous = `Constellation · ${c.la}`;
    texte = `Génitif : ${c.gen}. Les lignes relient les étoiles principales qui dessinent la figure.`;
  }
  const evLignes: [string, string][] = ev
    ? ev.circumpolaire ? [['Visibilité', 'circumpolaire, toujours au-dessus de l’horizon']] : ev.jamaisLeve ? [['Visibilité', 'ne se lève pas ce jour-là']]
      : [['Lever', fmtH(ev.lever)], ['Passage au sud', ev.culmination ? `${fmtH(ev.culmination)} à ${Math.round(ev.hauteurCulmination ?? 0)}°` : '—'], ['Coucher', fmtH(ev.coucher)]]
    : [];
  fiche.innerHTML = `<button class="fermer" aria-label="Fermer la fiche">×</button>
    <h2>${esc(titreSelection(s))}</h2><p class="sous">${esc(sous)}</p>${photo}
    ${texte ? `<p>${esc(texte)}</p>` : ''}
    <table><tbody>
      <tr><td>Hauteur, azimut</td><td>${alt >= 0 ? `${nf(alt, 1)}°` : `<span style="color:var(--rouge)">${nf(alt, 1)}° (sous l’horizon)</span>`}, ${nf(az, 0)}° ${cardinal(az)}</td></tr>
      ${lignes.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join('')}
      ${evLignes.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join('')}
      ${s.type !== 'cons' ? `<tr><td>Ascension droite</td><td>${fmtRa(ra)}</td></tr><tr><td>Déclinaison</td><td>${fmtDec(dec)}</td></tr><tr><td>Constellation</td><td>${esc(consParId.get(constellationDe(ra, dec))?.fr ?? '')}</td></tr>` : ''}
    </tbody></table>
    <div class="actions"><button class="principal" data-a="zoom">Zoomer dessus</button><button data-a="centrer">Centrer</button>${s.type === 'dso' ? '<a class="bouton" href="cadrage.html">Cadrer en photo</a>' : ''}</div>`;
  fiche.querySelector('.fermer')!.addEventListener('click', () => selectionner(null));
  fiche.querySelector('[data-a=zoom]')!.addEventListener('click', () => allerVers(vSelection(s), champSelection(s)));
  fiche.querySelector('[data-a=centrer]')!.addEventListener('click', () => allerVers(vSelection(s), etat.fov));
}

// ---------------------------------------------------------------- Recherche

interface Entree { cle: string; libelle: string; type: string; s: Selection; poids: number }
let index: Entree[] = [];
const normaliser = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9α-ω]+/g, '');

function construireIndex() {
  const e: Entree[] = [];
  for (const k of corps) e.push({ cle: normaliser(k.nom), libelle: k.nom, type: k.id === 'soleil' ? 'Étoile' : k.id === 'lune' ? 'Satellite' : 'Planète', s: { type: 'corps', id: k.id }, poids: 0 });
  for (const c of D.constellations) {
    for (const n of new Set([c.fr, c.la, c.id])) e.push({ cle: normaliser(n), libelle: c.fr, type: 'Constellation', s: { type: 'cons', id: c.id }, poids: 1 });
  }
  for (let i = 0; i < D.etoiles.n; i++) {
    const n = D.noms[D.etoiles.hip[i]];
    if (!n) continue;
    const nom = nomEtoile(i);
    if (n[0]) e.push({ cle: normaliser(NOMS_FR[n[0]] ?? n[0]), libelle: nom, type: 'Étoile', s: { type: 'etoile', i }, poids: 1 + D.etoiles.mag[i] * 0.1 });
    if (n[0] && NOMS_FR[n[0]]) e.push({ cle: normaliser(n[0]), libelle: nom, type: 'Étoile', s: { type: 'etoile', i }, poids: 1.2 });
    if (n[1] || n[2]) e.push({ cle: normaliser(`${n[1] || n[2]} ${genitifs.get(n[3]) ?? n[3]}`), libelle: `${n[1] || n[2]} ${genitifs.get(n[3]) ?? n[3]}${n[0] ? ` (${NOMS_FR[n[0]] ?? n[0]})` : ''}`, type: 'Étoile', s: { type: 'etoile', i }, poids: 2 + D.etoiles.mag[i] * 0.1 });
  }
  for (const o of DSO) {
    const titre = RECITS_DSO[designation(o)]?.titre ?? o.nom;
    for (const [, lbl] of o.ids) e.push({ cle: normaliser(lbl), libelle: titre ? `${lbl} · ${titre}` : lbl, type: NOMS_FAMILLES[o.famille], s: { type: 'dso', o }, poids: o.cats.has('M') ? 1 : 3 });
    if (titre) e.push({ cle: normaliser(titre), libelle: `${titre} (${designation(o)})`, type: NOMS_FAMILLES[o.famille], s: { type: 'dso', o }, poids: 1 });
  }
  index = e;
}

const champRech = $<HTMLInputElement>('#recherche', scene), listeRes = $('#resultats', scene);
let resultats: Entree[] = [], iRes = 0;
function chercher(q: string) {
  const n = normaliser(q);
  if (!n) { listeRes.classList.remove('ouvert'); champRech.setAttribute('aria-expanded', 'false'); return; }
  const vus = new Set<unknown>();
  resultats = index
    .filter((e) => e.cle.startsWith(n) || (n.length >= 3 && e.cle.includes(n)))
    .sort((a, b) => Number(!a.cle.startsWith(n)) - Number(!b.cle.startsWith(n)) || Number(a.cle !== n) - Number(b.cle !== n) || a.poids - b.poids || a.cle.length - b.cle.length)
    .filter((e) => { const k = e.s.type === 'dso' ? e.s.o : e.s.type === 'etoile' ? `e${e.s.i}` : `${e.s.type}${(e.s as { id: string }).id}`; if (vus.has(k)) return false; vus.add(k); return true; })
    .slice(0, 8);
  iRes = 0;
  listeRes.innerHTML = resultats.length
    ? resultats.map((r, i) => `<li role="option" data-i="${i}" aria-selected="${i === 0}">${esc(r.libelle)}<small>${esc(r.type)}</small></li>`).join('')
    : '<li>Aucun astre trouvé</li>';
  listeRes.classList.add('ouvert'); champRech.setAttribute('aria-expanded', 'true');
}
function validerRecherche(i: number) {
  const r = resultats[i];
  if (!r) return;
  listeRes.classList.remove('ouvert'); champRech.blur(); champRech.value = r.libelle;
  selectionner(r.s);
  allerVers(vSelection(r.s), r.s.type === 'cons' ? 50 : Math.max(champSelection(r.s), r.s.type === 'etoile' ? 20 : 0));
}
champRech.addEventListener('input', () => chercher(champRech.value));
champRech.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    iRes = (iRes + (e.key === 'ArrowDown' ? 1 : -1) + resultats.length) % Math.max(1, resultats.length);
    listeRes.querySelectorAll('li').forEach((li, i) => li.setAttribute('aria-selected', String(i === iRes)));
  } else if (e.key === 'Enter') validerRecherche(iRes);
  else if (e.key === 'Escape') { listeRes.classList.remove('ouvert'); champRech.blur(); }
  e.stopPropagation();
});
listeRes.addEventListener('pointerdown', (e) => { const li = (e.target as HTMLElement).closest('li[data-i]'); if (li) { e.preventDefault(); validerRecherche(Number((li as HTMLElement).dataset.i)); } });
champRech.addEventListener('blur', () => setTimeout(() => listeRes.classList.remove('ouvert'), 150));

// ---------------------------------------------------------------- Couches, réglages, modes

function majBoutons() {
  scene.querySelectorAll<HTMLButtonElement>('[data-couche]').forEach((b) => b.setAttribute('aria-pressed', String(reg.couches[b.dataset.couche as keyof Couches])));
  C.constellations.visible = reg.couches.cons;
  C.grilleEq.visible = reg.couches.eq;
  C.grilleAz.visible = reg.couches.az;
  C.ecliptique.visible = reg.couches.ecl;
  C.solMesh.visible = true;
  C.sol.uniforms.uOpacite.value = reg.couches.sol ? 1 : 0.18;
  C.etoiles.uniforms.uSol.value = reg.couches.sol ? 1 : 0;
  $('#b-nuit', scene).setAttribute('aria-pressed', String(etat.nuitRouge));
  document.documentElement.classList.toggle('nuit-rouge', etat.nuitRouge);
  $('#b-proj', scene).setAttribute('aria-pressed', String(etat.projection));
  $('#b-gyro', scene).setAttribute('aria-pressed', String(etat.gyro));
}
function basculer(k: keyof Couches) {
  reg.couches[k] = !reg.couches[k];
  if (k === 'img' && !reg.couches.img) viderImages();
  sauver(); majBoutons();
}
scene.querySelectorAll<HTMLButtonElement>('[data-couche]').forEach((b) => b.addEventListener('click', () => basculer(b.dataset.couche as keyof Couches)));
$('#b-nuit', scene).addEventListener('click', () => basculerNuit());
function basculerNuit() { etat.nuitRouge = !etat.nuitRouge; basculerNuitCommun(etat.nuitRouge); majBoutons(); }
// Bouton Nuit de l'en-tête (ou autre onglet) : on garde l'état du planétarium d'accord
addEventListener('nuit-rouge', (e) => { etat.nuitRouge = (e as CustomEvent<boolean>).detail; majBoutons(); });

let minuterieCalme = 0;
function reveilProjection() {
  if (!etat.projection) return;
  document.body.classList.remove('calme');
  clearTimeout(minuterieCalme);
  minuterieCalme = window.setTimeout(() => document.body.classList.add('calme'), 2500);
}
function basculerProjection(on = !etat.projection) {
  etat.projection = on;
  document.body.classList.toggle('projection', on);
  document.body.classList.remove('calme');
  if (on) reveilProjection();
  majBoutons();
  requestAnimationFrame(redimensionner);
}
$('#b-proj', scene).addEventListener('click', () => basculerProjection());
function pleinEcran() {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  else document.documentElement.requestFullscreen?.().catch(() => {});
}
$('#b-plein', scene).addEventListener('click', pleinEcran);
document.addEventListener('mousemove', reveilProjection);

const panneauReg = $('#reglages', scene);
$('#b-reg', scene).addEventListener('click', () => {
  const o = !panneauReg.classList.contains('ouvert');
  panneauReg.classList.toggle('ouvert', o); $('#b-reg', scene).setAttribute('aria-pressed', String(o));
  if (o) fiche.classList.remove('ouverte');
});
const rPol = $<HTMLInputElement>('#r-pollution', scene), rPolT = $('#r-pollution-t', scene);
const TXT_POL = ['ciel noir de montagne', 'campagne du Boulonnais', 'banlieue', 'ville éclairée'];
const majPol = () => { rPolT.textContent = TXT_POL[Math.min(3, Math.round(reg.pollution))]; };
rPol.value = String(reg.pollution); majPol();
rPol.addEventListener('input', () => { reg.pollution = Number(rPol.value); majPol(); sauver(); });
const rRel = $<HTMLSelectElement>('#r-releve', scene);
rRel.value = reg.releve;
rRel.addEventListener('change', () => { reg.releve = rRel.value; viderImages(); sauver(); if (etat.selection) remplirFiche(etat.selection); });
const rTaille = $<HTMLInputElement>('#r-taille', scene);
rTaille.value = String(reg.taille);
rTaille.addEventListener('input', () => { reg.taille = Number(rTaille.value); sauver(); });
const rScint = $<HTMLInputElement>('#r-scint', scene);
rScint.checked = reg.scint;
rScint.addEventListener('change', () => { reg.scint = rScint.checked; sauver(); });
const rDuree = $<HTMLSelectElement>('#r-duree', scene);
rDuree.value = String(reg.duree);
rDuree.addEventListener('change', () => { reg.duree = Number(rDuree.value); sauver(); });

const aide = $('#aide', scene);
$('#b-aide', scene).addEventListener('click', () => aide.classList.add('ouverte'));
$('#aide-fermer', scene).addEventListener('click', () => aide.classList.remove('ouverte'));
aide.addEventListener('click', (e) => { if (e.target === aide) aide.classList.remove('ouverte'); });

// ---------------------------------------------------------------- Temps

const elHeure = $('#heure', scene), elJour = $('#jour', scene), elVitesse = $('#vitesse', scene), saisieDate = $<HTMLInputElement>('#saisie-date', scene);
function fixerVitesse(i: number) {
  etat.iVitesse = Math.max(0, Math.min(VITESSES.length - 1, i));
  etat.tempsReel = VITESSES[etat.iVitesse] === 1 && Math.abs(etat.t - Date.now()) < 5000;
  majVitesse();
}
function majVitesse() {
  const v = VITESSES[etat.iVitesse];
  const txt = v === 0 ? 'temps arrêté' : v === 1 ? (etat.tempsReel ? 'temps réel' : '× 1') :
    `${v < 0 ? '◀ ' : ''}${Math.abs(v) >= 86400 ? '1 jour/s' : Math.abs(v) >= 3600 ? '1 h/s' : Math.abs(v) >= 60 ? `${Math.abs(v) / 60} min/s` : `× ${Math.abs(v)}`}`;
  elVitesse.textContent = txt;
  $('#t-pause', scene).textContent = v === 0 ? '▶' : '⏸';
}
let vitesseAvantPause = 6;
function pause() {
  if (VITESSES[etat.iVitesse] === 0) fixerVitesse(vitesseAvantPause === 5 ? 6 : vitesseAvantPause);
  else { vitesseAvantPause = etat.iVitesse; fixerVitesse(5); }
}
function maintenant() { etat.t = Date.now(); etat.tempsReel = true; etat.iVitesse = 6; majVitesse(); }
$('#t-moins', scene).addEventListener('click', () => fixerVitesse(etat.iVitesse - 1));
$('#t-plus', scene).addEventListener('click', () => fixerVitesse(etat.iVitesse + 1));
$('#t-pause', scene).addEventListener('click', pause);
$('#t-maintenant', scene).addEventListener('click', maintenant);
const ouvrirDate = () => {
  const d = new Date(etat.t - new Date(etat.t).getTimezoneOffset() * 60e3);
  saisieDate.value = d.toISOString().slice(0, 16);
  saisieDate.hidden = false; saisieDate.focus(); saisieDate.showPicker?.();
};
$('#date', scene).addEventListener('click', ouvrirDate);
$('#date', scene).addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ouvrirDate(); } });
saisieDate.addEventListener('change', () => {
  const t = new Date(saisieDate.value).getTime();
  if (Number.isFinite(t)) { etat.t = t; etat.tempsReel = false; majVitesse(); tCorps = 0; }
});
saisieDate.addEventListener('blur', () => { saisieDate.hidden = true; });
saisieDate.addEventListener('keydown', (e) => e.stopPropagation());

// ---------------------------------------------------------------- Visite guidée

interface EtapeVisite extends Etape { s: Selection; titre: string; sous: string; texte: string; fov: number }
let visite: { etapes: EtapeVisite[]; i: number; debut: number; arrivee: number; pause: boolean } | null = null;
const elVisite = $('#visite', scene);

function etapesDeLaVisite(): EtapeVisite[] {
  const e: EtapeVisite[] = [];
  for (const k of corps) {
    if (k.id === 'soleil') continue;
    if (k.id !== 'lune' && k.mag > 6.5) continue;
    const km = k.dist * A.KM_PER_AU;
    e.push({
      id: k.id, v: k.v, priorite: k.id === 'lune' ? 0 : 0.5, hauteurMin: 8, s: { type: 'corps', id: k.id }, titre: k.nom,
      sous: k.id === 'lune' ? `Éclairée à ${Math.round(k.phase * 100)} % · ${Math.round(km).toLocaleString('fr-FR')} km` : `Planète · ${nf(km / 1e6, 0)} millions de km · la lumière met ${fmtLumiere(km)}`,
      texte: RECITS_CORPS[k.id] ?? '', fov: champSelection({ type: 'corps', id: k.id }),
    });
  }
  for (const [hip, r] of Object.entries(RECITS_ETOILES)) {
    const i = idxHip.get(Number(hip));
    if (i === undefined) continue;
    e.push({ id: `hip${hip}`, v: vEtoile(i), priorite: r.priorite, s: { type: 'etoile', i }, titre: r.titre, sous: `Étoile · ${r.distance ?? ''}`, texte: r.texte, fov: 25 });
  }
  for (const o of DSO) {
    const r = RECITS_DSO[designation(o)];
    if (!r) continue;
    e.push({ id: designation(o), v: o.v, priorite: r.priorite, s: { type: 'dso', o }, titre: r.titre, sous: `${NOMS_FAMILLES[o.famille]} · ${designation(o)} · ${r.distance ?? ''}`, texte: r.texte, fov: champPourObjet(o.maj), hauteurMin: 15 });
  }
  const v = etapesVisibles(e, M, 12);
  return [...v.filter((x) => x.s.type === 'corps'), ...v.filter((x) => x.s.type !== 'corps')];
}

function lancerVisite() {
  const etapes = etapesDeLaVisite();
  if (!etapes.length) { conseil('Rien d’assez haut à montrer pour l’instant : avancez l’heure vers la nuit.'); return; }
  selectionner(null);
  visite = { etapes, i: -1, debut: 0, arrivee: 0, pause: false };
  if (!reg.couches.img) basculer('img');
  etapeVisite(0);
}
function etapeVisite(i: number) {
  if (!visite) return;
  visite.i = (i + visite.etapes.length) % visite.etapes.length;
  const e = visite.etapes[visite.i];
  elVisite.classList.remove('ouverte');
  fiche.classList.remove('ouverte');
  etat.selection = e.s; // réticule sans ouvrir la fiche
  visite.arrivee = Infinity;
  // On recule d'abord pour situer l'objet dans le ciel, puis on plonge dessus
  allerVers(e.v, e.fov, 5200, () => {
    if (!visite) return;
    visite.arrivee = performance.now();
    elVisite.innerHTML = `<h2>${esc(e.titre)}</h2><p class="sous">${esc(e.sous)}</p><p>${esc(e.texte)}</p>
      <div class="commandes"><button data-v="prec" aria-label="Étape précédente">◀</button><button data-v="pause">${visite.pause ? 'Reprendre' : 'Pause'}</button><button data-v="suiv" aria-label="Étape suivante">▶</button>
      <div class="progres"><i></i></div><span class="compteur">${visite.i + 1} / ${visite.etapes.length}</span><button data-v="fin">Terminer</button></div>`;
    elVisite.classList.remove('ouverte'); void elVisite.offsetWidth; elVisite.classList.add('ouverte');
  });
}
function arreterVisite() { visite = null; etat.selection = null; elVisite.classList.remove('ouverte'); }
elVisite.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-v]');
  if (!b || !visite) return;
  const a = b.dataset.v;
  if (a === 'prec') etapeVisite(visite.i - 1);
  else if (a === 'suiv') etapeVisite(visite.i + 1);
  else if (a === 'fin') arreterVisite();
  else if (a === 'pause') { visite.pause = !visite.pause; b.textContent = visite.pause ? 'Reprendre' : 'Pause'; if (!visite.pause) visite.arrivee = performance.now() - visite.debut; else visite.debut = performance.now() - visite.arrivee; }
});
$('#b-visite', scene).addEventListener('click', () => (visite ? arreterVisite() : lancerVisite()));
function pasVisite(now: number) {
  if (!visite || visite.arrivee === Infinity) return;
  const ecoule = visite.pause ? visite.debut : now - visite.arrivee;
  const u = Math.min(1, ecoule / (reg.duree * 1000));
  const barre = elVisite.querySelector<HTMLElement>('.progres i');
  if (barre) barre.style.width = `${u * 100}%`;
  if (!visite.pause && u >= 1) etapeVisite(visite.i + 1);
}

const elConseil = $('#conseil', scene);
let minuterieConseil = 0;
function conseil(html: string, duree = 6000) {
  elConseil.innerHTML = html;
  elConseil.classList.add('visible');
  clearTimeout(minuterieConseil);
  minuterieConseil = window.setTimeout(() => elConseil.classList.remove('visible'), duree);
}

// ---------------------------------------------------------------- Pointer le ciel avec le téléphone

const qOrient = new THREE.Quaternion();
let qCible: THREE.Quaternion | null = null;
const bGyro = $<HTMLButtonElement>('#b-gyro', scene);
if (matchMedia('(pointer: coarse)').matches && 'DeviceOrientationEvent' in window) bGyro.hidden = false;

let absoluRecu = false;
function surOrientation(e: DeviceOrientationEvent & { webkitCompassHeading?: number }) {
  if (!etat.gyro || e.alpha === null || e.beta === null || e.gamma === null) return;
  // Android envoie aussi une orientation relative (nord arbitraire) : on garde l'absolue
  if (e.type === 'deviceorientationabsolute') absoluRecu = true;
  else if (absoluRecu && !e.absolute && e.webkitCompassHeading === undefined) return;
  const alpha = e.webkitCompassHeading !== undefined ? 360 - e.webkitCompassHeading : e.alpha;
  // Repère de l'appareil → repère terrestre (est, nord, haut), ordre Z-X'-Y'' du W3C
  const eul = new THREE.Euler(e.beta * DEG, e.gamma * DEG, alpha * DEG, 'ZXY');
  const q = new THREE.Quaternion().setFromEuler(eul);
  const ecranAngle = (screen.orientation?.angle ?? 0) * DEG;
  q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -ecranAngle));
  // (est, nord, haut) → scène (est, haut, sud)
  const enuVersScene = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
  qCible = enuVersScene.multiply(q);
}
async function basculerGyro() {
  if (etat.gyro) { quitterGyro(); return; }
  const DOE = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> };
  try { if (DOE.requestPermission && (await DOE.requestPermission()) !== 'granted') return; } catch { return; }
  etat.gyro = true; etat.suivi = null; annulerAnimation();
  window.addEventListener('deviceorientationabsolute', surOrientation as EventListener);
  window.addEventListener('deviceorientation', surOrientation as EventListener);
  conseil('Levez le téléphone vers le ciel : la carte suit vos gestes. Touchez l’écran et glissez pour reprendre la main.');
  majBoutons();
}
function quitterGyro() {
  if (!etat.gyro) return;
  etat.gyro = false; qCible = null;
  const d = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
  const aa = azAltScene([d.x, d.y, d.z]); etat.az = aa.az; etat.alt = aa.alt;
  window.removeEventListener('deviceorientationabsolute', surOrientation as EventListener);
  window.removeEventListener('deviceorientation', surOrientation as EventListener);
  majBoutons();
}
bGyro.addEventListener('click', basculerGyro);

// ---------------------------------------------------------------- Clavier

window.addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key;
  const pas = Math.max(0.05, etat.fov / 12);
  const actions: Record<string, () => void> = {
    ArrowLeft: () => (visite ? etapeVisite(visite.i - 1) : (etat.az = (etat.az - pas + 360) % 360, apresMouvement())),
    ArrowRight: () => (visite ? etapeVisite(visite.i + 1) : (etat.az = (etat.az + pas) % 360, apresMouvement())),
    ArrowUp: () => { etat.alt = Math.min(89.5, etat.alt + pas); apresMouvement(); },
    ArrowDown: () => { etat.alt = Math.max(-89.5, etat.alt - pas); apresMouvement(); },
    '+': () => zoomer(1 / 1.4), '=': () => zoomer(1 / 1.4), '-': () => zoomer(1.4), _: () => zoomer(1.4),
    ' ': pause, '[': () => fixerVitesse(etat.iVitesse - 1), ']': () => fixerVitesse(etat.iVitesse + 1), '0': maintenant,
    c: () => basculer('cons'), l: () => basculer('noms'), d: () => basculer('dso'), i: () => basculer('img'), m: () => basculer('voie'),
    e: () => basculer('eq'), z: () => basculer('az'), k: () => basculer('ecl'), g: () => basculer('sol'), a: () => basculer('atmo'),
    n: basculerNuit, p: () => basculerProjection(), f: pleinEcran, v: () => (visite ? arreterVisite() : lancerVisite()),
    '?': () => aide.classList.toggle('ouverte'), '/': () => { champRech.focus(); },
    Escape: () => { if (scene.classList.contains('outils-ouverts')) ouvrirOutils(false); else if (aide.classList.contains('ouverte')) aide.classList.remove('ouverte'); else if (visite) arreterVisite(); else if (etat.selection) selectionner(null); else if (etat.projection) basculerProjection(false); },
  };
  for (let n = 1; n <= 8; n++) actions[String(n)] = () => animer((n - 1) * 45, 25, Math.max(etat.fov, 60), 1200);
  const f = actions[k] ?? actions[k.toLowerCase()];
  if (f) { e.preventDefault(); annulerAnimation(); f(); reveilProjection(); }
});

// ---------------------------------------------------------------- Étiquettes (canvas 2D)

let magLimCourante = 6;
let pointables: { s: Selection; v: Vec3; r: number }[] = [];
const occupe: [number, number, number, number][] = [];
function place(x: number, y: number, w: number, h: number): boolean {
  for (const [a, b, c, d] of occupe) if (x < c && x + w > a && y < d && y + h > b) return false;
  occupe.push([x, y, x + w, y + h]);
  return true;
}
function texte(t: string, x: number, y: number, couleur: string, taille: number, opts: { gras?: boolean; centre?: boolean; espace?: number; force?: boolean } = {}) {
  ctx.font = `${opts.gras ? 650 : 500} ${taille}px system-ui, -apple-system, 'Segoe UI', sans-serif`;
  if ('letterSpacing' in ctx) (ctx as unknown as { letterSpacing: string }).letterSpacing = `${opts.espace ?? 0}px`;
  const w = ctx.measureText(t).width;
  const x0 = opts.centre ? x - w / 2 : x;
  if (!opts.force && !place(x0 - 2, y - taille, w + 4, taille * 1.3)) return false;
  ctx.fillStyle = '#000a';
  ctx.fillText(t, x0 + 1, y + 1);
  ctx.fillStyle = couleur;
  ctx.fillText(t, x0, y);
  return true;
}

function dessinerEtiquettes(obscurite: number) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, W, H);
  occupe.length = 0;
  pointables = [];
  const echelle = etat.projection ? 1.35 : 1;
  const fs = (n: number) => Math.round(n * echelle);
  const sol = reg.couches.sol;
  const sousHorizon = (vS: Vec3) => sol && vS[1] < -0.003;

  // Sélection (réticule) en premier pour réserver sa place
  const sel = etat.selection;
  if (sel) {
    const vS = appliquer(M, vSelection(sel));
    const q = ecran(vS);
    if (q) {
      const r = sel.type === 'corps' ? Math.max(14, corps.find((k) => k.id === sel.id)!.rayon * pxParRad() + 8)
        : sel.type === 'dso' ? Math.max(14, Math.min(Math.max(W, H) / 2.5, (sel.o.maj / 120) * DEG * pxParRad() + 8)) : 14;
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2;
      for (let k = 0; k < 4; k++) {
        const a = k * Math.PI / 2 + Math.PI / 4;
        ctx.beginPath(); ctx.arc(q[0], q[1], r, a - 0.4, a + 0.4); ctx.stroke();
      }
      texte(titreSelection(sel), q[0] + r * 0.75 + 6, q[1] - r * 0.75, '#ffd166', fs(15), { gras: true, force: true });
    }
  }

  // Points cardinaux
  const CARD: [string, number][] = [['N', 0], ['NE', 45], ['E', 90], ['SE', 135], ['S', 180], ['SO', 225], ['O', 270], ['NO', 315]];
  for (const [t, az] of CARD) {
    const q = ecran(sceneAzAlt(az, 0.6), 10);
    if (q) texte(t, q[0], q[1] - 6, t.length === 1 ? '#ffd166' : '#ffd166aa', fs(t.length === 1 ? 22 : 15), { gras: true, centre: true, force: true });
  }

  // Planètes, Lune, Soleil
  for (const k of corps) {
    const vS = appliquer(M, k.v);
    if (sousHorizon(vS)) continue;
    const q = ecran(vS);
    if (!q) continue;
    const r = k.rayon * pxParRad();
    if (sel?.type === 'corps' && sel.id === k.id) continue;
    if (reg.couches.noms || etat.fov < 10) texte(k.nom, q[0] + Math.max(6, r * 0.8) + 4, q[1] - Math.max(4, r * 0.6), '#ffe3a1', fs(15), { gras: true });
  }

  // Constellations
  if (reg.couches.cons && reg.couches.noms && etat.fov > 8) {
    for (const c of D.constellations) {
      const vS = appliquer(M, c.posV);
      if (sousHorizon(vS)) continue;
      const q = ecran(vS);
      if (!q) continue;
      if (etat.fov > 100 && c.rank > 2) continue;
      texte(c.fr.toLocaleUpperCase('fr-FR'), q[0], q[1], '#88a6ec', fs(c.rank === 1 ? 13 : 12), { centre: true, espace: 2 });
    }
  }

  // Étoiles nommées
  if (reg.couches.noms) {
    const lim = Math.min(magLimCourante - 0.5, etat.fov > 80 ? 1.6 : etat.fov > 40 ? 2.4 : etat.fov > 15 ? 3.6 : etat.fov > 4 ? 5.5 : 8);
    let n = 0;
    for (let i = 0; i < D.etoiles.n && n < 80; i++) {
      if (D.etoiles.mag[i] > lim) break; // trié par magnitude
      const vS = appliquer(M, vEtoile(i));
      if (sousHorizon(vS)) continue;
      const q = ecran(vS, 0);
      if (!q) continue;
      const nom = etat.fov < 20 ? nomEtoile(i) : nomCourtEtoile(i);
      if (!nom || nom.startsWith('HIP') || (sel?.type === 'etoile' && sel.i === i)) continue;
      if (texte(nom, q[0] + 7, q[1] - 5, '#d5defc', fs(13))) n++;
    }
  }
  // Ciel profond
  if (reg.couches.dso) {
    const cosChamp = Math.cos(Math.min(89, camera.fov * Math.hypot(W, H) / H * 0.6) * DEG);
    const dirJ = appliquerT(M, [avant.x, avant.y, avant.z]);
    const pxr = pxParRad();
    const imagesVisibles = images.some((im) => im.mat.uniforms.uOpacite.value > 0.3);
    let n = 0;
    for (const o of DSO) {
      if (!visibleAuZoom(o, etat.fov) || !accepte(o, FILTRE_DEFAUT, null)) continue;
      if (etat.fov > 45 && !o.cats.has('M') && !o.cats.has('C')) continue;
      if (o.v[0] * dirJ[0] + o.v[1] * dirJ[1] + o.v[2] * dirJ[2] < cosChamp) continue;
      const vS = appliquer(M, o.v);
      if (sousHorizon(vS)) continue;
      const q = ecran(vS);
      if (!q) continue;
      const rMaj = Math.max(4, (o.maj / 120) * DEG * pxr), rMin = o.min > 0 ? Math.max(o.famille === 'gal' ? 2 : 4, (o.min / 120) * DEG * pxr) : rMaj;
      if (rMaj > Math.max(W, H) * 2) continue;
      pointables.push({ s: { type: 'dso', o }, v: o.v, r: Math.min(rMaj / pxr / DEG, 2) });
      const coul = COULEURS[o.famille];
      ctx.globalAlpha = (o.cats.has('M') || o.cats.has('C') ? 0.9 : 0.6) * (imagesVisibles && rMaj > 30 ? 0.35 : 1) * (0.4 + 0.6 * obscurite);
      ctx.strokeStyle = coul; ctx.lineWidth = 1.2;
      ctx.save(); ctx.translate(q[0], q[1]);
      // orientation : direction du nord céleste à l'écran
      const ra = o.ra * DEG, dec = o.dec * DEG;
      const nord: Vec3 = [o.v[0] - Math.sin(dec) * Math.cos(ra) * 1e-3, o.v[1] - Math.sin(dec) * Math.sin(ra) * 1e-3, o.v[2] + Math.cos(dec) * 1e-3];
      const qn = ecran(appliquer(M, nord), 1e6);
      const angN = qn ? Math.atan2(qn[1] - q[1], qn[0] - q[0]) : -Math.PI / 2;
      ctx.beginPath();
      if (o.famille === 'gal' || o.famille === 'dn') { ctx.rotate(angN + Math.PI / 2 - o.pa * DEG); ctx.ellipse(0, 0, rMin, rMaj, 0, 0, Math.PI * 2); }
      else if (o.famille === 'gc') { ctx.arc(0, 0, rMaj, 0, Math.PI * 2); ctx.moveTo(-rMaj, 0); ctx.lineTo(rMaj, 0); ctx.moveTo(0, -rMaj); ctx.lineTo(0, rMaj); }
      else if (o.famille === 'oc') { ctx.setLineDash([3, 3]); ctx.arc(0, 0, rMaj, 0, Math.PI * 2); }
      else if (o.famille === 'pn') { ctx.arc(0, 0, rMaj * 0.6, 0, Math.PI * 2); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { ctx.moveTo(a * rMaj * 0.6, b * rMaj * 0.6); ctx.lineTo(a * rMaj, b * rMaj); } }
      else { ctx.rect(-rMaj * 0.8, -rMaj * 0.8, rMaj * 1.6, rMaj * 1.6); }
      ctx.stroke(); ctx.setLineDash([]); ctx.restore();
      ctx.globalAlpha = 1;
      if (reg.couches.noms && n < (etat.fov > 60 ? 40 : 120) && !(sel?.type === 'dso' && sel.o === o)) {
        const titre = RECITS_DSO[designation(o)]?.titre;
        const lbl = etat.fov < 30 && (titre || o.nom) ? `${designation(o)} ${titre ?? o.nom}` : designation(o);
        if (texte(lbl, q[0] + Math.min(rMaj, 60) * 0.7 + 4, q[1] + 4, coul, fs(12))) n++;
      }
    }
  }

}

// ---------------------------------------------------------------- Boucle

const elVisee = $('#visee', scene);
let tPrec = performance.now(), tVisee = 0, tFiche = 0, tConseilJour = 0;

function majCamera() {
  camera.fov = champVertical();
  camera.updateProjectionMatrix();
  if (etat.gyro && qCible) {
    qOrient.slerp(qCible, 0.25);
    camera.quaternion.copy(qOrient);
    const d = new THREE.Vector3(0, 0, -1).applyQuaternion(qOrient);
    const aa = azAltScene([d.x, d.y, d.z]); etat.az = aa.az; etat.alt = aa.alt;
  } else {
    camera.rotation.set(etat.alt * DEG, -etat.az * DEG, 0, 'YXZ');
    qOrient.copy(camera.quaternion);
  }
  camera.updateMatrixWorld();
  camera.getWorldDirection(avant);
}

function boucle(now: number) {
  const dt = Math.min(0.25, (now - tPrec) / 1000);
  tPrec = now;
  // Temps simulé
  if (etat.tempsReel) etat.t = Date.now();
  else etat.t += dt * 1000 * VITESSES[etat.iVitesse];
  const date = new Date(etat.t);

  // Inertie du glisser
  if (!pointeurs.size && (Math.abs(inertie.az) > 0.05 || Math.abs(inertie.alt) > 0.05)) {
    bougerVue(inertie.az, inertie.alt); inertie.az *= 0.92; inertie.alt *= 0.92; apresMouvement();
  }

  M = matriceCiel(date, lieu);
  majCeleste(C, M);
  if (Math.abs(etat.t - tCorps) > 1500 * Math.max(1, Math.abs(VITESSES[etat.iVitesse]) / 600) || !corps.length) { corps = corpsDuCiel(date, lieu); tCorps = etat.t; }

  pasAnimation(now);
  if (!anim && etat.suivi && !etat.gyro && !pointeurs.size) {
    const s = azAltScene(appliquer(M, etat.suivi)); etat.az = s.az; etat.alt = Math.max(-89.5, Math.min(89.5, s.alt));
  }
  majCamera();

  // Éclat du ciel
  const soleil = corps[0], lune = corps[1];
  const vSol = appliquer(M, soleil.v), vLune = appliquer(M, lune.v);
  const hSol = azAltScene(vSol).alt, hLune = azAltScene(vLune).alt;
  const atmo = reg.couches.atmo;
  const hSolEff = atmo ? hSol : -90;
  const perte = atmo ? perteLune(hLune, lune.phase) : 0;
  magLimCourante = magLimite(etat.fov, hSolEff, perte, atmo ? reg.pollution : 0);
  const obscurite = Math.max(0, Math.min(1, (-hSolEff - 4) / 12));

  const u = C.ciel.uniforms;
  (u.uSoleil.value as THREE.Vector3).set(...vSol); u.uHs.value = hSol;
  (u.uLune.value as THREE.Vector3).set(...vLune); u.uLuneEclat.value = hLune > -1 ? lune.phase * Math.min(1, (hLune + 1) / 10) : 0;
  u.uPollution.value = reg.pollution; u.uAtmo.value = atmo ? 1 : 0;

  const ue = C.etoiles.uniforms;
  ue.uMagLim.value = magLimCourante;
  ue.uTaille.value = DPR * reg.taille * (etat.projection ? 1.25 : 1) * (W < 700 ? 0.9 : 1);
  ue.uTemps.value = now / 1000;
  ue.uScint.value = reg.scint && MOUVEMENT ? 1 : 0;
  ue.uAtmo.value = atmo ? 1 : 0;
  const opImages = images.reduce((m, im) => Math.max(m, im.mat.uniforms.uOpacite.value as number), 0);
  ue.uEclat.value = 1 - opImages * 0.45;

  const voieZoom = Math.min(1, Math.max(0, (etat.fov - 0.5) / 3));
  C.voie.uniforms.uEclat.value = reg.couches.voie ? (atmo ? obscurite * Math.max(0.15, 1 - reg.pollution * 0.3) * (1 - perte / 2.2) : 1) * voieZoom * (C.voie.uniforms.uPrete.value ? 1.1 : 1) : 0;

  C.sol.uniforms.uJour.value = atmo ? Math.max(0, Math.min(1, (hSol + 4) / 10)) : 0;
  C.sol.uniforms.uLuneEclat.value = u.uLuneEclat.value;

  const ext = (v: Vec3): [number, number, number] => {
    if (!atmo) return [1, 1, 1];
    const h = azAltScene(appliquer(M, v)).alt;
    const X = Math.min(40, masseAir(h));
    const f = Math.pow(10, -0.4 * 0.22 * (X - 1));
    return [f, Math.pow(f, 1.3), Math.pow(f, 1.9)];
  };
  majPlanetes(C, corps, pxParRad(), ext);

  // Images du relevé : fondu
  const obsImg = atmo ? Math.max(0, Math.min(1, (-hSol + 2) / 10)) : 1;
  gererImages(now, obsImg);
  for (const im of images) {
    const cible = im.cible * obsImg;
    const o = im.mat.uniforms.uOpacite.value as number;
    im.mat.uniforms.uOpacite.value = o + (cible - o) * Math.min(1, dt * 3);
  }

  renderer.render(C.scene, camera);
  dessinerEtiquettes(obscurite);
  pasVisite(now);

  // Textes de l'interface (quelques fois par seconde)
  if (now - tVisee > 250) {
    tVisee = now;
    elHeure.textContent = date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: VITESSES[etat.iVitesse] === 1 ? '2-digit' : undefined });
    elJour.textContent = date.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const centreJ = appliquerT(M, [avant.x, avant.y, avant.z]);
    const aa = azAltScene([avant.x, avant.y, avant.z]), rd = raDecDeVec(centreJ);
    elVisee.innerHTML = `Regard <b>${cardinal(aa.az)} ${nf(aa.az, 0)}°</b>, hauteur <b>${nf(aa.alt, 0)}°</b><br/>α ${fmtRa(rd.ra)} · δ ${fmtDec(rd.dec)}<br/>Champ <b>${fmtAngle(etat.fov)}</b> · étoiles jusqu’à la mag. <b>${nf(Math.min(magLimCourante, 8), 1)}</b>${etat.suivi ? ' · <span style="color:var(--vert)">suivi</span>' : ''}`;
    if (etat.tempsReel && Math.abs(Date.now() - etat.t) > 2000) etat.tempsReel = false;
  }
  if (etat.selection && fiche.classList.contains('ouverte') && now - tFiche > 5000) { tFiche = now; remplirFiche(etat.selection); }
  if (atmo && hSol > -2 && now - tConseilJour > 60000 && !visite) {
    tConseilJour = now;
    conseil(`Il fait jour à ${date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })} : les étoiles sont noyées dans la lumière. <button id="c-nuit">Aller à la nuit</button><button id="c-atmo">Couper l’atmosphère</button>`, 9000);
    elConseil.querySelector('#c-nuit')?.addEventListener('click', () => {
      const n = A.SearchAltitude(A.Body.Sun, new A.Observer(lieu.lat, lieu.lon, lieu.alt), -1, new Date(etat.t), 2, -18);
      if (n) { etat.t = n.date.getTime() + 30 * 60e3; etat.tempsReel = false; etat.iVitesse = 6; majVitesse(); tCorps = 0; }
      elConseil.classList.remove('visible');
    });
    elConseil.querySelector('#c-atmo')?.addEventListener('click', () => { basculer('atmo'); elConseil.classList.remove('visible'); });
  }
  requestAnimationFrame(boucle);
}

// ---------------------------------------------------------------- Démarrage

async function demarrer() {
  majBoutons(); majVitesse();
  const params = new URLSearchParams(location.search);
  const q = params.get('objet');
  const tDemande = params.get('date') ? new Date(params.get('date')!).getTime() : NaN;
  if (Number.isFinite(tDemande)) { etat.t = tDemande; etat.tempsReel = false; majVitesse(); }
  const [donnees, dso] = await Promise.all([chargerDonnees(), chargerDso()]);
  D = donnees; DSO = dso;
  for (const c of D.constellations) { genitifs.set(c.id, c.gen); consParId.set(c.id, c); }
  for (let i = 0; i < D.etoiles.n; i++) idxHip.set(D.etoiles.hip[i], i);
  remplirEtoiles(C, D.etoiles.vec, D.etoiles.mag, D.etoiles.bv, D.etoiles.n);
  remplirConstellations(C, D.constellations.flatMap((c) => c.linesV as Vec3[][]));
  corps = corpsDuCiel(new Date(etat.t), lieu); tCorps = etat.t;
  M = matriceCiel(new Date(etat.t), lieu);
  creerPlanetes(C, corps, document.baseURI);
  construireIndex();
  // Vue de départ : le sud, ou l'objet demandé dans l'adresse (?objet=M 31)
  if (params.get('fov')) etat.fov = Math.max(FOV_MIN, Math.min(FOV_MAX, Number(params.get('fov')) || etat.fov));
  if (params.get('az')) etat.az = Number(params.get('az')) || 0;
  if (params.get('alt')) etat.alt = Number(params.get('alt')) || 0;
  requestAnimationFrame(boucle);
  $('#chargement', scene).classList.add('fini');
  chargerVoieLactee();
  if (q) { chercher(q); if (resultats[0]) validerRecherche(0); listeRes.classList.remove('ouvert'); }
  if (params.has('projection')) basculerProjection(true);
}
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register(new URL('sw.js', document.baseURI)).catch(() => {});
}
demarrer().catch((err) => {
  $('#chargement', scene).textContent = `Le ciel n’a pas pu être chargé (${err?.message ?? err}). Vérifiez que votre navigateur accepte WebGL.`;
});
