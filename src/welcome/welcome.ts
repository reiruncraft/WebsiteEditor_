// Layar awal: pilih Open Folder, Open My Project, atau Create New Project.
// Tahap 1: Open My Project dan Create New Project sudah berfungsi (lewat API lokal).
// Open Folder disiapkan sebagai tombol, dan akan diaktifkan di tahap berikutnya.

export type WelcomeChoice = { name: string };

const STYLE_ID = 'proto-welcome-style';

const injectStyle = () => {
  if (document.getElementById(STYLE_ID)) return;
  const s = document.createElement('style');
  s.id = STYLE_ID;
  s.textContent = `
    .pw-overlay{position:fixed;inset:0;z-index:100000;background:rgba(20,16,24,.78);display:flex;align-items:center;justify-content:center;font-family:Helvetica,Arial,sans-serif;color:#e6dfe8}
    .pw-panel{width:min(760px,92vw);background:#2f292b;border:1px solid #4a4245;border-radius:12px;padding:28px;box-shadow:0 20px 60px rgba(0,0,0,.5)}
    .pw-title{font-size:20px;font-weight:600;margin:0 0 4px}
    .pw-sub{font-size:13px;color:#b9a5a6;margin:0 0 22px}
    .pw-cards{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}
    .pw-card{background:#3d3235;border:1px solid #4a4245;border-radius:10px;padding:18px 14px;text-align:left;color:#e6dfe8;cursor:pointer;min-height:130px;display:flex;flex-direction:column;gap:8px}
    .pw-card:hover{border-color:#d97aa6}
    .pw-card:disabled{opacity:.45;cursor:not-allowed;border-color:#4a4245}
    .pw-card-title{font-size:14px;font-weight:600}
    .pw-card-desc{font-size:12px;color:#b9a5a6;line-height:1.4}
    .pw-list{display:flex;flex-direction:column;gap:6px;max-height:320px;overflow:auto;margin-bottom:14px}
    .pw-item{background:#3d3235;border:1px solid #4a4245;border-radius:8px;padding:10px 12px;color:#e6dfe8;text-align:left;cursor:pointer}
    .pw-item:hover{border-color:#d97aa6}
    .pw-input{width:100%;padding:10px 12px;border-radius:8px;border:1px solid #4a4245;background:#231f21;color:#e6dfe8;font:inherit;box-sizing:border-box;margin-bottom:12px}
    .pw-btn{padding:9px 16px;border-radius:8px;border:0;background:#d97aa6;color:#fff;cursor:pointer;font:inherit}
    .pw-btn.secondary{background:#4a4245}
    .pw-row{display:flex;gap:8px;justify-content:flex-end;margin-top:6px}
    .pw-error{color:#ff8a8a;font-size:12px;min-height:16px;margin:0 0 8px}
    .pw-muted{color:#b9a5a6;font-size:12px}
  `;
  document.head.appendChild(s);
};

const el = (tag: string, cls: string, text?: string): any => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
};

const api = async (url: string, body?: any) => {
  const res = await fetch(url, body === undefined
    ? undefined
    : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || ('Permintaan gagal (' + res.status + ')'));
  return data;
};

