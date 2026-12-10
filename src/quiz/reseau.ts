// Liaison écran animateur ↔ téléphones des joueurs, de pair à pair (WebRTC via PeerJS).
// Aucun serveur à nous : le serveur public de PeerJS ne sert qu'à se trouver.
import Peer, { type DataConnection } from 'peerjs';

export const PREFIXE = 'clubastrolittoral-quiz-';

// Serveur de mise en relation : celui de PeerJS par défaut, ou celui du club
// si VITE_PEER_HOST est défini à la construction (ex. sur le futur serveur du club).
const E = import.meta.env;
const OPTIONS = E.VITE_PEER_HOST
  ? { host: E.VITE_PEER_HOST as string, port: Number(E.VITE_PEER_PORT ?? 443), path: (E.VITE_PEER_PATH as string) ?? '/', secure: E.VITE_PEER_SECURE !== 'false' }
  : {};

export type MsgJoueur =
  | { t: 'join'; nom: string; jeton: string }
  | { t: 'rep'; n: number; choix: number };

export type MsgHote =
  | { t: 'bienvenue'; nom: string }
  | { t: 'refus'; raison: string }
  | { t: 'attente'; texte: string }
  | { t: 'question'; n: number; total: number; q: string; choix: string[]; duree: number }
  | { t: 'stop' }
  | { t: 'resultat'; juste: boolean; repondu: boolean; gagnes: number; score: number; rang: number; nb: number; bonne: string; justes: number; faites: number }
  | { t: 'fin'; score: number; rang: number; nb: number; justes: number; total: number };

/** Ouvre la partie sous le code donné. Rejette si le code est déjà pris. */
export function ouvrirPartie(code: string, onConnexion: (c: DataConnection) => void): Promise<Peer> {
  return new Promise((ok, ko) => {
    const peer = new Peer(PREFIXE + code, OPTIONS);
    let ouvert = false;
    peer.on('open', () => { ouvert = true; ok(peer); });
    peer.on('connection', (c) => onConnexion(c));
    peer.on('error', (e) => { if (!ouvert) { peer.destroy(); ko(e); } });
    // Coupure du serveur de mise en relation : les joueurs déjà reliés continuent ; on se réinscrit sous le même code.
    peer.on('disconnected', () => { const r = () => { if (!peer.destroyed && peer.disconnected) { peer.reconnect(); window.setTimeout(r, 5000); } }; window.setTimeout(r, 1000); });
  });
}

export interface Liaison { envoyer: (m: MsgJoueur) => void; fermer: () => void }

/**
 * Rejoint une partie. `onEtat` signale la connexion et les coupures ; en cas de
 * coupure on retente seul (le joueur garde ses points grâce à son jeton).
 */
export function rejoindre(code: string, onMsg: (m: MsgHote) => void, onEtat: (e: 'connecte' | 'coupe' | 'lent' | 'introuvable') => void, salut: MsgJoueur): Liaison {
  let conn: DataConnection | null = null;
  let fini = false, essais = 0, relance = 0, lent = 0;
  const peer = new Peer(OPTIONS);
  const plusTard = () => { clearTimeout(relance); relance = window.setTimeout(connecter, 2000); };
  // Si rien n'aboutit en 15 s (réseau du téléphone, pare-feu), on le dit au joueur au lieu d'attendre en silence.
  const surveiller = () => { clearTimeout(lent); lent = window.setTimeout(() => { if (!fini && !conn?.open) onEtat('lent'); }, 15000); };
  function connecter() {
    if (fini || peer.destroyed) return;
    if (peer.disconnected) { peer.reconnect(); return; } // 'open' rappellera connecter
    if (conn?.open) return; // déjà relié (ex. retour du serveur de mise en relation après une veille)
    conn?.close();
    const c = peer.connect(PREFIXE + code, { reliable: true });
    conn = c;
    surveiller();
    c.on('open', () => { if (conn !== c) return; essais = 0; clearTimeout(lent); onEtat('connecte'); c.send(salut); });
    c.on('data', (d) => { if (conn === c) onMsg(d as MsgHote); });
    // Une ancienne liaison remplacée ne doit pas relancer de reconnexion.
    c.on('close', () => { if (!fini && conn === c) { conn = null; onEtat('coupe'); plusTard(); } });
    c.on('error', () => { if (!fini && conn === c && !c.open) plusTard(); });
  }
  peer.on('open', connecter);
  peer.on('error', (e) => {
    if (fini) return;
    const type = (e as { type?: string }).type;
    if (type === 'peer-unavailable') {
      if (++essais >= 3) onEtat('introuvable'); else plusTard();
    } else if (type === 'network' || type === 'server-error' || type === 'socket-error' || type === 'socket-closed') {
      onEtat('coupe'); plusTard();
    }
  });
  peer.on('disconnected', () => { if (!fini && !peer.destroyed) window.setTimeout(() => { if (!fini && peer.disconnected && !peer.destroyed) peer.reconnect(); }, 1000); });
  // Téléphone qui sort de veille : on vérifie tout de suite la liaison.
  const reveil = () => { if (document.visibilityState === 'visible' && !fini && !conn?.open) connecter(); };
  document.addEventListener('visibilitychange', reveil);
  return {
    envoyer: (m) => { if (conn?.open) conn.send(m); },
    fermer: () => { fini = true; clearTimeout(relance); clearTimeout(lent); document.removeEventListener('visibilitychange', reveil); peer.destroy(); },
  };
}
