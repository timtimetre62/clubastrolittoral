// Espace membres : profil, progression et badges, carnet d'observation, galerie et vue du club.
// Version sans serveur : tout reste sur l'appareil ; les membres s'échangent des fiches (fichiers) que l'animateur rassemble.
import { entete, esc, $, lire, ecrire, lieuCourant } from './commun';
import { NIVEAUX, TOUTES_LECONS } from './formation-data';
import { avancement, type Progression } from './formation-calc';
import { INSTRUMENTS_CLUB } from '../soiree';
import type { Materiel } from '../materiel';
import {
  type Profil, type Observation, type Photo, type EtatClub, CLUB_VIDE, COULEURS, nouvelId, normaliserObjet, statsCarnet,
  badgesActivite, creerFiche, lireFichier, fusionnerFiche, creerPack, nomFichier, tailleReduite,
} from './membres-calc';
import * as EL from './en-ligne';

entete('membres.html');

// ---------------------------------------------------------------- Stockage : petites données dans localStorage, photos et club dans IndexedDB

const base = new Promise<IDBDatabase | null>((ok) => {
  try {
    const r = indexedDB.open('espaceMembres', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ok(null);
  } catch { ok(null); }
});
async function idbLire<T>(cle: string, defaut: T): Promise<T> {
  const db = await base;
  if (!db) return defaut;
  return new Promise((ok) => {
    const r = db.transaction('kv').objectStore('kv').get(cle);
    r.onsuccess = () => ok((r.result as T) ?? defaut);
    r.onerror = () => ok(defaut);
  });
}
async function idbEcrire(cle: string, v: unknown): Promise<boolean> {
  const db = await base;
  if (!db) return false;
  return new Promise((ok) => {
    const t = db.transaction('kv', 'readwrite');
    t.objectStore('kv').put(v, cle);
    t.oncomplete = () => ok(true);
    t.onerror = t.onabort = () => ok(false);
  });
}

let moi = lire<Profil | null>('membreProfil', null);
let carnet = lire<Observation[]>('carnet', []);
const progression = () => lire<Progression>('parcours', { faites: {}, quiz: {} });
let mesPhotos: Photo[] = [];
let club: EtatClub = CLUB_VIDE;

const sauverCarnet = () => ecrire('carnet', carnet);
const sauverPhotos = async () => { if (!(await idbEcrire('mesPhotos', mesPhotos))) alerte('Photo non enregistrée : la mémoire du navigateur est pleine ou indisponible.'); };
const sauverClub = () => idbEcrire('club', club);

/** Le club tel que l'appareil le connaît, avec ma fiche à jour par-dessus. */
function vueClub(): EtatClub {
  if (EL.enLigne && compte && serveur) {
    // En ligne : le club vient du serveur, mon carnet et mes photos pas encore envoyées viennent de l'appareil.
    const e = serveur.etat, mesIds = new Set(carnet.map((o) => o.id)), envoyees = new Set(e.photos.map((p) => p.id));
    const membres = moi ? { ...e.membres, [moi.id]: { profil: moi, progression: progression(), recu: new Date().toISOString() } } : e.membres;
    return {
      membres,
      observations: [...e.observations.filter((o) => o.partage && !mesIds.has(o.id)), ...carnet.filter((o) => o.partage)],
      photos: [...e.photos, ...mesPhotos.filter((p) => !envoyees.has(p.id))],
    };
  }
  return moi ? fusionnerFiche(club, creerFiche(moi, progression(), carnet, mesPhotos)) : club;
}

// ---------------------------------------------------------------- En ligne : compte et synchronisation

let compte: EL.Compte | null = null;
let serveur: EL.ClubEnLigne | null = null;
let syncEnCours: Promise<void> | null = null;
/** Ce qui a déjà été envoyé : observation → date de modification, photos envoyées, suppressions à faire. */
let obsEnvoyees = lire<Record<string, number>>('carnetEnvoye', {});
let obsSupprimees = lire<string[]>('carnetSupprime', []);
let photosEnvoyees = lire<string[]>('photosEnvoyees', []);
const sauverSync = () => { ecrire('carnetEnvoye', obsEnvoyees); ecrire('carnetSupprime', obsSupprimees); ecrire('photosEnvoyees', photosEnvoyees); };

function synchroniser(): Promise<void> {
  syncEnCours ??= (async () => {
    try { await faireSync(); } catch (err) { alerte(`Synchronisation impossible pour l’instant : ${(err as Error).message}`); }
    finally { syncEnCours = null; }
  })();
  return syncEnCours;
}

async function faireSync() {
  if (!compte) return;
  const uid = compte.id;
  let fiche = await EL.maFiche(uid);
  if (!moi && fiche) {
    // Nouvel appareil : on retrouve sa fiche.
    moi = fiche.profil; ecrire('membreProfil', moi);
  }
  if (moi && moi.id !== uid) {
    // La fiche locale devient celle du compte.
    moi = { ...moi, id: uid };
    carnet = carnet.map((o) => ({ ...o, auteur: uid })); mesPhotos = mesPhotos.map((p) => ({ ...p, auteur: uid }));
    ecrire('membreProfil', moi); sauverCarnet(); await sauverPhotos();
  }
  if (!moi) return;
  // Progression : on garde le meilleur des deux appareils.
  const prog = progression();
  if (fiche) {
    for (const [k, v] of Object.entries(fiche.progression.faites ?? {})) prog.faites[k] ??= v;
    for (const [k, v] of Object.entries(fiche.progression.quiz ?? {})) prog.quiz[k] = Math.max(prog.quiz[k] ?? 0, v);
    ecrire('parcours', prog);
  }
  if (!fiche || fiche.profil.maj < moi.maj || JSON.stringify(fiche.progression) !== JSON.stringify(prog)) { await EL.enregistrerFiche(moi, prog); fiche = await EL.maFiche(uid); }
  const aEnvoyer = carnet.filter((o) => obsEnvoyees[o.id] !== o.maj);
  await EL.envoyerObservations(aEnvoyer);
  for (const o of aEnvoyer) obsEnvoyees[o.id] = o.maj;
  await EL.supprimerObservations(obsSupprimees);
  obsSupprimees = [];
  sauverSync();
  for (const ph of mesPhotos.filter((x) => !photosEnvoyees.includes(x.id))) {
    await EL.envoyerPhoto(ph);
    photosEnvoyees.push(ph.id); sauverSync();
  }
  // Les photos sont maintenant sur le serveur : l'appareil n'a plus besoin d'en garder une copie.
  mesPhotos = mesPhotos.filter((x) => !photosEnvoyees.includes(x.id)); await sauverPhotos();
  serveur = await EL.chargerClub(uid);
  // Observations notées sur un autre appareil.
  const ici = new Set(carnet.map((o) => o.id));
  const ailleurs = serveur.etat.observations.filter((o) => o.auteur === uid && !ici.has(o.id) && !obsSupprimees.includes(o.id));
  if (ailleurs.length) {
    carnet = [...carnet, ...ailleurs.map((o) => ({ ...o, auteurPseudo: moi!.pseudo }))];
    for (const o of ailleurs) obsEnvoyees[o.id] = o.maj;
    sauverCarnet(); sauverSync();
  }
}

/** Panneau de connexion (en ligne) ou d'état du compte. */
function panneauCompte(): string {
  if (!EL.enLigne) return '';
  if (!compte) {
    return `<section class="panneau" style="margin-bottom:20px"><h2>Se connecter au club</h2>
      <p class="note" style="margin-top:0">Entrez votre adresse e-mail : vous recevez un lien de connexion, sans mot de passe. Votre fiche, votre carnet et vos photos sont alors partagés avec les membres du club et retrouvés sur tous vos appareils.</p>
      <form class="ligne" id="f-connexion"><label style="flex:1;min-width:220px">Adresse e-mail<input name="email" type="email" required autocomplete="email"></label><button class="principal" type="submit">Recevoir mon lien</button></form></section>`;
  }
  const m = serveur?.moi;
  const etat = !m ? 'Créez votre fiche ci-dessous pour rejoindre le club en ligne.'
    : !m.valide ? 'Votre fiche attend la validation d’un animateur du club. En attendant, votre carnet est déjà sauvegardé en ligne.'
      : m.animateur ? 'Membre validé, animateur.' : 'Membre validé.';
  return `<section class="panneau" style="margin-bottom:20px"><div class="ligne" style="align-items:center">
    <div style="flex:1;min-width:220px"><b>Connecté</b> <span class="note">${esc(compte.email)}</span><br><span class="note">${etat}</span></div>
    <button id="synchro">Synchroniser</button><button id="deconnexion">Se déconnecter</button></div></section>`;
}

function activerCompte() {
  $<HTMLFormElement>('#f-connexion')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.currentTarget as HTMLFormElement, b = f.querySelector('button')!;
    b.disabled = true;
    try { await EL.envoyerLien(valeur(f, 'email')); alerte('Lien envoyé : ouvrez l’e-mail sur cet appareil pour vous connecter.'); }
    catch (err) { alerte(`Envoi impossible : ${(err as Error).message}`); b.disabled = false; }
  });
  $('#synchro')?.addEventListener('click', async () => { await synchroniser(); alerte('Synchronisé avec le club.'); rafraichir(); });
  $('#deconnexion')?.addEventListener('click', async () => { await EL.deconnecter(); });
}

