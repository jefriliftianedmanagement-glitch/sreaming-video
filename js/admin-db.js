async function loadAdmin() {
  const a = await me();
  if (a?.role !== 'admin') return location.replace('../dasboard_login_admin/admin.html');
  const [v, o, s] = await Promise.all([
    sb.from('videos').select('*').order('id', { ascending: false }),
    sb.from('orders').select('*, profiles(nickname), videos(title)').order('id', { ascending: false }),
    sb.from('settings').select('*').single(),
  ]);
  if (v.error || o.error) return alert((v.error || o.error).message);
  uploadedVideos.length = 0;
  uploadedVideos.push(...v.data.map((x) => ({ id: x.id, title: x.title, desc: x.description, vip: x.is_vip, tier: x.is_vip ? 'VIP' : 'Gratis', price: x.price, key: x.file_key })));
  await Comments.loadCounts();
  renderUploadedList();
  const paid = o.data.filter((r) => r.status === 'approved');
  orders.length = 0;
  orders.push(...paid.map((r) => ({ price: r.price, date: r.created_at })));
  const total = formatRp(paid.reduce((n, r) => n + r.price, 0));
  document.getElementById('statVipSold').textContent = paid.length;
  document.getElementById('statRevenue').textContent = total;
  document.getElementById('balanceAmount').textContent = total;
  renderChart();
  document.getElementById('pending').innerHTML = o.data.filter((r) => r.status === 'pending').map((r) => `
    <p class="py-2">${esc(r.profiles?.nickname || '')} • ${esc(r.videos?.title || '')} • ${formatRp(r.price)}<br>ID transaksi: ${esc(r.trx_id)}<br>
    <button data-o="${r.id}" data-s="approved" class="font-bold text-emerald-600 mr-4">Setujui</button>
    <button data-o="${r.id}" data-s="rejected" class="font-bold text-rose-600">Tolak</button></p>`).join('') || '<p>Tidak ada.</p>';
  return s.data;
}
document.body.insertAdjacentHTML('beforeend', '<section style="position:fixed;right:12px;bottom:12px;max-width:320px;max-height:45vh;overflow:auto;z-index:40" class="rounded-xl border shadow-lg p-3 text-xs bg-white text-slate-900"><details open><summary class="font-bold">Pesanan menunggu (cek DANA dulu)</summary><div id="pending"></div></details></section>');
document.getElementById('pending').onclick = async (e) => {
  const { o, s } = e.target.dataset;
  if (!o) return;
  const { error } = await sb.from('orders').update({ status: s }).eq('id', o);
  if (error) alert(error.message); else loadAdmin();
};
async function saveSettings(patch) {
  const { error } = await sb.from('settings').update(patch).eq('id', 1);
  if (error) alert('Gagal menyimpan: ' + error.message);
}
loadAdmin().then((s) => {
  if (!s) return;
  document.getElementById('qrLabel').value = s.dana_name;
  if (s.qr_image) {
    qrPreviewImg.src = s.qr_image;
    qrPreviewImg.classList.remove('hidden'); removeQrBtn.classList.remove('hidden');
    qrPlaceholder.classList.add('hidden'); qrStatusBadge.textContent = 'QR Aktif';
  }
});
