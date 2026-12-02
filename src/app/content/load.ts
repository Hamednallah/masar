import type { Lesson, Pack } from '../core/model';

export type Loaded = { lessons: Lesson[]; pack: Pack };

const LOADERS: Record<string, () => Promise<Loaded>> = {
  angular: () => import('./load/angular'),
  jpa: () => import('./load/jpa'),
  db: () => import('./load/db'),
  security: () => import('./load/security'),
  redis: () => import('./load/redis'),
  msg: () => import('./load/msg'),
  micro: () => import('./load/micro'),
  design: () => import('./load/design'),
  node: () => import('./load/node'),
  k8s: () => import('./load/k8s'),
  cloud: () => import('./load/cloud'),
  java: () => import('./load/java'),
  spring: () => import('./load/spring'),
  js: () => import('./load/js'),
  ts: () => import('./load/ts'),
  nodejs: () => import('./load/nodejs'),
};

export const load = (pathId: string): Promise<Loaded> =>
  Object.hasOwn(LOADERS, pathId) ? LOADERS[pathId]() : Promise.reject(new Error(`unknown path ${pathId}`));
