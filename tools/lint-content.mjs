// node tools/lint-content.mjs src/app/content/redis.ts [...]  Checks lesson and pack files without a build.
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

// The sources import without extensions, as the bundler wants.
registerHooks({
  resolve: (specifier, context, next) => (/^\.\.?\//.test(specifier) ? { ...next(/\.ts$/.test(specifier) ? specifier : `${specifier}.ts`, context), format: 'module-typescript' } : next(specifier, context)),
});
const { check } = await import('../src/app/sheet/check.ts');
const KINDS = 'client svc db cache queue log worker lock doc node pod lb flag clock bin table index ext session page signal person'.split(' ');
const words = t => t.trim().split(/\s+/).length;
let bad = 0;
const fail = (where, what) => { bad++; console.log(`${where}: ${what}`); };
const banned = /[–—‘’“”​-‏]/;
function text(where, v) { if (typeof v === 'string') { if (banned.test(v)) fail(where, `dash, smart quote or hidden character in "${v.slice(0, 50)}"`); } else if (v && typeof v === 'object') Object.values(v).forEach(x => text(where, x)); }
function sources(where, list) { if (!list?.length) fail(where, 'no sources'); for (const s of list ?? []) if (!/^https:\/\//.test(s.url)) fail(where, `bad url ${s.url}`); }
function unique(where, ids) { if (new Set(ids).size !== ids.length) fail(where, 'duplicate ids'); }
function lesson(l) {
  const at = l.id, ids = new Set(l.nodes.map(n => n.id));
  text(at, l);
  for (const n of l.nodes) { if (!KINDS.includes(n.kind)) fail(at, `kind ${n.kind}`); if (n.x < 60 || n.x > 545 || n.y < 78 || n.y > 375) fail(at, `${n.id} outside x 60-545, y 78-375`); if (n.label.length > 22) fail(at, `label too long: ${n.label}`); }
  for (const a of l.nodes) for (const b of l.nodes) if (a.id < b.id && Math.hypot(a.x - b.x, a.y - b.y) < 125) fail(at, `${a.id} and ${b.id} closer than 125`);
  const linked = new Set(l.edges.flatMap(([a, b]) => [`${a}>${b}`, `${b}>${a}`]));
  const known = (id, where) => { if (!ids.has(id)) fail(where, `unknown node ${id}`); };
  l.edges.flat().forEach(x => known(x, at));
  const state = (s, where) => {
    [...(s.on ?? []), ...(s.hot ?? []), ...(s.down ?? []), ...Object.keys(s.tags ?? {}), ...Object.keys(s.fill ?? {}), ...(s.cut ?? []).flat()].forEach(x => known(x, where));
    if (s.sheet) for (const p of check(s.sheet)) fail(where, p);
    for (const t of Object.values(s.tags ?? {})) if (t.length > 20) fail(where, `tag too long: ${t}`);
    for (const f of s.flows ?? []) {
      if ((f.label ?? '').length > 18) fail(where, `flow label too long: ${f.label}`);
      f.path.forEach((id, i) => { known(id, where); if (i && !linked.has(`${f.path[i - 1]}>${id}`)) fail(where, `no edge ${f.path[i - 1]} to ${id}`); if (s.on && !s.on.includes(id)) fail(where, `hidden node ${id} in a flow`); });
    }
  };
  if (l.steps.length < 8 || l.steps.length > 12) fail(at, `${l.steps.length} steps, want 8 to 12`);
  let levers = 0;
  for (const s of l.steps) {
    const where = `${at} / ${s.title}`;
    if (words(s.say) > 45) fail(where, `say has ${words(s.say)} words`);
    if (s.inside && words(s.inside) > 70) fail(where, `inside has ${words(s.inside)} words`);
    if (s.code && s.code.split('\n').some(x => x.length > 64)) fail(where, 'code line over 64 characters');
    state(s, where);
    for (const v of s.levers ?? []) { levers++; if (v.label.length > 34) fail(where, `lever label too long: ${v.label}`); if (words(v.then) > 45) fail(where, 'lever text over 45 words'); state({ ...s, ...v.set }, `${where} / ${v.label}`); }
  }
  if (levers < 3) fail(at, `${levers} levers, want 3 or more`);
  if (l.steps.filter(s => s.inside).length < 2) fail(at, 'want at least 2 inside notes');
  if (l.quiz.length < 4) fail(at, 'want 4 or more questions');
  for (const q of l.quiz) if (!q.options[q.answer] || !q.why) fail(at, `question without answer or why: ${q.q}`);
  if (!l.explain?.points?.length || !l.drill?.done?.length) fail(at, 'explain or drill missing');
  if (l.cards.length < 4) fail(at, 'want 4 or more cards');
  unique(at, l.cards.map(c => c.id)); unique(at, l.steps.map(s => s.title)); sources(at, l.sources);
}
function pack(p) {
  const at = `pack ${p.path}`;
  text(at, p);
  if (p.intro.length < 3 || p.intro.some(t => words(t) > 60)) fail(at, 'intro: 3 or more paragraphs, 60 words at most each');
  if (p.terms.length < 18) fail(at, `${p.terms.length} terms, want 18 or more`);
  for (const t of p.terms) if (words(t.def) > 30) fail(at, `long definition: ${t.term}`);
  if (p.must.length < 15) fail(at, `${p.must.length} must-know cards, want 15 or more`);
  unique(at, p.must.map(c => c.id)); unique(at, p.terms.map(t => t.term));
  const all = Object.values(p.interview).flat();
  for (const k of ['easy', 'mid', 'hard']) if (p.interview[k].length !== 15) fail(at, `${k}: ${p.interview[k].length} questions, want 15`);
  for (const x of all) if (words(x.a) < 12 || words(x.a) > 110) fail(at, `answer has ${words(x.a)} words: ${x.q}`);
  unique(at, all.map(x => x.q)); sources(at, p.sources);
}
for (const f of process.argv.slice(2)) {
  const m = await import(pathToFileURL(resolve(f)));
  for (const v of Object.values(m)) Array.isArray(v) ? v.forEach(lesson) : pack(v);
  console.log(`${f}: checked`);
}
console.log(bad ? `${bad} problems` : 'clean');
process.exit(bad ? 1 : 0);
