// The hero: a loss surface drawn with WebGL2, and four optimisers racing down it.
// No library. Without WebGL2 it falls back to a plain 2D canvas drawing.
import { loss, optimiser, OPTIMISERS, clamp, rng } from './core.js';

// Colours come from the tokens in style.css, so there is one place to change them.
export const token = name => getComputedStyle(document.documentElement).getPropertyValue('--' + name).trim();
// Diverging scale for a dark page: azul valleys and crimson peaks are bright, the middle fades towards the ink.
const RAMP = ['#7ab4fe', '#589aed', '#4482ce', '#3667a5', '#2f4e76', '#2e3c4d', '#4f3133', '#7a333b', '#a83a4b', '#d24a5e', '#f26074', '#ff8893'];
const INK = token('ground'), WHITE = token('text');
// Hues the surface doesn't use. Checked for colour blindness, and each racer also carries its name.
export const COLOURS = { SGD: WHITE, Momentum: '#b06ee6', Adam: token('gold'), Random: '#2ba37a' };
const HEIGHT = 0.66, BASE = -0.16, STEPS = 260;
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

export function terrain(gl2d, overlay, onRace) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const ctx = overlay.getContext('2d');
  const cam = { yaw: 0.62, pitch: 0.66, dist: 4.1, f: 2.75, sx: 0, sy: 0 };
  let W = 1, H = 1, dpr = 1, basis, racers = [], steps = 0, visible = true, dirty = true, drag = null, spin = 1;

  /* ----- camera ----- */
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function aim() {
    const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch), cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
    const target = [0, 0.14, 0], out = [sy * cp, sp, cy * cp];
    basis = { eye: target.map((t, i) => t + out[i] * cam.dist), r: [cy, 0, -sy], u: [-sy * sp, cp, -cy * sp], f: out.map(v => -v) };
  }
  function project(x, y, h = loss(x, y) * HEIGHT) {
    const d = [x - basis.eye[0], h - basis.eye[1], y - basis.eye[2]], z = dot(d, basis.f);
    const nx = (dot(d, basis.r) * cam.f) / (W / H) / z + cam.sx, ny = (dot(d, basis.u) * cam.f) / z + cam.sy;
    return [(nx * 0.5 + 0.5) * W, (0.5 - ny * 0.5) * H, z];
  }
  function hidden(x, y, h) {
    const p = [x, h + 0.02, y], d = basis.eye.map((e, i) => (e - p[i]) / cam.dist);
    for (let t = 0.05; t < 1.6; t += 0.08) {
      const a = p[0] + d[0] * t, b = p[2] + d[2] * t;
      if (Math.abs(a) > 1 || Math.abs(b) > 1) return false;
      if (loss(a, b) * HEIGHT > p[1] + d[1] * t) return true;
    }
    return false;
  }
  function pick(px, py) {
    const nx = (px / W) * 2 - 1, ny = 1 - (py / H) * 2;
    const a = ((nx - cam.sx) * (W / H)) / cam.f, b = (ny - cam.sy) / cam.f;
    const d = basis.f.map((f, i) => f + basis.r[i] * a + basis.u[i] * b);
    for (let t = 1.5; t < 7; t += 0.008) {
      const x = basis.eye[0] + d[0] * t, h = basis.eye[1] + d[1] * t, y = basis.eye[2] + d[2] * t;
      if (Math.abs(x) <= 1 && Math.abs(y) <= 1 && h <= loss(x, y) * HEIGHT) return h < BASE ? null : [x, y];
    }
    return null;
  }

  /* ----- surface ----- */
  const gl = gl2d.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: false });
  let paint;
  if (gl) {
    const N = 170, data = [], tris = [];
    const push = (x, h, y, nx, ny, nz, side) => data.push(x, h, y, nx, ny, nz, side) / 7 - 1;
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const x = (i / N) * 2 - 1, y = (j / N) * 2 - 1, e = 0.01;
      const gx = ((loss(x + e, y) - loss(x - e, y)) / (2 * e)) * HEIGHT, gy = ((loss(x, y + e) - loss(x, y - e)) / (2 * e)) * HEIGHT;
      const l = Math.hypot(gx, 1, gy);
      push(x, loss(x, y) * HEIGHT, y, -gx / l, 1 / l, -gy / l, 0);
    }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1;
      tris.push(a, c, b, b, c, d);
    }
    for (const [nx, ny] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) for (let i = 0; i < N; i++) {
      const at = k => { const t = (k / N) * 2 - 1; return nx ? [nx, t] : [t, ny]; };
      const [p, q] = [at(i), at(i + 1)];
      const a = push(p[0], loss(...p) * HEIGHT, p[1], nx, 0, ny, 1), b = push(q[0], loss(...q) * HEIGHT, q[1], nx, 0, ny, 1);
      const c = push(p[0], BASE, p[1], nx, 0, ny, 1), d = push(q[0], BASE, q[1], nx, 0, ny, 1);
      tris.push(a, c, b, b, c, d);
    }
    const shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); gl.attachShader(prog, s); };
    const prog = gl.createProgram();
    shader(gl.VERTEX_SHADER, `#version 300 es
      layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in float s;
      uniform vec3 eye, r, u, f; uniform vec4 lens; // focal length, aspect, shift x, shift y
      out float h, side; out vec3 nn;
      void main(){ vec3 d = p - eye; float z = dot(d, f);
        gl_Position = vec4(dot(d, r) * lens.x / lens.y + lens.z * z, dot(d, u) * lens.x + lens.w * z, 1.22222 * z - 2.22222, z);
        h = p.y / ${HEIGHT}; side = s; nn = n; }`);
    shader(gl.FRAGMENT_SHADER, `#version 300 es
      precision highp float; in float h, side; in vec3 nn; out vec4 o; uniform vec3 ramp[12];
      void main(){ float k = h * 12.0; vec3 c = ramp[int(clamp(floor(k), 0.0, 11.0))];
        float line = 1.0 - smoothstep(0.35, 1.15, abs(fract(k + 0.5) - 0.5) / fwidth(k));
        float light = side > 0.5 ? (abs(nn.x) > 0.5 ? 0.42 : 0.56) : 0.74 + 0.36 * clamp(dot(nn, normalize(vec3(-0.6, 0.75, 0.35))), 0.0, 1.0);
        if (h < 0.0) { c = ramp[4]; line = 0.0; }
        c = mix(c * light, vec3(0.91, 0.92, 0.95), line * (side > 0.5 ? 0.12 : 0.26));
        o = vec4(min(c, 1.0), 1.0); }`);
    gl.linkProgram(prog); gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(tris), gl.STATIC_DRAW);
    [[0, 3, 0], [1, 3, 12], [2, 1, 24]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 28, o); });
    gl.enable(gl.DEPTH_TEST);
    const U = n => gl.getUniformLocation(prog, n), loc = { eye: U('eye'), r: U('r'), u: U('u'), f: U('f'), lens: U('lens') };
    gl.uniform3fv(U('ramp'), RAMP.flatMap(rgb));
    paint = () => {
      gl.viewport(0, 0, gl2d.width, gl2d.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      for (const k of ['eye', 'r', 'u', 'f']) gl.uniform3fv(loc[k], basis[k]);
      gl.uniform4f(loc.lens, cam.f, W / H, cam.sx, cam.sy);
      gl.drawElements(gl.TRIANGLES, tris.length, gl.UNSIGNED_INT, 0);
    };
    gl2d.addEventListener('webglcontextlost', e => { e.preventDefault(); paint = () => {}; });
  } else {
    const c = gl2d.getContext('2d'), N = 56;
    paint = () => {
      c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
      const quads = [];
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => project((a / N) * 2 - 1, (b / N) * 2 - 1));
        quads.push([q, RAMP[clamp(Math.floor(loss(((i + 0.5) / N) * 2 - 1, ((j + 0.5) / N) * 2 - 1) * 12), 0, 11)]]);
      }
      quads.sort((a, b) => b[0][0][2] - a[0][0][2]);
      for (const [q, colour] of quads) { c.fillStyle = c.strokeStyle = colour; c.beginPath(); q.forEach(([x, y]) => c.lineTo(x, y)); c.closePath(); c.fill(); c.stroke(); }
    };
  }

  /* ----- racers, drawn on top ----- */
  function drawRacers() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.lineJoin = ctx.lineCap = 'round';
    for (const r of racers) {
      // project once, then draw each visible or hidden stretch as a single line
      let cover = false;
      const pts = r.path.map((p, i) => {
        p[2] ??= loss(p[0], p[1]) * HEIGHT;
        if (i % 6 === 0) cover = hidden(p[0], p[1], p[2]);
        const at = project(p[0], p[1], p[2]); at[3] = cover;
        return at;
      });
      for (const [width, colour] of [[5.5, 'rgba(11,14,20,.75)'], [2.6, COLOURS[r.name]]]) {
        ctx.lineWidth = width; ctx.strokeStyle = colour;
        for (let i = 1; i < pts.length;) {
          const under = pts[i][3];
          ctx.globalAlpha = under ? 0.22 : 1;
          ctx.beginPath(); ctx.moveTo(pts[i - 1][0], pts[i - 1][1]);
          while (i < pts.length && pts[i][3] === under) { ctx.lineTo(pts[i][0], pts[i][1]); i++; }
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
      r.at = pts[pts.length - 1];
    }
    if (racers.length) {
      const [x, y] = project(...racers[0].path[0]);
      ctx.fillStyle = WHITE; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, 4, 0, 7); ctx.fill(); ctx.stroke();
    }
    for (const r of racers) {
      ctx.fillStyle = COLOURS[r.name]; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(r.at[0], r.at[1], 8, 0, 7); ctx.fill(); ctx.stroke();
    }
    ctx.font = '600 13px Plex, sans-serif'; ctx.textBaseline = 'middle';
    let last = -Infinity;
    for (const r of [...racers].sort((a, b) => a.at[1] - b.at[1])) {
      const w = ctx.measureText(r.name).width + 14, y = Math.max(r.at[1], last + 23);
      const right = r.at[0] + 14 + w < W - 6, x = right ? r.at[0] + 14 : r.at[0] - 14 - w;
      last = y;
      ctx.fillStyle = COLOURS[r.name]; ctx.beginPath(); ctx.roundRect(x, y - 10, w, 20, 3); ctx.fill();
      ctx.fillStyle = INK; ctx.fillText(r.name, x + 7, y + 0.5);
    }
  }

  /* ----- loop ----- */
  const advance = () => { racers.forEach(r => r.step()); steps++; };
  const report = () => onRace(racers.map(r => ({ name: r.name, loss: r.loss })), steps, steps >= STEPS);
  function race(x, y, seed = (Math.random() * 1e9) | 0) {
    const random = rng(seed);
    racers = OPTIMISERS.map(n => optimiser(n, x, y, random)); steps = 0; dirty = true;
    if (calm.matches) { while (steps < STEPS) advance(); }
    report();
  }
  let clock = 0, wait = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(50, now - clock); clock = now;
    if (!visible || document.hidden) return;
    if (racers.length && steps < STEPS) {
      wait += dt;
      while (wait > 17 && steps < STEPS) { wait -= 17; advance(); dirty = true; if (steps % 5 === 0 || steps === STEPS) report(); }
    }
    if (!drag && !calm.matches) { cam.yaw += dt * 0.00005 * spin; if (cam.yaw > 1.15) spin = -1; if (cam.yaw < 0.2) spin = 1; dirty = true; }
    if (dirty) { aim(); paint(); drawRacers(); dirty = false; }
  }
  function size() {
    const box = gl2d.getBoundingClientRect();
    if (!box.width) return;
    W = box.width; H = box.height; dpr = Math.min(2, devicePixelRatio || 1);
    for (const c of [gl2d, overlay]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    const wide = innerWidth > 900;
    cam.sx = wide ? 0.4 : 0; cam.sy = wide ? 0.23 : 0.04;
    cam.dist = wide ? clamp(4.6 / (W / H) + 1.75, 4.2, 5.6) : clamp(4.9 / (W / H), 4.1, 6.2);
    dirty = true; aim();
  }

  overlay.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, yaw: cam.yaw, pitch: cam.pitch, moved: false }; });
  addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 6) drag.moved = true;
    if (drag.moved) { cam.yaw = drag.yaw - dx * 0.006; if (e.pointerType === 'mouse') cam.pitch = clamp(drag.pitch + dy * 0.004, 0.32, 1.25); dirty = true; }
  });
  addEventListener('pointerup', e => {
    if (!drag) return;
    const still = !drag.moved; drag = null;
    if (!still || e.target !== overlay) return;
    const box = overlay.getBoundingClientRect(), hit = pick(e.clientX - box.left, e.clientY - box.top);
    if (hit) race(...hit);
  });
  addEventListener('pointercancel', () => { drag = null; });
  new ResizeObserver(size).observe(gl2d);
  new IntersectionObserver(es => { visible = es[es.length - 1].isIntersecting; }).observe(gl2d);
  size();
  race(-0.02, 0.03, 895);
  requestAnimationFrame(frame);
  return { race, random: () => { let x, y; do { x = Math.random() * 1.8 - 0.9; y = Math.random() * 1.8 - 0.9; } while (loss(x, y) < 0.5); race(x, y); } };
}
