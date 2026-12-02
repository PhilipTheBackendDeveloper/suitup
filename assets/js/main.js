/*!
 * SUIT UP GHANA — Official Storefront & Atelier Script
 * Vanilla JavaScript, zero external dependencies.
 */
(function () {
  'use strict';

  /* ---------------------------------------------------------------- 1. HELPERS */
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var on = function (el, ev, fn, o) { if (el) el.addEventListener(ev, fn, o); };
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  var CONFIG = window.SUITUP_CONFIG || window.SARTOR_CONFIG || {};
  var CFG = {
    brand: CONFIG.brand || 'SUIT UP!',
    currency: CONFIG.currency || 'GH₵ ',
    whatsapp: CONFIG.whatsapp || '233209105097',
    email: CONFIG.email || 'mail.suitupgh@gmail.com',
    freeGiftAt: CONFIG.freeGiftAt || 1200,
    expressFee: CONFIG.expressFee || 50,
    demoCart: CONFIG.demoCart === true,
    couponCode: (CONFIG.couponCode || '').toUpperCase(),
    couponPct: CONFIG.couponPct || 0
  };
  var PRODUCTS = window.SUITUP_PRODUCTS || window.SARTOR_PRODUCTS || [];
  var byId = {};
  PRODUCTS.forEach(function (p) { byId[p.id] = p; });

  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };

  var hasPrice = function (p) { return p && typeof p.price === 'number' && !isNaN(p.price) && p.price > 0; };
  var money = function (n) {
    if (n === null || n === undefined || isNaN(n)) return 'Price on enquiry';
    return CFG.currency + (Math.round(n * 100) / 100).toLocaleString('en-US', {
      minimumFractionDigits: n % 1 ? 2 : 0,
      maximumFractionDigits: 2
    });
  };
  var waUrl = function (text) {
    return 'https://wa.me/' + CFG.whatsapp + '?text=' + encodeURIComponent(text);
  };
  var icon = function (id) { return '<svg class="i" aria-hidden="true"><use href="#i-' + id + '"/></svg>'; };
  var esc = function (s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  };

  function toast(msg, ic) {
    var wrap = $('.toasts');
    if (!wrap) return;
    var t = document.createElement('div');
    t.className = 'toast';
    t.setAttribute('role', 'status');
    t.innerHTML = icon(ic || 'check') + '<span>' + msg + '</span>';
    wrap.appendChild(t);
    setTimeout(function () {
      t.classList.add('is-out');
      setTimeout(function () { t.remove(); }, 450);
    }, 3200);
  }

  /* ---------------------------------------------------------------- 2. CORE UI */
  function initRuler() {
    var r = $('.ruler'); if (!r) return;
    function fill() {
      var h = document.body.scrollHeight, n = Math.floor(h / 100), html = '';
      for (var i = 1; i <= n; i++) html += '<span style="top:' + (i * 100) + 'px">' + (i * 10) + '</span>';
      r.innerHTML = html;
    }
    fill(); on(window, 'load', fill);
    var t; on(window, 'resize', function () { clearTimeout(t); t = setTimeout(fill, 250); });
  }

  function initHeader() {
    var h = $('.header'); if (!h) return;
    var last = window.scrollY, ticking = false;
    function upd() {
      var y = window.scrollY;
      h.classList.toggle('is-scrolled', y > 8);
      var open = document.body.classList.contains('no-scroll');
      if (!open && y > 420 && y > last + 6) h.classList.add('is-hidden');
      else if (y < last - 6 || y < 420) h.classList.remove('is-hidden');
      last = y; ticking = false;
      var tt = $('.totop'); if (tt) tt.classList.toggle('is-on', y > 700);
    }
    on(window, 'scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(upd); } }, { passive: true });
    upd();
    var tt = $('.totop');
    on(tt, 'click', function () { window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }); });
  }

  var openEl = null, lastFocus = null;
  function openPanel(el) {
    if (!el) return;
    closePanel(true);
    lastFocus = document.activeElement;
    el.classList.add('is-open'); el.setAttribute('aria-hidden', 'false');
    var s = $('.scrim'); if (s && !el.classList.contains('search') && !el.classList.contains('modal')) s.classList.add('is-on');
    document.body.classList.add('no-scroll'); openEl = el;
    var f = $('input,button,a[href]', el);
    setTimeout(function () {
      var inp = $('input[type=search],input[type=text]', el) || f;
      if (inp) inp.focus({ preventScroll: true });
    }, 350);
  }
  function closePanel(keep) {
    if (!openEl) return;
    openEl.classList.remove('is-open'); openEl.setAttribute('aria-hidden', 'true');
    var s = $('.scrim'); if (s) s.classList.remove('is-on');
    if (!keep) { document.body.classList.remove('no-scroll'); if (lastFocus) lastFocus.focus({ preventScroll: true }); }
    openEl = null;
  }
  function initDrawers() {
    on(document, 'click', function (e) {
      var o = e.target.closest('[data-open]');
      if (o) {
        e.preventDefault();
        var t = document.getElementById(o.getAttribute('data-open'));
        if (t) { if (t.id === 'drawer-cart') renderMiniCart(); openPanel(t); }
        return;
      }
      if (e.target.closest('[data-close]') || e.target.classList.contains('scrim')) closePanel();
    });
    on(document, 'keydown', function (e) {
      if (e.key === 'Escape') closePanel();
      if (e.key === 'Tab' && openEl && !openEl.classList.contains('search')) {
        var f = $$('a[href],button:not([disabled]),input,select,textarea', openEl).filter(function (x) { return x.offsetParent !== null; });
        if (!f.length) return;
        var a = f[0], b = f[f.length - 1];
        if (e.shiftKey && document.activeElement === a) { e.preventDefault(); b.focus(); }
        else if (!e.shiftKey && document.activeElement === b) { e.preventDefault(); a.focus(); }
      }
    });
    $$('.mnav > li > button').forEach(function (b) {
      on(b, 'click', function () {
        var li = b.parentNode, wasOpen = li.classList.contains('is-open');
        $$('.mnav > li.is-open').forEach(function (x) { x.classList.remove('is-open'); });
        if (!wasOpen) li.classList.add('is-open');
      });
    });
    $$('[data-open-filters]').forEach(function (b) {
      on(b, 'click', function () {
        var f = $('.filters');
        if (f) { f.classList.add('is-open'); var s = $('.scrim'); if (s) s.classList.add('is-on'); document.body.classList.add('no-scroll'); openEl = f; }
      });
    });
    $$('[data-close-filters]').forEach(function (b) { on(b, 'click', function () { closePanel(); }); });
    $$('[data-modal]').forEach(function (b) { on(b, 'click', function (e) { e.preventDefault(); openPanel(document.getElementById(b.getAttribute('data-modal'))); }); });
    $$('.modal').forEach(function (m) { on(m, 'click', function (e) { if (e.target === m) closePanel(); }); });
  }

  function initSearch() {
    var box = $('#search'); if (!box) return;
    var inp = $('input', box), out = $('.search__res', box), empty = $('.search__empty', box);
    function render(q) {
      q = q.trim().toLowerCase();
      var list = !q ? PRODUCTS.slice(0, 4) : PRODUCTS.filter(function (p) {
        return (p.name + ' ' + p.cat + ' ' + (p.collection || '') + ' ' + p.sub + ' ' + p.cols.map(function (c) { return c.n; }).join(' ')).toLowerCase().indexOf(q) > -1;
      });
      out.innerHTML = list.slice(0, 8).map(function (p) {
        return '<a class="sres" href="product.html?id=' + p.id + '"><img src="' + p.cols[0].i + '" alt="' + esc(p.name) + '"><b>' + esc(p.name) + '</b><span>' + money(p.price) + '</span></a>';
      }).join('');
      empty.hidden = list.length > 0;
      empty.textContent = 'Nothing matches “' + inp.value + '”. Try “Pinstripe”, “Tuxedo”, “Shirt” or “Suspenders”.';
    }
    on(inp, 'input', function () { render(inp.value); });
    $$('.search__tags button', box).forEach(function (b) { on(b, 'click', function () { inp.value = b.textContent; render(inp.value); inp.focus(); }); });
    on($('form', box), 'submit', function (e) {
      e.preventDefault();
      var q = inp.value.trim();
      window.location.href = q ? ('shop.html?q=' + encodeURIComponent(q)) : 'shop.html';
    });
    render('');
  }

  function initAccordions() {
    $$('.acc').forEach(function (acc) {
      var single = acc.hasAttribute('data-single');
      $$('.acc__btn', acc).forEach(function (b) {
        var item = b.closest('.acc__item');
        b.setAttribute('aria-expanded', item.classList.contains('is-open'));
        on(b, 'click', function () {
          var open = !item.classList.contains('is-open');
          if (single) $$('.acc__item.is-open', acc).forEach(function (x) { x.classList.remove('is-open'); $('.acc__btn', x).setAttribute('aria-expanded', 'false'); });
          item.classList.toggle('is-open', open); b.setAttribute('aria-expanded', open);
        });
      });
    });
  }
  function initTabs() {
    $$('[data-tabs]').forEach(function (wrap) {
      var btns = $$('[data-tab]', wrap);
      btns.forEach(function (b) {
        on(b, 'click', function () {
          btns.forEach(function (x) { x.classList.toggle('is-on', x === b); });
          var scope = wrap.getAttribute('data-tabs') ? document.querySelector(wrap.getAttribute('data-tabs')) : document;
          $$('.tabpane', scope).forEach(function (p) { p.classList.toggle('is-on', p.id === b.getAttribute('data-tab')); });
        });
      });
    });
  }
  function initQty() {
    on(document, 'click', function (e) {
      var b = e.target.closest('.qty button'); if (!b) return;
      var q = b.closest('.qty'), i = $('input', q), v = parseInt(i.value, 10) || 1;
      v += b.hasAttribute('data-plus') ? 1 : -1; v = Math.max(1, Math.min(10, v)); i.value = v;
      i.dispatchEvent(new Event('change', { bubbles: true }));
    });
  }

  /* ---------------------------------------------------------------- 3. CART + WISHLIST */
  var cart = [];
  function loadCart() {
    var c = store.get('suitup_cart', null);
    if (c === null) { c = []; store.set('suitup_cart', c); }
    cart = c.filter(function (l) { return byId[l.id]; });
  }
  function saveCart() { store.set('suitup_cart', cart); refreshCart(); }
  function lineKey(l) { return l.id + '|' + l.col + '|' + l.size; }
  function addToCart(id, col, size, qty, quiet) {
    if (!byId[id]) return;
    var found = cart.filter(function (l) { return l.id === id && l.col === col && l.size === size; })[0];
    if (found) found.qty = Math.min(10, found.qty + (qty || 1));
    else cart.push({ id: id, col: col || 0, size: size || byId[id].sizes[0], qty: qty || 1 });
    saveCart();
    var b = $('[data-cart-count]'); if (b) { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }
    if (!quiet) toast('<b>' + esc(byId[id].name) + '</b> (' + esc(size) + ') added to your bag.');
  }
  function cartCount() { return cart.reduce(function (a, l) { return a + l.qty; }, 0); }
  function subtotal() {
    return cart.reduce(function (a, l) {
      var p = byId[l.id];
      return a + (hasPrice(p) ? p.price * l.qty : 0);
    }, 0);
  }
  function enquiryCount() {
    return cart.reduce(function (a, l) { return a + (hasPrice(byId[l.id]) ? 0 : l.qty); }, 0);
  }
  function state() { return store.get('suitup_state', { coupon: '', express: false }); }
  function totals() {
    var st = state(), sub = subtotal(), disc = (st.coupon && CFG.couponPct) ? Math.round(sub * CFG.couponPct) / 100 : 0;
    var ship = st.express ? CFG.expressFee : 0;
    return { sub: sub, disc: disc, ship: ship, total: sub - disc + ship, coupon: st.coupon, enq: enquiryCount() };
  }
  function cartWhatsAppMessage() {
    var lines = ['Hello Suit Up Ghana (@_suitupgh), I would like to place an order / request confirmation for:'];
    cart.forEach(function (l, idx) {
      var p = byId[l.id], c = p.cols[l.col] || p.cols[0];
      lines.push((idx + 1) + '. ' + p.name + ' — ' + c.n + ', Size ' + l.size + ' × ' + l.qty + ' (' + (hasPrice(p) ? money(p.price * l.qty) : 'Price on enquiry') + ')');
    });
    var t = totals();
    if (t.sub > 0) lines.push('Published Subtotal: ' + money(t.sub) + (t.enq ? ' (+ ' + t.enq + ' enquiry item(s))' : ''));
    lines.push('Delivery / Fitting: Dansoman Showroom or 72hr Accra Delivery.');
    return lines.join('\n');
  }
  function giftBar(sub, enq) {
    var pct = Math.min(100, sub / CFG.freeGiftAt * 100);
    var msg = sub >= CFG.freeGiftAt
      ? '<b>Your order qualifies for complimentary 72-hour Accra delivery &amp; in-house alterations.</b>'
      : (sub > 0 ? 'Add <b>' + money(CFG.freeGiftAt - sub) + '</b> in priced pieces or request a bundle quote (Ask about our free kaftan promo).' : '<b>' + enq + ' enquiry piece(s)</b> ready to confirm on WhatsApp.');
    return '<div class="ship-bar"><div>' + msg + '</div><div class="ship-bar__track"><i style="width:' + pct + '%"></i></div></div>';
  }
  function lineMeta(l) { var p = byId[l.id], c = p.cols[l.col] || p.cols[0]; return c.n + ' · Size ' + l.size; }

  function renderMiniCart() {
    var list = $('[data-mini-list]'); if (!list) return;
    if (!cart.length) {
      list.innerHTML = '<div class="mc-empty"><div class="h-s">Your bag is empty</div><p>Pieces you select—priced or enquiry—will appear here.</p><a class="btn mt-m" href="shop.html">Explore Collection ' + icon('arrow') + '</a></div>';
    } else {
      list.innerHTML = cart.map(function (l, i) {
        var p = byId[l.id], c = p.cols[l.col] || p.cols[0];
        var priceTxt = hasPrice(p) ? money(p.price * l.qty) : 'Enquiry';
        return '<div class="mc-item" style="animation-delay:' + i * 60 + 'ms"><a class="mc-item__img" href="product.html?id=' + p.id + '" style="--bg:' + p.bg + '"><img src="' + c.i + '" alt="' + esc(p.name) + '"></a><div><h4><a href="product.html?id=' + p.id + '">' + esc(p.name) + '</a></h4><small>' + esc(lineMeta(l)) + '</small>' +
          '<div class="qty qty--sm mt-s" data-line="' + lineKey(l) + '"><button type="button" data-plus-line="-1" aria-label="Decrease">−</button><input value="' + l.qty + '" readonly aria-label="Quantity"><button type="button" data-plus-line="1" aria-label="Increase">+</button></div>' +
          '<button class="mc-rm" data-remove="' + lineKey(l) + '">Remove</button></div><div class="price">' + priceTxt + '</div></div>';
      }).join('');
    }
    var t = totals();
    var sb = $('[data-mini-sub]');
    if (sb) sb.textContent = t.sub > 0 ? (money(t.sub) + (t.enq ? ' + ' + t.enq + ' enq.' : '')) : (t.enq ? 'Quote via WhatsApp' : money(0));
    var gb = $('[data-mini-gift]'); if (gb) gb.innerHTML = cart.length ? giftBar(t.sub, t.enq) : '';
    var foot = $('[data-mini-foot]'); if (foot) foot.hidden = !cart.length;
    var waMini = $('[data-mini-wa]'); if (waMini) waMini.href = waUrl(cartWhatsAppMessage());
  }

  function refreshCart() {
    $$('[data-cart-count]').forEach(function (b) { var n = cartCount(); b.textContent = n; b.hidden = n === 0; });
    renderMiniCart(); renderCartPage(); renderCheckoutSummary();
  }
  function changeLine(key, delta, remove) {
    var l = cart.filter(function (x) { return lineKey(x) === key; })[0]; if (!l) return;
    if (remove) cart = cart.filter(function (x) { return x !== l; });
    else { l.qty = Math.max(1, Math.min(10, l.qty + delta)); }
    saveCart();
  }
  function initCart() {
    loadCart();
    on(document, 'click', function (e) {
      var pl = e.target.closest('[data-plus-line]');
      if (pl) { changeLine(pl.closest('[data-line]').getAttribute('data-line'), parseInt(pl.getAttribute('data-plus-line'), 10)); return; }
      var rm = e.target.closest('[data-remove]');
      if (rm) {
        var key = rm.getAttribute('data-remove'), row = rm.closest('.cart-row');
        if (row) { row.classList.add('is-removing'); setTimeout(function () { changeLine(key, 0, true); toast('Removed from your bag.', 'bag'); }, 350); }
        else { changeLine(key, 0, true); }
        return;
      }
      var sv = e.target.closest('[data-save-later]');
      if (sv) { var k = sv.getAttribute('data-save-later'), l = cart.filter(function (x) { return lineKey(x) === k; })[0]; if (l) { wishToggle(l.id, true); changeLine(k, 0, true); toast('Moved to your wishlist.', 'heart'); } return; }
      var ad = e.target.closest('[data-add]');
      if (ad) { var id = ad.getAttribute('data-add'); if (byId[id]) addToCart(id, 0, ad.getAttribute('data-size') || byId[id].sizes[0], 1); }
    });
    refreshCart();
  }

  function renderCartPage() {
    var wrap = $('[data-cart-page]'); if (!wrap) return;
    var list = $('[data-cart-rows]', wrap), empty = $('[data-cart-empty]'), main = $('[data-cart-main]');
    if (empty) empty.hidden = cart.length > 0;
    if (main) main.hidden = cart.length === 0;
    if (!list) return;
    list.innerHTML = cart.map(function (l, i) {
      var p = byId[l.id], c = p.cols[l.col] || p.cols[0];
      var unit = hasPrice(p) ? money(p.price) : 'On enquiry';
      var tot = hasPrice(p) ? money(p.price * l.qty) : 'Quote';
      return '<div class="cart-row" style="animation-delay:' + i * 60 + 'ms"><a class="cart-row__img" style="--bg:' + p.bg + '" href="product.html?id=' + p.id + '"><img src="' + c.i + '" alt="' + esc(p.name) + '"></a>' +
        '<div class="info"><h3><a href="product.html?id=' + p.id + '">' + esc(p.name) + '</a></h3><div class="meta">' + esc(c.n) + '<br>Size ' + esc(l.size) + '<br>In-house alterations available</div>' +
        '<div class="acts"><button type="button" data-remove="' + lineKey(l) + '">Remove</button><button type="button" class="sv" data-save-later="' + lineKey(l) + '">Save for later</button></div></div>' +
        '<div class="qty" data-line="' + lineKey(l) + '"><button type="button" data-plus-line="-1" aria-label="Decrease">−</button><input value="' + l.qty + '" readonly aria-label="Quantity"><button type="button" data-plus-line="1" aria-label="Increase">+</button></div>' +
        '<div class="pr">' + unit + '</div><div class="tot">' + tot + '</div></div>';
    }).join('');
    renderSummary();
    var waBtn = $('[data-cart-wa]'); if (waBtn) waBtn.href = waUrl(cartWhatsAppMessage());
  }

  function renderSummary() {
    var t = totals();
    var subText = t.sub > 0 ? (money(t.sub) + (t.enq ? ' + ' + t.enq + ' enquiry' : '')) : (t.enq ? 'Quote on WhatsApp' : money(0));
    var totText = t.total > 0 ? (money(t.total) + (t.enq ? ' + ' + t.enq + ' enquiry' : '')) : (t.enq ? 'Quote on WhatsApp' : money(0));
    $$('[data-sum-sub]').forEach(function (e) { e.textContent = subText; });
    $$('[data-sum-ship]').forEach(function (e) { e.textContent = t.ship ? money(t.ship) : 'Free (Accra 72hr)'; });
    $$('[data-sum-total]').forEach(function (e) { e.textContent = totText; });
    $$('[data-sum-disc-row]').forEach(function (e) { e.hidden = !t.disc; });
    $$('[data-sum-disc]').forEach(function (e) { e.textContent = '−' + money(t.disc); });
    $$('[data-gift]').forEach(function (e) { e.innerHTML = cart.length ? giftBar(t.sub, t.enq) : ''; });
    $$('[data-place-total]').forEach(function (e) { e.textContent = totText; });
  }

  function renderCheckoutSummary() {
    var box = $('[data-co-items]'); if (!box) return;
    if (!cart.length) {
      box.innerHTML = '<p style="color:#B9BEB9;padding:10px 0">Your bag is empty. <a class="link" href="shop.html" style="color:var(--brass-l)">Browse the collection</a>.</p>';
    } else {
      box.innerHTML = cart.map(function (l) {
        var p = byId[l.id], c = p.cols[l.col] || p.cols[0];
        var pr = hasPrice(p) ? money(p.price * l.qty) : 'Enquiry';
        return '<div class="os"><div class="os__i"><img src="' + c.i + '" alt="' + esc(p.name) + '"><em>' + l.qty + '</em></div><div><b>' + esc(p.name) + '</b><span>' + esc(lineMeta(l)) + '</span></div><b style="font-family:var(--f-sans);font-size:15px">' + pr + '</b></div>';
      }).join('');
    }
    renderSummary();
  }

  function initCoupon() {
    var f = $('[data-coupon]'); if (!f) return;
    var inp = $('input', f);
    on(f, 'submit', function (e) {
      e.preventDefault();
      var v = inp.value.trim();
      if (!v) return;
      toast('Have a special bundle or Call to the Bar voucher? Mention "' + esc(v) + '" when confirming on WhatsApp.', 'tag');
    });
  }

  // wishlist
  var wish = [];
  function wishToggle(id, force) {
    var i = wish.indexOf(id), has = i > -1;
    if (force === true && has) return true;
    if (has && force !== true) wish.splice(i, 1); else if (!has) wish.push(id);
    store.set('suitup_wish', wish); refreshWish();
    return !has;
  }
  function refreshWish() {
    $$('[data-wish-count]').forEach(function (b) { b.textContent = wish.length; b.hidden = wish.length === 0; });
    $$('[data-wish]').forEach(function (b) { var on_ = wish.indexOf(b.getAttribute('data-wish')) > -1; b.classList.toggle('is-on', on_); b.setAttribute('aria-pressed', on_); });
    renderWishPage();
  }
  function initWish() {
    wish = store.get('suitup_wish', null);
    if (wish === null) { wish = []; store.set('suitup_wish', wish); }
    on(document, 'click', function (e) {
      var b = e.target.closest('[data-wish]'); if (!b) return;
      e.preventDefault();
      var id = b.getAttribute('data-wish'), added = wishToggle(id);
      b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
      if (!$('[data-wish-grid]')) toast(added ? 'Saved to your wishlist.' : 'Removed from your wishlist.', 'heart');
    });
    refreshWish();
  }

  function cardHTML(p, delayIdx) {
    var so = p.so.length === p.sizes.length;
    var c0 = p.cols[0];
    var vidSrc = c0.v || p.video || '';
    var hasAlt = !vidSrc && c0.m && c0.m !== c0.i;
    var priceHtml = hasPrice(p) ? money(p.price) : '<span class="price-enq">Price on enquiry</span>';
    var delayAttr = typeof delayIdx === 'number' ? ' style="--d:' + (delayIdx % 3) + '"' : '';
    var vidTimeMap = {
      'assets/media/navy-pinstripe-db.mp4': '#t=2',
      'assets/media/camel-pinstripe-db.mp4': '#t=3',
      'assets/media/ivory-crystal-tuxedo.mp4': '#t=3',
      'assets/media/executive-three-piece-film.mp4': '#t=4',
      'assets/media/atelier-showroom-tour.mp4': p.id === 'su12' ? '#t=25' : '#t=26',
      'assets/media/pinstripe-1200-campaign.mp4': '#t=3'
    };
    var mediaInner = vidSrc
      ? '<video class="img-a" src="' + vidSrc + (vidTimeMap[vidSrc] || '#t=2') + '" poster="' + c0.i + '" muted playsinline loop preload="metadata"></video>'
      : '<img class="img-a" src="' + c0.i + '" alt="' + esc(p.name + ' — ' + c0.n) + '" loading="lazy">' +
        (hasAlt ? '<img class="img-b" src="' + c0.m + '" alt="" loading="lazy">' : '');
    return '<article class="pcard' + (so ? ' is-soldout' : '') + (hasAlt ? ' has-alt' : '') + '" data-reveal' + delayAttr +
      ' data-id="' + p.id + '" data-no="' + p.no + '" data-cat="' + p.cat + '" data-collection="' + esc(p.collection || '') + '"' +
      ' data-price="' + (hasPrice(p) ? p.price : -1) + '" data-sizes="' + p.sizes.join(',') + '" data-soldout="' + p.so.join(',') + '"' +
      ' data-colours="' + p.cols.map(function (c) { return c.n; }).join(',') + '" data-pop="' + (100 - parseInt(p.no, 10)) + '">' +
      '<div class="pcard__media' + (p.contain ? ' is-contain' : '') + (vidSrc ? ' has-video' : '') + '" style="--bg:' + p.bg + '">' +
      '<a class="pcard__imgs" href="product.html?id=' + p.id + '" aria-label="' + esc(p.name) + '">' + mediaInner + '</a>' +
      (p.tag ? '<span class="tag' + (p.tag.indexOf('GH₵') > -1 ? ' tag--brass' : '') + '">' + esc(p.tag) + '</span>' : '') +
      '<button class="wish" data-wish="' + p.id + '" aria-label="Save to wishlist">' + icon('heart') + '</button>' +
      '<div class="pcard__quick"><span>Quick add</span><div class="sizes">' +
      p.sizes.map(function (s) { return '<button type="button" data-quick="' + p.id + '" data-size="' + esc(s) + '"' + (p.so.indexOf(s) > -1 ? ' disabled' : '') + '>' + esc(s) + '</button>'; }).join('') +
      '</div></div></div>' +
      '<div class="pcard__meta"><h3><span class="mono-no">N°' + p.no + '</span><a href="product.html?id=' + p.id + '">' + esc(p.name) + '</a></h3><span class="price">' + priceHtml + '</span></div>' +
      '<p class="pcard__sub">' + esc(p.sub) + '</p>' +
      '<div class="dots">' + p.cols.map(function (c, i) {
        return '<button type="button" style="--c:' + c.h + '" class="' + (i ? '' : 'is-on') + '" data-img="' + c.i + '" data-macro="' + (c.m || c.i) + '" data-vid="' + (c.v || '') + '" aria-label="' + esc(c.n) + '"></button>';
      }).join('') + '</div></article>';
  }

  function renderWishPage() {
    var g = $('[data-wish-grid]'); if (!g) return;
    g.innerHTML = wish.map(function (id, idx) { return byId[id] ? cardHTML(byId[id], idx) : ''; }).join('');
    var e = $('.wl-empty'); if (e) e.classList.toggle('is-on', wish.length === 0);
    var c = $('[data-wish-total]'); if (c) c.textContent = wish.length + (wish.length === 1 ? ' piece' : ' pieces');
    $$('[data-wish]', g).forEach(function (b) { b.classList.add('is-on'); });
    $$('[data-reveal]', g).forEach(function (el) { el.classList.add('is-in'); });
  }

  /* ---------------------------------------------------------------- 4. CARDS, SHOP, PRODUCT */
  function initCards() {
    on(document, 'mouseover', function (e) {
      var card = e.target.closest && e.target.closest('.pcard');
      if (card && !reduce) {
        var v = $('video.img-a', card);
        if (v && v.paused) v.play().catch(function () {});
      }
    });
    on(document, 'mouseout', function (e) {
      var card = e.target.closest && e.target.closest('.pcard');
      if (card && (!e.relatedTarget || !card.contains(e.relatedTarget))) {
        var v = $('video.img-a', card);
        if (v && !v.paused) v.pause();
      }
    });
    on(document, 'click', function (e) {
      var q = e.target.closest('[data-quick]');
      if (q && !q.disabled) {
        e.preventDefault();
        var card = q.closest('.pcard'), act = $('.dots .is-on', card), idx = act ? $$('.dots button', card).indexOf(act) : 0;
        addToCart(q.getAttribute('data-quick'), Math.max(0, idx), q.getAttribute('data-size'), 1);
        return;
      }
      var d = e.target.closest('.pcard .dots button');
      if (d) {
        var c = d.closest('.pcard'), a = $('.img-a', c), b = $('.img-b', c), vurl = d.getAttribute('data-vid');
        $$('.dots button', c).forEach(function (x) { x.classList.toggle('is-on', x === d); });
        if (a && a.tagName === 'VIDEO') {
          if (vurl) { a.src = vurl + '#t=2'; a.load(); }
          a.poster = d.getAttribute('data-img');
        } else if (a) {
          a.style.opacity = 0;
          setTimeout(function () {
            a.src = d.getAttribute('data-img');
            if (b && d.getAttribute('data-macro')) b.src = d.getAttribute('data-macro');
            a.style.opacity = '';
          }, 180);
        }
      }
    });
  }

  function initShop() {
    var grid = $('[data-shop-grid]'); if (!grid) return;
    // Populate dynamically from SUITUP_PRODUCTS (single source of truth)
    var banner = $('.shop-banner', grid), none = $('.noresult', grid);
    var cardsHtml = PRODUCTS.map(function (p, i) { return cardHTML(p, i); }).join('');
    grid.innerHTML = cardsHtml + (banner ? banner.outerHTML : '') + (none ? none.outerHTML : '<div class="noresult"><h3>No pieces match</h3><p class="lead">Try clearing one of the filters or resetting.</p><button class="btn mt-m" data-reset>Reset filters</button></div>');
    banner = $('.shop-banner', grid);
    none = $('.noresult', grid);
    var cards = $$('.pcard', grid);

    var PAGE = 12, shown = PAGE;
    var f = { cat: 'all', size: [], col: [], collection: [], min: 0, max: 1500, pricedOnly: false, sort: 'new', q: '' };
    var qs = new URLSearchParams(location.search);
    if (qs.get('cat')) f.cat = qs.get('cat');
    if (qs.get('q')) f.q = qs.get('q').trim().toLowerCase();
    var minI = $('[data-min]'), maxI = $('[data-max]'), fill = $('.range__fill');

    function priceUI() {
      if (!minI || !maxI || !fill) return;
      var lo = parseInt(minI.value, 10), hi = parseInt(maxI.value, 10);
      if (lo > hi - 100) {
        if (document.activeElement === minI) { lo = hi - 100; minI.value = lo; }
        else { hi = lo + 100; maxI.value = hi; }
      }
      f.min = lo; f.max = hi;
      var r = parseInt(minI.max, 10) - parseInt(minI.min, 10);
      fill.style.left = ((lo - minI.min) / r * 100) + '%';
      fill.style.right = (100 - (hi - minI.min) / r * 100) + '%';
      if ($('[data-min-v]')) $('[data-min-v]').textContent = money(lo);
      if ($('[data-max-v]')) $('[data-max-v]').textContent = money(hi);
    }

    function match(c) {
      var d = c.dataset;
      if (f.cat !== 'all' && d.cat !== f.cat) return false;
      var price = +d.price;
      if (f.pricedOnly && price < 0) return false;
      if (price >= 0 && (price < f.min || price > f.max)) return false;
      if (f.size.length) {
        var avail = d.sizes.split(',').filter(function (s) { return d.soldout.split(',').indexOf(s) < 0; });
        if (!f.size.some(function (s) { return avail.indexOf(s) > -1; })) return false;
      }
      if (f.col.length && !f.col.some(function (c2) { return d.colours.toLowerCase().indexOf(c2.toLowerCase()) > -1; })) return false;
      if (f.collection.length && f.collection.indexOf(d.collection) < 0) return false;
      if (f.q) {
        var p = byId[d.id];
        var hay = (p.name + ' ' + p.cat + ' ' + p.collection + ' ' + p.sub + ' ' + d.colours).toLowerCase();
        if (hay.indexOf(f.q) < 0) return false;
      }
      return true;
    }

    function sortFn(a, b) {
      var A = a.dataset, B = b.dataset;
      if (f.sort === 'low') return (+A.price < 0 ? 999999 : +A.price) - (+B.price < 0 ? 999999 : +B.price);
      if (f.sort === 'high') return (+B.price < 0 ? -1 : +B.price) - (+A.price < 0 ? -1 : +A.price);
      if (f.sort === 'pop') return B.pop - A.pop;
      return A.no - B.no;
    }

    function chips() {
      var box = $('[data-chips]'); if (!box) return;
      var h = '';
      if (f.cat !== 'all') h += '<button class="fchip" data-rm="cat">' + esc(f.cat) + ' ' + icon('close') + '</button>';
      if (f.q) h += '<button class="fchip" data-rm="q">“' + esc(f.q) + '” ' + icon('close') + '</button>';
      f.size.forEach(function (s) { h += '<button class="fchip" data-rm="size" data-v="' + esc(s) + '">Size ' + esc(s) + ' ' + icon('close') + '</button>'; });
      f.col.forEach(function (s) { h += '<button class="fchip" data-rm="col" data-v="' + esc(s) + '">' + esc(s) + ' ' + icon('close') + '</button>'; });
      f.collection.forEach(function (s) { h += '<button class="fchip" data-rm="collection" data-v="' + esc(s) + '">' + esc(s) + ' ' + icon('close') + '</button>'; });
      if (f.pricedOnly) h += '<button class="fchip" data-rm="pricedOnly">Published GH₵ price ' + icon('close') + '</button>';
      if (h) h += '<button class="clear-all" data-rm="all">Clear all</button>';
      box.innerHTML = h;
    }

    function render(animate) {
      var vis = cards.filter(match).sort(sortFn);
      cards.forEach(function (c) { c.hidden = true; });
      vis.forEach(function (c, i) {
        grid.appendChild(c);
        c.hidden = i >= shown;
        c.classList.add('is-in');
        if (animate) c.style.animationDelay = (i % 12) * 35 + 'ms';
      });
      if (banner) {
        var anchor = vis.slice(0, shown)[5];
        if (vis.length > 5 && anchor) { grid.insertBefore(banner, anchor); banner.hidden = false; }
        else if (vis.length > 0) { grid.appendChild(banner); banner.hidden = false; }
        else banner.hidden = true;
      }
      if (none) grid.appendChild(none);
      if (animate) { grid.classList.remove('is-filtering'); void grid.offsetWidth; grid.classList.add('is-filtering'); }
      if (none) none.classList.toggle('is-on', vis.length === 0);
      var s = Math.min(shown, vis.length);
      $$('[data-count]').forEach(function (e) { e.textContent = s; });
      $$('[data-total]').forEach(function (e) { e.textContent = vis.length; });
      var bar = $('.pager__bar i'); if (bar) bar.style.width = (vis.length ? s / vis.length * 100 : 0) + '%';
      var more = $('[data-more]');
      if (more) { more.hidden = vis.length <= shown; more.textContent = 'Load ' + Math.min(PAGE, vis.length - shown) + ' more'; }
      $$('.fcats a').forEach(function (a) { a.classList.toggle('is-on', a.getAttribute('data-cat') === f.cat); });
      chips();
    }

    $$('.fcats a').forEach(function (a) {
      on(a, 'click', function (e) { e.preventDefault(); f.cat = a.getAttribute('data-cat'); shown = PAGE; render(true); });
    });
    $$('[data-f]').forEach(function (inp) {
      on(inp, 'change', function () {
        var k = inp.getAttribute('data-f'), v = inp.value;
        if (k === 'pricedOnly') f.pricedOnly = inp.checked;
        else { var arr = f[k], i = arr.indexOf(v); if (inp.checked && i < 0) arr.push(v); if (!inp.checked && i > -1) arr.splice(i, 1); }
        shown = PAGE; render(true);
      });
    });
    on(minI, 'input', function () { priceUI(); }); on(maxI, 'input', function () { priceUI(); });
    on(minI, 'change', function () { shown = PAGE; render(true); }); on(maxI, 'change', function () { shown = PAGE; render(true); });
    on($('[data-sort]'), 'change', function (e) { f.sort = e.target.value; render(true); });
    on($('[data-more]'), 'click', function () { shown += PAGE; render(true); });
    on(document, 'click', function (e) {
      var r = e.target.closest('[data-rm]'); if (!r) return;
      var k = r.getAttribute('data-rm'), v = r.getAttribute('data-v');
      if (k === 'all') {
        f.cat = 'all'; f.q = ''; f.size = []; f.col = []; f.collection = []; f.pricedOnly = false;
        $$('[data-f]').forEach(function (i) { i.checked = false; });
      } else if (k === 'cat') f.cat = 'all';
      else if (k === 'q') f.q = '';
      else if (k === 'pricedOnly') { f.pricedOnly = false; var cb = $('[data-f=pricedOnly]'); if (cb) cb.checked = false; }
      else if (f[k]) {
        f[k].splice(f[k].indexOf(v), 1);
        var inp = $$('[data-f=' + k + ']').filter(function (i) { return i.value === v; })[0];
        if (inp) inp.checked = false;
      }
      shown = PAGE; render(true);
    });
    on($('[data-reset]'), 'click', function () { var x = $('[data-rm=all]'); if (x) x.click(); else { f.cat = 'all'; render(true); } });
    $$('[data-dens]').forEach(function (b) {
      on(b, 'click', function () {
        grid.style.setProperty('--cols', b.getAttribute('data-dens'));
        $$('[data-dens]').forEach(function (x) { x.classList.toggle('is-on', x === b); });
      });
    });
    priceUI(); render(false);
    refreshWish();
  }

  function initProduct() {
    var root = $('[data-product]'); if (!root) return;
    var qs = new URLSearchParams(location.search);
    var pid = qs.get('id') || root.getAttribute('data-product') || 'su01';
    var p = byId[pid] || PRODUCTS[0];
    if (!p) return;
    root.setAttribute('data-product', p.id);

    // Update page title & breadcrumbs
    document.title = p.name + ' | SUIT UP! Ghana';
    var catLabelMap = { suits: 'Suits', tuxedos: 'Tuxedos', shirts: 'Shirts', knitwear: 'Knitwear', accessories: 'Accessories', bespoke: 'Bespoke' };
    var catCrumb = $('[data-p-catcrumb]');
    if (catCrumb) { catCrumb.textContent = catLabelMap[p.cat] || p.cat; catCrumb.href = 'shop.html?cat=' + p.cat; }
    var nameCrumb = $('[data-p-namecrumb]'); if (nameCrumb) nameCrumb.textContent = p.name;

    // Populate product details
    if ($('[data-p-eyebrow]')) $('[data-p-eyebrow]').textContent = 'N°' + p.no + ' · ' + (p.collection || 'Suit Up GH');
    if ($('[data-p-title]')) $('[data-p-title]').textContent = p.name;
    if ($('[data-p-price]')) $('[data-p-price]').textContent = money(p.price);
    if ($('[data-p-pricenote]')) $('[data-p-pricenote]').textContent = p.priceNote || '';
    if ($('[data-p-desc]')) $('[data-p-desc]').textContent = p.desc;
    if ($('[data-p-cloth]')) $('[data-p-cloth]').textContent = p.cloth;
    if ($('[data-p-fit]')) $('[data-p-fit]').textContent = p.fit;
    if ($('[data-p-care]')) $('[data-p-care]').textContent = p.care;
    if ($('.buybar b')) $('.buybar b').textContent = p.name;
    if ($('[data-buybar-price]')) $('[data-buybar-price]').textContent = money(p.price);
    var wishBig = $('.wishbig', root); if (wishBig) wishBig.setAttribute('data-wish', p.id);

    // Build media slides
    var slides = [{ type: 'garm', src: p.cols[0].i, label: p.cols[0].n }];
    if (p.gallery && p.gallery.length) {
      p.gallery.forEach(function (g) { slides.push(g); });
    } else {
      p.cols.slice(1).forEach(function (c) { slides.push({ type: 'img', src: c.i, label: c.n }); });
    }

    var stage = $('.stage', root), garm = $('.garm', stage), full = $('.full', stage), vid = $('.stage__vid', stage);
    var thumbsWrap = $('.gallery__thumbs', root);
    var tagEl = $('.tag', stage);
    if (tagEl) {
      if (p.tag) { tagEl.textContent = p.tag; tagEl.hidden = false; }
      else tagEl.hidden = true;
    }

    thumbsWrap.innerHTML = slides.map(function (s, idx) {
      if (s.type === 'garm') return '<button class="is-on garm" aria-label="Show main photo"><img src="' + s.src + '" alt="' + esc(p.name) + '"></button>';
      if (s.type === 'video') return '<button aria-label="Play ' + esc(s.label || 'reel') + '"><img src="' + p.cols[0].i + '" alt=""><span class="vbadge">REEL</span></button>';
      return '<button aria-label="Show ' + esc(s.label || 'angle') + '"><img src="' + s.src + '" alt=""></button>';
    }).join('');

    var thumbs = $$('.gallery__thumbs button', root);
    var st = { col: 0, size: '', qty: 1, slide: 0 };
    if (garm) garm.src = p.cols[0].i;

    function show(i) {
      st.slide = (i + slides.length) % slides.length;
      var d = slides[st.slide];
      stage.classList.remove('is-zoom');
      if (vid && !vid.paused) vid.pause();
      if (d.type === 'garm') {
        stage.classList.remove('is-detail', 'is-video');
      } else if (d.type === 'video') {
        stage.classList.remove('is-detail');
        stage.classList.add('is-video');
        if (vid) {
          if (vid.getAttribute('src') !== d.src) { vid.src = d.src; vid.load(); }
          vid.play().catch(function () {});
        }
      } else {
        stage.classList.remove('is-video');
        stage.classList.add('is-detail');
        if (full) full.src = d.src;
      }
      thumbs.forEach(function (t, j) { t.classList.toggle('is-on', j === st.slide); });
      var cnt = $('.stage__count', stage);
      if (cnt) cnt.textContent = (st.slide + 1) + ' / ' + slides.length;
    }

    thumbs.forEach(function (t, i) { on(t, 'click', function () { show(i); }); });
    on($('[data-prev]', stage), 'click', function (e) { e.stopPropagation(); show(st.slide - 1); });
    on($('[data-next]', stage), 'click', function (e) { e.stopPropagation(); show(st.slide + 1); });
    on(stage, 'click', function () { if (!stage.classList.contains('is-video')) stage.classList.toggle('is-zoom'); });
    on(stage, 'mousemove', function (e) {
      if (!stage.classList.contains('is-zoom')) return;
      var r = stage.getBoundingClientRect();
      stage.style.setProperty('--zx', ((e.clientX - r.left) / r.width * 100) + '%');
      stage.style.setProperty('--zy', ((e.clientY - r.top) / r.height * 100) + '%');
    });
    on(stage, 'mouseleave', function () { stage.classList.remove('is-zoom'); });

    // Render Colour Swatches
    var swBox = $('.swatches', root);
    if ($('[data-col-name]', root)) $('[data-col-name]', root).textContent = p.cols[0].n;
    if (swBox) {
      swBox.innerHTML = p.cols.map(function (c, i) {
        return '<button type="button" class="' + (i === 0 ? 'is-on' : '') + '" style="--c:' + c.h + '" aria-label="' + esc(c.n) + '"></button>';
      }).join('');
      $$('.swatches button', root).forEach(function (b, i) {
        on(b, 'click', function () {
          st.col = i;
          $$('.swatches button', root).forEach(function (x) { x.classList.toggle('is-on', x === b); });
          $('[data-col-name]', root).textContent = p.cols[i].n;
          garm.src = p.cols[i].i;
          var th = $('.gallery__thumbs .garm img', root); if (th) th.src = p.cols[i].i;
          show(0);
          updateWA();
        });
      });
    }

    // Render Size Grid
    var sgBox = $('.sizegrid', root);
    if (sgBox) {
      sgBox.innerHTML = p.sizes.map(function (s) {
        var dis = p.so.indexOf(s) > -1;
        return '<button type="button" data-size="' + esc(s) + '"' + (dis ? ' disabled' : '') + '>' + esc(s) + '</button>';
      }).join('');
    }
    var sg = $$('.sizegrid button', root), note = $('.stocknote', root);
    sg.forEach(function (b) {
      on(b, 'click', function () {
        sg.forEach(function (x) { x.classList.toggle('is-on', x === b); });
        st.size = b.getAttribute('data-size');
        $('[data-size-name]', root).textContent = st.size;
        if (note) note.textContent = 'Available at Dansoman Showroom & for 72-hour Accra delivery.';
        $$('[data-size-err]', root).forEach(function (e) { e.hidden = true; });
        updateWA();
      });
    });
    // Auto-select single-size items (e.g., One Size / Custom Fit)
    if (sg.length === 1) sg[0].click();

    var qi = $('.qty input', root);
    on(qi, 'change', function () { st.qty = parseInt(qi.value, 10) || 1; updateWA(); });

    // Update Add & WhatsApp buttons
    function updateWA() {
      var colName = (p.cols[st.col] || p.cols[0]).n;
      var szLabel = st.size || 'Not selected yet';
      var priceStr = hasPrice(p) ? money(p.price) : 'Price on enquiry';
      var msg = 'Hello Suit Up Ghana (@_suitupgh), I am interested in:\n• Product: ' + p.name + ' (N°' + p.no + ')\n• Colour: ' + colName + '\n• Size: ' + szLabel + '\n• Qty: ' + st.qty + '\n• Listed: ' + priceStr + '\nPlease confirm availability.';
      $$('[data-p-wa]').forEach(function (a) { a.href = waUrl(msg); });
      $$('[data-add-main]').forEach(function (b) {
        b.textContent = hasPrice(p) ? ('Add to bag · ' + money(p.price)) : 'Add to enquiry bag';
      });
    }
    updateWA();

    function add(btn) {
      if (!st.size) {
        var e = $('[data-size-err]', root); if (e) e.hidden = false;
        if (sgBox) {
          sgBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
          sgBox.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'translateX(0)' }], { duration: 360 });
        }
        return;
      }
      btn.classList.add('is-loading');
      setTimeout(function () {
        btn.classList.remove('is-loading');
        addToCart(p.id, st.col, st.size, st.qty, true);
        renderMiniCart();
        openPanel($('#drawer-cart'));
      }, 450);
    }
    $$('[data-add-main]').forEach(function (b) { on(b, 'click', function () { add(b); }); });

    var bar = $('.buybar'), mainBtn = $('[data-add-main]');
    if (bar && mainBtn && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (en) {
        bar.classList.toggle('is-on', !en[0].isIntersecting && en[0].boundingClientRect.top < 0);
      }).observe(mainBtn);
    }

    // Size finder (EU 46-58 for suits, M-2XL for shirts)
    var sf = $('[data-sizefinder]');
    on(sf, 'submit', function (e) {
      e.preventDefault();
      var h = +$('[name=h]', sf).value, c = +$('[name=c]', sf).value, fit = $('[name=fit]', sf).value, out = $('[data-size-out]');
      if (!h || !c) { out.textContent = 'Please enter your height and chest measurement.'; return; }
      var isEU = p.sizes.indexOf('46') > -1;
      if (isEU) {
        var eu = ['46', '48', '50', '52', '54', '56', '58'];
        var idx = c < 92 ? 0 : c < 96 ? 1 : c < 100 ? 2 : c < 104 ? 3 : c < 108 ? 4 : c < 114 ? 5 : 6;
        if (fit === 'relaxed') idx = Math.min(6, idx + 1);
        var rec = eu[idx];
        out.innerHTML = 'We recommend <b>EU size ' + rec + '</b>. Complimentary sleeve and trouser hem adjustments are done in-house at Dansoman Control.';
        var btn = $$('.sizegrid button', root).filter(function (b) { return b.getAttribute('data-size') === rec; })[0];
        if (btn && !btn.disabled) setTimeout(function () { btn.click(); }, 350);
      } else {
        var szs = ['M', 'L', 'XL', '2XL'];
        var idx2 = c < 98 ? 0 : c < 106 ? 1 : c < 114 ? 2 : 3;
        if (fit === 'relaxed') idx2 = Math.min(3, idx2 + 1);
        var rec2 = szs[idx2];
        out.innerHTML = 'We recommend <b>size ' + rec2 + '</b>.';
        var btn2 = $$('.sizegrid button', root).filter(function (b) { return b.getAttribute('data-size') === rec2; })[0];
        if (btn2 && !btn2.disabled) setTimeout(function () { btn2.click(); }, 350);
      }
    });

    // Related products
    var relGrid = $('[data-related-grid]');
    if (relGrid) {
      var rels = PRODUCTS.filter(function (x) { return x.id !== p.id; }).slice(0, 4);
      relGrid.innerHTML = rels.map(function (r, idx) { return cardHTML(r, idx); }).join('');
      $$('[data-reveal]', relGrid).forEach(function (el) { el.classList.add('is-in'); });
    }

    refreshWish();
    show(p.video ? 1 : 0);
  }

  /* ---------------------------------------------------------------- 5. FORMS + CHECKOUT */
  function validateField(wrap) {
    var el = $('input,select,textarea', wrap); if (!el) return true;
    var v = el.value.trim(), ok = true, msg = 'This field is required.';
    if (el.type === 'checkbox') ok = el.checked;
    else if (el.required && !v) ok = false;
    else if (v && el.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^@\s@]+$/.test(v)) { ok = false; msg = 'Please enter a valid email address.'; }
    else if (v && el.hasAttribute('minlength') && v.length < +el.getAttribute('minlength')) { ok = false; msg = 'Please use at least ' + el.getAttribute('minlength') + ' characters.'; }
    var er = $('.err', wrap); if (er) er.textContent = msg;
    wrap.classList.toggle('is-bad', !ok); return ok;
  }
  function validateGroup(scope) {
    var bad = null;
    $$('.field', scope).forEach(function (w) { if (!$('[required]', w)) return; if (!validateField(w) && !bad) bad = w; });
    if (bad) { bad.scrollIntoView({ behavior: 'smooth', block: 'center' }); var i = $('input,select,textarea', bad); if (i) setTimeout(function () { i.focus({ preventScroll: true }); }, 350); }
    return !bad;
  }
  function initForms() {
    $$('.field').forEach(function (w) {
      var i = $('input,select,textarea', w);
      if (i) {
        on(i, 'blur', function () { if (i.value || w.classList.contains('is-bad')) validateField(w); });
        on(i, 'input', function () { if (w.classList.contains('is-bad')) validateField(w); });
      }
    });
    $$('form[data-validate]').forEach(function (f) {
      f.setAttribute('novalidate', '');
      on(f, 'submit', function (e) {
        e.preventDefault();
        if (!validateGroup(f)) return;
        var btn = $('[type=submit]', f); if (btn) btn.classList.add('is-loading');
        setTimeout(function () {
          if (btn) btn.classList.remove('is-loading');
          if (f.hasAttribute('data-wa-form')) {
            var vals = [];
            $$('input,select,textarea', f).forEach(function (el) {
              var lbl = el.closest('.field');
              var k = lbl ? ($('span', lbl) ? $('span', lbl).textContent : el.name) : el.name;
              if (el.type === 'radio' && !el.checked) return;
              if (el.value && el.value.trim()) vals.push(k + ': ' + el.value.trim());
            });
            var sum = $('[data-book-sum]');
            if (sum) vals.unshift('Slot: ' + sum.textContent);
            var okEl = $('.form-ok', f.parentNode) || $('.form-ok', f);
            if (okEl) {
              okEl.innerHTML = 'Request prepared! <a class="link" style="margin-left:8px" target="_blank" rel="noopener" href="' + waUrl('Hello Suit Up Ghana (@_suitupgh):\n' + vals.join('\n')) + '">Send directly on WhatsApp (+233 20 910 5097) →</a>';
              okEl.classList.add('is-on');
            }
            toast('Ready to confirm via WhatsApp or email.');
            return;
          }
          var go = f.getAttribute('data-redirect'); if (go) { window.location.href = go; return; }
          var ok = $('.form-ok', f.parentNode) || $('.form-ok', f); if (ok) { ok.classList.add('is-on'); }
          toast(f.getAttribute('data-success') || 'Thank you. Message prepared for Suit Up GH.');
          if (f.hasAttribute('data-reset')) f.reset();
        }, 450);
      });
    });
    $$('.nl-form').forEach(function (f) {
      on(f, 'submit', function (e) {
        e.preventDefault();
        var i = $('input', f), m = f.parentNode.querySelector('.nl-msg');
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(i.value.trim())) { if (m) { m.className = 'nl-msg err'; m.textContent = 'Please enter a valid email address.'; } return; }
        if (m) { m.className = 'nl-msg ok'; m.textContent = 'Thank you. Follow @_suitupgh on Instagram for new drops.'; }
        toast('Subscribed to Suit Up GH updates.', 'mail'); i.value = '';
      });
    });
  }

  function initCheckout() {
    var wrap = $('[data-checkout]'); if (!wrap) return;
    var panels = $$('.co-panel', wrap), steps = $$('.co-steps li'), cur = 0;
    function go(i) {
      cur = i;
      panels.forEach(function (p, j) { p.classList.toggle('is-on', j === i); });
      steps.forEach(function (s, j) { s.classList.toggle('is-on', j === i); s.classList.toggle('is-done', j < i); });
      if (i === 3) fillReview();
      window.scrollTo({ top: wrap.getBoundingClientRect().top + window.scrollY - 120, behavior: reduce ? 'auto' : 'smooth' });
    }
    function fillReview() {
      var v = function (n) { var e = $('[name=' + n + ']', wrap); return e ? e.value : ''; };
      var d = $('[name=delivery]:checked', wrap), dn = d ? d.getAttribute('data-name') : '72-Hour Accra Delivery';
      var pm = $('[name=paymode]:checked', wrap), pmn = pm ? pm.getAttribute('data-name') : 'WhatsApp & Mobile Money Confirmation';
      $('[data-rv-contact]').textContent = v('email') + (v('phone') ? ' · ' + v('phone') : '');
      $('[data-rv-ship]').textContent = [v('first') + ' ' + v('last'), v('address'), v('city')].filter(Boolean).join(', ');
      $('[data-rv-method]').textContent = dn;
      $('[data-rv-pay]').textContent = pmn;
    }
    $$('[data-next]', wrap).forEach(function (b) { on(b, 'click', function () { var pnl = panels[cur]; if (validateGroup(pnl)) go(cur + 1); }); });
    $$('[data-back]', wrap).forEach(function (b) { on(b, 'click', function () { go(Math.max(0, cur - 1)); }); });
    $$('[data-goto]', wrap).forEach(function (b) { on(b, 'click', function () { go(+b.getAttribute('data-goto')); }); });
    $$('[name=delivery]', wrap).forEach(function (r) { on(r, 'change', function () { var s = state(); s.express = r.value === 'express'; store.set('suitup_state', s); renderSummary(); }); });
    var s0 = state(); var cur0 = $$('[name=delivery]', wrap).filter(function (r) { return r.value === (s0.express ? 'express' : 'standard'); })[0]; if (cur0) cur0.checked = true;
    on($('[data-place]', wrap), 'click', function () {
      var agree = $('[data-co-agree]', wrap);
      if (agree && !agree.checked) { toast('Please accept the bespoke & exchange policy to continue.', 'close'); return; }
      var b = this; b.classList.add('is-loading');
      var orderNo = 'SU-' + (26000 + Math.floor(Math.random() * 900));
      var waTxt = cartWhatsAppMessage() + '\nOrder Ref: ' + orderNo;
      store.set('suitup_order_no', orderNo);
      store.set('suitup_last', { total: totals().total, items: cart.length, wa: waTxt });
      setTimeout(function () {
        cart = []; store.set('suitup_cart', cart); store.set('suitup_state', { coupon: '', express: false });
        window.location.href = 'order-complete.html';
      }, 650);
    });
    on($('[data-sum-toggle]'), 'click', function () { var b = $('[data-sum-box]'); b.hidden = !b.hidden; });
    go(0);
  }

  function initOrderComplete() {
    var n = $('[data-order-no]'); if (!n) return;
    var o = store.get('suitup_order_no', 'SU-26101');
    n.textContent = o;
    var last = store.get('suitup_last', null);
    var waBtn = $('[data-order-wa]');
    if (waBtn) waBtn.href = waUrl((last && last.wa) ? last.wa : ('Hello Suit Up Ghana, confirming order reference ' + o));
    var d = new Date(); d.setDate(d.getDate() + 3);
    var e = $('[data-eta]'); if (e) e.textContent = d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  }

  /* ---------------------------------------------------------------- 6. PAGE MODULES */
  function initIndex() {
    var rows = $$('.idx__row'); if (!rows.length) return;
    var g = $('.idx__g'), img = $('img', g), nm = $('[data-ix-name]'), pr = $('[data-ix-price]'), sub = $('[data-ix-sub]'), no = $('[data-ix-no]'), add = $('[data-ix-add]'), link = $('[data-ix-link]');
    rows.forEach(function (r) {
      function set() {
        rows.forEach(function (x) { x.classList.toggle('is-on', x === r); });
        var p = byId[r.getAttribute('data-id')]; if (!p) return;
        g.classList.add('swap');
        setTimeout(function () {
          img.src = p.cols[0].i;
          img.alt = p.name;
          nm.textContent = p.name;
          pr.textContent = money(p.price);
          sub.textContent = p.sub;
          no.textContent = 'Piece ' + p.no + ' of ' + PRODUCTS.length;
          add.setAttribute('data-add', p.id);
          add.setAttribute('data-size', p.sizes[2] || p.sizes[0]);
          add.textContent = hasPrice(p) ? 'Add to bag' : 'Add to enquiry';
          if (link) link.href = 'product.html?id=' + p.id;
          g.classList.remove('swap');
        }, 180);
      }
      on(r, 'mouseenter', set); on(r, 'focus', set);
    });
  }

  function initReels() {
    var grid = $('[data-reels-grid]');
    if (grid && window.SUITUP_REELS) {
      grid.innerHTML = window.SUITUP_REELS.map(function (r, idx) {
        return '<article class="reel-card" data-reveal style="--d:' + (idx % 3) + '">' +
          '<div class="reel-card__media">' +
          '<span class="reel-card__tag">' + esc(r.tag) + '</span>' +
          '<div class="reel-ctrl"><button type="button" data-reel-play aria-label="Play or pause reel">▶</button><button type="button" data-reel-mute aria-label="Unmute reel">🔇</button></div>' +
          '<video src="' + r.src + '" poster="' + r.poster + '" playsinline muted loop preload="metadata"></video>' +
          '</div>' +
          '<div class="reel-card__body"><h3>' + esc(r.title) + '</h3><p>' + esc(r.caption) + '</p>' +
          '<div class="reel-card__act"><a class="link" href="product.html?id=' + r.productId + '" style="color:var(--brass-l)">View piece ' + icon('arrow') + '</a>' +
          '<a class="btn btn--brass btn--sm" target="_blank" rel="noopener" href="' + waUrl('Hello Suit Up Ghana, I saw your "' + r.title + '" reel and would like to enquire.') + '">WhatsApp</a></div></div></article>';
      }).join('');
    }
    // Bind play/pause & mute toggles on all video reels including hero reel
    on(document, 'click', function (e) {
      var pb = e.target.closest('[data-reel-play]');
      if (pb) {
        var box = pb.closest('.reel-card__media,.hero-su__reel');
        var v = $('video', box);
        if (v) {
          if (v.paused) { v.play().catch(function () {}); pb.textContent = '❚❚'; }
          else { v.pause(); pb.textContent = '▶'; }
        }
        return;
      }
      var mb = e.target.closest('[data-reel-mute]');
      if (mb) {
        var box2 = mb.closest('.reel-card__media,.hero-su__reel');
        var v2 = $('video', box2);
        if (v2) { v2.muted = !v2.muted; mb.textContent = v2.muted ? '🔇' : '🔊'; }
      }
    });
  }

  function initBooking() {
    var bk = $('[data-booking]'); if (!bk) return;
    var daysBox = $('[data-days]', bk), slotsBox = $('[data-slots]', bk), btn = $('[data-book-btn]', bk), sum = $$('[data-book-sum]');
    var mode = 'Dansoman Showroom', day = null, slot = null;
    var d = new Date(); d.setHours(0, 0, 0, 0);
    var list = [], i = 1;
    while (list.length < 6) {
      var x = new Date(d); x.setDate(d.getDate() + i); i++;
      list.push(x); // Open 7 days: Mon-Sat 8am-6pm, Sun 1pm-7pm
    }
    var wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], mn = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    var weekdayTimes = ['09:00', '10:30', '12:00', '14:00', '15:30', '17:00'];
    var sundayTimes = ['13:30', '14:30', '15:30', '16:30', '17:30', '18:15'];

    if ($('[data-month]', bk)) $('[data-month]', bk).textContent = mn[list[0].getMonth()] + ' ' + list[0].getFullYear();
    daysBox.innerHTML = list.map(function (x, k) {
      return '<button type="button" data-k="' + k + '">' + wd[x.getDay()] + '<b>' + x.getDate() + '</b></button>';
    }).join('');

    function label() {
      if (!day || !slot) return 'Choose a day and a time';
      return mode + ', ' + wd[day.getDay()] + ' ' + day.getDate() + ' ' + mn[day.getMonth()].slice(0, 3) + ' at ' + slot;
    }
    function upd() {
      if (btn) {
        btn.textContent = day && slot ? 'Book ' + wd[day.getDay()] + ' ' + day.getDate() + ' at ' + slot + ' via WhatsApp' : 'Choose a day and time';
        btn.disabled = !(day && slot);
      }
      sum.forEach(function (s) { s.textContent = label(); });
    }
    function slots() {
      var times = day.getDay() === 0 ? sundayTimes : weekdayTimes;
      slotsBox.innerHTML = times.map(function (t) {
        return '<button type="button" data-t="' + t + '">' + t + '</button>';
      }).join('');
      slot = null; upd();
    }
    on(daysBox, 'click', function (e) {
      var b = e.target.closest('button'); if (!b || b.disabled) return;
      $$('button', daysBox).forEach(function (x) { x.classList.toggle('is-on', x === b); });
      day = list[+b.getAttribute('data-k')]; slots();
    });
    on(slotsBox, 'click', function (e) {
      var b = e.target.closest('button'); if (!b || b.disabled) return;
      $$('button', slotsBox).forEach(function (x) { x.classList.toggle('is-on', x === b); });
      slot = b.getAttribute('data-t'); upd();
    });
    $$('[data-mode]', bk).forEach(function (b) {
      on(b, 'click', function () {
        $$('[data-mode]', bk).forEach(function (x) { x.classList.toggle('is-on', x === b); });
        mode = b.getAttribute('data-mode'); upd();
      });
    });
    on(btn, 'click', function (e) {
      if (btn.getAttribute('data-goto')) {
        var t = document.querySelector(btn.getAttribute('data-goto'));
        if (t) { e.preventDefault(); t.scrollIntoView({ behavior: 'smooth' }); }
      } else {
        window.open(waUrl('Hello Suit Up Ghana (@_suitupgh), I would like to book a fitting:\n• ' + label()), '_blank', 'noopener');
        toast('Opening WhatsApp to confirm: ' + label(), 'cal');
      }
    });
    daysBox.querySelector('button').click();
    slotsBox.querySelector('button:not(:disabled)').click();
    upd();
  }

  function initJournal() {
    var grid = $('[data-journal]'); if (!grid) return;
    var cards = $$('.jcard', grid);
    $$('[data-filter]').forEach(function (b) {
      on(b, 'click', function () {
        $$('[data-filter]').forEach(function (x) { x.classList.toggle('is-on', x === b); });
        var k = b.getAttribute('data-filter');
        cards.forEach(function (c) { c.hidden = !(k === 'all' || c.getAttribute('data-cat') === k); });
        grid.classList.remove('is-filtering'); void grid.offsetWidth; grid.classList.add('is-filtering');
      });
    });
  }
  function initFaq() {
    var wrap = $('[data-faq]'); if (!wrap) return;
    var items = $$('.acc__item', wrap), groups = $$('.faq-group', wrap), none = $('.faq-none');
    var cat = 'all', q = '';
    function apply() {
      var n = 0;
      items.forEach(function (it) { var g = it.closest('.faq-group').getAttribute('data-g'), t = it.textContent.toLowerCase(); var ok = (cat === 'all' || g === cat) && (!q || t.indexOf(q) > -1); it.hidden = !ok; if (ok) n++; });
      groups.forEach(function (g) { g.hidden = !$$('.acc__item', g).some(function (i) { return !i.hidden; }); });
      if (none) none.style.display = n ? 'none' : 'block';
    }
    on($('[data-faq-search]'), 'input', function (e) { q = e.target.value.trim().toLowerCase(); apply(); });
    $$('[data-faq-cat]').forEach(function (b) {
      on(b, 'click', function () { $$('[data-faq-cat]').forEach(function (x) { x.classList.toggle('is-on', x === b); }); cat = b.getAttribute('data-faq-cat'); apply(); });
    });
  }
  function initAccount() {
    $$('[data-acct]').forEach(function (b) {
      on(b, 'click', function () {
        $$('[data-acct]').forEach(function (x) { x.classList.toggle('is-on', x === b); });
        $$('.tabpane').forEach(function (p) { p.classList.toggle('is-on', p.id === b.getAttribute('data-acct')); });
        var p = document.getElementById(b.getAttribute('data-acct')); if (p && window.innerWidth < 992) p.scrollIntoView({ behavior: 'smooth' });
      });
    });
    var at = $$('[data-auth]');
    at.forEach(function (b) {
      on(b, 'click', function () {
        at.forEach(function (x) { x.classList.toggle('is-on', x === b); });
        $$('.auth-pane').forEach(function (p) { p.hidden = p.id !== b.getAttribute('data-auth'); });
      });
    });
    if (location.hash === '#register') { var r = $('[data-auth=register]'); if (r) r.click(); }
    var lo = $('[data-logout]'); on(lo, 'click', function () { toast('Client portal preview signed out.', 'user'); });
  }
  function initPost() {
    var bar = $('.progress i'), art = $('.prose'); if (!bar || !art) return;
    function upd() { var r = art.getBoundingClientRect(), h = art.offsetHeight, p = Math.min(1, Math.max(0, (-r.top + window.innerHeight * .3) / h)); bar.style.width = (p * 100) + '%'; }
    on(window, 'scroll', upd, { passive: true }); upd();
    $$('[data-copy]').forEach(function (b) { on(b, 'click', function () { try { navigator.clipboard.writeText(location.href); } catch (e) {} toast('Link copied to clipboard.', 'link'); }); });
  }

  /* ---------------------------------------------------------------- 7. MOTION */
  function splitWords() {
    $$('.split-words').forEach(function (el) {
      var i = 0;
      function walk(node) {
        Array.prototype.slice.call(node.childNodes).forEach(function (n) {
          if (n.nodeType === 3) {
            var frag = document.createDocumentFragment();
            n.textContent.split(/(\s+)/).forEach(function (w) {
              if (!w) return; if (/^\s+$/.test(w)) { frag.appendChild(document.createTextNode(' ')); return; }
              var o = document.createElement('span'); o.className = 'w'; var inn = document.createElement('span'); inn.textContent = w; inn.style.setProperty('--i', i++); o.appendChild(inn); frag.appendChild(o);
            });
            node.replaceChild(frag, n);
          } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
        });
      }
      walk(el);
    });
  }
  function initReveal() {
    var els = $$('[data-reveal],.split-words,[data-count]:not([data-count=""]),.bar i[data-w]');
    if (!('IntersectionObserver' in window) || reduce) { els.forEach(function (e) { e.classList.add('is-in'); countUp(e); barFill(e); }); return; }
    var io = new IntersectionObserver(function (en) {
      en.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add('is-in'); countUp(x.target); barFill(x.target); io.unobserve(x.target); } });
    }, { threshold: .08, rootMargin: '0px 0px -4% 0px' });
    els.forEach(function (e) { io.observe(e); });
    setTimeout(function () { els.forEach(function (e) { var r = e.getBoundingClientRect(); if (r.top < window.innerHeight && r.bottom > 0) e.classList.add('is-in'); }); }, 120);
  }
  function countUp(e) {
    var to = e.getAttribute('data-count'); if (to === null || to === '' || e.__done) return; e.__done = true;
    to = parseFloat(to); var t0 = null, dur = 1600;
    function step(t) { if (!t0) t0 = t; var p = Math.min(1, (t - t0) / dur), v = Math.round(to * (1 - Math.pow(1 - p, 3))); e.firstChild.nodeValue = v; if (p < 1) requestAnimationFrame(step); }
    if (reduce) { e.firstChild.nodeValue = to; return; } requestAnimationFrame(step);
  }
  function barFill(e) { if (e.hasAttribute('data-w')) e.style.width = e.getAttribute('data-w') + '%'; }
  function initParallax() {
    var els = $$('[data-parallax]'); if (!els.length || reduce) return;
    var tick = false;
    function upd() {
      var vh = window.innerHeight;
      els.forEach(function (el) {
        var r = el.parentNode.getBoundingClientRect(); if (r.bottom < -100 || r.top > vh + 100) return;
        var s = parseFloat(el.getAttribute('data-parallax')) || .1, c = (r.top + r.height / 2 - vh / 2);
        el.style.transform = 'translate3d(0,' + (-c * s).toFixed(1) + 'px,0)';
      });
      tick = false;
    }
    on(window, 'scroll', function () { if (!tick) { tick = true; requestAnimationFrame(upd); } }, { passive: true }); upd();
  }
  function initTransitions() {
    var f = $('.page-fade'); if (!f) return;
    on(window, 'pageshow', function () { f.classList.remove('is-on'); f.classList.remove('is-leaving'); });
    on(document, 'click', function (e) {
      var a = e.target.closest('a[href]'); if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      var h = a.getAttribute('href');
      if (!h || h.charAt(0) === '#' || /^(https?:|mailto:|tel:|javascript:)/.test(h) || a.target === '_blank' || a.hasAttribute('download') || reduce) return;
      if (!/\.html?(\?|#|$)/.test(h) && h.indexOf('.') > -1) return;
      e.preventDefault(); f.classList.add('is-leaving'); void f.offsetWidth; f.classList.add('is-on');
      setTimeout(function () { window.location.href = h; }, 450);
    });
  }
  function initCookie() {
    var c = $('.cookie'); if (!c) return;
    if (store.get('suitup_cookie', false)) return;
    setTimeout(function () { c.classList.add('is-on'); }, 1800);
    $$('[data-cookie]', c).forEach(function (b) { on(b, 'click', function () { store.set('suitup_cookie', b.getAttribute('data-cookie')); c.classList.remove('is-on'); }); });
  }
  function initActive() {
    var path = location.pathname.split('/').pop() || 'index.html';
    $$('[data-page]').forEach(function (a) { if ((a.getAttribute('data-page') || '').split(' ').indexOf(path) > -1) a.classList.add('is-active'); });
  }

  /* ---------------------------------------------------------------- BOOT */
  function boot() {
    splitWords();
    initRuler(); initHeader(); initDrawers(); initSearch(); initAccordions(); initTabs(); initQty();
    initCart(); initCoupon(); initWish(); initCards(); initShop(); initProduct();
    initForms(); initCheckout(); initOrderComplete();
    initIndex(); initReels(); initBooking(); initJournal(); initFaq(); initAccount(); initPost();
    initReveal(); initParallax(); initTransitions(); initCookie(); initActive();
    window.SUITUP = { addToCart: addToCart, toast: toast, cart: function () { return cart; }, config: CFG, waUrl: waUrl };
    window.SARTOR = window.SUITUP;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
