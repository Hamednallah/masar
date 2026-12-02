import type { Cardinality, ChartState, ClassDiagram, ErDiagram, Mark, Multiplicity, SeqItem, Sequence, StateChart } from '../core/model';
import { isMessage, isNote, isStop } from '../core/notation';

// Colour alone says nothing to a screen reader, so a mark is spoken.
const WORDS: Record<Mark, string> = { hot: 'the point of this step', ok: 'works', bad: 'broken', off: 'did not happen' };
const verb = { call: 'calls', async: 'sends to', reply: 'replies to' };

/** The sheet in words, in drawing order, for a reader who cannot see it. */
export function sequenceWords(s: Sequence): string[] {
  const name = (id: string) => s.lifelines.find(l => l.id === id)?.label ?? id;
  const tail = (mark?: Mark) => (mark ? `, ${WORDS[mark]}` : '');
  const walk = (items: SeqItem[]): string[] =>
    items.flatMap(it => {
      if (isMessage(it)) return [`${name(it.from)} ${verb[it.kind]} ${name(it.to)}: ${it.text}${tail(it.mark)}`];
      if (isNote(it)) return [`Note at ${name(it.at)}: ${it.note}`];
      if (isStop(it)) return [`${name(it.stop)} stops${tail(it.mark)}`];
      const lead = (j: number, g: string) => (j ? (it.frame === 'alt' ? 'otherwise' : 'at the same time') : it.frame) + (g ? `, ${g}` : '') + ':';
      return [...it.parts.flatMap((p, j) => [lead(j, p.guard), ...walk(p.items)]), `end of ${it.frame}`];
    });
  return walk(s.items);
}

export function stateWords(c: StateChart): string[] {
  const name = (s?: ChartState) => s?.label ?? s?.kind ?? '';
  const by = (id: string) => c.states.find(s => s.id === id);
  return [
    ...c.moves.map(m => `${name(by(m.from))}${m.text ? `, on ${m.text},` : ''} becomes ${name(by(m.to))}${m.mark ? `, ${WORDS[m.mark]}` : ''}`),
    ...c.states.flatMap(x => (x.mark ? [`State ${name(x)}, ${WORDS[x.mark]}`] : [])),
    ...(c.note ? [`Note: ${c.note.text}`] : []),
  ];
}

export const SPOKEN: Record<Cardinality | Multiplicity, string> = { '1': 'exactly one', '0..1': 'zero or one', '1..*': 'one or more', '0..*': 'zero or more', '*': 'many' };
const rows = (n: string, c: Cardinality) => `${n} row${c.endsWith('*') ? 's' : ''}`;

export function erWords(d: ErDiagram): string[] {
  const name = (id: string) => d.entities.find(e => e.id === id)?.name ?? id;
  const tail = (mark?: Mark) => (mark ? `, ${WORDS[mark]}` : '');
  return [
    ...d.entities.map(e => `Table ${e.name}${tail(e.mark)}: ${e.rows.map(r => [r.key, r.name, r.type].filter(Boolean).join(' ') + (r.mark ? ` (${WORDS[r.mark]})` : '')).join('; ')}`),
    ...d.links.map(l => {
      const [a, b] = [name(l.a), name(l.b)];
      return `${a} ${l.label} ${b}, ${l.identifying ? 'identifying' : 'not identifying'}${tail(l.mark)}: each ${a} row has ${SPOKEN[l.ends[1]]} ${rows(b, l.ends[1])}; each ${b} row has ${SPOKEN[l.ends[0]]} ${rows(a, l.ends[0])}`;
    }),
    ...(d.note ? [`Note: ${d.note.text}`] : []),
  ];
}

const VERB = { association: 'is associated with', composition: 'is composed of', aggregation: 'has as shared parts', generalization: 'is a kind of', dependency: 'depends on' };

export function classWords(d: ClassDiagram): string[] {
  const name = (id: string) => d.classes.find(c => c.id === id)?.name ?? id;
  const list = (title: string, l?: string[]) => (l?.length ? [`${title} ${l.join('; ')}`] : []);
  const tail = (mark?: Mark) => (mark ? `, ${WORDS[mark]}` : '');
  return [
    ...d.classes.map(c => {
      const parts = [...list('attributes', c.attrs), ...list('operations', c.ops)];
      return `Class ${c.name}${c.stereotype ? `, stereotype ${c.stereotype}` : ''}${tail(c.mark)}${parts.length ? `: ${parts.join('; ')}` : ''}`;
    }),
    ...d.links.map(l => {
      const [a, b] = [name(l.from), name(l.to)];
      const ends = l.mult ? [`${a} end ${SPOKEN[l.mult[0]]}, ${b} end ${SPOKEN[l.mult[1]]}`] : [];
      return `${a} ${VERB[l.kind]} ${b}${l.label ? ` (${l.label})` : ''}${tail(l.mark)}${[...ends, ...(l.arrow ? [`can be followed to ${b}`] : [])].map((x, i) => (i ? ', ' : ': ') + x).join('')}`;
    }),
    ...(d.note ? [`Note: ${d.note.text}`] : []),
  ];
}
