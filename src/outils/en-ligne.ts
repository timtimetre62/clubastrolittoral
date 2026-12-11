// Espace membres en ligne (Supabase) : connexion par lien e-mail, fiches, carnet et galerie partagés.
// La bibliothèque n'est chargée que si le site est configuré pour le serveur du club.
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Progression } from './formation-calc';
import type { Profil, Observation, Photo, EtatClub } from './membres-calc';

// L'adresse et la clé « publishable » sont faites pour être publiques : la sécurité repose sur les règles
// d'accès de la base (supabase/schema.sql). Elles peuvent être fixées ici ou à la construction.
// Projet Supabase du club ; VITE_SUPABASE_URL="" à la construction rend la page à sa version locale.
const URL_PROJET = (import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? 'https://wylifpvncqdycchmazbk.supabase.co';
const CLE_PUBLIQUE = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined) ?? 'sb_publishable_r06hPg8E5DnqVPy1sEGKKA_KxTa7KV3';

export const enLigne = Boolean(URL_PROJET && CLE_PUBLIQUE);

let sb: Promise<SupabaseClient> | null = null;
function client(): Promise<SupabaseClient> {
  sb ??= import('@supabase/supabase-js').then(({ createClient }) => createClient(URL_PROJET, CLE_PUBLIQUE, {
    auth: { persistSession: true, detectSessionInUrl: true, flowType: 'pkce' },
  }));
  return sb;
}

const verifier = <T>(r: { data: T; error: { message: string } | null }): T => {
  if (r.error) throw new Error(r.error.message);
  return r.data;
};

export interface Compte { id: string; email: string }

export async function compteConnecte(): Promise<Compte | null> {
  const c = await client();
  const { data } = await c.auth.getSession();
  const u = data.session?.user;
  return u ? { id: u.id, email: u.email ?? '' } : null;
}

export async function surChangementCompte(f: (c: Compte | null) => void) {
  const c = await client();
  c.auth.onAuthStateChange((_e, s) => f(s?.user ? { id: s.user.id, email: s.user.email ?? '' } : null));
}

export async function envoyerLien(email: string) {
  const c = await client();
  const retour = new URL('membres.html', document.baseURI).href;
  const { error } = await c.auth.signInWithOtp({ email, options: { emailRedirectTo: retour } });
  if (error) throw new Error(error.message);
}

export async function deconnecter() { await (await client()).auth.signOut(); }

// ---------------------------------------------------------------- Fiches de membres

interface LigneMembre {
  id: string; pseudo: string; depuis: string; instrument: string; pratique: string[]; bio: string; couleur: string;
  progression: Progression; valide: boolean; animateur: boolean; maj: string;
}
export interface MembreEnLigne { profil: Profil; progression: Progression; valide: boolean; animateur: boolean }

const versProfil = (l: LigneMembre): Profil => ({
  id: l.id, pseudo: l.pseudo, depuis: l.depuis, instrument: l.instrument, pratique: l.pratique as Profil['pratique'], bio: l.bio, couleur: l.couleur, maj: Date.parse(l.maj) || 0,
});

export async function maFiche(id: string): Promise<MembreEnLigne | null> {
  const l = verifier(await (await client()).from('membres').select('*').eq('id', id).maybeSingle()) as LigneMembre | null;
  return l && { profil: versProfil(l), progression: l.progression, valide: l.valide, animateur: l.animateur };
}

export async function enregistrerFiche(p: Profil, progression: Progression) {
  const c = await client();
  verifier(await c.from('membres').upsert({
    id: p.id, pseudo: p.pseudo, depuis: p.depuis, instrument: p.instrument, pratique: p.pratique, bio: p.bio, couleur: p.couleur, progression,
  }));
}

export async function validerMembre(id: string) { verifier(await (await client()).from('membres').update({ valide: true }).eq('id', id)); }
export async function refuserMembre(id: string) { verifier(await (await client()).from('membres').delete().eq('id', id)); }

// ---------------------------------------------------------------- Carnet

