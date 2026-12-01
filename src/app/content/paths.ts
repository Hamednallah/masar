import { Lesson, Pack } from '../core/model';
import { DB } from './deep-db';
import { PACK_DB } from './packs/db';
import { REDIS_MORE } from './deep-redis';
import { PACK_REDIS } from './packs/redis';
import { MSG } from './deep-msg';
import { PACK_MSG } from './packs/msg';
import { MICRO } from './deep-micro';
import { PACK_MICRO } from './packs/micro';
import { DESIGN } from './deep-design';
import { PACK_DESIGN } from './packs/design';
import { NODE } from './deep-node';
import { PACK_NODE } from './packs/node';
import { K8S } from './deep-k8s';
import { PACK_K8S } from './packs/k8s';
import { CLOUD } from './deep-cloud';
import { PACK_CLOUD } from './packs/cloud';
import { PACK_ANGULAR } from './packs/angular';
import { PACK_JPA } from './packs/jpa';
import { ANGULAR } from './angular';
import { NG_BUILD } from './angular-build';
import { NG_START } from './angular-start';
import { DATA } from './data';
import { JPA } from './jpa';
import { MESSAGING } from './messaging';
import { PLATFORM } from './platform';
import { REDIS } from './redis';
import { SYSTEMS } from './systems';
import { WEB } from './web';

const ALL: Lesson[] = [...ANGULAR, ...NG_START, ...NG_BUILD, ...JPA, ...DATA, ...REDIS, ...MESSAGING, ...SYSTEMS, ...PLATFORM, ...WEB, ...DB, ...REDIS_MORE, ...MSG, ...MICRO, ...DESIGN, ...NODE, ...K8S, ...CLOUD];
/** A full lesson replaces the short one it grew from. */
export const LESSONS = ALL.filter(l => !ALL.some(x => x.id === `${l.id}-deep`));
export const LESSON = new Map(LESSONS.map(l => [l.id, l]));
export const PACKS: Pack[] = [PACK_ANGULAR, PACK_JPA, PACK_DB, PACK_REDIS, PACK_MSG, PACK_MICRO, PACK_DESIGN, PACK_NODE, PACK_K8S, PACK_CLOUD];
export const PACK = new Map(PACKS.map(p => [p.path, p]));

export interface Stop { name: string; id?: string }
export interface Level { name: string; stops: Stop[] }
export interface Path { id: string; name: string; goal: string; levels: Level[] }

/** An id without a lesson yet is a planned stop. */
const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const s = (name: string, id = slug(name)): Stop => ({ name, id: [`${id}-deep`, id].find(x => LESSON.has(x)) });
const level = (name: string, ...stops: (Stop | string)[]): Level => ({ name, stops: stops.map(x => (typeof x === 'string' ? s(x) : x)) });

