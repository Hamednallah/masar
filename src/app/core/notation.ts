import type { ChartState, SeqFrame, SeqItem, SeqMessage, SeqNote, SeqStop, Sequence, Sheet, StateChart } from './model';

// Value imports are avoided here: lint-content.mjs loads this file in plain Node.
export const SHEET = { w: 1120, h: 520 };
export const LIMITS = { rows: 14, text: 30, label: 24, life: 16, gap: 40, noteLines: 3 };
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
  c.states.forEach((a, i) => {
    const A = sizeOf(a);
    for (const b of c.states.slice(i + 1)) {
      const B = sizeOf(b), dx = Math.max(0, Math.abs(a.x - b.x) - (A.w + B.w) / 2), dy = Math.max(0, Math.abs(a.y - b.y) - (A.h + B.h) / 2);
      if (Math.hypot(dx, dy) < LIMITS.gap) out.push(`${a.id} and ${b.id} are closer than ${LIMITS.gap}`);
    }
    if (a.x - A.w / 2 < 0 || a.y - A.h / 2 < 0 || a.x + A.w / 2 > SHEET.w || a.y + A.h / 2 > SHEET.h) out.push(`${a.id} leaves the ${SHEET.w} x ${SHEET.h} sheet`);
  });
  for (const m of c.moves) for (const [x, y] of m.via ?? []) if (x < 0 || y < 0 || x > SHEET.w || y > SHEET.h) out.push(`a bend from ${m.from} to ${m.to} leaves the sheet`);
  if (c.note) {
    const b = noteBox(c.note.text);
    if (c.note.x < 0 || c.note.y < 0 || c.note.x + b.w > SHEET.w || c.note.y + b.h > SHEET.h) out.push('the note leaves the sheet');
    if (b.lines.length > LIMITS.noteLines || c.note.text.split(/\s+/).some(w => w.length > LIMITS.text)) out.push(`note over ${LIMITS.noteLines} lines of ${LIMITS.text}`);
  }
  return out;
}

/** Problems in words, empty when the sheet is drawn by the rules of UML 2.5.1 and fits the page. */
export const notation = (sheet: Sheet): string[] => (sheet.type === 'sequence' ? sequence(sheet) : state(sheet));
