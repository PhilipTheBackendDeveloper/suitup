/* SARTOR demo landing page behaviour: hover-scroll previews, filter, header, depth parallax. */
(function () {
  'use strict';
  var d = document, w = window;
  function $(s, r) { return (r || d).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); }
  var reduce = w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = w.matchMedia && w.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* header: solid after scroll, active section link, mobile menu */
  var hdr = $('#ldh'), nav = $('#ldnav'), burger = $('#ldburger');
  function scr() { hdr.classList.toggle('is-solid', w.scrollY > 40); }
  w.addEventListener('scroll', scr, { passive: true }); scr();
  if (burger) {
    burger.addEventListener('click', function () { var o = nav.classList.toggle('is-open'); burger.setAttribute('aria-expanded', o); });
    $$('a', nav).forEach(function (a) { a.addEventListener('click', function () { nav.classList.remove('is-open'); burger.setAttribute('aria-expanded', 'false'); }); });
  }
  if ('IntersectionObserver' in w) {
    var links = $$('a', nav), map = {};
    links.forEach(function (a) { map[a.getAttribute('href')] = a; });
    var io = new IntersectionObserver(function (en) {
      en.forEach(function (x) { if (x.isIntersecting) { links.forEach(function (l) { l.classList.remove('is-on'); }); var l = map['#' + x.target.id]; if (l) l.classList.add('is-on'); } });
    }, { rootMargin: '-45% 0px -50% 0px' });
    $$('main section[id]').forEach(function (s) { io.observe(s); });
  }

  /* hover-scroll previews: the page inside the frame scrolls to its bottom */
  function dist(img) { var v = img.parentNode; return Math.max(0, img.offsetHeight - v.offsetHeight); }
  $$('.ld-card,.ld-pcard').forEach(function (c) {
    var img = $('img[data-scroll]', c); if (!img) return;
    function go() { var dd = dist(img); if (!dd) return; img.style.transition = 'transform ' + Math.max(3, dd / 260).toFixed(1) + 's linear'; img.style.transform = 'translateY(-' + dd + 'px)'; }
    function back() { img.style.transition = 'transform .9s cubic-bezier(.2,.7,.2,1)'; img.style.transform = 'translateY(0)'; }
    c.addEventListener('mouseenter', go); c.addEventListener('mouseleave', back);
    c.addEventListener('focus', go); c.addEventListener('blur', back);
  });

  /* page filter */
  var tabs = $('[data-ldtabs]');
  if (tabs) {
    $$('button', tabs).forEach(function (b) {
      b.addEventListener('click', function () {
        $$('button', tabs).forEach(function (x) { x.classList.toggle('is-on', x === b); });
        var f = b.getAttribute('data-f'), n = 0;
        $$('#ldpages .ld-pcard').forEach(function (c) {
          var show = f === 'all' || c.getAttribute('data-cat') === f;
          c.classList.toggle('is-out', !show); c.classList.remove('is-in');
          if (show) { void c.offsetWidth; c.style.animationDelay = (n++ * 50) + 'ms'; c.classList.add('is-in'); }
        });
      });
    });
  }

  /* wishlist heart demo */
  $$('.fx-h').forEach(function (h) {
    h.addEventListener('click', function () {
      h.classList.toggle('is-on'); h.classList.remove('burst');
      if (h.classList.contains('is-on')) {
        void h.offsetWidth; h.classList.add('burst');
        if (!reduce) for (var i = 0; i < 10; i++) {
          var s = d.createElement('i'), a = i / 10 * Math.PI * 2; s.className = 'wspark'; s.style.cssText = 'position:absolute;left:50%;top:50%;width:6px;height:6px;border-radius:50%;background:#D8BC84';
          h.appendChild(s);
          s.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: 'translate(calc(-50% + ' + Math.cos(a) * 54 + 'px),calc(-50% + ' + Math.sin(a) * 54 + 'px)) scale(0)', opacity: 0 }], { duration: 700, easing: 'cubic-bezier(.2,.7,.2,1)' }).onfinish = (function (n) { return function () { n.remove(); }; })(s);
        }
      }
    });
  });

  /* mouse-depth parallax in the hero stage and phones */
  if (fine && !reduce) {
    $$('.ld-stage,.ld-phones').forEach(function (st) {
      var items = $$('[data-depth]', st);
      st.addEventListener('mousemove', function (e) {
        var r = st.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - .5, py = (e.clientY - r.top) / r.height - .5;
        items.forEach(function (it) { var k = parseFloat(it.getAttribute('data-depth')); it.style.translate = (px * k * 2).toFixed(1) + 'px ' + (py * k * 2).toFixed(1) + 'px'; });
      });
      st.addEventListener('mouseleave', function () { items.forEach(function (it) { it.style.translate = ''; }); });
    });
  }

  /* purchase placeholders */
  $$('[data-buy]').forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); }); });
})();
