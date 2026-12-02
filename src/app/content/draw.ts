import type { ErDiagram, ErEntity, ErLink, ErRow, Flow, Mark, SeqItem, SeqMessage, Sequence, Tone } from '../core/model';

/** One message of a sequence sheet. */
export const m = (kind: SeqMessage['kind'], from: string, to: string, text: string, mark?: Mark): SeqMessage => ({ kind, from, to, text, ...(mark && { mark }) });
export const seq = (lifelines: [string, string][], ...items: SeqItem[]): Sequence => ({ type: 'sequence', lifelines: lifelines.map(([id, label]) => ({ id, label })), items });
/** `n` flows along one path, `gap` seconds apart; the label rides the middle one. */
export const burst = (path: string[], n: number, tone: Tone = 'bad', gap = 0.22, label?: string): Flow[] =>
  Array.from({ length: n }, (_, i) => ({ path, tone, at: i * gap, dur: 0.9, label: i === Math.floor(n / 2) ? label : undefined }));

/** A row of a table: key ('' for none), column, type or constraint. */
export const row = (key: ErRow['key'] | '', name: string, type?: string, mark?: 'hot'): ErRow => ({ ...(key && { key }), name, ...(type && { type }), ...(mark && { mark }) });
export const table = (id: string, x: number, y: number, rows: ErRow[], mark?: Mark): ErEntity => ({ id, x, y, name: id, rows, ...(mark && { mark }) });
/** A line from table `a` to table `b`; `ends` is the mark at `a`, then at `b`. */
export const rel = (a: string, b: string, label: string, ends: ErLink['ends'], extra: Partial<ErLink> = {}): ErLink => ({ a, b, ends, label, ...extra });
export const er = (entities: ErEntity[], links: ErLink[], note?: ErDiagram['note']): ErDiagram => ({ type: 'er', entities, links, ...(note && { note }) });