export const showWelcome = (): Promise<WelcomeChoice> =>
  new Promise((resolve) => {
    injectStyle();
    const overlay = el('div', 'pw-overlay');
    const panel = el('div', 'pw-panel');
    overlay.appendChild(panel);
    document.body.appendChild(overlay);

    const finish = (choice: WelcomeChoice) => {
      overlay.remove();
      resolve(choice);
    };

    const showHome = () => {
      panel.innerHTML = '';
      panel.appendChild(el('h2', 'pw-title', 'MotionDOM'));
      panel.appendChild(el('p', 'pw-sub', 'Pilih cara membuka pekerjaan Anda.'));

      const cards = el('div', 'pw-cards');

      const openFolder = el('button', 'pw-card');
      openFolder.appendChild(el('span', 'pw-card-title', 'Open Folder'));
      openFolder.appendChild(el('span', 'pw-card-desc', 'Pilih folder website. HTML, CSS, JS, dan assets dideteksi otomatis.'));
      openFolder.addEventListener('click', showOpenFolder);

      const openProject = el('button', 'pw-card');
      openProject.appendChild(el('span', 'pw-card-title', 'Open My Project'));
      openProject.appendChild(el('span', 'pw-card-desc', 'Lanjutkan project yang sudah pernah dikerjakan.'));
      openProject.addEventListener('click', showProjects);

      const createProject = el('button', 'pw-card');
      createProject.appendChild(el('span', 'pw-card-title', 'Create New Project'));
      createProject.appendChild(el('span', 'pw-card-desc', 'Buat project baru dengan frame kosong.'));
      createProject.addEventListener('click', showCreate);

      cards.appendChild(openFolder);
      cards.appendChild(openProject);
      cards.appendChild(createProject);
      panel.appendChild(cards);
    };

    // Open Folder: pilih folder, tampilkan hasil deteksi, lalu buat project
    const showOpenFolder = async () => {
      panel.innerHTML = '';
      panel.appendChild(el('h2', 'pw-title', 'Open Folder'));
      panel.appendChild(el('p', 'pw-sub', 'Pilih folder website. Sistem akan mendeteksi HTML, CSS, JS, dan assets secara otomatis.'));
      const info = el('p', 'pw-muted', 'Membuka pemilih folder...');
      panel.appendChild(info);
      const err = el('p', 'pw-error', '');
      panel.appendChild(err);
      const row = el('div', 'pw-row');
      back(row);
      panel.appendChild(row);

      try {
        const r = await api('/api/open-folder/pick', {});
        if (r.cancelled) { showHome(); return; }
        showSummary(r.path, r.summary);
      } catch (e: any) {
        info.textContent = '';
        err.textContent = e.message;
      }
    };

    const showSummary = (folder: string, s: any) => {
      panel.innerHTML = '';
      panel.appendChild(el('h2', 'pw-title', 'Hasil Deteksi'));
      panel.appendChild(el('p', 'pw-sub', folder));

      const list = el('div', 'pw-list');
      const line = (label: string, value: string) => list.appendChild(el('p', 'pw-muted', label + ': ' + value));
      line('HTML', s.htmlRel);
      line('CSS', s.css.length ? s.css.join(', ') + ' (digabung jadi assets/style.css)' : 'tidak ada (dibuat kosong)');
      line('JS', s.js.length ? s.js.join(', ') : 'tidak ada');
      line('Assets', s.assets.length ? s.assets.length + ' file' : 'tidak ada');
      if (s.inlineStyles) line('Inline style', s.inlineStyles + ' blok (dipindah ke style.css)');
      if (s.missing.length) line('Tidak ditemukan', s.missing.join(', '));
      panel.appendChild(list);

      const input: any = el('input', 'pw-input');
      input.type = 'text';
      input.value = s.suggestedName;
      input.placeholder = 'Nama project';
      panel.appendChild(input);

      const err = el('p', 'pw-error', '');
      panel.appendChild(err);

      const row = el('div', 'pw-row');
      back(row);
      const create = el('button', 'pw-btn', 'Buat Project');
      create.type = 'button';
      create.addEventListener('click', async () => {
        err.textContent = '';
        create.disabled = true;
        try {
          const r = await api('/api/open-folder/import', { path: folder, name: input.value });
          finish({ name: r.project });
        } catch (e: any) {
          err.textContent = e.message;
          create.disabled = false;
        }
      });
      row.appendChild(create);
      panel.appendChild(row);
    };

    const back = (row: any) => {
      const b = el('button', 'pw-btn secondary', 'Kembali');
      b.type = 'button';
      b.addEventListener('click', showHome);
      row.appendChild(b);
    };

    const showProjects = async () => {
      panel.innerHTML = '';
      panel.appendChild(el('h2', 'pw-title', 'Open My Project'));
      panel.appendChild(el('p', 'pw-sub', 'Pilih project yang ingin dilanjutkan.'));
      const list = el('div', 'pw-list');
      list.appendChild(el('p', 'pw-muted', 'Memuat daftar project...'));
      panel.appendChild(list);
      const err = el('p', 'pw-error', '');
      panel.appendChild(err);
      const row = el('div', 'pw-row');
      back(row);
      panel.appendChild(row);

      try {
        const { projects } = await api('/api/projects');
        list.innerHTML = '';
        if (!projects.length) {
          list.appendChild(el('p', 'pw-muted', 'Belum ada project. Buat project baru dulu.'));
          return;
        }
        projects.forEach((p: any) => {
          const item = el('button', 'pw-item', p.name);
          item.type = 'button';
          item.addEventListener('click', () => finish({ name: p.name }));
          list.appendChild(item);
        });
      } catch (e: any) {
        list.innerHTML = '';
        err.textContent = e.message;
      }
    };

    const showCreate = () => {
      panel.innerHTML = '';
      panel.appendChild(el('h2', 'pw-title', 'Create New Project'));
      panel.appendChild(el('p', 'pw-sub', 'Nama project akan dipakai sebagai nama folder di "My Project".'));
      const input: any = el('input', 'pw-input');
      input.placeholder = 'Nama project';
      input.type = 'text';
      panel.appendChild(input);
      const err = el('p', 'pw-error', '');
      panel.appendChild(err);

      const row = el('div', 'pw-row');
      back(row);
      const create = el('button', 'pw-btn', 'Buat Project');
      create.type = 'button';
      const submit = async () => {
        err.textContent = '';
        create.disabled = true;
        try {
          const { project } = await api('/api/projects/create', { name: input.value });
          finish({ name: project.name });
        } catch (e: any) {
          err.textContent = e.message;
          create.disabled = false;
        }
      };
      create.addEventListener('click', submit);
      input.addEventListener('keydown', (e: KeyboardEvent) => { if (e.key === 'Enter') submit(); });
      row.appendChild(create);
      panel.appendChild(row);
      setTimeout(() => input.focus(), 0);
    };

    showHome();
  });
