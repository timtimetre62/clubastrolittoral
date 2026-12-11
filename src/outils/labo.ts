// Labo astrophoto : les membres chargent leurs propres images et le navigateur les traite pas à pas.
// Calibration, analyse, alignement, empilement, retouche, export : tout reste sur l'appareil.
import { entete, esc, lire, ecrire } from './commun';
import { RETOUCHE_DEFAUT, type ParamsRetouche } from '../labo/retouche';
import { NOMS_METHODES, methodeConseillee, type Methode, type ParamsPile } from '../labo/pile';
import { NOMS_CATEGORIES, categorieParNom, PREPA_DEFAUT, type Categorie, type OptionsPrepa } from '../labo/pipeline';
import { EXTENSIONS_RAW, lireRaw } from '../labo/formats/raw';
import type { InfosPose } from '../labo/image';
import type { RGBA } from '../labo/rendu';

entete('labo.html');
const nf = (x: number, n = 0) => x.toLocaleString('fr-FR', { maximumFractionDigits: n, minimumFractionDigits: n });
const duree = (s: number) => (s >= 3600 ? `${Math.floor(s / 3600)} h ${String(Math.round((s % 3600) / 60)).padStart(2, '0')}` : s >= 60 ? `${Math.round(s / 60)} min` : `${nf(s, 1)} s`);
const EXTS = ['fits', 'fit', 'fts', 'tif', 'tiff', 'jpg', 'jpeg', 'png', 'webp', 'xisf', ...EXTENSIONS_RAW];

// ---------------------------------------------------------------- Styles

const style = document.createElement('style');
style.textContent = `
  .labo-reel { max-width: 1440px; }
  .labo-reel [hidden] { display: none !important; }
  .etapes { display: flex; gap: 6px; flex-wrap: wrap; list-style: none; padding: 0; margin: 0 0 18px; counter-reset: e; }
  .etapes button { min-height: 40px; padding: 6px 14px 6px 8px; font-size: 15px; border-radius: 999px; }
  .etapes button::before { counter-increment: e; content: counter(e); display: inline-grid; place-items: center; width: 26px; height: 26px; border-radius: 50%; background: #ffffff14; font-weight: 800; font-size: 13px; }
  .etapes button[aria-current=step] { background: linear-gradient(135deg, #ffd16633, #ff9ec922); border-color: #ffd166aa; color: #fff; }
  .etapes button[aria-current=step]::before { background: var(--accent); color: #1b1500; }
  .etapes button.fait::before { content: '✓'; background: #5fd39a33; color: #9ff0c4; }
  .espace { display: grid; grid-template-columns: minmax(0, 1.55fr) minmax(340px, 1fr); gap: 20px; align-items: start; }
  .visionneuse { position: sticky; top: 70px; display: grid; gap: 10px; }
  .ecran { position: relative; border-radius: 16px; overflow: hidden; background: #000; display: grid; place-items: center;
    box-shadow: 0 0 0 1px #ffffff1a, 0 30px 70px -30px #000; }
  .ecran canvas { display: block; width: 100%; height: auto; max-height: 76vh; object-fit: contain; }
  .ecran svg.calque { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
  .ecran .etiquette { position: absolute; left: 12px; top: 10px; background: #000b; padding: 3px 10px; border-radius: 8px; font-size: 13px; color: #dfe6ff; }
  .ecran.loupe-active { cursor: zoom-in; }
  .vide { color: var(--doux); text-align: center; padding: 40px 20px; max-width: 46ch; min-height: 300px; display: grid; align-content: center; }
  .vide b { color: #fff; display: block; font-size: 20px; margin-bottom: 6px; }
  .barre { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
  .barre button { min-height: 44px; padding: 5px 12px; font-size: 14px; }
  .barre button[aria-pressed=true] { border-color: var(--accent); color: #fff; background: #ffd16622; }
  .hist { width: 100%; height: 90px; display: block; border-radius: 10px; background: #02040d; }
  .loupe { display: none; gap: 6px; }
  .loupe.visible { display: grid; }
  .loupe canvas { width: 100%; border-radius: 12px; image-rendering: pixelated; box-shadow: 0 0 0 1px #ffffff1a; }
  .panneaux > section { display: none; }
  .panneaux > section.actif { display: grid; gap: 14px; }
  .depot { border: 2px dashed #5a6ac0aa; border-radius: 16px; padding: 22px 16px; text-align: center; background: #ffffff06; transition: background .2s, border-color .2s; }
  .depot.survol { background: #ffd16614; border-color: var(--accent); }
  .depot p { margin: 4px 0 12px; color: var(--doux); font-size: 15px; }
  .depot .ligne { justify-content: center; }
  .categories { display: flex; gap: 6px; flex-wrap: wrap; }
  .categories span { font-size: 13px; padding: 3px 10px; border-radius: 999px; background: #ffffff10; color: var(--doux); }
  .categories span b { color: #fff; }
  .liste { max-height: 380px; overflow: auto; border-radius: 12px; border: 1px solid #ffffff14; }
  .liste table { font-size: 14px; }
  .liste td, .liste th { padding: 6px 8px; }
  .liste tr { cursor: pointer; }
  .liste tr:hover td { background: #ffffff08; }
  .liste tr.choisi td { background: #ffd16618; }
  .liste tr.ecartee td { opacity: .5; }
  .liste select { font-size: 13px; padding: 3px 6px; min-height: 0; }
  .liste .nom { max-width: 190px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .liste button.x { min-height: 28px; padding: 0 8px; font-size: 13px; }
  .liste img { width: 54px; height: 36px; object-fit: cover; border-radius: 4px; display: block; }
  .qual { display: inline-block; height: 8px; border-radius: 4px; background: linear-gradient(90deg, #ff6b6b, #ffd166, #5fd39a); vertical-align: middle; }
  .reglages { display: grid; gap: 12px; }
  .reglages fieldset { border: 1px solid #ffffff1a; border-radius: 14px; padding: 10px 14px 12px; margin: 0; display: grid; gap: 8px; }
  .reglages legend { color: var(--accent); font-weight: 700; font-size: 14px; padding: 0 6px; }
  .coche { flex-direction: row !important; align-items: center; gap: 8px !important; color: var(--texte) !important; }
  .curseur { display: grid !important; grid-template-columns: 128px minmax(0, 1fr) 56px; gap: 8px !important; align-items: center; color: var(--doux); font-size: 14px; }
  .curseur output { text-align: right; font-variant-numeric: tabular-nums; color: var(--texte); }
  .curseur.inactif { opacity: .5; }
  .choix { display: grid !important; grid-template-columns: 128px minmax(0, 1fr); gap: 8px !important; align-items: center; font-size: 14px; }
  .choix select { font-size: 15px; padding: 6px 10px; }
  .r { accent-color: #ff6b6b; } .v { accent-color: #5fd39a; } .b { accent-color: #7fb2ff; }
  .chiffres { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 8px; }
  .chiffres div { background: #00000033; border: 1px solid #ffffff12; border-radius: 12px; padding: 8px 12px; }
  .chiffres b { display: block; font-size: 20px; font-variant-numeric: tabular-nums; color: #fff; }
  .chiffres small { color: var(--doux); font-size: 13px; }
  .notes { margin: 0; padding-left: 18px; color: #ffd9a0; font-size: 14px; }
  .notes:empty { display: none; }
  .pourquoi { font-size: 14px; color: var(--doux); }
  .pourquoi summary { cursor: pointer; color: var(--bleu); }
  .export { display: grid; gap: 10px; }
  .export button { justify-content: flex-start; text-align: left; }
  .export button small { display: block; color: var(--doux); font-size: 13px; font-weight: 400; }
  .fiche { width: 100%; min-height: 150px; font: 14px/1.5 ui-monospace, monospace; color: var(--texte); background: #040716; border: 1px solid var(--bord); border-radius: 10px; padding: 10px; }
  .sparkline { width: 100%; height: 70px; display: block; }
  .attente { position: fixed; left: 50%; bottom: 22px; translate: -50% 0; z-index: 20; width: min(560px, calc(100vw - 32px)); display: none;
    background: #0b1130ee; border: 1px solid #ffd16655; border-radius: 16px; padding: 12px 16px; box-shadow: 0 20px 50px -10px #000; backdrop-filter: blur(10px); }
  .attente.visible { display: block; }
  .attente .jauge { height: 6px; border-radius: 3px; background: #ffffff14; overflow: hidden; margin-top: 8px; }
  .attente .jauge i { display: block; height: 100%; width: 0; background: linear-gradient(90deg, #ffd166, #ff9e6b); transition: width .2s; }
  .erreur { color: #ffb0b0; background: #ff6b6b1a; border: 1px solid #ff6b6b55; border-radius: 12px; padding: 10px 12px; font-size: 14px; }
  .erreur:empty { display: none; }
  .confiance { display: flex; gap: 10px; align-items: center; font-size: 14px; color: var(--doux); }
  .confiance svg { flex: none; }
  @media (max-width: 1000px) { .espace { grid-template-columns: minmax(0, 1fr); } .visionneuse { position: static; } }`;
