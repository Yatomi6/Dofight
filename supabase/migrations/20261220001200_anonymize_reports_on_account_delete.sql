begin;

-- Suppression de compte : les signalements rédigés par l'utilisateur sont
-- anonymisés (reporter_id mis à null) et conservés pour l'historique de
-- modération, au lieu d'être supprimés. Ses publications, son profil et son
-- compte Auth sont supprimés. Les signalements des autres utilisateurs sur ses
-- publications partent en cascade avec elles, et les références auth.users
-- (resolved_by, approved_by, author_id des timecodes, etc.) sont détachées par
-- leurs clés étrangères on delete set null.
create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  update public.fight_reports set reporter_id = null where reporter_id = v_uid;
  delete from public.fights where author_id = v_uid;
  delete from public.profiles where id = v_uid;
  delete from auth.users where id = v_uid;
end;
$$;

revoke all on function public.delete_own_account() from public, anon, authenticated;
grant execute on function public.delete_own_account() to authenticated;

commit;