/** Mes photos, qu'elles soient encore sur l'appareil ou déjà sur le serveur. */
const toutesMesPhotos = () => vueClub().photos.filter((p) => p.auteur === moi?.id);

const rafraichir = () => montrer(location.hash.slice(1) || 'profil');

// ---------------------------------------------------------------- Mise en page

const app = document.createElement('main');
app.className = 'page';
document.body.append(app);
const style = document.createElement('style');
style.textContent = `
  .onglets { display: flex; gap: 6px; flex-wrap: wrap; margin: 6px 0 20px; }
  .onglets button[aria-selected=true] { background: var(--accent); color: #1b1500; border-color: var(--accent); font-weight: 700; }
  .vue[hidden] { display: none; }
  .avatar { width: var(--t, 56px); height: var(--t, 56px); border-radius: 50%; display: grid; place-items: center; flex: none; font-weight: 850; color: #0a0d1f;
    font-size: calc(var(--t, 56px) * .4); background: radial-gradient(circle at 30% 30%, #fff8, transparent 60%), var(--c); box-shadow: 0 8px 26px -10px var(--c); }
  .carte-membre { display: flex; gap: 18px; align-items: center; flex-wrap: wrap; }
  .carte-membre h2 { margin: 0; font-size: 28px; }
  .puces { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 6px; }
  .puce { font-size: 13px; padding: 2px 10px; border-radius: 20px; background: #ffffff12; border: 1px solid #ffffff1f; color: var(--doux); }
  .grille-profil { display: grid; grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr); gap: 20px; margin-top: 20px; align-items: start; }
  .chiffres { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 130px), 1fr)); gap: 10px; margin: 12px 0; }
  .chiffres div { background: #00000033; border: 1px solid #ffffff14; border-radius: 12px; padding: 10px 12px; }
  .chiffres small { display: block; color: var(--doux); font-size: 13px; }
  .chiffres b { font-size: 24px; font-variant-numeric: tabular-nums; }
  .barre { height: 8px; border-radius: 8px; background: #ffffff14; overflow: hidden; margin: 4px 0 12px; }
  .barre i { display: block; height: 100%; border-radius: inherit; background: var(--c, var(--accent)); }
  .badges { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 200px), 1fr)); gap: 10px; }
  .badge { display: flex; gap: 10px; align-items: center; padding: 8px 12px 8px 8px; border-radius: 14px; background: #ffffff08; border: 1px solid #ffffff14; color: var(--doux); font-size: 14px; line-height: 1.25; }
  .badge i { width: 34px; height: 34px; border-radius: 50%; flex: none; display: grid; place-items: center; font-style: normal; font-size: 16px; background: #ffffff14; color: #ffffff55; }
  .badge b { display: block; color: var(--doux); font-size: 15px; }
  .badge.gagne { border-color: var(--c); background: linear-gradient(135deg, color-mix(in srgb, var(--c) 22%, transparent), #ffffff05); color: #dfe6ff; }
  .badge.gagne b { color: #fff; }
  .badge.gagne i { background: var(--c); color: #0a0d1f; box-shadow: 0 0 18px -4px var(--c); }
  .messier { display: grid; grid-template-columns: repeat(auto-fill, minmax(38px, 1fr)); gap: 4px; }
  .messier span { aspect-ratio: 1; display: grid; place-items: center; border-radius: 8px; font-size: 11px; background: #ffffff08; color: #ffffff55; font-variant-numeric: tabular-nums; }
  .messier span.vu { background: #ffd16633; color: #fff; box-shadow: inset 0 0 0 1px #ffd166aa; font-weight: 700; }
  form.fiche { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 210px), 1fr)); gap: 12px; }
  form.fiche .large { grid-column: 1 / -1; }
  textarea { font: inherit; font-size: 16px; color: var(--texte); background: #040716; border: 1px solid var(--bord); border-radius: 10px; padding: 9px 12px; min-height: 90px; resize: vertical; }
  label.case { flex-direction: row; align-items: center; gap: 8px; color: var(--texte); }
  label.case input { width: 20px; height: 20px; }
  .pratiques { display: flex; gap: 14px; flex-wrap: wrap; }
  .actions { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; margin-top: 4px; }
  .obs { list-style: none; padding: 0; margin: 0; display: grid; gap: 10px; }
  .obs li { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 4px 14px; align-items: start; padding: 12px 14px; border-radius: 14px; background: #ffffff08; border: 1px solid #ffffff14; }
  .obs .quand { grid-row: span 2; text-align: center; min-width: 54px; line-height: 1.1; color: var(--doux); font-size: 13px; }
  .obs .quand b { display: block; font-size: 22px; color: #fff; }
  .obs .titre { font-weight: 700; font-size: 17px; }
  .obs .titre small { font-weight: 400; color: var(--doux); font-size: 14px; }
  .obs .notes { grid-column: 2 / -1; color: #cfd6f5; font-size: 15px; white-space: pre-wrap; }
  .obs .outils-obs { display: flex; gap: 6px; }
  .obs .outils-obs button { min-height: 44px; padding: 4px 10px; font-size: 14px; }
  .etoiles-note { color: var(--accent); letter-spacing: 1px; }
  .galerie { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 230px), 1fr)); gap: 14px; }
  .galerie button { display: block; padding: 0; border-radius: 16px; overflow: hidden; background: #02040d; text-align: left; min-height: 0; border: 1px solid #ffffff1a; }
  .galerie img { width: 100%; aspect-ratio: 4 / 3; object-fit: cover; display: block; transition: transform .4s; }
  .galerie button:hover img { transform: scale(1.04); }
  .galerie span { display: block; padding: 8px 12px 10px; font-size: 14px; color: var(--doux); }
  .galerie span b { display: block; color: #fff; font-size: 15px; }
  dialog.visionneuse { max-width: min(1200px, 96vw); width: 100%; padding: 0; border: 1px solid #ffffff2a; border-radius: 18px; background: #050818; color: var(--texte); }
  dialog.visionneuse::backdrop { background: #000c; }
  dialog.visionneuse img { width: 100%; max-height: 72vh; object-fit: contain; display: block; background: #000; }
  dialog.visionneuse .legende { padding: 14px 18px 18px; display: grid; gap: 4px; }
  .membres { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr)); gap: 12px; }
  .membres > div { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 6px 14px; align-items: center; padding: 14px; border-radius: 16px; background: #ffffff08; border: 1px solid #ffffff14; }
  .membres small { color: var(--doux); font-size: 13px; }
  .membres .barre { grid-column: 1 / -1; margin: 0; height: 6px; }
  .etapes { margin: 0; padding-left: 22px; color: #cfd6f5; }
  .etapes li { margin-bottom: 6px; }
  .alerte { position: fixed; left: 50%; bottom: 24px; translate: -50% 0; z-index: 30; max-width: min(560px, 92vw); padding: 12px 18px; border-radius: 14px;
    background: #10183aee; border: 1px solid var(--accent); box-shadow: 0 20px 50px -20px #000; animation: monte .3s both; }
  .vide { color: var(--doux); padding: 18px; text-align: center; border: 1px dashed #ffffff26; border-radius: 14px; }
  @media (max-width: 800px) { .grille-profil { grid-template-columns: minmax(0, 1fr); } .obs li { grid-template-columns: auto minmax(0, 1fr); } .obs .outils-obs { grid-column: 2; } }`;
