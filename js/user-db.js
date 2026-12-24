let account, settings = {}, myOrders = [];
async function loadData() {
  account = await me();
  if (!account) return location.replace('../dasboard_login_user/login.html');
  const [v, o, s] = await Promise.all([
    sb.from('videos').select('*').order('id', { ascending: false }),
    sb.from('orders').select('video_id, status').eq('user_id', account.id),
    sb.from('settings').select('*').single(),
  ]);
  if (v.error) return alert('Gagal memuat video: ' + v.error.message);
  myOrders = o.data || []; settings = s.data || {};
  videos.length = 0;
  videos.push(...v.data.map((x) => ({
    id: x.id, title: esc(x.title), desc: x.description, vip: x.is_vip, price: x.price, creator: 'Admin', duration: 'Video',
    unlocked: !x.is_vip || myOrders.some((r) => r.video_id === x.id && r.status === 'approved'),
    likes: 0, dislikes: 0, reaction: null, gradient: 'from-indigo-600 to-violet-600',
  })));
  await Comments.loadCounts();
  renderVideos();
}
async function videoUrl(v, download) {
  const r = await fetch(`/api/video-link?id=${v.id}${download ? '&download=1' : ''}`, { headers: { Authorization: 'Bearer ' + (await me()).token } });
  const d = await r.json();
  if (!r.ok) alert(d.error);
  return d.url || '';
}
async function submitOrder(v, file, out) {
  if (myOrders.some((r) => r.video_id === v.id && r.status === 'pending')) return (out.textContent = 'Pesanan video ini masih menunggu verifikasi admin.');
  out.textContent = 'Memindai bukti, mohon tunggu...';
  const { data } = await Tesseract.recognize(file, 'eng');
  const r = checkProof(data.text, v.price, settings.dana_name);
  out.innerHTML = r.checks.map((c) => `<p>${c[1] ? '✅' : '❌'} ${c[0]}</p>`).join('');
  if (!r.valid) return;
  const { error } = await sb.from('orders').insert({ video_id: v.id, price: v.price, trx_id: r.trxId });
  if (error) return out.insertAdjacentHTML('beforeend', `<p>${error.code === '23505' ? 'Bukti ini sudah pernah dipakai.' : esc(error.message)}</p>`);
  myOrders.push({ video_id: v.id, status: 'pending' });
  out.insertAdjacentHTML('beforeend', '<p><b>Terkirim. Video terbuka setelah admin menyetujui (muat ulang halaman).</b></p>');
}
loadData();
