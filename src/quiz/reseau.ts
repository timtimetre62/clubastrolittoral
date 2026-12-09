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
    peer.on('disconnected', () => { if (!peer.destroyed) peer.reconnect(); });
  });
}

export interface Liaison { envoyer: (m: MsgJoueur) => void; fermer: () => void }

/**
 * Rejoint une partie. `onEtat` signale la connexion et les coupures ; en cas de
 * coupure on retente seul (le joueur garde ses points grâce à son jeton).
 */
export function rejoindre(code: string, onMsg: (m: MsgHote) => void, onEtat: (e: 'connecte' | 'coupe' | 'introuvable') => void, salut: MsgJoueur): Liaison {
  let conn: DataConnection | null = null;
  let fini = false, essais = 0;
  const peer = new Peer(OPTIONS);
  const connecter = () => {
    if (fini) return;
    conn = peer.connect(PREFIXE + code, { reliable: true });
    conn.on('open', () => { essais = 0; onEtat('connecte'); conn!.send(salut); });
    conn.on('data', (d) => onMsg(d as MsgHote));
    conn.on('close', () => { if (!fini) { onEtat('coupe'); setTimeout(connecter, 2000); } });
  };
  peer.on('open', connecter);
  peer.on('error', (e) => {
    if ((e as { type?: string }).type === 'peer-unavailable') {
      if (++essais >= 3) onEtat('introuvable'); else setTimeout(connecter, 2000);
    }
  });
  peer.on('disconnected', () => { if (!peer.destroyed) peer.reconnect(); });
  return {
    envoyer: (m) => { if (conn?.open) conn.send(m); },
    fermer: () => { fini = true; peer.destroy(); },
  };
}
