-- Jalankan SEKALI di Supabase > SQL Editor
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  nickname text not null check (char_length(nickname) between 1 and 20),
  role text not null default 'user' check (role in ('user','admin')),
  check (role = 'admin' or nickname !~* 'admin')
);
create table public.videos (
  id bigint generated always as identity primary key,
  title text not null,
  description text not null default '',
  is_vip boolean not null default false,
  price int not null default 0 check (price >= 0),
  file_key text not null,            -- nama file di Backblaze, bukan videonya
  created_at timestamptz not null default now()
);
create table public.orders (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  video_id bigint references public.videos on delete set null,
  price int not null,
  trx_id text not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);
-- satu ID transaksi hanya boleh dipakai sekali (kecuali pesanan yang ditolak)
create unique index orders_trx on public.orders (trx_id) where status <> 'rejected';
create table public.comments (
  id bigint generated always as identity primary key,
  video_id bigint not null references public.videos on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  parent_id bigint references public.comments on delete cascade,
  body text not null check (char_length(body) between 1 and 300),
  created_at timestamptz not null default now()
);
create table public.comment_likes (
  comment_id bigint references public.comments on delete cascade,
  user_id uuid default auth.uid() references public.profiles on delete cascade,
  primary key (comment_id, user_id)
);
create table public.settings (
  id int primary key default 1 check (id = 1),
  dana_name text not null default '',
  qr_image text not null default ''
);
insert into public.settings default values;

create function public.is_admin() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin') $$;

create function public.new_user() returns trigger language plpgsql security definer set search_path = '' as
$$ begin
  insert into public.profiles (id, nickname) values (new.id, 'user_' || left(new.id::text, 8));
  return new;
end $$;
create trigger on_signup after insert on auth.users for each row execute function public.new_user();
-- akun yang sudah ada sebelum skrip ini
insert into public.profiles (id, nickname) select id, 'user_' || left(id::text, 8) from auth.users;

alter table public.profiles enable row level security;
alter table public.videos enable row level security;
alter table public.orders enable row level security;
alter table public.comments enable row level security;
alter table public.comment_likes enable row level security;
alter table public.settings enable row level security;

revoke all on public.profiles, public.videos, public.orders, public.comments, public.comment_likes, public.settings from anon, authenticated;
grant select on public.profiles, public.videos, public.orders, public.comments, public.comment_likes, public.settings to authenticated;
grant update (nickname) on public.profiles to authenticated;   -- user tidak bisa mengubah role
grant insert, update, delete on public.videos to authenticated;
grant insert, update on public.orders, public.settings to authenticated;
grant insert, delete on public.comments, public.comment_likes to authenticated;
grant all on public.profiles, public.videos, public.orders, public.comments, public.comment_likes, public.settings to service_role;

create policy p_read on public.profiles for select to authenticated using (true);
create policy p_edit on public.profiles for update to authenticated using (id = auth.uid());
create policy v_read on public.videos for select to authenticated using (true);
create policy v_admin on public.videos for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy o_read on public.orders for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy o_buy on public.orders for insert to authenticated with check (
  user_id = auth.uid() and status = 'pending'
  and exists (select 1 from public.videos v where v.id = video_id and v.price = orders.price));
create policy o_admin on public.orders for update to authenticated using (public.is_admin());
create policy c_read on public.comments for select to authenticated using (true);
create policy c_add on public.comments for insert to authenticated with check (
  user_id = auth.uid() and (public.is_admin()
  or exists (select 1 from public.videos v where v.id = video_id and not v.is_vip)
  or exists (select 1 from public.orders o where o.video_id = comments.video_id and o.user_id = auth.uid() and o.status = 'approved')));
create policy c_del on public.comments for delete to authenticated using (user_id = auth.uid() or public.is_admin());
create policy l_read on public.comment_likes for select to authenticated using (true);
create policy l_add on public.comment_likes for insert to authenticated with check (user_id = auth.uid());
create policy l_del on public.comment_likes for delete to authenticated using (user_id = auth.uid());
create policy s_read on public.settings for select to authenticated using (true);
create policy s_admin on public.settings for update to authenticated using (public.is_admin());
