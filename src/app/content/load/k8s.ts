import { PLATFORM } from '../platform';
import { K8S } from '../deep-k8s';
export { PACK_K8S as pack } from '../packs/k8s';

export const lessons = [...PLATFORM, ...K8S];
