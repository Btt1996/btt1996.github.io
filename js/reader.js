/* reader.js — in-page PDF reader. PDF.js (vendored, Apache-2.0) is loaded lazily the first time a paper is opened.
   Canvas rendering, no iframe. Supports the single-file preview via window.BT_INLINE (data-URI map). */
(function () {
  'use strict';
  var ORDER = ['evolution', 'intention', 'ias', 'cmia', 'parallelguard', 'aam', 'clc', 'tsam', 'lxr'];
  var FILE = {
    evolution: 'evolution-theory-of-learning', intention: 'intention-is-all-you-need', ias: 'intention-is-all-you-need',
    cmia: 'cmia', parallelguard: 'parallelguard', aam: 'adaptive-agent-mesh', clc: 'closed-loop-cosmology', tsam: 'tsam', lxr: 'lxr'
  };
  var $ = function (id) { return document.getElementById(id); };
  var el = {
    root: $('reader'), pages: $('readerPages'), title: $('readerTitle'), count: $('readerCount'), open: $('readerOpen'),
    status: $('readerLoading'), close: $('readerClose'), prev: $('readerPrev'), next: $('readerNext'),
    info: $('readerPageInfo'), pPrev: $('readerPagePrev'), pNext: $('readerPageNext')
  };
  if (!el.root) return;
  var INL = function () { return window.BT_INLINE || null; };
  function b64bytes(uri) { var b = atob(uri.split(',')[1]), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  function asset(p) { var m = INL(); return (m && m[p]) || p; }
  var blobCache = {};
  function blobURL(p, type) {
    if (blobCache[p]) return blobCache[p];
    var m = INL(); if (!m || !m[p]) return p;
    return (blobCache[p] = URL.createObjectURL(new Blob([b64bytes(m[p])], { type: type })));
  }
  var pdfPath = function (slug) { return 'assets/papers/' + FILE[slug] + '.pdf'; };

  var libPromise = null;
  function loadLib() {
    if (window.pdfjsLib) return Promise.resolve();
    if (libPromise) return libPromise;
    libPromise = new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = INL() && INL()['assets/pdfjs/pdf.min.js'] ? blobURL('assets/pdfjs/pdf.min.js', 'text/javascript') : 'assets/pdfjs/pdf.min.js';
      s.onload = function () {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = INL() && INL()['assets/pdfjs/pdf.worker.min.js'] ? blobURL('assets/pdfjs/pdf.worker.min.js', 'text/javascript') : 'assets/pdfjs/pdf.worker.min.js';
        res();
      };
      s.onerror = function () { libPromise = null; rej(new Error('pdf.js failed to load')); };
      document.head.appendChild(s);
    });
    return libPromise;
  }

  var curPage = 1, current = null, doc = null, token = 0, io = null, counter = null, trigger = null;

  function rowTitle(slug) {
    var row = document.querySelector('[data-paper="' + slug + '"]'), h = row && row.querySelector('h3');
    if (!h) return slug;
    var c = h.cloneNode(true); Array.prototype.forEach.call(c.querySelectorAll('small'), function (s) { s.remove(); });
    return c.textContent.replace(/\s+/g, ' ').trim();
  }
  function setCount(t) { el.count.textContent = t; if (el.info) el.info.textContent = t; }
  function setStatus(msg) { el.status.textContent = msg || ''; el.status.hidden = !msg; }
  function goPage(d) { var h = el.pages.querySelector('[data-n="' + (curPage + d) + '"]'); if (h) h.scrollIntoView({ behavior: 'smooth', block: 'start' }); }

  function renderPage(holder, n, my) {
    if (holder.dataset.done || my !== token) return;
    holder.dataset.done = '1';
    doc.getPage(n).then(function (page) {
      if (my !== token) return;
      var base = page.getViewport({ scale: 1 });
      var w = holder.clientWidth || 800, dpr = Math.min(window.devicePixelRatio || 1, 2);
      var vp = page.getViewport({ scale: (w / base.width) * dpr });
      var canvas = document.createElement('canvas');
      canvas.width = Math.floor(vp.width); canvas.height = Math.floor(vp.height);
      holder.style.aspectRatio = base.width + ' / ' + base.height;
      holder.appendChild(canvas);
      page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise.catch(function () { });
    });
  }

  function load(slug) {
    var my = ++token; current = slug;
    if (io) io.disconnect(); if (counter) counter.disconnect();
    if (doc) { try { doc.destroy(); } catch (e) { } doc = null; }
    el.pages.textContent = ''; el.pages.scrollTop = 0;
    el.title.textContent = rowTitle(slug);
    var p = pdfPath(slug);
    el.open.href = INL() && INL()[p] ? blobURL(p, 'application/pdf') : p;
    setCount(''); curPage = 1; setStatus('Loading the PDF…');
    var i = ORDER.indexOf(slug); el.prev.disabled = i <= 0; el.next.disabled = i >= ORDER.length - 1;
    loadLib().then(function () {
      var src = INL() && INL()[p] ? { data: b64bytes(INL()[p]), isEvalSupported: false } : { url: p, isEvalSupported: false };
      return window.pdfjsLib.getDocument(src).promise;
    }).then(function (d) {
      if (my !== token) { d.destroy(); return; }
      doc = d; setStatus(''); setCount('Page 1 of ' + d.numPages);
      return d.getPage(1).then(function (first) {
        if (my !== token) return;
        var v1 = first.getViewport({ scale: 1 }), holders = [];
        for (var n = 1; n <= d.numPages; n++) {
          var h = document.createElement('div'); h.className = 'reader__page'; h.dataset.n = n; h.style.aspectRatio = v1.width + ' / ' + v1.height;
          el.pages.appendChild(h); holders.push(h);
        }
        io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) renderPage(e.target, +e.target.dataset.n, my); }); }, { root: el.pages, rootMargin: '1200px 0px' });
        holders.forEach(function (h) { io.observe(h); });
        counter = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting && my === token) { curPage = +e.target.dataset.n; setCount('Page ' + curPage + ' of ' + d.numPages); } }); }, { root: el.pages, rootMargin: '-45% 0px -50% 0px' });
        holders.forEach(function (h) { counter.observe(h); });
      });
    }).catch(function () { if (my === token) setStatus('This PDF could not be shown here. Use “Open PDF”.'); });
  }

  var inertEls = function () { return Array.prototype.slice.call(document.querySelectorAll('main,.top,.foot,.rail')); };
  function openPaper(slug, from) {
    if (!FILE[slug]) return;
    trigger = from || document.activeElement;
    el.root.classList.add('is-open'); el.root.setAttribute('aria-hidden', 'false');
    document.documentElement.classList.add('reader-open');
    inertEls().forEach(function (n) { n.inert = true; });
    load(slug); el.close.focus({ preventScroll: true });
  }
  function closeReader() {
    el.root.classList.remove('is-open'); el.root.setAttribute('aria-hidden', 'true');
    document.documentElement.classList.remove('reader-open');
    inertEls().forEach(function (n) { n.inert = false; });
    token++; if (io) io.disconnect(); if (counter) counter.disconnect();
    if (trigger && trigger.focus) trigger.focus({ preventScroll: true });
  }
  function step(d) { var i = ORDER.indexOf(current) + d; if (i >= 0 && i < ORDER.length) load(ORDER[i]); }

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-read]');
    if (b) { e.preventDefault(); openPaper(b.getAttribute('data-read'), b); }
  });
  el.close.addEventListener('click', closeReader);
  el.prev.addEventListener('click', function () { step(-1); });
  el.next.addEventListener('click', function () { step(1); });
  el.pPrev.addEventListener('click', function () { goPage(-1); });
  el.pNext.addEventListener('click', function () { goPage(1); });
  document.addEventListener('keydown', function (e) {
    if (!el.root.classList.contains('is-open')) return;
    if (e.key === 'Escape') { e.preventDefault(); closeReader(); }
    else if (e.key === 'Tab') {
      var f = Array.prototype.filter.call(el.root.querySelectorAll('button,a[href],[tabindex="0"]'), function (n) { return !n.disabled && n.offsetParent !== null; });
      if (!f.length) return; var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
})();
