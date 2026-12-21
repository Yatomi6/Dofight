-- Complément de préproduction, à exécuter dans une transaction.
-- Le seed complet refuse toute base contenant une identité Discord réelle.
do $$
begin
  if not exists (select 1 from public.encounters where id = 'staging-donjon-fictif')
    or exists (select 1 from public.encounters where id not like 'staging-%') then
    raise exception 'Images réservées au catalogue fictif de préproduction';
  end if;
end
$$;

update public.classes as c
set image = 'https://api.dofindex.com/images/classes/2x/Head_' || portrait.head || '.png'
from (values
  ('feca', 10), ('osamodas', 20), ('enutrof', 30), ('sram', 40),
  ('xelor', 50), ('ecaflip', 60), ('eniripsa', 70), ('iop', 80),
  ('cra', 90), ('sadida', 100), ('sacrieur', 110), ('pandawa', 120),
  ('roublard', 130), ('zobal', 140), ('steamer', 150), ('eliotrope', 160),
  ('huppermage', 170), ('ouginak', 180), ('forgelance', 200), ('bellaphone', 210)
) as portrait(id, head)
where c.id = portrait.id and nullif(btrim(c.image), '') is null;
