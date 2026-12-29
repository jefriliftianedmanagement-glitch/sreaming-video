-- Jalankan SEKALI di Supabase > SQL Editor
alter table public.profiles add column avatar smallint not null default 1 check (avatar between 1 and 8);
grant select (avatar), update (avatar) on public.profiles to authenticated;
