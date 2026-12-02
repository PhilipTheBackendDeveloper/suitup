/*!
 * SARTOR motion layer (v1.0.0)
 * Cursor, magnetic buttons, tilt, spotlight, ripples, fly-to-bag, wishlist burst,
 * scroll progress, marquee velocity, auto-stagger. Loaded after main.js.
 * Everything is optional: delete the <script> tag and the template still works.
 */
(function () {
  'use strict';
  var d = document, w = window;
  var reduce = w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = w.matchMedia && w.matchMedia('(hover: hover) and (pointer: fine)').matches;
  function $(s, r) { return (r || d).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); }
  function on(el, ev, fn, o) { if (el) el.addEventListener(ev, fn, o || false); }

  /* ---------- auto-stagger siblings that reveal together ---------- */
  (function () {
    var seen = [];
    $$('[data-reveal]').forEach(function (el) {
      var p = el.parentNode; if (seen.indexOf(p) > -1) return; seen.push(p);
      var kids = Array.prototype.filter.call(p.children, function (c) { return c.hasAttribute('data-reveal') && !c.style.getPropertyValue('--d'); });
      if (kids.length < 2) return;
      kids.forEach(function (c, i) { c.style.setProperty('--d', i % 6); });
    });
  })();

  if (reduce) return;

  /* ---------- scroll progress hairline ---------- */
  (function () {
    if ($('.progress')) return;
    var bar = d.createElement('div'); bar.className = 'topprog'; bar.setAttribute('aria-hidden', 'true'); d.body.appendChild(bar);
    var tick = false;
    function u() { var h = d.documentElement.scrollHeight - w.innerHeight; bar.style.transform = 'scaleX(' + (h > 0 ? Math.min(1, w.scrollY / h) : 0) + ')'; tick = false; }
    on(w, 'scroll', function () { if (!tick) { tick = true; requestAnimationFrame(u); } }, { passive: true }); u();
  })();

  /* ---------- marquee reacts to scroll speed ---------- */
  (function () {
    var tracks = $$('.marquee__t'); if (!tracks.length) return;
    var last = w.scrollY, rate = 1, target = 1;
    on(w, 'scroll', function () { var v = Math.abs(w.scrollY - last); last = w.scrollY; target = 1 + Math.min(7, v * .12); }, { passive: true });
    (function loop() {
      rate += (target - rate) * .08; target += (1 - target) * .05;
      tracks.forEach(function (t) { var a = t.getAnimations && t.getAnimations()[0]; if (a) a.playbackRate = rate; });
      requestAnimationFrame(loop);
    })();
  })();

  /* ---------- ripple on buttons ---------- */
  on(d, 'pointerdown', function (e) {
    var b = e.target.closest && e.target.closest('.btn'); if (!b || b.disabled) return;
    var r = b.getBoundingClientRect(), s = Math.max(r.width, r.height) * 2.2, x = d.createElement('span');
    x.className = 'ripple'; x.style.cssText = 'width:' + s + 'px;height:' + s + 'px;left:' + (e.clientX - r.left - s / 2) + 'px;top:' + (e.clientY - r.top - s / 2) + 'px';
    b.appendChild(x); setTimeout(function () { x.remove(); }, 800);
  });

  /* ---------- wishlist burst ---------- */
  on(d, 'click', function (e) {
    var b = e.target.closest && e.target.closest('[data-wish]'); if (!b) return;
    setTimeout(function () {
      if (!b.classList.contains('is-on')) return;
      b.classList.remove('burst'); void b.offsetWidth; b.classList.add('burst');
      for (var i = 0; i < 8; i++) {
        var s = d.createElement('i'), a = i / 8 * Math.PI * 2; s.className = 'wspark'; b.appendChild(s);
        s.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: 'translate(calc(-50% + ' + Math.cos(a) * 26 + 'px),calc(-50% + ' + Math.sin(a) * 26 + 'px)) scale(0)', opacity: 0 }], { duration: 650, easing: 'cubic-bezier(.2,.7,.2,1)' }).onfinish = (function (n) { return function () { n.remove(); }; })(s);
      }
    }, 10);
  });

  /* ---------- fly to bag ---------- */
  on(d, 'click', function (e) {
    var b = e.target.closest && e.target.closest('[data-add],[data-add-main]'); if (!b) return;
    setTimeout(function () {
      if ($('[data-size-err]:not([hidden])')) return;
      var card = b.closest('.pcard,[data-product]'), img = card && $('img', card);
      if (!img) { var g = $('.gal__main img,.gallery img,.pdp-gallery img,[data-gallery] img'); img = g || $('.pcard img'); }
      var bag = $('[data-open="drawer-cart"]'); if (!img || !bag) return;
      var a = img.getBoundingClientRect(), t = bag.getBoundingClientRect(); if (!a.width) return;
      var f = d.createElement('img'); f.className = 'fly'; f.src = img.currentSrc || img.src; f.alt = '';
      var sz = 72; f.style.cssText = 'width:' + sz + 'px;height:' + sz + 'px;left:0;top:0';
      d.body.appendChild(f);
      var sx = a.left + a.width / 2 - sz / 2, sy = a.top + a.height / 2 - sz / 2, ex = t.left + t.width / 2 - sz / 2, ey = t.top + t.height / 2 - sz / 2;
      var mx = (sx + ex) / 2, my = Math.min(sy, ey) - 120;
      var anim = f.animate([
        { transform: 'translate(' + sx + 'px,' + sy + 'px) scale(1.2)', opacity: .95 },
        { transform: 'translate(' + mx + 'px,' + my + 'px) scale(.8)', opacity: 1, offset: .5 },
        { transform: 'translate(' + ex + 'px,' + ey + 'px) scale(.12)', opacity: .4 }
      ], { duration: 900, easing: 'cubic-bezier(.5,0,.3,1)' });
      anim.onfinish = function () { f.remove(); bag.classList.remove('hit'); void bag.offsetWidth; bag.classList.add('hit'); };
    }, 40);
  });

  if (!fine) return;

  /* ---------- custom cursor ---------- */
  (function () {
    var c = d.createElement('div'); c.className = 'cur'; c.setAttribute('aria-hidden', 'true');
    c.innerHTML = '<i class="cur__dot"></i><i class="cur__ring"><span></span></i>'; d.body.appendChild(c);
    var dot = $('.cur__dot', c), ring = $('.cur__ring', c), lab = $('span', ring);
    var x = -100, y = -100, rx = -100, ry = -100;
    on(d, 'mousemove', function (e) { x = e.clientX; y = e.clientY; c.classList.add('is-on'); }, { passive: true });
    on(d, 'mouseleave', function () { c.classList.remove('is-on'); });
    on(d, 'mousedown', function () { c.classList.add('is-down'); });
    on(d, 'mouseup', function () { c.classList.remove('is-down'); });
    (function loop() {
      rx += (x - rx) * .18; ry += (y - ry) * .18;
      dot.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
      ring.style.transform = 'translate3d(' + rx + 'px,' + ry + 'px,0)';
      requestAnimationFrame(loop);
    })();
    var LINK = 'a[href],button,[role=button],label,select,summary,.chip,input[type=range],.sizes button';
    on(d, 'mouseover', function (e) {
      var t = e.target.closest ? e.target : e.target.parentNode;
      var l = t.closest('[data-cursor]');
      if (!l) { var m = t.closest('.pcard__media'); if (m) l = { getAttribute: function () { return 'View'; } }; }
      if (!l) { var z = t.closest('.zoomable,[data-zoom]'); if (z) l = { getAttribute: function () { return 'Zoom'; } }; }
      if (l) { lab.textContent = l.getAttribute('data-cursor') || l.getAttribute('data-cursor') === '' ? l.getAttribute('data-cursor') : 'View'; c.classList.add('is-label'); c.classList.remove('is-link'); }
      else { c.classList.remove('is-label'); c.classList.toggle('is-link', !!t.closest(LINK)); }
    });
  })();

  /* ---------- magnetic buttons ---------- */
  (function () {
    var items = $$('.btn:not(.btn--block):not([type=submit]),.icon-btn,[data-magnetic]');
    items.forEach(function (el) {
      var pad = 26;
      on(el, 'mousemove', function (e) {
        var r = el.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
        el.classList.add('is-mag'); el.style.transform = 'translate(' + (dx * .22).toFixed(1) + 'px,' + (dy * .3).toFixed(1) + 'px)';
      });
      on(el, 'mouseleave', function () {
        el.style.transition = 'transform .7s cubic-bezier(.2,1.6,.3,1)'; el.style.transform = '';
        setTimeout(function () { el.style.transition = ''; el.classList.remove('is-mag'); }, 700);
      });
    });
  })();

  /* ---------- spotlight on dark sections ---------- */
  (function () {
    $$('.hero1,.bg-ink,.feature.is-dark,.err404,.footer,.band,.newsbox,.h2hero,.hero2,.hero3,.hero4,.hero5,[data-spot]').forEach(function (s) {
      if ($('.spot', s)) return;
      var sp = d.createElement('i'); sp.className = 'spot'; sp.setAttribute('aria-hidden', 'true'); s.insertBefore(sp, s.firstChild); s.classList.add('has-spot');
      on(s, 'mousemove', function (e) { var r = s.getBoundingClientRect(); sp.style.setProperty('--mx', (e.clientX - r.left) + 'px'); sp.style.setProperty('--my', (e.clientY - r.top) + 'px'); });
    });
  })();

  /* ---------- product media tilt + sheen ---------- */
  (function () {
    $$('.pcard__media').forEach(function (m) {
      var sh = d.createElement('i'); sh.className = 'sheen'; m.appendChild(sh);
      on(m, 'mousemove', function (e) {
        var r = m.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        m.classList.add('is-tilt');
        m.style.transform = 'perspective(900px) rotateY(' + ((px - .5) * 7).toFixed(2) + 'deg) rotateX(' + ((.5 - py) * 7).toFixed(2) + 'deg)';
        sh.style.setProperty('--sx', (px * 100) + '%'); sh.style.setProperty('--sy', (py * 100) + '%');
      });
      on(m, 'mouseleave', function () { m.classList.remove('is-tilt'); m.style.transform = ''; });
    });
  })();

  /* ---------- parallax tilt for [data-tilt] groups (landing + hero art) ---------- */
  $$('[data-tilt]').forEach(function (el) {
    var k = parseFloat(el.getAttribute('data-tilt')) || 8;
    on(el, 'mousemove', function (e) { var r = el.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - .5, py = (e.clientY - r.top) / r.height - .5; el.style.transform = 'perspective(1200px) rotateY(' + (px * k).toFixed(2) + 'deg) rotateX(' + (-py * k).toFixed(2) + 'deg)'; });
    on(el, 'mouseleave', function () { el.style.transition = 'transform .9s cubic-bezier(.2,1,.3,1)'; el.style.transform = ''; setTimeout(function () { el.style.transition = ''; }, 900); });
  });
})();