document.head.append(style);

// ---------------------------------------------------------------- Page

const app = document.createElement('main');
app.className = 'page labo-reel';
document.body.append(app);
const curseur = (id: string, nom: string, min: number, max: number, pas: number, classe = '') =>
  `<label class="curseur" id="l-${id}">${nom}<input class="${classe}" type="range" id="${id}" min="${min}" max="${max}" step="${pas}"><output id="o-${id}"></output></label>`;

app.innerHTML = `
  <h1>Labo astrophoto</h1>
  <p class="intro">Déposez vos propres poses (FITS de caméra astro, RAW d’appareil photo, TIFF ou JPEG) : le labo les calibre, trie les mauvaises, les aligne, les empile puis vous aide à révéler l’objet. Pour apprendre chaque étape sur une image simulée, voyez le <a href="traitement.html">labo de traitement guidé</a>.</p>
  <div class="confiance"><svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5z" fill="#5fd39a33" stroke="#5fd39a"/><path d="m8 12 3 3 5-6" stroke="#9ff0c4" stroke-width="2" fill="none"/></svg>
    Vos images restent sur votre appareil : tout est calculé dans le navigateur, rien n’est envoyé sur Internet.</div>
  <ol class="etapes" id="etapes"></ol>
  <div class="espace">
    <div class="visionneuse">
      <div class="ecran" id="ecran">
        <div class="vide" id="vide"><b>Aucune image pour l’instant</b>Ajoutez vos fichiers avec le panneau « Vos images », ou essayez avec les images d’exemple pour découvrir le labo en deux minutes.</div>
        <canvas id="toile" hidden></canvas><svg class="calque" id="calque"></svg><span class="etiquette" id="etiquette" hidden></span>
      </div>
      <div class="barre" id="barre-vue" hidden>
        <button id="avant" title="Maintenir pour comparer">Maintenir : sans retouche</button>
        <button id="b-loupe" aria-pressed="false">Loupe 100 %</button>
        <button id="b-echantillons" aria-pressed="false">Voir les zones de fond</button>
        <button id="b-rejets" aria-pressed="false">Carte des rejets</button>
      </div>
      <canvas class="hist" id="hist" width="900" height="180" hidden aria-label="Histogramme"></canvas>
      <div class="loupe" id="loupe"><span class="note" id="loupe-texte">Loupe 100 % : cliquez sur l’image.</span><canvas id="loupe-toile"></canvas></div>
    </div>
    <div class="panneaux" id="panneaux">
      <section class="panneau" data-etape="0">
        <h2>1. Vos images</h2>
        <div class="depot" id="depot">
          <p>Glissez ici vos fichiers ou un dossier entier : brutes, darks, flats, offsets.</p>
          <div class="ligne"><button class="principal" id="b-fichiers">Choisir des fichiers</button><button id="b-dossier">Choisir un dossier</button></div>
          <input type="file" id="in-fichiers" multiple hidden accept="${EXTS.map((e) => '.' + e).join(',')}">
          <input type="file" id="in-dossier" multiple hidden webkitdirectory>
        </div>
        <div class="ligne"><button id="b-demo">Essayer avec des images d’exemple</button><button id="b-vider" hidden>Tout retirer</button></div>
        <div class="categories" id="categories"></div>
        <div class="liste" id="liste-fichiers" hidden></div>
        <details class="pourquoi"><summary>Quels fichiers fournir ?</summary>
          <p><b>Brutes</b> : vos poses de l’objet, plus il y en a mieux c’est (le bruit baisse comme la racine du nombre de poses). <b>Darks</b> : mêmes réglages, même durée, même température, cache sur l’instrument ; ils retirent le signal thermique et les pixels chauds. <b>Flats</b> : un écran uniforme sans rien toucher à l’optique ; ils corrigent le vignetage et les poussières. <b>Offsets</b> : poses les plus courtes possible, cache mis ; ils servent à calibrer les flats. Un seul fichier dans une catégorie est pris comme master déjà fait.</p>
          <p>Le type est reconnu dans l’en-tête FITS ou le nom du fichier (« dark », « flat », « bias »…) ; corrigez-le dans la liste si besoin.</p></details>
        <details class="reglages-avances"><summary class="note" style="cursor:pointer">Réglages avancés (capteur couleur, résolution)</summary>
          <div class="reglages" style="margin-top:10px">
            <label class="choix">Dématriçage<select id="p-demat"><option value="bilineaire">Pleine résolution (bilinéaire)</option><option value="superpixel">Rapide, ½ résolution (super-pixel)</option></select></label>
            <label class="choix">Matrice de Bayer<select id="p-bayer"><option value="auto">Automatique (en-tête)</option><option>RGGB</option><option>BGGR</option><option>GRBG</option><option>GBRG</option><option value="aucun">Aucune (caméra mono)</option></select></label>
            <label class="choix">Binning<select id="p-bin"><option value="1">Aucun</option><option value="2">2×2 (images plus légères)</option></select></label>
            <label class="coche"><input type="checkbox" id="p-cosm"> Corriger les pixels chauds et froids</label>
          </div></details>
        <div class="erreur" id="err-0"></div>
        <div class="ligne"><button class="principal" id="b-analyser" disabled>Analyser les images →</button></div>
      </section>

      <section class="panneau" data-etape="1">
        <h2>2. Analyse et tri</h2>
        <p class="note" style="margin:0">Chaque brute est calibrée et mesurée : nombre d’étoiles, finesse (FWHM), rondeur, transparence du ciel. Les images douteuses sont décochées, vous gardez le dernier mot. La meilleure (★) sert de référence pour l’alignement.</p>
        <div class="chiffres" id="resume-analyse"></div>
        <svg class="sparkline" id="courbe" aria-label="Finesse des étoiles image par image"></svg>
        <ul class="notes" id="notes"></ul>
        <div class="liste" id="liste-analyse"></div>
        <details class="pourquoi"><summary>Comment lire ce tableau ?</summary>
          <p><b>FWHM</b> : largeur des étoiles à mi-hauteur. Plus elle est petite, plus l’image est nette (mise au point, turbulence, suivi). <b>Rondeur</b> : 100 % pour des étoiles rondes, moins si elles filent (vent, suivi, flexion). <b>Transparence</b> : l’éclat des mêmes étoiles comparé aux meilleures images ; une chute signale un voile ou un nuage. <b>Décalage</b> et <b>rotation</b> : ce que l’alignement va corriger (180° après un retournement au méridien, c’est normal).</p></details>
        <div class="erreur" id="err-1"></div>
        <div class="ligne"><button id="retour-0">← Images</button><button class="principal" id="b-vers-pile">Empiler →</button></div>
      </section>

      <section class="panneau" data-etape="2">
        <h2>3. Empilement</h2>
        <div class="reglages">
          <label class="choix">Méthode<select id="p-methode"></select></label>
          ${curseur('p-kbas', 'Rejet bas (κ)', 1, 5, 0.1)}
          ${curseur('p-khaut', 'Rejet haut (κ)', 1, 5, 0.1)}
          <label class="coche"><input type="checkbox" id="p-ponderer"> Donner plus de poids aux meilleures images</label>
        </div>
        <details class="pourquoi"><summary>Quelle méthode choisir ?</summary>
          <p>La <b>moyenne</b> réduit le mieux le bruit mais garde les satellites et les avions. Le <b>rejet sigma</b> écarte, pixel par pixel, les valeurs trop éloignées des autres images : la traînée d’un satellite disparaît. La version <b>winsorisée</b> est plus fiable entre 6 et 30 images, la <b>médiane</b> ou le <b>percentile</b> pour moins de 6. Le labo propose la bonne méthode selon le nombre d’images.</p></details>
        <div class="ligne"><button class="principal" id="b-empiler">Lancer l’empilement</button></div>
        <div class="chiffres" id="resume-pile"></div>
        <div class="erreur" id="err-2"></div>
        <div class="ligne"><button id="retour-1">← Analyse</button><button class="principal" id="b-vers-retouche" disabled>Retoucher →</button></div>
      </section>

      <section class="panneau reglages" data-etape="3">
        <h2>4. Retouche</h2>
        <p class="note" style="margin:0">Chaque réglage s’applique en direct. Les valeurs automatiques sont un bon départ ; affinez ensuite à l’œil, avec la loupe 100 %.</p>
        <fieldset><legend>Cadre</legend><label class="coche"><input type="checkbox" id="r-recadrage"> Retirer les bords incomplets après alignement</label></fieldset>
        <fieldset><legend>Gradient de pollution lumineuse</legend>
          <label class="coche"><input type="checkbox" id="r-fond"> Retirer le gradient</label>
          <label class="choix">Forme<select id="r-degre"><option value="1">Simple (en pente)</option><option value="2">Courbée (conseillé)</option><option value="3">Complexe</option><option value="4">Très complexe (grand champ)</option></select></label>
          ${curseur('r-tol', 'Tolérance', 0.5, 4, 0.1)}
          <span class="note">Une tolérance basse protège mieux les nébuleuses étendues ; affichez les zones de fond pour vérifier qu’aucune n’est posée sur l’objet.</span>
        </fieldset>
        <fieldset id="fs-couleurs"><legend>Couleurs</legend>
          <label class="coche"><input type="checkbox" id="r-neutre"> Fond de ciel neutre (gris)</label>
          <label class="coche"><input type="checkbox" id="r-etoiles"> Étoiles blanches en moyenne (calibration sur les étoiles)</label>
          ${curseur('r-r', 'Rouge', 0.5, 2, 0.01, 'r')}${curseur('r-v', 'Vert', 0.5, 2, 0.01, 'v')}${curseur('r-b', 'Bleu', 0.5, 2, 0.01, 'b')}
          ${curseur('r-scnr', 'Retrait du vert', 0, 1, 0.05)}
        </fieldset>
        <fieldset><legend>Étirement</legend>
          <label class="coche"><input type="checkbox" id="r-auto"> Automatique</label>
          ${curseur('r-cible', 'Luminosité du fond', 0.05, 0.4, 0.005)}
          ${curseur('r-protection', 'Protection étoiles', 0, 300, 1)}
          ${curseur('r-noir', 'Point noir', 0, 0.2, 0.0001)}
          ${curseur('r-milieu', 'Tons moyens', 0.0005, 0.5, 0.0005)}
          ${curseur('r-blanc', 'Point blanc', 0.05, 1, 0.001)}
          <label class="coche"><input type="checkbox" id="r-preserver"> Garder la couleur des étoiles brillantes</label>
        </fieldset>
        <fieldset><legend>Finitions</legend>
          ${curseur('r-saturation', 'Saturation', 0, 2.5, 0.05)}
          ${curseur('r-chroma', 'Bruit coloré', 0, 1, 0.05)}
          ${curseur('r-lum', 'Lissage du fond', 0, 1, 0.05)}
          ${curseur('r-nettete', 'Netteté', 0, 1, 0.05)}
        </fieldset>
        <div class="erreur" id="err-3"></div>
        <div class="ligne"><button id="r-defaut">Réglages d’origine</button><button id="retour-2">← Empilement</button><button class="principal" id="b-vers-export">Exporter →</button></div>
      </section>

      <section class="panneau" data-etape="4">
        <h2>5. Exporter</h2>
        <div class="export">
          <button id="x-png"><span><b>PNG pleine résolution</b><small>L’image finie, sans perte, pour l’imprimer ou l’archiver.</small></span></button>
          <button id="x-jpeg"><span><b>JPEG pour partager</b><small>Plus léger : réseaux, site du club, messagerie.</small></span></button>
          <button id="x-tiff"><span><b>TIFF 16 bits</b><small>Pour continuer dans GIMP, Affinity ou Photoshop sans perdre de nuances.</small></span></button>
          <button id="x-fits"><span><b>FITS 32 bits linéaire</b><small>L’empilement brut, non étiré, pour Siril, PixInsight ou ASTAP.</small></span></button>
        </div>
        <div class="ligne" id="masters"></div>
        <label>Fiche de l’image (à copier avec la photo)<textarea class="fiche" id="fiche" readonly></textarea></label>
        <div class="ligne"><button id="b-copier">Copier la fiche</button><button id="retour-3">← Retouche</button></div>
        <div class="erreur" id="err-4"></div>
      </section>
    </div>
  </div>
  <div class="attente" id="attente" role="status" aria-live="polite"><span id="attente-texte">Calcul…</span><div class="jauge"><i id="attente-jauge"></i></div></div>`;

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

