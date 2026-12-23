// Run with: node --test tests
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as c from '../js/core.js';
import { PASSAGES, SKILLS, PROJECTS } from '../js/cv.js';

test('taxes give the same amounts as the tests of dar-en-clair', () => {
  assert.equal(c.saleTax(1e6, 5e5).amount, 85000);
  assert.equal(c.saleTax(1e6, 5e5).profit, 425000);
  assert.equal(c.saleTax(1e6, 9e5).amount, 30000);
  assert.equal(c.saleTax(8e5, 9e5).amount, 24000);
  assert.equal(c.saleTax(5e6, 1e6, true).amount, 30000);
  assert.equal(c.saleTax(3e6, 1e6, true).amount, 0);
  assert.equal(c.rentTax(48000).amount, 4800);
  assert.equal(c.rentTax(119999).amount, 11999.9);
  assert.equal(c.rentTax(120000).amount, 18000);
  assert.equal(c.registrationTax(9e5).amount, 36000);
  assert.equal(c.registrationTax(5e5, true).amount, 25000);
});

test('Wi-Fi score follows WifiOverlay.cs', () => {
  assert.equal(c.pingScore(40), 100);
  assert.equal(Math.round(c.pingScore(600)), 0);
  assert.equal(c.wifiScore(10, 2), 15);
  assert.equal(c.wifiScore(10, 6.5), 35);
  assert.equal(c.wifiScore(10, 13.5), 60);
  assert.equal(c.verdict(75), 'GOOD');
  assert.equal(c.verdict(45), 'SHAKY');
  assert.equal(c.verdict(44), 'BAD');
});

test('the fan floor wins over any curve', () => {
  const silent = [[40, 0], [100, 0]];
  for (const [t, f] of [[60, 0], [75, 25], [80, 45], [90, 80], [95, 100]]) assert.equal(c.fanAt(silent, t), f);
});

test('the federated split hands out every sample once, and skew grows as alpha falls', () => {
  const top = a => {
    let share = 0;
    for (let s = 0; s < 20; s++) {
      const p = c.partition(a, c.rng(s));
      for (let k = 0; k < 10; k++) assert.equal(p.reduce((n, row) => n + row[k], 0), 5000);
      share += p.reduce((n, row) => n + Math.max(...row) / row.reduce((x, y) => x + y), 0) / 10 / 20;
    }
    return share;
  };
  const [iid, mid, skew] = [top(100), top(1), top(0.1)];
  assert.ok(iid < 0.15 && iid < mid && mid < skew && skew > 0.5, `${iid} ${mid} ${skew}`);
});

test('the toy scene space has safe, avoidable and unavoidable scenes', () => {
  const n = { safe: 0, valid: 0, unavoidable: 0 };
  for (let i = 0; i < 40; i++) for (let j = 0; j < 40; j++) n[c.judge((i + 0.5) / 40, (j + 0.5) / 40).kind]++;
  assert.ok(n.valid / 1600 > 0.06 && n.valid / 1600 < 0.14, JSON.stringify(n));
  assert.ok(n.unavoidable > 20 && n.unavoidable < 120, JSON.stringify(n));
});

test('evolution search beats random search on average in the toy', () => {
  const run = (make, seed) => {
    const g = c.rng(seed), q = make(g), found = new Set();
    for (let i = 0; i < 60; i++) { const r = c.judge(...q.next()); q.tell(r); if (r.kind === 'valid') found.add(r.cell); }
    return found.size;
  };
  let e = 0, r = 0;
  for (let s = 0; s < 200; s++) { e += run(c.evolutionSearcher, s); r += run(c.randomSearcher, s); }
  assert.ok(e > r * 1.2, `${e / 200} against ${r / 200}`);
});

test('optimisers go downhill', () => {
  for (const name of c.OPTIMISERS) {
    const o = c.optimiser(name, -0.42, 0.32, c.rng(3)), before = o.loss;
    for (let i = 0; i < 260; i++) o.step();
    assert.ok(o.loss < before / 2, `${name} ${before} ${o.loss}`);
  }
});

const index = c.buildIndex(PASSAGES);
const FOUND = [
  ['When is he available?', 'Internship'], ['Is he looking for an internship?', 'Internship'], ['Il cherche un stage PFE ?', 'Internship'],
  ['What languages does he speak?', 'Spoken languages'], ['Parle-t-il français ?', 'Spoken languages'],
  ['Where does he live?', 'Location'], ['How can I contact him?', 'Contact'], ['Where did he study?', 'Engineering degree'],
  ['Has he built a RAG system?', 'Dar en Clair'], ['How did he fine-tune the embeddings?', 'LoRA fine tuning'],
  ['Does he know PyTorch?', 'AI and machine learning skills'], ['Has he used Docker?', 'Federated learning'],
  ['What did he do at HORTIS?', 'HORTIS internship'], ['Did the RL adversary beat CMA-ES?', 'Search results'],
  ['Any experience with games?', 'Freelance game matchmaking'], ['Does he know Java?', 'Programming languages'],
  ['Can he use PostgreSQL?', 'Data skills'], ['Did he use Gemini?', 'Plant disease diagnosis'],
];
for (const [q, title] of FOUND) test(`finds: ${q}`, () => {
  const r = c.search(index, q);
  assert.ok(r.kept.some(k => k.doc.title === title), JSON.stringify(r.hits.map(h => [h.doc.title, +h.score.toFixed(2)])));
});
for (const q of ['Can he cook tajine?', 'What is the capital of France?', 'Does he know Rust?', 'Has he deployed anything on Azure?', 'How old is he?', 'What salary does he want?', 'Does he have a driving licence?', 'asdf qwer', ''])
  test(`refuses: ${q || '(empty)'}`, () => {
    const r = c.search(index, q);
    assert.ok(r.refused, JSON.stringify(r.hits.map(h => [h.doc.title, +h.score.toFixed(2)])));
  });

test('text stays readable on every ground, and every colour token exists', () => {
  const css = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  const hex = Object.fromEntries([...css.matchAll(/--([a-z-]+):(#[0-9a-f]{6})/g)].map(m => [m[1], m[2]]));
  const lum = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
  const contrast = (a, b) => { const [x, y] = [lum(hex[a]), lum(hex[b])].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  for (const ground of ['ground', 'raise', 'panel', 'warm', 'cool']) for (const ink of ['text', 'soft', 'azul', 'gold', 'crimson']) assert.ok(contrast(ink, ground) >= 4.5, `${ink} on ${ground}: ${contrast(ink, ground).toFixed(2)}`);
  for (const fill of ['azul', 'azul-hi']) assert.ok(contrast('ground', fill) >= 4.5, fill);
  for (const [, name] of css.matchAll(/var\(--([a-z-]+)/g)) assert.ok(css.includes(`--${name}:`) || ['p', 'v'].includes(name), `--${name} is not defined`);
});

test('every skill link points at a listed project', () => {
  const ids = new Set(PROJECTS.map(p => p.id));
  for (const list of Object.values(SKILLS)) for (const [, used] of list) for (const id of used.split(' ').filter(Boolean)) assert.ok(ids.has(id), id);
});
