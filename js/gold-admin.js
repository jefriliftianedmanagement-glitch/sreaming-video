// Paket gold: daftar disusun di Top Up Order, QR diisi di Saldo & QR-Code
(() => {
  const card = 'rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3';
  const inp = 'w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-3 text-sm';
  const btn = 'rounded-xl bg-amber-500 text-white font-semibold text-sm px-5 py-2.5';
  const $id = (id) => document.getElementById(id);
  $id('pending').parentElement.insertAdjacentHTML('beforebegin', `<div class="${card}"><h3 class="font-bold">Daftar Paket Gold</h3>
    <div id="gList" class="space-y-2"></div><button type="button" id="gAdd" class="text-sm font-semibold text-indigo-500">+ Tambah List Gold</button><br>
    <button type="button" id="gSaveList" class="${btn}">Save List</button></div>`);
  $id('tab-balance').insertAdjacentHTML('beforeend', `<div class="${card}"><h3 class="font-bold">QR per Paket Gold</h3>
    <p class="text-xs text-slate-500">Upload QR yang nominalnya sama persis dengan harga paket.</p><div id="gQr" class="grid gap-4 sm:grid-cols-2"></div></div>`);
  let items = [], price = 0, owner = '';

  const addRow = (p = {}) => $id('gList').insertAdjacentHTML('beforeend', `<div class="flex gap-2 items-center" data-id="${p.id || ''}">
    <input type="number" min="1" max="100000" value="${p.coins || ''}" ${p.id ? 'readonly' : ''} placeholder="Jumlah gold" class="${inp}">
    <button type="button" data-x class="text-rose-500 text-sm">Hapus</button></div>`);

  async function load() {
    const [p, s] = await Promise.all([sb.from('gold_products').select('*').order('coins'), sb.from('settings').select('coin_price, dana_name').single()]);
    if (p.error) return ($id('gQr').textContent = 'Jalankan supabase/update-gold-products.sql');
    items = p.data; price = s.data.coin_price; owner = s.data.dana_name;
    $id('gList').innerHTML = ''; items.forEach(addRow);
    $id('gQr').innerHTML = items.map((x) => {
      const total = x.coins * price, ok = x.qr_image && Number(x.qr_price) === total;
      return `<div class="rounded-xl border border-slate-200 dark:border-slate-700 p-3 space-y-2" data-id="${x.id}">
        <p class="font-bold">${COIN(20)} ${x.coins} gold • ${rupiah(total)}</p>
        <p class="text-xs ${ok ? 'text-emerald-600' : 'text-rose-500'}">${ok ? 'Tampil di toko' : x.qr_image ? 'Harga berubah: upload QR baru' : 'Belum ada QR'}</p>
        <img src="${esc(x.qr_image)}" alt="" ${x.qr_image ? '' : 'hidden'} class="w-40 h-40 object-contain bg-white rounded-lg mx-auto">
        <input type="file" accept="image/*" class="w-full text-xs">
        <input type="text" value="${esc(x.recipient || owner)}" placeholder="Nama penerima" class="${inp}">
        <button type="button" data-save class="${btn}">Save Gold</button></div>`;
    }).join('') || '<p class="text-sm">Belum ada paket. Buat dulu di Top Up Order.</p>';
  }

  async function readQr(file) {
    const img = await createImageBitmap(file);
    const s = Math.min(1, 900 / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = img.width * s; c.height = img.height * s;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
    const png = c.toDataURL('image/png');
    return png.length < 690000 ? png : c.toDataURL('image/jpeg', 0.92);
  }

  $id('gAdd').onclick = () => addRow();
  $id('gList').onclick = (e) => { if (e.target.matches('[data-x]')) e.target.parentElement.remove(); };
  $id('gSaveList').onclick = async () => {
    const rows = [...$id('gList').children].map((r) => ({ id: Number(r.dataset.id), coins: Number(r.querySelector('input').value) }));
    const coins = rows.map((r) => r.coins);
    if (coins.some((n) => !Number.isInteger(n) || n < 1 || n > 100000) || new Set(coins).size !== coins.length) return alert('Isi jumlah gold 1-100000 dan jangan ada yang sama.');
    const removed = items.filter((x) => !rows.some((r) => r.id === x.id)).map((x) => x.id);
    if (removed.length) {
      if (!confirm(`Hapus ${removed.length} paket beserta QR-nya?`)) return load();
      const r = await sb.from('gold_products').delete().in('id', removed);
      if (r.error) return alert(r.error.message);
    }
    const added = rows.filter((r) => !r.id).map((r) => ({ coins: r.coins }));
    if (added.length) {
      const r = await sb.from('gold_products').insert(added);
      if (r.error) return alert(r.error.message);
    }
    await load();
    alert('List disimpan. Lanjut isi QR di menu Saldo & QR-Code.');
  };
  $id('gQr').onclick = async (e) => {
    if (!e.target.matches('[data-save]')) return;
    const box = e.target.closest('[data-id]'), item = items.find((x) => x.id === Number(box.dataset.id));
    const file = box.querySelector('[type=file]').files[0], recipient = box.querySelector('[type=text]').value.trim();
    const stale = Number(item.qr_price) !== item.coins * price;
    if (!recipient) return alert('Isi nama penerima.');
    if (!file && (!item.qr_image || stale)) return alert('Upload QR dengan nominal ' + rupiah(item.coins * price) + ' dulu.');
    try {
      const patch = { recipient };
      if (file) Object.assign(patch, { qr_image: await readQr(file), qr_price: item.coins * price });
      const r = await sb.from('gold_products').update(patch).eq('id', item.id);
      if (r.error) throw r.error;
      await load();
      alert('Paket disimpan.');
    } catch (err) { alert('Gagal menyimpan: ' + err.message); }
  };
  ['topup', 'balance'].forEach((t) => document.querySelector(`[data-nav="${t}"]`).addEventListener('click', load));
  load();
})();