document.head.append(style);

function alerte(t: string) {
  document.querySelector('.alerte')?.remove();
  const d = document.createElement('div');
  d.className = 'alerte'; d.setAttribute('role', 'status'); d.textContent = t;
  document.body.append(d);
  setTimeout(() => d.remove(), 4500);
}

/** Un second appui dans les 4 s confirme (pas de boîte de dialogue bloquante). */
function confirmer(b: HTMLButtonElement, action: () => void) {
  if (b.dataset.arme) { action(); return; }
  const t = b.textContent;
  b.dataset.arme = '1'; b.textContent = 'Sûr ? Appuyez encore';
  setTimeout(() => { delete b.dataset.arme; b.textContent = t; }, 4000);
}

const initiales = (p: string) => p.trim().split(/[\s-]+/).slice(0, 2).map((m) => m[0]?.toUpperCase() ?? '').join('') || '?';
const avatar = (p: Profil, t = 56) => `<span class="avatar" style="--c:${p.couleur};--t:${t}px">${esc(initiales(p.pseudo))}</span>`;
const notes5 = (n: number) => `<span class="etoiles-note" aria-label="${n} sur 5">${'★'.repeat(n)}${'☆'.repeat(5 - n)}</span>`;
const dateFr = (d: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' }) => {
  const x = new Date(d);
  return Number.isNaN(x.getTime()) ? d : x.toLocaleDateString('fr-FR', opts);
};
const maintenantLocal = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
const valeur = (f: HTMLFormElement, n: string) => ((f.elements.namedItem(n) as HTMLInputElement | null)?.value ?? '').trim();

const OBJETS_COURANTS = ['M1 Nébuleuse du Crabe', 'M13 Amas d’Hercule', 'M27 Nébuleuse de l’Haltère', 'M31 Galaxie d’Andromède', 'M33 Galaxie du Triangle',
  'M42 Nébuleuse d’Orion', 'M45 Pléiades', 'M51 Galaxie du Tourbillon', 'M57 Nébuleuse de la Lyre', 'M81 Galaxie de Bode', 'M82 Galaxie du Cigare',
  'M101 Galaxie du Moulinet', 'NGC 869 Double amas de Persée', 'NGC 7000 Nébuleuse North America', 'IC 434 Tête de Cheval', 'NGC 6960 Dentelles du Cygne',
  'Lune', 'Jupiter', 'Saturne', 'Mars', 'Vénus', 'Soleil (avec filtre)', 'Albiréo', 'Mizar et Alcor', 'ISS'];

function instrumentsConnus(): string[] {
  const perso = lire<Materiel | null>('materiel', null)?.instruments.map((i) => i.nom) ?? [];
  return [...new Set([...perso, ...INSTRUMENTS_CLUB.map((i) => `${i.nom} (club)`), 'Jumelles', 'Œil nu'])];
}

// ---------------------------------------------------------------- Squelette et onglets

