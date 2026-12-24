// Penyimpanan lokal pengganti database (hanya untuk testing)
const Store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('sv_' + k)) ?? d; } catch (e) { return d; } },
  set(k, v) { localStorage.setItem('sv_' + k, JSON.stringify(v)); },
  _db() {
    return new Promise((ok, no) => {
      const r = indexedDB.open('sv_files', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('videos');
      r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
    });
  },
  async saveFile(id, blob) {
    const db = await this._db();
    return new Promise((ok, no) => {
      const t = db.transaction('videos', 'readwrite');
      t.objectStore('videos').put(blob, id);
      t.oncomplete = ok; t.onabort = t.onerror = () => no(t.error);
    });
  },
  async deleteFile(id) {
    const db = await this._db();
    return new Promise((ok, no) => {
      const t = db.transaction('videos', 'readwrite');
      t.objectStore('videos').delete(id);
      t.oncomplete = ok; t.onabort = t.onerror = () => no(t.error);
    });
  },
  async getFile(id) {
    const db = await this._db();
    return new Promise((ok, no) => {
      const r = db.transaction('videos').objectStore('videos').get(id);
      r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
    });
  }
};
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
