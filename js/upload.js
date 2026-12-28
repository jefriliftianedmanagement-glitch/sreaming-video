// Thumbnail + upload MP4 langsung ke Backblaze
let thumbData = null;
videoFile.insertAdjacentHTML('beforebegin', `
  <label class="block text-sm font-medium mb-1">Thumbnail (gambar)<input id="thumbFile" type="file" accept="image/*" class="block w-full text-xs mt-1"></label>
  <img id="thumbPreview" alt="" hidden style="width:220px;aspect-ratio:16/9;object-fit:cover;border-radius:12px;margin-bottom:10px">
  <label class="block text-sm font-medium mb-1">File video MP4<input id="mp4File" type="file" accept="video/mp4" class="block w-full text-xs mt-1 mb-2"></label>
  <p id="upStatus" class="text-xs mb-2"></p>`);
videoFile.placeholder = 'Terisi otomatis (atau ketik nama file yang sudah ada)';

// gambar diperkecil ke 480x270 agar database tidak cepat penuh
document.getElementById('thumbFile').onchange = async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  try {
    const img = await createImageBitmap(f);
    const c = document.createElement('canvas'); c.width = 480; c.height = 270;
    const s = Math.max(480 / img.width, 270 / img.height);
    c.getContext('2d').drawImage(img, (480 - img.width * s) / 2, (270 - img.height * s) / 2, img.width * s, img.height * s);
    thumbData = c.toDataURL('image/jpeg', 0.75);
    const p = document.getElementById('thumbPreview'); p.src = thumbData; p.hidden = false;
  } catch (err) { alert('Gambar tidak bisa dibaca. Pakai JPG atau PNG.'); }
};
document.getElementById('uploadForm').addEventListener('reset', () => {
  thumbData = null;
  document.getElementById('thumbPreview').hidden = true;
  document.getElementById('upStatus').textContent = '';
});

async function uploadVideo(file) {
  const out = document.getElementById('upStatus');
  const r = await fetch('/api/upload-url?name=' + encodeURIComponent(file.name), { headers: { Authorization: 'Bearer ' + (await me()).token } });
  const d = await r.json();
  if (!r.ok) throw new Error(d.error);
  await new Promise((ok, no) => {
    const x = new XMLHttpRequest();
    x.open('PUT', d.url);
    x.setRequestHeader('Content-Type', 'video/mp4');
    x.upload.onprogress = (e) => { out.textContent = 'Mengunggah ' + Math.round((e.loaded / e.total) * 100) + '% (jangan tutup halaman)'; };
    x.onload = () => (x.status === 200 ? ok() : no(new Error('Ditolak Backblaze (' + x.status + ')')));
    x.onerror = () => no(new Error('Gagal terhubung. Cek aturan CORS.'));
    x.send(file);
  });
  out.textContent = 'Upload selesai.';
  return d.key;
}
