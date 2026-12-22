// Konfigurasi tambahan untuk grapesjs-cli (dibaca otomatis saat `npm start` / `npm run build`).
// - Melayani file statis dari root proyek (src, dan dev page).
// - API lokal untuk project di folder "My Project":
//   GET  /api/projects                 daftar project
//   POST /api/projects/create          buat project baru (frame kosong)
//   GET  /api/project/load?name=...    isi target.html dan assets/style.css
// - Melayani aset project di /project-files/<nama>/<path>
const path = require('path');
const fs = require('fs');

const ROOT = path.resolve(__dirname);
const PROJECTS_DIR = path.join(ROOT, 'My Project');
const TARGET = 'target.html';

// Format media yang boleh diunggah ke project
const ALLOWED_MEDIA = ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.mp4', '.webm', '.mov'];

const EMPTY_HTML = '<main class="track" id="track"><section class="slide s0 active"></section></main>';
const EMPTY_CSS = [
  'body{margin:0;font-family:Helvetica,Arial,sans-serif}',
  '.track{display:flex;width:100%;min-height:100vh;position:relative}',
  '.slide{flex:0 0 100%;min-height:100vh;position:relative}',
].join('\n');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.webm': 'video/webm',
  '.mov': 'video/quicktime', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf',
};

const readBody = (req) =>
  new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => { data += chunk; });
    req.on('end', () => {
      try { resolve(data ? JSON.parse(data) : {}); } catch (e) { reject(e); }
    });
    req.on('error', reject);
  });

const sendJson = (res, status, obj) => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(obj));
};

// Nama folder aman di Windows
const safeName = (s) => String(s || '').replace(/[<>:"/\\|?*\x00-\x1f]/g, '').trim().slice(0, 80);

// Path di dalam folder project saja (mencegah ../)
const projectPath = (name, rel) => {
  const dir = path.resolve(PROJECTS_DIR, safeName(name));
  const file = path.resolve(dir, rel || '');
  if (!file.startsWith(dir + path.sep) && file !== dir) return null;
  return file;
};

const listProjects = () => {
  if (!fs.existsSync(PROJECTS_DIR)) return [];
  return fs.readdirSync(PROJECTS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => {
      let meta = {};
      try { meta = JSON.parse(fs.readFileSync(path.join(PROJECTS_DIR, d.name, 'project.json'), 'utf8')); } catch (e) {}
      return { name: d.name, created: meta.created || null };
    })
    .sort((a, b) => (a.name > b.name ? 1 : -1));
};

const createProject = (name) => {
  const dir = path.join(PROJECTS_DIR, name);
  fs.mkdirSync(path.join(dir, 'assets'), { recursive: true });
  const meta = { name, created: new Date().toISOString() };
  fs.writeFileSync(path.join(dir, 'project.json'), JSON.stringify(meta, null, 2));
  fs.writeFileSync(path.join(dir, TARGET), EMPTY_HTML);
  fs.writeFileSync(path.join(dir, 'assets', 'style.css'), EMPTY_CSS);
  return meta;
};

const readIfExists = (file) => (file && fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '');

// Tulis ke file sementara dulu, lalu ganti file asli (agar tidak rusak jika listrik mati di tengah)
const writeAtomic = (file, content) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, content, 'utf8');
  fs.renameSync(tmp, file);
};

