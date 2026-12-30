// Mengambil alih form login/daftar demo dengan akun Supabase
['loginUsername', 'regUsername', 'adminUser'].forEach((id) => {
  const el = document.getElementById(id);
  if (el) { el.type = 'email'; el.placeholder = 'Email'; }
});
// Kode Authenticator (TOTP) untuk admin. Menghasilkan true jika lolos.
async function adminMfa() {
  const { data: level, error } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
  if (error) throw error;
  if (level.currentLevel === 'aal2') return true;
  const list = await sb.auth.mfa.listFactors();
  if (list.error) throw list.error;
  let factorId = list.data.totp[0]?.id, setup = '';
  if (!factorId) {
    // pendaftaran pertama: buang percobaan yang belum selesai
    for (const f of list.data.all.filter((x) => x.status === 'unverified')) await sb.auth.mfa.unenroll({ factorId: f.id });
    const r = await sb.auth.mfa.enroll({ factorType: 'totp' });
    if (r.error) throw r.error;
    factorId = r.data.id;
    setup = `<p>Scan dengan Google Authenticator:</p><img src="${r.data.totp.qr_code.replace(/"/g, '%22')}" alt="QR MFA" style="width:200px;background:#fff;margin:8px auto;display:block">
      <p style="font-size:12px;word-break:break-all">Atau ketik kunci ini: <b>${r.data.totp.secret}</b></p>`;
  }
  const d = document.createElement('dialog');
  d.style.cssText = 'margin:auto;width:min(92vw,340px);border:0;border-radius:16px;padding:20px;background:#fff;color:#111;text-align:center';
  d.innerHTML = `<h3 style="font-weight:700;margin-bottom:8px">Verifikasi Admin</h3>${setup}
    <input inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="6 digit kode" style="width:100%;border:1px solid #999;border-radius:10px;padding:10px;margin:10px 0;text-align:center;color:#111;background:#fff">
    <p data-msg style="color:#dc2626;font-size:12px;min-height:18px"></p>
    <button type="button" data-ok style="width:100%;background:#4f46e5;color:#fff;border-radius:10px;padding:10px">Verifikasi</button>
    <button type="button" data-cancel style="margin-top:10px;color:#555">Batal</button>`;
  document.body.appendChild(d);
  d.showModal();
  return new Promise((done) => {
    const finish = (ok) => { d.close(); d.remove(); done(ok); };
    d.oncancel = (e) => { e.preventDefault(); finish(false); };
    d.querySelector('[data-cancel]').onclick = () => finish(false);
    d.querySelector('[data-ok]').onclick = async () => {
      const code = d.querySelector('input').value.trim();
      const r = await sb.auth.mfa.challengeAndVerify({ factorId, code });
      if (r.error) d.querySelector('[data-msg]').textContent = 'Gagal: ' + r.error.message;
      else finish(true);
    };
  });
}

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
  // jeda setelah 5 kali gagal (penghambat di browser)
  const lockKey = f === 'registerForm' ? 'lock_daftar' : 'lock';
  const lock = Store.get(lockKey, { n: 0, until: 0 });
  if (Date.now() < lock.until) return alert(`Terlalu banyak percobaan. Coba lagi ${Math.ceil((lock.until - Date.now()) / 60000)} menit lagi.`);
  const fail = () => {
    lock.n += 1;
    const left = 5 - lock.n;
    if (left <= 0) Object.assign(lock, { n: 0, until: Date.now() + 900000 });
    Store.set(lockKey, lock);
    return left > 0 ? ` Sisa percobaan: ${left}.` : ' Form dikunci 15 menit.';
  };
  const captchaToken = widgets[f] === undefined ? '' : turnstile.getResponse(widgets[f]);
  if (!captchaToken) return alert('Tunggu verifikasi CAPTCHA selesai, lalu coba lagi.');
  const resetCaptcha = () => turnstile.reset(widgets[f]);   // token hanya sekali pakai
  if (f === 'registerForm') {
    if (v('regPassword') !== v('regConfirm')) return alert('Konfirmasi password tidak sama.');
    const { data: signUpData, error } = await sb.auth.signUp({ email: v('regUsername').trim(), password: v('regPassword'), options: { captchaToken, emailRedirectTo: location.origin + '/log-in-user', data: { device_id: deviceId() } } });
    resetCaptcha();
    const limited = error && /database error|BATAS_PERANGKAT/i.test(error.message);
    const extra = error && !/captcha/i.test(error.message) ? fail() : '';
    const reason = error?.message.match(/SIGNUP: (.*)/)?.[1];
    if (reason) return alert(reason + extra);
    return alert(!error ? (signUpData.session ? 'Akun dibuat. Silakan masuk.' : 'Cek email Anda (juga folder Spam), lalu klik link verifikasi sebelum masuk.') : extra.trim() + ' ' + (limited ? 'Pendaftaran ditolak. Maksimal 2 akun per perangkat.' : error ? (error.code === 'weak_password' ? 'Password terlalu lemah, gunakan yang lebih panjang.' : 'Pendaftaran gagal. Periksa data Anda lalu coba lagi.') : 'Akun dibuat. Silakan masuk.'));
  }
  const isAdmin = f === 'adminLoginForm';
  const email = v(isAdmin ? 'adminUser' : 'loginUsername').trim();
  const { error } = await sb.auth.signInWithPassword({ email, password: v(isAdmin ? 'adminPass' : 'loginPassword'), options: { captchaToken } });
  resetCaptcha();
  if (!error) Store.set(lockKey, { n: 0, until: 0 });
  if (error) return alert(error.status === 429 ? 'Terlalu banyak percobaan. Tunggu beberapa menit.' : /captcha/i.test(error.message) ? 'Verifikasi CAPTCHA gagal, coba lagi.' : error.code === 'email_not_confirmed' ? 'Email belum diverifikasi. Cek kotak masuk atau folder Spam.' : 'Email atau password salah.' + fail());
  const p = await me();
  if (isAdmin && p?.role !== 'admin') { await sb.auth.signOut(); return alert('Akun ini bukan admin.'); }
  if (isAdmin) {
    let passed = false;
    try { passed = await adminMfa(); } catch (err) { alert('MFA gagal: ' + err.message); }
    if (!passed) return sb.auth.signOut();
    await sb.rpc('log_admin_login');
  }
  Store.set(isAdmin ? 'admin' : 'user', isAdmin ? p.nickname : email.split('@')[0]);
  location.href = isAdmin ? '../laman_admin/beranda_admin.html' : '../laman_user/beranda_user.html';
}, true);
