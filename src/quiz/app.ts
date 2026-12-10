// Astro-Quiz du club : écran animateur, téléphone joueur, entraînement seul, questions du club.
import './quiz.css';
import qrcode from 'qrcode-generator';
import type { DataConnection } from 'peerjs';
import { QUESTIONS, NOMS_NIVEAUX_QUIZ, type Question, type NiveauQuiz } from './questions';
import {
  tirer, corriger, classement, rang, repartition, codePartie, nettoyerNom, questionValide, majProfils, profilsTries,
  type Joueur, type Reponse, type Bilan, type Profil,
} from './jeu';
import { ouvrirPartie, rejoindre, type MsgHote, type MsgJoueur, type Liaison } from './reseau';

const app = document.querySelector<HTMLElement>('#app')!;
const esc = (t: unknown) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const $ = <T extends HTMLElement>(s: string) => app.querySelector(s) as T;
const on = (s: string, ev: string, f: (e: Event) => void) => app.querySelectorAll(s).forEach((el) => el.addEventListener(ev, f));

function lire<T>(cle: string, defaut: T): T {
  try { const s = localStorage.getItem(cle); return s ? JSON.parse(s) : defaut; } catch { return defaut; }
}
function ecrire(cle: string, v: unknown) { try { localStorage.setItem(cle, JSON.stringify(v)); } catch { /* indisponible */ } }

// ---------------------------------------------------------------- Formes des réponses

const COULEURS = ['rouge', 'bleu', 'jaune', 'vert'];
const FORMES = [
  // étoile
  '<path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7-6.2-3.7-6.2 3.7 1.6-7L2 9.2l7.1-.6z"/>',
  // croissant de Lune
  '<path d="M15.5 2.5a10 10 0 1 0 6 15.5A8 8 0 0 1 15.5 2.5z"/>',
  // planète à anneau
  '<circle cx="12" cy="12" r="6.5"/><ellipse cx="12" cy="12" rx="11" ry="3.6" fill="none" stroke="currentColor" stroke-width="1.8" transform="rotate(-20 12 12)"/>',
  // comète
  '<circle cx="16.5" cy="7.5" r="4.5"/><path d="M13 10.5L2.5 21M14.5 12L6 21.5M11.5 9L1.5 16.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
];
const forme = (i: number) => `<svg viewBox="0 0 24 24" class="forme" aria-hidden="true">${FORMES[i]}</svg>`;
const NOMS_FORMES = ['Étoile', 'Lune', 'Planète', 'Comète'];

// ---------------------------------------------------------------- Questions du club (perso)

const CLE_PERSO = 'quizPerso';
const CLE_PROFILS = 'quizProfils';
const perso = (): Question[] => lire<Question[]>(CLE_PERSO, []).filter(questionValide);
const toutes = (avecPerso: boolean) => (avecPerso ? [...QUESTIONS, ...perso()] : QUESTIONS);

// ---------------------------------------------------------------- Accueil

const params = new URLSearchParams(location.search);
const recommencer = () => location.assign(location.pathname);

function accueil() {
  app.className = 'accueil';
  app.innerHTML = `
    <header class="tete">
      <a href="./" class="retour">← Menu du club</a>
    </header>
    <main class="centre">
      <h1>Astro-Quiz<br><span>du Club Astro Littoral</span></h1>
      <div class="formes-deco">${[0, 1, 2, 3].map((i) => `<span class="${COULEURS[i]}">${forme(i)}</span>`).join('')}</div>
      <form id="f-rejoindre" class="rejoindre">
        <label for="code">Rejoindre une partie</label>
        <div class="ligne">
          <input id="code" maxlength="4" autocomplete="off" autocapitalize="characters" placeholder="Code" value="${esc(params.get('partie') ?? '')}" />
          <button class="principal">Jouer</button>
        </div>
      </form>
      <div class="choix-accueil">
        <button id="b-animer">Animer une partie<small>sur l’écran projeté</small></button>
        <button id="b-solo">S’entraîner seul<small>10 questions</small></button>
        <button id="b-perso">Questions du club<small>${perso().length} ajoutée${perso().length > 1 ? 's' : ''}</small></button>
        <button id="b-profils">Profils des membres<small>${Object.keys(lire(CLE_PROFILS, {})).length} membre${Object.keys(lire(CLE_PROFILS, {})).length > 1 ? 's' : ''}</small></button>
      </div>
    </main>`;
  $('#f-rejoindre').addEventListener('submit', (e) => {
    e.preventDefault();
    const code = $<HTMLInputElement>('#code').value.toUpperCase().replace(/[^A-Z]/g, '');
    if (code.length === 4) ecranPseudo(code);
  });
  $('#b-animer').addEventListener('click', reglagesHote);
  $('#b-solo').addEventListener('click', reglagesSolo);
  $('#b-perso').addEventListener('click', editeur);
  $('#b-profils').addEventListener('click', () => ecranProfils(false));
}

