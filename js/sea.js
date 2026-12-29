/* sea.js — animated liquid-sea background (WebGL fragment shader, half-res, adaptive) with CSS-gradient fallback.
   Public API: SEA.setTarget(sceneFloat), SEA.setVelocity(v), SEA.setPointer(x01,y01,speed), SEA.ready */
(function () {
  'use strict';
  var hex = function (h) { return [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255]; };
  /* One palette per scene: deep, mid, light + [scale, speed, specular, flow]. Built from the BT palette sunk into black. */
  var P = [
    { k: 'hero',        a: '#04070a', b: '#0a2c40', c: '#2F86B0', m: [1.55, 1.00, .55, 1.0] },   // obsidian + BT Blue glints
    { k: 'about',       a: '#0e0c0a', b: '#2b251e', c: '#9E9688', m: [1.25, .70, .42, .6] },    // gray-brown tidewater
    { k: 'research',    a: '#020e17', b: '#00486b', c: '#358FB5', m: [1.85, .90, .65, .9] },    // deep-blue archive
    { k: 'bt',          a: '#1b0805', b: '#6b2517', c: '#D96F57', m: [1.45, 1.35, .80, 1.4] },  // terracotta stage
    { k: 'builds',      a: '#100f0c', b: '#3a352b', c: '#E5E1D6', m: [2.20, .60, .30, .7] },    // warm-neutral umber
    { k: 'expertise',   a: '#05090c', b: '#083a55', c: '#C85A43', m: [1.70, 1.15, .80, 1.2] },  // blue currents, terracotta glints
    { k: 'credentials', a: '#03141d', b: '#0f4660', c: '#FAF9F5', m: [1.35, .60, .32, .5] },    // ice hall
    { k: 'contact',     a: '#2a0e08', b: '#a8432b', c: '#FAF9F5', m: [1.15, .85, .5, 1.0] }    // dawn
  ].map(function (p) { return { k: p.k, a: hex(p.a), b: hex(p.b), c: hex(p.c), m: p.m }; });

  var rm = false; /* animation ON by default (Ahmed 2026-12-29); Motion toggle pauses via SEA.setPaused */
  var canvas = document.getElementById('sea');
  var root = document.documentElement;
  var paused = false;
  var state = { target: 0, cur: 0, vel: 0, px: .5, py: .5, pv: 0, time: 12.0, dirty: true };

  function lerp(a, b, t) { return a + (b - a) * t; }
  function mixv(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
  function css(c) { return 'rgb(' + Math.round(c[0] * 255) + ',' + Math.round(c[1] * 255) + ',' + Math.round(c[2] * 255) + ')'; }

  function pair() {
    var i = Math.max(0, Math.min(P.length - 2, Math.floor(state.cur)));
    var t = Math.max(0, Math.min(1, state.cur - i));
    if (state.cur >= P.length - 1) { i = P.length - 2; t = 1; }
    return { p0: P[i], p1: P[i + 1], t: t };
  }
  function paintCss() {
    var q = pair(), t = q.t;
    root.style.setProperty('--sea-a', css(mixv(q.p0.a, q.p1.a, t)));
    root.style.setProperty('--sea-b', css(mixv(q.p0.b, q.p1.b, t)));
    root.style.setProperty('--sea-c', css(mixv(q.p0.c, q.p1.c, t)));
  }

  var VS = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
  var FS = [
    'precision highp float;varying vec2 v;',
    'uniform vec2 uRes,uMouse;uniform float uTime,uMix,uVel,uMV,uScroll;',
    'uniform vec3 a0,b0,c0,a1,b1,c1;uniform vec4 m0,m1;',
    'float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}',
    'float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);',
    ' return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}',
    'float fbm(vec2 p){float s=0.,a=.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);for(int i=0;i<4;i++){s+=a*noise(p);p=m*p;a*=.5;}return s;}',
    'float H(vec2 p,float t,float sc,float fl){',
    ' p*=sc;vec2 q=vec2(fbm(p+vec2(0.,t)),fbm(p+vec2(5.2,1.3)-t*.8));',
    ' vec2 r=vec2(fbm(p+(1.6+.8*fl)*q+vec2(1.7,9.2)+t*.5),fbm(p+(1.6+.8*fl)*q+vec2(8.3,2.8)-t*.4));',
    ' return fbm(p+2.3*r);}',
    'void main(){',
    ' float asp=uRes.x/uRes.y;vec2 uv=v;vec2 p=(uv-.5)*vec2(asp,1.);p.y+=uScroll*.12;',
    ' float sc=mix(m0.x,m1.x,uMix),sp=mix(m0.y,m1.y,uMix),spec=mix(m0.z,m1.z,uMix),fl=mix(m0.w,m1.w,uMix);',
    ' float t=uTime*sp*.1;',
    ' vec2 mo=(uMouse-.5)*vec2(asp,1.);',
    ' float h=H(p,t,sc,fl);',
    ' float d=length(p-mo);float rip=sin(d*26.-uTime*3.)*exp(-d*4.5)*uMV;',
    ' h+=rip*.045;',
    ' float e=.006;',
    ' float hx=H(p+vec2(e,0.),t,sc,fl)+(sin(length(p+vec2(e,0.)-mo)*26.-uTime*3.)*exp(-length(p+vec2(e,0.)-mo)*4.5)*uMV)*.045;',
    ' float hy=H(p+vec2(0.,e),t,sc,fl)+(sin(length(p+vec2(0.,e)-mo)*26.-uTime*3.)*exp(-length(p+vec2(0.,e)-mo)*4.5)*uMV)*.045;',
    ' vec3 n=normalize(vec3((h-hx)/e*.55,(h-hy)/e*.55,1.));',
    ' vec3 L=normalize(vec3(-.45,.55,.7));vec3 Hh=normalize(L+vec3(0.,0.,1.));',
    ' float sp1=pow(max(dot(n,Hh),0.),60.)*spec*(1.+uVel*1.5);',
    ' float rim=pow(1.-n.z,2.)*.9;',
    // liquid front: next palette floods up from the bottom, shaped by the wave field
    ' float f=uMix*1.7-uv.y*.5-h*.4;float k=smoothstep(0.,.32,f);',
    ' vec3 A=mix(a0,a1,k),B=mix(b0,b1,k),C=mix(c0,c1,k);',
    ' float body=smoothstep(.22,.78,h);',
    ' vec3 col=mix(A,B,body);',
    ' col+=C*(sp1*.9+rim*.10*spec+smoothstep(.62,.9,h)*.07);',
    ' float edge=smoothstep(.0,.05,abs(f-.16))*0.;',
    ' col+=C*.10*exp(-abs(f-.16)*18.)*step(.001,uMix)*step(uMix,.999);',
    ' col*=1.-.35*dot(uv-.5,uv-.5)*2.;',
    ' col+=(hash(gl_FragCoord.xy+uTime)-.5)/200.;',
    ' gl_FragColor=vec4(col,1.);}'
  ].join('\n');

  var gl = null, prog, U = {}, scale = .5, frameAvg = 16, lastT = 0, running = false, glOk = false;

  function compile(type, src) {
    var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  function initGL() {
    if (!canvas) return false;
    try {
      gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'default', preserveDrawingBuffer: false }) ||
           canvas.getContext('experimental-webgl');
      if (!gl) return false;
      prog = gl.createProgram();
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS));
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
      gl.useProgram(prog);
      var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      var loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      ['uRes', 'uMouse', 'uTime', 'uMix', 'uVel', 'uMV', 'uScroll', 'a0', 'b0', 'c0', 'a1', 'b1', 'c1', 'm0', 'm1'].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });
      canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); fallback(); });
      return true;
    } catch (err) { if (window.console) console.warn('[sea] WebGL unavailable, using CSS fallback:', err.message || err); return false; }
  }
  function fallback() { glOk = false; root.classList.add('no-gl'); if (canvas) canvas.style.display = 'none'; }

  function resize() {
    if (!glOk) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    var w = Math.max(2, Math.floor(window.innerWidth * dpr * scale)), h = Math.max(2, Math.floor(window.innerHeight * dpr * scale));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
    state.dirty = true;
  }

  function draw() {
    var q = pair();
    gl.uniform2f(U.uRes, canvas.width, canvas.height);
    gl.uniform2f(U.uMouse, state.px, 1 - state.py);
    gl.uniform1f(U.uTime, state.time);
    gl.uniform1f(U.uMix, q.t);
    gl.uniform1f(U.uVel, Math.min(state.vel, 1.5));
    gl.uniform1f(U.uMV, state.pv);
    gl.uniform1f(U.uScroll, (window.scrollY || 0) / Math.max(1, window.innerHeight) * .35);
    gl.uniform3fv(U.a0, q.p0.a); gl.uniform3fv(U.b0, q.p0.b); gl.uniform3fv(U.c0, q.p0.c);
    gl.uniform3fv(U.a1, q.p1.a); gl.uniform3fv(U.b1, q.p1.b); gl.uniform3fv(U.c1, q.p1.c);
    gl.uniform4fv(U.m0, q.p0.m); gl.uniform4fv(U.m1, q.p1.m);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function frame(ts) {
    requestAnimationFrame(frame);
    var dt = Math.min(.05, (ts - lastT) / 1000 || .016); lastT = ts;
    if (document.hidden) return;
    if (paused) { lastT = ts; return; }
    var before = state.cur;
    state.cur += (state.target - state.cur) * Math.min(1, dt * 3.2);
    if (Math.abs(state.target - state.cur) < .0005) state.cur = state.target;
    state.vel *= Math.pow(.02, dt); state.pv *= Math.pow(.15, dt);
    var changed = before !== state.cur;
    if (changed || state.dirty) paintCss();
    if (!glOk) return;
    if (rm) { if (changed || state.dirty) { draw(); state.dirty = false; } return; }
    state.time += dt * (1 + state.vel * 2.4);
    var t0 = performance.now();
    draw();
    // adaptive resolution: keep the sea cheap
    frameAvg = frameAvg * .95 + dt * 1000 * .05;
    if (frameAvg > 24 && scale > .3) { scale = Math.max(.3, scale - .04); resize(); frameAvg = 16; }
    else if (frameAvg < 11 && scale < .6) { scale = Math.min(.6, scale + .02); resize(); frameAvg = 16; }
    state.dirty = false;
  }

  glOk = initGL();
  if (!glOk) fallback(); else { resize(); window.addEventListener('resize', resize); }
  paintCss();
  requestAnimationFrame(frame);

  window.SEA = {
    ready: glOk, count: P.length, keys: P.map(function (p) { return p.k; }),
    setTarget: function (s) { state.target = Math.max(0, Math.min(P.length - 1, s)); },
    jump: function (s) { state.target = state.cur = s; state.dirty = true; },
    setVelocity: function (v) { state.vel = Math.max(state.vel, Math.min(v, 1.5)); },
    setPointer: function (x, y, sp) { state.px = x; state.py = y; state.pv = Math.max(state.pv, Math.min(1, sp)); },
    setPaused: function (p) { paused = !!p; state.dirty = true; },
    isPaused: function () { return paused; }
  };
})();
