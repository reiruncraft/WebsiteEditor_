// Export: menghasilkan satu file HTML final (struktur editor + CSS situs + CSS editor + CSS frame duplikat
// + app.js + runtime alur). Aset tetap di folder assets project; file disimpan ke My Project/<nama>/export/index.html.
import { RUNTIME_JS } from '../runtime/engine';

const SITE_FONTS =
  '<link rel="preconnect" href="https://fonts.googleapis.com">' +
  '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>' +
  '<link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600&family=Inter:wght@300;400;500&display=swap" rel="stylesheet">';

// Path aset di editor (/project-files/<nama>/assets/) -> relatif "assets/" (karena <base href="../"> di export)
const toRelative = (name: string, s: string) => {
  const prefix = '/project-files/' + encodeURIComponent(name) + '/assets/';
  return s.split(prefix).join('assets/');
};

// Salin aturan body[data-page="from"] ke body[data-page="to"] untuk frame duplikat
const copyPageRules = (css: string, from: string, to: string): string => {
  const re = new RegExp('body\\[data-page="' + from + '"\\][^{]*\\{[^}]*\\}', 'g');
  const matches = css.match(re) || [];
  return matches
    .map((r) => r.replace('data-page="' + from + '"', 'data-page="' + to + '"'))
    .join('\n');
};

export const buildExportHtml = (editor: any, name: string, siteCss: string): string => {
  const bodyHtml = toRelative(name, String(editor.getHtml()).replace(/<script[\s\S]*?<\/script>/gi, ''));
  const editorCss = toRelative(name, String(editor.getCss()));
  const siteRel = siteCss.replace(/url\((['"]?)(?!https?:|data:|\/)/g, 'url($1assets/');

  // Frame duplikat: aturan layer (latar, karakter) disalin dari frame asalnya
  const track = editor.getWrapper().find('.track')[0];
  const dupRules: string[] = [];
  if (track) {
    track.components().forEach((c: any) => {
      const a = c.getAttributes();
      const page = a['data-proto-page'];
      const src = a['data-proto-source'];
      if (a['data-proto-frame'] === 'true' && src !== undefined && page !== undefined && String(page) !== String(src)) {
        dupRules.push(copyPageRules(siteRel, String(src), String(page)));
      }
    });
  }

  const wrapper = editor.getWrapper().getAttributes() || {};
  const bodyAttrs: string[] = [];
  Object.keys(wrapper).forEach((k) => {
    if (k === 'id' || k.indexOf('data-gjs') === 0) return;
    bodyAttrs.push(k + '="' + String(wrapper[k]).replace(/"/g, '&quot;') + '"');
  });
  if (!wrapper['data-page']) bodyAttrs.push('data-page="0"');

  return (
    '<!doctype html><html lang="id"><head>' +
    '<meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">' +
    '<title>' + name.replace(/</g, '') + '</title>' +
    '<base href="../">' +
    SITE_FONTS +
    '<style>' + siteRel + '</style>' +
    '<style>' + editorCss + '\n' + dupRules.join('\n') + '</style>' +
    '</head><body ' + bodyAttrs.join(' ') + '>' +
    bodyHtml +
    '<script>window.__PROTO_LEGACY_OFF__ = true;</script>' +
    '<script src="assets/app.js"></script>' +
    '<script>' + RUNTIME_JS + '</script>' +
    '</body></html>'
  );
};

// Ambil CSS situs asli dari project lalu simpan hasil export
export const exportProject = async (editor: any): Promise<string> => {
  const name = (window as any).protoProject?.name || '';
  if (!name) throw new Error('Buka project dulu sebelum export.');
  const res = await fetch('/project-files/' + encodeURIComponent(name) + '/assets/style.css?v=' + Date.now());
  if (!res.ok) throw new Error('assets/style.css project tidak ditemukan (' + res.status + ')');
  const siteCss = (await res.text()).replace(/^\uFEFF/, '');
  const html = buildExportHtml(editor, name, siteCss);
  const save = await fetch('/api/project/export', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, html }),
  });
  const data = await save.json().catch(() => ({}));
  if (!save.ok) throw new Error(data.error || ('export gagal (' + save.status + ')'));
  return data.path as string;
};
