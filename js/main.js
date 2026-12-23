import * as core from './core.js';
import { PASSAGES, PROJECTS, SKILLS } from './cv.js';
import { terrain, COLOURS } from './terrain.js';
import { setupTerminal } from './terminal.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const num = (n, d = 0) => n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const calm = matchMedia('(prefers-reduced-motion: reduce)');
// One broken demo must not take the others down with it.
const part = (name, fn) => { try { const r = fn(); if (r?.catch) r.catch(e => console.error(name, e)); return r; } catch (e) { console.error(name, e); } };

/* ---------- tooltip shared by the charts ---------- */
const tip = $('#tip');
function showTip(e, html) {
  tip.innerHTML = html; tip.hidden = false;
  const w = tip.offsetWidth, h = tip.offsetHeight;
  tip.style.left = core.clamp(e.clientX + 14, 8, innerWidth - w - 8) + 'px';
  tip.style.top = (e.clientY - h - 12 < 8 ? e.clientY + 18 : e.clientY - h - 12) + 'px';
}
const hideTip = () => { tip.hidden = true; };
addEventListener('scroll', hideTip, { passive: true });

/* ---------- scroll progress ---------- */
part('progress', () => {
  const bar = $('#progress');
  const go = () => bar.style.setProperty('--p', scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight));
  addEventListener('scroll', go, { passive: true }); addEventListener('resize', go); go();
});

/* ---------- hero ---------- */
const hero = part('hero', () => {
  const list = $('#race-list'), title = $('#race-title');
  list.innerHTML = core.OPTIMISERS.map(n => `<li data-n="${n}"><i style="background:${COLOURS[n]}"></i><span>${n}</span><b></b><em></em></li>`).join('');
  const api = terrain($('#surface'), $('#racers'), (racers, steps, done) => {
    const best = Math.min(...racers.map(r => r.loss));
    for (const r of racers) {
      const li = $(`[data-n="${r.name}"]`, list);
      $('b', li).textContent = r.loss.toFixed(3);
      $('em', li).textContent = !done ? '' : r.loss < 0.03 ? 'found the lowest valley' : r.loss - best < 0.005 ? 'stuck, like the others' : 'stuck in a local minimum';
      if (done && r.loss < 0.03) li.dataset.won = ''; else delete li.dataset.won;
    }
    title.textContent = done ? 'Click the surface to race them again. Drag to turn it.' : `Loss after ${steps} steps`;
  });
  $('#race-random').onclick = api.random;
  return api;
});

/* ---------- ask my CV ---------- */
const index = core.buildIndex(PASSAGES);
function ask(q) {
  const r = core.search(index, q);
  return { ...r, sources: r.kept.map((h, i) => ({ n: i + 1, ...h.doc })) };
}
part('ask', () => {
  const input = $('#ask-input'), answer = $('#ask-answer'), hits = $('#ask-hits');
  $('#n-passages').textContent = `${PASSAGES.length} passages from my CV and READMEs`;
  const chips = ['Has he built a RAG system?', 'What did he do at HORTIS?', 'Did his RL agent beat CMA-ES?', 'Il parle français ?', 'Can he cook tajine?'];
  $('#ask-chips').innerHTML = chips.map(c => `<button type="button">${esc(c)}</button>`).join('');
  function run() {
    const q = input.value.trim();
    if (!q) { input.focus(); return; }
    const r = ask(q);
    answer.innerHTML = r.refused
      ? `<p class="refused"><b>Not covered.</b> Nothing in my CV or READMEs answers that, so I won't guess.</p>`
      : r.sources.map(s => `<blockquote>${esc(s.text)} <a href="${s.to}" class="cite">[S${s.n}] ${esc(s.from)}</a></blockquote>`).join('');
    const rows = r.hits.slice(0, 5);
    hits.innerHTML = `<p class="terms">Words searched: ${r.terms.length ? r.terms.map(t => `<code>${esc(t)}</code>`).join(' ') : 'none left after removing common words'}</p>` +
      (rows.length ? rows.map(h => {
        const s = r.kept.indexOf(h);
        return `<div class="hit${s < 0 ? ' out' : ''}"><span>${s < 0 ? '' : `[S${s + 1}] `}${esc(h.doc.title)}</span><b>${h.score.toFixed(2)}</b><div class="track"><i style="width:${h.score * 100}%"></i><u style="left:${core.THRESHOLD * 100}%"></u></div></div>`;
      }).join('') + `<p class="note">The vertical line is the refusal threshold (${core.THRESHOLD}). If nothing crosses it, there's no answer. Scoring is BM25.</p>`
        : '<p class="note">No passage shares a single word with that question.</p>');
  }
  $('#ask-form').onsubmit = e => { e.preventDefault(); run(); };
  $('#ask-chips').onclick = e => { const b = e.target.closest('button'); if (b) { input.value = b.textContent; run(); } };
  run();
});

