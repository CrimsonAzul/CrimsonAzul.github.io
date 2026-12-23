// A small shell over the site. Press ` to open it.
import { LINKS, PASSAGES, SKILLS } from './cv.js';

const FILES = {
  'about.txt': () => ['Profile', 'Internship', 'Location'].map(say).join('\n'),
  'education.txt': () => ['Engineering degree', 'Courses', 'High school'].map(say).join('\n'),
  'experience.log': () => ['Freelance game matchmaking', 'HORTIS internship', 'Plant disease diagnosis', 'SRM-MS internship'].map(say).join('\n'),
  'contact.txt': () => `LinkedIn  ${LINKS.linkedin}\nGitHub    ${LINKS.github}`,
  'projects/dar-en-clair.md': () => ['Dar en Clair', 'LoRA fine tuning', 'RAG test results'].map(say).join('\n'),
  'projects/adversarial.md': () => ['Adversarial testing of a driving policy', 'Driver', 'Search results'].map(say).join('\n'),
  'projects/federated.md': () => say('Federated learning'),
  'projects/windows-tools.md': () => ['TuneDeck', 'Wi-Fi Overlay', 'Perf Overlay'].map(say).join('\n'),
};
const say = title => PASSAGES.find(p => p.title === title).text;
const PLACES = { top: '#top', ask: '#ask', dar: '#dar-en-clair', driver: '#adversarial', federated: '#federated', tools: '#tools', path: '#path', skills: '#skills', contact: '#contact' };
const OPEN = { github: LINKS.github, linkedin: LINKS.linkedin, dar: LINKS.github + '/dar-en-clair', driver: LINKS.github + '/adversarial-av-testing', federated: LINKS.github + '/FederatedLearning-NonIID', tunedeck: LINKS.github + '/tunedeck' };

