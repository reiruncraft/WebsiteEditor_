(function () {
  var body = document.body;
  var stage = document.getElementById('stage');
  var track = document.getElementById('track');
  var slides = Array.prototype.slice.call(document.querySelectorAll('.slide'));
  var navs = Array.prototype.slice.call(document.querySelectorAll('.navi'));
  var counter = document.querySelector('.counter .num');
  var grid = document.getElementById('grid');
  var N = slides.length;
  var cur = 0;
  var blurT = null;

  /* ---------- Grid galeri: 5 panel x 9 slot (GIF diisi manual) ---------- */
  var cats = ['all', 'anim', 'stream', 'music', 'web'];
  var playSvg = '<svg viewBox="0 0 24 24"><path d="M9 7.5v9l7.5-4.5z"/></svg>';
  cats.forEach(function (c) {
    var p = document.createElement('div');
    p.className = 'panel' + (c === 'all' ? ' on' : '');
    p.dataset.panel = c;
    for (var k = 0; k < 9; k++) {
      var s = document.createElement('div');
      s.className = 'slot';
      s.setAttribute('role', 'button');
      s.tabIndex = 0;
      s.innerHTML =
        '<div class="gif"></div>' +
        '<span class="shade"></span>' +
        '<span class="logo">' + playSvg + '</span>';
      p.appendChild(s);
    }
    grid.appendChild(p);
  });

  /* ---------- Filter ---------- */
  function setFilter(c) {
    document.querySelectorAll('.chip').forEach(function (ch) {
      ch.classList.toggle('on', ch.dataset.cat === c);
    });
    document.querySelectorAll('.panel').forEach(function (p) {
      var on = p.dataset.panel === c;
      if (on && !p.classList.contains('on')) {
        p.classList.add('on');
      } else if (!on) {
        p.classList.remove('on');
      }
    });
  }

  /* ---------- Angka / teks: naik dari bawah, teks lama memudar ke atas (bersih saat cepat) ---------- */
  function rollText(box, txt) {
    var olds = Array.prototype.slice.call(box.querySelectorAll('.cur:not(.out)'));
    if (olds.length === 1 && olds[0].textContent === txt) return;
    box.querySelectorAll('.cur.out').forEach(function (c) { c.remove(); });
    var el = document.createElement('span');
    el.className = 'cur';
    el.textContent = txt;
    box.appendChild(el);
    if (body.classList.contains('noanim')) {
      olds.forEach(function (c) { c.remove(); });
      el.classList.add('show');
      return;
    }
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { el.classList.add('show'); });
    });
    olds.forEach(function (cur) {
      if (cur === el) return;
      cur.classList.remove('show');
      cur.classList.add('out');
      setTimeout(function () { if (cur.parentNode) cur.remove(); }, 1000);
    });
  }
  function setNum(n) { rollText(counter, String(n + 1).padStart(2, '0')); }

  /* ---------- Blur serempak: latar, karakter, dan teks memakai keyframe & durasi yang sama ---------- */
  var foot = document.querySelector('.foot .rb');
  var FOOT = [
    'Anime • Motion • Creative',
    'Vixell Commission • Profile',
    'Vixell Commission • Gallery'
  ];
  function camRun() {
    stage.classList.remove('cam');
    track.classList.remove('cam');
    void stage.offsetWidth;           // paksa reflow agar animasi bisa diulang
    stage.classList.add('cam');
    track.classList.add('cam');
    clearTimeout(blurT);
    blurT = setTimeout(function () {
      stage.classList.remove('cam');
      track.classList.remove('cam');
    }, 1350);
  }

  /* ---------- Teks footer: ganti dengan animasi angka (tanpa ikut kamera) ---------- */
  /* ---------- Pindah halaman ---------- */
  function go(i) {
    if (i < 0) i = N - 1;
    if (i >= N) i = 0;
    if (i === cur) return;
    cur = i;
    body.setAttribute('data-page', String(i));
    slides.forEach(function (s, k) { s.classList.toggle('active', k === i); });
    navs.forEach(function (b) { b.classList.toggle('on', +b.dataset.go === i); });
    setNum(i);
    rollText(foot, FOOT[i]);
    if (!body.classList.contains('noanim')) camRun();
  }

  /* ---------- Klik ---------- */
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a');
    if (a && !a.getAttribute('href')) e.preventDefault(); // tujuan belum diisi

    var chip = e.target.closest('.chip');
    if (chip) { setFilter(chip.dataset.cat); return; }

    var t = e.target.closest('[data-go]');
    if (t) {
      if (t.dataset.cat) setFilter(t.dataset.cat);
      if (t.dataset.go === 'next') go(cur + 1);
      else go(+t.dataset.go);
      return;
    }

    var sl = e.target.closest('.slot');
    if (sl) sl.classList.toggle('on');
  });

  document.addEventListener('keydown', function (e) {
    var sl = e.target.closest && e.target.closest('.slot');
    if (sl && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      sl.classList.toggle('on');
      return;
    }
    if (e.key === 'ArrowRight') go(cur + 1);
    if (e.key === 'ArrowLeft') go(cur - 1);
  });

  /* ---------- Geser (sentuh) ---------- */
  var sx = 0, sy = 0, skip = false;
  document.addEventListener('touchstart', function (e) {
    sx = e.touches[0].clientX;
    sy = e.touches[0].clientY;
    skip = !!e.target.closest('.chips');
  }, { passive: true });
  document.addEventListener('touchend', function (e) {
    if (skip) return;
    var dx = e.changedTouches[0].clientX - sx;
    var dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) {
      go(cur + (dx < 0 ? 1 : -1));
    }
  }, { passive: true });

  /* ---------- Scroll mouse / trackpad ---------- */
  var acc = 0, wheelLock = false;
  document.addEventListener('wheel', function (e) {
    if (e.target.closest && e.target.closest('.chips')) return;
    if (Math.abs(e.deltaX) < Math.abs(e.deltaY)) return;
    acc += e.deltaX;
    if (wheelLock) return;
    if (Math.abs(acc) > 40) {
      go(cur + (acc > 0 ? 1 : -1));
      acc = 0;
      wheelLock = true;
      setTimeout(function () { wheelLock = false; }, 900);
    }
  }, { passive: true });

  /* ---------- Tombol on/off animasi ---------- */
  var motion = document.getElementById('motion');
  motion.addEventListener('click', function () {
    var off = !body.classList.contains('noanim');
    body.classList.toggle('noanim', off);
    motion.setAttribute('aria-pressed', String(!off));
  });

  /* ---------- Awal ---------- */
  setFilter('all');
  requestAnimationFrame(function () {
    requestAnimationFrame(function () { body.classList.remove('pre'); });
  });
})();
