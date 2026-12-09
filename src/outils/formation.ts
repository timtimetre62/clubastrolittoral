// Parcours de formation du club : niveaux, leçons interactives, mini-quiz, progression et badges, mode projection.
import { entete, esc, $, lire, ecrire } from './commun';
import { NIVEAUX, TOUTES_LECONS, type Lecon, type Calcul } from './formation-data';
import {
  avancement, type Progression, gainLumiere, pouvoirSeparateur, grossMax, magLimite, grossissement, pupilleSortie,
  echantillonnage, verdictEchantillonnage, regle500, deriveMax, gainEmpilement,
} from './formation-calc';

entete('formation.html');
const nf = (x: number, n = 0) => x.toLocaleString('fr-FR', { maximumFractionDigits: n, minimumFractionDigits: n });
let prog = lire<Progression>('parcours', { faites: {}, quiz: {} });
const sauver = () => ecrire('parcours', prog);
const idsNiveau = (i: number) => NIVEAUX[i].lecons.map((l) => l.id);
const tousIds = TOUTES_LECONS.map((l) => l.id);

const app = document.createElement('main');
app.className = 'page';
document.body.append(app);
const style = document.createElement('style');
style.textContent = `
  .tete { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 26px; align-items: center; margin-bottom: 26px; }
  .anneau { position: relative; width: 168px; height: 168px; }
  .anneau svg { width: 100%; height: 100%; transform: rotate(-90deg); }
  .anneau .pc { position: absolute; inset: 0; display: grid; place-items: center; text-align: center; line-height: 1.1; }
  .anneau .pc b { font-size: 40px; display: block; }
  .anneau .pc small { color: var(--doux); font-size: 13px; }
  .badges { display: flex; gap: 12px; flex-wrap: wrap; margin-top: 16px; }
  .badge { display: flex; align-items: center; gap: 10px; padding: 8px 14px 8px 8px; border-radius: 40px; background: #ffffff0a; border: 1px solid #ffffff1a; font-size: 14px; color: var(--doux); }
  .badge svg { width: 38px; height: 38px; flex: none; }
  .badge.gagne { color: #fff; background: linear-gradient(135deg, var(--c, #ffd166)33, #ffffff08); border-color: var(--c); box-shadow: 0 0 30px -10px var(--c); }
  .badge:not(.gagne) svg { filter: grayscale(1) opacity(.45); }
  .niveau { margin-bottom: 30px; }
  .niveau-tete { display: flex; align-items: center; gap: 14px; margin-bottom: 12px; }
  .niveau-tete .num { width: 46px; height: 46px; border-radius: 14px; display: grid; place-items: center; font-weight: 850; font-size: 22px; color: #0a0d1f; background: var(--c); flex: none; box-shadow: 0 8px 26px -8px var(--c); }
  .niveau-tete h2 { margin: 0; font-size: clamp(22px, 2.6vw, 28px); }
  .niveau-tete p { margin: 0; color: var(--doux); font-size: 15px; }
  .barre { height: 6px; border-radius: 6px; background: #ffffff14; overflow: hidden; margin: 0 0 14px; }
  .barre i { display: block; height: 100%; background: var(--c); border-radius: inherit; transition: width .6s; }
  .lecons { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 240px), 1fr)); gap: 12px; }
  .carte-lecon { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 4px 12px; align-items: start; text-align: left; padding: 14px; border-radius: 16px;
    background: linear-gradient(160deg, #ffffff0f, #ffffff04); border: 1px solid #ffffff1a; color: var(--texte); min-height: 0; transition: transform .2s, border-color .2s, box-shadow .2s; }
  .carte-lecon:hover { transform: translateY(-2px); border-color: var(--c); box-shadow: 0 16px 36px -20px var(--c); }
  .carte-lecon .etat { grid-row: span 2; width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; border: 2px solid #ffffff33; font-size: 14px; color: var(--doux); }
  .carte-lecon.faite .etat { background: var(--c); border-color: var(--c); color: #0a0d1f; font-weight: 900; }
  .carte-lecon b { font-size: 16px; line-height: 1.25; }
  .carte-lecon small { color: var(--doux); font-size: 13px; }
  /* Leçon */
  .lecon { max-width: 860px; margin: 0 auto; }
  .fil { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; color: var(--doux); font-size: 14px; margin-bottom: 6px; }
  .fil .pastille { color: #0a0d1f; background: var(--c); padding: 2px 10px; border-radius: 20px; font-weight: 700; }
  .objectif { font-size: 18px; color: #dfe6ff; border-left: 4px solid var(--c); padding: 4px 0 4px 14px; margin: 8px 0 20px; }
  .corps { font-size: 18px; line-height: 1.65; }
  .corps li { margin-bottom: 6px; }
  .corps b { color: #fff; }
  .retenir { margin: 22px 0; padding: 18px 20px; border-radius: 16px; background: linear-gradient(135deg, var(--c)26, #ffffff06); border: 1px solid var(--c); }
  .retenir small { text-transform: uppercase; letter-spacing: .12em; font-size: 12px; color: var(--c); font-weight: 700; }
  .retenir p { margin: 4px 0 0; font-size: 18px; font-weight: 600; }
  .calcul { margin: 22px 0; }
  .calcul .ligne label { flex: 1; min-width: 150px; }
  .resultats { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 170px), 1fr)); gap: 10px; margin-top: 14px; }
  .resultats div { background: #00000033; border: 1px solid #ffffff14; border-radius: 12px; padding: 10px 12px; }
  .resultats small { display: block; color: var(--doux); font-size: 13px; }
  .resultats b { font-size: 22px; font-variant-numeric: tabular-nums; }
  .quiz { display: grid; gap: 16px; margin-top: 10px; }
  .question p { margin: 0 0 8px; font-weight: 600; font-size: 17px; }
  .choix { display: flex; flex-wrap: wrap; gap: 8px; }
  .choix button { text-align: left; }
  .choix button.bon { background: #135c3c; border-color: var(--vert); }
  .choix button.faux { background: #5c1e1e; border-color: var(--rouge); }
  .pourquoi { margin: 8px 0 0; font-size: 15px; color: #cfe0ff; }
  .pied-lecon { display: flex; gap: 10px; flex-wrap: wrap; justify-content: space-between; align-items: center; margin-top: 26px; }
  .bravo { text-align: center; padding: 26px; border-radius: 20px; background: radial-gradient(circle at 50% 0%, var(--c)44, transparent 70%), #ffffff08; border: 1px solid var(--c); margin-top: 22px; animation: monte .6s both; }
  .bravo svg { width: 96px; height: 96px; }
  canvas.empile { width: 100%; max-width: 420px; aspect-ratio: 1; border-radius: 12px; display: block; margin: 12px auto 0; background: #000; image-rendering: pixelated; }
  .disques { display: flex; gap: 22px; align-items: center; justify-content: center; margin-top: 12px; flex-wrap: wrap; }
  .disques div { text-align: center; color: var(--doux); font-size: 13px; }
  .disques span { display: block; border-radius: 50%; margin: 0 auto 6px; background: radial-gradient(circle at 35% 35%, #fff6d0, #ffd166 60%, #c98a1c); }
  /* Projection au local */
  body.projection .nav-outils, body.projection .pied-lecon .secondaire { display: none; }
  body.projection .page { max-width: none; padding: 3vh 6vw; }
  body.projection .lecon { max-width: 1400px; }
  body.projection .corps, body.projection .retenir p { font-size: clamp(22px, 2.2vw, 34px); }
  body.projection .objectif { font-size: clamp(20px, 1.8vw, 28px); }
  body.projection h1 { font-size: clamp(44px, 5vw, 84px); }
  body.projection .question p, body.projection .choix button { font-size: clamp(20px, 1.8vw, 28px); }
  @media (max-width: 700px) { .tete { grid-template-columns: minmax(0, 1fr); } .anneau { margin: 0 auto; } }`;
