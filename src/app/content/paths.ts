import { CATALOG } from './catalog';

export const BY_ID = new Map(CATALOG.map(r => [r.id, r]));

/** The slug names the lesson for the catalog generator. The id is set once the catalog has that lesson. */
export interface Stop { name: string; slug: string; id?: string }
export interface Level { name: string; stops: Stop[] }
export interface Path { id: string; name: string; goal: string; levels: Level[]; /** Left out of the plan: next lesson, progress and the finished count. */ optional?: true }

/** An id without a lesson yet is a planned stop. */
const slugOf = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const s = (name: string, slug = slugOf(name)): Stop => ({ name, slug, id: [`${slug}-deep`, slug].find(x => BY_ID.has(x)) });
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
  { id: 'security', name: 'Web security: OWASP and ASVS', goal: 'Ship code that passes a security review', levels: [
    level('Start', s('The OWASP Top 10 today', 'sec-top10'), s('ASVS levels and how to use them', 'sec-asvs'), s('Broken access control and IDOR', 'sec-access'), s('Injection and parameterized queries', 'sec-injection')),
    level('Build', s('Authentication and sessions', 'sec-auth'), s('JWT done right', 'sec-jwt'), s('Passwords, secrets and keys', 'sec-secrets'), s('Validation and output encoding', 'sec-validation'), s('CSRF, CORS and security headers', 'sec-headers'), s('SSRF and outbound calls', 'sec-ssrf')),
    level('Strong', s('Logging without leaking', 'sec-logging'), s('Dependencies and the supply chain', 'sec-supply-chain'), s('Rate limits and abuse', 'sec-abuse'), s('Testing security: SAST, DAST, ZAP', 'sec-testing')),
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
  { id: 'java', name: 'Java', goal: 'Know what the JVM does with your code', optional: true, levels: [
    level('Lower mid', s('Records, enums and sealed types', 'java-records'), s('Equality, hashCode and ordering', 'java-equality'), s('Generics and wildcards', 'java-generics'), s('Collections and what they cost', 'java-collections'), s('Streams and Optional', 'java-streams'), s('Exceptions that help', 'java-exceptions'), s('Dates, money and text', 'java-values')),
    level('Mid', s('Pattern matching', 'java-patterns'), s('Inside HashMap', 'java-hashmap'), s('Threads and executors', 'java-executors'), s('Locks, volatile, happens-before', 'java-memory-model'), s('CompletableFuture', 'java-futures'), s('Files, channels and HTTP', 'java-io'), s('Tests with JUnit and Testcontainers', 'java-testing')),
    level('Advanced', s('Virtual threads', 'java-virtual-threads'), s('Memory and garbage collection', 'java-gc'), s('JIT and warm-up', 'java-jit'), s('Class loading and modules', 'java-classloading'), s('Profiling with JFR', 'java-jfr'), s('Finding concurrency bugs', 'java-races')),
  ] },
  { id: 'spring', name: 'Spring Boot', goal: 'Explain every annotation you use', optional: true, levels: [
    level('Lower mid', s('The container and beans', 'spring-container'), s('Configuration and profiles', 'spring-config'), s('Auto-configuration', 'spring-autoconfig'), s('The request road in Spring MVC', 'spring-mvc'), s('Validation and ProblemDetail', 'spring-errors'), s('Calling other services', 'spring-clients'), s('Testing slices', 'spring-testing')),
    level('Mid', s('Proxies and AOP', 'spring-aop'), s('Transactions across layers', 'spring-tx'), s('The security filter chain', 'spring-security'), s('JWT resource server', 'spring-jwt'), s('Caching', 'spring-caching'), s('Events, async and scheduling', 'spring-async'), s('Actuator and Micrometer', 'spring-actuator')),
    level('Advanced', s('Writing a starter', 'spring-starter'), s('Modulith and module boundaries', 'spring-modulith'), s('Resilience and timeouts', 'spring-resilience'), s('Virtual threads in Boot', 'spring-virtual-threads'), s('Observability with traces', 'spring-tracing'), s('AOT and native images', 'spring-native'), s('Upgrading a major version', 'spring-upgrade')),
  ] },
  { id: 'js', name: 'JavaScript', goal: 'Predict what the engine does next', optional: true, levels: [
    level('Lower mid', s('Values, types and coercion', 'js-values'), s('Scope and closures', 'js-closures'), s('this and prototypes', 'js-this'), s('Arrays, objects and copying', 'js-copying'), s('Modules', 'js-modules'), s('Promises and async/await', 'js-promises'), s('Errors', 'js-errors')),
    level('Mid', s('The event loop in the browser', 'js-event-loop'), s('Iterators and generators', 'js-iterators'), s('Cancelling async work', 'js-cancel'), s('Map, Set and WeakMap', 'js-maps'), s('Numbers, dates and money', 'js-numbers'), s('Events and the DOM', 'js-dom'), s('Testing JavaScript', 'js-testing')),
    level('Advanced', s('Memory and leaks', 'js-memory'), s('Workers', 'js-workers'), s('How engines optimise', 'js-engines'), s('Proxy and Reflect', 'js-proxy'), s('Security in the browser', 'js-security'), s('Bundles and tree shaking', 'js-bundles')),
  ] },
  { id: 'ts', name: 'TypeScript', goal: 'Make wrong states impossible to write', optional: true, levels: [
    level('Lower mid', s('Structural typing', 'ts-structural'), s('Narrowing', 'ts-narrowing'), s('Unions and literals', 'ts-unions'), s('Functions and overloads', 'ts-functions'), s('Generics', 'ts-generics'), s('Utility types', 'ts-utility'), s('tsconfig and strict mode', 'ts-strict')),
    level('Mid', s('Discriminated unions', 'ts-discriminated'), s('Mapped types', 'ts-mapped'), s('Conditional types and infer', 'ts-conditional'), s('Template literal types', 'ts-template'), s('Validating data at runtime', 'ts-runtime'), s('Declaration files', 'ts-declarations'), s('Module resolution', 'ts-resolution')),
    level('Advanced', s('Variance', 'ts-variance'), s('Branded types', 'ts-branded'), s('Type-level limits and compile speed', 'ts-speed'), s('Decorators', 'ts-decorators'), s('Project references and monorepos', 'ts-references'), s('Migrating a JavaScript codebase', 'ts-migrating')),
  ] },
  { id: 'nodejs', name: 'Node.js in depth', goal: 'Run it in production and know why it is slow', optional: true, levels: [
    level('Lower mid', s('Modules and packages', 'nodejs-modules'), s('An HTTP server from scratch', 'nodejs-http'), s('Files, paths and buffers', 'nodejs-buffers'), s('Errors and process exit', 'nodejs-errors'), s('Configuration and secrets', 'nodejs-config')),
    level('Mid', s('Tests with node:test', 'nodejs-testing'), s('Worker threads and child processes', 'nodejs-workers'), s('Connection pools and timeouts', 'nodejs-pools'), s('AsyncLocalStorage and logging', 'nodejs-als'), s('Graceful shutdown', 'nodejs-shutdown'), s('Dependency safety', 'nodejs-deps')),
    level('Advanced', s('Memory leaks', 'nodejs-leaks'), s('libuv and the thread pool', 'nodejs-libuv'), s('Cluster and scaling', 'nodejs-cluster'), s('Diagnostics in production', 'nodejs-diagnostics'), s('fetch and HTTP internals', 'nodejs-fetch')),
  ] },
];
const idsOf = (ps: Path[]) => ps.flatMap(p => p.levels.flatMap(l => l.stops.flatMap(x => (x.id ? [x.id] : []))));
/** Core paths come first in PATHS, so the first unfinished lesson in ORDER is a core one while any is open. */
export const ORDER = idsOf(PATHS);
export const CORE_ORDER = idsOf(PATHS.filter(p => !p.optional));
export const PATH_OF = new Map(PATHS.flatMap(p => p.levels.flatMap(l => l.stops.flatMap(x => (x.id ? [[x.id, p] as const] : [])))));
/** The plan counts core paths only. */
export const PLANNED = PATHS.filter(p => !p.optional).reduce((n, p) => n + p.levels.reduce((k, l) => k + l.stops.length, 0), 0);
