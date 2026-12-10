/* field.js — one fixed canvas behind the page. It morphs per section (body[data-scene]) and reacts to scroll position and speed.
   Two patterns (flowing lines, concentric rings) cross-fade; every parameter eases toward the current section's target. */
(() => {
  const cv = document.getElementById('field');
  if (!cv) return;
  const ctx = cv.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const phone = matchMedia('(max-width: 760px)');
  const BRASS = [194, 164, 107], WINEINK = [143, 39, 64], AMBER = [255, 200, 87], INK = [20, 22, 26], CREAM = [251, 238, 216], BLUE = [29, 78, 216], GOLD = [217, 179, 106];
  // n lines/rings · amp wave height · freq waves · ang degrees · alpha · rgb · ring 0..1 · cx,cy ring centre
  const T = {
    top:         { n: 34, amp: .05,  freq: 1.4, ang: -12, a: .20, c: BRASS,   ring: 0, cx: .5,  cy: .5 },
    about:       { n: 46, amp: .012, freq: 3,   ang: 90,  a: .10, c: WINEINK, ring: 0, cx: .5,  cy: .5 },
    research:    { n: 26, amp: .09,  freq: 1.1, ang: -3,  a: .2, c: AMBER,  ring: 0, cx: .5,  cy: .5 },
    work:        { n: 30, amp: .03,  freq: 5,   ang: 35,  a: .09, c: INK,   ring: 0, cx: .5,  cy: .5 },
    expertise:   { n: 20, amp: .02,  freq: 2,   ang: 0,   a: .16, c: CREAM,   ring: 1, cx: .78, cy: .45 },
    credentials: { n: 64, amp: .004, freq: 2,   ang: 0,   a: .1, c: BLUE, ring: 0, cx: .5,  cy: .5 },
    contact:     { n: 14, amp: .02,  freq: 2,   ang: 0,   a: .22, c: GOLD,  ring: 1, cx: .5,  cy: .95 }
  };
  const cur = JSON.parse(JSON.stringify(T.top));
  let W = 0, H = 0, dpr = 1, last = 0, vel = 0, lastY = scrollY;

  function size() {
    dpr = Math.min(devicePixelRatio || 1, phone.matches ? 1.5 : 2);
    W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  const lerp = (a, b, k) => a + (b - a) * k;

  function drawLines(p, alpha) {
    const L = Math.hypot(W, H), n = Math.round(p.n * (phone.matches ? .6 : 1)), steps = phone.matches ? 28 : 48;
    const phase = scrollY * .0016 + performance.now() * .0002, amp = p.amp * L * (1 + Math.min(Math.abs(vel) * 3, 2.5));
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(p.ang * Math.PI / 180);
    ctx.lineWidth = 1; ctx.strokeStyle = `rgba(${p.c.map(Math.round)},${alpha})`;
    for (let i = 0; i < n; i++) {
      const y0 = (i / (n - 1) - .5) * L;
      ctx.beginPath();
      for (let s = 0; s <= steps; s++) {
        const x = (s / steps - .5) * L;
        const y = y0 + amp * Math.sin(x / L * p.freq * 6.283 + phase + i * .35);
        s ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  function drawRings(p, alpha) {
    const n = Math.round(p.n * (phone.matches ? .7 : 1)), R = Math.hypot(W, H) * .7, gap = R / n;
    const drift = (scrollY * .12 + performance.now() * .01) % gap;
    ctx.lineWidth = 1; ctx.strokeStyle = `rgba(${p.c.map(Math.round)},${alpha})`;
    for (let i = 0; i < n + 1; i++) {
      ctx.beginPath(); ctx.arc(p.cx * W, p.cy * H, Math.max(1, i * gap + drift), 0, 6.283); ctx.stroke();
    }
  }
  function frame(t) {
    requestAnimationFrame(frame);
    if (document.hidden || t - last < (phone.matches ? 42 : 33)) return;
    last = t;
    const y = scrollY; vel = lerp(vel, Math.max(-1, Math.min(1, (y - lastY) / 60)), .15); lastY = y;
    const tgt = T[document.body.dataset.scene] || T.top;
    ['n', 'amp', 'freq', 'ang', 'a', 'ring', 'cx', 'cy'].forEach(k => { cur[k] = lerp(cur[k], tgt[k], .06); });
    cur.c = cur.c.map((v, i) => lerp(v, tgt.c[i], .06));
    ctx.clearRect(0, 0, W, H);
    if (cur.ring < .98) drawLines(cur, cur.a * (1 - cur.ring));
    if (cur.ring > .02) drawRings(cur, cur.a * cur.ring);
  }
  size();
  addEventListener('resize', () => { size(); if (reduce.matches) staticDraw(); });
  function staticDraw() { ctx.clearRect(0, 0, W, H); (cur.ring > .5 ? drawRings : drawLines)(cur, cur.a); }
  if (reduce.matches) { staticDraw(); new MutationObserver(() => { Object.assign(cur, JSON.parse(JSON.stringify(T[document.body.dataset.scene] || T.top))); staticDraw(); }).observe(document.body, { attributes: true, attributeFilter: ['data-scene'] }); }
  else requestAnimationFrame(frame);
})();
