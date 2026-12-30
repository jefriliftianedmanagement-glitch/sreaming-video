-- Jalankan HANYA setelah login admin dengan kode Authenticator sudah berhasil
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = '' as
$$ select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
   and exists (select 1 from public.profiles where id = auth.uid() and role = 'admin') $$;
