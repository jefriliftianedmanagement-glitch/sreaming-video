-- Jalankan SEKALI di Supabase > SQL Editor
alter table public.videos add column thumbnail text not null default '' check (length(thumbnail) < 200000);

create or replace function public.buy_video(vid bigint) returns void language plpgsql security definer set search_path = '' as
$$ declare harga int; saldo int;
begin
  select price into harga from public.videos where id = vid and is_vip;
  if harga is null then raise exception 'Video tidak ditemukan'; end if;
  select balance into saldo from public.profiles where id = auth.uid() for update;
  if saldo is null then raise exception 'Silakan login'; end if;
  if exists (select 1 from public.orders where video_id = vid and user_id = auth.uid() and status = 'approved') then return; end if;
  if saldo < harga then raise exception 'Saldo gold tidak cukup, silakan Top Up'; end if;
  update public.profiles set balance = balance - harga where id = auth.uid();
  insert into public.orders (user_id, video_id, price, trx_id, status)
  values (auth.uid(), vid, harga, 'coin-' || gen_random_uuid(), 'approved');
end $$;
