// Mode animateur : composer une séance à partir des leçons du parcours et la projeter au local, diapositive par diapositive.
import { entete, esc, $, lire, ecrire } from './commun';
import { NIVEAUX, TOUTES_LECONS, type Lecon } from './formation-data';

entete('seance.html');

const app = document.createElement('main');
app.className = 'page';
document.body.append(app);
const style = document.createElement('style');
style.textContent = `
  .choix-niveaux { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 270px), 1fr)); gap: 14px; }
  .choix-niveaux fieldset { border: 1px solid #ffffff1a; border-top: 4px solid var(--c); border-radius: 16px; padding: 12px 14px; margin: 0; background: #ffffff06; }
  .choix-niveaux legend { font-weight: 800; padding: 0 6px; color: #fff; }
  .choix-niveaux label { flex-direction: row; align-items: center; gap: 8px; color: var(--texte); padding: 4px 0; }
  .options { display: flex; gap: 18px; flex-wrap: wrap; align-items: flex-end; margin: 18px 0; }
  .options .coche { flex-direction: row; align-items: center; gap: 8px; color: var(--texte); }
  /* Projection */
  .scene { position: fixed; inset: 0; z-index: 100; background: radial-gradient(1200px 800px at 80% -10%, #2a1f6a55, transparent 60%), linear-gradient(180deg, #03050f, #0a1033);
    display: grid; grid-template-rows: minmax(0, 1fr) auto; color: #fff; }
  .scene.nuit { filter: grayscale(1) sepia(1) saturate(5) hue-rotate(-45deg) brightness(.55); }
  .diapo { padding: 5vh 7vw 2vh; overflow: auto; display: flex; flex-direction: column; justify-content: center; animation: monte .45s both; }
  .diapo .sur { font-size: clamp(16px, 1.5vw, 24px); letter-spacing: .14em; text-transform: uppercase; color: var(--c, #ffd166); font-weight: 700; margin-bottom: 1.5vh; }
  .diapo h1 { font-size: clamp(44px, 6vw, 110px); margin: 0 0 3vh; }
  .diapo h2 { font-size: clamp(32px, 3.6vw, 64px); margin: 0 0 3vh; line-height: 1.1; }
  .diapo .grand { font-size: clamp(24px, 2.5vw, 42px); line-height: 1.5; max-width: 52ch; }
  .diapo .grand li { margin-bottom: 1vh; }
  .diapo .grand b { color: var(--c, #ffd166); }
  .diapo .retenir { font-size: clamp(30px, 3.4vw, 60px); font-weight: 750; line-height: 1.3; max-width: 30ch; border-left: 10px solid var(--c); padding-left: 3vw; }
  .diapo .reponses { display: grid; gap: 1.6vh; margin-top: 2vh; }
  .diapo .reponses div { font-size: clamp(24px, 2.4vw, 40px); padding: 1.4vh 2vw; border-radius: 18px; background: #ffffff10; border: 2px solid #ffffff22; display: flex; gap: 1.4vw; align-items: center; }
  .diapo .reponses span { flex: none; width: 1.8em; height: 1.8em; border-radius: 50%; display: grid; place-items: center; background: #ffffff1a; font-weight: 800; }
  .diapo .reponses .bonne { background: #135c3c; border-color: #5fd39a; }
  .diapo .reponses .autre { opacity: .45; }
  .diapo .pourquoi { font-size: clamp(22px, 2vw, 34px); color: #cfe0ff; margin-top: 3vh; }
  .barre-seance { display: flex; align-items: center; gap: 16px; padding: 10px 24px; background: #0008; font-size: 16px; color: #a3b0d8; }
  .barre-seance .prog { flex: 1; height: 6px; border-radius: 6px; background: #ffffff1a; overflow: hidden; }
  .barre-seance .prog i { display: block; height: 100%; background: linear-gradient(90deg, #7fb2ff, #ffd166, #ff9ec9); transition: width .3s; }
  .barre-seance button { min-height: 36px; padding: 4px 12px; font-size: 15px; background: #ffffff12; }
  .barre-seance time { font-variant-numeric: tabular-nums; color: #fff; }`;
document.head.append(style);

