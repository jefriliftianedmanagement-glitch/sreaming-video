-- Jalankan SEKALI di Supabase > SQL Editor, lalu aktifkan di Authentication > Hooks
create table public.allowed_email_domains (domain text primary key);
insert into public.allowed_email_domains values
  ('gmail.com'), ('yahoo.com'), ('yahoo.co.id'), ('outlook.com'), ('hotmail.com'), ('icloud.com');
create table public.signup_ips (ip text not null, at timestamptz not null default now());
create index on public.signup_ips (ip, at);
alter table public.allowed_email_domains enable row level security;
alter table public.signup_ips enable row level security;
revoke all on public.allowed_email_domains, public.signup_ips from anon, authenticated;

create function public.hook_before_signup(event jsonb) returns jsonb language plpgsql security definer set search_path = '' as
$$ declare
  mail text := lower(coalesce(event->'user'->>'email', ''));
  name text := split_part(mail, '@', 1);
  dom text := split_part(mail, '@', 2);
  addr text := coalesce(event->'metadata'->>'ip_address', '');
  msg text;
begin
  if not exists (select 1 from public.allowed_email_domains where domain = dom) then
    msg := 'Gunakan email Gmail, Yahoo, Outlook, atau iCloud.';
  elsif position('+' in name) > 0 then
    msg := 'Email dengan tanda + tidak diperbolehkan.';
  elsif dom = 'gmail.com' and exists (select 1 from auth.users u where split_part(lower(u.email), '@', 2) = 'gmail.com'
        and replace(split_part(lower(u.email), '@', 1), '.', '') = replace(name, '.', '')) then
    msg := 'Email ini sudah terdaftar.';
  elsif addr <> '' then
    perform pg_advisory_xact_lock(hashtext(addr));
    delete from public.signup_ips where at < now() - interval '24 hours';
    if (select count(*) from public.signup_ips where ip = addr) >= 3 then   -- batas per 24 jam
      msg := 'Batas pendaftaran dari jaringan ini tercapai. Coba lagi besok.';
    else
      insert into public.signup_ips (ip) values (addr);
    end if;
  end if;
  if msg is null then return '{}'::jsonb; end if;
  return jsonb_build_object('error', jsonb_build_object('http_code', 400, 'message', 'SIGNUP: ' || msg));
end $$;
grant usage on schema public to supabase_auth_admin;
grant execute on function public.hook_before_signup(jsonb) to supabase_auth_admin;
revoke execute on function public.hook_before_signup(jsonb) from public, anon, authenticated;
