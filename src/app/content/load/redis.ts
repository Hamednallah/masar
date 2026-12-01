import { REDIS_MORE } from '../deep-redis';
import { REDIS_MORE_2 } from '../deep-redis-2';
import { REDIS_MORE_3 } from '../deep-redis-3';
import { REDIS } from '../redis';
export { PACK_REDIS as pack } from '../packs/redis';

export const lessons = [...REDIS_MORE, ...REDIS_MORE_2, ...REDIS_MORE_3, ...REDIS];
