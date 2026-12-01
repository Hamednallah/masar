import * as angular from './load/angular';
import * as jpa from './load/jpa';
import * as db from './load/db';
import * as redis from './load/redis';
import * as msg from './load/msg';
import * as micro from './load/micro';
import * as design from './load/design';
import * as node from './load/node';
import * as k8s from './load/k8s';
import * as cloud from './load/cloud';

const MODULES = [angular, jpa, db, redis, msg, micro, design, node, k8s, cloud];
const ALL = [...new Map(MODULES.flatMap(m => m.lessons).map(l => [l.id, l])).values()];
/** A full lesson replaces the short one it grew from. */
export const LESSONS = ALL.filter(l => !ALL.some(x => x.id === `${l.id}-deep`));
export const LESSON = new Map(LESSONS.map(l => [l.id, l]));
export const PACKS = MODULES.map(m => m.pack);
export const PACK = new Map(PACKS.map(p => [p.path, p]));
