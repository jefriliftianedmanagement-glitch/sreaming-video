-- Jalankan SEKALI di Supabase > SQL Editor
create table public.gold_products (
  id bigint generated always as identity primary key,
  coins int not null unique check (coins between 1 and 100000),
  qr_image text not null default '' check (length(qr_image) < 700000),
  qr_price bigint not null default 0,      -- nominal (Rp) yang tertanam di QR
  recipient text not null default ''
);
alter table public.gold_products enable row level security;
revoke all on public.gold_products from anon, authenticated;
grant select, insert, update, delete on public.gold_products to authenticated;
grant all on public.gold_products to service_role;
create policy g_read on public.gold_products for select to authenticated using (public.is_active());
create policy g_admin on public.gold_products for all to authenticated using (public.is_admin()) with check (public.is_admin());
