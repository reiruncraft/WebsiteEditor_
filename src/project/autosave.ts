// Autosave: setiap perubahan di editor disimpan ke folder project (target.html + assets/style.css).
// Undo/redo tidak disimpan; itu hanya riwayat di memori selama project terbuka.

const EVENTS = [
  'update',
  'component:update',
  'component:styleUpdate',
  'component:add',
  'component:remove',
];
const DELAY_MS = 700;

let timer: number | undefined;
let saving = false;
let pending = false;

const statusEl = (): HTMLElement => {
  let el = document.getElementById('pw-save');
  if (!el) {
    el = document.createElement('div');
    el.id = 'pw-save';
    el.style.cssText =
      'position:fixed;left:12px;bottom:12px;z-index:99998;font:12px Helvetica,Arial,sans-serif;' +
      'padding:6px 10px;border-radius:6px;background:#2f292b;color:#e6dfe8;border:1px solid #4a4245';
    document.body.appendChild(el);
  }
  return el;
};

const setStatus = (text: string, ok = true) => {
  const el = statusEl();
  el.textContent = text;
  el.style.color = ok ? '#e6dfe8' : '#ff8a8a';
};

// Path aset di editor (/project-files/<nama>/assets/) dikembalikan ke bentuk relatif di folder project
const toProjectPaths = (name: string, s: string, css: boolean) => {
  const prefix = '/project-files/' + encodeURIComponent(name) + '/assets/';
  return s.split(prefix).join(css ? '' : 'assets/');
};

// Atribut body (class dan data-*) ikut disimpan agar tampilan tidak berubah saat dibuka lagi
const bodyAttrsOf = (editor: any): Record<string, string> => {
  const attrs = editor.getWrapper().getAttributes() || {};
  const out: Record<string, string> = {};
  Object.keys(attrs).forEach((k) => {
    if (k === 'id' || k.indexOf('data-gjs') === 0) return;
    out[k] = String(attrs[k]);
  });
  return out;
};

const save = async (editor: any, name: string, keepalive = false) => {
  if (saving) { pending = true; return; }
  saving = true;
  try {
    const html = toProjectPaths(name, String(editor.getHtml()).replace(/<script[\s\S]*?<\/script>/gi, ''), false);
    const css = toProjectPaths(name, String(editor.getCss()), true);
    const res = await fetch('/api/project/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, html, editorCss: css, bodyAttrs: bodyAttrsOf(editor) }),
      keepalive,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || ('gagal (' + res.status + ')'));
    setStatus('Tersimpan ' + new Date().toLocaleTimeString('id-ID'));
  } catch (e: any) {
    setStatus('Gagal menyimpan: ' + e.message, false);
  } finally {
    saving = false;
    if (pending) {
      pending = false;
      save(editor, name);
    }
  }
};

const schedule = (editor: any, name: string) => {
  if (timer !== undefined) clearTimeout(timer);
  setStatus('Menyimpan...');
  timer = window.setTimeout(() => save(editor, name), DELAY_MS);
};

// Dipanggil setelah project selesai dimuat
export const setupAutosave = (editor: any, name: string) => {
  EVENTS.forEach((ev) => editor.on(ev, () => schedule(editor, name)));
  // Simpan terakhir saat halaman ditutup (keepalive agar permintaan tetap terkirim)
  window.addEventListener('pagehide', () => {
    if (timer !== undefined) {
      clearTimeout(timer);
      save(editor, name, true);
    }
  });
  setStatus('Tersimpan');
};