/* ---------- Dar en Clair ---------- */
part('pipeline', () => {
  const steps = [
    ['Embed', 'bge-m3 + LoRA', 'I fine-tuned bge-m3 on 6,448 synthetic questions. It took 56 minutes on a 6 GB laptop GPU and raised recall@5 by 0.078 on the test set (95% interval 0.020 to 0.148).'],
    ['Search', 'pgvector', 'Exact search over 1,523 chunks in PostgreSQL returns 30 candidates. I also tried adding BM25 keyword search. It lowered recall@5 by 0.144 on the test set, so it stayed out.'],
    ['Rerank', 'bge-reranker-v2-m3', 'A second model reads the 30 candidates again and keeps 5. On everyday wording from outside the project it actually hurts: recall@5 falls from 0.414 to 0.247. That is still to fix.'],
    ['Refuse?', 'score threshold', 'If the best passage scores too low, the system says the texts do not cover the question. The threshold was picked on the dev set only. On the test set, 7 of 9 trick questions were refused.'],
    ['Compute', 'tested code', 'When the question has an amount, the model fills in a small JSON form. Code checks it and applies the 2026 rates, each one with its article and page.'],
    ['Answer', 'qwen3.5:9b, local', 'The model may only cite the numbered passages it was given. It was picked among 5 local models with a rule written before seeing the results. Invented citations on the test set: 0.'],
  ];
  const box = $('#pipe'), text = $('#pipe-text');
  box.innerHTML = steps.map(([a, b], i) => `<button type="button" data-i="${i}"><b>${a}</b><span>${b}</span></button>`).join('');
  const pick = i => { $$('button', box).forEach((b, k) => b.setAttribute('aria-pressed', k === i)); text.textContent = steps[i][2]; };
  box.onclick = e => { const b = e.target.closest('button'); if (b) pick(+b.dataset.i); };
  pick(0);
});

part('tax', () => {
  const F = {
    rent: [['Monthly rent', 'rent', 500, 30000, 250, 4000]],
    sale: [['Sale price', 'sale', 200000, 6000000, 25000, 1000000], ['Price you paid', 'bought', 100000, 6000000, 25000, 500000]],
    buy: [['Price', 'price', 200000, 6000000, 25000, 900000]],
  };
  const val = {}; Object.values(F).flat().forEach(f => { val[f[1]] = f[5]; });
  let tab = 'rent', home = false, land = false;
  const box = $('#tax-inputs');
  const dh = n => num(n, Number.isInteger(n) ? 0 : 2) + ' DH';
  function calc() {
    let r, why;
    if (tab === 'rent') { r = core.rentTax(val.rent * 12); why = `${dh(val.rent * 12)} a year is ${r.rate === 0.1 ? 'under' : 'at or over'} the 120,000 DH line, so the rate is ${r.rate * 100}% of the gross rent (CGI 2026, art. 73).`; }
    else if (tab === 'sale') {
      r = core.saleTax(val.sale, val.bought, home);
      why = r.rule === 'home' ? (r.above ? `Main home for at least 5 years: exempt, except 3% on the ${dh(r.above)} above 4,000,000 DH (art. 144).` : 'Main home for at least 5 years: exempt up to 4,000,000 DH (art. 63).')
        : r.rule === 'profit' ? `Profit is ${dh(r.profit)} after adding a flat 15% for purchase costs. Tax is 20% of it (art. 65 and 73).`
          : `20% of the profit would be ${dh(r.onProfit)}, less than the legal minimum of 3% of the sale price, so the minimum applies (art. 144).`;
    } else { r = core.registrationTax(val.price, land); why = `Registration duty is ${r.rate * 100}% for ${land ? 'bare land' : 'a built property'} (art. 133). Notary and land registry fees are extra, and not computed: no official source for them yet.`; }
    $('#tax-out').textContent = dh(r.amount) + (tab === 'rent' ? ' a year' : ''); $('#tax-why').textContent = why;
    for (const [, k] of F[tab]) $(`[data-out="${k}"]`).textContent = dh(val[k]);
  }
  function draw() {
    box.innerHTML = F[tab].map(([l, k, lo, hi, st]) => `<label for="t-${k}">${l} <output data-out="${k}"></output></label><input id="t-${k}" data-k="${k}" type="range" min="${lo}" max="${hi}" step="${st}" value="${val[k]}">`).join('') +
      (tab === 'sale' ? `<label class="check" for="t-home"><input id="t-home" type="checkbox"${home ? ' checked' : ''}> It was my main home for 5 years or more</label>` : tab === 'buy' ? `<label class="check" for="t-land"><input id="t-land" type="checkbox"${land ? ' checked' : ''}> It's bare land</label>` : '');
    calc();
  }
  box.oninput = e => { const t = e.target; if (t.dataset.k) val[t.dataset.k] = +t.value; if (t.id === 't-home') home = t.checked; if (t.id === 't-land') land = t.checked; calc(); };
  $('#tax-tabs').onclick = e => { const b = e.target.closest('button'); if (!b) return; tab = b.dataset.t; $$('#tax-tabs button').forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); };
  draw();
});