export function setupTerminal({ ask, race }) {
  const box = document.querySelector('#term'), out = document.querySelector('#term-out'), input = document.querySelector('#term-in'), opener = document.querySelector('#term-open');
  const past = []; let at = 0, cwd = '';
  const print = (text, cls) => { const p = document.createElement('pre'); p.textContent = text; if (cls) p.className = cls; out.append(p); out.scrollTop = out.scrollHeight; };
  const path = p => { if (p === '~' || p === '/') return ''; if (p === '..') return ''; p = p.replace(/^\.?\//, '').replace(/^~\//, '').replace(/\/$/, ''); return cwd && !p.startsWith('projects') ? `${cwd}/${p}` : p; };
  const inDir = d => [...new Set(Object.keys(FILES).filter(f => !d || f.startsWith(d + '/')).map(f => { const r = d ? f.slice(d.length + 1) : f; return r.includes('/') ? r.split('/')[0] + '/' : r; }))];

  const commands = {
    help: ['list the commands', () => Object.entries(commands).filter(([, c]) => c[0]).map(([n, c]) => n.padEnd(9) + c[0]).join('\n')],
    ls: ['list files, try: ls projects', a => { const d = a ? path(a) : cwd; return d && d !== 'projects' ? `ls: ${a}: no such directory` : inDir(d).join('   '); }],
    cd: ['change directory', a => { const d = a ? path(a) : ''; if (d && d !== 'projects') return `cd: ${a}: no such directory`; cwd = d; prompt(); return ''; }],
    cat: ['read a file, try: cat about.txt', a => (!a ? 'usage: cat <file>' : FILES[path(a)] ? FILES[path(a)]() : `cat: ${a}: no such file. Try ls.`)],
    ask: ['ask my CV, try: ask is he available?', a => { if (!a) return 'usage: ask <question>'; const r = ask(a); return r.refused ? "Not covered by my CV or READMEs, so I won't guess." : r.sources.map(s => `${s.text} [${s.from}]`).join('\n'); }],
    goto: ['jump to a section: ' + Object.keys(PLACES).join(', '), a => { if (!PLACES[a]) return `goto: pick one of ${Object.keys(PLACES).join(', ')}`; location.hash = ''; location.hash = PLACES[a]; return `moved to ${a}`; }],
    open: ['open a link: ' + Object.keys(OPEN).join(', '), a => { if (!OPEN[a]) return `open: pick one of ${Object.keys(OPEN).join(', ')}`; window.open(OPEN[a], '_blank', 'noopener'); return `opening ${OPEN[a]}`; }],
    skills: ['print my skills', () => Object.entries(SKILLS).map(([g, l]) => `${g}\n  ${l.map(s => s[0]).join(', ')}`).join('\n')],
    race: ['drop the optimisers somewhere random', () => { document.querySelector('#top').scrollIntoView(); race(); return 'dropped SGD, Momentum, Adam and random search'; }],
    history: ['commands you typed', () => past.map((c, i) => `${String(i + 1).padStart(3)}  ${c}`).join('\n')],
    clear: ['clear the screen', () => { out.textContent = ''; return ''; }],
    exit: ['close the terminal', () => { toggle(false); return ''; }],
    whoami: ['', () => 'visitor. Hopefully a recruiter.'],
    pwd: ['', () => '/home/crimsonazul' + (cwd && '/' + cwd)],
    echo: ['', a => a],
    date: ['', () => new Date().toString()],
    sudo: ['', a => (/hire/.test(a) ? `Permission granted. Next step: ${LINKS.linkedin}` : 'visitor is not in the sudoers file. Try: sudo hire mehdi')],
    rm: ['', () => 'rm: read-only file system. Nice try.'],
    vim: ['', () => 'You are now stuck in vim. Just kidding, press Enter.'],
    git: ['', a => (a.startsWith('log') ? commands.cat[1]('experience.log') : 'git: only "git log" works here')],
  };
  const prompt = () => { document.querySelector('label[for="term-in"]').textContent = `~${cwd && '/' + cwd}$`; };
  function run(line) {
    print(`~${cwd && '/' + cwd}$ ${line}`, 'cmd');
    const [name, ...rest] = line.trim().split(/\s+/);
    if (!name) return;
    past.push(line.trim()); at = past.length;
    const c = Object.hasOwn(commands, name) && commands[name];
    const text = c ? c[1](rest.join(' ')) : `${name}: command not found. Type help.`;
    if (text) print(text);
  }
  function toggle(show = box.hidden) {
    box.hidden = !show; opener.setAttribute('aria-expanded', show);
    if (show) { if (!out.children.length) print('Type help to see what works here. Tab completes, arrow keys go through history.'); input.focus({ preventScroll: true }); } else opener.focus({ preventScroll: true });
  }
  opener.onclick = () => toggle();
  document.querySelector('#term-close').onclick = () => toggle(false);
  document.querySelector('#term-form').onsubmit = e => { e.preventDefault(); const v = input.value; input.value = ''; run(v); };
  out.onclick = () => { if (!String(getSelection())) input.focus({ preventScroll: true }); };
  input.onkeydown = e => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); at = Math.max(0, Math.min(past.length, at + (e.key === 'ArrowUp' ? -1 : 1))); input.value = past[at] || ''; }
    if (e.key === 'Tab' && input.value.trim()) {
      const parts = input.value.split(' '), word = parts.pop();
      const pool = !parts.length ? Object.keys(commands) : parts[0] === 'goto' ? Object.keys(PLACES) : parts[0] === 'open' ? Object.keys(OPEN) : cwd ? inDir(cwd) : [...inDir(''), ...Object.keys(FILES)];
      const hits = [...new Set(pool.filter(p => p.startsWith(word)))];
      if (!hits.length) return;
      e.preventDefault();
      let same = hits[0]; while (!hits.every(h => h.startsWith(same))) same = same.slice(0, -1);
      input.value = [...parts, same].join(' ') + (hits.length === 1 && !same.endsWith('/') ? ' ' : '');
      if (hits.length > 1 && same === word) print(hits.join('   '));
    }
  };
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && !box.hidden) toggle(false);
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) && document.activeElement.type !== 'range';
    if (e.key === '`' && !e.ctrlKey && !e.metaKey && (!typing || document.activeElement === input)) { e.preventDefault(); toggle(); }
  });
}