const ONGLETS: [string, string][] = [['profil', 'Mon profil'], ['carnet', 'Mon carnet'], ['galerie', 'Galerie du club'], ['club', 'Le club']];
app.innerHTML = `
  <h1>Espace membres</h1>
  <p class="intro">Votre fiche de membre, votre progression dans le parcours de formation, votre carnet d’observation et la galerie du club. ${EL.enLigne ? 'Connectez-vous avec votre adresse e-mail pour partager avec les membres du club et retrouver vos données sur tous vos appareils.' : 'Tout reste sur cet appareil ; pour partager, vous échangez votre fiche avec le club (onglet « Le club »).'}</p>
  <div class="onglets" role="tablist">${ONGLETS.map(([v, t]) => `<button role="tab" data-v="${v}" aria-selected="false">${t}</button>`).join('')}</div>
  ${ONGLETS.map(([v]) => `<section class="vue" id="v-${v}" hidden></section>`).join('')}
  <dialog class="visionneuse" id="visionneuse"></dialog>
  <datalist id="dl-objets">${OBJETS_COURANTS.map((o) => `<option value="${esc(o)}">`).join('')}</datalist>
  <datalist id="dl-instruments">${instrumentsConnus().map((o) => `<option value="${esc(o)}">`).join('')}</datalist>`;


function montrer(v: string) {
  if (!ONGLETS.some(([o]) => o === v)) v = 'profil';
  if (!moi) v = 'profil';

  app.querySelectorAll<HTMLButtonElement>('[role=tab]').forEach((b) => { b.setAttribute('aria-selected', String(b.dataset.v === v)); b.disabled = !moi && b.dataset.v !== 'profil'; });
  // Les vues cachées sont vidées : un seul formulaire à la fois dans la page.
  app.querySelectorAll<HTMLElement>('.vue').forEach((s) => { s.hidden = s.id !== `v-${v}`; if (s.hidden) s.innerHTML = ''; });
  ({ profil: vueProfil, carnet: vueCarnet, galerie: vueGalerie, club: vueLeClub } as Record<string, () => void>)[v]();
  if (location.hash.slice(1) !== v) history.replaceState(null, '', `#${v}`);
}
app.querySelector('.onglets')!.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[role=tab]');
  if (b) montrer(b.dataset.v!);
});
addEventListener('hashchange', () => montrer(location.hash.slice(1)));

// ---------------------------------------------------------------- Mon profil

function formulaireProfil(p: Profil | null): string {
  const pseudo = p?.pseudo ?? lire<string>('quizNom', '');
  const prat = p?.pratique ?? [];
  const couleur = p?.couleur ?? COULEURS[Math.floor(Math.random() * COULEURS.length)];
  return `<section class="panneau">
    <h2>${p ? 'Modifier ma fiche' : 'Créer ma fiche de membre'}</h2>
    ${p ? '' : `<p class="note">Votre pseudo est celui que les autres verront dans la galerie, le carnet commun et l’Astro-Quiz. ${EL.enLigne ? 'Votre fiche n’est visible que des membres validés du club.' : 'Aucune adresse ni mot de passe : la fiche reste sur cet appareil.'}</p>`}
    <form class="fiche" id="f-profil">
      <label>Pseudo<input name="pseudo" required maxlength="40" value="${esc(pseudo)}" autocomplete="nickname"></label>
      <label>Au club depuis<input name="depuis" type="month" value="${esc(p?.depuis ?? new Date().toISOString().slice(0, 7))}"></label>
      <label>Mon instrument principal<input name="instrument" list="dl-instruments" maxlength="120" value="${esc(p?.instrument ?? '')}" placeholder="Newton 200/1000, jumelles…"></label>
      <label>Couleur<input name="couleur" type="color" value="${esc(couleur)}" style="min-height:44px;padding:4px"></label>
      <div class="large"><span class="note">Ce que je pratique</span><div class="pratiques">${(['visuel', 'astrophoto', 'dessin', 'grand public'] as const).map((x) =>
        `<label class="case"><input type="checkbox" name="pratique" value="${x}"${prat.includes(x) ? ' checked' : ''}>${x === 'grand public' ? 'Animations grand public' : x[0].toUpperCase() + x.slice(1)}</label>`).join('')}</div></div>
      <label class="large">Quelques mots<textarea name="bio" maxlength="600" placeholder="Ce qui me plaît dans le ciel, ce que je cherche à apprendre…">${esc(p?.bio ?? '')}</textarea></label>
      <div class="actions large"><button class="principal" type="submit">${p ? 'Enregistrer' : 'Créer ma fiche'}</button>${p ? '<button type="button" id="annuler-profil">Annuler</button>' : ''}</div>
    </form></section>`;
}

function activerFormProfil() {
  const f = $<HTMLFormElement>('#f-profil');
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const pratique = [...f.querySelectorAll<HTMLInputElement>('[name=pratique]:checked')].map((c) => c.value) as Profil['pratique'];
    moi = { id: moi?.id ?? compte?.id ?? nouvelId('membre'), pseudo: valeur(f, 'pseudo'), depuis: valeur(f, 'depuis'), instrument: valeur(f, 'instrument'),
      couleur: valeur(f, 'couleur') || COULEURS[0], pratique, bio: valeur(f, 'bio'), maj: Date.now() };
    ecrire('membreProfil', moi);
    // Les entrées déjà notées suivent le nouveau pseudo.
    carnet = carnet.map((o) => ({ ...o, auteur: moi!.id, auteurPseudo: moi!.pseudo }));
    mesPhotos = mesPhotos.map((p) => ({ ...p, auteur: moi!.id, auteurPseudo: moi!.pseudo }));
    sauverCarnet(); void sauverPhotos();
    alerte('Fiche enregistrée.');
    montrer('profil');
    if (compte) void synchroniser().then(rafraichir);
  });
  $('#annuler-profil')?.addEventListener('click', () => montrer('profil'));
}

