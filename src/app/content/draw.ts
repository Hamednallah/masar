import type { Flow, Mark, SeqItem, SeqMessage, Sequence, Tone } from '../core/model';

/** One message of a sequence sheet. */
export const m = (kind: SeqMessage['kind'], from: string, to: string, text: string, mark?: Mark): SeqMessage => ({ kind, from, to, text, ...(mark && { mark }) });
export const seq = (lifelines: [string, string][], ...items: SeqItem[]): Sequence => ({ type: 'sequence', lifelines: lifelines.map(([id, label]) => ({ id, label })), items });
/** `n` flows along one path, `gap` seconds apart; the label rides the middle one. */
export const burst = (path: string[], n: number, tone: Tone = 'bad', gap = 0.22, label?: string): Flow[] =>
  Array.from({ length: n }, (_, i) => ({ path, tone, at: i * gap, dur: 0.9, label: i === Math.floor(n / 2) ? label : undefined }));
