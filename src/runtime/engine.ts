// Runtime alur prototype dalam bentuk JavaScript biasa.
// Dipakai di halaman Preview (tab baru di browser) dan nanti di hasil export.
export const RUNTIME_JS = `
(function () {
  var doc = document;
  var body = doc.body;
  var timers = [];
  var anims = [];
  var camTimer = null;

  function getTrack() { return doc.querySelector('.track'); }

  function getFrames() {
    var list = Array.prototype.slice.call(doc.querySelectorAll('[data-proto-frame="true"]'));
    if (!list.length) list = Array.prototype.slice.call(doc.querySelectorAll('.track > .slide'));
    list.forEach(function (f, i) { if (!f.dataset.protoPage) f.dataset.protoPage = String(i); });
    return list.sort(function (a, b) { return Number(a.dataset.protoPage) - Number(b.dataset.protoPage); });
  }

  function num(v, fallback) { var n = parseFloat(v); return isNaN(n) ? fallback : n; }

  function readCfg(el) {
    var d = el.dataset;
    return {
      transition: d.protoTransition || 'instant',
      duration: num(d.protoDuration, 1300),
      easing: d.protoEasing || 'cubic-bezier(.72,0,.18,1)',
      delay: num(d.protoDelay, 0),
      custom: d.protoCustom || ''
    };
  }

  function isNoAnim() { return body.classList.contains('noanim'); }

  function track(a) {
    anims.push(a);
    var drop = function () { var i = anims.indexOf(a); if (i >= 0) anims.splice(i, 1); };
    a.addEventListener('finish', drop);
    a.addEventListener('cancel', drop);
  }

  function animateEl(el, frames, cfg) {
    if (isNoAnim() || cfg.duration <= 0) return;
    track(el.animate(frames, { duration: cfg.duration, easing: cfg.easing, delay: cfg.delay, fill: 'both' }));
  }

  function cancelAll() {
    anims.slice().forEach(function (a) { a.cancel(); });
    anims = [];
    timers.splice(0).forEach(function (t) { clearTimeout(t); });
  }

  // Gerak kamera seperti camRun() di app.js
  function runCamera(cfg) {
    var stage = doc.getElementById('stage');
    var tr = getTrack();
    if (!stage || isNoAnim()) return;
    var els = [stage, tr].filter(Boolean);
    els.forEach(function (el) { el.classList.remove('cam'); });
    void stage.offsetWidth;
    els.forEach(function (el) { el.classList.add('cam'); });
    if (camTimer) clearTimeout(camTimer);
    camTimer = setTimeout(function () {
      els.forEach(function (el) { el.classList.remove('cam'); });
    }, cfg.duration + 50);
  }

  // Transisi kustom dari data-proto-custom
  function runCustom(cfg) {
    if (!cfg.custom || isNoAnim()) return;
    var spec;
    try { spec = JSON.parse(cfg.custom); } catch (e) { return; }
    (spec.pulseClasses || []).forEach(function (p) {
      var el = p && p.selector ? doc.querySelector(p.selector) : null;
      if (!el || !p.className) return;
      el.classList.remove(p.className);
      void el.offsetWidth;
      el.classList.add(p.className);
      timers.push(setTimeout(function () { el.classList.remove(p.className); }, cfg.duration));
    });
    (spec.keyframes || []).forEach(function (k) {
      var el = k && k.selector ? doc.querySelector(k.selector) : null;
      if (!el || !Array.isArray(k.frames)) return;
      track(el.animate(k.frames, Object.assign({ duration: cfg.duration, easing: cfg.easing, delay: cfg.delay, fill: 'both' }, k.options || {})));
    });
    if (typeof spec.rawCss === 'string' && spec.rawCss) {
      var style = doc.getElementById('proto-raw-css');
      if (!style) { style = doc.createElement('style'); style.id = 'proto-raw-css'; doc.head.appendChild(style); }
      style.textContent = spec.rawCss;
    }
  }

  // Pindah ke frame tujuan (mengikuti kelas active dan data-page agar CSS per halaman jalan)
  function goTo(idx, cfg) {
    var frames = getFrames();
    if (!frames.length) return;
    idx = Math.max(0, Math.min(frames.length - 1, idx));
    var target = frames[idx];
    var n = frames.length;
    var instant = cfg.transition === 'instant' || isNoAnim();

    body.setAttribute('data-page', target.dataset.protoPage || String(idx));
    frames.forEach(function (f) { f.classList.toggle('active', f === target); });
    doc.querySelectorAll('.navi').forEach(function (b) { b.classList.toggle('on', b.dataset.go === String(idx)); });

    var tr = getTrack();
    if (tr) {
      tr.style.width = (n * 100) + '%';
      frames.forEach(function (f) { f.style.flex = '0 0 ' + (100 / n).toFixed(4) + '%'; });
      tr.style.transition = instant ? 'none' : 'transform ' + cfg.duration + 'ms ' + cfg.easing + ' ' + cfg.delay + 'ms';
      tr.style.transform = 'translateX(-' + ((idx * 100) / n) + '%)';
    }

    if (cfg.transition === 'smart-camera') runCamera(cfg);
    if (cfg.transition === 'dissolve') animateEl(target, [{ opacity: 0 }, { opacity: 1 }], cfg);
    if (cfg.transition === 'slide-left') animateEl(target, [{ transform: 'translateX(100%)' }, { transform: 'none' }], cfg);
    if (cfg.transition === 'slide-right') animateEl(target, [{ transform: 'translateX(-100%)' }, { transform: 'none' }], cfg);
    if (cfg.transition === 'slide-up') animateEl(target, [{ transform: 'translateY(100%)' }, { transform: 'none' }], cfg);
    if (cfg.transition === 'custom') runCustom(cfg);
  }

  // Aksi dari form Interaction (data-proto-action)
  function runAction(el) {
    var action = el.dataset.protoAction;
    var target = el.dataset.protoTarget || '';
    var cfg = readCfg(el);

    if (action === 'navigate-frame') {
      var frames = getFrames();
      var idx = -1;
      frames.forEach(function (f, i) {
        if (idx < 0 && (f.id === target || f.dataset.protoPage === target)) idx = i;
      });
      if (idx >= 0) goTo(idx, cfg);
    } else if (action === 'open-overlay') {
      var o = doc.getElementById(target);
      if (!o) return;
      o.style.display = '';
      animateEl(o, [{ opacity: 0 }, { opacity: 1 }], cfg);
    } else if (action === 'close-overlay') {
      var c = doc.getElementById(target);
      if (!c) return;
      if (isNoAnim() || cfg.duration <= 0) { c.style.display = 'none'; return; }
      var a = c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: cfg.duration, easing: cfg.easing, delay: cfg.delay, fill: 'forwards' });
      track(a);
      a.addEventListener('finish', function () { c.style.display = 'none'; });
    } else if (action === 'scroll-to') {
      var s = doc.getElementById(target);
      if (s) s.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (action === 'external-url') {
      if (target) window.open(target, '_blank', 'noopener');
    }
  }

  // Navigasi bawaan situs (data-go), disamakan dengan go() di app.js
  function legacyGo(el) {
    var go = el.dataset.go;
    if (go === undefined || go === '') return false;
    var frames = getFrames();
    if (!frames.length) return false;
    var cur = -1;
    frames.forEach(function (f, i) { if (cur < 0 && f.classList.contains('active')) cur = i; });
    var idx = go === 'next' ? (cur + 1) % frames.length : Number(go);
    if (isNaN(idx)) return false;
    var cfg = readCfg(el);
    if (!el.dataset.protoTransition) cfg.transition = 'smart-camera';
    goTo(idx, cfg);
    return true;
  }

  function onClick(e) {
    var root = e.target;
    if (!root || !root.closest) return;
    var t = root.closest('[data-proto-action]');
    if (t && t.dataset.protoTrigger === 'click') { e.preventDefault(); runAction(t); return; }
    var g = root.closest('[data-go]');
    if (!window.__PROTO_LEGACY_OFF__ && g && legacyGo(g)) { e.preventDefault(); return; }
    var link = root.closest('a');
    if (link && (link.getAttribute('href') || '') === '') e.preventDefault();
  }

  function onOver(e) {
    var root = e.target;
    if (!root || !root.closest) return;
    var t = root.closest('[data-proto-action]');
    if (!t || t.dataset.protoTrigger !== 'hover') return;
    if (e.relatedTarget && t.contains(e.relatedTarget)) return;
    runAction(t);
  }

  function start() {
    getFrames();
    doc.addEventListener('click', onClick);
    doc.addEventListener('mouseover', onOver);
    doc.querySelectorAll('[data-proto-trigger="delay"][data-proto-action]').forEach(function (el) {
      var cfg = readCfg(el);
      timers.push(setTimeout(function () { runAction(el); }, cfg.delay));
    });
  }

  window.protoRuntime = { start: start, goTo: goTo, cancelAll: cancelAll };
  start();
})();
`;