function vueProfil() {
  const s = $('#v-profil');
  if (!moi) { s.innerHTML = panneauCompte() + formulaireProfil(null); activerFormProfil(); activerCompte(); return; }
  const prog = progression(), ids = TOUTES_LECONS.map((l) => l.id), total = avancement(prog, ids);
  const st = statsCarnet(carnet);
  const quiz = lire<Record<string, { parties: number; justes: number; questions: number; victoires: number }>>('quizProfils', {})[moi.pseudo.trim().toLocaleLowerCase('fr').replace(/\s+/g, ' ')];
  const suivante = TOUTES_LECONS.find((l) => !prog.faites[l.id]);
  const badgesNiveau = NIVEAUX.map((n) => ({ titre: n.badge, detail: `Niveau ${n.titre}`, couleur: n.couleur, gagne: avancement(prog, n.lecons.map((l) => l.id)) === 1 }));
  const badges = [...badgesNiveau, ...badgesActivite(carnet, toutesMesPhotos())];
  s.innerHTML = `${compte ? '' : panneauCompte()}
    <section class="panneau carte-membre">${avatar(moi, 84)}
      <div style="flex:1"><h2>${esc(moi.pseudo)}</h2>
        <div class="note">${moi.depuis ? `Au club depuis ${esc(dateFr(`${moi.depuis}-01`, { month: 'long', year: 'numeric' }))}` : 'Membre du club'}${moi.instrument ? ` · ${esc(moi.instrument)}` : ''}</div>
        <div class="puces">${moi.pratique.map((p) => `<span class="puce">${esc(p)}</span>`).join('')}</div>
        ${moi.bio ? `<p style="margin:10px 0 0;color:#cfd6f5">${esc(moi.bio)}</p>` : ''}</div>
      <button id="modifier-profil">Modifier ma fiche</button></section>
    <div class="grille-profil">
      <div>
        <section class="panneau">
          <h2>Ma formation</h2>
          <div class="barre" style="--c:linear-gradient(90deg,#7fb2ff,#ffd166,#ff9ec9)"><i style="width:${(total * 100).toFixed(0)}%"></i></div>
          <p style="margin:0 0 10px"><b>${Math.round(total * 100)} %</b> du parcours · ${ids.filter((i) => prog.faites[i]).length} leçons sur ${ids.length}</p>
          ${NIVEAUX.map((n) => { const a = avancement(prog, n.lecons.map((l) => l.id)); return `<div style="--c:${n.couleur}"><small class="note">${esc(n.titre)} · ${Math.round(a * 100)} %</small><div class="barre"><i style="width:${(a * 100).toFixed(0)}%"></i></div></div>`; }).join('')}
          <a class="bouton" href="formation.html">${suivante ? `${total ? 'Continuer' : 'Commencer'} : ${esc(suivante.titre)}` : 'Revoir le parcours'}</a>
        </section>
        <section class="panneau" style="margin-top:20px">
          <h2>Mes badges</h2>
          <div class="badges">${badges.map((b) => `<div class="badge${b.gagne ? ' gagne' : ''}" style="--c:${b.couleur}"><i>${b.gagne ? '★' : '☆'}</i><div><b>${esc(b.titre)}</b>${esc(b.detail)}</div></div>`).join('')}</div>
        </section>
      </div>
      <div>
        <section class="panneau">
          <h2>Mon carnet en chiffres</h2>
          <div class="chiffres"><div><small>Observations</small><b>${st.observations}</b></div><div><small>Objets différents</small><b>${st.objets}</b></div>
            <div><small>Nuits</small><b>${st.nuits}</b></div><div><small>Photos</small><b>${toutesMesPhotos().length}</b></div></div>
          ${quiz ? `<p class="note" style="margin:0">Astro-Quiz sur cet appareil : ${quiz.parties} partie${quiz.parties > 1 ? 's' : ''}, ${quiz.justes} bonnes réponses sur ${quiz.questions}, ${quiz.victoires} victoire${quiz.victoires > 1 ? 's' : ''}.</p>` : ''}
        </section>
        <section class="panneau" style="margin-top:20px">
          <h2>Chasse aux Messier · ${st.messier.size} / 110</h2>
          <p class="note" style="margin-top:0">Chaque objet noté « M… » dans votre carnet s’allume.</p>
          <div class="messier">${Array.from({ length: 110 }, (_, i) => `<span class="${st.messier.has(i + 1) ? 'vu' : ''}">M${i + 1}</span>`).join('')}</div>
        </section>
      </div>
    </div>`;
  activerCompte();
  $('#modifier-profil').addEventListener('click', () => { s.innerHTML = formulaireProfil(moi); activerFormProfil(); });
}

// ---------------------------------------------------------------- Mon carnet d'observation

let enEdition: string | null = null;
let filtreCarnet = '';

function formulaireObs(o?: Observation): string {
  const lieu = lieuCourant().nom ?? 'Terrain du club';
  return `<form class="fiche" id="f-obs">
    <label>Date et heure<input name="date" type="datetime-local" required value="${esc(o?.date ?? maintenantLocal())}"></label>
    <label>Objet<input name="objet" list="dl-objets" required maxlength="120" value="${esc(o?.objet ?? '')}" placeholder="M42, Jupiter, NGC 7000…"></label>
    <label>Instrument<input name="instrument" list="dl-instruments" maxlength="120" value="${esc(o?.instrument ?? moi?.instrument ?? '')}"></label>
    <label>Oculaire ou caméra<input name="oculaire" maxlength="80" value="${esc(o?.oculaire ?? '')}" placeholder="25 mm, ASI585MC…"></label>
    <label>Lieu<input name="lieu" maxlength="120" value="${esc(o?.lieu ?? lieu)}"></label>
    <label>Transparence du ciel<select name="ciel">${[5, 4, 3, 2, 1].map((n) => `<option value="${n}"${(o?.ciel ?? 3) === n ? ' selected' : ''}>${'★'.repeat(n)} ${['', 'voilé', 'médiocre', 'correct', 'bon', 'excellent'][n]}</option>`).join('')}</select></label>
    <label>Stabilité (turbulence)<select name="turbulence">${[5, 4, 3, 2, 1].map((n) => `<option value="${n}"${(o?.turbulence ?? 3) === n ? ' selected' : ''}>${'★'.repeat(n)} ${['', 'très agitée', 'agitée', 'moyenne', 'stable', 'parfaite'][n]}</option>`).join('')}</select></label>
    <label class="large">Ce que j’ai vu<textarea name="notes" maxlength="4000" placeholder="Forme, détails, couleurs, ce qui a aidé (vision décalée, filtre)…">${esc(o?.notes ?? '')}</textarea></label>
    <div class="actions large">
      <label class="case"><input type="checkbox" name="partage"${o?.partage === false ? '' : ' checked'}>Partager avec le club</label>
      <span style="flex:1"></span>
      ${o ? '<button type="button" id="annuler-obs">Annuler</button>' : ''}<button class="principal" type="submit">${o ? 'Enregistrer' : 'Ajouter au carnet'}</button>
    </div></form>`;
}

