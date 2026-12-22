// Media: blok "Upload Gambar / Video" di kategori Media.
// Blok di-drop ke kanvas -> pilih file -> file disalin ke folder assets project -> elemen <img> / <video> dipasang.
import type { Editor } from 'grapesjs';

const MARK = 'data-mdm-upload';
const IMG_EXT = ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg'];
const VID_EXT = ['.mp4', '.webm', '.mov'];

const extOf = (name: string) => {
  const i = name.lastIndexOf('.');
  return i >= 0 ? name.slice(i).toLowerCase() : '';
};

const projectName = (): string => (window as any).protoProject?.name || '';

// Alamat aset di editor (sama dengan yang dipakai saat memuat project)
const assetUrl = (name: string, file: string) =>
  '/project-files/' + encodeURIComponent(name) + '/assets/' + encodeURIComponent(file);

const pickFile = (accept: string): Promise<File | null> =>
  new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.addEventListener('change', () => resolve(input.files && input.files[0] ? input.files[0] : null));
    input.addEventListener('cancel', () => resolve(null));
    input.click();
  });

const upload = async (name: string, file: File): Promise<string> => {
  const url = '/api/project/upload?name=' + encodeURIComponent(name) + '&file=' + encodeURIComponent(file.name);
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': file.type || 'application/octet-stream' },
    body: file,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || ('upload gagal (' + res.status + ')'));
  return data.file as string;
};

// Ganti placeholder dengan elemen media yang sudah tersimpan di project
const handlePlaceholder = async (cmp: any) => {
  const name = projectName();
  if (!name) {
    alert('Buka atau buat project dulu sebelum mengunggah media.');
    return;
  }
  const accept = IMG_EXT.concat(VID_EXT).join(',');
  const file = await pickFile(accept);
  if (!file) return; // batal: placeholder tetap, bisa diklik ganda lagi

  const ext = extOf(file.name);
  if (!IMG_EXT.concat(VID_EXT).includes(ext)) {
    alert('Format tidak didukung: ' + (ext || file.name));
    return;
  }

  try {
    const saved = await upload(name, file);
    const src = assetUrl(name, saved);
    const html = VID_EXT.includes(extOf(saved))
      ? '<video src="' + src + '" autoplay muted loop playsinline controls style="max-width:100%"></video>'
      : '<img src="' + src + '" alt="" style="max-width:100%">';
    cmp.replaceWith(html);
  } catch (e: any) {
    alert('Gagal mengunggah: ' + (e && e.message ? e.message : e));
  }
};

export const setupMedia = (editor: Editor) => {
  const bm: any = editor.BlockManager;
  bm.add('mdm-media-upload', {
    label: 'Upload Gambar / Video',
    category: 'Media',
    content: '<div ' + MARK + '="1" style="width:100%;min-height:120px;border:1px dashed #804f7b;border-radius:10px;display:grid;place-items:center;color:#b9a5a6;font:13px Helvetica,Arial,sans-serif;">Klik ganda untuk pilih gambar atau video</div>',
  });

  // Saat blok di-drop, langsung buka pemilih file
  editor.on('component:add', (cmp: any) => {
    if (cmp.getAttributes && cmp.getAttributes()[MARK]) handlePlaceholder(cmp);
  });

  // Klik ganda pada placeholder: pilih file (cadangan jika pemilih tidak terbuka otomatis)
  editor.on('component:dblclick', (cmp: any) => {
    if (cmp.getAttributes && cmp.getAttributes()[MARK]) handlePlaceholder(cmp);
  });

  // Aset media yang dirujuk oleh elemen (img/video) di project, dalam bentuk teks encoded persis seperti di HTML
  const refsIn = (html: string): string[] => {
    const out: string[] = [];
    const re = /\/project-files\/[^/"'\s)]+\/assets\/[^"'\s)]+/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(html))) out.push(m[0]);
    return out;
  };

  // Elemen dihapus: pindahkan file yang tidak dirujuk lagi ke _trash
  editor.on('component:remove', (cmp: any) => {
    const removedRefs = refsIn(String(cmp.toHTML()));
    if (!removedRefs.length) return;
    const remaining = String(editor.getHtml());
    removedRefs.forEach((ref) => {
      if (remaining.includes(ref)) return; // masih dipakai elemen lain
      const seg = ref.split('/assets/');
      const name = decodeURIComponent(seg[0].replace('/project-files/', ''));
      const file = decodeURIComponent(seg[1]);
      fetch('/api/project/asset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, file, action: 'trash' }),
      }).catch(() => {});
    });
  });

  // Elemen ditambahkan kembali (Undo / duplikat): pulihkan file dari _trash bila ada
  editor.on('component:add', (cmp: any) => {
    const refs = refsIn(String(cmp.toHTML ? cmp.toHTML() : ''));
    refs.forEach((ref) => {
      const seg = ref.split('/assets/');
      const name = decodeURIComponent(seg[0].replace('/project-files/', ''));
      const file = decodeURIComponent(seg[1]);
      fetch('/api/project/asset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, file, action: 'restore' }),
      }).catch(() => {});
    });
  });
};

