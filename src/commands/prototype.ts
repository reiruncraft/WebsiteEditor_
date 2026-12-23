import type { Editor } from 'grapesjs';
import { cmdPrototype } from './../consts';
import { exportProject } from '../export/export';

/**
 * Tab "Prototype".
 * - Daftar Frame + Duplicate Frame (section.slide di dalam .track).
 * - Form Interaction: perubahan ditampung dulu (draft), ditulis ke elemen setelah tombol Terapkan.
 */
const BASE_NAMES = ['Home', 'Profile', 'Gallery'];

const TRIGGERS = ['click', 'hover', 'delay'];
const ACTIONS = ['navigate-frame', 'open-overlay', 'close-overlay', 'scroll-to', 'external-url'];
const TRANSITIONS = ['instant', 'dissolve', 'slide-left', 'slide-right', 'slide-up', 'smart-camera', 'custom'];
const DEFAULT_EASING = 'cubic-bezier(.72,0,.18,1)';
const DEFAULT_DURATION = '1300';
const CUSTOM_PLACEHOLDER = '{\n  "pulseClasses": [],\n  "keyframes": [],\n  "rawCss": ""\n}';

const PROTO_ATTRS = [
  'data-proto-trigger',
  'data-proto-action',
  'data-proto-target',
  'data-proto-transition',
  'data-proto-duration',
  'data-proto-easing',
  'data-proto-delay',
  'data-proto-custom',
  'data-proto-hit',
];