// ---------------------------------------------------------------- Moteur (fil séparé)

const moteur = new Worker(new URL('../labo/moteur.worker.ts', import.meta.url), { type: 'module' });
let req = 0;
const attentes = new Map<number, { ok: (r: any) => void; ko: (e: Error) => void }>();
let occupe = 0;

function attente(visible: boolean, texte = '', f = 0) {
  $('attente').classList.toggle('visible', visible);
  if (texte) $('attente-texte').textContent = texte;
  $('attente-jauge').style.width = `${Math.round(f * 100)}%`;
}

moteur.onmessage = async (e) => {
  const m = e.data;
  if (m.t === 'progres') { if (occupe) attente(true, m.texte, m.f); return; }
  if (m.t === 'raw') {
    // Décodage RAW demandé par le moteur : LibRaw (WebAssembly) est chargé à la première utilisation
    try {
      const image = await lireRaw(await (m.file as Blob).arrayBuffer(), m.nom);
      moteur.postMessage({ t: 'rawReponse', rid: m.rid, image }, [image.data.buffer]);
    } catch (err) { moteur.postMessage({ t: 'rawReponse', rid: m.rid, erreur: `Décodage RAW impossible : ${(err as Error).message}` }); }
    return;
  }
  if (m.t === 'reponse') {
    const a = attentes.get(m.req);
    attentes.delete(m.req);
    if (m.erreur) a?.ko(new Error(m.erreur)); else a?.ok(m.r);
  }
};
moteur.onerror = (e) => { console.error(e); attente(false); };

