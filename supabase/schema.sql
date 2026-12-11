-- Espace membres du Club Astro Littoral : base Supabase.
-- À coller une fois dans Supabase → SQL Editor → New query → Run. Le script peut être relancé sans risque.
--
-- Principe : chacun se connecte par un lien reçu par e-mail. Un nouveau compte est « en attente » tant
-- qu'un animateur ne l'a pas validé ; seuls les membres validés voient le club (membres, carnet commun, galerie).
-- Chacun ne peut modifier que ses propres données.

-- ---------------------------------------------------------------- Tables

create table if not exists public.membres (
  id uuid primary key references auth.users (id) on delete cascade,
  pseudo text not null check (char_length(pseudo) between 1 and 40),
  depuis text not null default '',
  instrument text not null default '',
  pratique text[] not null default '{}',
  bio text not null default '' check (char_length(bio) <= 600),
  couleur text not null default '#ffd166' check (couleur ~ '^#[0-9a-fA-F]{6}$'),
  progression jsonb not null default '{"faites": {}, "quiz": {}}',
  valide boolean not null default false,
  animateur boolean not null default false,
  cree timestamptz not null default now(),
  maj timestamptz not null default now()
);

create table if not exists public.observations (
  id text primary key check (char_length(id) <= 80),
  auteur uuid not null default auth.uid() references public.membres (id) on delete cascade,
  date text not null,
  lieu text not null default '',
  objet text not null check (char_length(objet) between 1 and 120),
  instrument text not null default '',
  oculaire text not null default '',
  ciel smallint not null default 3 check (ciel between 1 and 5),
  turbulence smallint not null default 3 check (turbulence between 1 and 5),
  notes text not null default '' check (char_length(notes) <= 4000),
  partage boolean not null default true,
  maj timestamptz not null default now()
);
create index if not exists observations_auteur on public.observations (auteur);

create table if not exists public.photos (
  id text primary key check (char_length(id) <= 80),
  auteur uuid not null default auth.uid() references public.membres (id) on delete cascade,
  titre text not null default '',
  objet text not null default '',
  date text not null default '',
  materiel text not null default '',
  poses text not null default '',
  traitement text not null default '' check (char_length(traitement) <= 600),
  image text not null,     -- chemin dans le stockage « galerie » : <auteur>/<id>.jpg
  vignette text not null,  -- <auteur>/<id>-v.jpg
  maj timestamptz not null default now()
);
create index if not exists photos_auteur on public.photos (auteur);

-- ---------------------------------------------------------------- Rôles

create or replace function public.est_membre() returns boolean
  language sql stable security definer set search_path = public
  as $$ select exists (select 1 from membres where id = auth.uid() and valide) $$;

create or replace function public.est_animateur() returns boolean
  language sql stable security definer set search_path = public
  as $$ select exists (select 1 from membres where id = auth.uid() and valide and animateur) $$;

-- Un membre ne peut pas se valider ni se nommer animateur lui-même.
-- (Pas « security definer » : current_user est le rôle de la requête, « authenticated » depuis le site,
-- « postgres » depuis le SQL Editor où l'on peut tout modifier.)
create or replace function public.proteger_roles() returns trigger
  language plpgsql set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') and not public.est_animateur() then
    if tg_op = 'INSERT' then
      new.valide := false; new.animateur := false;
    else
      new.valide := old.valide; new.animateur := old.animateur;
    end if;
  end if;
  new.maj := now();
  return new;
end $$;
drop trigger if exists proteger_roles on public.membres;
create trigger proteger_roles before insert or update on public.membres for each row execute function public.proteger_roles();

-- ---------------------------------------------------------------- Règles d'accès

alter table public.membres enable row level security;
alter table public.observations enable row level security;
alter table public.photos enable row level security;

drop policy if exists "membres : lecture" on public.membres;
create policy "membres : lecture" on public.membres for select to authenticated
  using (id = auth.uid() or public.est_membre());
drop policy if exists "membres : création de sa fiche" on public.membres;
create policy "membres : création de sa fiche" on public.membres for insert to authenticated
  with check (id = auth.uid());
drop policy if exists "membres : modification" on public.membres;
create policy "membres : modification" on public.membres for update to authenticated
  using (id = auth.uid() or public.est_animateur()) with check (id = auth.uid() or public.est_animateur());
drop policy if exists "membres : suppression par un animateur" on public.membres;
create policy "membres : suppression par un animateur" on public.membres for delete to authenticated
  using (public.est_animateur() and id <> auth.uid());

drop policy if exists "observations : lecture" on public.observations;
create policy "observations : lecture" on public.observations for select to authenticated
  using (auteur = auth.uid() or (partage and public.est_membre()));
drop policy if exists "observations : écriture" on public.observations;
create policy "observations : écriture" on public.observations for all to authenticated
  using (auteur = auth.uid()) with check (auteur = auth.uid());

drop policy if exists "photos : lecture" on public.photos;
create policy "photos : lecture" on public.photos for select to authenticated
  using (auteur = auth.uid() or public.est_membre());
drop policy if exists "photos : écriture" on public.photos;
create policy "photos : écriture" on public.photos for all to authenticated
  using (auteur = auth.uid()) with check (auteur = auth.uid());

-- ---------------------------------------------------------------- Stockage des photos (privé, réservé aux membres)

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('galerie', 'galerie', false, 3145728, array['image/jpeg'])
  on conflict (id) do update set public = false, file_size_limit = 3145728, allowed_mime_types = array['image/jpeg'];

drop policy if exists "galerie : lecture" on storage.objects;
create policy "galerie : lecture" on storage.objects for select to authenticated
  using (bucket_id = 'galerie' and ((storage.foldername(name))[1] = auth.uid()::text or public.est_membre()));
drop policy if exists "galerie : envoi" on storage.objects;
create policy "galerie : envoi" on storage.objects for insert to authenticated
  with check (bucket_id = 'galerie' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "galerie : remplacement" on storage.objects;
create policy "galerie : remplacement" on storage.objects for update to authenticated
  using (bucket_id = 'galerie' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "galerie : suppression" on storage.objects;
create policy "galerie : suppression" on storage.objects for delete to authenticated
  using (bucket_id = 'galerie' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------------------------------------------------------------- Premier animateur
-- Après vous être connecté une fois depuis le site, remplacez l'adresse puis lancez :
--   update public.membres set valide = true, animateur = true
--   where id = (select id from auth.users where email = 'votre.adresse@exemple.fr');
-- Les animateurs valident ensuite les nouveaux membres directement depuis l'onglet « Le club ».