document.head.append(style);

function medaille(couleur: string, i: number) {
  const motifs = [
    '<path d="M24 14 l2.6 5.6 6 .7 -4.5 4.1 1.2 6 -5.3 -3 -5.3 3 1.2 -6 -4.5 -4.1 6 -.7z" fill="#0a0d1f"/>',
    '<g fill="none" stroke="#0a0d1f" stroke-width="2.4" stroke-linecap="round"><path d="M15 30 L31 18"/><path d="M27 32 l3 -6 M19 32 l-2 -4"/></g><circle cx="32" cy="17" r="2.6" fill="#0a0d1f"/>',
    '<g fill="none" stroke="#0a0d1f" stroke-width="2.4"><ellipse cx="24" cy="24" rx="10" ry="6"/><circle cx="24" cy="24" r="2.4" fill="#0a0d1f"/></g>',
    '<g fill="none" stroke="#0a0d1f" stroke-width="2.2"><rect x="14" y="18" width="20" height="14" rx="3"/><circle cx="24" cy="25" r="4.5"/><path d="M19 18 l2 -3 h6 l2 3"/></g>',
  ];
  return `<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="${couleur}"/><circle cx="24" cy="24" r="17.5" fill="none" stroke="#0a0d1f" stroke-opacity=".35" stroke-width="1.5" stroke-dasharray="2 3"/>${motifs[i]}</svg>`;
}

