/* SI's paint, taken out of the SI app (ui/paint.js) for this site: marbled colour in SI's rainbow that you can push
   through with the cursor like thick wet paint. The shaders and the fluid step are SI's own; what is new here is only
   the host: Paint.attach(el) puts a canvas in an element, and one loop draws the ones that are on screen.
   Without WebGL2 the element keeps its CSS rainbow; with reduced motion the marble is still. */
(function () {
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const AMB = 22;
const VS = `#version 300 es
in vec2 p; out vec2 uv; void main(){ uv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;
const HEAD = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 uv; out vec4 o;
`;
// SI's colours, pink to light blue, and the marble they're swirled into
const MARBLE = `
uniform float t, asp; uniform vec2 seed;
vec3 pal(float x) {
vec3 a = vec3(.957, .447, .714), b = vec3(.753, .518, .988), c = vec3(.545, .486, .965), d = vec3(.376, .647, .980), e = vec3(.490, .827, .988);
x = clamp(x, 0., 1.);
return x < .25 ? mix(a, b, x * 4.) : x < .5 ? mix(b, c, x * 4. - 1.) : x < .75 ? mix(c, d, x * 4. - 2.) : mix(d, e, x * 4. - 3.);
}
float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f);
return mix(mix(h(i), h(i + vec2(1, 0)), u.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), u.x), u.y); }
float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * n(p); p = p * 2.03 + vec2(1.7, 9.2); a *= .5; } return s; }
vec3 marble(vec2 uv) {
// long, stretched swirls like poured paint: wide along the box, folded by two rounds of warping
vec2 p = uv * vec2(asp * .5, 1.) * .9 + seed;
vec2 q = vec2(fbm(p + .025 * t), fbm(p + vec2(5.2, 1.3) - .02 * t));
vec2 r = vec2(fbm(p + 4. * q + vec2(1.7, 9.2) + .03 * t), fbm(p + 4. * q + vec2(8.3, 2.8)));
float f = fbm(p + 4. * r);
vec3 col = pal(smoothstep(.25, .75, f + .3 * (q.y - .5)));
// pale veins where the folds meet, and a darker seam beside them, as in marbled paper
float k = r.x - .5, vein = 1. - smoothstep(0., .03, abs(k)), seam = 1. - smoothstep(.02, .07, abs(k - .05));
col = mix(col, col * .72, .35 * seam);
return mix(col, vec3(1., .95, 1.), .5 * vein);
}
`;
const FS = {
  // add the cursor's push, a soft round dab of force
  splat: `uniform sampler2D V; uniform vec2 pt, f, px; uniform float r;
void main() { vec2 d = (uv - pt) * px; o = vec4(texture(V, uv).xy + f * exp(-dot(d, d) / (r * r)), 0., 1.); }`,
  // carry a field along the velocity (semi-Lagrangian), losing a little each step
  advect: `uniform sampler2D V, S; uniform vec2 vt; uniform float dt, keep;
void main() { o = keep * texture(S, uv - dt * texture(V, uv).xy * vt); }`,
  // the colour is carried by the fluid and by the current, and drifts back toward the marble. The current is the
  // curl of a slowly changing noise: smooth, and it swirls without piling the paint up anywhere
  dye: `uniform sampler2D V, S; uniform vec2 vt, px; uniform float dt, back, amb;` + MARBLE + `
float psi(vec2 p) { return n(p + vec2(.11, -.07) * t) + .5 * n(p * 2.1 + vec2(-.06, .09) * t + 3.7); }
vec2 cur(vec2 uv) { vec2 p = uv * vec2(asp, 1.) * 1.3 + seed; float e = .05;
return vec2(psi(p + vec2(0, e)) - psi(p - vec2(0, e)), psi(p - vec2(e, 0)) - psi(p + vec2(e, 0))) / (2. * e); }
void main() { vec2 d = dt * (texture(V, uv).xy * vt + amb * cur(uv) / px);
vec3 a = texture(S, uv - d).rgb; o = vec4(mix(a, marble(uv), back), 1.); }`,
  base: MARBLE + `void main() { o = vec4(marble(uv), 1.); }`,
  curl: `uniform sampler2D V; uniform vec2 vt;
void main() { float L = texture(V, uv - vec2(vt.x, 0)).y, R = texture(V, uv + vec2(vt.x, 0)).y, B = texture(V, uv - vec2(0, vt.y)).x, T = texture(V, uv + vec2(0, vt.y)).x;
o = vec4(.5 * (R - L - T + B), 0., 0., 1.); }`,
  // keeps the swirls from smoothing out, which is what makes it read as slime rather than smoke
  vort: `uniform sampler2D V, C; uniform vec2 vt; uniform float dt, k;
void main() { float L = texture(C, uv - vec2(vt.x, 0)).x, R = texture(C, uv + vec2(vt.x, 0)).x, B = texture(C, uv - vec2(0, vt.y)).x, T = texture(C, uv + vec2(0, vt.y)).x, c = texture(C, uv).x;
vec2 f = .5 * vec2(abs(T) - abs(B), abs(R) - abs(L)); f /= length(f) + 1e-4; f *= k * c; f.y = -f.y;
o = vec4(texture(V, uv).xy + f * dt, 0., 1.); }`,
  div: `uniform sampler2D V; uniform vec2 vt;
void main() { vec2 c = texture(V, uv).xy; float L = texture(V, uv - vec2(vt.x, 0)).x, R = texture(V, uv + vec2(vt.x, 0)).x, B = texture(V, uv - vec2(0, vt.y)).y, T = texture(V, uv + vec2(0, vt.y)).y;
if (uv.x - vt.x < 0.) L = -c.x; if (uv.x + vt.x > 1.) R = -c.x; if (uv.y - vt.y < 0.) B = -c.y; if (uv.y + vt.y > 1.) T = -c.y;
o = vec4(.5 * (R - L + T - B), 0., 0., 1.); }`,
  press: `uniform sampler2D P, D; uniform vec2 vt;
void main() { float L = texture(P, uv - vec2(vt.x, 0)).x, R = texture(P, uv + vec2(vt.x, 0)).x, B = texture(P, uv - vec2(0, vt.y)).x, T = texture(P, uv + vec2(0, vt.y)).x;
o = vec4((L + R + B + T - texture(D, uv).x) * .25, 0., 0., 1.); }`,
  grad: `uniform sampler2D P, V; uniform vec2 vt;
void main() { float L = texture(P, uv - vec2(vt.x, 0)).x, R = texture(P, uv + vec2(vt.x, 0)).x, B = texture(P, uv - vec2(0, vt.y)).x, T = texture(P, uv + vec2(0, vt.y)).x;
o = vec4(texture(V, uv).xy - .5 * vec2(R - L, T - B), 0., 1.); }`,
  // the paint on screen, with a faint wet sheen where it folds
  show: `uniform sampler2D S; uniform vec2 st;
float l(vec2 o) { return dot(texture(S, uv + o).rgb, vec3(.3, .59, .11)); }
void main() { vec3 c = texture(S, uv).rgb; vec2 g = vec2(l(vec2(st.x, 0)) - l(-vec2(st.x, 0)), l(vec2(0, st.y)) - l(-vec2(0, st.y)));
float s = pow(max(dot(normalize(vec3(-g * 5., 1.)), normalize(vec3(-.35, .55, 1.))), 0.), 28.);
o = vec4(c + .22 * s, 1.); }`,
};

// one WebGL context draws every box. A box keeps its fields in textures of its own and borrows the shared canvas only
// for the moment its picture is drawn and copied into the box's plain canvas, so a box keeps its picture when its
// fields are put away. One context: the shaders compile once, and nothing is made while you scroll
const KD = .45;   // dye texels per CSS pixel at a pixel ratio of 1 (the marble is soft: more doesn't show)
let X = null;
function shared() {
  if (X) return X.dead ? null : X;
  X = { dead: true };
  const cv = document.createElement('canvas'); cv.width = cv.height = 16;
  const gl = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) return null;
  function compile(src) {
    const sh = (type, s) => { const x = gl.createShader(type); gl.shaderSource(x, s); gl.compileShader(x); return x };
    const p = gl.createProgram(), v = sh(gl.VERTEX_SHADER, VS), f = sh(gl.FRAGMENT_SHADER, HEAD + src); gl.attachShader(p, v); gl.attachShader(p, f);
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getShaderInfoLog(f) || gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name) }
    return { p, u };
  }
  let PG;
  try { PG = Object.fromEntries(Object.entries(FS).map(([k, s]) => [k, compile(s)])) }
  catch (e) { console.warn('paint:', e.message); return null }
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); X.dead = true });
  X = { cv, gl, PG, dead: false };
  return X;
}

