// Tampilan editor (adaptasi dari referensi): latar hitam, panel tetap di kanan, sekat dan judul bagian
// seperti referensi, lebar panel kanan bisa diatur, dan bisa diciutkan. Hanya tampilan editor;
// tidak masuk ke project maupun hasil export.
import type { Editor } from 'grapesjs';

const KEY_WIDTH = 'mdm-right-width';
const KEY_COLLAPSED = 'mdm-right-collapsed';
const MIN_PANEL = 240;    // lebar minimum panel kanan
const MAX_PANEL = 480;    // lebar maksimum panel kanan
const DEFAULT_PANEL = 300;
const SMALL_SCREEN = 760; // di bawah ini panel menjadi drawer

const CSS = `
.mdm-ui{--mdm-right:${DEFAULT_PANEL}px;--mdm-accent:#ff641d;--mdm-black:#000;--mdm-panel:#0f0f0f;--mdm-panel2:#161616;--mdm-line:#1f1f1f;--mdm-tile:#1c1c1c;--mdm-text:#f2f2f2;--mdm-muted:#8c8c8c}
.mdm-ui.gjs-editor{background:var(--mdm-black)!important;font-family:Inter,"Plus Jakarta Sans",Arial,sans-serif}
.mdm-ui .gjs-pn-panel{background:var(--mdm-panel)!important;border-color:var(--mdm-line)!important;box-shadow:none!important}
.mdm-ui .gjs-pn-options,.mdm-ui .gjs-pn-commands,.mdm-ui .gjs-pn-devices-c{height:46px!important;display:flex;align-items:center;background:#0a0a0a!important;border-bottom:1px solid var(--mdm-line)!important}
.mdm-ui .gjs-pn-btn{color:#8c8c8c!important;border-radius:7px!important;transition:background .15s,color .15s}
.mdm-ui .gjs-pn-btn:hover{background:#1d1d1d!important;color:#f0f0f0!important}
.mdm-ui .gjs-pn-active{color:var(--mdm-accent)!important;background:#2a1d17!important}
.mdm-ui .gjs-cv-canvas{position:absolute!important;top:46px!important;left:0!important;right:var(--mdm-right)!important;bottom:0!important;width:auto!important;height:auto!important;background:#080808!important}
.mdm-ui .gjs-pn-views{position:absolute!important;top:46px!important;right:0!important;left:auto!important;bottom:auto!important;width:var(--mdm-right)!important;height:44px!important;flex-direction:row!important;background:#0a0a0a!important;border-left:1px solid var(--mdm-line)!important;border-bottom:1px solid var(--mdm-line)!important;border-radius:0!important;padding:0 6px!important;z-index:12}
.mdm-ui .gjs-pn-views .gjs-pn-buttons{display:flex!important;align-items:center!important;justify-content:space-around!important;width:100%!important;height:100%!important;margin:0!important;gap:0!important}
.mdm-ui .gjs-pn-views .gjs-pn-btn{width:42px!important;height:40px!important;padding:0!important;display:grid!important;place-items:center!important;font-size:17px!important;border-radius:0!important;background:transparent!important;border-bottom:2px solid transparent!important}
.mdm-ui .gjs-pn-views .gjs-pn-active{color:#fff!important;background:transparent!important;border-bottom:2px solid var(--mdm-accent)!important}
.mdm-ui .gjs-pn-views-container{position:absolute!important;top:90px!important;right:0!important;left:auto!important;bottom:0!important;width:var(--mdm-right)!important;height:auto!important;background:var(--mdm-panel)!important;border-left:1px solid var(--mdm-line)!important;overflow:auto!important;z-index:11;scrollbar-width:thin;scrollbar-color:#2a2a2a transparent}
.mdm-ui .gjs-pn-views-container>div{color:var(--mdm-text)}
.mdm-ui.mdm-collapsed{--mdm-right:0px}
.mdm-ui.mdm-collapsed .gjs-pn-views-container,.mdm-ui.mdm-collapsed .gjs-pn-views{display:none!important}
.mdm-ui.mdm-collapsed .gjs-cv-canvas{right:0!important}
.mdm-resizer{position:absolute;top:46px;bottom:0;right:calc(var(--mdm-right) - 3px);width:7px;cursor:col-resize;z-index:14;background:transparent}
.mdm-resizer:hover,.mdm-resizer.on{background:linear-gradient(90deg,transparent 2px,var(--mdm-accent) 2px,var(--mdm-accent) 3px,transparent 3px)}
.mdm-ui.mdm-collapsed .mdm-resizer{display:none}
.mdm-toggle{width:34px;height:34px;display:grid;place-items:center;border-radius:7px;background:transparent;color:#8c8c8c;border:0;cursor:pointer;font-size:15px;margin-left:6px}
.mdm-toggle:hover{background:#1d1d1d;color:#eee}

/* Blocks (kategori dan tile) */
.mdm-ui .gjs-block-categories{padding:4px 0 18px}
.mdm-ui .gjs-block-category{border-bottom:1px solid var(--mdm-line)!important;padding-bottom:12px!important;margin-bottom:12px!important}
.mdm-ui .gjs-block-category:last-child{border-bottom:0!important}
.mdm-ui .gjs-block-category .gjs-title{background:transparent!important;color:#f0f0f0!important;font-size:13px!important;font-weight:600!important;padding:14px 16px 10px!important;border:0!important;display:flex!important;align-items:center!important;gap:8px!important}
.mdm-ui .gjs-block-category .gjs-title::before{content:"\\25BE";color:#8c8c8c;font-size:11px}
.mdm-ui .gjs-blocks-c{padding:0 16px!important;display:flex!important;flex-wrap:wrap!important;gap:8px!important}
.mdm-ui .gjs-block{width:calc(33.333% - 6px)!important;min-height:78px!important;margin:0!important;padding:10px 6px!important;border:1px solid #262626!important;border-radius:8px!important;background:var(--mdm-tile)!important;color:#c9c9c9!important;font-size:11px!important;line-height:1.25!important;transition:border-color .15s,background .15s}
.mdm-ui .gjs-block:hover{border-color:var(--mdm-accent)!important;background:#241913!important;color:#fff!important}
.mdm-ui .gjs-block svg{width:30px!important;height:30px!important;fill:#ddd!important}

/* Style Manager (sektor): judul, sekat, label */
.mdm-ui .gjs-sm-sector{border-bottom:1px solid var(--mdm-line)}
.mdm-ui .gjs-sm-sector .gjs-sm-title{background:transparent!important;color:#f0f0f0!important;font-size:13px!important;font-weight:600!important;padding:13px 16px!important;border:0!important}
.mdm-ui .gjs-sm-sector .gjs-sm-properties{padding:4px 16px 14px!important}
.mdm-ui .gjs-sm-property{padding:6px 0!important}
.mdm-ui .gjs-sm-label{color:#9a9a9a!important;font-size:11px!important}
.mdm-ui .gjs-field{background:#171717!important;border:1px solid #262626!important;border-radius:6px!important}
.mdm-ui .gjs-field input,.mdm-ui .gjs-field select{color:#eee!important;font-size:11px!important}
.mdm-ui .gjs-traits-label{color:#9a9a9a!important;font-size:11px!important}

/* Layar kecil: panel jadi drawer di kanan */
@media (max-width:${SMALL_SCREEN}px){
  .mdm-ui .gjs-cv-canvas{right:0!important}
  .mdm-ui .gjs-pn-views-container{box-shadow:-12px 0 32px rgba(0,0,0,.6)}
  .mdm-ui .gjs-pn-views{box-shadow:-12px 0 32px rgba(0,0,0,.6)}
}
@media (max-width:520px){
  .mdm-ui .gjs-pn-options .gjs-pn-btn{padding:6px!important}
}
`;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export const setupLayoutTheme = (editor: Editor) => {
  const root = editor.getContainer() as HTMLElement | null;
  if (!root) return;
  const shell = root.classList.contains('gjs-editor') ? root : (root.querySelector('.gjs-editor') as HTMLElement | null) || root;
  shell.classList.add('mdm-ui');

  if (!document.getElementById('mdm-ui-style')) {
    const s = document.createElement('style');
    s.id = 'mdm-ui-style';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  const small = () => window.matchMedia(`(max-width:${SMALL_SCREEN}px)`).matches;
  const stored = Number(localStorage.getItem(KEY_WIDTH));
  let panel = clamp(isNaN(stored) || !stored ? DEFAULT_PANEL : stored, MIN_PANEL, MAX_PANEL);

  const apply = () => {
    shell.style.setProperty('--mdm-right', (shell.classList.contains('mdm-collapsed') ? 0 : panel) + 'px');
  };
  const setCollapsed = (on: boolean) => {
    shell.classList.toggle('mdm-collapsed', on);
    localStorage.setItem(KEY_COLLAPSED, on ? '1' : '0');
    apply();
    editor.refresh();
  };

  const initCollapsed = localStorage.getItem(KEY_COLLAPSED);
  setCollapsed(initCollapsed === null ? small() : initCollapsed === '1');

  // Pegangan seret di tepi kiri panel kanan
  const handle = document.createElement('div');
  handle.className = 'mdm-resizer';
  handle.title = 'Tarik untuk mengubah lebar panel';
  shell.appendChild(handle);

  handle.addEventListener('pointerdown', (e) => {
    if (shell.classList.contains('mdm-collapsed')) return;
    e.preventDefault();
    handle.setPointerCapture(e.pointerId);
    handle.classList.add('on');
    const move = (ev: PointerEvent) => {
      // Panel di kanan: seret ke kiri = lebih lebar
      panel = clamp(panel - ev.movementX, MIN_PANEL, MAX_PANEL);
      apply();
    };
    const up = (ev: PointerEvent) => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', up);
      handle.removeEventListener('pointercancel', up);
      handle.classList.remove('on');
      try { handle.releasePointerCapture(ev.pointerId); } catch (err) { /* sudah dilepas */ }
      localStorage.setItem(KEY_WIDTH, String(panel));
      editor.refresh();
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', up);
    handle.addEventListener('pointercancel', up);
  });

  // Tombol buka/tutup panel di bar atas
  const options = shell.querySelector('.gjs-pn-options .gjs-pn-buttons') as HTMLElement | null;
  if (options) {
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'mdm-toggle';
    toggle.title = 'Buka / tutup panel';
    toggle.textContent = '\u2630';
    toggle.addEventListener('click', () => setCollapsed(!shell.classList.contains('mdm-collapsed')));
    options.appendChild(toggle);
  }

  window.addEventListener('resize', () => { apply(); editor.refresh(); });
  apply();
};