/* ---------- canvas helper ---------- */
function canvas(el, ratio, draw) {
  const c = el.getContext('2d'); let w = 0, h = 0;
  const redraw = () => { if (w) { const d = Math.min(2, devicePixelRatio || 1); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h); draw(c, w, h); } };
  new ResizeObserver(() => {
    const nw = el.clientWidth; if (!nw || nw === w) return;
    w = nw; h = typeof ratio === 'function' ? ratio(w) : w * ratio;
    const d = Math.min(2, devicePixelRatio || 1);
    el.style.height = h + 'px'; el.width = Math.round(w * d); el.height = Math.round(h * d); redraw();
  }).observe(el);
  return redraw;
}

/* ---------- Adversarial testing ---------- */
part('hunt', () => {
  const C = core.CELLS, mapEl = $('#map'), text = $('#road-text');
  let tests = [], who, revealed = null, showAll = false, cursor = [0.5, 0.5], play = null, run = 0;
  const fresh = () => ({ you: { name: 'You', tries: 0, found: new Set() }, random: { name: 'Random search', tries: 0, found: new Set() }, evolution: { name: 'Evolution strategy', tries: 0, found: new Set() } });
  const colour = { valid: '#ffd83d', unavoidable: '#1a0208', safe: 'rgba(255,255,255,.8)' };

  const drawMap = canvas(mapEl, 0.62, (c, w, h) => {
    const cw = w / C, ch = h / C;
    c.fillStyle = '#7d0a20'; c.fillRect(0, 0, w, h);
    if (showAll) {
      const n = 72; revealed ??= Array.from({ length: n * n }, (_, i) => core.judge(((i % n) + 0.5) / n, (Math.floor(i / n) + 0.5) / n).kind);
      revealed.forEach((k, i) => { if (k === 'safe') return; c.fillStyle = k === 'valid' ? '#b8641f' : '#36040f'; c.fillRect(((i % n) / n) * w, h - ((Math.floor(i / n) + 1) / n) * h, w / n + 0.6, h / n + 0.6); });
    }
    c.strokeStyle = 'rgba(255,255,255,.1)'; c.lineWidth = 1; c.beginPath();
    for (let i = 1; i < C; i++) { c.moveTo(i * cw, 0); c.lineTo(i * cw, h); c.moveTo(0, i * ch); c.lineTo(w, i * ch); }
    c.stroke();
    for (const t of tests) if (t.kind === 'valid') { const x = t.cell % C, y = Math.floor(t.cell / C); c.fillStyle = colour.valid; c.fillRect(x * cw + 1, h - (y + 1) * ch + 1, cw - 2, ch - 2); }
    for (const t of tests) {
      const x = t.u * w, y = h - t.w * h;
      if (t.kind === 'safe') { c.strokeStyle = colour.safe; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, 3.5, 0, 7); c.stroke(); }
      if (t.kind === 'unavoidable') { c.strokeStyle = '#fff'; c.lineWidth = 5; c.beginPath(); c.moveTo(x - 4, y - 4); c.lineTo(x + 4, y + 4); c.moveTo(x + 4, y - 4); c.lineTo(x - 4, y + 4); c.stroke(); c.strokeStyle = colour.unavoidable; c.lineWidth = 2.5; c.stroke(); }
      if (t.kind === 'valid') { c.fillStyle = '#0a0d33'; c.beginPath(); c.arc(x, y, 2.5, 0, 7); c.fill(); }
    }
    if (play) { c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.beginPath(); c.arc(play.r.u * w, h - play.r.w * h, 9, 0, 7); c.stroke(); }
    if (document.activeElement === mapEl) { const x = cursor[0] * w, y = h - cursor[1] * h; c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 9, y); c.lineTo(x + 9, y); c.moveTo(x, y - 9); c.lineTo(x, y + 9); c.stroke(); }
  });

  const drawRoad = canvas($('#road'), w => core.clamp(w * 0.17, 110, 190), (c, w, h) => {
    const f = play && play.frames[Math.min(play.i, play.frames.length - 1)];
    const m = w / (w < 600 ? 46 : 78), ego = f ? f.ego : 0, x0 = w * 0.16, X = s => x0 + (s - ego) * m, lane = h * 0.36, mid = h * 0.7;
    c.fillStyle = '#4d0413'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#fff'; c.fillRect(0, h * 0.1, w, 3); c.fillRect(0, h * 0.9 - 3, w, 3);
    for (let s = -((ego * m) % (9 * m)) - 9 * m; s < w; s += 9 * m) c.fillRect(s, h * 0.5 - 1.5, 4 * m, 3);
    const car = (x, y, col, glass, stop) => {
      const L = 4.6 * m, T = Math.min(2 * m, h * 0.24);
      c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.roundRect(x - L + 3, y - T / 2 + 5, L, T, T * 0.28); c.fill();
      c.fillStyle = col; c.beginPath(); c.roundRect(x - L, y - T / 2, L, T, T * 0.28); c.fill();
      c.fillStyle = glass; c.beginPath(); c.roundRect(x - L * 0.42, y - T * 0.38, L * 0.16, T * 0.76, 2); c.fill(); c.beginPath(); c.roundRect(x - L * 0.86, y - T * 0.36, L * 0.1, T * 0.72, 2); c.fill();
      if (stop) { c.fillStyle = '#ff2c50'; c.fillRect(x - L - 1, y - T * 0.42, 4, T * 0.26); c.fillRect(x - L - 1, y + T * 0.16, 4, T * 0.26); }
    };
    const lead = f ? f.lead : 14, t = f ? f.t : 9, side = f ? core.clamp(1 - t / 0.55, 0, 1) : 0;
    // `lead` is the rear bumper of the other car, `ego` the front bumper of ours
    car(X(lead) + 4.6 * m, mid - side * lane, '#ffd83d', '#0a0d33', f && f.t > 0.5 && f.lv > 0);
    car(X(ego), mid, '#ffffff', '#2230d2', f && f.a < -1);
    if (f && play.r.kind !== 'safe' && play.i >= play.frames.length - 1) {
      c.fillStyle = '#fff'; c.beginPath(); for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.283, r = (i % 2 ? 0.45 : 1) * h * 0.23; c.lineTo(X(ego) + Math.cos(a) * r, mid + Math.sin(a) * r); } c.closePath(); c.fill();
      c.fillStyle = '#cf1338'; c.font = `700 ${Math.round(h * 0.1)}px Plex, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('crash', X(ego), mid); c.textAlign = 'left';
    }
  });

  const score = () => { $('#score').innerHTML = Object.values(who).map(p => `<tr><th scope="row">${p.name}</th><td>${p.tries}</td><td><b>${p.found.size}</b></td></tr>`).join(''); };
  function add(id, r) { const p = who[id]; p.tries++; const isNew = r.kind === 'valid' && !p.found.has(r.cell); if (r.kind === 'valid') p.found.add(r.cell); tests.push(r); return isNew; }
  function animate(r, isNew) {
    play = { r, i: 0, frames: core.drive(r.gap, r.brake, 'test', true).frames };
    const mine = play, scene = `Gap ${r.gap.toFixed(1)} m, braking ${r.brake.toFixed(1)} m/s².`;
    const end = { safe: `${scene} The driver coped${r.ttc < 90 ? `, with ${r.ttc.toFixed(1)} s to spare at the closest point` : ''}.`, valid: `${scene} Crash. The reference driver avoids this one, so it counts. ${isNew ? 'New failure found.' : 'You already had this kind.'}`, unavoidable: `${scene} Crash, but the reference driver crashes here too. That makes it unavoidable, so no points.` }[r.kind];
    if (calm.matches) { play.i = play.frames.length - 1; text.textContent = end; drawRoad(); drawMap(); return; }
    text.textContent = scene; drawMap();
    let last = performance.now();
    (function tick(now) {
      if (play !== mine) return;
      mine.i += Math.max(0, now - last) / 50 * 1.25; last = now;
      const done = mine.i >= mine.frames.length - 1;
      const shown = mine.i; mine.i = Math.floor(shown); drawRoad(); mine.i = shown;
      if (done) { mine.i = mine.frames.length - 1; drawRoad(); text.textContent = end; } else requestAnimationFrame(tick);
    })(last);
  }
  function you(u, w) { const r = core.judge(u, w), isNew = add('you', r); score(); animate(r, isNew); }
  function hunt(id) {
    const g = core.rng((Math.random() * 1e9) | 0), q = id === 'random' ? core.randomSearcher(g) : core.evolutionSearcher(g), mine = ++run;
    who[id] = fresh()[id]; tests = []; play = null;
    text.textContent = id === 'random' ? 'Random search tries scenes with no memory of what worked.' : 'The evolution strategy samples around its best scenes, and moves on once it has found a failure.';
    let n = 0;
    const step = () => {
      if (mine !== run) return;
      const r = core.judge(...q.next()); q.tell(r); add(id, r); n++;
      if (!calm.matches || n === 60) { score(); drawMap(); }
      if (n < 60) calm.matches ? step() : setTimeout(step, 45);
      else text.textContent = `${who[id].name} found ${who[id].found.size} different failures in 60 tries.` + (who.random.tries && who.evolution.tries ? ` Score so far: random ${who.random.found.size}, evolution ${who.evolution.found.size}. One run is luck, so the real study repeats each method over 10 seeds.` : '');
    };
    step();
  }
  mapEl.onclick = e => { const b = mapEl.getBoundingClientRect(); run++; cursor = [(e.clientX - b.left) / b.width, 1 - (e.clientY - b.top) / b.height]; you(...cursor); };
  mapEl.onkeydown = e => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (d) cursor = cursor.map((v, i) => core.clamp(v + d[i] / 36, 0.01, 0.99)); else if (e.key === 'Enter' || e.key === ' ') { run++; you(...cursor); } else return;
    e.preventDefault(); drawMap();
  };
  mapEl.onfocus = mapEl.onblur = () => drawMap();
  $$('[data-hunt]').forEach(b => { b.onclick = () => hunt(b.dataset.hunt); });
  $('#reveal').onclick = e => { showAll = !showAll; e.target.setAttribute('aria-pressed', showAll); e.target.textContent = showAll ? 'Hide the map' : 'Reveal the map'; drawMap(); };
  function reset() { run++; who = fresh(); tests = []; play = null; score(); drawMap(); drawRoad(); text.textContent = 'Click anywhere on the map to run your first test.'; }
  $('#again').onclick = reset;
  reset();
});

part('video', () => {
  const v = $('#drive'), b = $('#drive-play');
  const sync = () => { b.textContent = v.paused ? 'Play' : 'Pause'; };
  v.onplay = v.onpause = sync; b.onclick = () => (v.paused ? v.play() : v.pause());
  let chosen = false; b.addEventListener('click', () => { chosen = true; });
  if (!calm.matches) new IntersectionObserver(([e]) => { if (chosen) return; e.isIntersecting ? v.play().catch(() => {}) : v.pause(); }, { threshold: 0.4 }).observe(v);
});

/* ---------- charts from the real runs ---------- */
const results = fetch('data/results.json').then(r => { if (!r.ok) throw Error(r.status); return r.json(); });

part('strip', async () => {
  const { search } = await results, box = $('#strip');
  const rows = [['rl', 'RL adversary (mine)'], ['cmaes', 'CMA-ES'], ['random', 'Random search'], ['bo', 'Bayesian optimisation']];
  box.innerHTML = rows.map(([k, name]) => {
    const v = search[k], mean = v.reduce((a, b) => a + b) / v.length;
    return `<div class="strip${k === 'rl' ? ' top' : ''}"><span>${name}</span><b>${mean.toFixed(1)}</b><div class="lane">${v.map((x, i) => `<i data-t="${name}, seed ${(i + 1) * 101}: ${x}" style="left:${(x / 70) * 100}%"></i>`).join('')}<u style="left:${(mean / 70) * 100}%"></u></div></div>`;
  }).join('') + '<p class="axis"><span>0</span><span>35</span><span>70</span></p>';
  box.onpointermove = e => { const t = e.target.dataset?.t; t ? showTip(e, esc(t)) : hideTip(); };
  box.onpointerleave = hideTip;
});

part('federated', async () => {
  const CLASSES = ['plane', 'car', 'bird', 'cat', 'deer', 'dog', 'frog', 'horse', 'ship', 'truck'], KEYS = ['100', '1', '0.1'];
  const slider = $('#alpha'), box = $('#shards'), chart = $('#curves');
  let seed = 7, data;
  // slider 100 = even (alpha 100), 0 = very uneven (alpha 0.05); shown left to right as even -> uneven
  const alpha = () => Math.pow(10, 2 - ((100 - slider.value) / 100) * 3.3);
  slider.value = 12;
  const nearest = a => KEYS.reduce((b, k) => (Math.abs(Math.log10(a) - Math.log10(k)) < Math.abs(Math.log10(a) - Math.log10(b)) ? k : b));
  function shards() {
    const a = alpha(), t = core.partition(a, core.rng(seed)); if (!t) return;
    $('#alpha-text').textContent = `α = ${a >= 10 ? Math.round(a) : a.toFixed(a < 1 ? 2 : 1)}`;
    const max = Math.max(1500, ...t.flat());
    box.innerHTML = '<span></span>' + CLASSES.map(c => `<span class="col">${c}</span>`).join('') + t.map((row, i) => `<span class="rowname">${i + 1}</span>` + row.map((n, c) => `<i data-t="Client ${i + 1}: ${num(n)} images of ${CLASSES[c]}" style="--v:${Math.sqrt(n / max).toFixed(3)}"></i>`).join('')).join('');
  }
  function curves() {
    if (!data) return;
    const on = nearest(alpha()), W = chart.clientWidth || 500, H = Math.min(330, Math.max(240, W * 0.6)), L = 38, R = 74, T = 14, B = 34;
    const x = i => L + (i / 99) * (W - L - R), y = v => T + ((90 - v) / 80) * (H - T - B), name = { 100: 'α = 100', 1: 'α = 1', 0.1: 'α = 0.1' };
    const line = k => data.federated[k].curve.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('');
    const ends = KEYS.map(k => ({ k, y: y(data.federated[k].curve[99]) })).sort((a, b) => a.y - b.y); ends.forEach((e, i) => { if (i) e.y = Math.max(e.y, ends[i - 1].y + 18); });
    chart.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Test accuracy over 100 rounds. Final accuracy: 87.6% at alpha 100, 85.9% at alpha 1, 77.0% at alpha 0.1. Centralised training reaches 86.5%.">` +
      [10, 30, 50, 70, 90].map(v => `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${v}%</text>`).join('') +
      [1, 50, 100].map(r => `<text x="${x(r - 1)}" y="${H - 10}" text-anchor="middle">${r === 1 ? 'round 1' : r}</text>`).join('') +
      `<line class="ref" x1="${L}" x2="${W - R}" y1="${y(86.5)}" y2="${y(86.5)}"/>` +
      [...KEYS].sort((a, b) => (a === on) - (b === on)).map(k => `<path class="${k === on ? 'on' : ''}" d="${line(k)}"/>`).join('') +
      ends.map(e => `<text class="end ${e.k === on ? 'on' : ''}" x="${W - R + 8}" y="${e.y + 5}">${name[e.k]}</text>`).join('') +
      `<line class="hair" y1="${T}" y2="${H - B}" visibility="hidden"/></svg>`;
    const svg = $('svg', chart), hair = $('.hair', svg);
    svg.onpointermove = e => {
      const i = core.clamp(Math.round(((e.clientX - svg.getBoundingClientRect().left - L) / (W - L - R)) * 99), 0, 99);
      hair.setAttribute('x1', x(i)); hair.setAttribute('x2', x(i)); hair.setAttribute('visibility', 'visible');
      showTip(e, `<b>Round ${i + 1}</b><br>` + KEYS.map(k => `${name[k]}: ${data.federated[k].curve[i].toFixed(1)}%`).join('<br>'));
    };
    svg.onpointerleave = () => { hideTip(); hair.setAttribute('visibility', 'hidden'); };
    const f = data.federated[on].final, alone = data.alone[on];
    $('#fed-text').innerHTML = `Closest experiment I ran: <b>${name[on]}, ${f.toFixed(1)}%</b> after 100 rounds. Clients training alone on the same split reach ${alone}%, and centralised training ${data.centralized}%.`;
  }
  slider.oninput = () => { shards(); curves(); };
  $('#deal').onclick = () => { seed = (Math.random() * 1e9) | 0; shards(); };
  box.onpointermove = e => { const t = e.target.dataset?.t; t ? showTip(e, esc(t)) : hideTip(); };
  box.onpointerleave = hideTip;
  shards();
  data = await results; curves();
  let w = 0; new ResizeObserver(() => { if (chart.clientWidth !== w) { w = chart.clientWidth; curves(); } }).observe(chart);
});

