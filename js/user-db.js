let account, settings = {}, balance = 0;
document.getElementById('headerActions').insertAdjacentHTML('beforeend', `<button id="topupBtn" type="button" class="flat">${COIN(18)} <span id="bal">0</span> + Top Up</button>`);
document.body.insertAdjacentHTML('beforeend', `<dialog id="topup" class="cz">
  <div style="text-align:center">${COIN(72)}<h3 style="font-size:20px;font-weight:800">Top Up Gold</h3><p>1 gold = <b id="unit"></b></p></div>
  <div class="cz-pack">${[10, 25, 50, 100].map((n) => `<button type="button" data-n="${n}">${COIN(22)} <b>${n}</b></button>`).join('')}</div>
  <input id="coins" type="number" min="1" max="100000" placeholder="Atau isi jumlah sendiri">
  <p>Total bayar: <b id="total">Rp 0</b></p>
  <img id="payQr" alt="QR DANA" style="width:190px;margin:8px auto;background:#fff;padding:8px;border-radius:12px">
  <p style="text-align:center">Penerima: <b id="payName"></b></p>
  <p>Unggah bukti transfer:</p><input id="proof" type="file" accept="image/*">
  <div id="topMsg" style="margin:8px 0"></div>
  <button id="sendTop" type="button" class="gold">Konfirmasi Top Up</button><button id="closeTop" type="button">Tutup</button></dialog>`);
const $ = (id) => document.getElementById(id);
const total = () => ($('total').textContent = rupiah((+$('coins').value || 0) * settings.coin_price));
// paket dengan QR bernominal; tanpa paket dipilih memakai QR bebas
let products = [], picked = null;
const defaultPacks = $('topup').querySelector('.cz-pack').innerHTML;
function usePack(p) {
  picked = p;
  $('payQr').src = p?.qr_image || settings.qr_image || '../assets/image/qr-code.png';
  $('payName').textContent = p?.recipient || settings.dana_name || '-';
  document.querySelectorAll('.cz-pack button').forEach((x) => x.classList.toggle('on', !!p && +x.dataset.p === p.id));
}
$('topupBtn').onclick = async () => {
  await refresh();
  $('unit').textContent = rupiah(settings.coin_price);
  const { data } = await sb.from('gold_products').select('*').order('coins');
  products = (data || []).filter((p) => p.qr_image && Number(p.qr_price) === p.coins * settings.coin_price);
  $('topup').querySelector('.cz-pack').innerHTML = products.map((p) => `<button type="button" data-p="${p.id}">${COIN(22)} <b>${p.coins}</b><br><small>${rupiah(p.qr_price)}</small></button>`).join('') || defaultPacks;
  $('coins').value = '';
  usePack(null);
  $('topMsg').textContent = ''; total();
  $('topup').showModal();
};
$('closeTop').onclick = () => $('topup').close();
$('coins').oninput = () => { usePack(null); total(); };
$('topup').querySelector('.cz-pack').onclick = (e) => {
  const pack = e.target.closest('[data-p]');
  if (pack) {
    const p = products.find((x) => x.id === Number(pack.dataset.p));
    usePack(p); $('coins').value = p.coins; return total();
  }
  const b = e.target.closest('[data-n]');
  if (!b) return;
  usePack(null);
  document.querySelectorAll('.cz-pack button').forEach((x) => x.classList.toggle('on', x === b));
  $('coins').value = b.dataset.n; total();
};
$('sendTop').onclick = async () => {
  const coins = Number($('coins').value), file = $('proof').files[0], out = $('topMsg');
  if (!Number.isInteger(coins) || coins < 1 || !file) return (out.textContent = 'Isi jumlah gold dan unggah bukti.');
  $('sendTop').disabled = true;
  out.textContent = 'Memindai bukti...';
  try {
    const { data } = await Tesseract.recognize(file, 'eng');
    const r = checkProof(data.text, coins * settings.coin_price, picked?.recipient || settings.dana_name);
    out.innerHTML = r.checks.map((c) => `<p>${c[1] ? '✅' : '❌'} ${c[0]}</p>`).join('') + (r.valid ? '' : `<details><summary>Teks yang terbaca</summary><pre style="white-space:pre-wrap">${esc(data.text)}</pre></details>`);
    if (r.valid) {
      const { error } = await sb.from('topups').insert({ coins, rupiah: coins * settings.coin_price, trx_id: r.trxId });
      out.insertAdjacentHTML('beforeend', `<p><b>${!error ? 'Terkirim. Saldo masuk setelah admin menyetujui.' : error.code === '23505' ? 'Bukti ini sudah pernah dipakai.' : esc(error.message)}</b></p>`);
      if (!error) $('proof').value = '';
      if (error?.code === '23505') {
        const { data: old } = await sb.from('topups').select('status').eq('trx_id', r.trxId).eq('user_id', account.id).limit(1);
        if (old?.length) out.insertAdjacentHTML('beforeend', `<p>Bukti ini sudah Anda kirim sebelumnya. Status: ${{ pending: 'menunggu admin', approved: 'disetujui', rejected: 'ditolak' }[old[0].status]}.</p>`);
      }
    }
  } catch (err) { out.textContent = 'Gagal: ' + err.message; }
  $('sendTop').disabled = false;
};
async function refresh() {
  const [s, b] = await Promise.all([sb.from('settings').select('*').single(), sb.rpc('my_balance')]);
  if (b.error) return alert('Jalankan dulu supabase/update-curse.sql');
  settings = s.data || {}; balance = b.data || 0;
  $('bal').textContent = balance.toLocaleString('id-ID');
}
async function loadData() {
  account = await me();
  if (!account) return location.replace('../dasboard_login_user/login.html');
  await refresh();
  const [v, o] = await Promise.all([
    sb.from('videos').select('*').order('id', { ascending: false }),
    sb.from('orders').select('video_id').eq('user_id', account.id).eq('status', 'approved'),
  ]);
  if (v.error) return alert('Gagal memuat video: ' + v.error.message);
  videos.length = 0;
  videos.push(...v.data.map((x) => ({
    id: x.id, title: esc(x.title), thumb: x.thumbnail, download: x.allow_download, desc: x.description, vip: x.is_vip, price: x.price, creator: 'Admin', duration: 'Video',
    unlocked: !x.is_vip || (o.data || []).some((r) => r.video_id === x.id),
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
loadData();
