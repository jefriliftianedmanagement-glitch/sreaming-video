const COIN = (s = 16) => `<img src="../assets/image/coin-gold.svg" alt="gold" style="width:${s}px;height:${s}px;display:inline-block;vertical-align:middle">`;
const curse = (n) => Number(n).toLocaleString('id-ID') + ' gold';
const rupiah = (n) => 'Rp ' + Number(n).toLocaleString('id-ID');
document.head.insertAdjacentHTML('beforeend', `<style>
.cz{width:min(94vw,420px);max-height:88vh;border:1px solid #f5b423;border-radius:20px;padding:18px;color:#fff;font-size:13px;background:linear-gradient(160deg,#3a2600,#120d02 70%)}
.cz::backdrop{background:rgba(5,0,15,.75)}
.cz input{width:100%;margin:6px 0;padding:9px;border-radius:10px;border:1px solid #b7791f;background:#fff;color:#111}
.cz .gold{background:linear-gradient(90deg,#fde68a,#f59e0b);color:#3b1700;font-weight:800;border-radius:12px;padding:9px 14px;margin:4px 4px 4px 0}
.cz-pack{display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin:10px 0}
.cz-pack button{border:1px solid #b7791f;border-radius:14px;padding:10px;background:#ffffff10}
.cz-pack button.on{border-color:#fbbf24;box-shadow:0 0 14px #f59e0b88}
.flat{display:inline-flex;gap:5px;align-items:center;white-space:nowrap;background:none;border:0;padding:6px 0;color:#d97706;font-size:14px;font-weight:800}
.cz-pill{display:inline-flex;gap:5px;align-items:center;background:#3a2600;color:#fde68a;border:1px solid #f59e0b;border-radius:99px;padding:4px 10px;font-size:12px;font-weight:800}
</style>`);