/* ---------- Windows programs ---------- */
part('fan', () => {
  const box = $('#fan'), temp = $('#temp'), pts = [[40, 20], [55, 30], [65, 42], [75, 58], [85, 80], [92, 100]];
  let W = 460, H = 250, held = -1; const L = 40, R = 12, T = 10, B = 28;
  const x = t => L + ((t - 30) / 70) * (W - L - R), y = f => T + (1 - f / 100) * (H - T - B);
  function draw() {
    W = box.clientWidth || W; H = innerWidth > 900 ? core.clamp(W * 0.74, 300, 460) : core.clamp(W * 0.56, 210, 340);
    const t = +temp.value, f = core.fanAt(pts, t), mine = core.curveAt(pts, t);
    const P = a => a.map(([a, b], i) => `${i ? 'L' : 'M'}${x(a)} ${y(b)}`).join('');
    const real = Array.from({ length: 71 }, (_, i) => [30 + i, core.fanAt(pts, 30 + i)]);
    box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><path class="floor" d="${P([...core.FLOOR, [100, 100], [100, 0]])}Z"/>` +
      [0, 50, 100].map(v => `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 7}" y="${y(v) + 4}" text-anchor="end">${v}%</text>`).join('') +
      [40, 60, 80, 100].map(v => `<text x="${x(v)}" y="${H - 8}" text-anchor="${v === 100 ? 'end' : 'middle'}">${v}°C</text>`).join('') +
      `<path class="set" d="${P([[30, pts[0][1]], ...pts, [100, pts[5][1]]])}"/><path class="real" d="${P(real)}"/>` +
      `<line class="now" x1="${x(t)}" x2="${x(t)}" y1="${y(f)}" y2="${y(0)}"/><circle class="now" cx="${x(t)}" cy="${y(f)}" r="6"/>` +
      pts.map((p, i) => `<g class="pt" data-i="${i}" tabindex="0" role="slider" aria-label="Fan speed at ${p[0]} degrees" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(p[1])}"><circle class="hit" cx="${x(p[0])}" cy="${y(p[1])}" r="20"/><circle cx="${x(p[0])}" cy="${y(p[1])}" r="7"/></g>`).join('') + '</svg>';
    $('#temp-out').textContent = `${t}°C, fans at ${Math.round(f)}%${f > mine + 0.5 ? ' (safety floor)' : ''}`;
  }
  // like TuneDeck, a moved point pushes its neighbours so the curve never goes down
  function set(i, v) { v = core.clamp(Math.round(v), 0, 100); pts[i][1] = v; for (let k = i + 1; k < 6; k++) pts[k][1] = Math.max(pts[k][1], v); for (let k = 0; k < i; k++) pts[k][1] = Math.min(pts[k][1], v); draw(); }
  box.onpointerdown = e => { const g = e.target.closest('.pt'); if (!g) return; held = +g.dataset.i; box.setPointerCapture(e.pointerId); e.preventDefault(); };
  box.onpointermove = e => { if (held < 0) return; const b = box.getBoundingClientRect(); set(held, (1 - (e.clientY - b.top - T) / (H - T - B)) * 100); };
  box.onpointerup = box.onpointercancel = () => { held = -1; };
  box.onkeydown = e => { const g = e.target.closest('.pt'), d = { ArrowUp: 5, ArrowDown: -5 }[e.key]; if (!g || !d) return; e.preventDefault(); const i = +g.dataset.i; set(i, pts[i][1] + d); $(`[data-i="${i}"]`, box).focus(); };
  temp.oninput = draw;
  let w = 0; new ResizeObserver(() => { if (box.clientWidth !== w) { w = box.clientWidth; draw(); } }).observe(box);
  draw();
});

