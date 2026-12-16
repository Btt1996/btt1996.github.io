/* intro.js — ~3s intro. Six section themes spiral in and collide at the centre; the debris recomposes into the name as a smooth
   left-to-right flow along curved paths; while the name glides to the hero, the storm itself becomes the side waves (themes.js).
   Also owns window.fitMark (name fills the page width). Needs #loader > canvas#storm + #loaderName, and #mark. Load before motion.js. */
(() => {
  const root = document.documentElement;
  const L = document.getElementById('loader');
  const mark = document.getElementById('mark');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.__bandBoost = (L && !reduce) ? 1 : 0; // 1 = side waves spread across the screen (the storm), 0 = resting 3% strips

  function fit() { // size the name so it spans the page width, in whatever font is loaded
    if (!mark) return;
    root.style.setProperty('--mark-fs', '100px');
    const w = mark.offsetWidth || 1, probe = document.createElement('div');
    probe.style.cssText = 'position:absolute;visibility:hidden;padding-left:var(--pad)'; document.body.appendChild(probe);
    const pad = parseFloat(getComputedStyle(probe).paddingLeft) || 40; probe.remove();
    const fs = Math.min(100 * (innerWidth - pad * 2) / w, innerHeight * (innerWidth < 761 ? .28 : .42));
    root.style.setProperty('--mark-fs', fs.toFixed(1) + 'px');
    root.style.setProperty('--mark-h', mark.offsetHeight + 'px');
  }
  window.fitMark = fit;

  const fontsReady = () => Promise.race([
    (document.fonts && document.fonts.load ? document.fonts.load('400 100px "BT Flow Sans"', 'AHMED') : Promise.resolve()).catch(() => {}),
    new Promise(r => setTimeout(r, 900))
  ]);
  const finish = () => { fit(); root.classList.add('is-loaded'); if (L) L.remove(); window.dispatchEvent(new Event('loader:done')); };
  setTimeout(() => { if (!root.classList.contains('is-loaded')) { window.__bandBoost = 0; finish(); } }, 7000); // failsafe

  if (!L || reduce) { fontsReady().then(finish); return; }

  try { history.scrollRestoration = 'manual'; } catch (e) {}
  scrollTo(0, 0);

  const cv = document.getElementById('storm'), ctx = cv.getContext('2d'), nameEl = document.getElementById('loaderName');
  const phone = innerWidth < 761;
  const dpr = Math.min(devicePixelRatio || 1, phone ? 1.5 : 2);
  const W = innerWidth, H = innerHeight, cx = W / 2, cy = H / 2, R = Math.max(W, H) * .62;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const THEMES = [
    { bg: '#0d1713', ac: '#cdb77c', f: '"BT Flow Sans"' }, { bg: '#e8dfcf', ac: '#8f2740', f: '"BT Flow Sans"' },
    { bg: '#0b1747', ac: '#ffc857', f: '"BT Flow Sans"' },      { bg: '#cfd2d4', ac: '#e4572e', f: '"BT Flow Sans"' },
    { bg: '#a8492a', ac: '#f4d58d', f: '"BT Flow Sans"' }, { bg: '#dbe6f3', ac: '#1d4ed8', f: '"BT Flow Sans"' }
  ];
  const PAL = [[205, 183, 124], [255, 200, 87], [232, 223, 207], [228, 87, 46], [214, 120, 80], [110, 150, 255]], BONE = [239, 231, 216];
  const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = u => u * u * (3 - 2 * u);
  const inOut = u => u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;

  const TC = .95, TS = 1.15, GATHER = .85, DELAY = .3, TX = TS + GATHER + DELAY, TG = TX + .1, TD = TG + .85;
  let parts = [], debris = [], sampled = false, flashDone = false, started = 0, handed = false, travel = false;

  fit();
  function place(x, y) { nameEl.style.transform = `translate3d(${x}px,${y}px,0)`; }

  function sample() {
    fit();
    const nw = nameEl.offsetWidth, nh = nameEl.offsetHeight, fs = parseFloat(getComputedStyle(nameEl).fontSize);
    const x0 = (W - nw) / 2, y0 = (H - nh) / 2;
    place(x0, y0);
    const off = document.createElement('canvas'); off.width = W; off.height = H;
    const o = off.getContext('2d'), cs = getComputedStyle(nameEl);
    o.font = `${cs.fontWeight} ${fs}px ${cs.fontFamily}`; o.textBaseline = 'alphabetic'; o.fillStyle = '#fff';
    const m = o.measureText('M'), asc = m.fontBoundingBoxAscent || fs * .8, desc = m.fontBoundingBoxDescent || fs * .2;
    o.fillText(nameEl.textContent.trim().toUpperCase(), x0, y0 + (fs - (asc + desc)) / 2 + asc);
    const px = o.getImageData(0, 0, W, H).data, step = Math.max(3, Math.round(fs / 55)), pts = [];
    for (let y = 0; y < H; y += step) for (let x = 0; x < W; x += step) if (px[(y * W + x) * 4 + 3] > 128) pts.push([x, y]);
    while (pts.length > 3000) pts.splice((Math.random() * pts.length) | 0, 1);
    const mnX = Math.min(...pts.map(p => p[0])), spanX = (Math.max(...pts.map(p => p[0])) - mnX) || 1;
    // Everything is a smooth function of the target position, so neighbours travel together as one flowing ribbon.
    parts = pts.map(([tx, ty]) => {
      const q = (tx - mnX) / spanX;
      return { tx, ty, a0: q * 6.283 * 1.4 + ty / H * .8, r0: R * (.5 + .32 * Math.sin(tx * .004 + ty * .012)),
        d: q * DELAY, c: Math.min(PAL.length - 1, Math.floor(q * PAL.length)), sx: 0, sy: 0, x: cx, y: cy, size: step * .72 };
    });
    sampled = true;
  }
  fontsReady().then(sample);

  function frame(now) {
    if (!started) started = now;
    const t = (now - started) / 1000;
    if (t < TD + .05) requestAnimationFrame(frame);

    const f = flashDone ? Math.exp(-(t - TC) * 9) : 0;
    ctx.save();
    if (t > TC && f > .02) ctx.translate((Math.random() - .5) * 10 * f, (Math.random() - .5) * 10 * f);
    ctx.fillStyle = t < TS ? 'rgba(13,23,19,.22)' : 'rgba(13,23,19,.6)'; ctx.fillRect(-20, -20, W + 40, H + 40);

    if (t < TS + .4) for (let k = 0; k < 16; k++) { // storm streaks
      const rk = (.12 + .88 * ((k * .618 + t * .4) % 1)) * R;
      ctx.strokeStyle = rgb(PAL[k % PAL.length], .13 * (1 - clamp((t - TC) / .5)));
      ctx.beginPath(); ctx.ellipse(cx, cy, rk, rk * .62, t * (2 + k * .08) + k, 0, 1.1 + k % 3 * .4); ctx.stroke();
    }
    if (t < TC) { // theme panels collide
      const u = t / TC;
      THEMES.forEach((th, k) => {
        const ang = k * Math.PI / 3 + .5 + u * u * 5.5, r = R * (1 - Math.pow(u, 2.2)), s = Math.min(W, H) * .3 * (1 - .35 * u);
        ctx.save(); ctx.translate(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r * .75); ctx.rotate(ang * 1.7);
        ctx.globalAlpha = .95; ctx.fillStyle = th.bg; ctx.fillRect(-s * .6, -s * .4, s * 1.2, s * .8);
        ctx.strokeStyle = th.ac; ctx.lineWidth = 1.5; ctx.strokeRect(-s * .6, -s * .4, s * 1.2, s * .8);
        ctx.fillStyle = th.ac; ctx.font = `${s * .42}px ${th.f}, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('Aa', 0, 0);
        ctx.restore();
      });
    }
    if (t >= TC) { // collision: flash, shockwave, a light burst
      if (!flashDone) {
        flashDone = true;
        for (let i = 0; i < 90; i++) { const a = Math.random() * 6.283, v = 300 + Math.random() * 800; debris.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: .4 + Math.random() * .4, c: BONE }); }
      }
      if (f > .02) {
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.min(W, H) * .55);
        g.addColorStop(0, rgb(BONE, f * .9)); g.addColorStop(1, rgb(BONE, 0)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = rgb(BONE, f); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, (t - TC) * Math.max(W, H) * 1.4, 0, 6.283); ctx.stroke();
      }
      debris.forEach(d => { const age = t - TC; if (age > d.l) return; d.x += d.vx * .016; d.y += d.vy * .016; ctx.fillStyle = rgb(d.c, 1 - age / d.l); ctx.fillRect(d.x, d.y, 2.5, 2.5); });
    }
    if (sampled) { // particles: coherent vortex -> flowing curves -> name
      const mixU = smooth(clamp((t - TS) / (GATHER + DELAY))), batches = PAL.map(() => []);
      parts.forEach(p => {
        if (t < TS) {
          const u = smooth(t / TS), r = p.r0 * (1 - .55 * u), a = p.a0 + t * (1 + .6 * u);
          p.x = cx + Math.cos(a) * r; p.y = cy + Math.sin(a) * r * .62; p.sx = p.x; p.sy = p.y;
        } else {
          const e = inOut(clamp((t - TS - p.d) / GATHER)), dx = p.tx - p.sx, dy = p.ty - p.sy;
          const cxp = (p.sx + p.tx) / 2 - dy * .22, cyp = (p.sy + p.ty) / 2 + dx * .22, i = 1 - e; // one shared bend: smooth ribbon
          p.x = i * i * p.sx + 2 * i * e * cxp + e * e * p.tx; p.y = i * i * p.sy + 2 * i * e * cyp + e * e * p.ty;
        }
        batches[p.c].push(p);
      });
      ctx.fillStyle = rgb(BONE); batches.forEach(b => b.forEach(p => ctx.fillRect(p.x, p.y, p.size, p.size))); // name + debris: ONE bone colour (#EFE7D8) start to finish
    }
    ctx.restore();

    // hand-off: name crossfades to real text and glides to the hero; the storm becomes the side waves
    if (sampled && t >= TX && !handed) { handed = true; nameEl.classList.add('on'); cv.style.opacity = 0; }
    if (handed && t >= TG && !travel) {
      travel = true;
      fit(); const r = mark.getBoundingClientRect();
      L.style.backgroundColor = 'transparent';
      const logo = mark.querySelector('.bt-logo--mark');
      place(r.left + (logo ? logo.getBoundingClientRect().width + (parseFloat(getComputedStyle(mark).columnGap) || 0) : 0), r.top);
      const t1 = performance.now(); // spread-out waves settle into the resting side strips
      (function settle() { const u = clamp((performance.now() - t1) / 1500); window.__bandBoost = 1 - inOut(u); if (u < 1) requestAnimationFrame(settle); })();
    }
    if (travel && t >= TD) { travel = false; handed = 'done'; finish(); }
  }
  requestAnimationFrame(frame);
})();
