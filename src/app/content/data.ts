import { Lesson } from '../core/model';

export const DATA: Lesson[] = [
  {
    id: 'n-plus-one', station: 'N+1', title: 'The N+1 query', minutes: 6,
    hook: 'One page, twenty-one queries. See where the extra twenty come from.',
    nodes: [
      { id: 'app', kind: 'svc', x: 95, y: 225, label: 'OrderService' },
      { id: 'ctx', kind: 'doc', x: 300, y: 95, label: 'Persistence context' },
      { id: 'db', kind: 'db', x: 505, y: 225, label: 'PostgreSQL' },
    ],
    edges: [['app', 'ctx'], ['app', 'db']],
    steps: [
      { title: 'One query looks innocent', say: 'You load 20 orders with one SELECT. Each order has a lazy customer, so Hibernate stores a proxy instead of the row.', on: ['app', 'db'], flows: [{ path: ['app', 'db'], label: 'SELECT orders' }, { path: ['db', 'app'], label: '20 rows', tone: 'ok', at: 1.1 }], meters: [{ label: 'Queries', value: '1', pct: 5 }] },
      { title: 'The loop asks twenty more times', say: 'The code reads order.customer.name inside a loop. Every proxy wakes up and sends its own SELECT. That is the N in N+1.', hot: ['db'], flows: [0, 1, 2, 3, 4].map(i => ({ path: ['app', 'db'], label: i === 2 ? 'customer ?' : undefined, tone: 'bad' as const, at: i * 0.28, dur: 0.8 })), meters: [{ label: 'Queries', value: '21', pct: 100, bad: true }] },
      { title: 'Say what you need up front', say: 'JOIN FETCH, an entity graph or a DTO projection brings the customer in the same SELECT. Choose per use case; leave the mapping lazy.', hot: ['app'], flows: [{ path: ['app', 'db'], label: 'JOIN FETCH' }, { path: ['db', 'app'], label: 'orders + customers', tone: 'ok', at: 1.1 }], meters: [{ label: 'Queries', value: '1', pct: 5 }] },
      { title: 'Two lists are a different trap', say: 'Joining two collections multiplies rows, and two bags throw MultipleBagFetchException. Join one list and load the other in batches.', hot: ['ctx'], tags: { db: '20 x 5 x 8' }, flows: [{ path: ['db', 'app'], label: '800 rows', tone: 'bad' }], meters: [{ label: 'Rows sent for 20 orders', value: '800', pct: 100, bad: true }] },
      { title: 'Lock it with a test', say: 'Count statements in an integration test and assert the number. A review can miss N+1; a failing test cannot.', hot: ['app'], tags: { app: 'expect 1' }, flows: [{ path: ['app', 'db'], label: '1 statement', tone: 'ok' }], meters: [{ label: 'Queries', value: '1 of 1', pct: 5 }] },
    ],
    quiz: [{ q: 'Why not mark every association EAGER to stop N+1?', options: ['EAGER is deprecated', 'It loads data that most use cases never read', 'EAGER disables the first-level cache'], answer: 1, why: 'EAGER moves the decision to the mapping, so every query pays for it, and JPQL can still fire extra selects.' }],
    cards: [
      { id: 'c1', q: 'What causes N+1?', a: 'Lazy associations read in a loop: one query for the parents, then one per parent.' },
      { id: 'c2', q: 'Name three fixes for N+1.', a: 'JOIN FETCH, an entity graph, or a DTO projection. Batch fetching for the second collection.' },
      { id: 'c3', q: 'What happens if you join fetch two bags?', a: 'Hibernate throws MultipleBagFetchException; with sets you get a row product instead.' },
    ],
    sources: [{ label: 'Hibernate ORM user guide, fetching', url: 'https://docs.hibernate.org/orm/current/userguide/html_single/#fetching' }],
  },
  {
    id: 'indexes', station: 'Indexes', title: 'Indexes and EXPLAIN', minutes: 6,
    hook: 'The planner is not ignoring your index. It did the maths.',
    nodes: [
      { id: 'q', kind: 'client', x: 85, y: 225, label: 'Query' },
      { id: 'plan', kind: 'flag', x: 290, y: 95, label: 'Planner' },
      { id: 'idx', kind: 'lb', x: 290, y: 345, label: 'B-tree' },
      { id: 't', kind: 'db', x: 510, y: 225, label: 'Table' },
    ],
    edges: [['q', 'plan'], ['plan', 't'], ['q', 'idx'], ['idx', 't'], ['plan', 'idx']],
    steps: [
      { title: 'No index: read everything', say: 'Without an index PostgreSQL reads every page and throws most rows away. Fine for a small table, painful for a big one.', on: ['q', 'plan', 't'], hot: ['t'], flows: [{ path: ['q', 'plan', 't'], label: 'seq scan', tone: 'bad' }], meters: [{ label: 'Rows read', value: '1,000,000', pct: 100, bad: true }] },
      { title: 'A B-tree is a short walk', say: 'The index is sorted. A few hops lead to the matching keys, and each key points to its row in the table.', on: ['q', 'idx', 't', 'plan'], hot: ['idx'], flows: [{ path: ['q', 'plan', 'idx', 't'], label: 'index scan', tone: 'ok' }], meters: [{ label: 'Rows read', value: '42', pct: 4 }] },
      { title: 'Column order matters', say: 'An index on (status, created_at) is best when status is fixed. Filtering only created_at skips the leading column and usually works poorly.', hot: ['idx'], tags: { idx: 'status, created_at' }, flows: [{ path: ['q', 'plan', 'idx'], label: 'status = ?', tone: 'ok' }] },
      { title: 'Too many matches', say: 'If a filter keeps half the table, jumping between index and table costs more than reading straight through. The planner picks the cheaper road.', hot: ['plan'], flows: [{ path: ['q', 'plan', 't'], label: '50 % match' }], meters: [{ label: 'Selectivity', value: '50 %', pct: 50, bad: true }] },
      { title: 'Read the plan, not your hopes', say: 'EXPLAIN ANALYZE shows estimated and actual rows. A large gap means stale statistics. Every extra index also slows each write.', hot: ['plan'], tags: { plan: 'est 10, real 90k' }, flows: [{ path: ['plan', 't'], label: 'ANALYZE', tone: 'copy' }] },
    ],
    quiz: [{ q: 'Estimated rows 10, actual rows 90,000. What do you check first?', options: ['Add more RAM', 'Table statistics', 'Switch to a hash index'], answer: 1, why: 'The planner chose a plan for 10 rows. Refresh or improve the statistics before touching anything else.' }],
    cards: [
      { id: 'c1', q: 'Why might PostgreSQL ignore an index?', a: 'The filter matches too many rows, so a sequential scan is cheaper.' },
      { id: 'c2', q: 'What does EXPLAIN ANALYZE add to EXPLAIN?', a: 'It runs the query and shows actual rows and time beside the estimates.' },
      { id: 'c3', q: 'What is the price of an index?', a: 'Disk space and slower inserts, updates and deletes.' },
    ],
    sources: [{ label: 'PostgreSQL, using EXPLAIN', url: 'https://www.postgresql.org/docs/current/using-explain.html' }, { label: 'PostgreSQL, multicolumn indexes', url: 'https://www.postgresql.org/docs/current/indexes-multicolumn.html' }],
  },
  {
    id: 'isolation', station: 'Isolation', title: 'Isolation and write skew', minutes: 7,
    hook: 'Two correct transactions, one broken rule.',
    nodes: [
      { id: 'a', kind: 'client', x: 95, y: 100, label: 'Doctor A' },
      { id: 'b', kind: 'client', x: 95, y: 340, label: 'Doctor B' },
      { id: 'db', kind: 'db', x: 480, y: 220, label: 'On-call table' },
    ],
    edges: [['a', 'db'], ['b', 'db']],
    steps: [
      { title: 'The rule', say: 'At least one doctor must stay on call. Two are on call now. Each wants to leave and checks the rule first.', tags: { db: '2 on call' }, flows: [{ path: ['a', 'db'], label: 'how many?' }, { path: ['b', 'db'], label: 'how many?', at: 0.2 }] },
      { title: 'READ COMMITTED is the default', say: 'Each statement sees what was committed when it started. PostgreSQL never shows uncommitted data, even at READ UNCOMMITTED.', hot: ['db'], tags: { db: 'default' }, flows: [{ path: ['db', 'a'], label: 'committed only', tone: 'ok' }] },
      { title: 'REPEATABLE READ is a snapshot', say: 'The whole transaction sees one moment in time. In PostgreSQL this also removes phantoms. It does not remove write skew.', hot: ['a', 'b'], flows: [{ path: ['db', 'a'], label: 'snapshot', tone: 'copy' }, { path: ['db', 'b'], label: 'snapshot', tone: 'copy', at: 0.2 }] },
      { title: 'Write skew', say: 'Both snapshots say two. Both doctors leave. They updated different rows, so nothing conflicted, and nobody is on call.', hot: ['db'], tags: { db: '0 on call' }, flows: [{ path: ['a', 'db'], label: 'leave', tone: 'bad' }, { path: ['b', 'db'], label: 'leave', tone: 'bad', at: 0.2 }] },
      { title: 'SERIALIZABLE, with a retry', say: 'PostgreSQL tracks the dangerous reads and fails one transaction with SQLSTATE 40001. Your code must retry it. Cost: retries, not deadlocks.', down: ['b'], tags: { db: '1 on call', b: '40001' }, flows: [{ path: ['a', 'db'], label: 'leave', tone: 'ok' }, { path: ['db', 'b'], label: 'retry', tone: 'bad', at: 1.1 }] },
    ],
    quiz: [{ q: 'Does REPEATABLE READ in PostgreSQL allow phantom reads?', options: ['Yes', 'No', 'Only on indexed columns'], answer: 1, why: 'The SQL standard permits them at this level; the PostgreSQL implementation does not. Write skew is what remains.' }],
    cards: [
      { id: 'c1', q: 'Default isolation level in PostgreSQL?', a: 'READ COMMITTED.' },
      { id: 'c2', q: 'What is write skew?', a: 'Two transactions read the same data, write different rows, and together break a rule.' },
      { id: 'c3', q: 'What must the caller do at SERIALIZABLE?', a: 'Retry on SQLSTATE 40001.' },
    ],
    sources: [{ label: 'PostgreSQL, transaction isolation', url: 'https://www.postgresql.org/docs/current/transaction-iso.html' }],
  },
  {
    id: 'sql-nosql', station: 'SQL or NoSQL', title: 'SQL or NoSQL', minutes: 5,
    hook: 'Start from the questions you ask the data, not from the database.',
    nodes: [
      { id: 'app', kind: 'svc', x: 95, y: 225, label: 'Service' },
      { id: 'pg', kind: 'db', x: 480, y: 100, label: 'Relational' },
      { id: 'mg', kind: 'doc', x: 480, y: 340, label: 'Document' },
    ],
    edges: [['app', 'pg'], ['app', 'mg']],
    steps: [
      { title: 'List the questions first', say: 'Which reads and writes happen most, and what must never be wrong? The answers choose the model. Fashion does not.', on: ['app'], hot: ['app'], tags: { app: 'access patterns' } },
      { title: 'Relational: rules in the database', say: 'Bookings, money, stock. Constraints, joins and transactions keep the data true even when application code has a bug.', on: ['app', 'pg'], hot: ['pg'], flows: [{ path: ['app', 'pg'], label: 'transaction', tone: 'ok' }], tags: { pg: 'FK, UNIQUE, CHECK' } },
      { title: 'Document: one thing read whole', say: 'An audit entry or a product page is read and written together. Storing it as one document removes the joins.', on: ['app', 'mg'], hot: ['mg'], flows: [{ path: ['app', 'mg'], label: 'one document', tone: 'ok' }] },
      { title: 'Embed or reference', say: 'Embed what is small and read together. Reference what grows without limit or is shared. A MongoDB document stops at 16 MB.', on: ['app', 'mg'], hot: ['mg'], fill: { mg: 8 }, tags: { mg: 'unbounded array' }, flows: [{ path: ['app', 'mg'], label: 'push', tone: 'bad' }] },
      { title: 'Two stores, one new problem', say: 'Using both is fine, but a write to each can half-fail. Commit to one, then move the change to the other through an outbox.', hot: ['app'], flows: [{ path: ['app', 'pg'], label: 'commit', tone: 'ok' }, { path: ['app', 'mg'], label: 'copy later', tone: 'copy', at: 1.1 }] },
    ],
    quiz: [{ q: 'Where would you store customer balances?', options: ['Relational, with constraints', 'A document per customer', 'In the cache'], answer: 0, why: 'Money needs transactions and constraints. The database should make a bad state impossible.' }],
    cards: [
      { id: 'c1', q: 'When do you embed in a document model?', a: 'When the data is small, bounded and read together with its parent.' },
      { id: 'c2', q: 'What decides SQL versus NoSQL?', a: 'Access patterns and the invariants that must hold.' },
    ],
    sources: [{ label: 'MongoDB, data modeling', url: 'https://www.mongodb.com/docs/manual/data-modeling/' }, { label: 'MongoDB limits', url: 'https://www.mongodb.com/docs/manual/reference/limits/' }],
  },
];