function vueCarnet() {
  const s = $('#v-carnet');
  const st = statsCarnet(carnet);
  const ed = enEdition ? carnet.find((o) => o.id === enEdition) : undefined;
  s.innerHTML = `
    <section class="panneau"><h2>${ed ? 'Modifier l’observation' : 'Nouvelle observation'}</h2>${formulaireObs(ed)}</section>
    <div class="chiffres" style="margin-top:20px"><div><small>Observations</small><b>${st.observations}</b></div><div><small>Objets différents</small><b>${st.objets}</b></div>
      <div><small>Nuits</small><b>${st.nuits}</b></div><div><small>Messier</small><b>${st.messier.size} / 110</b></div></div>
    <div class="ligne" style="margin:6px 0 14px"><label style="flex:1;min-width:200px">Chercher dans mon carnet<input id="cherche-obs" type="search" value="${esc(filtreCarnet)}" placeholder="objet, instrument, mot des notes…"></label>
      <button id="csv-obs"${carnet.length ? '' : ' disabled'}>Télécharger en tableur (CSV)</button></div>
    <ul class="obs" id="liste-obs"></ul>`;
  listeCarnet();
  const f = $<HTMLFormElement>('#f-obs');
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const o: Observation = {
      id: ed?.id ?? nouvelId('obs'), auteur: moi!.id, auteurPseudo: moi!.pseudo, date: valeur(f, 'date'), objet: normaliserObjet(valeur(f, 'objet')),
      instrument: valeur(f, 'instrument'), oculaire: valeur(f, 'oculaire'), lieu: valeur(f, 'lieu'), ciel: +valeur(f, 'ciel'), turbulence: +valeur(f, 'turbulence'),
      notes: valeur(f, 'notes'), partage: (f.elements.namedItem('partage') as HTMLInputElement).checked, maj: Date.now(),
    };
    carnet = ed ? carnet.map((x) => (x.id === o.id ? o : x)) : [...carnet, o];
    enEdition = null; sauverCarnet();
    if (compte) void synchroniser();
    alerte(ed ? 'Observation modifiée.' : `${o.objet} ajouté à votre carnet.`);
    vueCarnet();
  });
  $('#annuler-obs')?.addEventListener('click', () => { enEdition = null; vueCarnet(); });
  $<HTMLInputElement>('#cherche-obs').addEventListener('input', (e) => { filtreCarnet = (e.target as HTMLInputElement).value; listeCarnet(); });
  $('#csv-obs').addEventListener('click', exporterCsv);
}

const correspond = (o: Observation, q: string) => !q || `${o.objet} ${o.instrument} ${o.oculaire} ${o.lieu} ${o.notes} ${o.auteurPseudo}`.toLocaleLowerCase('fr').includes(q.toLocaleLowerCase('fr').trim());

function ligneObs(o: Observation, perso: boolean): string {
  const d = new Date(o.date), ok = !Number.isNaN(d.getTime());
  return `<li data-id="${esc(o.id)}">
    <div class="quand">${ok ? `<b>${d.getDate()}</b>${d.toLocaleDateString('fr-FR', { month: 'short' })}<br>${d.getFullYear()}` : esc(o.date)}</div>
    <div class="titre">${esc(o.objet)} <small>${perso ? '' : `par ${esc(o.auteurPseudo)} · `}${ok ? d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : ''}${o.instrument ? ` · ${esc(o.instrument)}` : ''}${o.oculaire ? ` · ${esc(o.oculaire)}` : ''}${o.lieu ? ` · ${esc(o.lieu)}` : ''}</small>
      <div style="font-size:14px;color:var(--doux)">Ciel ${notes5(o.ciel)} · Stabilité ${notes5(o.turbulence)}${perso && !o.partage ? ' · <span title="Non partagée">🔒 privée</span>' : ''}</div></div>
    ${perso ? '<div class="outils-obs"><button data-act="modifier">Modifier</button><button data-act="suppr">Supprimer</button></div>' : '<span></span>'}
    ${o.notes ? `<div class="notes">${esc(o.notes)}</div>` : ''}</li>`;
}

function listeCarnet() {
  const ul = $('#liste-obs');
  const l = carnet.filter((o) => correspond(o, filtreCarnet)).sort((a, b) => b.date.localeCompare(a.date));
  ul.innerHTML = l.length ? l.map((o) => ligneObs(o, true)).join('') : `<li class="vide" style="display:block">${carnet.length ? 'Aucune observation ne correspond.' : 'Votre carnet est vide : notez votre première observation ci-dessus.'}</li>`;
  ul.onclick = (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-act]');
    const id = b?.closest<HTMLElement>('li')?.dataset.id;
    if (!b || !id) return;
    if (b.dataset.act === 'modifier') { enEdition = id; vueCarnet(); scrollTo({ top: 0, behavior: 'smooth' }); }
    else confirmer(b, () => {
      carnet = carnet.filter((o) => o.id !== id); sauverCarnet();
      if (obsEnvoyees[id] !== undefined) { obsSupprimees.push(id); delete obsEnvoyees[id]; sauverSync(); if (compte) void synchroniser(); }
      vueCarnet();
    });
  };
}

function telecharger(nom: string, contenu: string, type: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([contenu], { type }));
  a.download = nom; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function exporterCsv() {
  const cel = (v: unknown) => `"${String(v).replace(/"/g, '""')}"`;
  const lignes = [['Date', 'Objet', 'Instrument', 'Oculaire ou caméra', 'Lieu', 'Transparence (1-5)', 'Stabilité (1-5)', 'Partagée', 'Notes'],
    ...[...carnet].sort((a, b) => a.date.localeCompare(b.date)).map((o) => [o.date.replace('T', ' '), o.objet, o.instrument, o.oculaire, o.lieu, o.ciel, o.turbulence, o.partage ? 'oui' : 'non', o.notes])];
  telecharger(nomFichier('carnet-observation', moi!.pseudo), '﻿' + lignes.map((l) => l.map(cel).join(';')).join('\r\n'), 'text/csv;charset=utf-8');
}

// ---------------------------------------------------------------- Galerie du club

let filtreGalerie = '';

async function reduireImage(fichier: File, max: number, qualite: number): Promise<string> {
  const bmp = await createImageBitmap(fichier);
  const [l, h] = tailleReduite(bmp.width, bmp.height, max);
  const c = document.createElement('canvas');
  c.width = l; c.height = h;
  c.getContext('2d')!.drawImage(bmp, 0, 0, l, h);
  bmp.close();
  return c.toDataURL('image/jpeg', qualite);
}