function demander<T = any>(msg: Record<string, unknown>, opts: { long?: string } = {}): Promise<T> {
  const id = ++req;
  if (opts.long) { occupe++; attente(true, opts.long, 0); }
  return new Promise<T>((ok, ko) => { attentes.set(id, { ok, ko }); moteur.postMessage({ ...msg, req: id }); })
    .finally(() => { if (opts.long && --occupe === 0) attente(false); });
}

const montrerErreur = (n: number, e: unknown) => { $(`err-${n}`).textContent = e ? (e as Error).message ?? String(e) : ''; };

// ---------------------------------------------------------------- État

interface Fichier { id: string; nom: string; file: Blob; categorie: Categorie; taille: number; infos?: InfosPose; w?: number; h?: number; bayer?: string; bits?: number }
let fichiers: Fichier[] = [];
let prepa: OptionsPrepa = { ...PREPA_DEFAUT };
let etape = 0, etapeMax = 0;
let analyses: any[] = [], refIdx = -1;
let pileFaite: any = null;
let retouche: ParamsRetouche = structuredClone({ ...RETOUCHE_DEFAUT, ...lire<Partial<ParamsRetouche>>('labo-retouche', {}) });
let paramsPile: Partial<ParamsPile> = {};
let compteur = 0;
let dernier: { rgba: RGBA; echantillons?: number[][]; f?: number; base?: { w: number; h: number } } | null = null;
let vue: 'image' | 'rejets' = 'image';

const ETAPES = ['Images', 'Analyse', 'Empilement', 'Retouche', 'Export'];
function dessinerEtapes() {
  $('etapes').innerHTML = ETAPES.map((t, i) => `<li><button data-e="${i}" ${i > etapeMax ? 'disabled' : ''} ${i === etape ? 'aria-current="step"' : ''} class="${i < etapeMax && i !== etape ? 'fait' : ''}">${t}</button></li>`).join('');
}
$('etapes').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (b && !b.disabled) allerA(Number(b.dataset.e)); });

function allerA(n: number) {
  etape = n; etapeMax = Math.max(etapeMax, n);
  dessinerEtapes();
  document.querySelectorAll<HTMLElement>('#panneaux > section').forEach((s) => s.classList.toggle('actif', Number(s.dataset.etape) === n));
  $('barre-vue').hidden = n < 2 || !pileFaite;
  $('b-echantillons').hidden = n !== 3;
  $('avant').hidden = n !== 3;
  $('b-loupe').hidden = n < 3;
  $('hist').hidden = n < 3;
  if (n < 3) { activerLoupe(false); }
  if (n === 3 || n === 4) { vue = 'image'; $('b-rejets').setAttribute('aria-pressed', 'false'); rafraichir(); }
  if (n === 2 && pileFaite) afficherPileBrute();
  if (n === 4) remplirExport();
  if (n === 1 && analyses.length) afficherAnalyse();
}

// ---------------------------------------------------------------- Affichage

const toile = $<HTMLCanvasElement>('toile'), calque = $('calque') as unknown as SVGSVGElement;
function afficher(r: RGBA, etiquette = '', marques = '') {
  $('vide').hidden = true; toile.hidden = false;
  toile.width = r.w; toile.height = r.h;
  toile.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(r.px), r.w, r.h), 0, 0);
  calque.setAttribute('viewBox', `0 0 ${r.w} ${r.h}`);
  calque.innerHTML = marques;
  // le calque suit la taille réelle du canvas affiché
  requestAnimationFrame(() => {
    const b = toile.getBoundingClientRect(), p = $('ecran').getBoundingClientRect();
    Object.assign(calque.style, { left: `${b.left - p.left}px`, top: `${b.top - p.top}px`, width: `${b.width}px`, height: `${b.height}px` });
  });
  const et = $('etiquette');
  et.hidden = !etiquette; et.textContent = etiquette;
}

function dessinerHisto(h: number[][]) {
  const cv = $<HTMLCanvasElement>('hist'), c = cv.getContext('2d')!, W = cv.width, H = cv.height;
  c.clearRect(0, 0, W, H);
  const max = Math.max(1, ...h.flatMap((x) => x.slice(2, 254)));
  const coul = h.length === 1 ? ['#dfe6ff'] : ['#ff5a5a', '#4fd08a', '#5a8cff'];
  c.globalCompositeOperation = 'lighter';
  h.forEach((canal, k) => {
    c.beginPath(); c.moveTo(0, H);
    canal.forEach((v, i) => c.lineTo((i / 255) * W, H - Math.min(1, Math.sqrt(v / max)) * (H - 6)));
    c.lineTo(W, H); c.closePath(); c.fillStyle = coul[k] + '55'; c.fill(); c.strokeStyle = coul[k]; c.lineWidth = 1.5; c.stroke();
  });
  c.globalCompositeOperation = 'source-over';
}

// ---------------------------------------------------------------- 1. Fichiers

