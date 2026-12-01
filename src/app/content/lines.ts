import { Lesson, LineId } from '../core/model';
import { DATA } from './data';
import { MESSAGING } from './messaging';
import { PLATFORM } from './platform';
import { SYSTEMS } from './systems';
import { WEB } from './web';

export const LESSONS: Lesson[] = [...DATA, ...MESSAGING, ...SYSTEMS, ...PLATFORM, ...WEB];
export const LESSON = new Map(LESSONS.map(l => [l.id, l]));

/** Study order. Angular first because the project starts in week one. */
export const ORDER = ['angular', 'n-plus-one', 'indexes', 'isolation', 'sql-nosql', 'redis', 'kafka-rabbit', 'outbox', 'saga', 'cap', 'design-method', 'express', 'nest', 'k8s', 'cloud'];

export interface Stop { id: string; label: string; x: number; y: number; open: boolean }
export interface Line { id: LineId; name: string; path: string; stops: Stop[] }

const HUB = { x: 900, y: 270 };
const open = (ids: string[], xs: number[], y: number): Stop[] =>
  ids.map((id, i) => ({ id, label: LESSON.get(id)!.station, x: xs[i], y, open: true }));

export const LINES: Line[] = [
  { id: 'data', name: 'Data', path: 'M60 60H725L900 235', stops: open(['n-plus-one', 'indexes', 'isolation', 'sql-nosql', 'redis'], [60, 200, 340, 490, 640], 60) },
  { id: 'msg', name: 'Messaging', path: 'M180 165H780L860 245H900', stops: open(['kafka-rabbit', 'outbox', 'saga'], [180, 400, 620], 165) },
  { id: 'sys', name: 'System design', path: 'M300 270H900', stops: open(['cap', 'design-method'], [300, 580], 270) },
  { id: 'web', name: 'Web', path: 'M180 375H780L860 295H900', stops: open(['angular', 'express', 'nest'], [180, 400, 620], 375) },
  { id: 'plat', name: 'Platform', path: 'M340 480H725L900 305', stops: open(['k8s', 'cloud'], [340, 580], 480) },
  {
    id: 'store', name: 'Go and storage', path: 'M900 330V520',
    stops: ['Go', 'Networking', 'Storage engines'].map((label, i) => ({ id: label, label, x: HUB.x, y: 390 + i * 65, open: false })),
  },
];
export const HUB_POINT = HUB;