// ---------------------------------------------------------------- Accueil du parcours

function accueil() {
  document.body.classList.remove('projection');
  const total = avancement(prog, tousIds);
  const suivante = TOUTES_LECONS.find((l) => !prog.faites[l.id]);
  const C = 2 * Math.PI * 70;
  app.innerHTML = `
    <section class="tete">
      <div>
        <h1>Parcours de formation</h1>
        <p class="intro" style="margin-bottom:12px">Du premier regard au ciel jusqu’à l’astrophoto : ${TOUTES_LECONS.length} leçons courtes en quatre niveaux, chacune avec l’essentiel à retenir, un outil du club pour pratiquer et un mini-quiz. Votre progression reste sur cet appareil.</p>
        ${suivante ? `<button class="principal" data-ouvrir="${suivante.id}">${total ? 'Continuer' : 'Commencer'} : ${esc(suivante.titre)}</button>` : '<p><b>Parcours terminé, bravo !</b></p>'}
        <div class="badges">${NIVEAUX.map((n, i) => `<div class="badge${avancement(prog, idsNiveau(i)) === 1 ? ' gagne' : ''}" style="--c:${n.couleur}">${medaille(n.couleur, i)}${esc(n.badge)}</div>`).join('')}</div>
      </div>
      <div class="anneau" role="img" aria-label="Progression ${Math.round(total * 100)} %">
        <svg viewBox="0 0 160 160"><defs><linearGradient id="gp" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7fb2ff"/><stop offset=".5" stop-color="#ffd166"/><stop offset="1" stop-color="#ff9ec9"/></linearGradient></defs>
          <circle cx="80" cy="80" r="70" fill="none" stroke="#ffffff14" stroke-width="12"/>
          ${total ? `<circle cx="80" cy="80" r="70" fill="none" stroke="url(#gp)" stroke-width="12" stroke-linecap="round" stroke-dasharray="${(C * total).toFixed(1)} ${C.toFixed(1)}"/>` : ''}</svg>
        <div class="pc"><div><b>${Math.round(total * 100)} %</b><small>${tousIds.filter((i) => prog.faites[i]).length} / ${tousIds.length} leçons</small></div></div>
      </div>
    </section>
    ${NIVEAUX.map((n, i) => `<section class="niveau" style="--c:${n.couleur}">
      <div class="niveau-tete"><span class="num">${i + 1}</span><div><h2>${esc(n.titre)}</h2><p>${esc(n.accroche)}</p></div></div>
      <div class="barre"><i style="width:${(avancement(prog, idsNiveau(i)) * 100).toFixed(0)}%"></i></div>
      <div class="lecons">${n.lecons.map((l, j) => `<button class="carte-lecon${prog.faites[l.id] ? ' faite' : ''}" data-ouvrir="${l.id}">
        <span class="etat">${prog.faites[l.id] ? '✓' : j + 1}</span><b>${esc(l.titre)}</b><small>${l.duree} min${l.outil ? ' · avec un outil' : ''}${l.calcul ? ' · calculateur' : ''}${prog.quiz[l.id] !== undefined ? ` · quiz ${Math.round(prog.quiz[l.id] * 100)} %` : ''}</small></button>`).join('')}</div>
    </section>`).join('')}
    <p class="note">Pour animer une séance au local, composez-la dans le <a href="seance.html">mode animateur</a>, ou ouvrez une leçon puis « Projeter ». <button id="raz" style="min-height:0;padding:2px 10px;font-size:13px;margin-left:8px">Remettre ma progression à zéro</button></p>`;
  $('#raz').addEventListener('click', () => {
    if (!confirm('Effacer votre progression sur cet appareil ?')) return;
    prog = { faites: {}, quiz: {} }; sauver(); accueil();
  });
}

