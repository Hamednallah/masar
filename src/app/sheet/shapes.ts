import type { Cardinality, Mark } from '../core/model';

/** Path data for the marks of UML 2.5.1. The sheets and the key under them both draw from here. */
const r = (n: number) => Math.round(n * 100) / 100;
const arm = (x: number, y: number, ux: number, uy: number) => {
  const bx = x - ux * 14, by = y - uy * 14;
  return [r(bx - uy * 7), r(by + ux * 7), r(bx + uy * 7), r(by - ux * 7)];
};

/** A call: the sender waits. */
export const filledHead = (x: number, y: number, ux: number, uy = 0) => {
  const [a, b, c, d] = arm(x, y, ux, uy);
  return `M${r(x)} ${r(y)}L${a} ${b}L${c} ${d}Z`;
};
/** An async message, a reply, a state move. */
export const openHead = (x: number, y: number, ux: number, uy = 0) => {
  const [a, b, c, d] = arm(x, y, ux, uy);
  return `M${a} ${b}L${r(x)} ${r(y)}L${c} ${d}`;
};
export const line = (...p: [number, number][]) => 'M' + p.map(([x, y]) => `${r(x)} ${r(y)}`).join('L');
export const cross = (x: number, y: number) => `M${r(x - 12)} ${r(y - 12)}L${r(x + 12)} ${r(y + 12)}M${r(x + 12)} ${r(y - 12)}L${r(x - 12)} ${r(y + 12)}`;
/** The operator tab of a frame: a rectangle with the lower right corner cut. */
export const pentagon = (x: number, y: number, w: number, h = 28) => {
  const c = Math.round(h * 0.43);
  return `M${r(x)} ${r(y)}h${r(w)}v${h - c}l${-c} ${c}h${r(-(w - c))}z`;
};
export const page = (x: number, y: number, w: number, h: number) => `M${r(x)} ${r(y)}h${r(w - 14)}l14 14v${r(h - 14)}h${r(-w)}z`;
export const fold = (x: number, y: number, w: number) => `M${r(x + w - 14)} ${r(y)}v14h14`;
export const diamond = (x: number, y: number, hw: number, hh: number) => `M${r(x)} ${r(y - hh)}L${r(x + hw)} ${r(y)}L${r(x)} ${r(y + hh)}L${r(x - hw)} ${r(y)}Z`;
export const rect = (x: number, y: number, w: number, h: number) => `M${r(x)} ${r(y)}h${r(w)}v${r(h)}h${r(-w)}z`;
export const rounded = (x: number, y: number, w: number, h: number, k: number) =>
  `M${r(x + k)} ${r(y)}H${r(x + w - k)}A${k} ${k} 0 0 1 ${r(x + w)} ${r(y + k)}V${r(y + h - k)}A${k} ${k} 0 0 1 ${r(x + w - k)} ${r(y + h)}H${r(x + k)}A${k} ${k} 0 0 1 ${r(x)} ${r(y + h - k)}V${r(y + k)}A${k} ${k} 0 0 1 ${r(x + k)} ${r(y)}Z`;
export const ring = (x: number, y: number, k: number) => `M${r(x - k)} ${r(y)}a${k} ${k} 0 1 0 ${2 * k} 0a${k} ${k} 0 1 0 ${-2 * k} 0`;
/** ok and bad say it without colour: a tick or a cross in a disc. */
export const badge = (mark: Mark | undefined, x: number, y: number): { c: string; d: string }[] =>
  mark === 'ok'
    ? [{ c: 'solid', d: ring(x, y, 9) }, { c: 'tick', d: `M${r(x - 4)} ${r(y)}L${r(x - 1)} ${r(y + 3)}L${r(x + 4.5)} ${r(y - 3.5)}` }]
    : mark === 'bad'
      ? [{ c: 'solid', d: ring(x, y, 9) }, { c: 'tick', d: `M${r(x - 3.5)} ${r(y - 3.5)}L${r(x + 3.5)} ${r(y + 3.5)}M${r(x + 3.5)} ${r(y - 3.5)}L${r(x - 3.5)} ${r(y + 3.5)}` }]
      : [];

export type Glyph = { c: string; d: string };
/** The end of a line: crow's foot marks for a table, a diamond, a triangle or an open head for a class. */
export type EndMark = Cardinality | 'composition' | 'aggregation' | 'generalization' | 'open';
const HALF = 11, BAR = 12, FOOT = 20, AFTER_BAR = 26, AFTER_FOOT = 30, HOLE = 7;
const LEN: Record<EndMark, number> = { '1': AFTER_BAR, '0..1': AFTER_BAR + HOLE, '1..*': AFTER_FOOT, '0..*': AFTER_FOOT + HOLE, composition: 24, aggregation: 24, generalization: 20, open: 14 };
/** How far a mark reaches along the line from the border of its box. */
export const markLen = (m: EndMark | undefined) => (m ? LEN[m] : 0);

/** The mark at a line's end on (x, y), where (ux, uy) points along the line away from the box: the maximum next to the box, the minimum after it. */
export function endMark(x: number, y: number, ux: number, uy: number, m: EndMark): Glyph[] {
  const at = (d: number, w: number) => `${r(x + ux * d - uy * w)} ${r(y + uy * d + ux * w)}`;
  const bar = (d: number) => `M${at(d, -HALF)}L${at(d, HALF)}`, foot = `M${at(0, -HALF)}L${at(FOOT, 0)}L${at(0, HALF)}`;
  const hole = (d: number) => ({ c: 'hole', d: ring(x + ux * d, y + uy * d, HOLE) });
  switch (m) {
    case '1': return [{ c: 'ln', d: bar(BAR) + bar(AFTER_BAR) }];
    case '0..1': return [{ c: 'ln', d: bar(BAR) }, hole(AFTER_BAR)];
    case '1..*': return [{ c: 'ln', d: foot + bar(AFTER_FOOT) }];
    case '0..*': return [{ c: 'ln', d: foot }, hole(AFTER_FOOT)];
    case 'generalization': return [{ c: 'hole', d: `M${at(0, 0)}L${at(20, 10)}L${at(20, -10)}Z` }];
    case 'open': return [{ c: 'head open', d: openHead(x, y, -ux, -uy) }];
    default: return [{ c: m === 'composition' ? 'solid' : 'hole', d: `M${at(0, 0)}L${at(12, 8)}L${at(24, 0)}L${at(12, -8)}Z` }];
  }
}