/** A stop with an id has a lesson. The others are the plan. */
export const PATHS: Path[] = [
  { id: 'angular', name: 'Angular', goal: 'From zero to shipping a real app', levels: [
    level('Start', s('Your first component', 'ng-component'), s('The TypeScript you need', 'ng-typescript'), s('Templates and control flow', 'ng-templates'), s('Inputs, outputs and model', 'ng-inputs'), s('Signals, computed, effect', 'angular'), s('Styling and layout', 'ng-styles')),
    level('Build', s('Services and injection', 'ng-services'), s('Routing and parameters', 'ng-routing'), s('HttpClient and observables', 'ng-http'), s('httpResource', 'ng-resource'), s('Signal Forms', 'ng-forms'), s('Validation and errors', 'ng-validation'), s('Interceptors and login', 'ng-login'), s('Guards and lazy routes', 'ng-guards')),
    level('Strong', 'RxJS you really use', 'State in a larger app', 'Change detection inside', 'Performance and @defer', 'Testing components', 'Arabic, RTL and accessibility', 'Build and deploy', 'Migrating old Angular'),
  ] },
  { id: 'jpa', name: 'JPA and Hibernate', goal: 'Predict every query before it runs', levels: [
    level('Start', s('Entities and the persistence context', 'jpa-context'), s('Entity states and flush', 'jpa-states'), s('Mapping relations', 'jpa-mapping')),
    level('Build', s('N+1', 'n-plus-one'), s('Fetch plans and projections', 'jpa-fetch'), s('@Transactional and its traps', 'jpa-tx'), s('Optimistic and pessimistic locks', 'jpa-locks')),
    level('Strong', s('Batching and bulk writes', 'jpa-batch'), s('Second-level cache', 'jpa-cache'), s('Reading Hibernate SQL and statistics', 'jpa-stats')),
  ] },
  { id: 'db', name: 'Databases', goal: 'Design it, tune it, defend it', levels: [
    level('Start', 'Modelling and normal forms', 'Keys and constraints', 'Migrations without downtime'),
    level('Build', s('Indexes and EXPLAIN', 'indexes'), 'Composite, covering and partial indexes', 'Joins and how they run', 'Pagination at size', s('Isolation and write skew', 'isolation'), 'Deadlocks and lock waits', s('SQL or NoSQL', 'sql-nosql'), 'Modelling documents'),
    level('Strong', 'MVCC and vacuum', 'WAL and durability', 'Connection pools', 'Partitioning', 'Replication and lag', 'Sharding'),
  ] },
  { id: 'redis', name: 'Redis', goal: 'Fast without being wrong', levels: [
    level('Start', 'Data types and what they cost', s('Cache-aside', 'redis')),
    level('Build', 'Write-through and write-behind', 'Rate limiting', 'Locks and fencing', 'Pub/sub and streams'),
    level('Strong', 'Persistence: RDB and AOF', 'Replication and Sentinel', 'Cluster and hot keys'),
  ] },
  { id: 'msg', name: 'Messaging', goal: 'Never lose an event, never act twice', levels: [
    level('Start', s('Kafka or RabbitMQ', 'kafka-rabbit'), 'Exchanges and routing', 'Topics, partitions, groups'),
    level('Build', 'Acks, prefetch and dead letters', 'Offsets and delivery semantics', 'Ordering and keys', s('Outbox and inbox', 'outbox'), 'Retries and poison messages'),
    level('Strong', 'Kafka replication and ISR', 'Rebalancing', 'Quorum queues and streams', 'Schemas that change'),
  ] },
  { id: 'micro', name: 'Microservices', goal: 'Know when, and when not', levels: [
    level('Start', 'Monolith first', 'Finding boundaries', 'Data ownership'),
    level('Build', 'Timeouts, retries, breakers', 'API gateway', 'Service discovery', s('Sagas', 'saga'), 'Contracts and versions'),
    level('Strong', 'Tracing a request', 'Idempotency everywhere', 'Splitting a live monolith'),
  ] },
  { id: 'design', name: 'System design', goal: 'Walk into any 45 minutes with a plan', levels: [
    level('Start', s('The 45-minute method', 'design-method'), 'Estimation', 'API design', 'Load balancing'),
    level('Build', s('CAP and PACELC', 'cap'), 'Caching layers', 'Replication choices', 'Consistent hashing', 'Rate limiter', 'Unique ids', 'Consensus, lightly'),
    level('Strong', 'Design: URL shortener', 'Design: notifications', 'Design: ride booking', 'Design: payments ledger', 'Design: chat'),
  ] },
  { id: 'node', name: 'Node, Express, NestJS', goal: 'A second backend you can defend', levels: [
    level('Start', 'The event loop', 'Async without surprises', 'TypeScript for backends'),
    level('Build', s('Express 5', 'express'), 'Middleware and errors', s('NestJS request road', 'nest'), 'Modules and injection', 'Validation and pipes', 'Guards and JWT', 'Database access'),
    level('Strong', 'Streams and backpressure', 'Testing Nest', 'Profiling Node'),
  ] },
  { id: 'k8s', name: 'Kubernetes', goal: 'Ship without dropping a request', levels: [
    level('Start', 'Containers and images', 'Pods, deployments, services'),
    level('Build', s('Rollouts and probes', 'k8s'), 'Config and secrets', 'Requests, limits, HPA', 'Ingress and Gateway API'),
    level('Strong', 'Scheduling', 'Network policies', 'Debugging a sick pod'),
  ] },
  { id: 'cloud', name: 'Cloud architecture', goal: 'From your first server to a design you can defend', levels: [
    level('Start', 'What the cloud is', 'Regions, zones and the bill', 'Your first server', 'Servers, containers, functions', 'Object, block and file storage', 'Networks and subnets', 'Who may do what: IAM'),
    level('Build', 'Deploy a Spring Boot app', 'Managed databases', 'Load balancers and TLS', 'DNS and CDN', 'Queues and events', 'Secrets and configuration', 'Logs, metrics, alarms', s('Survive one zone', 'cloud')),
    level('Strong', 'Infrastructure as code', 'Scaling under load', 'Backups and recovery', 'Cost and trade-offs', 'Design: a small product on AWS'),
  ] },
];
export const ORDER = PATHS.flatMap(p => p.levels.flatMap(l => l.stops.flatMap(x => (x.id ? [x.id] : []))));
export const PATH_OF = new Map(PATHS.flatMap(p => p.levels.flatMap(l => l.stops.flatMap(x => (x.id ? [[x.id, p] as const] : [])))));
export const PLANNED = PATHS.reduce((n, p) => n + p.levels.reduce((k, l) => k + l.stops.length, 0), 0);
