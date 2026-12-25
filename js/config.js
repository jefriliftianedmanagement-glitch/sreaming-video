// ISI DUA BARIS INI. Publishable key aman di frontend. JANGAN isi secret key.
const SUPABASE_URL = 'https://nsejpiolfarmrfknvmpg.supabase.co';
const SUPABASE_KEY = 'sb_publishable_JArFie_S3m8nBfEglWPWwQ_PNoWPkoS';
if (SUPABASE_URL.includes('xxxx')) alert('Isi dulu js/config.js');
const sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { storageKey: location.pathname.includes('admin') ? 'sv-auth-admin' : 'sv-auth-user' },
});

async function me() {
  const { data } = await sb.auth.getSession();
  if (!data.session) return null;
  const { data: p } = await sb.from('profiles').select('id, nickname, role').eq('id', data.session.user.id).single();
  return p && { ...p, token: data.session.access_token };
}
