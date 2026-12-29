-- Jalankan SEKALI di Supabase > SQL Editor
alter table public.videos add column allow_download boolean not null default true;

-- maksimal 2 akun per perangkat
create table public.device_accounts (
  user_id uuid primary key references auth.users on delete cascade,
  device_id text not null
);
create index on public.device_accounts (device_id);
alter table public.device_accounts enable row level security;   -- tanpa policy: tidak bisa diakses dari website
revoke all on public.device_accounts from anon, authenticated;

create function public.limit_device() returns trigger language plpgsql security definer set search_path = '' as
$$ declare dev text := new.raw_user_meta_data->>'device_id';
begin
  if dev is null or length(dev) < 10 then raise exception 'BATAS_PERANGKAT'; end if;
  perform pg_advisory_xact_lock(hashtext(dev));
  if (select count(*) from public.device_accounts where device_id = dev) >= 2 then raise exception 'BATAS_PERANGKAT'; end if;
  insert into public.device_accounts values (new.id, dev);
  return new;
end $$;
create trigger device_limit after insert on auth.users for each row execute function public.limit_device();
