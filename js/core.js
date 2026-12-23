// Pure logic behind the demos. No DOM in here, so tests/core.test.mjs can run it in Node.

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Small seeded generator (mulberry32), so a demo can be replayed exactly.
export function rng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.normal = () => Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next());
  return next;
}

/* ---------- Loss surface and optimisers (hero) ---------- */

const BUMPS = [ // x, y, height, width
  [-0.55, 0.5, 1.0, 0.3], [0.55, 0.62, 0.8, 0.26], [0.08, -0.02, 0.62, 0.2], [-0.25, -0.8, 0.5, 0.22], [0.95, 0.05, 0.45, 0.24],
  [0.6, -0.5, -0.8, 0.27], [-0.68, -0.28, -0.52, 0.22], [0.02, 0.5, -0.34, 0.17],
];
function raw(x, y) {
  let h = 0.18 * (x * x + y * y) + 0.035 * Math.sin(7 * x + 1) * Math.cos(6 * y);
  for (const [a, b, k, s] of BUMPS) h += k * Math.exp(-((x - a) ** 2 + (y - b) ** 2) / (2 * s * s));
  return h;
}
let LO = Infinity, HI = -Infinity;
for (let i = 0; i <= 240; i++) for (let j = 0; j <= 240; j++) {
  const v = raw(i / 120 - 1, j / 120 - 1);
  if (v < LO) LO = v;
  if (v > HI) HI = v;
}
export const loss = (x, y) => (raw(x, y) - LO) / (HI - LO);
export function grad(x, y) {
  const e = 1e-4;
  return [(loss(x + e, y) - loss(x - e, y)) / (2 * e), (loss(x, y + e) - loss(x, y - e)) / (2 * e)];
}

export const OPTIMISERS = ['SGD', 'Momentum', 'Adam', 'Random'];
export function optimiser(name, x, y, random = Math.random) {
  const s = { name, x, y, t: 0, m: [0, 0], v: [0, 0], loss: loss(x, y), path: [[x, y]] };
  s.step = () => {
    s.t++;
    let nx = s.x, ny = s.y;
    if (name === 'Random') {
      const cx = clamp(s.x + (random() - 0.5) * 0.34, -1, 1), cy = clamp(s.y + (random() - 0.5) * 0.34, -1, 1);
      if (random() < 0.22 && loss(cx, cy) < s.loss) { nx = cx; ny = cy; }
    } else {
      const g = grad(s.x, s.y);
      let d;
      if (name === 'SGD') d = g.map(k => -0.011 * k);
      else if (name === 'Momentum') { s.v = s.v.map((v, i) => 0.92 * v - 0.0032 * g[i]); d = s.v; }
      else {
        s.m = s.m.map((m, i) => 0.9 * m + 0.1 * g[i]);
        s.v = s.v.map((v, i) => 0.99 * v + 0.01 * g[i] * g[i]);
        d = s.m.map((m, i) => -0.016 * (m / (1 - 0.9 ** s.t)) / (Math.sqrt(s.v[i] / (1 - 0.99 ** s.t)) + 1e-8));
      }
      nx = clamp(s.x + d[0], -1, 1); ny = clamp(s.y + d[1], -1, 1);
    }
    s.x = nx; s.y = ny; s.loss = loss(nx, ny);
    s.path.push([nx, ny]);
  };
  return s;
}

/* ---------- Retrieval over the CV (BM25, with a refusal threshold) ---------- */

const STOP = new Set(('a an and are as at be by can could did do does for from had has have he her him his how i in into is it its me my of on or our she so some tell that the their them they this to up us was we were what whats when which who whom whose will with would you your about any there been than then also ever good know knows knew use uses used using much many mehdi el azzouzi please give show built build made make can anything something else ' +
  'le la les un une des de du et ou est es sont il elle ils je tu vous nous son sa ses au aux en dans sur pour par avec que qui quoi quel quelle quels quelles ce cette ces a t y d l s qu quand comment connait connais sait fait faire peux peut parle moi').split(' '));