function make(dc) {
  const C = shared(); if (!C) return null;
  const { cv, gl, PG } = C, d2 = dc.getContext("2d");
  document.documentElement.classList.add('has-paint');
  const made = [];
  function target(w, h, fmt) {
    const [ifmt, f, ty] = fmt === 1 ? [gl.R16F, gl.RED, gl.HALF_FLOAT] : fmt === 2 ? [gl.RG16F, gl.RG, gl.HALF_FLOAT] : [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT];
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, f, ty, null);
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    return { tex, fb, w, h, free() { gl.deleteTexture(tex); gl.deleteFramebuffer(fb) } };
  }
  const pair = (w, h, fmt) => { let a = target(w, h, fmt), b = target(w, h, fmt); return { get r() { return a }, get w() { return b }, swap() { [a, b] = [b, a] }, free() { a.free(); b.free() } } };
  // the picture size of this box (dye texels); the shared canvas is at least this big, and this box draws in its lower left
  let DW = 8, DH = 8;
  function run(prog, out, uni = {}) {
    const P = PG[prog]; gl.useProgram(P.p); let unit = 0;
    for (const [k, v] of Object.entries(uni)) {
      const loc = P.u[k]; if (loc == null) continue;
      if (v && v.tex) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v.tex); gl.uniform1i(loc, unit++) }
      else if (Array.isArray(v)) gl['uniform' + v.length + 'f'](loc, ...v); else gl.uniform1f(loc, v);
    }
    if (out) { gl.bindFramebuffer(gl.FRAMEBUFFER, out.fb); gl.viewport(0, 0, out.w, out.h) } else { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, DW, DH) }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // each box gets a marble of its own
  const seed = [Math.random() * 40, Math.random() * 40];
  let W = 0, H = 0, quiet = 0, vel, dye, prs, dv, crl, cell = 6, t = Math.random() * 100, last = 0, still = true, gone = false;
  const P = { key: null, splats: [], prev: null, used: 0, get dead() { return gone || C.dead } };
  function size() {
    const r = dc.getBoundingClientRect(), w = Math.round(r.width), h = Math.round(r.height);
    if (!w || !h || (w === W && h === H)) return false;
    W = w; H = h; const k = Math.min(devicePixelRatio || 1, 1.5) * KD;
    DW = Math.max(8, Math.round(w * k)); DH = Math.max(8, Math.round(h * k)); dc.width = DW; dc.height = DH;
    for (const x of [vel, dye, prs, dv, crl]) if (x) x.free();
    const gw = Math.max(8, Math.round(w / cell)), gh = Math.max(4, Math.round(h / cell));
    vel = pair(gw, gh, 2); prs = pair(gw, gh, 1); dv = target(gw, gh, 1); crl = target(gw, gh, 1); dye = pair(DW, DH, 4);
    run('base', dye.r, { t, asp: w / h, seed }); still = true;
    return true;
  }
  const show = () => {
    if (cv.width < DW || cv.height < DH) { cv.width = Math.max(cv.width, DW); cv.height = Math.max(cv.height, DH) }
    run('show', null, { S: dye.r, st: [1 / DW, 1 / DH] }); d2.drawImage(cv, 0, cv.height - DH, DW, DH, 0, 0, DW, DH);
  };
  function step(dt) {
    const vt = [1 / vel.r.w, 1 / vel.r.h], asp = W / H;
    for (const [x, y, dx, dy] of P.splats.splice(0)) {
      // the push, in grid cells per second, follows the cursor's own speed
      run('splat', vel.w, { V: vel.r, pt: [x / W, 1 - y / H], f: [dx / cell * 9, -dy / cell * 9], px: [W, H], r: 26 }); vel.swap(); still = false; quiet = 0;
    }
    if (still) return false;
    run('curl', crl, { V: vel.r, vt });
    run('vort', vel.w, { V: vel.r, C: crl, vt, dt, k: 22 }); vel.swap();
    run('div', dv, { V: vel.r, vt });
    for (let i = 0; i < 18; i++) { run('press', prs.w, { P: prs.r, D: dv, vt }); prs.swap() }
    run('grad', vel.w, { P: prs.r, V: vel.r, vt }); vel.swap();
    run('advect', vel.w, { V: vel.r, S: vel.r, vt, dt, keep: Math.exp(-dt * 1.4) }); vel.swap();
    run('dye', dye.w, { V: vel.r, S: dye.r, vt, px: [W, H], amb: AMB, dt, back: 1 - Math.exp(-dt * .3), t, asp, seed }); dye.swap();
    return true;
  }
  // stop simulating a while after the last push, when the paint has stopped moving
  function settle(dt) { if (still) return; quiet += dt; if (quiet > 6) { still = true; quiet = 0; run('advect', vel.w, { V: vel.r, S: vel.r, vt: [0, 0], dt: 0, keep: 0 }); vel.swap() } }
  // just put in a box: the right size, and painted before the box is first seen
  P.placed = now => { if (size() || dye) show(); last = now };
  // one frame; says whether the fluid is moving and wants every frame. A held box (a pane you're not in) keeps its
  // last picture and only draws when it's pushed or changes size
  P.frame = (now, held) => {
    const fresh = size();
    if (!dye) return false;  // a box that isn't laid out (hidden) has nothing to draw yet
    if (RM) { if (fresh) show(); return false }
    const pushed = !still || P.splats.length;
    if (held && !pushed) { if (fresh) show(); last = now; return false }
    const dt = Math.min(pushed ? .033 : .1, (now - last) / 1000 || .016); last = now;
    t += dt;
    if (!step(dt)) run('dye', dye.w, { V: vel.r, S: dye.r, vt: [0, 0], px: [W, H], amb: AMB, dt, back: 1 - Math.exp(-dt * .3), t, asp: W / H, seed }), dye.swap();
    show(); settle(dt);
    return !still;
  };
  P.free = () => { gone = true; for (const x of [vel, dye, prs, dv, crl]) if (x) x.free(); vel = dye = prs = dv = crl = null };
  return P;
}