// ---------------------------------------------------------------- Calculateurs intégrés aux leçons

function calculateur(c: Calcul): string {
  const champ = (id: string, label: string, val: number, attrs = '') => `<label>${label}<input type="number" id="${id}" value="${val}" ${attrs}></label>`;
  const corps: Record<Calcul, string> = {
    main: `<div class="ligne"><label>Ce que je veux mesurer<select id="c-objet">
        <option value="25">La casserole de la Grande Ourse (25°)</option><option value="5.4">Merak → Dubhe (5,4°)</option><option value="2.7">Ceinture d’Orion (2,7°)</option>
        <option value="1.8">Les Pléiades (1,8°)</option><option value="0.5">La pleine Lune (0,5°)</option><option value="28.7">Dubhe → Polaire (29°)</option><option value="5">Le champ d’un chercheur 8×50 (5°)</option></select></label></div>
      <div class="resultats" id="c-res"></div>`,
    collecte: `<div class="ligne">${champ('c-d', 'Diamètre de l’objectif (mm)', 200, 'min="20" max="1000"')}</div><div class="resultats" id="c-res"></div><div class="disques" id="c-disques"></div>`,
    grossissement: `<div class="ligne">${champ('c-f', 'Focale de l’instrument (mm)', 1000, 'min="100" max="5000"')}${champ('c-d', 'Diamètre (mm)', 200, 'min="20" max="1000"')}
        <label>Oculaire<select id="c-o">${[40, 32, 25, 20, 15, 12, 10, 8, 6, 5, 4].map((o) => `<option${o === 25 ? ' selected' : ''}>${o}</option>`).join('')}</select></label></div><div class="resultats" id="c-res"></div>`,
    echantillonnage: `<div class="ligne">${champ('c-f', 'Focale (mm)', 600, 'min="50" max="5000"')}${champ('c-p', 'Pixel (µm)', 3.76, 'min="1" max="15" step="0.01"')}${champ('c-s', 'Turbulence (″)', 3, 'min="1" max="6" step="0.5"')}</div><div class="resultats" id="c-res"></div>`,
    pose: `<div class="ligne">${champ('c-f', 'Focale de l’objectif (mm)', 24, 'min="8" max="2000"')}<label>Capteur<select id="c-k"><option value="1">Plein format</option><option value="1.5">APS-C (Nikon, Sony, Fuji)</option><option value="1.6">APS-C (Canon)</option><option value="2">Micro 4/3</option></select></label>
        ${champ('c-e', 'Erreur de mise en station (′)', 5, 'min="0" max="60" step="0.5"')}</div><div class="resultats" id="c-res"></div>`,
    empilement: `<div class="ligne"><label style="max-width:460px">Nombre de poses empilées : <b id="c-nv">1</b><input type="range" id="c-n" min="0" max="8" step="1" value="0"></label></div>
      <div class="resultats" id="c-res"></div><canvas class="empile" id="c-cv" width="160" height="160" aria-label="Galaxie simulée"></canvas>`,
  };
  return `<section class="panneau calcul"><h2 style="font-size:20px">Essayez</h2>${corps[c]}</section>`;
}

