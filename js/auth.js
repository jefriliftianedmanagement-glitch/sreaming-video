// Mengambil alih form login/daftar demo dengan akun Supabase
['loginUsername', 'regUsername', 'adminUser'].forEach((id) => {
  const el = document.getElementById(id);
  if (el) { el.type = 'email'; el.placeholder = 'Email'; }
});
document.addEventListener('submit', async (e) => {
  const f = e.target.id;
  if (!['loginForm', 'registerForm', 'forgotForm', 'adminLoginForm'].includes(f)) return;
  e.preventDefault(); e.stopImmediatePropagation();
  const v = (id) => document.getElementById(id).value;
  if (f === 'forgotForm') return alert('Lupa password: hubungi admin.');
  if (f === 'registerForm') {
    if (v('regPassword') !== v('regConfirm')) return alert('Konfirmasi password tidak sama.');
    const { error } = await sb.auth.signUp({ email: v('regUsername').trim(), password: v('regPassword') });
    return alert(error ? error.message : 'Akun dibuat. Silakan masuk.');
  }
  const isAdmin = f === 'adminLoginForm';
  const email = v(isAdmin ? 'adminUser' : 'loginUsername').trim();
  const { error } = await sb.auth.signInWithPassword({ email, password: v(isAdmin ? 'adminPass' : 'loginPassword') });
  if (error) return alert('Login gagal: ' + error.message);
  const p = await me();
  if (isAdmin && p?.role !== 'admin') { await sb.auth.signOut(); return alert('Akun ini bukan admin.'); }
  Store.set(isAdmin ? 'admin' : 'user', isAdmin ? p.nickname : email.split('@')[0]);
  location.href = isAdmin ? '../laman_admin/beranda_admin.html' : '../laman_user/beranda_user.html';
}, true);