function vueGalerie() {
  const s = $('#v-galerie');
  const v = vueClub();
  const auteurs = Object.values(v.membres).map((m) => m.profil).filter((p) => v.photos.some((x) => x.auteur === p.id));
  s.innerHTML = `
    <details class="panneau" ${toutesMesPhotos().length ? '' : 'open'}><summary style="cursor:pointer;font-weight:700;font-size:19px">Ajouter une de mes photos</summary>
      <form class="fiche" id="f-photo" style="margin-top:14px">
        <label class="large">Image (JPEG, PNG)<input name="image" type="file" accept="image/*" required></label>
        <label>Titre<input name="titre" maxlength="120" required placeholder="La nébuleuse d’Orion depuis le terrain"></label>
        <label>Objet<input name="objet" list="dl-objets" maxlength="120" placeholder="M42"></label>
        <label>Date de prise de vue<input name="date" type="date" value="${new Date().toISOString().slice(0, 10)}"></label>
        <label>Matériel<input name="materiel" list="dl-instruments" maxlength="200" value="${esc(moi?.instrument ?? '')}" placeholder="Lunette 107/700 + ASI2600MC"></label>
        <label>Poses<input name="poses" maxlength="120" placeholder="60 × 120 s, gain 100"></label>
        <label class="large">Traitement<textarea name="traitement" maxlength="600" placeholder="Siril : empilement, gradient, étirement…"></textarea></label>
        <div class="actions large"><span class="note" style="flex:1">L’image est réduite à 1600 pixels pour rester légère à partager.</span><button class="principal" type="submit">Ajouter à la galerie</button></div>
      </form></details>
    <div class="ligne" style="margin:20px 0 14px"><label>Photos de<select id="filtre-galerie"><option value="">Tous les membres</option>${auteurs.map((p) => `<option value="${esc(p.id)}"${filtreGalerie === p.id ? ' selected' : ''}>${esc(p.pseudo)}</option>`).join('')}</select></label>
      <span class="note">${v.photos.length} photo${v.photos.length > 1 ? 's' : ''} de ${auteurs.length} membre${auteurs.length > 1 ? 's' : ''}</span></div>
    <div class="galerie" id="galerie"></div>`;
  const photos = v.photos.filter((p) => !filtreGalerie || p.auteur === filtreGalerie).sort((a, b) => b.date.localeCompare(a.date) || b.maj - a.maj);
  $('#galerie').innerHTML = photos.length ? photos.map((p) => `<button data-id="${esc(p.id)}"><img src="${esc(p.vignette)}" alt="${esc(p.titre)}" loading="lazy"><span><b>${esc(p.titre || p.objet || 'Sans titre')}</b>${esc(p.auteurPseudo)}${p.date ? ` · ${esc(dateFr(p.date))}` : ''}</span></button>`).join('')
    : '<div class="vide" style="grid-column:1/-1">La galerie est vide. Ajoutez une photo, ou importez les fiches des autres membres dans l’onglet « Le club ».</div>';
  $('#galerie').onclick = (e) => {
    const id = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-id]')?.dataset.id;
    const p = id && photos.find((x) => x.id === id);
    if (p) ouvrirPhoto(p);
  };
  $<HTMLSelectElement>('#filtre-galerie').addEventListener('change', (e) => { filtreGalerie = (e.target as HTMLSelectElement).value; vueGalerie(); });
  const f = $<HTMLFormElement>('#f-photo');
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fichier = (f.elements.namedItem('image') as HTMLInputElement).files?.[0];
    if (!fichier) return;
    const bouton = f.querySelector<HTMLButtonElement>('[type=submit]')!;
    bouton.disabled = true; bouton.textContent = 'Préparation…';
    try {
      const [image, vignette] = await Promise.all([reduireImage(fichier, 1600, 0.86), reduireImage(fichier, 480, 0.8)]);
      mesPhotos = [...mesPhotos, { id: nouvelId('photo'), auteur: moi!.id, auteurPseudo: moi!.pseudo, titre: valeur(f, 'titre'), objet: normaliserObjet(valeur(f, 'objet')),
        date: valeur(f, 'date'), materiel: valeur(f, 'materiel'), poses: valeur(f, 'poses'), traitement: valeur(f, 'traitement'), image, vignette, maj: Date.now() }];
      await sauverPhotos();
      if (compte) { bouton.textContent = 'Envoi au club…'; await synchroniser(); }
      alerte('Photo ajoutée à la galerie.');
      vueGalerie();
    } catch {
      alerte('Cette image n’a pas pu être lue. Essayez un fichier JPEG ou PNG.');
      bouton.disabled = false; bouton.textContent = 'Ajouter à la galerie';
    }
  });
}

function ouvrirPhoto(p: Photo) {
  const d = $<HTMLDialogElement>('#visionneuse');
  const mienne = p.auteur === moi?.id;
  const info = (t: string, v: string) => (v ? `<div><span class="note">${t} :</span> ${esc(v)}</div>` : '');
  d.innerHTML = `<img src="${esc(p.image)}" alt="${esc(p.titre)}"><div class="legende">
    <h2 style="margin:0">${esc(p.titre || p.objet || 'Sans titre')}</h2>
    <div class="note">par ${esc(p.auteurPseudo)}${p.date ? ` · ${esc(dateFr(p.date))}` : ''}</div>
    ${info('Objet', p.objet)}${info('Matériel', p.materiel)}${info('Poses', p.poses)}${info('Traitement', p.traitement)}
    <div class="actions"><button id="fermer-photo" class="principal">Fermer</button><a class="bouton" href="${esc(p.image)}" download="${esc(nomFichier('photo', p.titre || p.objet || 'club').replace('.json', '.jpg'))}">Télécharger</a>${mienne ? '<button id="suppr-photo">Retirer de la galerie</button>' : ''}</div></div>`;
  d.showModal();
  $('#fermer-photo').addEventListener('click', () => d.close());
  d.onclick = (e) => { if (e.target === d) d.close(); };
  $<HTMLButtonElement>('#suppr-photo')?.addEventListener('click', (e) => confirmer(e.currentTarget as HTMLButtonElement, async () => {
    mesPhotos = mesPhotos.filter((x) => x.id !== p.id);
    await sauverPhotos();
    if (compte && (photosEnvoyees.includes(p.id) || serveur?.etat.photos.some((x) => x.id === p.id))) {
      try { await EL.supprimerPhoto(p); await synchroniser(); } catch (err) { alerte(`Suppression impossible : ${(err as Error).message}`); }
    }
    d.close(); vueGalerie();
  }));
}

// ---------------------------------------------------------------- Le club : membres, carnet commun, échange des fiches

let filtreCommun = '';

