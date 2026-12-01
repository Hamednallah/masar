import { Pt } from '../core/geometry';

/** Ground units to screen. Two to one, so lines stay crisp. */
export const P = (x: number, y: number, z = 0): Pt => ({ x: (x - y) * 32, y: (x + y) * 16 - z * 32 });
export interface Shape { d: string; c: string }

const path = (pts: Pt[]) => 'M' + pts.map(p => `${+p.x.toFixed(1)} ${+p.y.toFixed(1)}`).join('L') + 'Z';

export function box(x: number, y: number, z: number, w: number, d: number, h: number, c: string): Shape[] {
  const X = x + w, Y = y + d, Z = z + h;
  return [
    { c: `${c} l`, d: path([P(x, Y, z), P(X, Y, z), P(X, Y, Z), P(x, Y, Z)]) },
    { c: `${c} r`, d: path([P(X, y, z), P(X, Y, z), P(X, Y, Z), P(X, y, Z)]) },
    { c: `${c} t`, d: path([P(x, y, Z), P(X, y, Z), P(X, Y, Z), P(x, Y, Z)]) },
  ];
}
export function cyl(x: number, y: number, z: number, r: number, h: number, c: string): Shape[] {
  const a = P(x, y, z), b = P(x, y, z + h), rx = +(r * 45.25).toFixed(1), ry = +(r * 22.6).toFixed(1);
  return [
    { c: `${c} l`, d: `M${a.x - rx} ${b.y}V${a.y}A${rx} ${ry} 0 0 0 ${a.x + rx} ${a.y}V${b.y}Z` },
    { c: `${c} r`, d: `M${a.x + rx * 0.25} ${b.y + ry * 0.95}V${a.y + ry * 0.97}A${rx} ${ry} 0 0 0 ${a.x + rx} ${a.y}V${b.y}Z` },
    { c: `${c} t`, d: `M${a.x - rx} ${b.y}A${rx} ${ry} 0 1 1 ${a.x + rx} ${b.y}A${rx} ${ry} 0 1 1 ${a.x - rx} ${b.y}Z` },
  ];
}
/** A panel on the left or the right face of a box. */
export const onLeft = (x: number, z: number, w: number, h: number, y: number, c: string): Shape => ({ c, d: path([P(x, y, z), P(x + w, y, z), P(x + w, y, z + h), P(x, y, z + h)]) });
export const onRight = (y: number, z: number, d: number, h: number, x: number, c: string): Shape => ({ c, d: path([P(x, y, z), P(x, y + d, z), P(x, y + d, z + h), P(x, y, z + h)]) });
export const onTop = (x: number, y: number, w: number, d: number, z: number, c: string): Shape => ({ c, d: path([P(x, y, z), P(x + w, y, z), P(x + w, y + d, z), P(x, y + d, z)]) });
