import type { Editor } from 'grapesjs';
import { RUNTIME_JS } from './engine';

const SITE_FONTS =
  '<link rel="preconnect" href="https://fonts.googleapis.com">' +
  '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>' +
  '<link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600&family=Inter:wght@300;400;500&display=swap" rel="stylesheet">';

// app.js milik project: menjalankan perilaku situs asli (galeri, filter, footer, scroll, tombol animasi)
const appJsUrl = (): string => {
  const name = (window as any).protoProject?.name || '';
  return '/project-files/' + encodeURIComponent(name) + '/assets/app.js';
};

// Susun halaman lengkap seperti file hasil export. startIdx: frame yang ditampilkan saat dibuka.
const buildPage = (snap: { html: string; css: string }, siteCss: string, startIdx: number): string => {
  const base = new URL('./', window.location.href).href;
  const startScript =
    '<script>(function(){var i=' + Number(startIdx || 0) + ';if(!i)return;' +
    'var b=document.querySelector(".navi[data-go=\\"" + i + "\\"]");' +
    'if(!b)return;document.body.classList.add("noanim");b.click();' +
    'setTimeout(function(){document.body.classList.remove("noanim");},50);})();</script>';
  return (
    '<!doctype html><html lang="id"><head>' +
    '<meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">' +
    '<title>Preview</title>' +
    '<base href="' + base + '">' +
    SITE_FONTS +
    '<style id="pv-site-css">' + siteCss + '</style>' +
    '<style id="pv-editor-css">' + snap.css + '</style>' +
    '</head><body data-page="0">' +
    '<div id="pv-root">' + snap.html + '</div>' +
    '<script>window.__PROTO_PREVIEW__ = true;</script>' +
    // Navigasi data-go dari runtime dimatikan: navigasi situs ditangani app.js
    '<script>window.__PROTO_LEGACY_OFF__ = true;</script>' +
    '<script src="' + appJsUrl() + '"></script>' +
    '<script>' + RUNTIME_JS + '</script>' +
    startScript +
    '</body></html>'
  );
};

let previewWins: Window[] = [];
let siteCss = '';
let timer: number | undefined;

const snapshot = (editor: any) => ({
  html: String(editor.getHtml()).replace(/<script[\s\S]*?<\/script>/gi, ''),
  css: String(editor.getCss()),
});

const loadSiteCss = async () => {
  const name = (window as any).protoProject?.name || '';
  const base = '/project-files/' + encodeURIComponent(name) + '/assets/';
  const res = await fetch(base + 'style.css?v=' + Date.now());
  if (!res.ok) throw new Error('assets/style.css project tidak ditemukan (' + res.status + ')');
  // Path gambar di CSS dibuat absolut ke folder assets project
  siteCss = (await res.text()).replace(/url\((['"]?)(?!https?:|data:|\/)/g, 'url($1' + base);
};

// Frame yang sedang aktif di halaman preview (agar tetap sama setelah halaman ditulis ulang)
const activeIndexIn = (w: Window): number => {
  const slides = Array.from(w.document.querySelectorAll('.track > .slide'));
  const i = slides.findIndex((s) => s.classList.contains('active'));
  return i < 0 ? 0 : i;
};

// Tulis ulang semua tab Preview yang masih terbuka dengan kondisi editor terbaru
const refreshAll = (editor: any) => {
  previewWins = previewWins.filter((w) => !w.closed);
  if (!previewWins.length) return;
  const snap = snapshot(editor);
  previewWins.forEach((w) => {
    try {
      const idx = activeIndexIn(w);
      w.document.open();
      w.document.write(buildPage(snap, siteCss, idx));
      w.document.close();
    } catch (e) {
      // tab yang tidak bisa ditulis diabaikan; tab lain tetap diperbarui
    }
  });
};

// Gabungkan beberapa perubahan kecil menjadi satu pembaruan
const scheduleUpdate = (editor: any) => {
  if (!previewWins.length) return;
  if (timer !== undefined) clearTimeout(timer);
  timer = window.setTimeout(() => refreshAll(editor), 150);
};

// Tombol Preview: setiap klik membuka halaman preview baru (aman jika tab sebelumnya tertutup)
export const openPreviewTab = async (editor: any) => {
  // Dibuka langsung dari klik tombol agar tidak diblokir popup blocker
  const w = window.open('about:blank', '_blank');
  if (!w) {
    alert('Popup diblokir. Izinkan popup untuk localhost:8080 lalu klik Preview lagi.');
    return;
  }
  previewWins.push(w);
  w.document.write('<p style="font-family:sans-serif;padding:20px">Menyiapkan preview...</p>');
  try {
    await loadSiteCss();
    const snap = snapshot(editor);
    w.document.open();
    w.document.write(buildPage(snap, siteCss, 0));
    w.document.close();
  } catch (err: any) {
    w.document.open();
    w.document.write('<p style="font-family:sans-serif;padding:20px;color:#b91c1c">Gagal menyiapkan preview: ' + (err && err.message ? err.message : err) + '</p>');
    w.document.close();
  }
};

export default (editor: Editor) => {
  editor.Commands.add('open-preview-tab', {
    run(ed: any) {
      openPreviewTab(ed);
    },
    stop() {},
  });

  ['update', 'component:update', 'component:styleUpdate', 'component:add', 'component:remove']
    .forEach((ev) => editor.on(ev, () => scheduleUpdate(editor)));
};
