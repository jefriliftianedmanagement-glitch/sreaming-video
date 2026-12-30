-- HANYA untuk keadaan darurat (HP hilang / tidak bisa masuk). Ganti emailnya.
delete from auth.mfa_factors where user_id = (select id from auth.users where email = 'EMAIL-ADMIN');
-- setelah itu login admin lagi, Anda akan diminta scan QR baru
