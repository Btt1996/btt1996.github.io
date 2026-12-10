/* themes.js — the page background is the set of section themes, always visible, drawn as sea.
   The current theme holds the centre; past themes wait as slim wavy strips on the left, upcoming ones on the right (3% each).
   Scrolling toward the next section makes its strip surge across the page (flooding from the bottom, where its content arrives)
   until it dominates, while the old theme is squeezed into the left strip. At the end of the page the strips drop and lie down
   as a horizontal sea along the footer. After the intro the storm settles into the strips (window.__bandBoost 1 -> 0).
   Also sets body[data-mood]/[data-scene]. */
(() => {
  const cv = document.getElementById('themes');
  if (!cv) return;
  const ctx = cv.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const phone = matchMedia('(max-width: 760px)');
  const TH = [
    { id: 'top',         mood: 'forest',   bg: '#0d1713', ac: '#cdb77c' },
    { id: 'about',       mood: 'paper',    bg: '#e8dfcf', ac: '#8f2740' },
    { id: 'research',    mood: 'ultra',    bg: '#0b1747', ac: '#ffc857' },
    { id: 'work',        mood: 'concrete', bg: '#cfd2d4', ac: '#e4572e' },
    { id: 'expertise',   mood: 'clay',     bg: '#a8492a', ac: '#f4d58d' },
    { id: 'credentials', mood: 'ice',      bg: '#dbe6f3', ac: '#1d4ed8' },
    { id: 'contact',     mood: 'claret',   bg: '#4b1522', ac: '#d9b36a' }
  ];
  const n = TH.length, els = TH.map(t => document.getElementById(t.id)), footer = document.querySelector('footer');
  const TILT = .9, STEP = 18, BONE = '239,231,216';
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = u => u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
  const swell = u => Math.sin(u + .6 * Math.sin(u)); // rounded troughs, steep crests: reads as sea
  let W = 0, H = 0, base = 0, sea = 84, last = 0, vel = 0, lastY = scrollY, topIdx = -1;

  function size() {
    const dpr = Math.min(devicePixelRatio || 1, phone.matches ? 1.5 : 2);
    W = innerWidth; H = innerHeight; base = W * .03; sea = phone.matches ? 64 : 84; // keep in sync with --sea in themes.css
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function progress() { // 0 .. n-1 : which theme, and how far into the next
    let s = 0;
    for (let i = 0; i < n - 1; i++) {
      const next = els[i + 1]; if (!next) continue;
      s += clamp((H * .92 - next.getBoundingClientRect().top) / (H * .85));
    }
    return s;
  }

  // boundary j sits between theme j and j+1. A = layout when theme k is current, B = when theme k+1 is.
  function layout(k, band) {
    const A = [], B = [], Rw = W - band, m0 = n - 1 - k, m1 = n - 2 - k;
    for (let j = 0; j < n - 1; j++) {
      if (j < k) { A[j] = band * (j + 1) / Math.max(k, 1); B[j] = band * (j + 1) / (k + 1); }
      else if (j === k) { A[j] = Rw; B[j] = band; }
      else { A[j] = Rw + band * (j - k) / m0; B[j] = m1 > 0 ? Rw + band * (j - k - 1) / m1 : W; }
    }
    return { A, B };
  }

  function draw(now) {
    const boost = window.__bandBoost || 0;
    // the strips breathe with scroll speed, and spread wide while the intro storm settles
    const band = (base * (1 - .35 * Math.min(1, Math.abs(vel)))) * (1 - boost) + W * .5 * boost;
    const s = Math.min(n - 1, progress()), k = Math.min(n - 2, Math.floor(s)), f = s - k;
    const { A, B } = layout(k, band);
    // footer: the left strips drop to the bottom and lie down as a horizontal sea
    let e = 0;
    if (footer) { const r = footer.getBoundingClientRect(); e = ease(clamp((H - r.top) / Math.max(1, r.height))); }
    const t = reduce.matches ? 0 : now * .001, ph = scrollY * .0025;
    const idle = Math.max(band, base) * .4 * (1 - .55 * e), fast = 1 + Math.min(Math.abs(vel) * 1.6, 1.6);
    const ys = []; for (let y = -STEP; y <= H + STEP; y += STEP) ys.push(y);
    const pAt = y => ease(clamp(f * (1 + TILT) - TILT * (1 - y / H)));
    const xs = A.map((a, j) => ys.map(y => {
      const p = pAt(y), surge = Math.min(W * .09, .14 * Math.abs(B[j] - a)) * Math.sin(Math.PI * p), amp = (idle + surge) * fast;
      const w = .6 * swell(y * .0075 - t * 1.1 + j * 1.3 + ph) + .28 * swell(y * .019 + t * 1.7 + j * .7 - ph * 1.3) + .35 * Math.sin(y * .004 - t * .6 + j);
      return a + (B[j] - a) * p + band * .12 * Math.sin(t * .5 + j * .9) + amp * w;
    }));
    // M: vertical-strip point -> (blend toward) horizontal footer sea. x within the strip becomes height above the bottom edge.
    const M = (x, y) => e < .001 ? [x, y] : [x + (y * W / H - x) * e, y + (H - clamp(x / band, 0, 40) * sea - y) * e];
    const trace = (j, dx) => { ctx.beginPath(); ys.forEach((y, i) => { const [X, Y] = M(xs[j][i] + dx, y); i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); }); };

    ctx.clearRect(0, 0, W, H);
    for (let j = 0; j < n; j++) { // painter's algorithm: each theme fills from its left edge to the right of the screen
      ctx.beginPath();
      if (j === 0) ctx.rect(-10, -STEP, W + 20, H + STEP * 2);
      else {
        ys.forEach((y, i) => { const [X, Y] = M(xs[j - 1][i], y); i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); });
        const c1 = M(W + 10, H + STEP), c2 = M(W + 10, -STEP); ctx.lineTo(c1[0], c1[1]); ctx.lineTo(c2[0], c2[1]);
      }
      ctx.closePath(); ctx.fillStyle = TH[j].bg; ctx.fill();
      if (j > 0) {
        const ed = j - 1, pts = ys.map((y, i) => M(xs[ed][i], y)), mx = pts.reduce((a, p) => a + p[0], 0) / pts.length, my = pts.reduce((a, p) => a + p[1], 0) / pts.length;
        const act = clamp(.2 + 2.4 * (Math.abs(B[ed] - A[ed]) / W) * Math.sin(Math.PI * f)); // foam builds while this edge surges
        const reach = 90 + 160 * act;
        ctx.save(); ctx.clip();                                       // shallow-water tint just beyond the edge
        const g = ctx.createLinearGradient(mx, my, mx + reach * (1 - e), my - reach * e);
        g.addColorStop(0, `rgba(${BONE},${.07 + .12 * act})`); g.addColorStop(1, `rgba(${BONE},0)`);
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.restore();
        ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        trace(ed, 0); ctx.strokeStyle = `rgba(${BONE},${.05 * act})`; ctx.lineWidth = 16; ctx.stroke();      // spray
        trace(ed, 3 * (1 - e)); ctx.strokeStyle = `rgba(${BONE},${.10 + .3 * act})`; ctx.lineWidth = 3; ctx.stroke(); // foam
        trace(ed, 0); ctx.strokeStyle = TH[j].ac; ctx.globalAlpha = .6; ctx.lineWidth = 1.5; ctx.stroke(); ctx.globalAlpha = 1; // lit crest
      }
    }
    // text/background tokens follow whichever theme owns the top of the screen (where the pinned name and nav sit)
    const idx = k + (pAt(40) > .5 ? 1 : 0);
    if (idx !== topIdx) { topIdx = idx; document.body.dataset.mood = TH[idx].mood; document.body.dataset.scene = TH[idx].id; }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden || now - last < (phone.matches ? 42 : 33)) return;
    last = now; vel += (clamp((scrollY - lastY) / 60, -1, 1) - vel) * .15; lastY = scrollY;
    draw(now);
  }
  size(); addEventListener('resize', () => { size(); draw(performance.now()); });
  if (reduce.matches) { draw(0); addEventListener('scroll', () => requestAnimationFrame(draw), { passive: true }); }
  else requestAnimationFrame(frame);
})();