part('wifi', () => {
  const RATES = [1, 2, 6.5, 13.5, 26, 54, 144, 433, 866], ping = $('#ping'), rate = $('#rate');
  const draw = () => {
    const ms = Math.round(2 * Math.pow(500, ping.value / 100)), r = RATES[rate.value], s = core.wifiScore(ms, r), v = core.verdict(s);
    $('#ping-out').textContent = `${ms} ms`; $('#rate-out').textContent = `${r} Mbps`;
    $('#wifi-word').textContent = v; $('#wifi-word').parentElement.dataset.v = v; $('#wifi-score').textContent = `score ${s}`;
  };
  ping.oninput = rate.oninput = draw; draw();
});

part('fps', () => {
  const out = $('#fps'), bars = $('#fps-bars'), log = Array(30).fill(0); let on = false, n = 0, from = 0;
  bars.innerHTML = log.map(() => '<i></i>').join('');
  const tick = now => {
    if (!on) return;
    n++;
    if (now - from >= 500) {
      if (now - from < 1500) { const f = Math.round((n * 1000) / (now - from)); out.textContent = f; log.push(f); log.shift(); const top = Math.max(60, ...log); $$('i', bars).forEach((b, i) => { b.style.height = `${(log[i] / top) * 100}%`; }); }
      n = 0; from = now;
    }
    requestAnimationFrame(tick);
  };
  new IntersectionObserver(([e]) => { const was = on; on = e.isIntersecting; if (on && !was) { n = 0; from = performance.now(); requestAnimationFrame(tick); } }).observe(out);
});