function activerCalcul(c: Calcul) {
  const v = (id: string) => Number(($<HTMLInputElement>(`#${id}`)).value) || 0;
  const res = (items: [string, string][]) => { $('#c-res').innerHTML = items.map(([a, b]) => `<div><small>${a}</small><b>${b}</b></div>`).join(''); };
  const maj: Record<Calcul, () => void> = {
    main: () => {
      const d = v('c-objet');
      const poings = Math.floor(d / 10), trois = Math.floor((d - poings * 10) / 5), doigts = Math.round(d - poings * 10 - trois * 5);
      const pl = (k: number, m: string) => `${k} ${m}${k > 1 ? 's' : ''}`;
      const main = [poings && pl(poings, 'poing'), trois && 'trois doigts', doigts && pl(doigts, 'petit doigt')].filter(Boolean).join(' + ') || 'la moitié d’un petit doigt';
      res([['Avec la main, bras tendu', main], ['En pleines Lunes', `${nf(d / 0.5, 0)} Lunes`]]);
    },
    collecte: () => {
      const d = Math.max(1, v('c-d'));
      res([['Lumière reçue', `${nf(gainLumiere(d), 0)} × l’œil`], ['Détails séparés', `${nf(pouvoirSeparateur(d), 2)}″`], ['Étoiles visibles jusqu’à', `magnitude ${nf(magLimite(d), 1)}`], ['Grossissement max utile', `${nf(grossMax(d), 0)} ×`]]);
      const s = (x: number) => Math.max(4, Math.min(180, x * 0.6));
      $('#c-disques').innerHTML = `<div><span style="width:${s(7)}px;height:${s(7)}px"></span>Votre œil (7 mm)</div><div><span style="width:${s(d)}px;height:${s(d)}px"></span>L’objectif (${nf(d)} mm)</div>`;
    },
    grossissement: () => {
      const f = v('c-f'), d = Math.max(1, v('c-d')), o = v('c-o'), G = grossissement(f, o), p = pupilleSortie(d, G);
      const avis = G > grossMax(d) ? 'Trop fort : image floue et sombre.' : p > 7 ? 'Trop faible : une partie de la lumière n’entre pas dans l’œil.' : p >= 2 ? 'Idéal pour le ciel profond.' : p >= 0.7 ? 'Idéal pour la Lune et les planètes.' : 'Réservé aux nuits très stables.';
      res([['Grossissement', `${nf(G, 0)} ×`], ['Pupille de sortie', `${nf(p, 1)} mm`], ['Champ réel (oculaire 52°)', `${nf(52 / G, 2)}°`], ['Verdict', avis]]);
      $('#c-res').lastElementChild!.querySelector('b')!.style.fontSize = '16px';
    },
    echantillonnage: () => {
      const e = echantillonnage(v('c-p'), Math.max(1, v('c-f'))), vd = verdictEchantillonnage(e, v('c-s') || 3);
      res([['Échantillonnage', `${nf(e, 2)}″/pixel`], ['Verdict', vd === 'bon' ? 'Bien adapté' : vd === 'sous' ? 'Sous-échantillonné' : 'Sur-échantillonné'], ['Une étoile occupe', `${nf((v('c-s') || 3) / e, 1)} pixels`]]);
    },
    pose: () => {
      const f = Math.max(1, v('c-f')), k = v('c-k') || 1, p = regle500(f, k);
      res([['Pose max sur trépied fixe', `${nf(p, p < 10 ? 1 : 0)} s`], ['Focale équivalente', `${nf(f * k, 0)} mm`], ['Dérive en 2 min sur monture', `${nf(deriveMax(v('c-e'), 120), 1)}″`]]);
    },
    empilement: () => {
      const n = 2 ** v('c-n');
      $('#c-nv').textContent = String(n);
      res([['Rapport signal sur bruit', `× ${nf(gainEmpilement(n), 1)}`], ['Temps total (poses de 2 min)', n * 2 >= 60 ? `${nf((n * 2) / 60, 1)} h` : `${n * 2} min`]]);
      galaxie(n);
    },
  };
  const f = maj[c];
  document.querySelectorAll('.calcul input, .calcul select').forEach((el) => el.addEventListener('input', f));
  f();
}

