import type { ChartState, Mark, SeqItem, Sequence, Sheet, StateChart } from '../core/model';
import { isFrame, isMessage, isNote, isStop } from '../core/notation';

// Colour alone says nothing to a screen reader, so a mark is spoken.
const WORDS: Record<Mark, string> = { hot: 'the point of this step', ok: 'worked', bad: 'broken', off: 'did not happen' };
const verb = { call: 'calls', async: 'sends to', reply: 'replies to' };

/** The sheet in words, in drawing order, for a reader who cannot see it. */
export function sequenceWords(s: Sequence): string[] {
  const name = (id: string) => s.lifelines.find(l => l.id === id)?.label ?? id;
  const tail = (mark?: Mark) => (mark ? `, ${WORDS[mark]}` : '');
  const walk = (items: SeqItem[]): string[] =>
    items.flatMap(it => {
      if (isMessage(it)) return [`${name(it.from)} ${verb[it.kind]} ${name(it.to)}: ${it.text}${tail(it.mark)}`];
      if (isNote(it)) return [`Note at ${name(it.at)}: ${it.note}`];
      if (isStop(it)) return [`${name(it.stop)} stops`];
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
    ...(c.note ? [`Note: ${c.note.text}`] : []),
  ];
}

export const sheetWords = (s: Sheet) => (s.type === 'sequence' ? sequenceWords(s) : stateWords(s));