interface Prefs { lecons: string[]; quiz: boolean; nuit: boolean; titre: string }
const prefs = lire<Prefs>('seance', { lecons: NIVEAUX[0].lecons.slice(0, 2).map((l) => l.id), quiz: true, nuit: false, titre: 'Séance du club' });

app.innerHTML = `
  <h1>Mode animateur</h1>
  <p class="intro">Composez la séance de ce soir avec les leçons du parcours, puis projetez-la au local : textes très grands, questions à poser à la salle avec la réponse qui s’affiche quand vous le décidez, et mode nuit rouge pour ne pas éblouir sur le terrain.</p>
  <section class="panneau">
    <div class="options">
      <label style="min-width:280px;flex:1;max-width:460px">Titre de la séance<input id="titre" value="${esc(prefs.titre)}"></label>
      <label class="coche"><input type="checkbox" id="quiz" ${prefs.quiz ? 'checked' : ''}> Questions à la salle</label>
      <label class="coche"><input type="checkbox" id="nuit" ${prefs.nuit ? 'checked' : ''}> Mode nuit rouge</label>
    </div>
    <div class="choix-niveaux">${NIVEAUX.map((n) => `<fieldset style="--c:${n.couleur}"><legend>${esc(n.titre)}</legend>
      ${n.lecons.map((l) => `<label><input type="checkbox" value="${l.id}" ${prefs.lecons.includes(l.id) ? 'checked' : ''}> ${esc(l.titre)} <small style="color:var(--doux)">${l.duree} min</small></label>`).join('')}</fieldset>`).join('')}</div>
    <div class="ligne" style="margin-top:18px;align-items:center"><button class="principal" id="lancer">Lancer la séance</button><span class="note" id="resume"></span></div>
  </section>
  <section class="panneau" style="margin-top:20px">
    <h2>Pendant la séance</h2>
    <p class="note" style="font-size:16px;margin:0">Flèche droite, espace ou clic : diapositive suivante (et réponse aux questions). Flèche gauche : retour. <b>N</b> : mode nuit. <b>F</b> : plein écran. Échap : quitter.</p>
  </section>`;

const choisies = () => Array.from(document.querySelectorAll<HTMLInputElement>('.choix-niveaux input:checked')).map((i) => i.value);
function resume() {
  const ls = TOUTES_LECONS.filter((l) => choisies().includes(l.id));
  $('#resume').textContent = ls.length ? `${ls.length} leçon${ls.length > 1 ? 's' : ''}, environ ${ls.reduce((a, l) => a + l.duree, 0) + ($<HTMLInputElement>('#quiz').checked ? ls.reduce((a, l) => a + l.quiz.length, 0) : 0)} minutes` : 'Cochez au moins une leçon.';
  $<HTMLButtonElement>('#lancer').disabled = !ls.length;
}
app.addEventListener('input', resume);
resume();

// ---------------------------------------------------------------- Diapositives

type Diapo = { c: string; html: string; question?: { l: Lecon; i: number } };

function construire(p: Prefs): Diapo[] {
  const ls = TOUTES_LECONS.filter((l) => p.lecons.includes(l.id));
  const date = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const d: Diapo[] = [{ c: '#ffd166', html: `<div class="sur">Club Astro Littoral · ${esc(date)}</div><h1>${esc(p.titre)}</h1><ol class="grand">${ls.map((l) => `<li>${esc(l.titre)}</li>`).join('')}</ol>` }];
  for (const l of ls) {
    const n = NIVEAUX.find((x) => x.lecons.includes(l))!, ni = NIVEAUX.indexOf(n) + 1;
    d.push({ c: n.couleur, html: `<div class="sur">Niveau ${ni} · ${esc(n.titre)}</div><h1>${esc(l.titre)}</h1><p class="grand">${esc(l.objectif)}</p>` });
    d.push({ c: n.couleur, html: `<div class="sur">${esc(l.titre)}</div><div class="grand">${l.corps}</div>` });
    d.push({ c: n.couleur, html: `<div class="sur">À retenir</div><p class="retenir">${esc(l.retenir)}</p>` });
    if (p.quiz) l.quiz.forEach((_, i) => d.push({ c: n.couleur, html: '', question: { l, i } }));
  }
  d.push({ c: '#ff9ec9', html: `<div class="sur">Ce qu’il faut retenir ce soir</div><ul class="grand">${ls.map((l) => `<li><b>${esc(l.titre)}</b> : ${esc(l.retenir)}</li>`).join('')}</ul><p class="grand" style="margin-top:3vh">Pour réviser chez vous : le parcours de formation sur le site du club.</p>` });
  return d;
}