/** Galaxie spirale faible noyée dans le bruit, débruitée par l'empilement de n poses. */
function galaxie(n: number) {
  const cv = $<HTMLCanvasElement>('#c-cv'), g = cv.getContext('2d')!, W = cv.width;
  const img = g.createImageData(W, W);
  let s = 7;
  const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const gauss = () => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(2 * Math.PI * r());
  const sigma = 34 / Math.sqrt(n);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const dx = (x - W / 2) / W, dy = (y - W / 2) / W;
    const rr = Math.hypot(dx, dy * 1.6), a = Math.atan2(dy * 1.6, dx);
    const bras = 0.5 + 0.5 * Math.cos(2 * a - 14 * rr);
    let v = 70 * Math.exp(-rr * 9) * (0.55 + 0.45 * bras) + 120 * Math.exp(-((rr * 26) ** 2));
    for (const [ex, ey, m] of [[0.2, -0.3, 90], [-0.33, 0.12, 60], [0.36, 0.3, 120]]) v += m * Math.exp(-((dx - ex) ** 2 + (dy - ey) ** 2) / 0.00012);
    const b = 18 + v + gauss() * sigma, i = (y * W + x) * 4;
    img.data[i] = Math.min(255, b * 1.05); img.data[i + 1] = Math.min(255, b); img.data[i + 2] = Math.min(255, b * 1.12); img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
}

// ---------------------------------------------------------------- Une leçon

