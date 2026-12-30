// Daftar user + Global Inbox / pesan pribadi
const el = (id) => document.getElementById(id);
let people = [], target = null;
const run = async (promise) => { const r = await promise; if (r.error) alert(r.error.message); return !r.error; };

function drawUsers() {
  const q = el('uFind').value.toLowerCase();
  el('uStat').textContent = `Total: ${people.length} • Online: ${people.filter((u) => u.online).length} • Nonaktif: ${people.filter((u) => !u.active).length}`;
  el('uList').innerHTML = people.filter((u) => (u.nickname + u.email).toLowerCase().includes(q)).map((u) => `
    <div style="border-top:1px solid #b7791f;padding:10px 0;overflow-wrap:anywhere">
    <b>${u.online ? '🟢' : '⚪'} ${esc(u.nickname)}</b> ${u.active ? '' : '(nonaktif)'}<br><small>${esc(u.email)} • ${COIN()} ${u.balance}<br>
    Terakhir aktif: ${u.last_seen ? new Date(u.last_seen).toLocaleString('id-ID') : 'belum tercatat'}</small><br>
    ${[['gold', 'Isi Gold'], ['msg', 'Pesan'], ['toggle', u.active ? 'Nonaktifkan' : 'Aktifkan'], ['del', 'Hapus']]
      .map(([a, label]) => `<button type="button" data-a="${a}" data-id="${u.id}" class="rounded-lg border border-slate-300 dark:border-slate-600 px-3 py-2 mr-2 mt-2">${label}</button>`).join('')}</div>`).join('') || '<p>Tidak ada user.</p>';
}
async function loadUsers() {
  const { data, error } = await sb.rpc('admin_users');
  if (error) return (el('uList').textContent = 'Gagal: ' + error.message);
  people = data; drawUsers();
  el('statUsers').textContent = people.length.toLocaleString('id-ID');
  el('statOnline').textContent = people.filter((u) => u.online).length;
}
async function openMail(user) {
  if (target?.id !== user?.id) el('mTitle').value = el('mBody').value = '';
  target = user;
  el('mTo').textContent = user ? 'Pesan untuk ' + user.nickname : 'Global Inbox (semua user)';
  let query = sb.from('messages').select('*').order('id', { ascending: false }).limit(20);
  query = user ? query.eq('user_id', user.id) : query.is('user_id', null);
  const { data } = await query;
  if (target !== user) return;
  el('mHist').innerHTML = (data || []).map((m) => `<p style="border-top:1px solid #b7791f;padding:8px 0;overflow-wrap:anywhere"><b>${esc(m.title)}</b><br>${esc(m.body)}<br>
    <button type="button" data-mdel="${m.id}" style="text-decoration:underline">Hapus pesan</button></p>`).join('');
}
const goTo = (tab) => document.querySelector(`[data-nav="${tab}"]`).click();
document.querySelector('[data-nav="users"]').addEventListener('click', loadUsers);
document.querySelector('[data-nav="inbox"]').addEventListener('click', () => openMail(null));
el('uFind').oninput = drawUsers;
el('uList').onclick = async (e) => {
  const { a, id } = e.target.dataset;
  const u = people.find((x) => x.id === id);
  if (!u) return;
  if (a === 'msg') { goTo('inbox'); return openMail(u); }
  if (a === 'gold') {
    const amount = Number(prompt(`Tambah gold untuk ${u.nickname} (angka minus untuk mengurangi):`));
    if (!Number.isInteger(amount) || !amount || !(await run(sb.rpc('admin_add_gold', { uid: id, amount })))) return;
  }
  if (a === 'toggle' && !(confirm(`${u.active ? 'Nonaktifkan' : 'Aktifkan'} akun ${u.email}?`) && await run(sb.rpc('admin_set_active', { uid: id, val: !u.active })))) return;
  if (a === 'del') {
    const answer = prompt(`HAPUS PERMANEN ${u.email} beserta gold, pembelian, dan komentarnya. Ketik HAPUS:`);
    if (answer === null) return;
    if (answer.trim().toUpperCase() !== 'HAPUS') return alert('Dibatalkan: kata yang diketik bukan HAPUS.');
    if (!(await run(sb.rpc('admin_delete_user', { uid: id })))) return;
    alert('Akun ' + u.email + ' sudah dihapus.');
  }
  loadUsers();
};
el('mSend').onclick = async () => {
  const title = el('mTitle').value.trim(), body = el('mBody').value.trim();
  if (!title || !body) return alert('Judul dan isi wajib diisi.');
  el('mSend').disabled = true;
  if (await run(sb.from('messages').insert({ user_id: target?.id || null, title, body }))) {
    el('mTitle').value = el('mBody').value = '';
    await openMail(target);
  }
  el('mSend').disabled = false;
};
el('mHist').onclick = async (e) => {
  const id = e.target.dataset.mdel;
  if (id && confirm('Hapus pesan ini?') && await run(sb.from('messages').delete().eq('id', id))) openMail(target);
};
setInterval(() => { if (!el('tab-users').classList.contains('hidden') || !el('tab-stats').classList.contains('hidden')) loadUsers(); }, 15000);

// nama admin di sidebar dan header
(async () => {
  const admin = await me();
  if (!admin) return;
  const show = (name) => {
    el('sideName').textContent = el('profileName').textContent = name;
    Store.set('admin', name);
  };
  show(admin.nickname);
  el('renameAdmin').onclick = async () => {
    const nickname = prompt('Nama admin baru (maks. 20 huruf):', el('sideName').textContent)?.trim();
    if (nickname && await run(sb.from('profiles').update({ nickname: nickname.slice(0, 20) }).eq('id', admin.id))) show(nickname.slice(0, 20));
  };
})();

loadUsers(); // isi kartu Jumlah User saat halaman dibuka