function ajouter(liste: File[]) {
  const nouveaux = liste.filter((f) => EXTS.includes(f.name.split('.').pop()!.toLowerCase()));
  const ignores = liste.length - nouveaux.length;
  for (const f of nouveaux) {
    if (fichiers.some((x) => x.nom === f.name && x.taille === f.size)) continue;
    const chemin = ((f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name);
    fichiers.push({ id: `f${++compteur}`, nom: f.name, file: f, taille: f.size, categorie: categorieParNom(chemin) ?? 'lumiere' });
  }
  montrerErreur(0, ignores ? new Error(`${ignores} fichier(s) ignoré(s) : formats acceptés FITS, RAW, TIFF, JPEG, PNG.`) : null);
  envoyerFichiers();
}

async function envoyerFichiers() {
  analyses = []; pileFaite = null; etapeMax = 0; dessinerEtapes();
  const infos = await demander<any[]>({ t: 'fichiers', liste: fichiers.map(({ id, nom, file, categorie }) => ({ id, nom, file, categorie })) });
  for (const i of infos) {
    const f = fichiers.find((x) => x.id === i.id);
    if (!f) continue;
    Object.assign(f, { infos: i.infos, w: i.w, h: i.h, bayer: i.bayer, bits: i.bits });
    // le type écrit dans l'en-tête FITS l'emporte sur le nom
    if (i.infos?.type) f.categorie = i.infos.type;
  }
  await demander({ t: 'fichiers', liste: fichiers.map(({ id, nom, file, categorie }) => ({ id, nom, file, categorie })) });
  // Très grands capteurs couleur : on propose la demi-résolution, bien plus rapide
  const grand = fichiers.find((f) => f.categorie === 'lumiere' && (f.w ?? 0) * (f.h ?? 0) > 16e6 && f.bayer);
  if (grand && prepa.dematricage === 'bilineaire' && !lire('labo-demat-choisi', false)) { prepa.dematricage = 'superpixel'; majPrepa(); }
  dessinerFichiers();
}

function dessinerFichiers() {
  const par = (c: Categorie) => fichiers.filter((f) => f.categorie === c).length;
  $('categories').innerHTML = (Object.keys(NOMS_CATEGORIES) as Categorie[]).map((c) => `<span>${NOMS_CATEGORIES[c]} : <b>${par(c)}</b></span>`).join('');
  $('b-vider').hidden = !fichiers.length;
  $<HTMLButtonElement>('b-analyser').disabled = par('lumiere') < 1;
  const L = $('liste-fichiers');
  L.hidden = !fichiers.length;
  const opt = (f: Fichier) => (Object.keys(NOMS_CATEGORIES) as Categorie[]).map((c) => `<option value="${c}" ${c === f.categorie ? 'selected' : ''}>${NOMS_CATEGORIES[c].replace(' (lumières)', '')}</option>`).join('');
  L.innerHTML = `<table><thead><tr><th>Fichier</th><th>Type</th><th class="n">Pose</th><th class="n">Gain/ISO</th><th class="n">Temp.</th><th></th></tr></thead><tbody>${fichiers.map((f) => `
    <tr data-id="${f.id}"><td class="nom" title="${esc(f.nom)}">${esc(f.nom)}<br><span class="note">${f.w ? `${f.w}×${f.h}` : ''} ${f.bayer ? esc(f.bayer) : ''} ${nf(f.taille / 1e6, 1)} Mo</span></td>
    <td><select data-cat="${f.id}" aria-label="Type de ${esc(f.nom)}">${opt(f)}</select></td>
    <td class="n">${f.infos?.exposition !== undefined ? nf(f.infos.exposition, f.infos.exposition < 10 ? 2 : 0) + ' s' : '—'}</td>
    <td class="n">${f.infos?.gain ?? f.infos?.iso ?? '—'}</td>
    <td class="n">${f.infos?.temperature !== undefined ? nf(f.infos.temperature, 0) + ' °C' : '—'}</td>
    <td><button class="x" data-suppr="${f.id}" aria-label="Retirer ${esc(f.nom)}">✕</button></td></tr>`).join('')}</tbody></table>`;
}

$('liste-fichiers').addEventListener('change', async (e) => {
  const s = e.target as HTMLSelectElement;
  if (!s.dataset.cat) return;
  const f = fichiers.find((x) => x.id === s.dataset.cat)!;
  f.categorie = s.value as Categorie;
  await demander({ t: 'categorie', id: f.id, categorie: f.categorie });
  analyses = []; pileFaite = null; etapeMax = 0; dessinerEtapes();
  dessinerFichiers();
});
$('liste-fichiers').addEventListener('click', async (e) => {
  const t = e.target as HTMLElement;
  if (t.dataset.suppr) { fichiers = fichiers.filter((f) => f.id !== t.dataset.suppr); envoyerFichiers(); return; }
  if (t.closest('select')) return;
  const tr = t.closest('tr[data-id]') as HTMLElement | null;
  if (!tr) return;
  document.querySelectorAll('#liste-fichiers tr.choisi').forEach((x) => x.classList.remove('choisi'));
  tr.classList.add('choisi');
  await apercuFichier(tr.dataset.id!, false);
});

async function apercuFichier(id: string, calibrer: boolean) {
  const f = fichiers.find((x) => x.id === id);
  try {
    const r = await demander<any>({ t: 'apercu', id, prepa, calibrer }, { long: `Ouverture de ${f?.nom ?? ''}…` });
    const k = r.w / r.imW;
    const marques = r.etoiles.map(([x, y, fw]: number[]) => `<circle cx="${x * k}" cy="${y * k}" r="${Math.max(4, Math.min(14, fw * 2) * k)}" fill="none" stroke="#5fd39a" stroke-width="${Math.max(1, r.w / 900)}" opacity=".8"/>`).join('');
    const i = r.infos;
    afficher(r.rgba, `${f?.nom} · ${i.format} ${i.bits} bits · ${i.w}×${i.h}${i.bayer ? ' · Bayer ' + i.bayer : ''}${r.nEtoiles ? ` · ${r.nEtoiles} étoiles, FWHM ${nf(r.fwhm, 1)} px` : ''}`, marques);
    montrerErreur(0, null);
  } catch (err) { montrerErreur(etape, err); }
}

const depot = $('depot');
['dragenter', 'dragover'].forEach((t) => depot.addEventListener(t, (e) => { e.preventDefault(); depot.classList.add('survol'); }));
['dragleave', 'drop'].forEach((t) => depot.addEventListener(t, () => depot.classList.remove('survol')));
depot.addEventListener('drop', async (e) => {
  e.preventDefault();
  const items = [...(e.dataTransfer?.items ?? [])];
  const liste: File[] = [];
  // Dossiers glissés : on parcourt leur contenu (et on garde le chemin pour deviner « darks/ », « flats/ »…)
  const parcourir = async (ent: any, chemin: string): Promise<void> => {
    if (ent.isFile) { const f: File = await new Promise((ok, ko) => ent.file(ok, ko)); Object.defineProperty(f, 'webkitRelativePath', { value: chemin + f.name }); liste.push(f); }
    else if (ent.isDirectory) {
      const lecteur = ent.createReader();
      let lot: any[];
      do { lot = await new Promise((ok, ko) => lecteur.readEntries(ok, ko)); for (const x of lot) await parcourir(x, chemin + ent.name + '/'); } while (lot.length);
    }
  };
  const entrees = items.map((i) => (i as any).webkitGetAsEntry?.()).filter(Boolean);
  if (entrees.length) { for (const en of entrees) await parcourir(en, ''); }
  else liste.push(...[...(e.dataTransfer?.files ?? [])]);
  ajouter(liste);
});
$('b-fichiers').onclick = () => $<HTMLInputElement>('in-fichiers').click();
$('b-dossier').onclick = () => $<HTMLInputElement>('in-dossier').click();
for (const id of ['in-fichiers', 'in-dossier']) $<HTMLInputElement>(id).onchange = (e) => { const i = e.target as HTMLInputElement; ajouter([...(i.files ?? [])]); i.value = ''; };
$('b-vider').onclick = () => { fichiers = []; envoyerFichiers(); $('vide').hidden = false; toile.hidden = true; calque.innerHTML = ''; $('etiquette').hidden = true; };
$('b-demo').onclick = async () => {
  try {
    const d = await demander<{ nom: string; buf: ArrayBuffer; categorie: Categorie }[]>({ t: 'demo' }, { long: 'Fabrication des images d’exemple…' });
    fichiers = fichiers.filter((f) => !f.nom.includes('exemple'));
    for (const x of d) fichiers.push({ id: `f${++compteur}`, nom: x.nom, file: new File([x.buf], x.nom), taille: x.buf.byteLength, categorie: x.categorie });
    await envoyerFichiers();
    const premiere = fichiers.find((f) => f.categorie === 'lumiere');
    if (premiere) await apercuFichier(premiere.id, false);
  } catch (err) { montrerErreur(0, err); }
};

function majPrepa() {
  $<HTMLSelectElement>('p-demat').value = prepa.dematricage;
  $<HTMLSelectElement>('p-bayer').value = prepa.bayer;
  $<HTMLSelectElement>('p-bin').value = String(prepa.binning);
  $<HTMLInputElement>('p-cosm').checked = prepa.cosmetique;
}
majPrepa();
for (const id of ['p-demat', 'p-bayer', 'p-bin', 'p-cosm']) $(id).addEventListener('change', () => {
  prepa = { dematricage: $<HTMLSelectElement>('p-demat').value as OptionsPrepa['dematricage'], bayer: $<HTMLSelectElement>('p-bayer').value as OptionsPrepa['bayer'], binning: Number($<HTMLSelectElement>('p-bin').value) as 1 | 2, cosmetique: $<HTMLInputElement>('p-cosm').checked };
  if (id === 'p-demat') ecrire('labo-demat-choisi', true);
  analyses = []; pileFaite = null; etapeMax = 0; dessinerEtapes();
});

// ---------------------------------------------------------------- 2. Analyse

$('b-analyser').onclick = async () => {
  montrerErreur(0, null);
  try {
    const r = await demander<any>({ t: 'analyser', prepa }, { long: 'Analyse des images…' });
    analyses = r.analyses; refIdx = r.ref;
    $('notes').innerHTML = r.notes.map((n: string) => `<li>${esc(n)}</li>`).join('');
    if (refIdx < 0) throw new Error('Aucune étoile trouvée dans les brutes : vérifiez qu’il s’agit bien de poses du ciel nocturne, ou essayez « Matrice de Bayer : Aucune ».');
    pileFaite = null;
    const n = analyses.filter((a) => a.garder).length;
    paramsPile = { methode: methodeConseillee(n), kBas: 3, kHaut: 3, ponderer: true };
    majPile();
    allerA(1);
  } catch (err) { montrerErreur(0, err); }
};

function afficherAnalyse() {
  const ok = analyses.filter((a) => a.ok), gardees = ok.filter((a) => a.garder), ref = analyses[refIdx];
  const expo = gardees.reduce((s, a) => s + (a.infos.exposition ?? 0), 0);
  const ech = ref?.infos.focale && ref?.infos.pixel ? (206.265 * ref.infos.pixel * (prepa.dematricage === 'superpixel' && ref.c === 3 && fichiers.some((f) => f.bayer) ? 2 : 1) * prepa.binning) / ref.infos.focale : 0;
  $('resume-analyse').innerHTML = `
    <div><b>${gardees.length} / ${analyses.length}</b><small>images retenues</small></div>
    <div><b>${expo ? duree(expo) : '—'}</b><small>de pose cumulée</small></div>
    <div><b>${nf(ref?.fwhm ?? 0, 1)} px${ech ? ` · ${nf(ref.fwhm * ech, 1)}″` : ''}</b><small>FWHM de la référence</small></div>
    <div><b>${ref ? `${ref.w}×${ref.h}` : '—'}</b><small>taille de travail</small></div>`;
  // Courbe de la finesse des étoiles au fil de la séance
  const W = 600, H = 70, n = ok.length, fw = ok.map((a) => a.fwhm), fmax = Math.max(...fw) * 1.1 || 1;
  $('courbe').setAttribute('viewBox', `0 0 ${W} ${H}`);
  $('courbe').innerHTML = `<text x="0" y="11" fill="#a3b0d8" font-size="11">Finesse des étoiles (FWHM) image par image</text>` + ok.map((a, i) => {
    const bw = W / Math.max(1, n), hh = (a.fwhm / fmax) * (H - 18);
    return `<rect x="${i * bw + 1}" y="${H - hh}" width="${Math.max(1, bw - 2)}" height="${hh}" rx="2" fill="${a.garder ? '#5fd39a' : '#ff6b6b'}" opacity=".8"><title>${esc(a.nom)} : ${nf(a.fwhm, 2)} px</title></rect>`;
  }).join('');
  $('liste-analyse').innerHTML = `<table><thead><tr><th></th><th></th><th>Image</th><th class="n">Étoiles</th><th class="n">FWHM</th><th class="n">Rondeur</th><th class="n">Transp.</th><th class="n">Décalage</th><th>Qualité</th></tr></thead><tbody>${analyses.map((a, i) => `
    <tr data-i="${i}" class="${a.garder ? '' : 'ecartee'}">
      <td><input type="checkbox" data-garder="${i}" ${a.garder ? 'checked' : ''} ${a.t ? '' : 'disabled'} aria-label="Garder ${esc(a.nom)}"></td>
      <td>${a.vignette ? `<canvas data-v="${i}" width="${a.vignette.w}" height="${a.vignette.h}" style="width:54px;height:36px;object-fit:cover;border-radius:4px;display:block"></canvas>` : ''}</td>
      <td class="nom" title="${esc(a.nom)}">${i === refIdx ? '★ ' : ''}${esc(a.nom)}${a.raison && !a.garder ? `<br><span class="note" style="color:#ffb0b0">${esc(a.raison)}</span>` : ''}${a.erreur ? `<br><span class="note" style="color:#ffb0b0">${esc(a.erreur)}</span>` : ''}</td>
      <td class="n">${a.ok ? a.nEtoiles : '—'}</td><td class="n">${a.ok ? nf(a.fwhm, 2) : '—'}</td><td class="n">${a.ok ? nf(a.rondeur * 100) + ' %' : '—'}</td>
      <td class="n">${a.transparence !== undefined ? nf(a.transparence * 100) + ' %' : '—'}</td>
      <td class="n">${a.t ? `${nf(Math.hypot(a.dx, a.dy), 1)} px${Math.abs(a.rotation) > 0.05 ? ` · ${nf(a.rotation, 1)}°` : ''}` : '—'}</td>
      <td><span class="qual" style="width:${Math.max(4, a.qualite * 0.6)}px"></span> ${nf(a.qualite)}</td></tr>`).join('')}</tbody></table>`;
  analyses.forEach((a, i) => {
    if (!a.vignette) return;
    const cv = document.querySelector<HTMLCanvasElement>(`canvas[data-v="${i}"]`);
    cv?.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(a.vignette.px), a.vignette.w, a.vignette.h), 0, 0);
  });
  if (!pileFaite && ref) apercuFichier(ref.id, true);
}