// Choix des niveaux, commun à l'animateur et au solo
function blocNiveaux(niveaux: NiveauQuiz[]) {
  return `<fieldset class="niveaux"><legend>Niveaux</legend>${([1, 2, 3] as NiveauQuiz[]).map((n) =>
    `<label><input type="checkbox" name="niv" value="${n}" ${niveaux.includes(n) ? 'checked' : ''}/> ${NOMS_NIVEAUX_QUIZ[n]}
      <small>${QUESTIONS.filter((q) => q.niveau === n).length + perso().filter((q) => q.niveau === n).length} questions</small></label>`).join('')}</fieldset>`;
}
const niveauxCoches = () => [...app.querySelectorAll<HTMLInputElement>('input[name=niv]:checked')].map((c) => +c.value as NiveauQuiz);

// ---------------------------------------------------------------- Animateur

interface Hote {
  code: string; joueurs: Map<string, Joueur>; conns: Map<string, DataConnection>;
  questions: Question[]; n: number; duree: number; debut: number; reponses: Reponse[]; bilans: Bilan[];
  phase: 'salon' | 'question' | 'correction' | 'classement' | 'podium'; minuteur?: number; profilsEnregistres?: boolean;
}
let hote: Hote | null = null;

function reglagesHote() {
  const r = lire('quizReglages', { niveaux: [1] as NiveauQuiz[], nombre: 10, duree: 20, perso: true });
  app.className = 'reglages';
  app.innerHTML = `
    <header class="tete"><button class="retour" id="b-retour">← Retour</button></header>
    <main class="centre etroit">
      <h2>Préparer la partie</h2>
      ${blocNiveaux(r.niveaux)}
      <label>Nombre de questions <select id="nombre">${[5, 10, 15, 20].map((n) => `<option ${n === r.nombre ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label>Temps par question <select id="duree">${[10, 20, 30, 45].map((n) => `<option value="${n}" ${n === r.duree ? 'selected' : ''}>${n} secondes</option>`).join('')}</select></label>
      <label class="case"><input type="checkbox" id="perso" ${r.perso ? 'checked' : ''}/> Inclure les questions du club</label>
      <button class="principal grand" id="b-ouvrir">Ouvrir la partie</button>
      <p class="note" id="msg"></p>
    </main>`;
  $('#b-retour').addEventListener('click', accueil);
  $('#b-ouvrir').addEventListener('click', async () => {
    const niveaux = niveauxCoches();
    if (!niveaux.length) { $('#msg').textContent = 'Choisissez au moins un niveau.'; return; }
    const reg = { niveaux, nombre: +$<HTMLSelectElement>('#nombre').value, duree: +$<HTMLSelectElement>('#duree').value, perso: $<HTMLInputElement>('#perso').checked };
    ecrire('quizReglages', reg);
    $('#msg').textContent = 'Ouverture de la partie…';
    for (let essai = 0; essai < 3; essai++) {
      const code = codePartie();
      try {
        hote = {
          code, joueurs: new Map(), conns: new Map(), questions: tirer(toutes(reg.perso), reg.niveaux, reg.nombre),
          n: -1, duree: reg.duree, debut: 0, reponses: [], bilans: [], phase: 'salon',
        };
        await ouvrirPartie(code, accueillir);
        salon();
        return;
      } catch (e) {
        if ((e as { type?: string }).type !== 'unavailable-id') {
          $('#msg').textContent = 'Impossible d’ouvrir la partie : vérifiez la connexion internet de cet ordinateur.';
          return;
        }
      }
    }
  });
}

const envoyer = (id: string, m: MsgHote) => { const c = hote?.conns.get(id); if (c?.open) c.send(m); };
const diffuser = (m: MsgHote) => hote?.conns.forEach((c) => { if (c.open) c.send(m); });

function accueillir(c: DataConnection) {
  let id = '';
  c.on('data', (d) => {
    const m = d as MsgJoueur;
    if (!hote) return;
    if (m.t === 'join') {
      id = String(m.jeton).slice(0, 40);
      const nom = nettoyerNom(m.nom) || 'Astronome';
      const existant = hote.joueurs.get(id);
      if (!existant && hote.phase === 'podium') { c.send({ t: 'refus', raison: 'La partie est terminée.' } satisfies MsgHote); return; }
      if (!existant && [...hote.joueurs.values()].some((j) => j.nom.toLowerCase() === nom.toLowerCase())) {
        c.send({ t: 'refus', raison: `Le pseudo « ${nom} » est déjà pris.` } satisfies MsgHote); return;
      }
      hote.conns.set(id, c);
      const j = existant ?? { id, nom, score: 0, serie: 0, justes: 0, connecte: true };
      j.connecte = true;
      hote.joueurs.set(id, j);
      c.send({ t: 'bienvenue', nom: j.nom } satisfies MsgHote);
      if (hote.phase === 'question') envoyerQuestion(id);
      else c.send({ t: 'attente', texte: hote.phase === 'salon' ? 'Vous êtes dans la partie ! Regardez l’écran.' : 'La prochaine question arrive…' } satisfies MsgHote);
      if (hote.phase === 'salon') salon();
    } else if (m.t === 'rep' && id && hote.phase === 'question' && m.n === hote.n && !hote.reponses.some((r) => r.joueur === id)) {
      hote.reponses.push({ joueur: id, choix: Math.floor(m.choix), ms: Date.now() - hote.debut });
      majCompteur();
      const actifs = [...hote.joueurs.values()].filter((j) => j.connecte).length;
      if (hote.reponses.length >= actifs) finQuestion();
    }
  });
  c.on('close', () => {
    const j = hote?.joueurs.get(id);
    if (j && hote?.conns.get(id) === c) { j.connecte = false; if (hote.phase === 'salon') salon(); }
  });
}

function urlRejoindre(code: string) {
  return `${location.origin}${location.pathname}?partie=${code}`;
}

function salon() {
  if (!hote) return;
  const h = hote;
  const qr = qrcode(0, 'M');
  qr.addData(urlRejoindre(h.code));
  qr.make();
  const joueurs = [...h.joueurs.values()];
  app.className = 'ecran salon';
  app.innerHTML = `
    <main class="salon-grille">
      <section class="rejoindre-bloc">
        <p>Sur votre téléphone, scannez le code ou allez sur<br><b class="url">${esc(location.host + location.pathname)}</b></p>
        <div class="qr">${qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true })}</div>
        <p>Code de la partie</p>
        <p class="code">${h.code}</p>
      </section>
      <section class="joueurs-bloc">
        <h2>${joueurs.length} joueur${joueurs.length > 1 ? 's' : ''}</h2>
        <ul class="joueurs">${joueurs.map((j) => `<li class="${j.connecte ? '' : 'absent'}">${esc(j.nom)}</li>`).join('') || '<li class="vide">En attente des joueurs…</li>'}</ul>
        <p class="note">${h.questions.length} questions · ${h.duree} s par question</p>
        <div class="ligne">
          <button id="b-annuler">Annuler</button>
          <button class="principal grand" id="b-lancer" ${joueurs.length ? '' : 'disabled'}>Lancer la partie</button>
        </div>
      </section>
    </main>`;
  $('#b-lancer').addEventListener('click', () => questionSuivante());
  $('#b-annuler').addEventListener('click', () => { diffuser({ t: 'refus', raison: 'La partie a été annulée.' }); hote = null; recommencer(); });
}

function envoyerQuestion(id?: string) {
  if (!hote) return;
  const q = hote.questions[hote.n];
  const m: MsgHote = { t: 'question', n: hote.n, total: hote.questions.length, q: q.q, choix: q.choix, duree: hote.duree - Math.floor((Date.now() - hote.debut) / 1000) };
  if (id) envoyer(id, m); else diffuser(m);
}

function questionSuivante() {
  if (!hote) return;
  const h = hote;
  h.n++;
  if (h.n >= h.questions.length) { podium(); return; }
  h.phase = 'question';
  h.reponses = [];
  h.debut = Date.now();
  envoyerQuestion();
  const q = h.questions[h.n];
  app.className = 'ecran question';
  app.innerHTML = `
    <header class="barre-q"><span>Question ${h.n + 1} / ${h.questions.length}</span><span class="niv n${q.niveau}">${NOMS_NIVEAUX_QUIZ[q.niveau]}</span><span id="compteur"></span></header>
    <h1 class="enonce">${esc(q.q)}</h1>
    <div class="chrono"><div class="piste"><div id="chrono-barre"></div></div><span id="chrono-s">${h.duree}</span></div>
    <ul class="reponses n${q.choix.length}">${q.choix.map((c, i) => `<li class="${COULEURS[i]}">${forme(i)}<span>${esc(c)}</span></li>`).join('')}</ul>
    <footer class="pied-q"><button id="b-passer">Arrêter le chrono</button></footer>`;
  majCompteur();
  $('#b-passer').addEventListener('click', finQuestion);
  const barre = $('#chrono-barre'), s = $('#chrono-s');
  clearInterval(h.minuteur);
  h.minuteur = window.setInterval(() => {
    const reste = h.duree * 1000 - (Date.now() - h.debut);
    barre.style.width = `${Math.max(0, (reste / (h.duree * 1000)) * 100)}%`;
    s.textContent = String(Math.max(0, Math.ceil(reste / 1000)));
    if (reste <= 0) finQuestion();
  }, 100);
}

function majCompteur() {
  if (!hote || hote.phase !== 'question') return;
  const actifs = [...hote.joueurs.values()].filter((j) => j.connecte).length;
  const el = app.querySelector('#compteur');
  if (el) el.textContent = `${hote.reponses.length} / ${actifs} réponse${hote.reponses.length > 1 ? 's' : ''}`;
}

function finQuestion() {
  if (!hote || hote.phase !== 'question') return;
  const h = hote;
  clearInterval(h.minuteur);
  h.phase = 'correction';
  const q = h.questions[h.n];
  diffuser({ t: 'stop' });
  h.bilans = corriger(h.joueurs, q, h.reponses, h.duree * 1000);
  const nb = h.joueurs.size;
  for (const b of h.bilans) {
    const j = h.joueurs.get(b.joueur)!;
    envoyer(b.joueur, { t: 'resultat', juste: b.juste, repondu: b.choix !== null, gagnes: b.gagnes, score: j.score, rang: rang(h.joueurs.values(), j.id), nb, bonne: q.choix[q.bonne], justes: j.justes, faites: h.n + 1 });
  }
  const rep = repartition(q, h.reponses);
  const max = Math.max(1, ...rep);
  app.className = 'ecran correction';
  app.innerHTML = `
    <header class="barre-q"><span>Question ${h.n + 1} / ${h.questions.length}</span><span>${h.reponses.length} réponse${h.reponses.length > 1 ? 's' : ''}</span></header>
    <h1 class="enonce petit">${esc(q.q)}</h1>
    <div class="barres">${q.choix.map((c, i) => `
      <div class="barre-rep ${COULEURS[i]} ${i === q.bonne ? 'bonne' : 'fausse'}">
        <b>${rep[i]}</b><i style="height:${(rep[i] / max) * 100}%"></i>
        <span>${forme(i)}${i === q.bonne ? '✓ ' : ''}${esc(c)}</span>
      </div>`).join('')}</div>
    ${q.info ? `<p class="info"><b>Le saviez-vous ?</b> ${esc(q.info)}</p>` : ''}
    <footer class="pied-q"><button class="principal grand" id="b-suite">Classement</button></footer>`;
  $('#b-suite').addEventListener('click', tableau);
}

function tableau() {
  if (!hote) return;
  const h = hote;
  h.phase = 'classement';
  diffuser({ t: 'attente', texte: 'La prochaine question arrive…' });
  const gagnes = new Map(h.bilans.map((b) => [b.joueur, b.gagnes]));
  const derniere = h.n + 1 >= h.questions.length;
  app.className = 'ecran classement';
  app.innerHTML = `
    <h1>Classement</h1>
    <ol class="top">${classement(h.joueurs.values()).slice(0, 8).map((j) => `
      <li><span>${esc(j.nom)}</span><small class="justes">${j.justes}/${h.n + 1} bonnes</small>${gagnes.get(j.id) ? `<small>+${gagnes.get(j.id)}</small>` : ''}${j.serie >= 3 ? `<small class="serie">${j.serie} d’affilée</small>` : ''}<b>${j.score}</b></li>`).join('')}</ol>
    <footer class="pied-q"><button class="principal grand" id="b-suite">${derniere ? 'Voir le podium' : 'Question suivante'}</button></footer>`;
  $('#b-suite').addEventListener('click', questionSuivante);
}

function podium() {
  if (!hote) return;
  const h = hote;
  h.phase = 'podium';
  const c = classement(h.joueurs.values());
  for (const j of c) envoyer(j.id, { t: 'fin', score: j.score, rang: rang(c, j.id), nb: c.length, justes: j.justes, total: h.questions.length });
  if (!h.profilsEnregistres) {
    ecrire(CLE_PROFILS, majProfils(lire<Record<string, Profil>>(CLE_PROFILS, {}), c, h.questions.length, new Date()));
    h.profilsEnregistres = true;
  }
  const marche = (j: Joueur | undefined, place: number) => j
    ? `<div class="marche m${place}"><span class="nom">${esc(j.nom)}</span><span class="pts">${j.score} pts · ${j.justes}/${h.questions.length} bonnes</span><div class="socle">${place}</div></div>` : '<div></div>';
  app.className = 'ecran podium';
  app.innerHTML = `
    <h1>Bravo à tous !</h1>
    <div class="marches" style="--n:${Math.min(3, Math.max(1, c.length))}">${c[1] ? marche(c[1], 2) : ''}${marche(c[0], 1)}${c[2] ? marche(c[2], 3) : ''}</div>
    ${c.length > 3 ? `<ol class="suite" start="4">${c.slice(3, 10).map((j) => `<li>${esc(j.nom)} <b>${j.score}</b> <small>${j.justes}/${h.questions.length}</small></li>`).join('')}</ol>` : ''}
    <footer class="pied-q"><button id="b-profils">Profils des membres</button><button id="b-accueil">Terminer</button><button class="principal" id="b-rejouer">Nouvelle partie</button></footer>`;
  $('#b-profils').addEventListener('click', () => ecranProfils(true));
  $('#b-accueil').addEventListener('click', () => { recommencer(); });
  $('#b-rejouer').addEventListener('click', () => {
    const r = lire('quizReglages', { niveaux: [1] as NiveauQuiz[], nombre: 10, duree: 20, perso: true });
    h.questions = tirer(toutes(r.perso), r.niveaux, r.nombre);
    h.n = -1; h.phase = 'salon'; h.profilsEnregistres = false;
    for (const j of h.joueurs.values()) { j.score = 0; j.serie = 0; j.justes = 0; }
    diffuser({ t: 'attente', texte: 'Nouvelle partie ! Regardez l’écran.' });
    salon();
  });
}

// ---------------------------------------------------------------- Joueur (téléphone)

let liaison: Liaison | null = null;

function ecranPseudo(code: string) {
  app.className = 'joueur';
  app.innerHTML = `
    <main class="centre etroit">
      <p class="code-petit">Partie ${esc(code)}</p>
      <form id="f-nom">
        <label for="nom">Votre pseudo</label>
        <input id="nom" maxlength="16" autocomplete="nickname" value="${esc(lire('quizNom', ''))}" required />
        <button class="principal grand">C’est parti !</button>
      </form>
      <button class="lien" id="b-retour">Annuler</button>
    </main>`;
  $<HTMLInputElement>('#nom').focus();
  $('#b-retour').addEventListener('click', () => { recommencer(); });
  $('#f-nom').addEventListener('submit', (e) => {
    e.preventDefault();
    const nom = nettoyerNom($<HTMLInputElement>('#nom').value);
    if (!nom) return;
    ecrire('quizNom', nom);
    jouer(code, nom);
  });
}

function jouer(code: string, nom: string) {
  let jeton = lire<string>('quizJeton', '');
  if (!jeton) { jeton = crypto.getRandomValues(new Uint32Array(3)).join('-'); ecrire('quizJeton', jeton); }
  let n = -1;
  const ecran = (classe: string, html: string) => { app.className = `joueur ${classe}`; app.innerHTML = html; };
  ecran('attente', `<main class="centre"><p class="gros">Connexion à la partie ${esc(code)}…</p></main>`);
  liaison?.fermer();
  liaison = rejoindre(code, (m) => {
    switch (m.t) {
      case 'bienvenue': nom = m.nom; break;
      case 'refus':
        liaison?.fermer();
        ecran('attente', `<main class="centre"><p class="gros">${esc(m.raison)}</p><button id="b-retour">Retour</button></main>`);
        $('#b-retour').addEventListener('click', () => (m.raison.includes('pseudo') ? ecranPseudo(code) : (recommencer())));
        break;
      case 'attente':
        ecran('attente', `<main class="centre"><p class="pseudo">${esc(nom)}</p><p class="gros">${esc(m.texte)}</p></main>`);
        break;
      case 'question':
        n = m.n;
        ecran('repondre', `
          <header class="barre-j"><span>${m.n + 1} / ${m.total}</span><span>${esc(nom)}</span></header>
          <p class="enonce-j">${esc(m.q)}</p>
          <div class="boutons n${m.choix.length}">${m.choix.map((c, i) => `<button class="${COULEURS[i]}" data-i="${i}" aria-label="${NOMS_FORMES[i]} : ${esc(c)}">${forme(i)}<span>${esc(c)}</span></button>`).join('')}</div>`);
        on('[data-i]', 'click', (e) => {
          const i = +(e.currentTarget as HTMLElement).dataset.i!;
          liaison?.envoyer({ t: 'rep', n, choix: i });
          ecran('attente', `<main class="centre"><span class="choisi ${COULEURS[i]}">${forme(i)}</span><p class="gros">Réponse envoyée !</p><p>Regardez l’écran…</p></main>`);
        });
        break;
      case 'stop':
        if (app.classList.contains('repondre')) ecran('attente', `<main class="centre"><p class="gros">Temps écoulé !</p></main>`);
        break;
      case 'resultat':
        ecran(m.juste ? 'juste' : 'faux', `<main class="centre">
          <p class="verdict-j">${m.juste ? 'Bonne réponse !' : m.repondu ? 'Raté…' : 'Pas de réponse'}</p>
          ${m.juste ? `<p class="gros">+${m.gagnes} points</p>` : `<p>La bonne réponse était : <b>${esc(m.bonne)}</b></p>`}
          <p class="rang">${m.score} points · ${m.rang}<sup>${m.rang === 1 ? 'er' : 'e'}</sup> sur ${m.nb}</p>
          <p>${m.justes} bonne${m.justes > 1 ? 's' : ''} réponse${m.justes > 1 ? 's' : ''} sur ${m.faites}</p></main>`);
        break;
      case 'fin':
        ecran(m.rang <= 3 ? 'juste' : 'attente', `<main class="centre"><p class="verdict-j">${m.rang === 1 ? 'Vous avez gagné !' : 'Partie terminée'}</p>
          <p class="gros">${m.rang}<sup>${m.rang === 1 ? 'er' : 'e'}</sup> sur ${m.nb}</p><p class="rang">${m.score} points · ${m.justes}/${m.total} bonnes réponses</p>
          <button id="b-retour">Retour à l’accueil</button></main>`);
        $('#b-retour').addEventListener('click', () => { liaison?.fermer(); recommencer(); });
        break;
    }
  }, (etat) => {
    app.querySelector('.bandeau')?.remove();
    if (etat === 'coupe') app.insertAdjacentHTML('afterbegin', '<p class="bandeau">Connexion perdue, reconnexion…</p>');
    if (etat === 'lent') app.insertAdjacentHTML('afterbegin', '<p class="bandeau">La connexion tarde… Vérifiez que le téléphone a bien internet (Wi-Fi ou 4G).</p>');
    if (etat === 'introuvable') ecran('attente', `<main class="centre"><p class="gros">Partie ${esc(code)} introuvable.</p><p>Vérifiez le code affiché à l’écran.</p><button id="b-retour">Retour</button></main>`), $('#b-retour').addEventListener('click', () => { recommencer(); });
  }, { t: 'join', nom, jeton });
}

// ---------------------------------------------------------------- Entraînement seul

function reglagesSolo() {
  const niv = lire<NiveauQuiz[]>('quizSoloNiveaux', [1]);
  app.className = 'reglages';
  app.innerHTML = `
    <header class="tete"><button class="retour" id="b-retour">← Retour</button></header>
    <main class="centre etroit">
      <h2>S’entraîner seul</h2>
      ${blocNiveaux(niv)}
      <button class="principal grand" id="b-go">Commencer</button>
    </main>`;
  $('#b-retour').addEventListener('click', accueil);
  $('#b-go').addEventListener('click', () => {
    const niveaux = niveauxCoches();
    if (!niveaux.length) return;
    ecrire('quizSoloNiveaux', niveaux);
    solo(tirer(toutes(true), niveaux, 10), 0, { id: 'moi', nom: 'Moi', score: 0, serie: 0, justes: 0, connecte: true }, 0);
  });
}

function solo(qs: Question[], i: number, moi: Joueur, justes: number) {
  if (i >= qs.length) {
    app.className = 'joueur juste';
    app.innerHTML = `<main class="centre"><p class="verdict-j">${justes} / ${qs.length}</p><p class="gros">${moi.score} points</p>
      <div class="ligne"><button id="b-accueil">Accueil</button><button class="principal" id="b-encore">Rejouer</button></div></main>`;
    $('#b-accueil').addEventListener('click', accueil);
    $('#b-encore').addEventListener('click', reglagesSolo);
    return;
  }
  const q = qs[i], duree = 20000, debut = Date.now();
  app.className = 'joueur repondre solo';
  app.innerHTML = `
    <header class="barre-j"><span>${i + 1} / ${qs.length}</span><span class="niv n${q.niveau}">${NOMS_NIVEAUX_QUIZ[q.niveau]}</span><span>${moi.score} pts</span></header>
    <p class="enonce-j">${esc(q.q)}</p>
    <div class="chrono"><div class="piste"><div id="chrono-barre"></div></div></div>
    <div class="boutons n${q.choix.length}">${q.choix.map((c, k) => `<button class="${COULEURS[k]}" data-i="${k}">${forme(k)}<span>${esc(c)}</span></button>`).join('')}</div>`;
  const barre = $('#chrono-barre');
  const t = window.setInterval(() => {
    const reste = duree - (Date.now() - debut);
    barre.style.width = `${Math.max(0, reste / duree * 100)}%`;
    if (reste <= 0) repondre(-1);
  }, 100);
  const repondre = (k: number) => {
    clearInterval(t);
    const [b] = corriger(new Map([['moi', moi]]), q, k >= 0 ? [{ joueur: 'moi', choix: k, ms: Date.now() - debut }] : [], duree);
    app.className = `joueur ${b.juste ? 'juste' : 'faux'}`;
    app.innerHTML = `<main class="centre">
      <p class="verdict-j">${b.juste ? 'Bonne réponse !' : k < 0 ? 'Temps écoulé' : 'Raté…'}</p>
      ${b.juste ? `<p class="gros">+${b.gagnes} points</p>` : `<p>La bonne réponse était : <b>${esc(q.choix[q.bonne])}</b></p>`}
      ${q.info ? `<p class="info">${esc(q.info)}</p>` : ''}
      <button class="principal grand" id="b-suite">${i + 1 < qs.length ? 'Question suivante' : 'Résultat'}</button></main>`;
    $('#b-suite').addEventListener('click', () => solo(qs, i + 1, moi, justes + (b.juste ? 1 : 0)));
  };
  on('[data-i]', 'click', (e) => repondre(+(e.currentTarget as HTMLElement).dataset.i!));
}

// ---------------------------------------------------------------- Questions du club

function editeur() {
  const liste = perso();
  app.className = 'reglages';
  app.innerHTML = `
    <header class="tete"><button class="retour" id="b-retour">← Retour</button></header>
    <main class="centre etroit large">
      <h2>Questions du club</h2>
      <p class="note">Ajoutez vos propres questions. Elles sont gardées sur cet appareil : utilisez « Copier » et « Importer » pour les passer à l’ordinateur qui anime la partie.</p>
      <form id="f-q" class="carte">
        <label>Niveau <select id="q-niv">${([1, 2, 3] as NiveauQuiz[]).map((n) => `<option value="${n}">${NOMS_NIVEAUX_QUIZ[n]}</option>`).join('')}</select></label>
        <label>Question <input id="q-texte" required maxlength="160" placeholder="Ex. : Quelle est la couleur de Mars ?" /></label>
        ${[0, 1, 2, 3].map((i) => `<label class="rep-ed ${COULEURS[i]}">${forme(i)}<input id="q-c${i}" maxlength="60" placeholder="Réponse ${i + 1}${i > 1 ? ' (facultative)' : ''}" ${i < 2 ? 'required' : ''}/>
          <span class="bonne-ed"><input type="radio" name="bonne" value="${i}" ${i === 0 ? 'checked' : ''}/> bonne</span></label>`).join('')}
        <label>Le saviez-vous ? <input id="q-info" maxlength="200" placeholder="Facultatif, affiché après la réponse" /></label>
        <button class="principal">Ajouter la question</button>
        <p class="note" id="msg"></p>
      </form>
      <ul class="liste-perso">${liste.map((q, i) => `<li><span><small>${NOMS_NIVEAUX_QUIZ[q.niveau]}</small> ${esc(q.q)}<small>✓ ${esc(q.choix[q.bonne])}</small></span><button data-suppr="${i}" aria-label="Supprimer">✕</button></li>`).join('') || '<li class="vide">Aucune question ajoutée pour l’instant.</li>'}</ul>
      <div class="ligne"><button id="b-copier" ${liste.length ? '' : 'disabled'}>Copier les questions</button><button id="b-importer">Importer</button></div>
      <textarea id="import" rows="4" hidden placeholder="Collez ici les questions copiées depuis un autre appareil"></textarea>
    </main>`;
  $('#b-retour').addEventListener('click', accueil);
  $('#f-q').addEventListener('submit', (e) => {
    e.preventDefault();
    const choix: string[] = [], val = (s: string) => $<HTMLInputElement>(s).value.trim();
    let bonne = +(app.querySelector<HTMLInputElement>('input[name=bonne]:checked')?.value ?? 0);
    [0, 1, 2, 3].forEach((i) => {
      const c = val(`#q-c${i}`);
      if (c) choix.push(c); else if (i < bonne) bonne--; else if (i === bonne) bonne = -1;
    });
    const q: Partial<Question> = { id: `club-${Date.now().toString(36)}`, niveau: +val('#q-niv') as NiveauQuiz, q: val('#q-texte'), choix, bonne, info: val('#q-info') || undefined };
    if (!questionValide(q)) { $('#msg').textContent = 'Il faut une question, au moins deux réponses, et cocher la bonne parmi les réponses remplies.'; return; }
    ecrire(CLE_PERSO, [...liste, q]);
    editeur();
  });
  on('[data-suppr]', 'click', (e) => { liste.splice(+(e.currentTarget as HTMLElement).dataset.suppr!, 1); ecrire(CLE_PERSO, liste); editeur(); });
  $('#b-copier').addEventListener('click', async (e) => {
    const b = e.currentTarget as HTMLButtonElement;
    try { await navigator.clipboard.writeText(JSON.stringify(liste)); b.textContent = 'Copié !'; } catch { b.textContent = 'Copie impossible'; }
  });
  $('#b-importer').addEventListener('click', () => {
    const ta = $<HTMLTextAreaElement>('#import');
    if (ta.hidden) { ta.hidden = false; ta.focus(); return; }
    try {
      const lues = (JSON.parse(ta.value) as Partial<Question>[]).filter(questionValide);
      const ids = new Set(liste.map((q) => q.id));
      ecrire(CLE_PERSO, [...liste, ...lues.filter((q) => !ids.has(q.id))]);
      editeur();
    } catch { ta.value = ''; ta.placeholder = 'Texte non reconnu : collez exactement ce qui a été copié.'; }
  });
}

