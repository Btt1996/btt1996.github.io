/* reader.js — in-page PDF reader (canvas rendering via vendored PDF.js, no iframe, no eval).
   Load order: assets/pdfjs/pdf.min.js, then this file (defer). Needs the overlay markup + data-read / data-paper hooks.
   Titles and subtitles are read from the research rows themselves (data-paper="<slug>" -> h4 / small), so no copy is duplicated here. */
(() => {
  const ORDER = ['evolution', 'intention', 'ias', 'cmia', 'parallelguard', 'aam', 'clc', 'tsam', 'lxr'];
  const FILE = {
    evolution: 'evolution-theory-of-learning', intention: 'intention-is-all-you-need', ias: 'intention-is-all-you-need',
    cmia: 'cmia', parallelguard: 'parallelguard', aam: 'adaptive-agent-mesh', clc: 'closed-loop-cosmology',
    tsam: 'tsam', lxr: 'lxr'
  };
  const $ = id => document.getElementById(id);
  const el = {
    root: $('reader'), pages: $('readerPages'), title: $('readerTitle'), count: $('readerCount'),
    open: $('readerOpen'), status: $('readerLoading'), close: $('readerClose'), prev: $('readerPrev'), next: $('readerNext'),
    info: $('readerPageInfo'), pPrev: $('readerPagePrev'), pNext: $('readerPageNext')
  };
  if (!el.root || !window.pdfjsLib) return;

  pdfjsLib.GlobalWorkerOptions.workerSrc = 'assets/pdfjs/pdf.worker.min.js';

  let curPage = 1, current = null, doc = null, token = 0, io = null, trigger = null, lastW = 0;
  const url = slug => `assets/papers/${FILE[slug]}.pdf`;

  function rowTitle(slug) {
    const row = document.querySelector(`[data-paper="${slug}"]`);
    const h = row && row.querySelector('h4');
    if (!h) return slug;
    const c = h.cloneNode(true); c.querySelectorAll('small').forEach(s => s.remove());
    return c.textContent.replace(/\s+/g, ' ').trim();
  }
  function setCount(t) { el.count.textContent = t; if (el.info) el.info.textContent = t; }
  function goPage(d) {
    const h = el.pages.querySelector(`[data-n="${curPage + d}"]`);
    if (h) h.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function setStatus(msg) { el.status.textContent = msg || ''; el.status.hidden = !msg; }

  async function renderPage(holder, n, my) {
    if (holder.dataset.done || my !== token) return;
    holder.dataset.done = '1';
    const page = await doc.getPage(n);
    if (my !== token) return;
    const base = page.getViewport({ scale: 1 });
    const w = holder.clientWidth || 800;
    const cssScale = w / base.width, dpr = Math.min(devicePixelRatio || 1, 2);
    const vp = page.getViewport({ scale: cssScale * dpr });
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(vp.width); canvas.height = Math.floor(vp.height);
    holder.style.aspectRatio = `${base.width} / ${base.height}`;
    holder.appendChild(canvas);
    await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise.catch(() => {});
  }

  async function load(slug, keepScroll) {
    const my = ++token;
    current = slug;
    if (io) io.disconnect();
    if (doc) { doc.destroy(); doc = null; }
    el.pages.textContent = '';
    if (!keepScroll) el.pages.scrollTop = 0;
    el.title.textContent = rowTitle(slug);
    el.open.href = url(slug);
    setCount(''); curPage = 1;
    setStatus('Loading the PDF…');
    const i = ORDER.indexOf(slug);
    el.prev.disabled = i <= 0; el.next.disabled = i >= ORDER.length - 1;

    try {
      doc = await pdfjsLib.getDocument({ url: url(slug), isEvalSupported: false }).promise;
    } catch (e) {
      if (my === token) setStatus('This PDF could not be shown here. Use “Open PDF”.');
      return;
    }
    if (my !== token) return;
    setStatus('');
    setCount(`Page 1 of ${doc.numPages}`);

    const first = await doc.getPage(1), v1 = first.getViewport({ scale: 1 });
    const holders = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const h = document.createElement('div');
      h.className = 'reader__page'; h.dataset.n = n;
      h.style.aspectRatio = `${v1.width} / ${v1.height}`;
      el.pages.appendChild(h); holders.push(h);
    }
    lastW = holders[0].clientWidth;
    io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) renderPage(e.target, Number(e.target.dataset.n), my);
    }), { root: el.pages, rootMargin: '1200px 0px' });
    holders.forEach(h => io.observe(h));

    // page counter follows the page nearest the top of the reader
    const counter = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting && my === token) { curPage = Number(e.target.dataset.n); setCount(`Page ${curPage} of ${doc.numPages}`); }
    }), { root: el.pages, rootMargin: '-45% 0px -50% 0px' });
    holders.forEach(h => counter.observe(h));
  }

  function openPaper(slug, from) {
    if (!FILE[slug]) return;
    trigger = from || document.activeElement;
    el.root.classList.add('is-open');
    el.root.setAttribute('aria-hidden', 'false');
    document.documentElement.classList.add('reader-open');
    load(slug);
    el.close.focus({ preventScroll: true });
  }
  function closeReader() {
    token++;
    if (io) io.disconnect();
    if (doc) { doc.destroy(); doc = null; }
    el.pages.textContent = '';
    el.root.classList.remove('is-open');
    el.root.setAttribute('aria-hidden', 'true');
    document.documentElement.classList.remove('reader-open');
    if (trigger && trigger.focus) trigger.focus({ preventScroll: true });
  }
  const step = d => { const i = ORDER.indexOf(current) + d; if (ORDER[i]) load(ORDER[i]); };

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-read]');
    if (b) { e.preventDefault(); openPaper(b.dataset.read, b); }
  });
  el.close.addEventListener('click', closeReader);
  el.prev.addEventListener('click', () => step(-1));
  el.next.addEventListener('click', () => step(1));
  if (el.pPrev) el.pPrev.addEventListener('click', () => goPage(-1));
  if (el.pNext) el.pNext.addEventListener('click', () => goPage(1));
  document.addEventListener('keydown', e => {
    if (!el.root.classList.contains('is-open')) return;
    if (e.key === 'Escape') closeReader();
    else if (e.key === 'ArrowLeft' && !e.altKey) step(-1);
    else if (e.key === 'ArrowRight' && !e.altKey) step(1);
    else if (e.key === 'Tab') { // keep focus inside the overlay
      const f = [...el.root.querySelectorAll('button:not([disabled]), a[href]')];
      if (!f.length) return;
      const a = f[0], z = f[f.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    }
  });
  let rt; addEventListener('resize', () => {
    if (!current || !el.root.classList.contains('is-open')) return;
    clearTimeout(rt); rt = setTimeout(() => {
      const h = el.pages.firstElementChild;
      if (h && Math.abs(h.clientWidth - lastW) > 40) load(current, true);
    }, 250);
  });

  window.PortfolioReader = { open: openPaper, close: closeReader };
})();