function question(l: Lecon, i: number, revele: boolean) {
  const q = l.quiz[i];
  return `<div class="sur">Question ${i + 1} / ${l.quiz.length} · ${esc(l.titre)}</div><h2>${esc(q.q)}</h2>
    <div class="reponses">${q.choix.map((c, j) => `<div class="${revele ? (j === q.bonne ? 'bonne' : 'autre') : ''}"><span>${'ABCD'[j]}</span>${esc(c)}</div>`).join('')}</div>
    ${revele ? `<p class="pourquoi">${esc(q.pourquoi)}</p>` : ''}`;
}

function lancer() {
  const p: Prefs = { lecons: choisies(), quiz: $<HTMLInputElement>('#quiz').checked, nuit: $<HTMLInputElement>('#nuit').checked, titre: $<HTMLInputElement>('#titre').value.trim() || 'Séance du club' };
  ecrire('seance', p);
  const diapos = construire(p);
  let k = 0, revele = false;
  const debut = Date.now();
  const scene = document.createElement('div');
  scene.className = `scene${p.nuit ? ' nuit' : ''}`;
  scene.innerHTML = `<div class="diapo" id="diapo"></div><div class="barre-seance"><button data-a="prec">←</button><span id="num"></span><div class="prog"><i id="prog"></i></div><time id="temps">0:00</time><button data-a="nuit">Nuit</button><button data-a="quitter">Quitter</button><button data-a="suiv">→</button></div>`;
  document.body.append(scene);
  document.documentElement.requestFullscreen?.().catch(() => {});

  const afficher = () => {
    const d = diapos[k], el = scene.querySelector<HTMLElement>('#diapo')!;
    el.style.setProperty('--c', d.c);
    el.innerHTML = d.question ? question(d.question.l, d.question.i, revele) : d.html;
    el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
    scene.querySelector('#num')!.textContent = `${k + 1} / ${diapos.length}`;
    (scene.querySelector('#prog') as HTMLElement).style.width = `${((k + 1) / diapos.length) * 100}%`;
  };
  const suivant = () => {
    if (diapos[k].question && !revele) { revele = true; return afficher(); }
    if (k < diapos.length - 1) { k++; revele = false; afficher(); }
  };
  const precedent = () => { if (k > 0) { k--; revele = false; afficher(); } };
  const quitter = () => {
    clearInterval(chrono); removeEventListener('keydown', clavier); scene.remove(); delete document.body.dataset.toucheN;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  };
  const clavier = (e: KeyboardEvent) => {
    if (['ArrowRight', ' ', 'PageDown', 'Enter'].includes(e.key)) { e.preventDefault(); suivant(); }
    else if (['ArrowLeft', 'PageUp', 'Backspace'].includes(e.key)) { e.preventDefault(); precedent(); }
    else if (e.key === 'Escape') quitter();
    else if (e.key.toLowerCase() === 'n') scene.classList.toggle('nuit');
    else if (e.key.toLowerCase() === 'f') { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); else document.documentElement.requestFullscreen?.().catch(() => {}); }
  };
  addEventListener('keydown', clavier);
  document.body.dataset.toucheN = 'locale'; // N bascule le mode nuit de la projection, pas celui de la page
  scene.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest<HTMLElement>('[data-a]')?.dataset.a;
    if (a === 'prec') precedent(); else if (a === 'suiv') suivant(); else if (a === 'quitter') quitter(); else if (a === 'nuit') scene.classList.toggle('nuit');
    else if (!a && !(e.target as HTMLElement).closest('a')) suivant();
  });
  const chrono = setInterval(() => {
    const s = Math.floor((Date.now() - debut) / 1000);
    scene.querySelector('#temps')!.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }, 1000);
  afficher();
}
$('#lancer').addEventListener('click', lancer);
