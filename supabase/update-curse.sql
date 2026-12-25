-- Jalankan SEKALI di Supabase > SQL Editor (setelah schema.sql)
alter table public.settings add column coin_price int not null default 1000 check (coin_price > 0);
alter table public.profiles add column balance int not null default 0 check (balance >= 0);
-- harga video lama (rupiah) diubah ke curse
update public.videos set price = ceil(price / 1000.0) where price >= 1000;
update public.orders set status = 'rejected' where status = 'pending';

create table public.topups (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  coins int not null check (coins between 1 and 100000),
  rupiah bigint not null,
  trx_id text not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);
create unique index topups_trx on public.topups (trx_id) where status <> 'rejected';
alter table public.topups enable row level security;
revoke all on public.topups from anon, authenticated;
grant select, insert, update on public.topups to authenticated;
grant all on public.topups to service_role;
create policy t_read on public.topups for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy t_add on public.topups for insert to authenticated with check (
  user_id = auth.uid() and status = 'pending'
  and rupiah = coins::bigint * (select coin_price from public.settings where id = 1));
create policy t_admin on public.topups for update to authenticated
  using (public.is_admin() and status = 'pending') with check (public.is_admin());

create function public.add_coins() returns trigger language plpgsql security definer set search_path = '' as
$$ begin
  if old.status = 'pending' and new.status = 'approved' then
    update public.profiles set balance = balance + old.coins where id = old.user_id;
  end if;
  return new;
end $$;
create trigger topup_approved after update on public.topups for each row execute function public.add_coins();

-- saldo hanya bisa dilihat pemiliknya
revoke select on public.profiles from authenticated;
grant select (id, nickname, role) on public.profiles to authenticated;
create function public.my_balance() returns int language sql stable security definer set search_path = '' as
$$ select balance from public.profiles where id = auth.uid() $$;

-- beli video hanya lewat fungsi ini (saldo dicek dan dipotong di server)
drop policy o_buy on public.orders;
drop policy o_admin on public.orders;
revoke insert, update on public.orders from authenticated;
create function public.buy_video(vid bigint) returns void language plpgsql security definer set search_path = '' as
$$ declare harga int; saldo int;
begin
  select price into harga from public.videos where id = vid and is_vip;
  if harga is null then raise exception 'Video tidak ditemukan'; end if;
  select balance into saldo from public.profiles where id = auth.uid() for update;
  if saldo is null then raise exception 'Silakan login'; end if;
  if exists (select 1 from public.orders where video_id = vid and user_id = auth.uid() and status = 'approved') then return; end if;
  if saldo < harga then raise exception 'Saldo curse tidak cukup, silakan Top Up'; end if;
  update public.profiles set balance = balance - harga where id = auth.uid();
  insert into public.orders (user_id, video_id, price, trx_id, status)
  values (auth.uid(), vid, harga, 'coin-' || gen_random_uuid(), 'approved');
end $$;
revoke execute on function public.buy_video(bigint), public.my_balance() from public, anon;
grant execute on function public.buy_video(bigint), public.my_balance() to authenticated;

-- nickname mengikuti nama akun (bagian email sebelum @)
create or replace function public.new_user() returns trigger language plpgsql security definer set search_path = '' as
$$ begin
  insert into public.profiles (id, nickname) values (new.id,
    coalesce(nullif(left(regexp_replace(split_part(new.email, '@', 1), 'admin', '', 'gi'), 20), ''), 'user_' || left(new.id::text, 8)));
  return new;
end $$;
update public.profiles p set nickname = left(regexp_replace(split_part(u.email, '@', 1), 'admin', '', 'gi'), 20)
from auth.users u where u.id = p.id and p.role = 'user' and p.nickname like 'user\_%'
and regexp_replace(split_part(u.email, '@', 1), 'admin', '', 'gi') <> '';