$('liste-analyse').addEventListener('change', (e) => {
  const c = e.target as HTMLInputElement;
  if (c.dataset.garder === undefined) return;
  const a = analyses[Number(c.dataset.garder)];
  a.garder = c.checked;
  if (Number(c.dataset.garder) === refIdx && !c.checked) { c.checked = true; a.garder = true; }
  pileFaite = null; etapeMax = Math.min(etapeMax, 2); dessinerEtapes();
  const n = analyses.filter((x) => x.garder).length;
  paramsPile.methode = methodeConseillee(n); majPile();
  afficherAnalyse();
});
$('liste-analyse').addEventListener('click', (e) => {
  const t = e.target as HTMLElement;
  if (t.closest('input')) return;
  const tr = t.closest('tr[data-i]') as HTMLElement | null;
  if (!tr) return;
  document.querySelectorAll('#liste-analyse tr.choisi').forEach((x) => x.classList.remove('choisi'));
  tr.classList.add('choisi');
  const a = analyses[Number(tr.dataset.i)];
  if (a.ok) apercuFichier(a.id, true);
});

// ---------------------------------------------------------------- 3. Empilement

function majPile() {
  const n = analyses.filter((a) => a.garder).length, conseil = methodeConseillee(n);
  $<HTMLSelectElement>('p-methode').innerHTML = (Object.keys(NOMS_METHODES) as Methode[]).map((m) => `<option value="${m}" ${m === paramsPile.methode ? 'selected' : ''}>${NOMS_METHODES[m]}${m === conseil ? ' (conseillé)' : ''}</option>`).join('');
  const pct = paramsPile.methode === 'percentile';
  for (const [id, cle] of [['p-kbas', 'kBas'], ['p-khaut', 'kHaut']] as const) {
    const i = $<HTMLInputElement>(id);
    if (pct) { i.min = '0.02'; i.max = '0.5'; i.step = '0.01'; } else { i.min = '1'; i.max = '5'; i.step = '0.1'; }
    i.value = String(paramsPile[cle] ?? 3);
    $(`o-${id}`).textContent = pct ? `${nf((paramsPile[cle] ?? 0) * 100)} %` : nf(paramsPile[cle] ?? 3, 1);
    $(`l-${id}`).classList.toggle('inactif', ['moyenne', 'mediane'].includes(paramsPile.methode ?? ''));
  }
  $<HTMLInputElement>('p-ponderer').checked = paramsPile.ponderer !== false;
}
$('p-methode').addEventListener('change', (e) => {
  paramsPile.methode = (e.target as HTMLSelectElement).value as Methode;
  if (paramsPile.methode === 'percentile') { paramsPile.kBas = 0.2; paramsPile.kHaut = 0.1; } else if ((paramsPile.kBas ?? 3) < 1) { paramsPile.kBas = 3; paramsPile.kHaut = 3; }
  majPile();
});
for (const [id, cle] of [['p-kbas', 'kBas'], ['p-khaut', 'kHaut']] as const) $(id).addEventListener('input', (e) => { paramsPile[cle] = Number((e.target as HTMLInputElement).value); majPile(); });
$('p-ponderer').addEventListener('change', (e) => { paramsPile.ponderer = (e.target as HTMLInputElement).checked; });
$('b-vers-pile').onclick = () => allerA(2);
$('retour-0').onclick = () => allerA(0);
$('retour-1').onclick = () => allerA(1);
$('retour-2').onclick = () => allerA(2);
$('retour-3').onclick = () => allerA(3);

