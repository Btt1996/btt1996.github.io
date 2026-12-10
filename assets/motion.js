/* motion.js — scroll choreography. No dependencies. Load with <script src="assets/motion.js" defer>.
   Writes CSS variables only (compositor-friendly), one rAF per scroll frame, works up and down. */
(() => {
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const phone = matchMedia('(max-width: 760px)');
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];

  /* 1. headline word split — keeps <br> and inline markup (em, span); text is unchanged */
  function splitNode(node, c) {
    [...node.childNodes].forEach(ch => {
      if (ch.nodeType === 3) {
        const frag = document.createDocumentFragment();
        ch.textContent.split(/(\s+)/).forEach(t => {
          if (!t) return;
          if (/^\s+$/.test(t)) { frag.appendChild(document.createTextNode(' ')); return; }
          const w = document.createElement('span'); w.className = 'w'; w.setAttribute('aria-hidden', 'true');
          const s = document.createElement('span'); s.textContent = t; s.style.setProperty('--i', c.i++);
          w.appendChild(s); frag.appendChild(w);
        });
        ch.replaceWith(frag);
      } else if (ch.nodeType === 1 && ch.tagName !== 'BR') splitNode(ch, c);
    });
  }
  $$('[data-split]').forEach(el => {
    el.setAttribute('aria-label', (el.innerText || el.textContent).replace(/\s+/g, ' ').trim());
    splitNode(el, { i: 0 });
  });
  const splitIO = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('is-in', e.isIntersecting)), { threshold: .35 });
  $$('[data-split]').forEach(el => splitIO.observe(el));

  /* 3. layout measurements */
  const mark = document.getElementById('mark');
  const scenes = $$('.scene');
  const reveals = $$('[data-reveal]');
  const depths = $$('[data-depth]');
  const pins = $$('.pin');
  depths.forEach(el => el.style.setProperty('--d', el.dataset.depth));

  function measure() {
    const vh = innerHeight;
    if (window.fitMark) window.fitMark();
    root.style.setProperty('--y0', Math.round(vh * (phone.matches ? .5 : .46)) + 'px');
    if (mark) { // layout width ignores transforms -> target ~150px wide when pinned
      const w = mark.offsetWidth || 1;
      root.style.setProperty('--s1', clamp((phone.matches ? 118 : 156) / w, .06, 1).toFixed(4));
    }
    pins.forEach(pin => {
      const track = pin.querySelector('.track'), stage = pin.querySelector('.pin__stage');
      if (!track || phone.matches || reduce.matches) { pin.style.removeProperty('--pin-h'); pin.style.setProperty('--max', 0); return; }
      const max = Math.max(0, track.scrollWidth - stage.clientWidth);
      pin.style.setProperty('--max', max);
      pin.style.setProperty('--pin-h', (max + vh * 1.2) + 'px');
    });
    tick();
  }

  /* 4. per-frame update */
  let queued = false;
  function tick() {
    queued = false;
    const vh = innerHeight;
    if (reduce.matches) return;

    // hero name: big -> pinned mark over the first ~70% of a viewport
    root.style.setProperty('--hero-p', clamp(scrollY / (vh * .7)).toFixed(4));

    scenes.forEach(s => {
      const r = s.getBoundingClientRect();
      if (r.bottom < -vh * .5 || r.top > vh * 1.5) return;
      const sp = clamp((vh - r.top) / (vh + r.height));
      const out = clamp((vh * .45 - r.bottom) / (vh * .45));
      s.style.setProperty('--sp', sp.toFixed(4));
      s.style.setProperty('--out', out.toFixed(4));
    });

    reveals.forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.bottom < -vh || r.top > vh * 1.2) return;
      const k = Number(el.dataset.at || .85); // 0..1: where in the viewport it finishes revealing
      el.style.setProperty('--in', clamp((vh * k - (r.top - vh * .1)) / (vh * .45)).toFixed(4));
    });

    pins.forEach(pin => {
      const r = pin.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) return;
      const span = Math.max(1, r.height - vh);
      pin.style.setProperty('--pp', clamp(-r.top / span).toFixed(4));
    });
  }
  const req = () => { if (!queued) { queued = true; requestAnimationFrame(tick); } };

  /* scroll velocity (-1..1) -> --vel, used for headline skew and the background field */
  let lastY = scrollY, vel = 0, vraf = 0;
  function velLoop() {
    const dy = scrollY - lastY; lastY = scrollY;
    vel += (clamp(dy / 60, -1, 1) - vel) * .12;
    root.style.setProperty('--vel', vel.toFixed(3));
    if (Math.abs(vel) > .004 || dy) vraf = requestAnimationFrame(velLoop);
    else { vraf = 0; root.style.setProperty('--vel', 0); }
  }
  addEventListener('scroll', () => { if (!vraf && !reduce.matches) vraf = requestAnimationFrame(velLoop); }, { passive: true });

  addEventListener('scroll', req, { passive: true });
  addEventListener('resize', () => { clearTimeout(measure.t); measure.t = setTimeout(measure, 120); });
  addEventListener('orientationchange', () => setTimeout(measure, 250));
  [reduce, phone].forEach(m => m.addEventListener('change', measure));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
  addEventListener('load', measure);
  measure();
})();
