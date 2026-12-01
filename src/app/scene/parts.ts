import { Kind } from '../core/model';
import { Shape, box, cyl, onLeft, onRight, onTop } from './iso';

const n = (k: number) => Array.from({ length: k }, (_, i) => i);
/** A standing board and panes on its face, for things that are read rather than run. */
const board = (w: number) => [...box(-w / 2 - 0.07, -0.16, 0, w + 0.14, 0.32, 0.1, 'g'), ...box(-w / 2, -0.07, 0.1, w, 0.14, 1.32, 'b')];
const pane = (x: number, z: number, w: number, h: number, c: string) => onLeft(x, z, w, h, 0.07, c);

/** The model parts on the bench. b porcelain, g graphite, a signal, plus small lamps. */
export const PARTS: Record<Kind, Shape[]> = {
  client: [
    ...box(-0.72, -0.5, 0, 1.44, 1.1, 0.1, 'g'), onTop(-0.6, -0.2, 1.2, 0.5, 0.1, 'key'),
    ...box(-0.72, -0.58, 0.1, 1.44, 0.1, 0.95, 'g'), onLeft(-0.63, 0.19, 1.26, 0.77, -0.48, 'glass'),
    onLeft(-0.5, 0.74, 0.7, 0.1, -0.47, 'lamp ok'), onLeft(-0.5, 0.54, 0.95, 0.08, -0.47, 'faint'), onLeft(-0.5, 0.38, 0.6, 0.08, -0.47, 'faint'),
  ],
  svc: [
    ...box(-0.68, -0.68, 0, 1.36, 1.36, 0.16, 'g'), ...box(-0.62, -0.62, 0.16, 1.24, 1.24, 0.86, 'b'),
    ...n(4).map(i => onLeft(-0.46, 0.32 + i * 0.13, 0.62, 0.06, 0.62, 'vent')), onLeft(0.34, 0.74, 0.14, 0.14, 0.62, 'lamp ok'),
    onRight(-0.4, 0.4, 0.8, 0.4, 0.62, 'face'), ...box(-0.4, -0.4, 1.02, 0.8, 0.8, 0.1, 'g'), onTop(-0.26, -0.26, 0.52, 0.52, 1.12, 'a t'),
  ],
  db: [...n(3).flatMap(i => [...cyl(0, 0, i * 0.5, 0.68, 0.4, 'b'), ...cyl(0, 0, i * 0.5 + 0.4, 0.6, 0.1, 'g')]), ...cyl(0, 0, 1.5, 0.22, 0.08, 'a')],
  cache: [
    ...box(-0.75, -0.65, 0, 1.5, 1.3, 0.16, 'g'),
    ...n(3).flatMap(i => [...box(-0.62, -0.5 + i * 0.42, 0.16, 1.24, 0.14, 0.78, 'b'), ...n(3).map(k => onLeft(-0.52 + k * 0.38, 0.36, 0.27, 0.36, -0.36 + i * 0.42, k === 1 ? 'lamp go' : 'vent'))]),
  ],
  queue: [...box(-1, -0.45, 0, 2, 0.9, 0.3, 'g'), onTop(-0.92, -0.37, 1.84, 0.74, 0.3, 'belt'), ...n(3).flatMap(i => box(-0.86 + i * 0.62, -0.24, 0.3, 0.44, 0.48, 0.42, i === 2 ? 'a' : 'b'))],
  log: [...box(-1, -0.5, 0, 2, 1, 0.16, 'g'), ...n(6).flatMap(i => box(-0.9 + i * 0.31, -0.38, 0.16, 0.17, 0.76, 0.62, i === 5 ? 'a' : 'b'))],
  worker: [...box(-0.62, -0.62, 0, 1.24, 1.24, 0.42, 'b'), ...cyl(0, 0, 0.42, 0.5, 0.24, 'g'), ...n(6).flatMap(i => cyl(Math.cos(i * 1.047) * 0.46, Math.sin(i * 1.047) * 0.46, 0.44, 0.12, 0.2, 'g')), ...cyl(0, 0, 0.66, 0.2, 0.34, 'a')],
  lock: [{ c: 'shackle', d: 'M-16 -26V-46A16 15 0 0 1 16 -46V-26' }, ...box(-0.58, -0.4, 0, 1.16, 0.8, 0.82, 'a'), onLeft(-0.1, 0.22, 0.2, 0.38, 0.4, 'vent')],
  doc: [...box(-0.65, -0.28, 0, 1.3, 0.56, 0.12, 'g'), ...box(-0.55, -0.08, 0.12, 1.1, 0.12, 1.3, 'b'), ...n(4).map(i => onLeft(-0.42, 1.12 - i * 0.24, i === 0 ? 0.5 : 0.84, 0.09, 0.04, i === 0 ? 'lamp go' : 'vent'))],
  node: [...box(-0.62, -0.6, 0, 1.24, 1.2, 1.75, 'g'), ...n(4).flatMap(i => [onLeft(-0.5, 0.16 + i * 0.4, 1, 0.28, 0.6, 'slot'), onLeft(-0.42, 0.24 + i * 0.4, 0.12, 0.12, 0.6, 'lamp ok'), onRight(-0.48, 0.16 + i * 0.4, 0.96, 0.28, 0.62, 'slotr')])],
  pod: [...cyl(0, 0, 0, 0.66, 0.14, 'g'), ...cyl(0, 0, 0.14, 0.56, 0.74, 'b'), ...cyl(0, 0, 0.88, 0.56, 0.14, 'g'), ...cyl(0, 0, 1.02, 0.24, 0.1, 'a')],
  lb: [...box(-0.6, -0.6, 0, 1.2, 1.2, 0.3, 'g'), ...cyl(0, 0, 0.3, 0.2, 0.5, 'b'), ...box(-0.85, -0.13, 0.8, 1.7, 0.26, 0.18, 'b'), ...box(-0.13, -0.85, 0.8, 0.26, 1.7, 0.18, 'b'), ...cyl(0, 0, 0.98, 0.24, 0.14, 'a')],
  flag: [...box(-0.75, -0.55, 0, 1.5, 1.1, 0.5, 'b'), ...n(3).flatMap(i => cyl(-0.45 + i * 0.45, 0.2, 0.5, 0.15, 0.12, i === 1 ? 'a' : 'g')), ...box(-0.6, -0.45, 0.5, 1.2, 0.2, 0.55, 'g'), onLeft(-0.5, 0.62, 1, 0.34, -0.25, 'glass'), onLeft(-0.4, 0.72, 0.34, 0.12, -0.24, 'lamp ok')],
  clock: [...cyl(0, 0, 0, 0.74, 0.22, 'g'), ...cyl(0, 0, 0.22, 0.64, 0.06, 'b'), { c: 'hand', d: 'M0 -9V-19M0 -9L15 -4' }],
  bin: [...box(-0.55, -0.55, 0, 1.1, 1.1, 0.95, 'g'), onTop(-0.42, -0.42, 0.84, 0.84, 0.95, 'hole'), onLeft(-0.3, 0.4, 0.6, 0.3, 0.55, 'a t')],
  table: [
    ...board(1.56), pane(-0.78, 1.14, 1.56, 0.28, 'hole'),
    ...n(4).flatMap(i => [pane(-0.74, 0.16 + i * 0.25, 0.3, 0.17, i === 2 ? 'lamp go' : 'vent'), pane(-0.38, 0.16 + i * 0.25, 0.5, 0.17, 'vent'), pane(0.18, 0.16 + i * 0.25, 0.54, 0.17, 'vent')]),
  ],
  index: [
    ...board(1.76), pane(-0.02, 0.95, 0.04, 0.12, 'hole'), pane(-0.46, 0.93, 0.46, 0.04, 'hole'), pane(0, 0.93, 0.46, 0.04, 'lamp go'), pane(-0.46, 0.84, 0.04, 0.1, 'hole'), pane(0.42, 0.84, 0.04, 0.1, 'lamp go'),
    pane(-0.2, 1.06, 0.4, 0.24, 'lamp go'), pane(-0.64, 0.62, 0.4, 0.24, 'vent'), pane(0.24, 0.62, 0.4, 0.24, 'lamp go'),
    ...[-0.64, 0.24].flatMap((x, i) => [pane(x + 0.18, 0.5, 0.04, 0.12, i ? 'lamp go' : 'hole'), pane(x - 0.02, 0.48, 0.44, 0.04, 'hole')]),
    ...n(4).map(i => pane(-0.8 + i * 0.42, 0.2, 0.34, 0.24, i === 2 ? 'lamp go' : 'vent')),
  ],
  ext: [
    ...box(-0.78, -0.78, 0, 1.56, 1.56, 0.1, 'x'), ...box(-0.55, -0.55, 0.1, 1.1, 1.1, 0.9, 'x'), onLeft(-0.36, 0.3, 0.72, 0.5, 0.55, 'slot'), onRight(-0.36, 0.3, 0.72, 0.5, 0.55, 'slotr'),
    ...cyl(0, 0, 1, 0.1, 0.42, 'g'), ...cyl(0, 0, 1.42, 0.2, 0.1, 'a'),
  ],
  session: [
    ...box(-0.72, -0.3, 0, 1.44, 0.6, 0.14, 'g'), ...box(-0.66, -0.12, 0.14, 1.32, 0.24, 0.98, 'g'), onLeft(-0.56, 0.24, 1.12, 0.78, 0.12, 'glass'),
    onLeft(-0.46, 0.78, 0.12, 0.12, 0.13, 'lamp go'), onLeft(-0.26, 0.8, 0.66, 0.08, 0.13, 'vent'), onLeft(-0.46, 0.58, 0.12, 0.12, 0.13, 'lamp go'), onLeft(-0.26, 0.6, 0.42, 0.08, 0.13, 'vent'), onLeft(-0.46, 0.38, 0.16, 0.12, 0.13, 'lamp ok'),
  ],
  page: [
    ...board(1.5), pane(-0.75, 1.18, 1.5, 0.24, 'hole'), ...n(3).map(i => pane(-0.66 + i * 0.16, 1.25, 0.1, 0.1, i ? 'vent' : 'lamp go')),
    pane(-0.64, 0.78, 1.28, 0.28, 'face'), pane(-0.64, 0.24, 0.58, 0.42, 'vent'), pane(0.06, 0.44, 0.58, 0.22, 'vent'), pane(0.06, 0.24, 0.4, 0.14, 'lamp go'),
  ],
  signal: [...cyl(0, 0, 0, 0.6, 0.14, 'g'), ...cyl(0, 0, 0.14, 0.16, 0.5, 'b'), ...cyl(0, 0, 0.64, 0.4, 0.14, 'g'), ...cyl(0, 0, 0.78, 0.34, 0.3, 'a'), ...cyl(0, 0, 1.08, 0.16, 0.1, 'b')],
  person: [...cyl(0, 0, 0, 0.5, 0.12, 'g'), ...cyl(0, 0, 0.12, 0.34, 0.78, 'b'), ...cyl(0, 0, 0.9, 0.14, 0.12, 'g'), { c: 'a t', d: 'M-13 -46A13 13 0 1 1 13 -46A13 13 0 1 1 -13 -46Z' }],
};
/** What each part means, for the key under the bench. */
export const NAMES: Record<Kind, string> = {
  client: 'Device or client program',
  svc: 'Service',
  db: 'Database',
  cache: 'Memory or cache',
  queue: 'Queue',
  log: 'Log, read in order',
  worker: 'Worker',
  lock: 'Lock or guard',
  doc: 'File, code or record',
  node: 'Server',
  pod: 'Pod',
  lb: 'Router or balancer',
  flag: 'Rule or setting',
  clock: 'Clock',
  bin: 'Discarded',
  table: 'Table',
  index: 'Index',
  ext: 'System someone else owns',
  session: 'Session or query',
  page: 'Screen or component',
  signal: 'Signal',
  person: 'Person',
};
export const PARCEL: Shape[] = box(-0.31, -0.31, 0.1, 0.62, 0.62, 0.56, 'p');