$('b-empiler').onclick = async () => {
  montrerErreur(2, null);
  try {
    const garder = analyses.filter((a) => a.garder).map((a) => a.id);
    pileFaite = await demander<any>({ t: 'empiler', garder, ref: null, params: paramsPile }, { long: 'Empilement…' });
    avantImg = null;
    $<HTMLButtonElement>('b-vers-retouche').disabled = false;
    etapeMax = Math.max(etapeMax, 3);
    resumePile();
    $('barre-vue').hidden = false;
    await afficherPileBrute();
    dessinerEtapes();
  } catch (err) { montrerErreur(2, err); }
};

function resumePile() {
  const p = pileFaite, gain = p.bruitUnitaire / Math.max(1e-9, p.bruitPile);
  $('resume-pile').innerHTML = `
    <div><b>${p.n}</b><small>images empilées</small></div>
    <div><b>${p.expositionTotale ? duree(p.expositionTotale) : '—'}</b><small>d’intégration</small></div>
    <div><b>÷ ${nf(gain, 1)}</b><small>bruit (théorie : ÷ ${nf(Math.sqrt(p.n), 1)})</small></div>
    <div><b>${nf((p.rejets?.haut ?? 0) * 100, 2)} %</b><small>pixels rejetés (hauts)</small></div>
    <div><b>${p.w}×${p.h}</b><small>${p.zone.w < p.w || p.zone.h < p.h ? `zone commune ${p.zone.w}×${p.zone.h}` : 'pixels'}</small></div>
    <div><b>${p.lieu === 'disque' ? 'Disque' : 'Mémoire'}</b><small>stockage pendant le calcul</small></div>`;
}

async function afficherPileBrute() {
  try {
    const r = await demander<any>({ t: 'retoucher', params: retouche, brut: true });
    afficher(r.rgba, 'Empilement brut, étirement automatique (couleurs non calibrées)');
  } catch (err) { montrerErreur(2, err); }
}

$('b-rejets').onclick = async () => {
  vue = vue === 'rejets' ? 'image' : 'rejets';
  $('b-rejets').setAttribute('aria-pressed', String(vue === 'rejets'));
  if (vue === 'rejets') {
    const r = await demander<any>({ t: 'rejets' }, { long: 'Carte des rejets…' });
    afficher(r.rgba, 'En rouge : valeurs écartées car trop brillantes (satellites, avions, rayons cosmiques). En bleu : trop sombres.');
  } else if (etape >= 3) rafraichir(); else afficherPileBrute();
};
$('b-vers-retouche').onclick = () => allerA(3);

// ---------------------------------------------------------------- 4. Retouche

const LIENS: [string, (p: ParamsRetouche) => number | boolean, (p: ParamsRetouche, v: number | boolean) => void, ((v: number) => string)?][] = [
  ['r-recadrage', (p) => p.recadrage, (p, v) => (p.recadrage = v as boolean)],
  ['r-fond', (p) => p.fond.actif, (p, v) => (p.fond.actif = v as boolean)],
  ['r-degre', (p) => p.fond.degre, (p, v) => (p.fond.degre = Number(v))],
  ['r-tol', (p) => p.fond.tolerance, (p, v) => (p.fond.tolerance = v as number), (v) => nf(v, 1)],
  ['r-neutre', (p) => p.couleurs.neutraliser, (p, v) => (p.couleurs.neutraliser = v as boolean)],
  ['r-etoiles', (p) => p.couleurs.etoiles, (p, v) => (p.couleurs.etoiles = v as boolean)],
  ['r-r', (p) => p.couleurs.r, (p, v) => (p.couleurs.r = v as number), (v) => nf(v, 2)],
  ['r-v', (p) => p.couleurs.v, (p, v) => (p.couleurs.v = v as number), (v) => nf(v, 2)],
  ['r-b', (p) => p.couleurs.b, (p, v) => (p.couleurs.b = v as number), (v) => nf(v, 2)],
  ['r-scnr', (p) => p.scnr, (p, v) => (p.scnr = v as number), (v) => nf(v * 100) + ' %'],
  ['r-auto', (p) => p.etirement.auto, (p, v) => (p.etirement.auto = v as boolean)],
  ['r-cible', (p) => p.etirement.cible, (p, v) => (p.etirement.cible = v as number), (v) => nf(v * 100) + ' %'],
  ['r-protection', (p) => p.etirement.protection, (p, v) => (p.etirement.protection = v as number), (v) => nf(v)],
  ['r-noir', (p) => p.etirement.noir, (p, v) => (p.etirement.noir = v as number), (v) => nf(v, 4)],
  ['r-milieu', (p) => p.etirement.milieu, (p, v) => (p.etirement.milieu = v as number), (v) => nf(v, 4)],
  ['r-blanc', (p) => p.etirement.blanc, (p, v) => (p.etirement.blanc = v as number), (v) => nf(v, 3)],
  ['r-preserver', (p) => p.etirement.preserver, (p, v) => (p.etirement.preserver = v as boolean)],
  ['r-saturation', (p) => p.saturation, (p, v) => (p.saturation = v as number), (v) => nf(v, 2)],
  ['r-chroma', (p) => p.bruit.chroma, (p, v) => (p.bruit.chroma = v as number), (v) => nf(v * 100) + ' %'],
  ['r-lum', (p) => p.bruit.lum, (p, v) => (p.bruit.lum = v as number), (v) => nf(v * 100) + ' %'],
  ['r-nettete', (p) => p.nettete, (p, v) => (p.nettete = v as number), (v) => nf(v * 100) + ' %'],
];

function majRetouche() {
  for (const [id, lireP, , fmt] of LIENS) {
    const el = $<HTMLInputElement | HTMLSelectElement>(id), v = lireP(retouche);
    if (el instanceof HTMLInputElement && el.type === 'checkbox') el.checked = v as boolean;
    else el.value = String(v);
    if (fmt) $(`o-${id}`).textContent = fmt(v as number);
  }
  const auto = retouche.etirement.auto;
  for (const id of ['r-noir', 'r-milieu', 'r-blanc']) { $(`l-${id}`).classList.toggle('inactif', auto); $<HTMLInputElement>(id).disabled = auto; }
  for (const id of ['r-cible']) $(`l-${id}`).classList.toggle('inactif', !auto);
  $<HTMLSelectElement>('r-degre').disabled = !retouche.fond.actif;
  $('fs-couleurs').hidden = pileFaite?.c === 1;
}
majRetouche();

let minuterie = 0, enCours = false, aRefaire = false;
function planifier() { clearTimeout(minuterie); minuterie = window.setTimeout(rafraichir, 120); }
for (const [id, , ecrireP] of LIENS) {
  const el = $<HTMLInputElement | HTMLSelectElement>(id);
  el.addEventListener(el instanceof HTMLInputElement && el.type === 'range' ? 'input' : 'change', () => {
    const v = el instanceof HTMLInputElement ? (el.type === 'checkbox' ? el.checked : Number(el.value)) : Number(el.value);
    ecrireP(retouche, v);
    if (id === 'r-recadrage') avantImg = null;
    majRetouche();
    ecrire('labo-retouche', { ...retouche, etirement: { ...retouche.etirement } });
    planifier();
  });
}
$('r-defaut').onclick = () => { retouche = structuredClone(RETOUCHE_DEFAUT); ecrire('labo-retouche', retouche); majRetouche(); rafraichir(); };