// Fresh dates from GitHub, plus any new public repo that has a description. Works without it too.
part('repos', async () => {
  const list = $('#repos'), SHOWN = ['hortisdev', 'iris-mlops', 'dar-en-clair', 'adversarial-av-testing', 'FederatedLearning-NonIID', 'tunedeck', 'wifi-overlay', 'perf-overlay', 'CrimsonAzul.github.io', '9zeroBOT', '9ZEROBOT2', 'DOTNET2'];
  const r = await fetch('https://api.github.com/users/CrimsonAzul/repos?per_page=100&sort=pushed').catch(() => null);
  if (!r?.ok) return;
  const repos = await r.json(), when = d => 'updated ' + new Date(d).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  for (const li of $$('li', list)) { const repo = repos.find(x => x.name === li.dataset.repo); if (repo) $('time', li).textContent = when(repo.pushed_at); }
  for (const x of repos.filter(x => !x.fork && !x.archived && x.description && !SHOWN.includes(x.name))) {
    const li = document.createElement('li'), a = document.createElement('a'), s = document.createElement('span'), t = document.createElement('time');
    a.href = x.html_url; a.textContent = x.name; s.textContent = x.description; t.textContent = when(x.pushed_at);
    li.append(a, s, t); list.append(li);
  }
});

/* ---------- commit graph ---------- */
part('graph', () => {
  const svg = $('#graph'), log = $('#log'), rows = $$('li', log);
  const draw = () => {
    const small = innerWidth < 640, gap = small ? 18 : 34, X = l => 12 + l * gap, top = log.getBoundingClientRect().top;
    const Y = rows.map(r => r.getBoundingClientRect().top - top + 14), H = log.offsetHeight, last = Y.length - 1;
    const now = (Y[1] + Y[2]) / 2 + 8;
    const p = (d, cls = '') => `<path class="${cls}" d="${d}"/>`;
    // a branch leaves main at `from`, runs through row i, and merges back at `to`
    const branch = (i, l, from, to, cls) => p(`M${X(0)} ${from}C${X(0)} ${from - 26} ${X(l)} ${from - 14} ${X(l)} ${from - 40}L${X(l)} ${to + 40}C${X(l)} ${to + 14} ${X(0)} ${to + 26} ${X(0)} ${to}`, cls);
    let s = p(`M${X(0)} ${Y[last]}V${now}`) + p(`M${X(0)} ${now}V${Y[0]}`, 'dash');
    s += branch(4, 1, Y[4] + 46, Y[4] - 46) + branch(3, 1, Y[3] + 46, Y[3] - 46) + branch(1, 1, Y[1] + 46, Y[0] + 4, 'dash next');
    s += p(`M${X(0)} ${Y[2] + 46}C${X(0)} ${Y[2] + 20} ${X(2)} ${Y[2] + 32} ${X(2)} ${Y[2] + 6}V${now}`, 'live');
    s += rows.map((r, i) => `<circle class="${r.className}" cx="${X(+r.dataset.lane)}" cy="${Y[i]}" r="7"/>`).join('');
    svg.setAttribute('width', X(2) + 12); svg.setAttribute('height', H); svg.setAttribute('viewBox', `0 0 ${X(2) + 12} ${H}`); svg.innerHTML = s;
  };
  new ResizeObserver(draw).observe(log); document.fonts?.ready.then(draw);
});

