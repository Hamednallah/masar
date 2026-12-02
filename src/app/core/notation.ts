import type { Cardinality, ChartState, ClassBox, ClassDiagram, ErDiagram, ErEntity, SeqFrame, SeqItem, SeqMessage, SeqNote, SeqStop, Sequence, Sheet, StateChart } from './model';

// Value imports are avoided here: lint-content.mjs loads this file in plain Node.
export const SHEET = { w: 1120, h: 520 };
export const LIMITS = { rows: 14, text: 30, label: 24, life: 16, gap: 40, noteLines: 3, cell: 14, boxRows: 8 };
const EXIT = /^\[[^\[\]]+\](\s*\/\s*\S.*)?$/, EFFECT = /^\/\s*\S/;

export const isMessage = (i: SeqItem): i is SeqMessage => 'from' in i;
export const isFrame = (i: SeqItem): i is SeqFrame => 'frame' in i;
export const isStop = (i: SeqItem): i is SeqStop => 'stop' in i;
export const isNote = (i: SeqItem): i is SeqNote => 'note' in i;

/** A width guess in drawing units: the check and the layout must agree on it, so both read it here. */
export const textW = (t: string, size: number) => t.length * size * 0.58;
/** The widest drawing whose smallest text (20 units) still renders at `px` on the 790 px sheet of a 1366 px screen. */
export const maxWidth = (px: number) => Math.floor((790 * 20) / px);
/** What is still open after a frame: a call survives unless every operand answered it. */
export const keepOpen = <T>(before: T[], ends: T[][]): T[] => before.filter(x => ends.some(e => e.includes(x)));

export function wrap(text: string, max = LIMITS.text): string[] {
  const lines: string[] = [];
  for (const w of text.split(/\s+/).filter(Boolean)) {
    const last = lines.length - 1;
    if (last >= 0 && lines[last].length + 1 + w.length <= max) lines[last] += ' ' + w;
    else lines.push(w);
  }
  return lines;
}

export function noteBox(text: string) {
  const lines = wrap(text);
  return { lines, w: Math.ceil(Math.max(0, ...lines.map(l => textW(l, 20))) + 28), h: lines.length * 24 + 16 };
}

export function sizeOf(s: ChartState) {
  if (s.kind === 'start') return { w: 22, h: 22 };
  if (s.kind === 'end') return { w: 30, h: 30 };
  if (s.kind === 'choice') return { w: 48, h: 48 };
  return { w: Math.max(120, Math.ceil(textW(s.label ?? '', 21)) + 40), h: 62 };
}

const BOX = { head: 44, row: 30, line: 28, pad: 14, min: 160 };
/** A table: a header, then a row of key, column and type. The key column is as wide as the widest key. */
export function erSize(e: ErEntity) {
  const key = Math.max(0, ...e.rows.map(r => textW(r.key ?? '', 20))), name = Math.max(0, ...e.rows.map(r => textW(r.name, 20))), type = Math.max(0, ...e.rows.map(r => textW(r.type ?? '', 20)));
  const keyCol = key ? Math.ceil(key) + 12 : 0;
  return { w: Math.max(200, Math.ceil(BOX.pad * 2 + keyCol + name + 24 + type), Math.ceil(textW(e.name, 21)) + 28), h: BOX.head + e.rows.length * BOX.row + 8, keyCol };
}
/** A class: the name, then attributes, then operations. An empty compartment is left out. */
export function classSize(c: ClassBox) {
  const lines = [...(c.attrs ?? []), ...(c.ops ?? []), ...(c.stereotype ? [`<<${c.stereotype}>>`] : [])], head = (c.stereotype ? 24 : 0) + 38;
  const part = (l?: string[]) => (l?.length ? l.length * BOX.line + 14 : 0);
  return { w: Math.max(BOX.min, Math.ceil(textW(c.name, 21)) + 28, Math.ceil(Math.max(0, ...lines.map(l => textW(l, 20))) + 28)), h: head + part(c.attrs) + part(c.ops), head, attrs: part(c.attrs) };
}

export const messagesOf = (items: SeqItem[]): SeqMessage[] =>
  items.flatMap(i => (isMessage(i) ? [i] : isFrame(i) ? i.parts.flatMap(p => messagesOf(p.items)) : []));

/**
 * Reply index to the call it answers: the latest unanswered call that went the other way between the same two.
 * An operand starts with the calls open at its frame; `busy` holds the calls drawn with a bar, answered or cut off by a stop.
 */