const versLigneObs = (o: Observation) => ({
  id: o.id, auteur: o.auteur, date: o.date, lieu: o.lieu, objet: o.objet, instrument: o.instrument, oculaire: o.oculaire,
  ciel: o.ciel, turbulence: o.turbulence, notes: o.notes, partage: o.partage, maj: new Date(o.maj || Date.now()).toISOString(),
});

export async function envoyerObservations(obs: Observation[]) {
  if (!obs.length) return;
  verifier(await (await client()).from('observations').upsert(obs.map(versLigneObs)));
}
export async function supprimerObservations(ids: string[]) {
  if (!ids.length) return;
  verifier(await (await client()).from('observations').delete().in('id', ids));
}

// ---------------------------------------------------------------- Galerie

async function versBlob(dataUrl: string): Promise<Blob> { return (await fetch(dataUrl)).blob(); }

export async function envoyerPhoto(p: Photo) {
  const c = await client();
  const image = `${p.auteur}/${p.id}.jpg`, vignette = `${p.auteur}/${p.id}-v.jpg`;
  for (const [chemin, data] of [[image, p.image], [vignette, p.vignette]]) {
    verifier(await c.storage.from('galerie').upload(chemin, await versBlob(data), { contentType: 'image/jpeg', upsert: true }));
  }
  verifier(await c.from('photos').upsert({
    id: p.id, auteur: p.auteur, titre: p.titre, objet: p.objet, date: p.date, materiel: p.materiel, poses: p.poses, traitement: p.traitement,
    image, vignette, maj: new Date(p.maj || Date.now()).toISOString(),
  }));
}

export async function supprimerPhoto(p: { id: string; auteur: string }) {
  const c = await client();
  verifier(await c.from('photos').delete().eq('id', p.id));
  await c.storage.from('galerie').remove([`${p.auteur}/${p.id}.jpg`, `${p.auteur}/${p.id}-v.jpg`]);
}

// ---------------------------------------------------------------- Le club

export interface ClubEnLigne { etat: EtatClub; enAttente: Profil[]; moi: MembreEnLigne | null }

/** Tout ce que ce compte a le droit de voir : le club entier pour un membre validé, sa seule fiche sinon. */
export async function chargerClub(monId: string): Promise<ClubEnLigne> {
  const c = await client();
  const [membres, obs, photos] = await Promise.all([
    c.from('membres').select('*').order('pseudo'),
    c.from('observations').select('*').order('date', { ascending: false }).limit(2000),
    c.from('photos').select('*').order('date', { ascending: false }).limit(500),
  ]);
  const lm = verifier(membres) as LigneMembre[];
  const pseudo = new Map(lm.map((m) => [m.id, m.pseudo]));
  const lp = verifier(photos) as (Omit<Photo, 'auteurPseudo' | 'maj'> & { maj: string })[];
  const chemins = lp.flatMap((p) => [p.image, p.vignette]);
  const signes = chemins.length ? verifier(await c.storage.from('galerie').createSignedUrls(chemins, 6 * 3600)) ?? [] : [];
  const url = new Map(signes.map((s) => [s.path, s.signedUrl]));
  const etat: EtatClub = {
    membres: Object.fromEntries(lm.filter((m) => m.valide || m.id === monId).map((m) => [m.id, { profil: versProfil(m), progression: m.progression, recu: m.maj }])),
    observations: (verifier(obs) as (Omit<Observation, 'auteurPseudo' | 'maj'> & { maj: string })[]).map((o) => ({ ...o, auteurPseudo: pseudo.get(o.auteur) ?? '?', maj: Date.parse(o.maj) || 0 })),
    photos: lp.map((p) => ({ ...p, auteurPseudo: pseudo.get(p.auteur) ?? '?', image: url.get(p.image) ?? '', vignette: url.get(p.vignette) ?? url.get(p.image) ?? '', maj: Date.parse(p.maj) || 0 })),
  };
  const mien = lm.find((m) => m.id === monId);
  return {
    etat,
    enAttente: lm.filter((m) => !m.valide).map(versProfil),
    moi: mien ? { profil: versProfil(mien), progression: mien.progression, valide: mien.valide, animateur: mien.animateur } : null,
  };
}
