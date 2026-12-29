// Mengambil alih form login/daftar demo dengan akun Supabase
['loginUsername', 'regUsername', 'adminUser'].forEach((id) => {
  const el = document.getElementById(id);
  if (el) { el.type = 'email'; el.placeholder = 'Email'; }
});
// ID perangkat disimpan di browser dan cookie
function deviceId() {
  const id = document.cookie.match(/(?:^|; )sv_dev=([\w-]+)/)?.[1] || localStorage.getItem('sv_dev') || crypto.randomUUID();
  localStorage.setItem('sv_dev', id);
  document.cookie = `sv_dev=${id}; max-age=63072000; path=/; SameSite=Lax`;
  return id;
}
// CAPTCHA Cloudflare Turnstile (site key memang publik)
const SITE_KEY = '0x4AAAAAAHHk2bHfWXoYzOSn';
const widgets = {};
const ts = document.createElement('script');
ts.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
ts.onload = () => ['loginForm', 'registerForm', 'adminLoginForm'].forEach((id) => {
  const form = document.getElementById(id);
  if (!form) return;
  const box = document.createElement('div');
  box.style.cssText = 'margin:10px 0;min-height:65px';
  form.querySelector('[type=submit]').before(box);
  // dibuat saat form terlihat (form daftar awalnya tersembunyi)
  new IntersectionObserver((entries, obs) => {
    if (!entries[0].isIntersecting) return;
    obs.disconnect();
    widgets[id] = turnstile.render(box, { sitekey: SITE_KEY, size: 'flexible' });
  }).observe(box);
});
document.head.appendChild(ts);

document.addEventListener('submit', async (e) => {
  const f = e.target.id;
  if (!['loginForm', 'registerForm', 'forgotForm', 'adminLoginForm'].includes(f)) return;
  e.preventDefault(); e.stopImmediatePropagation();
  const v = (id) => document.getElementById(id).value;
  if (f === 'forgotForm') return alert('Lupa password: hubungi admin.');
  const captchaToken = widgets[f] === undefined ? '' : turnstile.getResponse(widgets[f]);
  if (!captchaToken) return alert('Tunggu verifikasi CAPTCHA selesai, lalu coba lagi.');
  const resetCaptcha = () => turnstile.reset(widgets[f]);   // token hanya sekali pakai
  if (f === 'registerForm') {
    if (v('regPassword') !== v('regConfirm')) return alert('Konfirmasi password tidak sama.');
    const { error } = await sb.auth.signUp({ email: v('regUsername').trim(), password: v('regPassword'), options: { captchaToken, data: { device_id: deviceId() } } });
    resetCaptcha();
    const limited = error && /database error|BATAS_PERANGKAT/i.test(error.message);
    return alert(limited ? 'Pendaftaran ditolak. Maksimal 2 akun per perangkat.' : error ? error.message : 'Akun dibuat. Silakan masuk.');
  }
  const isAdmin = f === 'adminLoginForm';
  const email = v(isAdmin ? 'adminUser' : 'loginUsername').trim();
  const { error } = await sb.auth.signInWithPassword({ email, password: v(isAdmin ? 'adminPass' : 'loginPassword'), options: { captchaToken } });
  resetCaptcha();
  if (error) return alert('Login gagal: ' + error.message);
  const p = await me();
  if (isAdmin && p?.role !== 'admin') { await sb.auth.signOut(); return alert('Akun ini bukan admin.'); }
  Store.set(isAdmin ? 'admin' : 'user', isAdmin ? p.nickname : email.split('@')[0]);
  location.href = isAdmin ? '../laman_admin/beranda_admin.html' : '../laman_user/beranda_user.html';
}, true);
