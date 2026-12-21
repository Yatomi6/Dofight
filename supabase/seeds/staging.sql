-- Données fictives de préproduction Dofight.
-- À exécuter UNIQUEMENT sur le projet Supabase de préproduction (jamais en production) :
--   set -a; . ./.env.staging.local; set +a
--   PGPASSWORD="$STAGING_POSTGRES_PASSWORD" psql "postgresql://postgres.wcdldapphstxvqbctgni@aws-0-eu-west-3.pooler.supabase.com:5432/postgres" -v ON_ERROR_STOP=1 -f supabase/seeds/staging.sql
-- Les comptes fictifs n'ont aucune identité Discord et ne permettent pas de se connecter.

begin;

-- Garde-fou : refuse la base si elle contient des comptes, profils ou donjons non fictifs.
do $$
begin
  if exists (select 1 from auth.users where coalesce(email, '') not like '%@exemple.test') then
    raise exception 'SEED_REFUSE : comptes réels détectés, ce script est réservé à la préproduction.';
  end if;
  if exists (select 1 from public.profiles where display_name not like '[TEST]%') then
    raise exception 'SEED_REFUSE : profils non fictifs détectés, ce script est réservé à la préproduction.';
  end if;
  if exists (select 1 from public.encounters where id not like 'staging-%') then
    raise exception 'SEED_REFUSE : catalogue non fictif détecté, ce script est réservé à la préproduction.';
  end if;
end
$$;

-- Deux auteurs fictifs et un administrateur fictif, clairement identifiables.
insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  (
    '11111111-1111-4111-8111-111111111111',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'auteur-test-un@exemple.test',
    '{"provider":"discord","providers":["discord"]}'::jsonb,
    '{}'::jsonb,
    '2026-12-01 10:00:00+00',
    '2026-12-01 10:00:00+00'
  ),
  (
    '22222222-2222-4222-8222-222222222222',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'auteur-test-deux@exemple.test',
    '{"provider":"discord","providers":["discord"]}'::jsonb,
    '{}'::jsonb,
    '2026-12-01 10:05:00+00',
    '2026-12-01 10:05:00+00'
  ),
  (
    '33333333-3333-4333-8333-333333333333',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'admin-test@exemple.test',
    '{"provider":"discord","providers":["discord"]}'::jsonb,
    '{}'::jsonb,
    '2026-12-01 10:10:00+00',
    '2026-12-01 10:10:00+00'
  )
on conflict (id) do nothing;

insert into public.profiles (id, display_name, bio, links, created_at)
values
  (
    '11111111-1111-4111-8111-111111111111',
    '[TEST] Auteur Un',
    'Profil fictif de préproduction Dofight. Ne correspond à aucun joueur réel.',
    '[]'::jsonb,
    '2026-12-01 10:00:00+00'
  ),
  (
    '22222222-2222-4222-8222-222222222222',
    '[TEST] Auteur Deux',
    'Profil fictif de préproduction Dofight. Ne correspond à aucun joueur réel.',
    '[]'::jsonb,
    '2026-12-01 10:05:00+00'
  ),
  (
    '33333333-3333-4333-8333-333333333333',
    '[TEST] Administrateur',
    'Compte administrateur fictif de préproduction Dofight.',
    '[]'::jsonb,
    '2026-12-01 10:10:00+00'
  )
on conflict (id) do update
set display_name = excluded.display_name,
    bio = excluded.bio,
    links = excluded.links;

insert into public.admin_users (id)
values ('33333333-3333-4333-8333-333333333333')
on conflict (id) do nothing;

-- Catalogue fictif minimal pour afficher des contenus de test isolés.
insert into public.encounters (id, title, kind, level)
values
  ('staging-donjon-fictif', '[PRÉPRODUCTION] Donjon fictif', 'Donjon', 200),
  ('staging-donjon-fictif-deux', '[PRÉPRODUCTION] Second donjon fictif', 'Donjon', 120)
on conflict (id) do update
set title = excluded.title,
    kind = excluded.kind,
    level = excluded.level;

insert into public.bosses (id, encounter_id, name)
values
  ('staging-boss-fictif', 'staging-donjon-fictif', '[PRÉPRODUCTION] Boss fictif'),
  ('staging-boss-fictif-deux', 'staging-donjon-fictif-deux', '[PRÉPRODUCTION] Second boss fictif')
on conflict (id) do update
set encounter_id = excluded.encounter_id,
    name = excluded.name;

insert into public.achievements (id, encounter_id, name)
values
  ('staging-succes-fictif', 'staging-donjon-fictif', '[PRÉPRODUCTION] Succès fictif'),
  ('staging-succes-fictif-deux', 'staging-donjon-fictif-deux', '[PRÉPRODUCTION] Second succès fictif')
on conflict (id) do update
set encounter_id = excluded.encounter_id,
    name = excluded.name;

insert into public.fights (id, encounter_id, author_id, turns, duration_seconds, video_url, description, game_version, published, created_at)
values
  (
    'staging-combat-fictif-un',
    'staging-donjon-fictif',
    '11111111-1111-4111-8111-111111111111',
    10,
    600,
    'https://exemple.test/preproduction/video-fictive-un.mp4',
    '# [PRÉPRODUCTION] Combat fictif un

Données fictives de préproduction Dofight, sans stratégie réelle. Ce combat sert uniquement à vérifier l’isolation de l’environnement de test.',
    '3.8.4.9',
    true,
    '2026-12-20 12:00:00+00'
  ),
  (
    'staging-combat-fictif-deux',
    'staging-donjon-fictif-deux',
    '22222222-2222-4222-8222-222222222222',
    14,
    840,
    'https://exemple.test/preproduction/video-fictive-deux.mp4',
    '# [PRÉPRODUCTION] Combat fictif deux

Données fictives de préproduction Dofight, sans stratégie réelle. Ce combat sert uniquement à vérifier l’isolation de l’environnement de test.',
    '3.8.4.9',
    true,
    '2026-12-20 12:05:00+00'
  )
on conflict (id) do update
set encounter_id = excluded.encounter_id,
    author_id = excluded.author_id,
    turns = excluded.turns,
    duration_seconds = excluded.duration_seconds,
    video_url = excluded.video_url,
    description = excluded.description,
    game_version = excluded.game_version,
    published = excluded.published,
    created_at = excluded.created_at;

delete from public.fight_participants
where fight_id in ('staging-combat-fictif-un', 'staging-combat-fictif-deux');

insert into public.fight_participants (fight_id, position, class_id, level, stuff)
values
  ('staging-combat-fictif-un', 1, 'cra', 200, '[PRÉPRODUCTION] Équipement fictif'),
  ('staging-combat-fictif-un', 2, 'pandawa', 200, null),
  ('staging-combat-fictif-deux', 1, 'iop', 195, '[PRÉPRODUCTION] Équipement fictif'),
  ('staging-combat-fictif-deux', 2, 'eniripsa', 195, null),
  ('staging-combat-fictif-deux', 3, 'feca', 200, null);

delete from public.fight_achievements
where fight_id in ('staging-combat-fictif-un', 'staging-combat-fictif-deux');

insert into public.fight_achievements (fight_id, achievement_id, encounter_id)
values
  ('staging-combat-fictif-un', 'staging-succes-fictif', 'staging-donjon-fictif'),
  ('staging-combat-fictif-deux', 'staging-succes-fictif-deux', 'staging-donjon-fictif-deux');

\ir staging-class-images.sql

commit;
