// Kotak surat user (hanya baca) + penanda online
(async () => {
  const user = await me();
  if (!user) return;
  document.getElementById('themeToggle').insertAdjacentHTML('beforebegin', '<button id="inboxBtn" type="button" class="cz-pill">✉️ <span id="unread">0</span></button>');
  document.body.insertAdjacentHTML('beforeend', '<dialog id="inbox" class="cz"><h3 style="font-size:18px;font-weight:800">Kotak Surat</h3><div id="mails"></div><button type="button" id="closeInbox" class="gold">Tutup</button></dialog>');
  const box = document.getElementById('inbox'), key = 'sv_read_' + user.id;
  let mails = [];
  async function load() {
    const { data: alive, error } = await sb.rpc('ping');
    if (!error && !alive) {
      await sb.auth.signOut();
      alert('Akun Anda dinonaktifkan atau dihapus.');
      return (location.href = '../dasboard_login_user/login.html');
    }
    const r = await sb.from('messages').select('*').order('id', { ascending: false }).limit(50);
    mails = r.data || [];
    const read = Number(localStorage.getItem(key) || 0);
    document.getElementById('unread').textContent = mails.filter((m) => m.id > read).length;
  }
  document.getElementById('inboxBtn').onclick = async () => {
    await load();
    document.getElementById('mails').innerHTML = mails.map((m) => `
      <div style="border-top:1px solid #b7791f;padding:10px 0;overflow-wrap:anywhere">
      <small>${m.user_id ? '🔒 Pesan pribadi' : '📢 Global'} • ${new Date(m.created_at).toLocaleString('id-ID')}</small>
      <p><b>${esc(m.title)}</b></p><p style="white-space:pre-wrap">${esc(m.body)}</p></div>`).join('') || '<p>Belum ada pesan.</p>';
    if (mails[0]) localStorage.setItem(key, mails[0].id);
    document.getElementById('unread').textContent = 0;
    box.showModal();
  };
  document.getElementById('closeInbox').onclick = () => box.close();
  load();
  setInterval(load, 45000);
})();