export function pairing(items: SeqItem[]): { pairs: Map<number, number>; busy: Set<number> } {
  const msgs = messagesOf(items), pairs = new Map<number, number>(), busy = new Set<number>();
  let k = 0;
  const run = (list: SeqItem[], open: number[]): number[] => {
    for (const it of list) {
      if (isMessage(it)) {
        const i = k++;
        if (it.kind === 'call') open = [...open, i];
        else if (it.kind === 'reply') {
          const at = open.map(c => msgs[c].from === it.to && msgs[c].to === it.from).lastIndexOf(true);
          if (at >= 0) { pairs.set(i, open[at]); busy.add(open[at]); open = open.filter((_, j) => j !== at); }
        }
      } else if (isStop(it)) {
        open.filter(c => msgs[c].to === it.stop).forEach(c => busy.add(c));
        open = open.filter(c => msgs[c].to !== it.stop);
      } else if (isFrame(it)) open = keepOpen(open, it.parts.map(p => run(p.items, open)));
    }
    return open;
  };
  run(items, []);
  return { pairs, busy };
}

function sequence(s: Sequence): string[] {
  const out: string[] = [], ids = new Set(s.lifelines.map(l => l.id));
  if (ids.size < s.lifelines.length) for (const id of ids) if (s.lifelines.filter(l => l.id === id).length > 1) out.push(`duplicate lifeline id ${id}`);
  if (s.lifelines.length < 2 || s.lifelines.length > 6) out.push(`${s.lifelines.length} lifelines, want 2 to 6`);
  for (const l of s.lifelines) if (l.label.length > LIMITS.life) out.push(`lifeline label over ${LIMITS.life} characters: ${l.label}`);
  const known = (id: string, where: string) => { if (!ids.has(id)) out.push(`unknown lifeline ${id} in ${where}`); };
  let rows = 0;
  const walk = (items: SeqItem[], stopped: Set<string>) => {
    for (const it of items) {
      if (isMessage(it)) {
        rows++;
        if (it.text.length > LIMITS.text) out.push(`message text over ${LIMITS.text} characters: ${it.text}`);
        known(it.from, it.text); known(it.to, it.text);
        for (const id of new Set([it.from, it.to])) if (stopped.has(id)) out.push(`"${it.text}" touches lifeline ${id} after its stop`);
      } else if (isNote(it)) {
        rows++;
        known(it.at, 'a note');
        if (wrap(it.note).length > LIMITS.noteLines || it.note.split(/\s+/).some(w => w.length > LIMITS.text)) out.push(`note over ${LIMITS.noteLines} lines of ${LIMITS.text}: ${it.note}`);
      } else if (isStop(it)) {
        known(it.stop, 'a stop');
        stopped.add(it.stop);
      } else {
        const ends: Set<string>[] = [];
        rows++;
        const one = it.frame === 'loop' || it.frame === 'opt';
        if (one && it.parts.length !== 1) out.push(`${it.frame} has ${it.parts.length} parts, want 1`);
        if (!one && it.parts.length < 2) out.push(`${it.frame} has ${it.parts.length} part, want 2 or more`);
        for (const p of it.parts) {
          if (!p.guard && it.frame !== 'par') out.push(`${it.frame} has an empty guard`);
          if (p.guard.length > LIMITS.text) out.push(`guard over ${LIMITS.text} characters: ${p.guard}`);
          if (/[[\]]/.test(p.guard)) out.push(`guard has brackets, the drawing adds them: ${p.guard}`);
          ends.push(walk(p.items, new Set(stopped)));
        }
        for (const e of ends) e.forEach(id => stopped.add(id));
      }
    }
    return stopped;
  };
  walk(s.items, new Set());
  if (rows > LIMITS.rows) out.push(`${rows} rows, want at most ${LIMITS.rows}`);
  const msgs = messagesOf(s.items), { pairs } = pairing(s.items);
  msgs.forEach((m, i) => {
    if (m.kind !== 'reply' || pairs.has(i)) return;
    const toAsync = msgs.slice(0, i).some(a => a.kind === 'async' && a.from === m.to && a.to === m.from);
    out.push(toAsync ? `reply "${m.text}" answers an async message` : `reply "${m.text}" answers no earlier call`);
  });
  return out;
}

/** Boxes that crowd each other or leave the sheet. */
function crowd(boxes: { id: string; x: number; y: number; w: number; h: number }[]): string[] {
  const out: string[] = [];
  boxes.forEach((a, i) => {
    for (const b of boxes.slice(i + 1)) {
      const dx = Math.max(0, Math.abs(a.x - b.x) - (a.w + b.w) / 2), dy = Math.max(0, Math.abs(a.y - b.y) - (a.h + b.h) / 2);
      if (Math.hypot(dx, dy) < LIMITS.gap) out.push(`${a.id} and ${b.id} are closer than ${LIMITS.gap}`);
    }
    if (a.x - a.w / 2 < 0 || a.y - a.h / 2 < 0 || a.x + a.w / 2 > SHEET.w || a.y + a.h / 2 > SHEET.h) out.push(`${a.id} leaves the ${SHEET.w} x ${SHEET.h} sheet`);
  });
  return out;
}

