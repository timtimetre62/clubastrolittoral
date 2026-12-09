// Règles du quiz : tirage des questions, points, classement. Sans DOM ni réseau.
import type { Question, NiveauQuiz } from './questions';

export interface Joueur { id: string; nom: string; score: number; serie: number; justes: number; connecte: boolean }

export interface Reponse { joueur: string; choix: number; ms: number }

/** Mélange déterministe si une graine est donnée (tests), sinon aléatoire. */
export function melanger<T>(liste: T[], graine?: number): T[] {
  const a = [...liste];
  let s = graine ?? Math.floor(Math.random() * 2147483646) + 1;
  const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Tire `nombre` questions dans les niveaux choisis, en alternant les niveaux et du plus facile au plus dur. */
export function tirer(questions: Question[], niveaux: NiveauQuiz[], nombre: number, graine?: number): Question[] {
  const pool = melanger(questions.filter((q) => niveaux.includes(q.niveau)), graine);
  return pool.slice(0, nombre).sort((a, b) => a.niveau - b.niveau);
}

/**
 * Points d'une bonne réponse : de 1 000 (instantanée) à 500 (au gong),
 * plus 100 par bonne réponse d'affilée à partir de la deuxième (plafonné à 500).
 */
export function points(ms: number, dureeMs: number, serie: number): number {
  const r = Math.min(1, Math.max(0, ms / dureeMs));
  return Math.round(1000 * (1 - r / 2)) + Math.min(500, Math.max(0, serie - 1) * 100);
}

export interface Bilan { joueur: string; juste: boolean; gagnes: number; choix: number | null }

/** Applique les réponses d'une question aux joueurs et renvoie ce que chacun a gagné. */
export function corriger(joueurs: Map<string, Joueur>, q: Question, reponses: Reponse[], dureeMs: number): Bilan[] {
  const parJoueur = new Map(reponses.map((r) => [r.joueur, r]));
  const bilans: Bilan[] = [];
  for (const j of joueurs.values()) {
    const r = parJoueur.get(j.id);
    const juste = !!r && r.choix === q.bonne;
    j.serie = juste ? j.serie + 1 : 0;
    if (juste) j.justes++;
    const gagnes = juste ? points(r!.ms, dureeMs, j.serie) : 0;
    j.score += gagnes;
    bilans.push({ joueur: j.id, juste, gagnes, choix: r ? r.choix : null });
  }
  return bilans;
}

export function classement(joueurs: Iterable<Joueur>): Joueur[] {
  return [...joueurs].sort((a, b) => b.score - a.score || a.nom.localeCompare(b.nom, 'fr'));
}

/** Rang (à partir de 1), les ex æquo partagent le même rang. */
export function rang(joueurs: Iterable<Joueur>, id: string): number {
  const c = classement(joueurs);
  const moi = c.find((j) => j.id === id);
  if (!moi) return 0;
  return c.filter((j) => j.score > moi.score).length + 1;
}

/** Répartition des réponses par choix. */
export function repartition(q: Question, reponses: Reponse[]): number[] {
  const n = q.choix.map(() => 0);
  for (const r of reponses) if (r.choix >= 0 && r.choix < n.length) n[r.choix]++;
  return n;
}

const LETTRES = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // sans I ni O
export function codePartie(): string {
  return Array.from({ length: 4 }, () => LETTRES[Math.floor(Math.random() * LETTRES.length)]).join('');
}

/** Nettoie un pseudo saisi sur téléphone. */
export function nettoyerNom(nom: string): string {
  return nom.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16);
}

/** Vérifie une question ajoutée par le club. */
export function questionValide(q: Partial<Question>): q is Question {
  return !!q && typeof q.q === 'string' && q.q.trim().length > 3 && Array.isArray(q.choix)
    && q.choix.length >= 2 && q.choix.length <= 4 && q.choix.every((c) => typeof c === 'string' && c.trim().length > 0)
    && Number.isInteger(q.bonne) && q.bonne! >= 0 && q.bonne! < q.choix.length && [1, 2, 3].includes(q.niveau as number);
}

// ---------------------------------------------------------------- Profils des membres (gardés par l'animateur)

export interface Profil {
  nom: string; parties: number; questions: number; justes: number; points: number;
  meilleur: number; victoires: number; derniere: string; // date ISO de la dernière partie
}

/** Un membre est reconnu par son pseudo, sans tenir compte des majuscules ni des espaces. */
export const cleProfil = (nom: string) => nom.trim().toLocaleLowerCase('fr').replace(/\s+/g, ' ');

/** Ajoute une partie terminée aux profils (renvoie une nouvelle table). */
export function majProfils(profils: Record<string, Profil>, joueurs: Iterable<Joueur>, nbQuestions: number, date: Date): Record<string, Profil> {
  const res = { ...profils };
  const c = classement(joueurs);
  const gagnant = c.length > 1 && c[0].score > 0 ? c[0].score : Infinity;
  for (const j of c) {
    const k = cleProfil(j.nom);
    const p = res[k] ?? { nom: j.nom, parties: 0, questions: 0, justes: 0, points: 0, meilleur: 0, victoires: 0, derniere: '' };
    res[k] = {
      ...p, nom: j.nom, parties: p.parties + 1, questions: p.questions + nbQuestions, justes: p.justes + j.justes,
      points: p.points + j.score, meilleur: Math.max(p.meilleur, j.score), victoires: p.victoires + (j.score === gagnant ? 1 : 0),
      derniere: date.toISOString(),
    };
  }
  return res;
}

/** Profils triés par nombre de bonnes réponses, puis par taux de réussite. */
export function profilsTries(profils: Record<string, Profil>): (Profil & { cle: string; taux: number })[] {
  return Object.entries(profils)
    .map(([cle, p]) => ({ ...p, cle, taux: p.questions ? p.justes / p.questions : 0 }))
    .sort((a, b) => b.justes - a.justes || b.taux - a.taux || a.nom.localeCompare(b.nom, 'fr'));
}
