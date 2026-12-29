// Foto profil pilihan: database hanya menyimpan nomornya (1-8)
const AV = (n) => `../assets/image/avatar-${n || 1}.svg`;
(async () => {
  const user = await me();
  if (!user) return;
  const { data, error } = await sb.from('profiles').select('avatar').eq('id', user.id).single();
  if (error) return console.warn('Jalankan supabase/update-avatar.sql', error.message);
  const grid = `<div class="av-grid" style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px">${[1, 2, 3, 4, 5, 6, 7, 8]
    .map((n) => `<button type="button" data-av="${n}" aria-label="Avatar ${n}"><img src="${AV(n)}" alt="" style="width:100%;border-radius:50%"></button>`).join('')}</div>`;
  const show = (n) => {
    document.querySelectorAll('[data-myav]').forEach((i) => { i.src = AV(n); });
    document.querySelectorAll('[data-av]').forEach((b) => { b.style.outline = +b.dataset.av === n ? '3px solid #6366f1' : 'none'; b.style.borderRadius = '50%'; });
  };
  const slot = document.getElementById('avatarSlot');
  if (slot) {
    // halaman user
    slot.innerHTML = grid;
    const name = document.querySelector('header h1'), input = document.getElementById('nickInput');
    name.textContent = input.value = user.nickname;
    document.getElementById('saveNick').onclick = async () => {
      const nickname = input.value.trim();
      const r = await sb.from('profiles').update({ nickname }).eq('id', user.id);
      if (r.error) return alert('Nama harus 1-20 huruf dan tidak boleh mengandung "admin".');
      name.textContent = nickname;
      alert('Nama disimpan.');
    };
  } else {
    // halaman admin: klik foto untuk mengganti
    const side = document.getElementById('sideAvatar'), head = document.getElementById('profileName').previousElementSibling;
    [side, head].forEach((el) => { el.innerHTML = '<img data-myav alt="" style="width:100%;height:100%;border-radius:50%">'; el.style.padding = '0'; });
    document.body.insertAdjacentHTML('beforeend', `<dialog id="avDlg" class="m-auto w-72 rounded-2xl p-4 bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
      <p class="font-bold text-center mb-3">Pilih Foto Profil</p>${grid}<button type="button" id="avClose" class="w-full mt-3 text-sm">Tutup</button></dialog>`);
    side.style.cursor = 'pointer'; side.title = 'Ganti foto';
    side.onclick = () => document.getElementById('avDlg').showModal();
    document.getElementById('avClose').onclick = () => document.getElementById('avDlg').close();
  }
  show(data.avatar);
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-av]');
    if (!b) return;
    const n = Number(b.dataset.av);
    const r = await sb.from('profiles').update({ avatar: n }).eq('id', user.id);
    if (r.error) alert(r.error.message); else show(n);
  });
})();