const bends = (lines: { from: string; to: string; via?: [number, number][] }[]) =>
  lines.flatMap(l => (l.via ?? []).filter(([x, y]) => x < 0 || y < 0 || x > SHEET.w || y > SHEET.h).map(() => `a bend from ${l.from} to ${l.to} leaves the sheet`));

function noteRoom(n: { x: number; y: number; text: string }): string[] {
  const b = noteBox(n.text), out: string[] = [];
  if (n.x < 0 || n.y < 0 || n.x + b.w > SHEET.w || n.y + b.h > SHEET.h) out.push('the note leaves the sheet');
  if (b.lines.length > LIMITS.noteLines || n.text.split(/\s+/).some(w => w.length > LIMITS.text)) out.push(`note over ${LIMITS.noteLines} lines of ${LIMITS.text}`);
  return out;
}

function state(c: StateChart): string[] {
  const out: string[] = [], byId = new Map(c.states.map(s => [s.id, s]));
  for (const id of byId.keys()) if (c.states.filter(s => s.id === id).length > 1) out.push(`duplicate state id ${id}`);
  for (const m of c.moves) for (const id of [m.from, m.to]) if (!byId.has(id)) out.push(`unknown state ${id} in a move`);
  const from = (id: string) => c.moves.filter(m => m.from === id);
  const starts = c.states.filter(s => s.kind === 'start');
  if (starts.length > 1) out.push(`${starts.length} start states, want at most 1`);
  for (const s of starts) {
    const m = from(s.id);
    if (m.length !== 1) out.push(`start ${s.id} has ${m.length} moves, want 1`);
    if (m[0]?.text && !EFFECT.test(m[0].text)) out.push(`the move from start ${s.id} has a trigger or a guard, it may only carry an effect: / text`);
  }
  for (const s of c.states.filter(x => x.kind === 'end')) if (from(s.id).length) out.push(`end ${s.id} has an outgoing move`);
  for (const s of c.states.filter(x => x.kind === 'choice')) {
    const m = from(s.id);
    if (!m.length) out.push(`choice ${s.id} has no exit`);
    for (const x of m) if (!EXIT.test(x.text ?? '')) out.push(`move from choice ${s.id} to ${x.to} needs a guard in square brackets`);
  }
  if (starts.length) {
    const seen = new Set(starts.map(s => s.id)), todo = [...seen];
    for (let id = todo.pop(); id !== undefined; id = todo.pop()) for (const m of from(id)) if (!seen.has(m.to)) { seen.add(m.to); todo.push(m.to); }
    for (const s of c.states) if (!seen.has(s.id)) out.push(`state ${s.id} cannot be reached from the start`);
  }
  for (const s of c.states) if ((s.label ?? '').length > LIMITS.label) out.push(`label over ${LIMITS.label} characters: ${s.label}`);
  for (const m of c.moves) {
    const t = m.text ?? '';
    if (t.length > LIMITS.label) out.push(`move text over ${LIMITS.label} characters: ${t}`);
    const br = t.replace(/[^[\]]/g, '');
    if (br && (br !== '[]' || !/\[[^\]]+\]/.test(t))) out.push(`move text needs exactly one pair of brackets around its guard: ${t}`);
  }
  out.push(...crowd(c.states.map(s => ({ id: s.id, x: s.x, y: s.y, ...sizeOf(s) }))));
  out.push(...bends(c.moves));
  if (c.note) out.push(...noteRoom(c.note));
  return out;
}

