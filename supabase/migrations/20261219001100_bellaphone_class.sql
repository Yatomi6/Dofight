insert into public.classes (id, name, image)
values ('bellaphone', 'Bellaphone', 'https://api.dofindex.com/images/classes/2x/Head_210.png')
on conflict (id) do update set name = excluded.name, image = excluded.image;
