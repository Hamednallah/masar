import type { Mark, SeqFrame, SeqItem, Sheet } from '../core/model';
import { isFrame, isMessage, isNote, isStop, pairing } from '../core/notation';
import { badge, cross, diamond, filledHead, fold, line, openHead, page, pentagon, rect, ring, rounded } from './shapes';

export interface KeyItem { id: string; label: string; mark?: Mark; glyph: { c: string; d: string }[] }

const arrow = (head: 'solid' | 'open', dashed = false) => [
  { c: dashed ? 'ln dash' : 'ln', d: line([4, 18], [60, 18]) },
  { c: `head ${head}`, d: head === 'solid' ? filledHead(62, 18, 1) : openHead(62, 18, 1) },
];
const OPS: Record<SeqFrame['frame'], string> = { loop: 'Repeats', alt: 'One of', opt: 'Only if', par: 'At the same time' };
const MARKS: [Mark, string][] = [['hot', 'The point of this step'], ['ok', 'Works'], ['bad', 'Broken'], ['off', 'Did not happen']];

/** Every mark of this sheet, drawn by the same path functions as the sheet, in a fixed order. */
export function keyOf(s: Sheet): KeyItem[] {
  const has = new Set<string>(), marks = new Set<Mark>(), ops = new Set<SeqFrame['frame']>();
  if (s.type === 'sequence') {
    const walk = (items: SeqItem[]) => items.forEach(i => {
      if (isMessage(i)) { has.add(i.kind); if (i.mark) marks.add(i.mark); } else if (isStop(i)) { has.add('stop'); if (i.mark) marks.add(i.mark); } else if (isNote(i)) has.add('note');
      else if (isFrame(i)) { ops.add(i.frame); i.parts.forEach(p => walk(p.items)); }
    });
    walk(s.items);
    if (pairing(s.items).busy.size) has.add('bar');
  } else {
    has.add('move');
    for (const x of s.states) { has.add(x.kind ?? 'state'); if (x.mark) marks.add(x.mark); }
    for (const m of s.moves) if (m.mark) marks.add(m.mark);
    if (s.note) has.add('note');
  }
  const state = s.type === 'state', sample = state ? [{ c: 'box', d: rounded(8, 6, 56, 24, 10) }] : [{ c: 'ln', d: line([4, 18], [60, 18]) }, { c: 'head solid', d: filledHead(62, 18, 1) }];
  const all: (KeyItem | false)[] = [
    has.has('call') && { id: 'call', label: 'Call, the sender waits', glyph: arrow('solid') },
    has.has('async') && { id: 'async', label: 'Async, the sender goes on', glyph: arrow('open') },
    has.has('reply') && { id: 'reply', label: 'Reply', glyph: arrow('open', true) },
    has.has('bar') && { id: 'bar', label: 'Busy, from call to reply', glyph: [{ c: 'bar', d: rect(30, 4, 12, 28) }] },
    has.has('stop') && { id: 'stop', label: 'Stopped', glyph: [{ c: 'cross', d: cross(36, 18) }] },
    ops.size > 0 && { id: 'frame', label: [...ops].map(o => OPS[o]).join(' / '), glyph: [{ c: 'frame-box', d: rect(4, 6, 64, 26) }, { c: 'tab', d: pentagon(4, 6, 32, 14) }] },
    has.has('state') && { id: 'state', label: 'State', glyph: [{ c: 'box', d: rounded(8, 6, 56, 24, 10) }] },
    has.has('start') && { id: 'start', label: 'Start', glyph: [{ c: 'solid', d: ring(36, 18, 9) }] },
    has.has('end') && { id: 'end', label: 'End', glyph: [{ c: 'ln', d: ring(36, 18, 13) }, { c: 'solid', d: ring(36, 18, 8) }] },
    has.has('choice') && { id: 'choice', label: 'Choice', glyph: [{ c: 'box', d: diamond(36, 18, 18, 14) }] },
    has.has('move') && { id: 'move', label: 'Move: trigger [guard] / effect', glyph: arrow('open') },
    has.has('note') && { id: 'note', label: 'Note', glyph: [{ c: 'note', d: page(16, 4, 40, 28) }, { c: 'note', d: fold(16, 4, 40) }] },
  ];
  return [
    ...all.filter((k): k is KeyItem => !!k),
    ...MARKS.filter(([m]) => marks.has(m)).map(([m, label]) => ({ id: m, label, mark: m, glyph: [...sample, ...badge(m, state ? 60 : 32, state ? 8 : 18)] })),
  ];
}