const CARDINALITY: Cardinality[] = ['1', '0..1', '1..*', '0..*'], MULTIPLICITY = ['1', '0..1', '*', '1..*'];
const dupes = (ids: string[]) => [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
const isMany = (c: Cardinality) => c.endsWith('*');

function er(d: ErDiagram): string[] {
  const out: string[] = [], ids = new Set(d.entities.map(e => e.id));
  for (const id of dupes(d.entities.map(e => e.id))) out.push(`duplicate entity id ${id}`);
  const many = new Map<string, number>();
  for (const l of d.links) {
    for (const id of [l.a, l.b]) if (!ids.has(id)) out.push(`unknown entity ${id} in a link`);
    if (l.a === l.b) out.push(`the line from ${l.a} to itself is not drawn`);
    if (l.label.length > LIMITS.label) out.push(`line label over ${LIMITS.label} characters: ${l.label}`);
    if (!Array.isArray(l.ends) || l.ends.length !== 2 || !l.ends.every(e => CARDINALITY.includes(e))) { out.push(`the line from ${l.a} to ${l.b} needs one of ${CARDINALITY.join(', ').replace(/, (\S+)$/, ' or $1')} at each end`); continue; }
    const [ea, eb] = l.ends;
    if (isMany(ea) !== isMany(eb)) { const id = isMany(ea) ? l.a : l.b; many.set(id, (many.get(id) ?? 0) + 1); }
  }
  for (const e of d.entities) {
    if (e.name.length > LIMITS.label) out.push(`table name over ${LIMITS.label} characters: ${e.name}`);
    if (e.rows.length > LIMITS.boxRows) out.push(`${e.id} has ${e.rows.length} rows, want at most ${LIMITS.boxRows}`);
    for (const r of e.rows) {
      if (r.name.length > LIMITS.label) out.push(`column name over ${LIMITS.label} characters: ${r.name}`);
      if ((r.type ?? '').length > LIMITS.cell) out.push(`type over ${LIMITS.cell} characters: ${r.type}`);
    }
    if (!e.rows.some(r => r.key?.includes('PK'))) out.push(`${e.id} has no PK row`);
    const fks = e.rows.filter(r => r.key?.includes('FK')).length, need = many.get(e.id) ?? 0;
    if (fks < need) out.push(`FK rows on ${e.id}: ${fks}, lines where it is the many side: ${need}`);
  }
  out.push(...crowd(d.entities.map(e => ({ id: e.id, x: e.x, y: e.y, ...erSize(e) }))));
  return [...out, ...bends(d.links.map(l => ({ from: l.a, to: l.b, via: l.via }))), ...(d.note ? noteRoom(d.note) : [])];
}

const LINE_FORM = { attribute: /^[+\-#~]? ?[\w$]+: \S/, operation: /^[+\-#~]? ?[\w$]+\(.*\): \S/ };

function klass(d: ClassDiagram): string[] {
  const out: string[] = [], ids = new Set(d.classes.map(c => c.id)), owners = new Map<string, number>();
  for (const id of dupes(d.classes.map(c => c.id))) out.push(`duplicate class id ${id}`);
  for (const l of d.links) {
    const at = `the ${l.kind} from ${l.from} to ${l.to}`;
    for (const id of [l.from, l.to]) if (!ids.has(id)) out.push(`unknown class ${id} in a link`);
    if (l.from === l.to) out.push(`the link from ${l.from} to itself is not drawn`);
    if (l.label && l.label.length > LIMITS.label) out.push(`line label over ${LIMITS.label} characters: ${l.label}`);
    if (l.kind === 'generalization' || l.kind === 'dependency') { if (l.mult) out.push(`${at} has no multiplicity`); continue; }
    if (!Array.isArray(l.mult) || l.mult.length !== 2 || l.mult.some(m => m === undefined)) { out.push(`${at} needs a multiplicity at both ends`); continue; }
    for (const m of l.mult) if (!MULTIPLICITY.includes(m)) out.push(`multiplicity "${m}" on the link from ${l.from} to ${l.to} is not 1, 0..1, * or 1..*`);
    if (l.kind === 'composition') {
      owners.set(l.to, (owners.get(l.to) ?? 0) + 1);
      if (l.mult[0] !== '1' && l.mult[0] !== '0..1') out.push(`the whole of the composition from ${l.from} to ${l.to} has more than one: want 1 or 0..1`);
    }
  }
  for (const [id, n] of owners) if (n > 1) out.push(`${id} has ${n} composition owners, want at most 1`);
  for (const c of d.classes) {
    if (c.name.length > LIMITS.label) out.push(`class name over ${LIMITS.label} characters: ${c.name}`);
    if (c.stereotype && /[<>]/.test(c.stereotype)) out.push(`stereotype has brackets, the drawing adds them: ${c.stereotype}`);
    for (const [kind, lines] of [['attribute', c.attrs ?? []], ['operation', c.ops ?? []]] as const) {
      if (lines.length > LIMITS.boxRows) out.push(`${c.id} has ${lines.length} ${kind}s, want at most ${LIMITS.boxRows}`);
      for (const l of lines) {
        if (l.length > LIMITS.text) out.push(`line over ${LIMITS.text} characters: ${l}`);
        if (!LINE_FORM[kind].test(l)) out.push(`${kind} is not name${kind === 'operation' ? '()' : ''}: Type: ${l}`);
      }
    }
  }
  out.push(...crowd(d.classes.map(c => ({ id: c.id, x: c.x, y: c.y, ...classSize(c) }))));
  return [...out, ...bends(d.links), ...(d.note ? noteRoom(d.note) : [])];
}

/** Problems in words, empty when the sheet is drawn by the rules of UML 2.5.1 and fits the page. */
export function notation(sheet: Sheet): string[] {
  switch (sheet.type) {
    case 'sequence': return sequence(sheet);
    case 'state': return state(sheet);
    case 'er': return er(sheet);
    case 'class': return klass(sheet);
  }
}
