// Validasi bukti transfer (OCR). Bukan verifikasi uang masuk yang sebenarnya.
const MONTHS = { jan:0, feb:1, mar:2, apr:3, mei:4, may:4, jun:5, jul:6, agu:7, agt:7, aug:7, sep:8, okt:9, oct:9, nov:10, des:11, dec:11 };
const clean = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

function checkProof(text, price, name, now = new Date()) {
  const amounts = [...text.matchAll(/r\s?p\s*\.?\s*(\d[\d.,]*)/gi)]
    .map((m) => Number(m[1].replace(/[.,]00$/, '').replace(/\D/g, '')));
  const dates = [];
  for (const m of text.matchAll(/(\d{1,2})\s+([a-z]{3})[a-z]*\s+(20\d\d)/gi)) {
    const mo = MONTHS[m[2].toLowerCase()];
    if (mo !== undefined) dates.push(new Date(+m[3], mo, +m[1]));
  }
  for (const m of text.matchAll(/(\d{1,2})[\/-](\d{1,2})[\/-](20\d\d)/g)) dates.push(new Date(+m[3], m[2] - 1, +m[1]));
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  // sidik jari transaksi: tanggal + jam + nominal + semua nomor yang terbaca
  const time = text.match(/20\d\d\D{0,8}?([01]?\d|2[0-3])\s?[:.]\s?([0-5]\d)(?:[:.]([0-5]\d))?/) || text.match(/\b([01]?\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?\b/);
  const nums = [...new Set(text.match(/\d{6,}/g) || [])].sort();
  const d0 = dates[0];
  const trxId = d0 && time
    ? [d0.getFullYear(), d0.getMonth() + 1, d0.getDate(), +time[1], time[2], time[3] || '', price, ...nums].join('-')
    : null;
  const checks = [
    ['Status transaksi berhasil', /berhasil|sukses/i.test(text)],
    ['Aplikasi DANA', /dana/i.test(text)],
    ['Nominal sesuai harga', amounts.includes(price)],
    ['Nama penerima sesuai', !!name && clean(text).includes(clean(name))],
    ['Tanggal hari ini / kemarin', dates.some((d) => { const diff = Math.round((today - d) / 864e5); return diff >= 0 && diff <= 1; })],
    ['Waktu transaksi terbaca', !!time],
  ];
  return { checks, trxId, valid: checks.every((c) => c[1]) };
}

