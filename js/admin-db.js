async function loadAdmin() {
  const a = await me();
  if (a?.role !== 'admin') return location.replace('../dasboard_login_admin/admin.html');
  const { data: level } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
  if (level?.nextLevel === 'aal2' && level.currentLevel !== 'aal2') return location.replace('../dasboard_login_admin/admin.html');
  const [v, o, sold, s] = await Promise.all([
    sb.from('videos').select('*').order('id', { ascending: false }),
    sb.from('topups').select('*, profiles(nickname)').order('id', { ascending: false }),
    sb.from('orders').select('id').eq('status', 'approved'),
    sb.from('settings').select('*').single(),
  ]);
  if (v.error || o.error) return alert((v.error || o.error).message);
  uploadedVideos.length = 0;
  uploadedVideos.push(...v.data.map((x) => ({ id: x.id, title: x.title, desc: x.description, vip: x.is_vip, tier: x.is_vip ? 'VIP' : 'Gratis', price: x.price, key: x.file_key, download: x.allow_download })));
  await Comments.loadCounts();
  renderUploadedList();
  const paid = o.data.filter((r) => r.status === 'approved');
  orders.length = 0;
  orders.push(...paid.map((r) => ({ price: r.rupiah, date: r.created_at })));
  const total = rupiah(paid.reduce((n, r) => n + r.rupiah, 0));
  document.getElementById('statVipSold').textContent = (sold.data || []).length;
  document.getElementById('statRevenue').textContent = total;
  document.getElementById('balanceAmount').textContent = total;
  renderChart();
  const wait = o.data.filter((r) => r.status === 'pending');
  document.querySelectorAll('.wait').forEach((e) => { e.textContent = wait.length; });
  document.getElementById('coinPrice').value = s.data.coin_price;
  document.getElementById('pending').innerHTML = wait.map((r) => `
    <p class="py-4 border-t border-slate-200 dark:border-slate-700 break-words"><b>${esc(r.profiles?.nickname || '')}</b> • ${COIN()} ${r.coins} • ${rupiah(r.rupiah)}<br>ID: ${esc(r.trx_id)}<br>
    <button type="button" class="rounded-xl bg-emerald-600 text-white font-semibold px-5 py-2.5 mt-2 mr-3" data-o="${r.id}" data-s="approved">Setujui</button><button type="button" class="rounded-xl border border-rose-500 text-rose-500 font-semibold px-5 py-2.5 mt-2" data-o="${r.id}" data-s="rejected">Tolak</button></p>`).join('') || '<p>Tidak ada.</p>';
  return s.data;
}
document.querySelector('[data-nav="topup"]').addEventListener('click', () => loadAdmin());
setInterval(() => {
  if (!document.getElementById('tab-topup').classList.contains('hidden') && document.activeElement.id !== 'coinPrice') loadAdmin();
}, 30000);
document.getElementById('savePrice').onclick = async () => {
  const coin_price = Number(document.getElementById('coinPrice').value);
  if (!Number.isInteger(coin_price) || coin_price < 1) return alert('Harga harus angka bulat lebih dari 0.');
  await saveSettings({ coin_price });
  alert('Harga disimpan.');
};
document.getElementById('pending').onclick = async (e) => {
  const { o, s } = e.target.dataset;
  if (!o) return;
  const { error } = await sb.from('topups').update({ status: s }).eq('id', o);
  if (error) alert(error.message); else loadAdmin();
};
async function saveSettings(patch) {
  const { error } = await sb.from('settings').update(patch).eq('id', 1);
  if (error) alert('Gagal menyimpan: ' + error.message);
}
document.getElementById('videoPrice').min = 1;
document.getElementById('videoPrice').step = 1;
loadAdmin().then((s) => {
  if (!s) return;
  document.getElementById('qrLabel').value = s.dana_name;
  if (s.qr_image) {
    qrPreviewImg.src = s.qr_image;
    qrPreviewImg.classList.remove('hidden'); removeQrBtn.classList.remove('hidden');
    qrPlaceholder.classList.add('hidden'); qrStatusBadge.textContent = 'QR Aktif';
  }
});
