import type { Mark } from '../core/model';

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
