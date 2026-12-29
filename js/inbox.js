// Kotak surat user (hanya baca) + penanda online
(async () => {
  const user = await me();
  if (!user) return;
  document.getElementById('headerActions').insertAdjacentHTML('beforeend', '<button id="inboxBtn" type="button" class="flat"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-label="Notifikasi"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/></svg> <span id="unread">0</span></button>');
  document.body.insertAdjacentHTML('beforeend', '<dialog id="inbox" class="cz"><h3 style="font-size:18px;font-weight:800">Notifikasi</h3><div id="mails"></div><button type="button" id="closeInbox" class="gold">Tutup</button></dialog>');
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