module.exports = (opts = {}) => {
  const config = opts.config || {};
  config.devServer = {
    ...(config.devServer || {}),
    static: [{ directory: ROOT, watch: false }],
    setupMiddlewares: (middlewares, devServer) => {
      const app = devServer.app;

      app.get('/api/projects', (req, res) => {
        sendJson(res, 200, { projects: listProjects() });
      });

      app.post('/api/projects/create', async (req, res) => {
        try {
          const body = await readBody(req);
          const name = safeName(body.name);
          if (!name) return sendJson(res, 400, { error: 'Nama project tidak boleh kosong.' });
          if (fs.existsSync(path.join(PROJECTS_DIR, name))) {
            return sendJson(res, 409, { error: 'Nama project sudah ada.' });
          }
          sendJson(res, 200, { project: createProject(name) });
        } catch (e) {
          sendJson(res, 500, { error: String(e && e.message ? e.message : e) });
        }
      });

      app.get('/api/project/load', (req, res) => {
        const url = new URL(req.url, 'http://localhost');
        const name = safeName(url.searchParams.get('name'));
        const dir = projectPath(name, '');
        if (!name || !dir || !fs.existsSync(dir)) {
          return sendJson(res, 404, { error: 'Project tidak ditemukan.' });
        }
        let meta = {};
        try { meta = JSON.parse(fs.readFileSync(projectPath(name, 'project.json'), 'utf8')); } catch (e) {}
        sendJson(res, 200, {
          name,
          html: readIfExists(projectPath(name, TARGET)),
          css: readIfExists(projectPath(name, path.join('assets', 'style.css'))),
          bodyAttrs: meta.bodyAttrs || {},
        });
      });

      // Simpan hasil edit ke folder project (atomic: tulis file sementara lalu ganti)
      app.post('/api/project/save', async (req, res) => {
        try {
          const body = await readBody(req);
          const name = safeName(body.name);
          const dir = projectPath(name, '');
          if (!name || !dir || !fs.existsSync(dir)) return sendJson(res, 404, { error: 'Project tidak ditemukan.' });

          // Pengaman: jangan pernah menimpa file yang berisi dengan konten kosong
          const oldHtml = readIfExists(projectPath(name, TARGET));
          if (!String(body.html || '').trim() && oldHtml.trim()) {
            return sendJson(res, 409, { error: 'Penyimpanan ditolak: konten kosong tidak boleh menimpa file yang sudah berisi.' });
          }

          const cssFile = projectPath(name, path.join('assets', 'style.css'));
          if (!String(body.css || '').trim() && readIfExists(cssFile).trim()) {
            return sendJson(res, 409, { error: 'Penyimpanan ditolak: CSS kosong tidak boleh menimpa CSS yang sudah ada.' });
          }

          writeAtomic(projectPath(name, TARGET), String(body.html || ''));
          writeAtomic(cssFile, String(body.css || ''));

          const metaFile = projectPath(name, 'project.json');
          let meta = {};
          try { meta = JSON.parse(fs.readFileSync(metaFile, 'utf8')); } catch (e) {}
          meta = { ...meta, name, bodyAttrs: body.bodyAttrs || {}, updated: new Date().toISOString() };
          writeAtomic(metaFile, JSON.stringify(meta, null, 2));
          sendJson(res, 200, { saved: meta.updated });
        } catch (e) {
          sendJson(res, 500, { error: String(e && e.message ? e.message : e) });
        }
      });

      // Upload media ke folder assets project (body mentah: file langsung, bukan base64)
      app.post('/api/project/upload', (req, res) => {
        const url = new URL(req.url, 'http://localhost');
        const name = safeName(url.searchParams.get('name'));
        const dir = projectPath(name, '');
        if (!name || !dir || !fs.existsSync(dir)) return sendJson(res, 404, { error: 'Project tidak ditemukan.' });

        const original = safeName(url.searchParams.get('file')) || 'media';
        const ext = path.extname(original).toLowerCase();
        if (!ALLOWED_MEDIA.includes(ext)) {
          req.resume();
          return sendJson(res, 400, { error: 'Format tidak didukung: ' + (ext || '(tanpa ekstensi)') });
        }

        const assetsDir = projectPath(name, 'assets');
        fs.mkdirSync(assetsDir, { recursive: true });
        const base = path.basename(original, ext);
        let finalName = base + ext;
        let n = 1;
        while (fs.existsSync(path.join(assetsDir, finalName))) {
          n += 1;
          finalName = base + '-' + n + ext;
        }

        const out = fs.createWriteStream(path.join(assetsDir, finalName));
        req.pipe(out);
        out.on('finish', () => sendJson(res, 200, { file: finalName, path: 'assets/' + finalName }));
        out.on('error', (e) => sendJson(res, 500, { error: String(e.message || e) }));
      });

      // Hapus / pulihkan aset media: "trash" memindahkan ke folder _trash (bukan hapus permanen),
      // "restore" mengembalikan dari _trash. Dipakai saat elemen media dihapus / dikembalikan (Undo).
      app.post('/api/project/asset', async (req, res) => {
        try {
          const body = await readBody(req);
          const name = safeName(body.name);
          const dir = projectPath(name, '');
          if (!name || !dir || !fs.existsSync(dir)) return sendJson(res, 404, { error: 'Project tidak ditemukan.' });

          const file = safeName(body.file);
          if (!file) return sendJson(res, 400, { error: 'Nama file kosong.' });
          const assetFile = projectPath(name, path.join('assets', file));
          const trashDir = projectPath(name, '_trash');
          const trashFile = projectPath(name, path.join('_trash', file));
          if (!assetFile || !trashFile) return sendJson(res, 400, { error: 'Path tidak valid.' });

          if (body.action === 'trash') {
            if (!fs.existsSync(assetFile)) return sendJson(res, 200, { moved: false });
            fs.mkdirSync(trashDir, { recursive: true });
            fs.renameSync(assetFile, trashFile);
            return sendJson(res, 200, { moved: true });
          }
          if (body.action === 'restore') {
            if (fs.existsSync(assetFile) || !fs.existsSync(trashFile)) return sendJson(res, 200, { moved: false });
            fs.mkdirSync(path.dirname(assetFile), { recursive: true });
            fs.renameSync(trashFile, assetFile);
            return sendJson(res, 200, { moved: true });
          }
          return sendJson(res, 400, { error: 'Aksi tidak dikenal.' });
        } catch (e) {
          sendJson(res, 500, { error: String(e && e.message ? e.message : e) });
        }
      });

      // Aset project: /project-files/<nama>/<path>

      app.get('/project-files/*', (req, res, next) => {
        const parts = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
          .replace(/^\/project-files\//, '').split('/');
        const name = parts.shift();
        const file = projectPath(name, parts.join(path.sep));
        if (!file || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return next();
        res.setHeader('Content-Type', MIME[path.extname(file).toLowerCase()] || 'application/octet-stream');
        res.setHeader('Cache-Control', 'no-cache');
        fs.createReadStream(file).pipe(res);
      });


      return middlewares;
    },
  };
  return config;
};
