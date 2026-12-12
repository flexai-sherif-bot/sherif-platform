/* ===== طبقة الحركة للغتي: نفس مستوى نافس ===== */
(function () {
  var V = 'fx1';
  function el(t, c) { var e = document.createElement(t); if (c) e.className = c; return e; }

  /* خلفية تعليمية */
  function bg() {
    var d = document.getElementById('fxbg');
    if (!d) { d = el('div'); d.id = 'fxbg'; document.body.insertBefore(d, document.body.firstChild); }
    var img = window.LG_BG ? 'url("' + window.LG_BG + '")' : '';
    var h = (location.hash || '#/').replace(/^#\/?/, '').split('/')[0] || 'home';
    var pos = 'center 45%';
    if (h === '' || h === 'home') pos = 'center 38%';
    else if (h === 'bank' || h === 'exam') pos = 'center 52%';
    else if (h === 'stats' || h === 'community') pos = 'center 30%';
    d.style.backgroundImage = img;
    d.style.backgroundPosition = pos;
  }

  /* شرارات */
  function sparks() {
    if (document.getElementById('fxsparks')) return;
    if (window.matchMedia && window.matchMedia('(max-width:700px)').matches) return;
    var f = el('div'); f.id = 'fxsparks';
    for (var i = 0; i < 14; i++) {
      var s = el('i');
      s.style.left = (Math.random() * 100).toFixed(1) + '%';
      s.style.animationDuration = (9 + Math.random() * 9).toFixed(1) + 's';
      s.style.animationDelay = (Math.random() * 9).toFixed(1) + 's';
      f.appendChild(s);
    }
    document.body.appendChild(f);
  }

  /* توهج الماوس + ميل الكروت */
  function fx() {
    document.querySelectorAll('.hero').forEach(function (h) {
      if (h.querySelector('.fxspot')) return;
      var sp = el('div', 'fxspot'); h.appendChild(sp);
      h.addEventListener('mousemove', function (e) {
        var r = h.getBoundingClientRect();
        h.style.setProperty('--fxmx', ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%');
        h.style.setProperty('--fxmy', ((e.clientY - r.top) / r.height * 100).toFixed(1) + '%');
      });
    });
    if (window.matchMedia && window.matchMedia('(max-width:700px)').matches) return;
    document.querySelectorAll('.lesson-row,.bank-item,.file-row,.post,.rows,.group').forEach(function (c) {
      if (c.dataset.fxTilt) return; c.dataset.fxTilt = '1';
      c.addEventListener('mousemove', function (e) {
        var r = c.getBoundingClientRect();
        var dx = (e.clientX - r.left) / r.width - .5, dy = (e.clientY - r.top) / r.height - .5;
        c.style.transform = 'perspective(900px) rotateX(' + (-dy * 3).toFixed(2) + 'deg) rotateY(' + (dx * 3).toFixed(2) + 'deg) translateY(-3px)';
      });
      c.addEventListener('mouseleave', function () { c.style.transform = ''; });
    });
  }

  /* ظهور تدريجي */
  var io = null;
  function reveal() {
    var items = document.querySelectorAll('#view > *, .lesson-row, .bank-item, .file-row, .post');
    items.forEach(function (n, i) {
      if (n.classList.contains('fx-reveal')) return;
      n.classList.add('fx-reveal');
      n.style.transitionDelay = Math.min(i, 8) * 40 + 'ms';
    });
    if (!('IntersectionObserver' in window)) { items.forEach(function (n) { n.classList.add('in'); }); return; }
    if (!io) io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: .06 });
    items.forEach(function (n) { io.observe(n); });
    setTimeout(function () { items.forEach(function (n) { n.classList.add('in'); }); }, 2600);
  }

  function all() { bg(); sparks(); fx(); reveal(); }

  function boot() {
    all();
    window.addEventListener('hashchange', function () { setTimeout(all, 60); });
    var mo = new MutationObserver(function () { clearTimeout(mo._t); mo._t = setTimeout(all, 120); });
    var v = document.getElementById('view'); if (v) mo.observe(v, { childList: true });
    /* تحديث ذاتي: لو فيه نسخة أحدث على السيرفر نعيد التحميل مرة واحدة */
    try {
      if (sessionStorage.getItem('lg_seen') !== V) {
        fetch(location.pathname + '?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.text(); }).then(function (t) {
          var m = /lg-build" content="([^"]+)"/.exec(t);
          if (m && m[1] && m[1] !== V) { sessionStorage.setItem('lg_seen', m[1]); location.replace(location.pathname + '?v=' + encodeURIComponent(m[1]) + location.hash); }
          else sessionStorage.setItem('lg_seen', V);
        }).catch(function () {});
      }
    } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
