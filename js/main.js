/* main.js — scroll choreography, kinetic type, pinned scenes, micro-interactions. No dependencies. */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement;
  var $ = function (s, c) { return (c || doc).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || doc).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  /* Ahmed 2026-12-29: animation ON by default in every BT app/website, even under
     OS prefers-reduced-motion. The Motion toggle is the only off switch, and it
     does not persist across visits — every load starts with motion on. */
  var RM = false;
  var CAN_HOVER = window.matchMedia && matchMedia('(hover:hover) and (pointer:fine)').matches;
  var motionOff = false;
  function applyMotion() {
    root.classList.toggle('motion-off', motionOff);
    var btn = document.getElementById('motionToggle');
    if (btn) {
      btn.setAttribute('aria-pressed', motionOff ? 'true' : 'false');
      btn.setAttribute('aria-label', motionOff ? 'Play motion' : 'Pause motion');
      var t = btn.querySelector('.motion-toggle__text'); if (t) t.textContent = motionOff ? 'Play motion' : 'Pause motion';
    }
    if (window.SEA && SEA.setPaused) SEA.setPaused(motionOff);
    if (motionOff && typeof revealEls !== 'undefined') revealEls.forEach(function (e) { e.classList.add('in'); });
  }
  document.addEventListener('DOMContentLoaded', function () {
    var btn = document.getElementById('motionToggle');
    if (btn) btn.addEventListener('click', function () {
      motionOff = !motionOff;
      applyMotion();
    });
    applyMotion();
  });

  var vw = window.innerWidth, vh = window.innerHeight;
  var scrollY = window.scrollY || 0, lastY = scrollY, vel = 0;

  /* ---------------- intro ---------------- */
  var intro = $('#intro');
  function endIntro() {
    root.classList.add('ready');
    if (!intro) return;
    intro.classList.add('out');
    setTimeout(function () { intro.classList.add('gone'); }, RM ? 50 : 1300);
  }
  var introDone = false;
  function scheduleIntro() { if (introDone) return; introDone = true; setTimeout(endIntro, RM ? 60 : 1500); }
  if (doc.fonts && doc.fonts.ready) { Promise.race([doc.fonts.ready, new Promise(function (r) { setTimeout(r, 1800); })]).then(scheduleIntro); }
  else scheduleIntro();
  setTimeout(scheduleIntro, 2600);

  /* ---------------- text splitting ---------------- */
  function splitChars(el, kin) {
    var label = el.textContent.replace(/\s+/g, ' ').trim();
    el.setAttribute('aria-label', label);
    var ci = 0;
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          var frag = doc.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(function (tok) {
            if (!tok) return;
            if (/^\s+$/.test(tok)) { frag.appendChild(doc.createTextNode(' ')); return; }
            var holder = kin ? frag : doc.createElement('span');
            if (!kin) { holder.className = 'sw'; holder.setAttribute('aria-hidden', 'true'); }
            Array.from(tok).forEach(function (ch) {
              var s = doc.createElement('span');
              s.className = kin ? 'ch' : 'sc';
              s.style.setProperty('--ci', ci++);
              if (kin) s.setAttribute('aria-hidden', 'true');
              s.textContent = ch; holder.appendChild(s);
            });
            if (!kin) frag.appendChild(holder);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) walk(n);
      });
    })(el);
  }
  $$('[data-kin]').forEach(function (e) { splitChars(e, true); });
  $$('[data-split]').forEach(function (e) { splitChars(e, false); });

  /* kinetic weight on the hero name follows the pointer */
  var kinChars = $$('.hn .ch');
  function kinMove(x, y) {
    kinChars.forEach(function (c) {
      var r = c.getBoundingClientRect(); var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      var d = Math.hypot(x - cx, (y - cy) * .6);
      c.style.setProperty('--w', Math.round(520 + 280 * Math.pow(1 - clamp(d / 320, 0, 1), 1.5)));
    });
  }

  /* ---------------- reveal on enter ---------------- */
  var revealEls = $$('[data-reveal],[data-split]');
  function countUp(el) {
    var n = +el.getAttribute('data-count'), suf = el.getAttribute('data-suffix') || '', t0 = performance.now();
    if (RM) { el.textContent = n + suf; return; }
    (function step(now) {
      var p = clamp((now - t0) / 1500, 0, 1), e = 1 - Math.pow(1 - p, 4);
      el.textContent = Math.round(n * e) + suf;
      if (p < 1) requestAnimationFrame(step);
    })(t0);
  }
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        /* reveal on enter, and also if already scrolled past (anchor jump /
           scroll restoration) so nothing stays stuck invisible */
        if (!e.isIntersecting && e.boundingClientRect.bottom >= 0) return;
        e.target.classList.add('in'); io.unobserve(e.target);
        var c = e.target.querySelector && e.target.querySelector('[data-count]'); if (c) countUp(c);
      });
    }, { threshold: .12, rootMargin: '100000px 0px -6% 0px' }); /* huge top margin: already-passed elements count as entered */
    revealEls.forEach(function (e) { io.observe(e); });
  } else revealEls.forEach(function (e) { e.classList.add('in'); });

  /* ---------------- about manifesto: scrubbed words ---------------- */
  var manifesto = $('#manifesto'), mwords = [];
  if (manifesto && !RM) {
    manifesto.setAttribute('aria-label', manifesto.textContent.replace(/\s+/g, ' ').trim());
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          var frag = doc.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(function (tok) {
            if (!tok) return;
            if (/^\s+$/.test(tok)) { frag.appendChild(doc.createTextNode(' ')); return; }
            var w = doc.createElement('span'); w.className = 'mw'; w.setAttribute('aria-hidden', 'true'); w.textContent = tok; mwords.push(w); frag.appendChild(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) walk(n);
      });
    })(manifesto);
  }

  /* ---------------- layout cache ---------------- */
  var scenes = $$('.scene'), tops = [], docH = 1;
  var aboutPin = $('#aboutPin'), aboutTop = 0, aboutH = 1;
  var rpin = $('#rpin'), rsticky = $('#rsticky'), rtrack = $('#rtrack'), folios = $$('.folio'), rcount = $('#rcount'), rbar = $('#rbar');
  var pinOn = false, rTop = 0, rTravel = 0, rCur = 0, rCardW = 0, rGap = 0, rPad = 0;
  var acts = $$('.act'), tides = [], marquee = $('#marquee'), marqG = 0, marqX = 0;

  function buildLoops() {
    function fill(track) {
      if (track.dataset.cloned) return;
      var kids = Array.prototype.slice.call(track.children);
      var reps = 3;
      for (var r = 0; r < reps; r++) kids.forEach(function (k) { var c = k.cloneNode(true); c.setAttribute('aria-hidden', 'true'); track.appendChild(c); });
      track.dataset.cloned = '1'; track.dataset.n = kids.length;
    }
    $$('.tide').forEach(function (t) { var tr = $('.tide__track', t); fill(tr); tides.push({ el: t, tr: tr, dir: +t.dataset.dir || 1, g: 0 }); });
    if (marquee) { fill(marquee); }
  }
  buildLoops();

  function measure() {
    vw = window.innerWidth; vh = window.innerHeight;
    var y = window.scrollY || 0;
    tops = scenes.map(function (s) { return s.getBoundingClientRect().top + y; });
    docH = doc.documentElement.scrollHeight;
    if (aboutPin) { var r = aboutPin.getBoundingClientRect(); aboutTop = r.top + y; aboutH = r.height; }
    // pinned horizontal research
    pinOn = !RM && window.matchMedia('(min-width:900px) and (min-height:600px)').matches;
    root.classList.toggle('no-pin', !pinOn);
    if (pinOn && rtrack && folios.length) {
      var cs = getComputedStyle(rtrack);
      rCardW = folios[0].offsetWidth; rGap = parseFloat(cs.columnGap) || 24; rPad = parseFloat(cs.paddingLeft) || 0;
      var total = rPad * 2 + folios.length * rCardW + (folios.length - 1) * rGap;
      rTravel = Math.max(0, total - rsticky.clientWidth);
      rpin.style.height = (rTravel + vh) + 'px';
      rTop = rpin.getBoundingClientRect().top + y;
    } else if (rpin) { rpin.style.height = ''; rTravel = 0; if (rtrack) rtrack.style.transform = ''; folios.forEach(function (f) { f.style.transform = ''; }); }
    // loops
    tides.forEach(function (t) { var n = +t.tr.dataset.n; var c = t.tr.children[n]; t.g = c ? c.offsetLeft - t.tr.children[0].offsetLeft : t.tr.scrollWidth / 4; });
    if (marquee) { var n2 = +marquee.dataset.n; var c2 = marquee.children[n2]; marqG = c2 ? c2.offsetLeft - marquee.children[0].offsetLeft : marquee.scrollWidth / 4; }
    // re-measure tops once layout of pins applied
    tops = scenes.map(function (s) { return s.getBoundingClientRect().top + y; });
    if (aboutPin) { var r2 = aboutPin.getBoundingClientRect(); aboutTop = r2.top + y; }
  }

  /* ---------------- scene bookkeeping ---------------- */
  var navLinks = $$('.nav a[href^="#"]'), railLabel = $('#railLabel'), railPct = $('#railPct'), railFill = $('#railFill');
  var curScene = -1, topbar = $('#topbar');
  function seaTarget(y) {
    var s = 0;
    for (var k = 1; k < tops.length; k++) { var t = clamp((y + vh * .9 - tops[k]) / (vh * .75), 0, 1); s += t * t * (3 - 2 * t); }
    return s;
  }
  function setScene(y) {
    var idx = 0;
    for (var k = 0; k < tops.length; k++) if (tops[k] <= y + vh * .45) idx = k;
    if (idx === curScene) return;
    curScene = idx;
    var sc = scenes[idx];
    doc.body.setAttribute('data-scene', sc.getAttribute('data-scene'));
    if (railLabel) railLabel.textContent = sc.getAttribute('data-label') || '';
    navLinks.forEach(function (a) { if (a.getAttribute('href') === '#' + sc.id) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
  }

  /* ---------------- pointer ---------------- */
  var mx = vw / 2, my = vh / 2, cx = mx, cy = my, rx = mx, ry = my, pvx = 0, cursorEl = $('#cursor'), cursorLabel = $('#cursorLabel');
  var peek = $('#peek'), peekX = -999, peekY = -999, px2 = -999, py2 = -999, peekOn = false;
  var cursorActive = false;
  window.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    var sp = Math.hypot(e.clientX - mx, e.clientY - my) / 60;
    mx = e.clientX; my = e.clientY;
    if (window.SEA) SEA.setPointer(mx / vw, my / vh, sp);
    if (!RM && kinChars.length && scrollY < vh) kinMove(mx, my);
    if (CAN_HOVER && !RM && cursorEl && !cursorActive) { cursorActive = true; cursorEl.classList.add('on'); root.classList.add('cursor-on'); }
    peekX = mx; peekY = my;
  }, { passive: true });
  doc.addEventListener('pointerover', function (e) {
    if (!cursorActive) return;
    var t = e.target;
    var lab = t.closest && t.closest('[data-cursor-label]');
    var lnk = t.closest && t.closest('a,button,[data-magnetic],summary');
    cursorEl.classList.toggle('label', !!lab);
    cursorEl.classList.toggle('link', !!lnk && !lab);
    if (lab) cursorLabel.textContent = lab.getAttribute('data-cursor-label');
  });
  doc.addEventListener('pointerleave', function () { if (cursorEl) cursorEl.classList.remove('on'); });
  doc.addEventListener('pointerenter', function () { if (cursorEl && cursorActive) cursorEl.classList.add('on'); });

  // magnetic + tilt
  if (CAN_HOVER && !RM) {
    $$('[data-magnetic]').forEach(function (el) {
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        var dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
        el.style.transform = 'translate(' + (dx * .22).toFixed(1) + 'px,' + (dy * .32).toFixed(1) + 'px)';
      });
      el.addEventListener('pointerleave', function () { el.style.transform = ''; });
    });
    $$('[data-tilt]').forEach(function (el) {
      var wrap = el.parentElement;
      wrap.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        var nx = clamp((e.clientX - (r.left + r.width / 2)) / (r.width / 2 + 120), -1, 1), ny = clamp((e.clientY - (r.top + r.height / 2)) / (r.height / 2 + 120), -1, 1);
        el.style.transform = 'perspective(900px) rotateY(' + (nx * 10).toFixed(2) + 'deg) rotateX(' + (-ny * 10).toFixed(2) + 'deg)';
      });
      wrap.addEventListener('pointerleave', function () { el.style.transform = ''; });
    });
  }

  // ledger peek
  if (CAN_HOVER && peek) {
    $$('#ledger .row').forEach(function (row) {
      var media = $('.row__media', row);
      row.addEventListener('pointerenter', function () {
        if (vw <= 1000 || !media) return;
        peek.innerHTML = media.innerHTML; peek.classList.add('on'); peekOn = true;
        px2 = peekX; py2 = peekY;
      });
      row.addEventListener('pointerleave', function () { peek.classList.remove('on'); peekOn = false; });
    });
  }

  /* ---------------- filters / certs / menu / clock ---------------- */
  $$('.filter').forEach(function (b) {
    b.addEventListener('click', function () {
      $$('.filter').forEach(function (o) { o.classList.toggle('is-on', o === b); o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
      var f = b.getAttribute('data-filter');
      $$('#ledger .row').forEach(function (r) { r.hidden = !(f === 'all' || r.getAttribute('data-cat') === f); });
      setTimeout(function () { measure(); }, 50);
    });
  });
  var certToggle = $('#certToggle'), certMore = $('#certMore');
  if (certToggle && certMore) {
    $$('.cert', certMore).forEach(function (c, i) { c.style.setProperty('--k', i); });
    certToggle.addEventListener('click', function () {
      var open = certToggle.getAttribute('aria-expanded') === 'true';
      certToggle.setAttribute('aria-expanded', String(!open));
      certMore.hidden = open;
      $('span', certToggle).textContent = open ? '+16 more certifications' : 'Hide the other 16';
      $('.certs-all__hint', certToggle).textContent = open ? 'Expand to view all 31' : 'All 31 shown';
      setTimeout(measure, 60);
    });
  }
  var burger = $('#burger');
  if (burger) {
    burger.addEventListener('click', function () {
      var open = burger.getAttribute('aria-expanded') === 'true';
      burger.setAttribute('aria-expanded', String(!open)); root.classList.toggle('menu-open', !open);
    });
    $$('.nav a').forEach(function (a) { a.addEventListener('click', function () { burger.setAttribute('aria-expanded', 'false'); root.classList.remove('menu-open'); }); });
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape' && root.classList.contains('menu-open')) { burger.click(); burger.focus(); } });
  }
  var clock = $('#clock');
  function tick() {
    try { clock.textContent = 'Tunis — ' + new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Tunis' }).format(new Date()); } catch (e) { }
  }
  if (clock) { tick(); setInterval(tick, 20000); }
  var yr = $('#year'); if (yr) yr.textContent = new Date().getFullYear();

  // anchors
  doc.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a) return;
    var id = a.getAttribute('href'); if (id.length < 2) { if (id === '#') e.preventDefault(); return; }
    var t = doc.getElementById(id.slice(1)); if (!t) return;
    e.preventDefault();
    var y = t.getBoundingClientRect().top + window.scrollY;
    if (id === '#top') y = 0;
    window.scrollTo({ top: y, behavior: RM ? 'auto' : 'smooth' });
    if (history.replaceState) history.replaceState(null, '', id);
  });

  // keyboard focus inside the pinned horizontal track
  if (rtrack) {
    rtrack.addEventListener('focusin', function (e) {
      var card = e.target.closest('.folio'); if (!card || !pinOn) return;
      var i = folios.indexOf(card);
      var want = clamp((rPad + i * (rCardW + rGap) + rCardW / 2 - rsticky.clientWidth / 2) / Math.max(1, rTravel), 0, 1);
      window.scrollTo({ top: rTop + want * rTravel, behavior: 'auto' });
    });
    rsticky.addEventListener('scroll', function () { rsticky.scrollLeft = 0; });
  }

  /* ---------------- main loop ---------------- */
  var parEls = $$('[data-speed]');
  var lastSeaS = -1, tideT = 0, lastTs = performance.now(), settled = 0;
  function loop(ts) {
    requestAnimationFrame(loop);
    var dt = Math.min(.05, (ts - lastTs) / 1000 || .016); lastTs = ts;
    scrollY = window.scrollY || 0;
    var dy = scrollY - lastY; lastY = scrollY;
    vel = lerp(vel, clamp(Math.abs(dy) / 60, 0, 1.5), .2);
    if (window.SEA && vel > .02) SEA.setVelocity(vel);

    // sea target + scene
    var s = seaTarget(scrollY);
    if (window.SEA && s !== lastSeaS) { SEA.setTarget(s); lastSeaS = s; }
    setScene(scrollY);

    // top bar
    if (topbar && !root.classList.contains('menu-open')) {
      topbar.classList.toggle('solid', scrollY > 40);
      if (dy > 6 && scrollY > 420) topbar.classList.add('hide'); else if (dy < -4 || scrollY < 200) topbar.classList.remove('hide');
    }
    // rail
    var prog = clamp(scrollY / Math.max(1, docH - vh), 0, 1);
    if (railFill) railFill.style.setProperty('--p', (prog * 100).toFixed(1) + '%');
    if (railPct) railPct.textContent = String(Math.round(prog * 100)).padStart(2, '0');

    if (RM) return;

    // parallax
    for (var i = 0; i < parEls.length; i++) {
      var el = parEls[i], r = el.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) continue;
      var sp = parseFloat(el.getAttribute('data-speed')) || 0;
      el.style.transform = 'translate3d(0,' + ((r.top + r.height / 2 - vh / 2 - (+el._pt || 0)) * sp).toFixed(1) + 'px,0)';
      // note: r includes our previous transform; correct by tracking it
      el._pt = ((r.top + r.height / 2 - vh / 2 - (+el._pt || 0)) * sp);
    }

    // manifesto scrub
    if (mwords.length && aboutH > vh) {
      var p = clamp((scrollY - aboutTop) / (aboutH - vh), 0, 1);
      var n = mwords.length, head = p * 1.18 * n;
      for (var w = 0; w < n; w++) {
        var o = clamp((head - w) / 3, 0, 1), v = (.16 + .84 * o).toFixed(2);
        if (mwords[w]._o !== v) { mwords[w]._o = v; mwords[w].style.setProperty('--o', v); }
      }
    }

    // research pinned horizontal
    if (pinOn && rTravel > 0) {
      var tp = clamp((scrollY - rTop) / rTravel, 0, 1);
      rCur = lerp(rCur, tp, Math.min(1, dt * 9)); if (Math.abs(rCur - tp) < .0002) rCur = tp;
      var off = rCur * rTravel;
      rtrack.style.transform = 'translate3d(' + (-off).toFixed(1) + 'px,0,0)';
      var activeIdx = 0, best = 1e9;
      for (var f = 0; f < folios.length; f++) {
        var base = rPad + f * (rCardW + rGap) + rCardW / 2, x = base - off, d = (x - vw / 2) / vw, ad = Math.min(1.2, Math.abs(d));
        folios[f].style.transform = 'perspective(1300px) rotateY(' + (clamp(d, -1, 1) * -6).toFixed(2) + 'deg) translateY(' + (ad * 22).toFixed(1) + 'px) scale(' + (1 - ad * .045).toFixed(3) + ')';
        if (Math.abs(x - vw / 2) < best) { best = Math.abs(x - vw / 2); activeIdx = f; }
      }
      if (rcount) rcount.textContent = String(activeIdx + 1).padStart(2, '0');
      if (rbar) rbar.style.transform = 'scaleX(' + rCur.toFixed(4) + ')';
    }

    // BT acts stacking
    if (vw > 900) {
      for (var a = 0; a < acts.length - 1; a++) {
        var card = acts[a].firstElementChild, ra = acts[a].getBoundingClientRect(), rn = acts[a + 1].getBoundingClientRect();
        var k = clamp(1 - (rn.top - ra.top - 16) / (ra.height * .95), 0, 1);
        if (k !== card._k) { card._k = k; card.style.transform = k ? 'scale(' + (1 - .055 * k).toFixed(4) + ')' : ''; card.style.filter = k ? 'brightness(' + (1 - .5 * k).toFixed(3) + ')' : ''; }
      }
    } else acts.forEach(function (x) { var c = x.firstElementChild; if (c._k) { c._k = 0; c.style.transform = ''; c.style.filter = ''; } });

    // tides + marquee (frozen while motion is paused)
    if (!motionOff) tideT += dt;
    for (var t = 0; t < tides.length; t++) {
      var td = tides[t], rr = td.el.getBoundingClientRect();
      if (rr.bottom < -50 || rr.top > vh + 50 || !td.g) continue;
      var pos = (((scrollY * .45 + tideT * 22) % td.g) + td.g) % td.g;
      td.tr.style.transform = 'translate3d(' + (td.dir > 0 ? -pos : pos - td.g).toFixed(1) + 'px,0,0)';
    }
    if (marquee && marqG && scrollY < vh * 1.4) {
      if (!motionOff) marqX = (marqX + dt * (36 + vel * 700)) % marqG;
      marquee.style.transform = 'translate3d(' + (-marqX).toFixed(1) + 'px,0,0)';
    }

    // cursor + peek lerp
    if (cursorActive) {
      cx = lerp(cx, mx, .35); cy = lerp(cy, my, .35); rx = lerp(rx, mx, .14); ry = lerp(ry, my, .14);
      cursorEl.firstElementChild.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0)';
      cursorEl.lastElementChild.style.transform = 'translate3d(' + rx.toFixed(1) + 'px,' + ry.toFixed(1) + 'px,0)';
    }
    if (peekOn) {
      px2 = lerp(px2, peekX, .16); py2 = lerp(py2, peekY, .16);
      var pw = peek.offsetWidth, ph = peek.offsetHeight;
      var tx = clamp(px2 + 28, 10, vw - pw - 10), ty = clamp(py2 - ph / 2, 10, vh - ph - 10);
      peek.style.transform = 'translate3d(' + tx.toFixed(1) + 'px,' + ty.toFixed(1) + 'px,0) rotate(' + clamp((peekX - px2) * .08, -6, 6).toFixed(2) + 'deg)';
    }
  }

  /* ---------------- boot ---------------- */
  var rt;
  function boot() { measure(); lastSeaS = -1; if (window.SEA) { SEA.jump(seaTarget(window.scrollY || 0)); } }
  window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(measure, 120); });
  window.addEventListener('load', function () { boot(); setTimeout(measure, 600); });
  if ('ResizeObserver' in window) { var ro = new ResizeObserver(function () { clearTimeout(rt); rt = setTimeout(measure, 150); }); ro.observe(doc.body); }
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(function () { measure(); });
  boot();
  window.addEventListener('load', function () { $$('#ledger img').forEach(function (i) { i.loading = 'eager'; }); });
  requestAnimationFrame(loop);

  // images below the fold change layout when they decode
  $$('img[loading=lazy]').forEach(function (img) { if (!img.complete) img.addEventListener('load', function () { clearTimeout(rt); rt = setTimeout(measure, 200); }, { once: true }); });
})();