export default (editor: Editor) => {
  const { Commands } = editor;
  let el: HTMLElement | null = null;
  let active = false;

  // Draft form Interaction untuk elemen yang sedang dipilih
  let draftCmp: any = null;
  let draft: Record<string, string> = {};
  let notice = '';
  let exportNotice = '';

  const getTrack = (): any => editor.getWrapper().find('.track')[0];

  const getFrames = (): any[] => {
    const track = getTrack();
    if (!track) return [];
    return track.components().filter(
      (c: any) => c.get('tagName') === 'section' && c.getClasses().includes('slide')
    );
  };

  // Tandai section yang sudah ada sebagai frame prototype (diberi id agar bisa jadi target)
  const ensureTagged = () => {
    getFrames().forEach((f: any, i: number) => {
      const a = f.getAttributes();
      if (a['data-proto-frame'] === 'true') return;
      f.addAttributes({
        'data-proto-frame': 'true',
        'data-proto-page': String(i),
        'data-proto-frame-name': BASE_NAMES[i] || `Frame ${i + 1}`,
        id: a.id || `proto-frame-${i}`,
      });
    });
  };

  // Atur lebar .track dan lebar tiap frame agar sesuai jumlah frame
  const updateTrackLayout = () => {
    const track = getTrack();
    const frames = getFrames();
    const n = frames.length;
    if (!track || n === 0) return;
    track.setStyle({ width: `${n * 100}%` });
    frames.forEach((f: any) => f.setStyle({ flex: `0 0 ${(100 / n).toFixed(4)}%` }));
  };

  const duplicateFrame = (src: any) => {
    const track = getTrack();
    const frames = getFrames();
    const idx = frames.indexOf(src);
    if (!track || idx < 0) return;

    const clone = src.clone();
    clone.removeClass('active');
    const srcName = src.getAttributes()['data-proto-frame-name'] || 'Frame';
    clone.addAttributes({
      'data-proto-frame': 'true',
      'data-proto-page': nextPage(frames),
      'data-proto-source': String(src.getAttributes()['data-proto-page'] ?? idx),
      'data-proto-frame-name': `${srcName} copy`,
      id: `proto-frame-${Date.now()}`,
    });

    // Sisipkan tepat setelah frame asal (posisi dihitung dari parent-nya)
    const parent = src.parent();
    parent.components().add(clone, { at: src.index() + 1 });
    updateTrackLayout();
    editor.select(clone);
  };

  // Nomor halaman unik untuk frame baru (tidak bentrok walau ada frame yang sudah dihapus)
  const nextPage = (frames: any[]): string =>
    String(Math.max(-1, ...frames.map((f) => Number(f.getAttributes()['data-proto-page'] ?? -1))) + 1);

  // Hapus frame: bersihkan interaksi yang menunjuk frame itu, lalu layout dihitung ulang
  const deleteFrame = (src: any) => {
    const frames = getFrames();
    const idx = frames.indexOf(src);
    if (idx < 0 || frames.length <= 1) return;
    const id = src.getAttributes().id || '';
    const name = src.getAttributes()['data-proto-frame-name'] || 'frame';
    if (!window.confirm('Hapus "' + name + '"? Isi frame ikut terhapus (bisa di-Undo).')) return;

    if (id) {
      editor.getWrapper().find('[data-proto-target]').forEach((c: any) => {
        if (c.getAttributes()['data-proto-target'] === id) c.removeAttributes(['data-proto-target']);
      });
    }
    src.remove();
    updateTrackLayout();
    const remaining = getFrames();
    const next = remaining[Math.min(idx, remaining.length - 1)];
    if (next) editor.select(next);
    setView(editor, Math.min(idx, remaining.length - 1));
    render();
  };

  const makeEl = (tag: string, cls: string, text?: string): any => {
    const n = document.createElement(tag);
    n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };

  const makeSelect = (options: { value: string; label: string }[], value: string, onChange: (v: string) => void) => {
    const s: any = makeEl('select', 'gjs-prototype-input');
    options.forEach((o) => {
      const opt = document.createElement('option');
      opt.value = o.value;
      opt.textContent = o.label;
      if (o.value === value) opt.selected = true;
      s.appendChild(opt);
    });
    s.addEventListener('change', () => onChange(s.value));
    return s;
  };

  const makeInput = (value: string, onChange: (v: string) => void, type = 'text') => {
    const i: any = makeEl('input', 'gjs-prototype-input');
    i.type = type;
    i.value = value;
    i.addEventListener('change', () => onChange(i.value));
    return i;
  };

  // Ambil atribut interaksi yang tersimpan pada elemen
  const savedOf = (cmp: any): Record<string, string> => {
    const a = cmp.getAttributes();
    const s: Record<string, string> = {};
    PROTO_ATTRS.forEach((k) => {
      if (a[k] !== undefined && a[k] !== '') s[k] = String(a[k]);
    });
    return s;
  };

  // Muat draft dari elemen saat pilihan berubah
  const loadDraft = (cmp: any) => {
    if (draftCmp === cmp) return;
    draftCmp = cmp;
    draft = savedOf(cmp);
    notice = '';
  };

  const isDirty = (cmp: any) => JSON.stringify(savedOf(cmp)) !== JSON.stringify(draft);

  // Tulis draft ke elemen (dipanggil dari tombol Terapkan)
  const applyDraft = (cmp: any): boolean => {
    if (draft['data-proto-transition'] === 'custom' && draft['data-proto-custom']) {
      try {
        JSON.parse(draft['data-proto-custom']);
      } catch (e: any) {
        notice = 'JSON custom tidak valid: ' + e.message;
        return false;
      }
    }

    const before = savedOf(cmp);
    const toRemove = PROTO_ATTRS.filter((k) => draft[k] === undefined);
    if (toRemove.length) cmp.removeAttributes(toRemove);

    const toSet: Record<string, string> = {};
    PROTO_ATTRS.forEach((k) => { if (draft[k] !== undefined) toSet[k] = draft[k]; });
    if (Object.keys(toSet).length) cmp.addAttributes(toSet);

    // Area klik sesuai teks: lebar mengikuti isi, bukan lebar blok penuh
    if (draft['data-proto-hit'] === 'fit') {
      cmp.addStyle({ width: 'fit-content', display: 'inline-block' });
    } else if (before['data-proto-hit'] === 'fit') {
      cmp.addStyle({ width: '', display: '' });
    }

    notice = 'Interaksi diterapkan.';
    return true;
  };

  // Form Interaction untuk elemen biasa (bukan frame)
  const renderInteraction = (parent: any, sel: any, frames: any[]) => {
    loadDraft(sel);
    parent.appendChild(makeEl('div', 'gjs-prototype-section', 'Interaction'));
    const box = makeEl('div', 'gjs-prototype-form');
    parent.appendChild(box);

    if (!draft['data-proto-trigger']) {
      const add = makeEl('button', 'gjs-prototype-btn', '+ Tambah interaksi');
      add.type = 'button';
      add.addEventListener('click', () => {
        draft = {
          'data-proto-trigger': 'click',
          'data-proto-action': 'navigate-frame',
          'data-proto-target': frames[0] ? frames[0].getAttributes().id || '' : '',
          'data-proto-transition': 'instant',
          'data-proto-duration': DEFAULT_DURATION,
          'data-proto-easing': DEFAULT_EASING,
          'data-proto-delay': '0',
        };
        notice = '';
        render();
      });
      box.appendChild(add);
      if (notice) box.appendChild(makeEl('p', 'gjs-prototype-error', notice));
      return;
    }

    const row = (label: string, control: any) => {
      const r = makeEl('label', 'gjs-prototype-row');
      r.appendChild(makeEl('span', 'gjs-prototype-label', label));
      r.appendChild(control);
      box.appendChild(r);
    };
    const val = (k: string, fallback: string) => (draft[k] !== undefined ? draft[k] : fallback);
    const set = (k: string, v: string) => { draft[k] = v; };

    const action = val('data-proto-action', 'navigate-frame');
    const transition = val('data-proto-transition', 'instant');

    row('Trigger', makeSelect(
      TRIGGERS.map((v) => ({ value: v, label: v })),
      val('data-proto-trigger', 'click'),
      (v) => set('data-proto-trigger', v)
    ));

    row('Action', makeSelect(
      ACTIONS.map((v) => ({ value: v, label: v })),
      action,
      (v) => { set('data-proto-action', v); render(); }
    ));

    if (action === 'navigate-frame') {
      const frameOpts = frames.map((f: any) => ({
        value: f.getAttributes().id || '',
        label: f.getAttributes()['data-proto-frame-name'] || 'Frame',
      }));
      row('Destination', makeSelect(frameOpts, val('data-proto-target', ''), (v) => set('data-proto-target', v)));
    } else {
      row('Target', makeInput(val('data-proto-target', ''), (v) => set('data-proto-target', v)));
    }

    row('Transition', makeSelect(
      TRANSITIONS.map((v) => ({ value: v, label: v })),
      transition,
      (v) => { set('data-proto-transition', v); render(); }
    ));

    row('Duration (ms)', makeInput(val('data-proto-duration', DEFAULT_DURATION), (v) => set('data-proto-duration', v), 'number'));
    row('Easing', makeInput(val('data-proto-easing', DEFAULT_EASING), (v) => set('data-proto-easing', v)));
    row('Delay (ms)', makeInput(val('data-proto-delay', '0'), (v) => set('data-proto-delay', v), 'number'));

    if (transition === 'custom') {
      const err = makeEl('p', 'gjs-prototype-error', '');
      const area: any = makeEl('textarea', 'gjs-prototype-input gjs-prototype-json');
      area.value = val('data-proto-custom', CUSTOM_PLACEHOLDER);
      area.rows = 6;
      area.addEventListener('change', () => {
        set('data-proto-custom', area.value);
        try { JSON.parse(area.value); err.textContent = ''; } catch (e: any) { err.textContent = 'JSON tidak valid: ' + e.message; }
      });
      box.appendChild(makeEl('div', 'gjs-prototype-label', 'Custom (JSON)'));
      box.appendChild(area);
      box.appendChild(err);
    }

    // Opsi area klik
    const cb: any = makeEl('input', '');
    cb.type = 'checkbox';
    cb.checked = draft['data-proto-hit'] === 'fit';
    cb.addEventListener('change', () => {
      if (cb.checked) set('data-proto-hit', 'fit');
      else delete draft['data-proto-hit'];
    });
    const check = makeEl('label', 'gjs-prototype-check');
    check.appendChild(cb);
    check.appendChild(makeEl('span', '', 'Area klik sesuai teks (lebar pas)'));
    box.appendChild(check);

    if (isDirty(sel)) box.appendChild(makeEl('p', 'gjs-prototype-dirty', 'Ada perubahan yang belum diterapkan.'));

    // Tombol konfirmasi
    const actions = makeEl('div', 'gjs-prototype-actions');
    const apply = makeEl('button', 'gjs-prototype-btn', 'Terapkan');
    apply.type = 'button';
    apply.addEventListener('click', () => { applyDraft(sel); render(); });
    const cancel = makeEl('button', 'gjs-prototype-btn gjs-prototype-secondary', 'Batal');
    cancel.type = 'button';
    cancel.addEventListener('click', () => {
      draftCmp = null;
      loadDraft(sel);
      notice = 'Perubahan dibatalkan.';
      render();
    });
    actions.appendChild(cancel);
    actions.appendChild(apply);
    box.appendChild(actions);

    const del = makeEl('button', 'gjs-prototype-btn gjs-prototype-danger', 'Hapus interaksi');
    del.type = 'button';
    del.addEventListener('click', () => {
      draft = {};
      applyDraft(sel);
      notice = 'Interaksi dihapus.';
      render();
    });
    box.appendChild(del);

    if (notice) box.appendChild(makeEl('p', 'gjs-prototype-hint', notice));
  };

  const STYLE_ID = 'gjs-prototype-style';
  const injectStyle = () => {
    if (document.getElementById(STYLE_ID)) return;
    const s = document.createElement('style');
    s.id = STYLE_ID;
    s.textContent = `
      .gjs-prototype-panel{padding:12px;color:#e6dfe8;font-size:12px;font-family:Helvetica,Arial,sans-serif}
      .gjs-prototype-header{font-size:13px;font-weight:600;margin-bottom:10px}
      .gjs-prototype-section{font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:#b9a5a6;margin:12px 0 6px}
      .gjs-prototype-list{display:flex;flex-direction:column;gap:4px}
      .gjs-prototype-item{display:flex;justify-content:space-between;align-items:center;width:100%;padding:7px 10px;border-radius:6px;background:#2f292b;color:#e6dfe8;border:1px solid transparent;cursor:pointer;text-align:left}
      .gjs-prototype-item:hover{border-color:#804f7b}
      .gjs-prototype-item.on{border-color:#d97aa6;background:#3d3235}
      .gjs-prototype-item-page{color:#b9a5a6;font-size:11px}
      .gjs-prototype-btn{margin-top:10px;width:100%;padding:8px 10px;border-radius:6px;background:#d97aa6;color:#fff;border:0;cursor:pointer}
      .gjs-prototype-btn:disabled{background:#4a4245;color:#8a8286;cursor:not-allowed}
      .gjs-prototype-secondary{background:#4a4245}
      .gjs-prototype-danger{background:#5a3a44}
      .gjs-prototype-actions{display:flex;gap:6px;margin-top:10px}
      .gjs-prototype-actions .gjs-prototype-btn{margin-top:0;flex:1}
      .gjs-prototype-hint{margin:8px 0 0;color:#b9a5a6}
      .gjs-prototype-dirty{margin:6px 0 0;color:#f4c27a;font-size:11px}
      .gjs-prototype-form{display:flex;flex-direction:column;gap:8px}
      .gjs-prototype-row{display:flex;flex-direction:column;gap:3px}
      .gjs-prototype-check{display:flex;align-items:center;gap:6px;color:#e6dfe8;cursor:pointer}
      .gjs-prototype-label{color:#b9a5a6;font-size:11px}
      .gjs-prototype-input{width:100%;padding:6px 8px;border-radius:5px;border:1px solid #4a4245;background:#231f21;color:#e6dfe8;font:inherit;box-sizing:border-box}
      .gjs-prototype-json{font-family:monospace;font-size:11px;resize:vertical}
      .gjs-prototype-error{margin:0;color:#ff8a8a;font-size:11px}
    `;
    document.head.appendChild(s);
  };

  const getEl = () => {
    injectStyle();
    if (!el) {
      el = document.createElement('div');
      el.className = 'gjs-prototype-panel';
    }
    return el;
  };

  // Tampilan kanvas: hanya satu frame yang tampil. Pindah frame = pindah posisi "active"
  // (data-page di body kanvas, kelas active pada slide, dan posisi track).
  // Hanya di editor: CSS dan kelas di kanvas bersifat sementara, tidak masuk ke model atau ekspor.
  // Tile galeri editor: 5 panel x 9 slot, sama dengan yang dibuat app.js (tampilan saja)
  const PLAY_SVG = '<svg viewBox="0 0 24 24"><path d="M9 7.5v9l7.5-4.5z"/></svg>';
  const buildGridPreview = (cdoc: Document, grid: HTMLElement) => {
    ['all', 'anim', 'stream', 'music', 'web'].forEach((c) => {
      const p = cdoc.createElement('div');
      p.className = 'panel' + (c === 'all' ? ' on' : '');
      p.setAttribute('data-panel', c);
      for (let k = 0; k < 9; k++) {
        const s = cdoc.createElement('div');
        s.className = 'slot';
        s.innerHTML = '<div class="gif"></div><span class="shade"></span><span class="logo">' + PLAY_SVG + '</span>';
        p.appendChild(s);
      }
      grid.appendChild(p);
    });
  };

  const VIEW_ID = 'pv-editor-view';
  let viewIdx = 0;
  const setView = (ed: any, idx: number) => {
    const cdoc = ed.Canvas.getDocument();
    const frames = getFrames();
    if (!cdoc || !frames.length) return;
    const i = Math.max(0, Math.min(frames.length - 1, idx));
    viewIdx = i;

    let st = cdoc.getElementById(VIEW_ID) as HTMLStyleElement | null;
    if (!st) {
      st = cdoc.createElement('style') as HTMLStyleElement;
      st.id = VIEW_ID;
      cdoc.head.appendChild(st);
    }
    const n = frames.length;
    (st as HTMLStyleElement).textContent =
      '.track{transform:translateX(-' + ((i * 100) / n).toFixed(4) + '%)!important;transition:none!important}';

    const page = frames[i].getAttributes()['data-proto-page'] || String(i);
    cdoc.body.setAttribute('data-page', String(page));
    cdoc.querySelectorAll('.track > .slide').forEach((s: any, k: number) => s.classList.toggle('active', k === i));
    // Navigasi atas ikut pindah, sama seperti di Preview
    cdoc.querySelectorAll('.navi').forEach((b: any) => b.classList.toggle('on', b.getAttribute('data-go') === String(page)));
    // Galeri: tile dibuat seperti app.js (hanya di kanvas editor, tidak masuk ke model)
    const grid = cdoc.getElementById('grid');
    if (grid && !grid.querySelector('.panel')) buildGridPreview(cdoc, grid);
  };

  // Indeks frame yang memuat komponen (atau -1 jika bukan bagian frame)
  const frameIndexOf = (cmp: any): number => {
    const frames = getFrames();
    let c = cmp;
    while (c) {
      const k = frames.indexOf(c);
      if (k >= 0) return k;
      c = c.parent ? c.parent() : null;
    }
    return -1;
  };

  const render = () => {
    if (!el) return;
    ensureTagged();

    const frames = getFrames();
    const sel: any = editor.getSelected();
    const selIsFrame = !!sel && frames.includes(sel);
    const selIsElement = !!sel && !selIsFrame && sel !== editor.getWrapper() && sel !== getTrack();

    el.innerHTML = '';
    el.appendChild(makeEl('div', 'gjs-prototype-header', 'Prototype'));

    el.appendChild(makeEl('div', 'gjs-prototype-section', `Frames (${frames.length})`));
    const list = makeEl('div', 'gjs-prototype-list');
    frames.forEach((f: any, i: number) => {
      const attrs = f.getAttributes();
      const item = makeEl('button', 'gjs-prototype-item' + (f === sel ? ' on' : ''));
      item.type = 'button';
      item.appendChild(makeEl('span', 'gjs-prototype-item-name', attrs['data-proto-frame-name'] || `Frame ${i + 1}`));
      item.appendChild(makeEl('span', 'gjs-prototype-item-page', 'page ' + (f.getAttributes()['data-proto-page'] ?? i)));
      item.addEventListener('click', () => editor.select(f));
      list.appendChild(item);
    });
    el.appendChild(list);

    const dup = makeEl('button', 'gjs-prototype-btn', 'Duplicate Frame');
    dup.type = 'button';
    dup.disabled = !selIsFrame;
    dup.title = selIsFrame ? 'Duplikat frame yang dipilih' : 'Pilih satu frame dulu';
    dup.addEventListener('click', () => { if (selIsFrame) duplicateFrame(sel); });
    el.appendChild(dup);

    const del = makeEl('button', 'gjs-prototype-btn gjs-prototype-danger', 'Hapus Frame');
    del.type = 'button';
    del.disabled = !selIsFrame || frames.length <= 1;
    del.title = frames.length <= 1 ? 'Frame terakhir tidak bisa dihapus' : (selIsFrame ? 'Hapus frame yang dipilih' : 'Pilih satu frame dulu');
    del.addEventListener('click', () => { if (selIsFrame) deleteFrame(sel); });
    el.appendChild(del);

    const exp = makeEl('button', 'gjs-prototype-btn gjs-prototype-secondary', 'Export HTML');
    exp.type = 'button';
    exp.title = 'Simpan satu file HTML final ke My Project/<nama>/export/index.html';
    exp.addEventListener('click', async () => {
      exp.disabled = true;
      exportNotice = 'Mengekspor...';
      render();
      try {
        const p = await exportProject(editor);
        exportNotice = 'Tersimpan: ' + p;
      } catch (e: any) {
        exportNotice = 'Gagal export: ' + (e && e.message ? e.message : e);
      }
      render();
    });
    el.appendChild(exp);
    if (exportNotice) el.appendChild(makeEl('p', 'gjs-prototype-hint', exportNotice));

    if (selIsElement) {
      renderInteraction(el, sel, frames);
    } else if (!selIsFrame) {
      el.appendChild(makeEl('p', 'gjs-prototype-hint', 'Pilih tombol atau elemen di kanvas untuk mengatur interaksi.'));
    }
  };

  // Perbarui panel saat pilihan atau isi kanvas berubah (hanya ketika panel terbuka)
  const refresh = () => { if (active) render(); };
  editor.on('component:selected', refresh);
  editor.on('component:deselected', refresh);
  editor.on('component:add', refresh);
  editor.on('component:remove', refresh);

  // Memilih frame (dari daftar atau kanvas) atau komponen di dalam frame: kanvas pindah ke frame itu
  editor.on('component:selected', (cmp: any) => {
    const i = frameIndexOf(cmp);
    if (i >= 0) setView(editor, i);
  });

  Commands.add(cmdPrototype, {
    run(ed: Editor) {
      active = true;
      const views = ed.Panels.getPanel('views-container');
      views?.set('appendContent', getEl()).trigger('change:appendContent');
      setView(ed, viewIdx);
      render();
    },
    stop(ed: Editor) {
      active = false;
      const views = ed.Panels.getPanel('views-container');
      views?.set('appendContent', '').trigger('change:appendContent');
    },
  });
};