/* ---------- skills ---------- */
part('skills', () => {
  const list = $('#skill-list'), projects = $('#skill-projects'), svg = $('#edges'), wrap = $('.skills');
  let sel = { skill: 'PyTorch' };
  list.innerHTML = Object.entries(SKILLS).map(([g, items]) => `<h3>${esc(g)}</h3><p>${items.map(([n, used]) => (used ? `<button type="button" data-s="${esc(n)}" data-u="${used}">${esc(n)}</button>` : `<span>${esc(n)}</span>`)).join('')}</p>`).join('');
  projects.innerHTML = '<h3>Projects</h3>' + PROJECTS.map(p => `<div data-p="${p.id}"><button type="button">${esc(p.name)}</button><a href="${p.to}" aria-label="Go to ${esc(p.name)}">See it</a></div>`).join('');
  function draw() {
    const chips = $$('button', list), cards = $$('[data-p]', projects), uses = b => b.dataset.u.split(' ');
    const onChips = chips.filter(b => (sel.skill ? b.dataset.s === sel.skill : uses(b).includes(sel.project)));
    const onCards = cards.filter(c => (sel.project ? c.dataset.p === sel.project : uses(onChips[0]).includes(c.dataset.p)));
    chips.forEach(b => b.setAttribute('aria-pressed', onChips.includes(b)));
    cards.forEach(c => { c.classList.toggle('on', onCards.includes(c)); $('button', c).setAttribute('aria-pressed', onCards.includes(c)); });
    const o = wrap.getBoundingClientRect(); svg.setAttribute('width', o.width); svg.setAttribute('height', o.height);
    svg.innerHTML = innerWidth < 760 ? '' : onChips.flatMap(b => onCards.map(c => {
      const a = b.getBoundingClientRect(), d = c.getBoundingClientRect(), x1 = a.right - o.left, y1 = a.top + a.height / 2 - o.top, x2 = d.left - o.left, y2 = d.top + d.height / 2 - o.top, m = Math.max(50, (x2 - x1) * 0.5);
      return `<path d="M${x1} ${y1}C${x1 + m} ${y1} ${x2 - m} ${y2} ${x2} ${y2}"/><circle cx="${x2}" cy="${y2}" r="4"/>`;
    })).join('');
  }
  list.onclick = e => { const b = e.target.closest('button'); if (b) { sel = { skill: b.dataset.s }; draw(); } };
  projects.onclick = e => { const b = e.target.closest('button'); if (b) { sel = { project: b.parentElement.dataset.p }; draw(); } };
  new ResizeObserver(draw).observe(wrap); document.fonts?.ready.then(draw);
});

part('terminal', () => setupTerminal({ ask, race: () => hero?.random() }));