const ALIAS = { // word a visitor may type -> words used in the passages
  stage: 'internship', pfe: 'internship', hire: 'internship available', hiring: 'internship available', recruit: 'internship available', job: 'experience intern', jobs: 'experience intern', available: 'available february', availability: 'available february', disponible: 'available february', dispo: 'available february', start: 'available february', starting: 'available february', free: 'available',
  worked: 'experience intern', work: 'experience intern', travail: 'experience intern', experiences: 'experience', company: 'experience intern', companies: 'experience intern', entreprise: 'experience intern',
  contact: 'contact linkedin', reach: 'contact linkedin', email: 'contact linkedin', mail: 'contact linkedin', phone: 'contact linkedin', joindre: 'contact linkedin', contacter: 'contact linkedin',
  school: 'degree emsi', study: 'degree emsi', studies: 'degree emsi', studying: 'degree emsi', studied: 'degree emsi', education: 'degree emsi', university: 'degree emsi', ecole: 'degree emsi', etudes: 'degree emsi', formation: 'degree emsi', graduate: 'degree 2027', graduation: 'degree 2027', diplome: 'degree',
  speak: 'languages', speaks: 'languages', spoken: 'languages', language: 'languages', langue: 'languages', langues: 'languages', francais: 'french', anglais: 'english', arabe: 'arabic',
  live: 'marrakech', based: 'marrakech', located: 'marrakech', location: 'marrakech', city: 'marrakech', where: 'marrakech', ville: 'marrakech', habite: 'marrakech',
  car: 'driving', cars: 'driving', vehicle: 'driving', voiture: 'driving', conduite: 'driving', autonomous: 'driving', rl: 'reinforcement learning', ppo: 'ppo reinforcement',
  law: 'legal law', legal: 'legal law', droit: 'legal law', loi: 'legal law', juridique: 'legal law', tax: 'tax', taxes: 'tax', impot: 'tax', lawyer: 'legal law',
  llms: 'llm', chatbot: 'rag assistant', retrieval: 'rag', embedding: 'embeddings', finetune: 'lora fine tuning', finetuning: 'lora fine tuning', tune: 'fine tuning', tuned: 'fine tuning',
  frontend: 'react next.js', backend: 'fastapi flask', fullstack: 'full stack', web: 'next.js react', database: 'postgresql sql', databases: 'postgresql sql', programming: 'programming', coding: 'programming', code: 'programming',
  game: 'game matchmaking', games: 'game matchmaking', jeu: 'game matchmaking', freelance: 'freelance', test: 'tests', testing: 'tests', tested: 'tests', evaluate: 'evaluation test', evaluates: 'evaluation test', evaluated: 'evaluation test', evaluer: 'evaluation test', accurate: 'evaluation results', accuracy: 'evaluation results', performance: 'evaluation results', results: 'results', model: 'evaluation test', models: 'evaluation test',
  nextjs: 'next.js', next: 'next.js', postgres: 'postgresql', ml: 'machine learning', ai: 'ai', ia: 'ai', wifi: 'wi-fi', windows: 'windows', csharp: 'c#', privacy: 'federated', skills: 'skills', skill: 'skills', competences: 'skills', projects: 'projects', projets: 'projects', projet: 'projects',
};
const stem = w => (w.length > 4 ? w.replace(/(ings|ing|ies|ed|es|s)$/, '') : w.length > 3 ? w.replace(/s$/, '') : w);
const words = t => (t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/-(t-)?(il|elle|ils|on|vous|tu)\b/g, ' ').match(/[a-z0-9][a-z0-9.+#-]*/g) || []).map(w => w.replace(/[.\-]+$/, ''));

export function buildIndex(docs) {
  const items = docs.map(d => {
    const tf = new Map();
    let n = 0;
    for (const w of words(d.title + ' ' + d.title + ' ' + d.text + ' ' + (d.keys || ''))) {
      if (STOP.has(w)) continue;
      const k = stem(w);
      tf.set(k, (tf.get(k) || 0) + 1); n++;
    }
    return { doc: d, tf, n };
  });
  const avg = items.reduce((s, i) => s + i.n, 0) / items.length;
  const idf = t => { const df = items.filter(i => i.tf.has(t)).length; return Math.log(1 + (items.length - df + 0.5) / (df + 0.5)); };
  return { items, avg, idf };
}

export const THRESHOLD = 0.4;
const K1 = 1.2, B = 0.5;
// Each typed word becomes a slot (itself or its aliases). A slot nobody can match still counts,
// so a question about something the CV never mentions scores low and is refused.
export function search(index, query, top = 5) {
  const slots = [];
  for (const w of words(query)) {
    if (STOP.has(w)) continue;
    const alts = (ALIAS[w] ? ALIAS[w] : w).split(' ').map(stem);
    if (!slots.some(s => s.alts.join() === alts.join())) slots.push({ word: w, alts });
  }
  if (!slots.length && /\b(who|qui|mehdi|you|him|about)\b/i.test(query)) slots.push({ word: 'profile', alts: ['profile'] });
  const { items, avg, idf } = index;
  for (const s of slots) s.weight = Math.max(...s.alts.map(idf));
  const total = slots.reduce((s, q) => s + q.weight, 0);
  const hits = !total ? [] : items.map(({ doc, tf, n }) => {
    let sum = 0;
    const matched = [];
    for (const s of slots) {
      let best = 0, all = 0;
      for (const a of s.alts) {
        const f = tf.get(a) || 0;
        const v = f / (f + K1 * (1 - B + (B * n) / avg));
        best = Math.max(best, v); all += v;
      }
      const v = 0.6 * best + (0.4 * all) / s.alts.length;
      if (v > 0) matched.push(s.word);
      sum += s.weight * v;
    }
    return { doc, matched, score: clamp((1.6 * sum) / total, 0, 1) };
  }).filter(h => h.score > 0).sort((a, b) => b.score - a.score).slice(0, top);
  const kept = hits.filter(h => h.score >= THRESHOLD && h.score >= hits[0].score * 0.72).slice(0, 3);
  return { terms: slots.map(s => s.word), hits, kept, refused: kept.length === 0 };
}

/* ---------- Dar en Clair: the 2026 tax rules, ported from src/darenclair/tools/fiscal.py ---------- */

const r2 = v => Math.round(v * 100) / 100;
export function rentTax(perYear) {
  const rate = perYear < 120000 ? 0.1 : 0.15;
  return { amount: r2(perYear * rate), rate };
}
export function saleTax(sale, bought, mainHome = false) {
  if (mainHome) {
    const above = Math.max(0, sale - 4e6);
    return { amount: r2(above * 0.03), above, rule: 'home' };
  }
  const fees = bought * 0.15, profit = Math.max(0, sale - bought - fees);
  const onProfit = profit * 0.2, floor = sale * 0.03;
  return { amount: r2(Math.max(onProfit, floor)), fees: r2(fees), profit: r2(profit), onProfit: r2(onProfit), floor: r2(floor), rule: onProfit >= floor ? 'profit' : 'floor' };
}
export function registrationTax(price, bareLand = false) {
  const rate = bareLand ? 0.05 : 0.04;
  return { amount: r2(price * rate), rate };
}

/* ---------- Federated learning: the Dirichlet split from fl/data.py ---------- */

function gamma(shape, random) { // Marsaglia and Tsang
  if (shape < 1) return gamma(shape + 1, random) * Math.pow(random() || 1e-12, 1 / shape);
  const d = shape - 1 / 3, c = 1 / Math.sqrt(9 * d);
  for (;;) {
    const x = random.normal(), v = (1 + c * x) ** 3;
    if (v > 0 && Math.log(random() || 1e-12) < 0.5 * x * x + d - d * v + d * Math.log(v)) return d * v;
  }
}
export function partition(alpha, random, clients = 10, classes = 10, perClass = 5000) {
  const even = (classes * perClass) / clients;
  for (let tries = 0; tries < 400; tries++) {
    const table = Array.from({ length: clients }, () => Array(classes).fill(0));
    const held = Array(clients).fill(0);
    for (let c = 0; c < classes; c++) {
      let p = held.map(h => (h < even ? gamma(alpha, random) : 0));
      let sum = p.reduce((a, b) => a + b, 0);
      if (!(sum > 0)) { p = held.map(h => (h < even ? 1 : 0)); sum = p.reduce((a, b) => a + b, 0); }
      let acc = 0, last = 0;
      p.forEach((v, k) => {
        acc += v / sum;
        const cut = k === clients - 1 ? perClass : Math.floor(acc * perClass);
        table[k][c] = cut - last; held[k] += cut - last; last = cut;
      });
    }
    if (Math.min(...held) >= 10) return table;
  }
  return null;
}

/* ---------- Windows programs ---------- */

// Wi-Fi Overlay, WifiOverlay.cs, class Score
export const pingScore = ms => (ms < 0 ? 0 : ms <= 40 ? 100 : Math.max(0, 100 * (1 - Math.log(ms / 40) / Math.log(15))));
export const rateCap = mbps => (mbps <= 2 ? 15 : mbps <= 6.5 ? 35 : mbps <= 13.5 ? 60 : 100);
export const verdict = q => (q >= 75 ? 'GOOD' : q < 45 ? 'BAD' : 'SHAKY');
export const wifiScore = (ms, mbps) => Math.round(Math.min(pingScore(ms), rateCap(mbps)));

// TuneDeck, Engine.cs, class Curve and Limits.Floor
export const FLOOR = [[70, 0], [75, 25], [80, 45], [85, 60], [90, 80], [95, 100]];
export function curveAt(points, t) {
  if (t <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) if (t <= points[i][0]) {
    const [a, fa] = points[i - 1], [b, fb] = points[i];
    return fa + ((fb - fa) * (t - a)) / (b - a);
  }
  return points[points.length - 1][1];
}
export const fanAt = (points, t) => Math.max(curveAt(points, t), curveAt(FLOOR, t));
