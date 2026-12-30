// Menu Log Aktivitas (hanya baca)
async function loadAudit() {
  const out = document.getElementById('auditList');
  const { data, error } = await sb.from('admin_audit_logs').select('*').order('id', { ascending: false }).limit(100);
  if (error) return (out.textContent = 'Gagal: ' + error.message);
  out.innerHTML = data.map((r) => `<div class="py-3 border-t border-slate-200 dark:border-slate-700" style="overflow-wrap:anywhere">
    <p class="font-semibold">${esc(r.action)}</p><p class="text-xs text-slate-500">${new Date(r.created_at).toLocaleString('id-ID')} • IP ${esc(r.ip || '-')}</p>
    <p class="text-xs">${esc(r.detail)}</p></div>`).join('') || '<p>Belum ada catatan.</p>';
}
document.querySelector('[data-nav="audit"]').addEventListener('click', loadAudit);
