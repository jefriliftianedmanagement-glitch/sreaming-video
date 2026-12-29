-- Jalankan SEKALI di Supabase > SQL Editor
alter table public.profiles add column active boolean not null default true, add column last_seen timestamptz;

create table public.messages (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles on delete cascade,   -- kosong = global
  title text not null check (char_length(title) between 1 and 100),
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
alter table public.messages enable row level security;
revoke all on public.messages from anon, authenticated;
grant select, insert, delete on public.messages to authenticated;
grant all on public.messages to service_role;
create policy m_read on public.messages for select to authenticated using (user_id is null or user_id = auth.uid() or public.is_admin());
create policy m_add on public.messages for insert to authenticated with check (public.is_admin());
create policy m_del on public.messages for delete to authenticated using (public.is_admin());

create function public.is_active() returns boolean language sql stable security definer set search_path = '' as
$$ select coalesce((select active from public.profiles where id = auth.uid()), false) $$;
-- akun nonaktif tidak bisa membaca atau menulis apa pun
do $$ declare t text; begin
  foreach t in array array['videos','orders','topups','comments','comment_likes','settings','messages'] loop
    execute format('create policy only_active on public.%I as restrictive for all to authenticated using (public.is_active()) with check (public.is_active())', t);
  end loop;
end $$;
create function public.block_inactive() returns trigger language plpgsql security definer set search_path = '' as
$$ begin
  if auth.uid() is not null and not public.is_active() then raise exception 'Akun dinonaktifkan'; end if;
  return new;
end $$;
create trigger orders_active before insert on public.orders for each row execute function public.block_inactive();

create function public.ping() returns boolean language plpgsql security definer set search_path = '' as
$$ begin
  update public.profiles set last_seen = now() where id = auth.uid() and active;
  return found;
end $$;

create function public.admin_users()
returns table (id uuid, email text, nickname text, balance int, active boolean, online boolean, last_seen timestamptz)
language sql security definer set search_path = '' as
$$ select p.id, u.email::text, p.nickname, p.balance, p.active,
     coalesce(p.active and p.last_seen > now() - interval '2 minutes', false), p.last_seen
   from public.profiles p join auth.users u on u.id = p.id
   where p.role = 'user' and public.is_admin() order by p.last_seen desc nulls last $$;

create function public.admin_set_active(uid uuid, val boolean) returns void language plpgsql security definer set search_path = '' as
$$ begin
  if not public.is_admin() then raise exception 'Khusus admin'; end if;
  update public.profiles set active = val where id = uid and role = 'user';
  if not found then raise exception 'User tidak ditemukan'; end if;
  update auth.users set banned_until = case when val then null else now() + interval '100 years' end where id = uid;
  if not val then delete from auth.sessions where user_id = uid; end if;
end $$;

create function public.admin_delete_user(uid uuid) returns void language plpgsql security definer set search_path = '' as
$$ begin
  if not public.is_admin() then raise exception 'Khusus admin'; end if;
  delete from auth.users u where u.id = uid and exists (select 1 from public.profiles p where p.id = uid and p.role = 'user');
  if not found then raise exception 'User tidak ditemukan'; end if;
end $$;

create function public.admin_add_gold(uid uuid, amount int) returns void language plpgsql security definer set search_path = '' as
$$ begin
  if not public.is_admin() then raise exception 'Khusus admin'; end if;
  if amount = 0 or abs(amount) > 100000 then raise exception 'Jumlah tidak valid'; end if;
  if exists (select 1 from public.profiles where id = uid and balance + amount < 0) then raise exception 'Saldo tidak boleh minus'; end if;
  update public.profiles set balance = balance + amount where id = uid and role = 'user';
  if not found then raise exception 'User tidak ditemukan'; end if;
  insert into public.messages (user_id, title, body) values (uid, 'Perubahan saldo gold', 'Admin mengubah saldo Anda: ' || amount || ' gold.');
end $$;

revoke execute on function public.ping(), public.admin_users(), public.admin_set_active(uuid, boolean),
  public.admin_delete_user(uuid), public.admin_add_gold(uuid, int) from public, anon;
grant execute on function public.ping(), public.admin_users(), public.admin_set_active(uuid, boolean),
  public.admin_delete_user(uuid), public.admin_add_gold(uuid, int) to authenticated;
