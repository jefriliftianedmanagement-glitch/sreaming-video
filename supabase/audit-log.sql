-- Jalankan SEKALI di Supabase > SQL Editor
create table public.admin_audit_logs (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  admin_id uuid,
  action text not null,
  detail text not null default '',
  ip text not null default ''
);
alter table public.admin_audit_logs enable row level security;
revoke all on public.admin_audit_logs from anon, authenticated;
grant select on public.admin_audit_logs to authenticated;   -- hanya baca, tidak bisa diubah/dihapus
create policy a_read on public.admin_audit_logs for select to authenticated using (public.is_admin());

create function public.write_audit(act text, info text) returns void language sql security definer set search_path = '' as
$$ insert into public.admin_audit_logs (admin_id, action, detail, ip)
   values (auth.uid(), act, left(info, 500),
     coalesce(split_part(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ',', 1), '')) $$;
revoke execute on function public.write_audit(text, text) from public, anon, authenticated;

create function public.audit_change() returns trigger language plpgsql security definer set search_path = '' as
$$ declare d jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
begin
  if public.is_admin() then
    perform public.write_audit(tg_op || ' ' || tg_table_name,
      (d - 'qr_image' - 'thumbnail' - 'body' - 'last_seen')::text);
  end if;
  return null;
end $$;
create trigger audit after insert or update or delete on public.videos for each row execute function public.audit_change();
create trigger audit after update on public.topups for each row execute function public.audit_change();
create trigger audit after update on public.settings for each row execute function public.audit_change();
create trigger audit after insert or update or delete on public.gold_products for each row execute function public.audit_change();
create trigger audit after insert or delete on public.messages for each row execute function public.audit_change();
create trigger audit after delete on public.profiles for each row execute function public.audit_change();
create trigger audit_saldo after update on public.profiles for each row
  when (old.balance is distinct from new.balance or old.active is distinct from new.active or old.role is distinct from new.role)
  execute function public.audit_change();

create function public.log_admin_login() returns void language plpgsql security definer set search_path = '' as
$$ begin
  if public.is_admin() then perform public.write_audit('LOGIN ADMIN', 'berhasil dengan kode Authenticator'); end if;
end $$;
revoke execute on function public.log_admin_login() from public, anon;
grant execute on function public.log_admin_login() to authenticated;
