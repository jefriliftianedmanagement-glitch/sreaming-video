async function loadAdmin() {
  const a = await me();
  if (a?.role !== 'admin') return location.replace('../dasboard_login_admin/admin.html');
  const [v, o, sold, s] = await Promise.all([
    sb.from('videos').select('*').order('id', { ascending: false }),
    sb.from('topups').select('*, profiles(nickname)').order('id', { ascending: false }),
    sb.from('orders').select('id').eq('status', 'approved'),
    sb.from('settings').select('*').single(),
  ]);
  if (v.error || o.error) return alert((v.error || o.error).message);
  uploadedVideos.length = 0;
  uploadedVideos.push(...v.data.map((x) => ({ id: x.id, title: x.title, desc: x.description, vip: x.is_vip, tier: x.is_vip ? 'VIP' : 'Gratis', price: x.price, key: x.file_key })));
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
    <p style="border-top:1px solid #7c3aed;padding:8px 0"><b>${esc(r.profiles?.nickname || '')}</b> • ${COIN()} ${r.coins} • ${rupiah(r.rupiah)}<br>ID: ${esc(r.trx_id)}<br>
    <button type="button" class="gold" data-o="${r.id}" data-s="approved">Setujui</button><button type="button" data-o="${r.id}" data-s="rejected">Tolak</button></p>`).join('') || '<p>Tidak ada.</p>';
  return s.data;
}
const openBtn = `<button type="button" data-coin class="cz-pill">${COIN(20)} Top Up Curse (<span class="wait">0</span>)</button>`;
document.querySelector('nav')?.insertAdjacentHTML('beforeend', openBtn);
document.body.insertAdjacentHTML('beforeend', `<div style="position:fixed;right:12px;bottom:12px;z-index:40">${openBtn}</div>
<dialog id="coinDlg" class="cz"><div style="text-align:center">${COIN(88)}<h3 style="font-size:20px;font-weight:800">Top Up Curse</h3></div>
<p>Harga 1 curse (Rupiah)</p><input id="coinPrice" type="number" min="1"><button id="savePrice" type="button" class="gold">Simpan Harga</button>
<p style="margin-top:12px"><b>Menunggu persetujuan</b> (cek mutasi DANA dulu)</p><div id="pending"></div>
<button type="button" id="closeCoin">Tutup</button></dialog>`);
const dlg = document.getElementById('coinDlg');
document.querySelectorAll('[data-coin]').forEach((b) => { b.onclick = async () => { await loadAdmin(); dlg.showModal(); }; });
document.getElementById('closeCoin').onclick = () => dlg.close();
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