function ouvrir(id: string) {
  const l = TOUTES_LECONS.find((x) => x.id === id);
  if (!l) return accueil();
  const ni = NIVEAUX.findIndex((n) => n.lecons.includes(l)), n = NIVEAUX[ni];
  const k = TOUTES_LECONS.indexOf(l), prec = TOUTES_LECONS[k - 1], suiv = TOUTES_LECONS[k + 1];
  const reponses: (number | null)[] = l.quiz.map(() => null);
  app.innerHTML = `<article class="lecon" style="--c:${n.couleur}">
    <div class="fil"><a href="#" data-retour>← Parcours</a><span class="pastille">Niveau ${ni + 1} · ${esc(n.titre)}</span><span>${l.duree} min</span></div>
    <h1>${esc(l.titre)}</h1>
    <p class="objectif">${esc(l.objectif)}</p>
    <div class="corps">${l.corps}</div>
    <div class="retenir"><small>À retenir</small><p>${esc(l.retenir)}</p></div>
    ${l.calcul ? calculateur(l.calcul) : ''}
    ${l.outil ? `<p><a class="bouton" href="${l.outil[0]}">${esc(l.outil[1])} →</a></p>` : ''}
    <section class="panneau" style="margin-top:22px"><h2>Mini-quiz</h2><div class="quiz">${l.quiz.map((q, i) => `<div class="question" data-q="${i}"><p>${i + 1}. ${esc(q.q)}</p>
      <div class="choix">${q.choix.map((c, j) => `<button data-c="${j}">${esc(c)}</button>`).join('')}</div><p class="pourquoi" hidden></p></div>`).join('')}</div>
      <div id="fin"></div></section>
    <div class="pied-lecon">
      <span>${prec ? `<button class="secondaire" data-ouvrir="${prec.id}">← ${esc(prec.titre)}</button>` : ''}</span>
      <span style="display:flex;gap:10px;flex-wrap:wrap"><button id="projeter">${document.body.classList.contains('projection') ? 'Quitter la projection' : 'Projeter'}</button>${suiv ? `<button class="principal" data-ouvrir="${suiv.id}">${esc(suiv.titre)} →</button>` : ''}</span>
    </div></article>`;
  scrollTo({ top: 0 });
  if (l.calcul) activerCalcul(l.calcul);

  app.querySelectorAll<HTMLElement>('.question').forEach((qEl) => {
    const i = Number(qEl.dataset.q), q = l.quiz[i];
    qEl.querySelectorAll<HTMLButtonElement>('[data-c]').forEach((b) => b.addEventListener('click', () => {
      if (reponses[i] !== null) return;
      const j = Number(b.dataset.c);
      reponses[i] = j;
      b.classList.add(j === q.bonne ? 'bon' : 'faux');
      if (j !== q.bonne) qEl.querySelector(`[data-c="${q.bonne}"]`)!.classList.add('bon');
      const p = qEl.querySelector<HTMLElement>('.pourquoi')!;
      p.hidden = false; p.textContent = (j === q.bonne ? 'Exact. ' : 'Pas tout à fait. ') + q.pourquoi;
      if (reponses.every((x) => x !== null)) terminer(l, ni, reponses);
    }));
  });
  $('#projeter').addEventListener('click', () => {
    const on = !document.body.classList.contains('projection');
    document.body.classList.toggle('projection', on);
    $('#projeter').textContent = on ? 'Quitter la projection' : 'Projeter';
    if (on) document.documentElement.requestFullscreen?.().catch(() => {});
    else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  });
}

function terminer(l: Lecon, ni: number, reponses: (number | null)[]) {
  const score = reponses.filter((r, i) => r === l.quiz[i].bonne).length / l.quiz.length;
  const avant = avancement(prog, idsNiveau(ni));
  prog.faites[l.id] = new Date().toISOString();
  prog.quiz[l.id] = Math.max(score, prog.quiz[l.id] ?? 0);
  sauver();
  const n = NIVEAUX[ni], badge = avant < 1 && avancement(prog, idsNiveau(ni)) === 1;
  $('#fin').innerHTML = badge
    ? `<div class="bravo">${medaille(n.couleur, ni)}<h2 style="margin:10px 0 4px">Badge « ${esc(n.badge)} » obtenu !</h2><p style="margin:0">Vous avez terminé le niveau ${ni + 1}. ${ni < 3 ? `Le niveau ${ni + 2}, « ${esc(NIVEAUX[ni + 1].titre)} », vous attend.` : 'Vous avez terminé tout le parcours du club.'}</p></div>`
    : `<p style="margin:18px 0 0;font-size:18px"><b>${Math.round(score * 100)} % de bonnes réponses.</b> ${score === 1 ? 'Parfait, leçon validée !' : 'Leçon validée ; relisez l’encadré « À retenir » si besoin.'}</p>`;
}

// ---------------------------------------------------------------- Navigation

function route() {
  const id = decodeURIComponent(location.hash.slice(1));
  if (id) ouvrir(id); else accueil();
}
app.addEventListener('click', (e) => {
  const t = (e.target as HTMLElement).closest<HTMLElement>('[data-ouvrir], [data-retour]');
  if (!t) return;
  e.preventDefault();
  location.hash = t.dataset.ouvrir ?? '';
  if (!t.dataset.ouvrir) history.replaceState(null, '', location.pathname), route();
});
addEventListener('hashchange', route);
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement && document.body.classList.contains('projection')) {
    document.body.classList.remove('projection');
    const b = document.getElementById('projeter'); if (b) b.textContent = 'Projeter';
  }
});
route();
