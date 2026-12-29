// Daftar user + Global Inbox / pesan pribadi
const menu = `<button type="button" data-open="users" class="cz-pill">👥 Daftar User</button> <button type="button" data-open="mail" class="cz-pill">📢 Global Inbox</button>`;
document.querySelector('nav')?.insertAdjacentHTML('beforeend', menu);
document.body.insertAdjacentHTML('beforeend', `<div style="position:fixed;right:12px;bottom:60px;z-index:40;display:flex;flex-direction:column;gap:6px;align-items:flex-end">${menu}</div>
<dialog id="users" class="cz" style="width:min(96vw,560px)"><h3 style="font-size:18px;font-weight:800">Daftar User</h3><p id="uStat"></p>
<input id="uFind" placeholder="Cari nama atau email"><div id="uList"></div><button type="button" class="gold" data-close>Tutup</button></dialog>
<dialog id="mail" class="cz"><h3 id="mTo" style="font-size:18px;font-weight:800"></h3><input id="mTitle" maxlength="100" placeholder="Judul">
<textarea id="mBody" maxlength="2000" rows="4" placeholder="Isi pesan" style="width:100%;color:#111;border-radius:10px;padding:9px"></textarea>
<button type="button" id="mSend" class="gold">Kirim</button><button type="button" data-close>Tutup</button><div id="mHist"></div></dialog>`);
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
      .map(([a, label]) => `<button type="button" data-a="${a}" data-id="${u.id}" style="margin-right:14px;text-decoration:underline">${label}</button>`).join('')}</div>`).join('') || '<p>Tidak ada user.</p>';
}
async function loadUsers() {
  const { data, error } = await sb.rpc('admin_users');
  if (error) return (el('uList').textContent = 'Gagal: ' + error.message);
  people = data; drawUsers();
}
async function openMail(user) {
  target = user;
  el('mTo').textContent = user ? 'Pesan untuk ' + user.nickname : 'Global Inbox (semua user)';
  if (!el('mail').open) el('mail').showModal();
  let query = sb.from('messages').select('*').order('id', { ascending: false }).limit(20);
  query = user ? query.eq('user_id', user.id) : query.is('user_id', null);
  const { data } = await query;
  el('mHist').innerHTML = (data || []).map((m) => `<p style="border-top:1px solid #b7791f;padding:8px 0;overflow-wrap:anywhere"><b>${esc(m.title)}</b><br>${esc(m.body)}<br>
    <button type="button" data-mdel="${m.id}" style="text-decoration:underline">Hapus pesan</button></p>`).join('');
}
document.addEventListener('click', (e) => {
  const open = e.target.closest('[data-open]')?.dataset.open;
  if (open === 'users') { el('users').showModal(); loadUsers(); }
  if (open === 'mail') openMail(null);
  if (e.target.closest('[data-close]')) e.target.closest('dialog').close();
});
el('uFind').oninput = drawUsers;
el('uList').onclick = async (e) => {
  const { a, id } = e.target.dataset;
  const u = people.find((x) => x.id === id);
  if (!u) return;
  if (a === 'msg') return openMail(u);
  if (a === 'gold') {
    const amount = Number(prompt(`Tambah gold untuk ${u.nickname} (angka minus untuk mengurangi):`));
    if (!Number.isInteger(amount) || !amount || !(await run(sb.rpc('admin_add_gold', { uid: id, amount })))) return;
  }
  if (a === 'toggle' && !(confirm(`${u.active ? 'Nonaktifkan' : 'Aktifkan'} akun ${u.email}?`) && await run(sb.rpc('admin_set_active', { uid: id, val: !u.active })))) return;
  if (a === 'del' && !(prompt(`HAPUS PERMANEN ${u.email} beserta gold, pembelian, dan komentarnya. Ketik HAPUS:`) === 'HAPUS' && await run(sb.rpc('admin_delete_user', { uid: id })))) return;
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
setInterval(() => { if (el('users').open) loadUsers(); }, 15000);
