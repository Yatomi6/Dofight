begin;

create table public.classes (
  id text primary key check (id ~ '^[a-z0-9-]+$'),
  name text not null unique check (char_length(name) between 1 and 80)
);

create table public.encounters (
  id text primary key check (id ~ '^[a-z0-9-]+$'),
  title text not null check (char_length(title) between 1 and 160),
  kind text not null check (kind in ('Donjon', 'Quête', 'Défi')),
  level smallint not null check (level between 1 and 200),
  is_demo boolean not null default false
);

create table public.bosses (
  id text primary key check (id ~ '^[a-z0-9-]+$'),
  encounter_id text not null references public.encounters(id) on delete restrict,
  name text not null check (char_length(name) between 1 and 160),
  unique (encounter_id, name)
);

create table public.achievements (
  id text primary key check (id ~ '^[a-z0-9-]+$'),
  encounter_id text not null references public.encounters(id) on delete restrict,
  name text not null check (char_length(name) between 1 and 160),
  unique (encounter_id, name),
  unique (id, encounter_id)
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 2 and 40),
  created_at timestamptz not null default now()
);

create table public.fights (
  id text primary key check (id ~ '^[a-z0-9-]+$'),
  encounter_id text not null references public.encounters(id) on delete restrict,
  author_id uuid references auth.users(id) on delete set null,
  turns integer not null check (turns between 1 and 1000),
  description text not null check (char_length(btrim(description)) between 1 and 10000),
  published boolean not null default false,
  created_at timestamptz not null default now(),
  unique (id, encounter_id)
);

create table public.fight_participants (
  fight_id text not null references public.fights(id) on delete cascade,
  position smallint not null check (position between 1 and 8),
  class_id text not null references public.classes(id) on delete restrict,
  primary key (fight_id, position)
);

create table public.fight_achievements (
  fight_id text not null,
  achievement_id text not null,
  encounter_id text not null,
  primary key (fight_id, achievement_id),
  foreign key (fight_id, encounter_id) references public.fights(id, encounter_id) on delete cascade,
  foreign key (achievement_id, encounter_id) references public.achievements(id, encounter_id) on delete restrict
);

create index fights_encounter_idx on public.fights(encounter_id);
create index fight_participants_class_idx on public.fight_participants(class_id);

alter table public.classes enable row level security;
alter table public.encounters enable row level security;
alter table public.bosses enable row level security;
alter table public.achievements enable row level security;
alter table public.profiles enable row level security;
alter table public.fights enable row level security;
alter table public.fight_participants enable row level security;
alter table public.fight_achievements enable row level security;

-- Catalogue public en lecture. Les écritures restent administratives.
create policy classes_read on public.classes for select to anon, authenticated using (true);
create policy encounters_read on public.encounters for select to anon, authenticated using (true);
create policy bosses_read on public.bosses for select to anon, authenticated using (true);
create policy achievements_read on public.achievements for select to anon, authenticated using (true);
create policy published_fights_read on public.fights for select to anon, authenticated using (published);
create policy published_participants_read on public.fight_participants for select to anon, authenticated
  using (exists (select 1 from public.fights f where f.id = fight_id and f.published));
create policy published_achievements_read on public.fight_achievements for select to anon, authenticated
  using (exists (select 1 from public.fights f where f.id = fight_id and f.published));

create policy profile_read on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy profile_insert on public.profiles for insert to authenticated with check ((select auth.uid()) = id);
create policy profile_update on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

revoke all on public.classes, public.encounters, public.bosses, public.achievements,
  public.fights, public.fight_participants, public.fight_achievements, public.profiles from anon, authenticated;
grant select on public.classes, public.encounters, public.bosses, public.achievements,
  public.fight_participants, public.fight_achievements to anon, authenticated;
grant select (id, encounter_id, turns, description, published, created_at) on public.fights to anon, authenticated;
grant select, insert, update on public.profiles to authenticated;

-- Vue sous les droits du visiteur pour préserver les politiques RLS.
create view public.fight_catalogue with (security_invoker = true) as
select f.id, e.title, e.kind, e.level, f.turns, f.description, e.is_demo,
  coalesce((select array_agg(c.name order by p.position) from public.fight_participants p
    join public.classes c on c.id = p.class_id where p.fight_id = f.id), '{}'::text[]) as team,
  coalesce((select array_agg(b.name order by b.name) from public.bosses b where b.encounter_id = e.id), '{}'::text[]) as bosses,
  coalesce((select array_agg(a.name order by a.name) from public.fight_achievements fa
    join public.achievements a on a.id = fa.achievement_id
    where fa.fight_id = f.id and a.encounter_id = e.id), '{}'::text[]) as achievements,
  f.created_at
from public.fights f join public.encounters e on e.id = f.encounter_id
where f.published;

revoke all on public.fight_catalogue from anon, authenticated;
grant select on public.fight_catalogue to anon, authenticated;

insert into public.classes (id, name) values
  ('cra','Crâ'), ('ecaflip','Ecaflip'), ('eliotrope','Eliotrope'), ('eniripsa','Eniripsa'),
  ('enutrof','Enutrof'), ('feca','Féca'), ('forgelance','Forgelance'), ('huppermage','Huppermage'),
  ('iop','Iop'), ('osamodas','Osamodas'), ('ouginak','Ouginak'), ('pandawa','Pandawa'),
  ('roublard','Roublard'), ('sacrieur','Sacrieur'), ('sadida','Sadida'), ('sram','Sram'),
  ('steamer','Steamer'), ('xelor','Xélor'), ('zobal','Zobal');

-- Exemples fictifs clairement signalés pour tester le parcours.
insert into public.encounters (id, title, kind, level, is_demo) values
  ('gardien-des-brumes','Gardien des brumes','Donjon',200,true),
  ('caverne-de-givre','Caverne de givre','Donjon',150,true),
  ('epreuve-des-ruines','Épreuve des ruines','Quête',120,true),
  ('duel-des-cendres','Duel des cendres','Défi',200,true);

insert into public.fights (id, encounter_id, turns, description, published) values
  ('gardien-des-brumes','gardien-des-brumes',8,'Exemple de composition à quatre personnages, axée sur le placement et les dégâts à distance.',true),
  ('caverne-de-givre','caverne-de-givre',12,'Exemple de combat privilégiant la protection de l’équipe et le contrôle de l’espace.',true),
  ('epreuve-des-ruines','epreuve-des-ruines',6,'Exemple de stratégie en solo avec un personnage polyvalent.',true),
  ('duel-des-cendres','duel-des-cendres',9,'Exemple de duo reposant sur le placement et les dégâts au corps à corps.',true);

insert into public.fight_participants (fight_id, position, class_id) values
  ('gardien-des-brumes',1,'pandawa'), ('gardien-des-brumes',2,'cra'),
  ('gardien-des-brumes',3,'eniripsa'), ('gardien-des-brumes',4,'iop'),
  ('caverne-de-givre',1,'feca'), ('caverne-de-givre',2,'sacrieur'), ('caverne-de-givre',3,'cra'),
  ('epreuve-des-ruines',1,'huppermage'),
  ('duel-des-cendres',1,'iop'), ('duel-des-cendres',2,'pandawa');

commit;