async function rafraichir() {
  if (!pileFaite || etape < 3) return;
  if (enCours) { aRefaire = true; return; }
  enCours = true;
  try {
    const r = await demander<any>({ t: 'retoucher', params: retouche });
    dernier = r;
    if (retouche.etirement.auto) {
      // on montre les valeurs trouvées automatiquement (point de départ du réglage manuel)
      Object.assign(retouche.etirement, { noir: r.etirement.noir, milieu: r.etirement.milieu, blanc: r.etirement.blanc });
      majRetouche();
    }
    if (vue === 'image') afficher(r.rgba, '', marquesEchantillons());
    dessinerHisto(r.histo);
    montrerErreur(3, null);
    if (loupeActive && dernierClic) loupe(dernierClic[0], dernierClic[1]);
  } catch (err) { montrerErreur(3, err); }
  enCours = false;
  if (aRefaire) { aRefaire = false; rafraichir(); }
}

let voirEchantillons = false;
function marquesEchantillons() {
  if (!voirEchantillons || !dernier?.echantillons || !dernier.f) return '';
  const k = 1 / dernier.f, t = Math.max(8, dernier.rgba.w / 70);
  return dernier.echantillons.map(([x, y, g]) => `<rect x="${x * k - t / 2}" y="${y * k - t / 2}" width="${t}" height="${t}" fill="none" stroke="${g ? '#5fd39a' : '#ff6b6b'}" stroke-width="${Math.max(1.2, t / 9)}"/>`).join('');
}
$('b-echantillons').onclick = () => {
  voirEchantillons = !voirEchantillons;
  $('b-echantillons').setAttribute('aria-pressed', String(voirEchantillons));
  if (dernier && vue === 'image') calque.innerHTML = marquesEchantillons();
};

const avant = $('avant');
let avantImg: RGBA | null = null;
const montrerAvant = async () => {
  if (!avantImg) avantImg = (await demander<any>({ t: 'retoucher', params: retouche, brut: true })).rgba;
  if (avantImg) afficher(avantImg, 'Sans retouche (étirement automatique seul)');
};
const montrerApres = () => { if (dernier) afficher(dernier.rgba, '', marquesEchantillons()); };
avant.addEventListener('pointerdown', montrerAvant);
['pointerup', 'pointerleave', 'pointercancel'].forEach((t) => avant.addEventListener(t, montrerApres));
avant.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); montrerAvant(); } });
avant.addEventListener('keyup', montrerApres);

// Loupe 100 %
let loupeActive = false, dernierClic: [number, number] | null = null;
function activerLoupe(v: boolean) {
  loupeActive = v;
  $('b-loupe').setAttribute('aria-pressed', String(v));
  $('loupe').classList.toggle('visible', v);
  $('ecran').classList.toggle('loupe-active', v);
}
$('b-loupe').onclick = () => { activerLoupe(!loupeActive); if (loupeActive && !dernierClic) loupe(0.5, 0.5); };
toile.addEventListener('click', (e) => {
  if (!loupeActive) return;
  const b = toile.getBoundingClientRect();
  dernierClic = [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height];
  loupe(dernierClic[0], dernierClic[1]);
});
async function loupe(u: number, v: number) {
  dernierClic = [u, v];
  const cv = $<HTMLCanvasElement>('loupe-toile');
  const L = Math.min(900, Math.max(300, Math.round(cv.getBoundingClientRect().width || 600))), H = Math.round(L * 0.55);
  try {
    const r = await demander<any>({ t: 'loupe', params: retouche, u, v, L, H });
    cv.width = r.rgba.w; cv.height = r.rgba.h;
    cv.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(r.rgba.px), r.rgba.w, r.rgba.h), 0, 0);
    $('loupe-texte').textContent = `Loupe 100 % : pixels ${r.x0}–${r.x0 + r.w}, ${r.y0}–${r.y0 + r.h}. Cliquez ailleurs sur l’image pour déplacer.`;
  } catch (err) { montrerErreur(3, err); }
}

$('b-vers-export').onclick = () => allerA(4);

// ---------------------------------------------------------------- 5. Export

async function telecharger(msg: Record<string, unknown>, texte: string) {
  montrerErreur(4, null);
  try {
    const r = await demander<{ buf: ArrayBuffer; nom: string; mime: string }>(msg, { long: texte });
    const url = URL.createObjectURL(new Blob([r.buf], { type: r.mime }));
    const a = document.createElement('a');
    a.href = url; a.download = r.nom; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (err) { montrerErreur(4, err); }
}
$('x-png').onclick = () => telecharger({ t: 'exporter', format: 'png', params: retouche }, 'Export PNG…');
$('x-jpeg').onclick = () => telecharger({ t: 'exporter', format: 'jpeg', params: retouche }, 'Export JPEG…');
$('x-tiff').onclick = () => telecharger({ t: 'exporter', format: 'tiff', params: retouche }, 'Export TIFF 16 bits…');
$('x-fits').onclick = () => telecharger({ t: 'exporter', format: 'fits', params: retouche }, 'Export FITS…');

function remplirExport() {
  const cal = (c: Categorie) => fichiers.filter((f) => f.categorie === c);
  $('masters').innerHTML = (['dark', 'flat', 'offset', 'darkflat'] as const).filter((c) => cal(c).length > 1)
    .map((c) => `<button data-master="${c}">Master ${NOMS_CATEGORIES[c].toLowerCase().replace(/s( |$)/, '$1').replace(' (bias)', '')} (FITS)</button>`).join('');
  const ref = analyses[refIdx], i: InfosPose = ref?.infos ?? {}, p = pileFaite;
  const poses = analyses.filter((a) => a.garder);
  const expoU = i.exposition;
  const lignes = [
    i.objet ? `Objet : ${i.objet}` : 'Objet : ',
    i.date ? `Date : ${new Date(i.date).toLocaleDateString('fr-FR', { dateStyle: 'long' })}` : '',
    i.instrument ? `Instrument : ${i.instrument}` : 'Instrument : ',
    i.camera ? `Caméra : ${i.camera}` : '',
    `Poses : ${p?.n ?? poses.length} × ${expoU ? nf(expoU, expoU < 10 ? 1 : 0) + ' s' : '?'}${p?.expositionTotale ? ` (${duree(p.expositionTotale)} au total)` : ''}${i.gain !== undefined ? `, gain ${i.gain}` : i.iso ? `, ${i.iso} ISO` : ''}${i.temperature !== undefined ? `, ${nf(i.temperature, 0)} °C` : ''}`,
    `Calibration : ${[['dark', 'darks'], ['flat', 'flats'], ['offset', 'offsets'], ['darkflat', 'dark-flats']].filter(([c]) => cal(c as Categorie).length).map(([c, n]) => `${cal(c as Categorie).length} ${n}`).join(', ') || 'aucune'}`,
    `Empilement : ${p ? NOMS_METHODES[p.params.methode as Methode].toLowerCase() : ''}, alignement sur les étoiles`,
    'Traitement : Labo astrophoto du Club Astro Littoral',
    'Lieu : ',
  ].filter(Boolean);
  $<HTMLTextAreaElement>('fiche').value = lignes.join('\n');
  $<HTMLTextAreaElement>('fiche').readOnly = false;
}
$('masters').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (b?.dataset.master) telecharger({ t: 'master', quel: b.dataset.master }, 'Export du master…'); });
$('b-copier').onclick = async () => { try { await navigator.clipboard.writeText($<HTMLTextAreaElement>('fiche').value); $('b-copier').textContent = 'Copié ✓'; setTimeout(() => ($('b-copier').textContent = 'Copier la fiche'), 1500); } catch { $<HTMLTextAreaElement>('fiche').select(); } };

window.addEventListener('resize', () => { if (!toile.hidden) { const b = toile.getBoundingClientRect(), p = $('ecran').getBoundingClientRect(); Object.assign(calque.style, { left: `${b.left - p.left}px`, top: `${b.top - p.top}px`, width: `${b.width}px`, height: `${b.height}px` }); } });

allerA(0);
dessinerFichiers();