function vueLeClub() {
  const s = $('#v-club');
  const v = vueClub();
  const ids = TOUTES_LECONS.map((l) => l.id);
  const membres = Object.values(v.membres).sort((a, b) => a.profil.pseudo.localeCompare(b.profil.pseudo, 'fr'));
  const attente = serveur?.moi?.animateur ? serveur.enAttente : [];
  s.innerHTML = `${panneauCompte()}
    ${attente.length ? `<section class="panneau" style="margin-bottom:20px"><h2>Nouveaux membres à valider</h2><div class="membres">${attente.map((p) =>
      `<div data-id="${esc(p.id)}">${avatar(p, 40)}<div><b>${esc(p.pseudo)}</b><br><small>${esc(p.instrument || 'sans instrument indiqué')}</small></div>
        <div class="actions" style="grid-column:1/-1"><button class="principal" data-act="valider">Valider</button><button data-act="refuser">Refuser</button></div></div>`).join('')}</div></section>` : ''}
    <section class="panneau"${EL.enLigne ? ' hidden' : ''}>
      <h2>Partager avec le club</h2>
      <ol class="etapes">
        <li>Chaque membre appuie sur <b>« Envoyer ma fiche »</b> et la transmet à l’animateur (WhatsApp, e-mail, clé USB). La fiche contient votre profil, votre progression, les observations partagées et vos photos.</li>
        <li>L’animateur <b>importe</b> toutes les fiches reçues, puis envoie le <b>pack du club</b> à tout le monde.</li>
        <li>Chacun importe le pack : membres, carnet commun et galerie apparaissent sur son appareil.</li>
      </ol>
      <div class="actions" style="margin-top:12px">
        <button class="principal" id="envoyer-fiche">Envoyer ma fiche</button>
        <label class="bouton" style="flex-direction:row">Importer des fiches ou un pack<input type="file" id="importer" accept=".json,application/json" multiple hidden></label>
        <button id="exporter-pack"${membres.length > 1 ? '' : ' disabled'}>Envoyer le pack du club (${membres.length} membre${membres.length > 1 ? 's' : ''})</button>
        ${Object.keys(club.membres).length ? '<button id="oublier-club">Oublier les fiches reçues</button>' : ''}
      </div>
    </section>
    <h2 style="margin-top:26px">Les membres</h2>
    <div class="membres">${membres.map((m) => {
      const a = avancement(m.progression, ids), obs = v.observations.filter((o) => o.auteur === m.profil.id), ph = v.photos.filter((p) => p.auteur === m.profil.id);
      const niveaux = NIVEAUX.filter((n) => avancement(m.progression, n.lecons.map((l) => l.id)) === 1).map((n) => `<span title="${esc(n.badge)}" style="color:${n.couleur}">★</span>`).join('');
      return `<div>${avatar(m.profil, 48)}<div><b>${esc(m.profil.pseudo)}</b>${m.profil.id === moi?.id ? ' <small>(moi)</small>' : ''} ${niveaux}<br>
        <small>${Math.round(a * 100)} % du parcours · ${obs.length} obs. · ${ph.length} photo${ph.length > 1 ? 's' : ''}${m.profil.instrument ? ` · ${esc(m.profil.instrument)}` : ''}</small></div>
        <div class="barre"><i style="width:${(a * 100).toFixed(0)}%;background:${m.profil.couleur}"></i></div></div>`;
    }).join('')}</div>
    <h2 style="margin-top:26px">Le carnet commun</h2>
    <div class="ligne" style="margin-bottom:14px"><label style="flex:1;min-width:200px">Qui a vu… ?<input id="cherche-commun" type="search" value="${esc(filtreCommun)}" placeholder="M31, Saturne, Newton 200…"></label></div>
    <ul class="obs" id="liste-commune"></ul>`;
  const listeCommune = () => {
    const l = v.observations.filter((o) => correspond(o, filtreCommun)).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 100);
    $('#liste-commune').innerHTML = l.length ? l.map((o) => ligneObs(o, false)).join('') : '<li class="vide" style="display:block">Aucune observation partagée pour l’instant.</li>';
  };
  listeCommune();
  activerCompte();
  s.querySelectorAll<HTMLButtonElement>('[data-act=valider], [data-act=refuser]').forEach((b) => b.addEventListener('click', () => {
    const id = b.closest<HTMLElement>('[data-id]')!.dataset.id!;
    const agir = async () => {
      try { await (b.dataset.act === 'valider' ? EL.validerMembre(id) : EL.refuserMembre(id)); await synchroniser(); vueLeClub(); }
      catch (err) { alerte((err as Error).message); }
    };
    if (b.dataset.act === 'refuser') confirmer(b, agir); else void agir();
  }));
  $<HTMLInputElement>('#cherche-commun').addEventListener('input', (e) => { filtreCommun = (e.target as HTMLInputElement).value; listeCommune(); });
  $('#envoyer-fiche').addEventListener('click', envoyerFiche);
  $<HTMLInputElement>('#importer').addEventListener('change', (e) => importer((e.target as HTMLInputElement).files));
  $('#exporter-pack').addEventListener('click', () => {
    telecharger(nomFichier('pack-club-astro', 'littoral'), JSON.stringify(creerPack(vueClub())), 'application/json');
  });
  $<HTMLButtonElement>('#oublier-club')?.addEventListener('click', (e) => confirmer(e.currentTarget as HTMLButtonElement, async () => {
    club = { membres: {}, observations: [], photos: [] }; await sauverClub(); vueLeClub();
  }));
}

async function envoyerFiche() {
  const fiche = creerFiche(moi!, progression(), carnet, mesPhotos);
  const nom = nomFichier('fiche-club-astro', moi!.pseudo), json = JSON.stringify(fiche);
  const fichier = new File([json], nom, { type: 'application/json' });
  if (navigator.canShare?.({ files: [fichier] })) {
    try { await navigator.share({ files: [fichier], title: `Fiche de ${moi!.pseudo}`, text: 'Ma fiche de membre du Club Astro Littoral' }); return; } catch (err) { if ((err as Error).name === 'AbortError') return; }
  }
  telecharger(nom, json, 'application/json');
  alerte(`Fiche téléchargée (${fiche.observations.length} observations, ${fiche.photos.length} photos). Envoyez ce fichier à l’animateur.`);
}

async function importer(fichiers: FileList | null) {
  if (!fichiers?.length) return;
  let n = 0;
  const erreurs: string[] = [];
  for (const f of fichiers) {
    try {
      for (const fiche of lireFichier(JSON.parse(await f.text()))) {
        if (fiche.profil.id === moi?.id) continue; // ma fiche fait foi sur mon appareil
        club = fusionnerFiche(club, fiche); n++;
      }
    } catch (err) { erreurs.push(`${f.name} : ${(err as Error).message}`); }
  }
  if (!(await sauverClub())) erreurs.push('la mémoire du navigateur est pleine');
  alerte(`${n} fiche${n > 1 ? 's' : ''} importée${n > 1 ? 's' : ''}.${erreurs.length ? ` Problème avec ${erreurs.join(' ; ')}.` : ''}`);
  vueLeClub();
}

Promise.all([idbLire<Photo[]>('mesPhotos', []), idbLire<EtatClub>('club', CLUB_VIDE)]).then(([p, c]) => {
  mesPhotos = p; club = c;
  montrer(location.hash.slice(1) || 'profil');
  if (!EL.enLigne) return;
  void EL.surChangementCompte(async (c2) => {
    const avant = compte?.id;
    compte = c2;
    if (!c2) { serveur = null; rafraichir(); return; }
    if (avant === c2.id && serveur) return;
    await synchroniser(); rafraichir();
  });
});
