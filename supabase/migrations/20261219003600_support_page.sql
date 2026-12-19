begin;

-- Contenus de la page /soutenir : liens de cagnottes/soutien et publicités.
create table if not exists public.support_entries (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('link', 'ad')),
  title text not null,
  description text not null default '',
  url text,
  image_url text,
  embed_url text,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint support_entries_title_check check (char_length(btrim(title)) between 1 and 120),
  constraint support_entries_description_check check (char_length(description) <= 500),
  constraint support_entries_sort_order_check check (sort_order between -1000 and 1000),
  constraint support_entries_url_http check (url is null or (char_length(url) <= 500 and url ~* '^https?://[^[:space:]]+$')),
  constraint support_entries_image_http check (image_url is null or (char_length(image_url) <= 500 and image_url ~* '^https?://[^[:space:]]+$')),
  constraint support_entries_embed_http check (embed_url is null or (char_length(embed_url) <= 1000 and embed_url ~* '^https?://[^[:space:]]+$')),
  constraint support_entries_shape_check check (
    (kind = 'link' and url is not null and image_url is null and embed_url is null)
    or
    (kind = 'ad' and (
      (embed_url is not null and url is null and image_url is null)
      or (embed_url is null and url is not null and image_url is not null)
    ))
  )
);
create index if not exists support_entries_active_sort_idx on public.support_entries (active, kind, sort_order, created_at);

alter table public.support_entries enable row level security;
revoke all on public.support_entries from anon, authenticated;
grant select on public.support_entries to anon, authenticated;
grant insert, update, delete on public.support_entries to authenticated;

drop policy if exists support_entries_public_read on public.support_entries;
create policy support_entries_public_read on public.support_entries for select to anon, authenticated
  using (active);
drop policy if exists support_entries_admin_all on public.support_entries;
create policy support_entries_admin_all on public.support_entries for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create or replace function public.touch_support_entry()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function public.touch_support_entry() from public, anon, authenticated;
drop trigger if exists touch_support_entry on public.support_entries;
create trigger touch_support_entry before update on public.support_entries
  for each row execute function public.touch_support_entry();

-- Les modifications faites par un administrateur sont inscrites au journal d'audit.
drop trigger if exists audit_support_entries on public.support_entries;
create trigger audit_support_entries after insert or update or delete on public.support_entries
  for each row execute function public.log_admin_change();

commit;