// ---------------------------------------------------------------- Profils des membres

function ecranProfils(depuisPodium: boolean) {
  const profils = lire<Record<string, Profil>>(CLE_PROFILS, {});
  const liste = profilsTries(profils);
  const fmtJour = (iso: string) => (iso ? new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
  app.className = 'reglages profils';
  app.innerHTML = `
    <header class="tete"><button class="retour" id="b-retour">← Retour</button></header>
    <main class="centre large-profils">
      <h2>Profils des membres</h2>
      <p class="note">Mis à jour à la fin de chaque partie animée depuis cet ordinateur. Un membre est reconnu par son pseudo : demandez à chacun de garder le même.</p>
      <div class="scroll"><table class="profils-table">
        <thead><tr><th>Membre</th><th>Parties</th><th>Bonnes réponses</th><th>Réussite</th><th>Meilleur score</th><th>Victoires</th><th>Dernière partie</th><th></th></tr></thead>
        <tbody>${liste.map((p) => `<tr><td>${esc(p.nom)}</td><td>${p.parties}</td><td><b>${p.justes}</b> / ${p.questions}</td>
          <td><span class="jauge"><i style="width:${Math.round(p.taux * 100)}%"></i></span> ${Math.round(p.taux * 100)} %</td>
          <td>${p.meilleur}</td><td>${p.victoires}</td><td>${fmtJour(p.derniere)}</td>
          <td><button class="petit" data-suppr="${esc(p.cle)}" aria-label="Supprimer le profil de ${esc(p.nom)}">✕</button></td></tr>`).join('')
          || '<tr><td colspan="8" class="vide">Aucun profil pour l’instant : ils apparaîtront après la première partie.</td></tr>'}</tbody>
      </table></div>
      <div class="ligne"><button id="b-copier" ${liste.length ? '' : 'disabled'}>Copier les profils</button><button id="b-importer">Importer</button></div>
      <textarea id="import" rows="4" hidden placeholder="Collez ici les profils copiés depuis un autre ordinateur"></textarea>
    </main>`;
  $('#b-retour').addEventListener('click', () => (depuisPodium ? podium() : accueil()));
  let confirme = '';
  on('[data-suppr]', 'click', (e) => {
    const b = e.currentTarget as HTMLButtonElement, k = b.dataset.suppr!;
    if (confirme !== k) { confirme = k; b.textContent = 'Sûr ?'; return; }
    delete profils[k];
    ecrire(CLE_PROFILS, profils);
    ecranProfils(depuisPodium);
  });
  $('#b-copier').addEventListener('click', async (e) => {
    const b = e.currentTarget as HTMLButtonElement;
    try { await navigator.clipboard.writeText(JSON.stringify(profils)); b.textContent = 'Copié !'; } catch { b.textContent = 'Copie impossible'; }
  });
  $('#b-importer').addEventListener('click', () => {
    const ta = $<HTMLTextAreaElement>('#import');
    if (ta.hidden) { ta.hidden = false; ta.focus(); return; }
    try {
      const lus = JSON.parse(ta.value) as Record<string, Profil>;
      const ok = Object.fromEntries(Object.entries(lus).filter(([, p]) => p && typeof p.nom === 'string' && Number.isFinite(p.justes)));
      ecrire(CLE_PROFILS, { ...profils, ...ok });
      ecranProfils(depuisPodium);
    } catch { ta.value = ''; ta.placeholder = 'Texte non reconnu : collez exactement ce qui a été copié.'; }
  });
}

// ---------------------------------------------------------------- Démarrage

if (params.get('partie')) {
  const code = params.get('partie')!.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
  if (code.length === 4) ecranPseudo(code); else accueil();
} else accueil();

