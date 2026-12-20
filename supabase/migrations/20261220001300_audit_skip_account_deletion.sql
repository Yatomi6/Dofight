begin;

-- Pendant delete_own_account(), l'utilisateur supprime ses propres données : les
-- triggers d'audit, qui ne journalisent que les actions d'un administrateur, ne
-- doivent pas recopier ses identifiants dans admin_audit_log, notamment quand un
-- administrateur supprime son propre compte. Un drapeau local à la transaction
-- est posé par delete_own_account() et lu par log_admin_change().
create or replace function public.log_admin_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_old jsonb;
  v_new jsonb;
  v_row_id text;
begin
  if coalesce(current_setting('dofight.account_deletion', true), '') = 'on' then
    if tg_op = 'DELETE' then return old; else return new; end if;
  end if;
  if v_uid is null or not public.is_admin(v_uid) then
    if tg_op = 'DELETE' then return old; else return new; end if;
  end if;
  if tg_op in ('UPDATE', 'DELETE') then v_old := to_jsonb(old); end if;
  if tg_op in ('INSERT', 'UPDATE') then v_new := to_jsonb(new); end if;
  if tg_table_name = 'fights' then
    v_old := v_old - 'description';
    v_new := v_new - 'description';
  end if;
  v_row_id := coalesce(v_new->>'id', v_old->>'id', v_new->>'user_id', v_old->>'user_id', v_new->>'fight_id', v_old->>'fight_id');
  insert into public.admin_audit_log (admin_id, action, table_name, row_id, details)
  values (v_uid, tg_op, tg_table_name, v_row_id, jsonb_build_object('old', v_old, 'new', v_new));
  if tg_op = 'DELETE' then return old; else return new; end if;
end;
$$;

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
  perform set_config('dofight.account_deletion', 'on', true);
  update public.fight_reports set reporter_id = null where reporter_id = v_uid;
  delete from public.fights where author_id = v_uid;
  delete from public.profiles where id = v_uid;
  delete from auth.users where id = v_uid;
  perform set_config('dofight.account_deletion', 'off', true);
end;
$$;

revoke all on function public.log_admin_change() from public, anon, authenticated;
revoke all on function public.delete_own_account() from public, anon, authenticated;
grant execute on function public.delete_own_account() to authenticated;

commit;