// boxes with fields at once; past this the one off screen longest gives its fields back (its picture stays)
const pool = [], MAXGL = /Android|iPhone|iPad|Mobi/.test(navigator.userAgent) ? 5 : 8;
let raf = 0;
// can this browser run it at all: the shared context is made on the first box
const probe = () => !!shared();
// fields for a box on screen; if too many boxes have them, put away the one that has been off screen longest
function ensure(r, now) {
  if (r.gl && !r.gl.dead) return r.gl;
  r.gl = null;
  if (r.failed) return null;
  const alive = pool.filter(x => x.gl && !x.gl.dead);
  if (alive.length >= MAXGL) {
    const spare = alive.filter(x => !x.vis).sort((a, b) => a.seen - b.seen)[0];
    if (!spare) return null;
    spare.gl.free(); spare.gl = null;
  }
  const g = make(r.dc);
  if (!g) { r.failed = true; return null }
  r.gl = g; g.placed(now); return g;
}
const shown = c => c.checkVisibility ? c.checkVisibility({visibilityProperty: true, checkVisibilityCSS: true}) : c.offsetWidth > 0;
function loop(now) {
  raf = 0;
  let live = false;
  for (const r of pool) {
    if (!r.vis || !r.dc.isConnected || document.hidden) continue;
    if (!shown(r.dc)) continue;   // a canvas nobody can see (a title drawn by the pipe, a hidden tube) costs nothing
    r.seen = now;
    const g = ensure(r, now); if (!g) continue;
    if (r.splats.length) g.splats.push(...r.splats.splice(0));
    // at rest the current is slow: 20 frames a second is enough; a push gets every frame
    const pushing = r.wants || g.splats.length;
    if (!pushing && now - (r.drawn || 0) < 48) { live = true; continue }
    r.drawn = now;
    r.wants = g.frame(now, false);
    live = true;
  }
  if (live && !RM) raf = requestAnimationFrame(loop);
}
const wake = () => { if (!raf) raf = requestAnimationFrame(loop) };
const io = new IntersectionObserver(es => { for (const e of es) { const p = pool.find(x => x.host === e.target); if (p) p.vis = e.isIntersecting } wake() }, { rootMargin: '300px' });
function attach(host) {
  if (pool.some(p => p.host === host)) return true;
  if (!probe()) return false;
  const dc = document.createElement('canvas'); dc.className = 'paint'; dc.setAttribute('aria-hidden', 'true');
  host.prepend(dc); host.classList.add('painted');
  pool.push({host, dc, vis: false, gl: null, splats: [], prev: null, seen: 0}); io.observe(host);
  wake();
  return true;
}
function stir(cx, cy, mx, my) {
  if (RM) return;
  for (const p of pool) {
    if (!p.vis) { p.prev = null; continue }
    const r = p.dc.getBoundingClientRect(), x = cx - r.left, y = cy - r.top, m = 12;
    if (x < -m || y < -m || x > r.width + m || y > r.height + m) { p.prev = null; continue }
    // a mouse pushes the liquid where it moves over it; a finger scrolls the glass with it, so its motion on the screen counts
    if (mx != null) { if (p.prev) { p.splats.push([x, y, mx - p.prev[0], my - p.prev[1]]); wake() } p.prev = [mx, my] }
    else { if (p.prev) { p.splats.push([x, y, x - p.prev[0], y - p.prev[1]]); wake() } p.prev = [x, y] }
  }
}
addEventListener('pointermove', e => { if (e.pointerType !== 'touch') stir(e.clientX, e.clientY) }, { passive: true });
addEventListener('touchmove', e => { const f = e.touches[0]; if (f) stir(f.clientX, f.clientY, f.clientX, f.clientY) }, { passive: true });
addEventListener('touchend', () => { for (const p of pool) p.prev = null }, { passive: true });
addEventListener('pointerleave', () => { for (const p of pool) p.prev = null });
document.addEventListener('visibilitychange', wake);
addEventListener('resize', wake);
window.Paint = { attach, wake };
})();
