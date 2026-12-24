const Comments = (() => {
  let dlg, videoId, me, replyTo = null, rows = [], counts = {};
  const q = (s) => dlg.querySelector(s);
  const ago = (t) => new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(t);

  function item(c, replies) {
    const name = c.profiles.nickname;
    const mine = me.role === 'admin' || c.user_id === me.id;
    return `<div class="c-item">
      <div class="c-head"><b>${esc(name)}</b>${c.profiles.role === 'admin' ? '<span class="c-badge">Admin</span>' : ''}<small>${ago(new Date(c.created_at))}</small></div>
      <p>${esc(c.body)}</p>
      <button data-up="${c.id}">▲ Setuju ${c.comment_likes.length || ''}</button>
      <button data-reply="${c.parent_id || c.id}" data-name="${esc(name)}">Balas</button>
      ${mine ? `<button data-del="${c.id}">Hapus</button>` : ''}
      ${replies.map((r) => item(r, [])).join('')}</div>`;
  }

  async function render() {
    const { data, error } = await sb.from('comments')
      .select('*, profiles!comments_user_id_fkey(nickname, role), comment_likes(user_id)')
      .eq('video_id', videoId).order('id');
    if (error) return alert('Gagal memuat komentar: ' + error.message);
    rows = data;
    counts[videoId] = rows.length;
    q('#cList').innerHTML = rows.filter((c) => !c.parent_id).reverse()
      .map((c) => item(c, rows.filter((r) => r.parent_id === c.id))).join('') || '<p class="c-empty">Belum ada komentar. Jadilah yang pertama.</p>';
    q('#cCount').textContent = rows.length;
  }

  function setReply(id, name) {
    replyTo = id;
    q('#cReply').hidden = !id;
    q('#cReply').textContent = id ? 'Membalas ' + name + ' (klik untuk batal)' : '';
  }

  function build() {
    document.head.insertAdjacentHTML('beforeend', `<style>
      #cDlg{width:min(94vw,480px);max-height:85vh;border:0;border-radius:16px;padding:16px;background:#fff;color:#0f172a;font-size:14px}
      #cDlg::backdrop{background:rgba(2,6,23,.65)}
      #cDlg input,#cDlg textarea{width:100%;border:1px solid #cbd5e1;border-radius:10px;padding:8px;margin:6px 0;background:#fff;color:#0f172a}
      #cDlg button{font-size:12px;color:#4f46e5;margin-right:12px}
      #cList{max-height:42vh;overflow:auto;overflow-wrap:anywhere}
      .c-item{border-left:3px solid #c7d2fe;padding:4px 0 4px 10px;margin:10px 0}
      .c-head{display:flex;gap:6px;align-items:center}.c-head small{color:#64748b}
      .c-badge{background:#4f46e5;color:#fff;border-radius:6px;padding:1px 7px;font-size:10px;font-weight:700}
      #cDlg #cSend{background:#4f46e5;color:#fff;border-radius:10px;padding:8px 18px}</style>`);
    document.body.insertAdjacentHTML('beforeend', `<dialog id="cDlg">
      <div style="display:flex;justify-content:space-between"><b>Diskusi (<span id="cCount"></span>)</b><button id="cClose">Tutup</button></div>
      <p id="cTitle"></p>
      <label id="cNickWrap">Nickname Anda<input id="cNick" maxlength="20"></label>
      <div id="cList"></div>
      <button id="cReply" hidden></button>
      <textarea id="cText" rows="2" maxlength="300" placeholder="Tulis komentar..."></textarea>
      <button id="cSend">Kirim</button></dialog>`);
    dlg = document.getElementById('cDlg');
    q('#cClose').onclick = () => dlg.close();
    q('#cReply').onclick = () => setReply(null);
    q('#cNick').onchange = async (e) => {
      const nickname = e.target.value.trim();
      const { error } = await sb.from('profiles').update({ nickname }).eq('id', me.id);
      if (error) { e.target.value = me.nickname; return alert('Nickname harus 1-20 huruf dan tidak boleh mengandung "admin".'); }
      me.nickname = nickname;
      render();
    };
    q('#cSend').onclick = async () => {
      const body = q('#cText').value.trim();
      if (!body) return;
      q('#cSend').disabled = true;
      const { error } = await sb.from('comments').insert({ video_id: videoId, parent_id: replyTo, body });
      q('#cSend').disabled = false;
      if (error) return alert('Gagal mengirim: ' + error.message);
      q('#cText').value = '';
      setReply(null);
      render();
    };
    q('#cList').onclick = async (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const { up, reply, del, name } = b.dataset;
      if (reply) { setReply(Number(reply), name); return q('#cText').focus(); }
      let res;
      if (del) {
        if (!confirm('Hapus komentar ini?')) return;
        res = await sb.from('comments').delete().eq('id', del);
        setReply(null);
      } else {
        const c = rows.find((x) => x.id === Number(up));
        const liked = c.comment_likes.some((l) => l.user_id === me.id);
        res = liked ? await sb.from('comment_likes').delete().eq('comment_id', up).eq('user_id', me.id)
          : await sb.from('comment_likes').insert({ comment_id: Number(up) });
      }
      if (res.error) alert(res.error.message);
      render();
    };
  }

  return {
    count: (id) => counts[id] || 0,
    async loadCounts() {
      const { data } = await sb.from('comments').select('video_id');
      counts = {};
      (data || []).forEach((c) => { counts[c.video_id] = (counts[c.video_id] || 0) + 1; });
    },
    async open(id, title, onClose) {
      if (!dlg) build();
      videoId = id; me = await window.me();
      if (!me) return alert('Silakan login ulang.');
      dlg.onclose = onClose;
      q('#cTitle').textContent = title;
      q('#cNickWrap').hidden = me.role === 'admin';
      q('#cNick').value = me.nickname;
      q('#cText').value = '';
      q('#cList').textContent = 'Memuat...';
      setReply(null);
      dlg.showModal();
      render();
    }
  };
})();
