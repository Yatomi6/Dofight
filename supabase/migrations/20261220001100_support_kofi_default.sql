begin;

-- Lien Ko-fi par défaut sur /soutenir, modifiable dans /administration → Soutenir.
insert into public.support_entries (kind, title, description, url, active, sort_order)
select
  'link',
  'Ko-fi',
  'Offre-moi un café ou soutiens Dofight sur Ko-fi.',
  'https://ko-fi.com/dofight',
  true,
  -10
where not exists (
  select 1 from public.support_entries
  where kind = 'link' and (lower(title) like '%ko-fi%' or lower(url) like '%ko-fi.com%')
);

commit;
