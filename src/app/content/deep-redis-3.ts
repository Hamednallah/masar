import type { Flow, Lesson, Tone } from '../core/model';

const burst = (path: string[], n: number, tone: Tone, gap = 0.22, label?: string): Flow[] =>
  Array.from({ length: n }, (_, i) => ({
    path,
    tone,
    at: i * gap,
    dur: 0.9,
    label: i === Math.floor(n / 2) ? label : undefined,
  }));

export const REDIS_MORE_3: Lesson[] = [
  {
    id: 'pub-sub-and-streams', station: 'Pub/sub and streams', title: 'Pub/sub forgets, streams remember', minutes: 30,
    hook: 'Pub/sub is a loudspeaker. A stream is a log with a to-do list. Know which one you hold.',
    nodes: [
      { id: 'pub', kind: 'svc', x: 70, y: 230, label: 'Publisher' },
      { id: 'r', kind: 'cache', x: 290, y: 90, label: 'Redis' },
      { id: 'c1', kind: 'worker', x: 535, y: 160, label: 'Consumer 1' },
      { id: 'c2', kind: 'worker', x: 400, y: 365, label: 'Consumer 2' },
    ],
    edges: [['pub', 'r'], ['r', 'c1'], ['r', 'c2']],
    steps: [
      {
        title: 'Pub/sub: broadcast now',
        say: 'PUBLISH sends a message to every client subscribed right now. Redis stores nothing. Fan-out is fast and simple, and that is all it does.',
        on: ['pub', 'r', 'c1', 'c2'],
        flows: [{ path: ['pub', 'r', 'c1'], label: 'news', tone: 'ok' }, { path: ['pub', 'r', 'c2'], label: 'news', tone: 'ok', at: 0.2 }],
        code: `SUBSCRIBE news
PUBLISH news "price changed"`,
      },
      {
        title: 'At most once',
        say: 'If a subscriber is slow, disconnected or crashed, it misses the message for good. There is no retry and no history. Pub/sub delivers a message once, if at all.',
        on: ['pub', 'r', 'c1', 'c2'],
        flows: [{ path: ['pub', 'r', 'c1'], label: 'news', tone: 'ok' }],
        levers: [{ label: 'Consumer 2 disconnects', then: 'The message went to Consumer 1 only. When Consumer 2 comes back, there is nothing to read. Redis did not keep the message.', set: { down: ['c2'], cut: [['r', 'c2']], tags: { c2: 'missed it' }, flows: [{ path: ['pub', 'r', 'c1'], label: 'news', tone: 'ok' }, { path: ['pub', 'r'], label: 'news', tone: 'bad', at: 0.2 }] } }],
      },
      {
        title: 'Good use, bad use',
        say: 'Use it for signals you can afford to miss: cache invalidation, live updates, presence. Do not use it for orders or payments. Write the order to the database first, then publish a hint.',
        on: ['pub', 'r', 'c1'], tags: { r: 'hint only' },
        flows: [{ path: ['pub', 'r', 'c1'], label: 'order 1001 saved', tone: 'copy' }],
        inside: 'The Redis docs suggest this pattern: keep the durable record in the primary store, publish a notification so live consumers react at once, and on reconnect read the store, not the channel. In Cluster, sharded pub/sub (SPUBLISH) keeps messages inside one shard and lowers cluster traffic.',
      },
      {
        title: 'A stream is a log',
        say: 'XADD appends an entry. Redis gives it an id: milliseconds, a dash, a sequence number. Entries stay until you trim them, so a consumer can come later and read.',
        on: ['pub', 'r'], tags: { r: '3 entries' }, fill: { r: 3 },
        flows: [{ path: ['pub', 'r'], label: 'XADD orders *' }, { path: ['r', 'pub'], label: '1700000-0', tone: 'ok', at: 1 }],
        code: `XADD orders * id 1001 total 250
XLEN orders
XRANGE orders - + COUNT 10`,
        inside: 'An id looks like 1700000000000-0. The first part is the server time in milliseconds, the second breaks ties within one millisecond. Ids only grow within a stream. That is why you can say "read everything after id X" and get a stable order.',
      },
      {
        title: 'A consumer group shares the work',
        say: 'A group splits the stream among its consumers. Each entry goes to one consumer of the group. Another group gets its own copy of every entry.',
        on: ['r', 'c1', 'c2'], tags: { r: 'group billing' },
        flows: [{ path: ['r', 'c1'], label: 'entry 1', tone: 'ok' }, { path: ['r', 'c2'], label: 'entry 2', tone: 'ok', at: 0.4 }],
        code: `XGROUP CREATE orders billing $ MKSTREAM
XREADGROUP GROUP billing c1 COUNT 10 BLOCK 2000 STREAMS orders >`,
      },
      {
        title: 'Delivered is not done',
        say: 'A delivered entry goes into the group pending list. It stays there until the consumer sends XACK. If the consumer crashes, the entry stays pending. It is not lost, and nobody else gets it by itself.',
        on: ['r', 'c1', 'c2'], hot: ['r'], tags: { r: '1 pending' },
        flows: [{ path: ['r', 'c1'], label: 'entry 1', tone: 'copy' }, { path: ['c1', 'r'], label: 'XACK', tone: 'ok', at: 1.4 }],
        inside: 'The pending entries list holds, for each entry: its id, the consumer it went to, the time of the last delivery and a delivery count. XPENDING reads it. XACK removes the entry from this list. XACK does not delete the entry from the stream.',
        levers: [{ label: 'Consumer 1 crashes', then: 'Entry 1 stays pending under Consumer 1. Consumer 2 gets only new entries. Someone must claim the old one, or it waits forever.', set: { down: ['c1'], cut: [['r', 'c1']], tags: { r: '1 stuck pending', c1: 'crashed' }, flows: [{ path: ['r', 'c2'], label: 'entry 2 only', tone: 'ok' }] } }],
      },
      {
        title: 'Take over stuck entries',
        say: 'XAUTOCLAIM gives Consumer 2 every entry idle for at least 60 seconds. It processes them and sends XACK. The delivery count rises on each claim, so you can spot a poison entry.',
        on: ['r', 'c1', 'c2'], down: ['c1'], cut: [['r', 'c1']], tags: { r: '1 pending' },
        flows: [{ path: ['r', 'c2'], label: 'claimed', tone: 'copy' }, { path: ['c2', 'r'], label: 'XACK', tone: 'ok', at: 1.4 }],
        code: `XPENDING orders billing - + 10
XAUTOCLAIM orders billing c2 60000 0-0 COUNT 10
XACK orders billing 1700000000000-0`,
      },
      {
        title: 'At least once, so repeat safely',
        say: 'A consumer may finish the work and crash before XACK. Then the entry comes again. Make the handler safe to repeat: store the order id, and skip what you already saw.',
        on: ['r', 'c2'],
        flows: [{ path: ['r', 'c2'], label: 'order 1001' }, { path: ['r', 'c2'], label: 'order 1001 again', at: 1.4 }],
        levers: [{ label: 'Handler is not idempotent', then: 'The same order is charged twice. The stream did what it promised: at least once. Safety against repeats is your job, in the handler.', set: { hot: ['c2'], tags: { c2: 'charged twice' }, flows: [{ path: ['r', 'c2'], label: 'order 1001', tone: 'bad' }, { path: ['r', 'c2'], label: 'order 1001 again', tone: 'bad', at: 1.4 }] } }],
      },
      {
        title: 'Trim, or run out of memory',
        say: 'A stream keeps everything until you trim it. MAXLEN with a tilde trims in whole blocks, which is cheap. Trimming can drop entries a slow group has not finished. Size the limit from the slowest group.',
        on: ['pub', 'r', 'c1'], fill: { r: 5 }, tags: { r: 'MAXLEN ~ 100000' },
        flows: [{ path: ['pub', 'r'], label: 'XADD MAXLEN ~' }],
        code: 'XADD orders MAXLEN ~ 100000 * id 1002 total 90',
        levers: [{ label: 'Trim to 1000 while a group lags', then: 'The group had not read the oldest entries. They are gone before anyone processed them. Trim by the lag of the slowest group, and alert on it.', set: { hot: ['r'], tags: { r: 'unread dropped', c1: 'behind' }, flows: [{ path: ['pub', 'r'], label: 'XADD MAXLEN 1000', tone: 'bad' }, { path: ['r', 'c1'], label: 'gap in ids', tone: 'bad', at: 1.2 }] } }],
      },
      {
        title: 'Streams or Kafka',
        say: 'A stream lives in Redis memory, on one node, in one slot. It has no partitions. It is easy for moderate volume inside one system. For big volume, long replay or many teams, use Kafka.',
        on: ['pub', 'r', 'c1', 'c2'], tags: { r: 'one node, one slot' },
        inside: 'Redis replication is asynchronous, so the last entries of a stream can be lost in a failover. Order exists only inside one stream. To scale out, you split work across several stream keys yourself, for example orders:0 to orders:7 by a hash of the customer id.',
      },
    ],
    quiz: [
      { q: 'A subscriber is offline while PUBLISH runs. What happens to the message?', options: ['Redis keeps it until the subscriber returns', 'It is lost for that subscriber', 'It goes to the next subscriber'], answer: 1, why: 'Pub/sub is at-most-once. Redis stores nothing. Use a stream if the message must wait.' },
      { q: 'A consumer reads an entry with XREADGROUP and crashes before XACK. What is the state of the entry?', options: ['Deleted from the stream', 'Pending in the group list, not given to anyone else by itself', 'Delivered again to the same consumer at once'], answer: 1, why: 'The entry stays pending. Another consumer must claim it with XAUTOCLAIM or XCLAIM.' },
      { q: 'Which command moves idle pending entries to another consumer?', options: ['XAUTOCLAIM', 'XTRIM', 'XGROUP SETID'], answer: 0, why: 'XAUTOCLAIM claims entries idle for at least a given time. XTRIM removes entries.' },
      { q: 'Does XACK delete the entry from the stream?', options: ['Yes', 'No, it only removes it from the pending list'], answer: 1, why: 'The entry stays in the log until a trim removes it.' },
      { q: 'Why must a stream handler be safe to repeat?', options: ['Redis sends every entry twice', 'A crash before XACK causes a second delivery', 'XACK is optional'], answer: 1, why: 'Delivery is at least once. A repeat after a crash is normal.' },
    ],
    explain: { prompt: 'A teammate wants to send order events with pub/sub. Explain what can go wrong and what you would use instead.', points: ['Pub/sub is at-most-once and stores nothing', 'A stream keeps entries, with ids', 'A group shares work; XACK finishes an entry', 'A crashed consumer leaves entries pending, so claim them', 'At-least-once means idempotent handlers, and trim by the slowest group'] },
    drill: { task: 'Build an order-events consumer group with two workers, and kill one of them mid-batch.', done: ['After the kill, the pending entries are claimed and processed once in effect', 'A repeated delivery does not create a second charge', 'An entry delivered more than 5 times goes to a dead-letter stream', 'A metric shows the pending count and the oldest pending age'] },
    cards: [
      { id: 'c1', q: 'Pub/sub delivery guarantee?', a: 'At most once. A subscriber that is not connected misses the message.' },
      { id: 'c2', q: 'What happens to an entry whose consumer crashed before XACK?', a: 'It stays pending. It is not lost, and another consumer must claim it.' },
      { id: 'c3', q: 'Command to take over idle pending entries?', a: 'XAUTOCLAIM, with a minimum idle time.' },
      { id: 'c4', q: 'What does XACK do?', a: 'Removes the entry from the pending list. It does not delete it from the stream.' },
      { id: 'c5', q: 'Why trim a stream, and what is the risk?', a: 'Memory is finite. A trim can drop entries a slow group has not finished.' },
    ],
    sources: [
      { label: 'Redis, pub/sub', url: 'https://redis.io/docs/latest/develop/pubsub/' },
      { label: 'Redis, streams', url: 'https://redis.io/docs/latest/develop/data-types/streams/' },
      { label: 'Redis, XAUTOCLAIM', url: 'https://redis.io/docs/latest/commands/xautoclaim/' },
      { label: 'Redis, XACK', url: 'https://redis.io/docs/latest/commands/xack/' },
    ],
  },
  {
    id: 'persistence-rdb-and-aof', station: 'Persistence: RDB and AOF', title: 'Persistence: RDB and AOF', minutes: 28,
    hook: 'Memory forgets on restart. Learn what each file keeps, what a crash costs, and why a replica is no backup.',
    nodes: [
      { id: 'app', kind: 'svc', x: 65, y: 225, label: 'App' },
      { id: 'r', kind: 'cache', x: 280, y: 85, label: 'Redis' },
      { id: 'ch', kind: 'worker', x: 540, y: 115, label: 'Child (fork)' },
      { id: 'rdb', kind: 'doc', x: 525, y: 310, label: 'dump.rdb' },
      { id: 'aof', kind: 'log', x: 280, y: 355, label: 'AOF' },
    ],
    edges: [['app', 'r'], ['r', 'ch'], ['ch', 'rdb'], ['r', 'aof'], ['ch', 'aof']],
    steps: [
      {
        title: 'Memory forgets',
        say: 'Redis keeps data in RAM. After a restart, an empty Redis comes back. You choose how much to keep: nothing, snapshots (RDB), a write log (AOF), or both.',
        on: ['app', 'r'], tags: { r: 'RAM only' },
        flows: [{ path: ['app', 'r'], label: 'SET' }],
        levers: [{ label: 'Restart with no persistence', then: 'Redis returns empty. A cache refills, and every first read goes to the database at once. Data that lived only in Redis is gone.', set: { down: ['r'], cut: [['app', 'r']], tags: { r: 'empty after restart' }, hot: ['app'], meters: [{ label: 'Hit rate', value: '0 %', pct: 1, bad: true }] } }],
      },
      {
        title: 'RDB: a snapshot',
        say: 'RDB writes the whole dataset to dump.rdb. Redis forks a child process. The child writes the file, and the parent keeps serving clients. A new file replaces the old one when done.',
        on: ['app', 'r', 'ch', 'rdb'],
        flows: [{ path: ['app', 'r'], label: 'SET' }, { path: ['r', 'ch'], label: 'fork', tone: 'copy', at: 1 }, { path: ['ch', 'rdb'], label: 'write file', tone: 'ok', at: 2 }],
        code: `save 60 1000
# or on demand, in the background
BGSAVE`,
      },
      {
        title: 'The price of the fork',
        say: 'The child shares memory pages with the parent. When the parent changes a page, the system copies it. Under heavy writes, memory grows during a snapshot. Leave headroom.',
        on: ['app', 'r', 'ch', 'rdb'], hot: ['ch'], fill: { r: 5 },
        flows: [{ path: ['app', 'r'], label: 'SET' }, { path: ['ch', 'rdb'], label: 'write file', tone: 'ok' }],
        meters: [{ label: 'Memory during snapshot', value: '+30 %', pct: 55 }],
        inside: 'The fork copies the page table, not the data. On a large dataset, that copy can stall the main thread for a moment. Each page the parent writes after the fork is copied once, so a write-heavy load can push memory toward double in the worst case.',
        levers: [{ label: 'Heavy writes during the snapshot', then: 'Most pages change, so most pages are copied. Memory climbs toward twice the dataset. If the machine has no room, the kernel may kill Redis. Plan for it.', set: { fill: { r: 9 }, hot: ['r', 'ch'], tags: { r: 'memory nearly full' }, meters: [{ label: 'Memory during snapshot', value: '+95 %', pct: 95, bad: true }] } }],
      },
      {
        title: 'RDB can lose minutes',
        say: 'Snapshots run when N seconds have passed and M keys changed. A crash loses every write since the last snapshot. RDB is good for backups and fast restarts. It is weak if you cannot lose data.',
        on: ['app', 'r', 'rdb'], tags: { rdb: 'saved 10:00' },
        flows: [{ path: ['app', 'r'], label: 'SET 10:00:59' }],
        levers: [{ label: 'Crash 59 s after a snapshot', then: 'Everything written in those 59 seconds is gone. Redis restarts from the 10:00 file. If you can accept that, RDB alone is simple and cheap.', set: { down: ['r'], cut: [['app', 'r']], tags: { r: 'lost 59 s', rdb: 'saved 10:00' }, hot: ['rdb'] } }],
      },
      {
        title: 'AOF: a write log',
        say: 'AOF appends every write command to a log. On restart, Redis replays the log. It is more durable than snapshots, and the file is larger.',
        on: ['app', 'r', 'aof'],
        flows: [{ path: ['app', 'r'], label: 'SET' }, { path: ['r', 'aof'], label: 'append', tone: 'copy', at: 1 }],
        code: `appendonly yes
appendfsync everysec`,
      },
      {
        title: 'fsync: how often',
        say: 'always: sync every write batch, slowest and safest. everysec: once a second, the default, you may lose about one second. no: the OS decides, often about 30 seconds on Linux.',
        on: ['app', 'r', 'aof'], tags: { aof: 'everysec' },
        flows: [{ path: ['app', 'r'], label: 'SET' }, { path: ['r', 'aof'], label: 'append', tone: 'copy', at: 1 }],
        meters: [{ label: 'Lost on crash', value: '~ 1 s', pct: 15 }, { label: 'Write speed', value: 'high', pct: 85 }],
        levers: [
          { label: 'appendfsync always', then: 'Each write batch waits for the disk before the reply. Nothing acknowledged is lost, but the write rate drops a lot. Parallel writes share one fsync.', set: { tags: { aof: 'always' }, meters: [{ label: 'Lost on crash', value: '0 acked', pct: 1 }, { label: 'Write speed', value: 'slow', pct: 25, bad: true }] } },
          { label: 'appendfsync no', then: 'Redis never calls fsync. The kernel flushes when it wants, so a crash can lose many seconds. Fast, and the least safe.', set: { tags: { aof: 'no fsync' }, meters: [{ label: 'Lost on crash', value: '~ 30 s', pct: 70, bad: true }, { label: 'Write speed', value: 'highest', pct: 98 }] } },
        ],
      },
      {
        title: 'The log is compacted',
        say: 'The log would grow forever. Redis rewrites it in the background to the smallest set of commands that rebuilds the data. Since 7.0, the AOF is a base file plus incremental files, tracked by a manifest.',
        on: ['r', 'ch', 'aof'], hot: ['ch'],
        flows: [{ path: ['r', 'ch'], label: 'fork', tone: 'copy' }, { path: ['ch', 'aof'], label: 'new base', tone: 'ok', at: 1 }],
        code: `BGREWRITEAOF
aof-use-rdb-preamble yes`,
        inside: 'A rewrite also runs in a child process. The base file can use the RDB format, which loads faster. The incremental files hold the writes since the base. A manifest lists them all. Redis starts a rewrite by itself when the AOF has grown enough, or when you run BGREWRITEAOF.',
      },
      {
        title: 'Use both',
        say: 'If both are on, Redis restarts from the AOF, because it is the most complete. A common setup: AOF every second for durability, and RDB files copied off the machine as backups.',
        on: ['r', 'rdb', 'aof'], tags: { aof: 'used on restart', rdb: 'backup copy' },
        flows: [{ path: ['r', 'aof'], label: 'append', tone: 'copy' }],
        code: `appendonly yes
appendfsync everysec
save 3600 1`,
      },
      {
        title: 'A replica is not a backup',
        say: 'A bad FLUSHALL, or a bug that deletes keys, is sent to the replicas and written to the AOF. Both copy the mistake. A backup is an older RDB file, stored somewhere else.',
        on: ['app', 'r', 'rdb', 'aof'], tags: { rdb: 'copy from 02:00' },
        flows: [{ path: ['app', 'r'], label: 'DEL user:*' }],
        levers: [{ label: 'Someone runs FLUSHALL', then: 'The AOF now records the wipe, and replicas empty too. Only an older RDB copy, kept somewhere else, brings the data back. Test your restore, not only your backup.', set: { hot: ['r'], tags: { r: 'empty', aof: 'wipe logged', rdb: 'copy from 02:00' }, flows: [{ path: ['app', 'r'], label: 'FLUSHALL', tone: 'bad' }, { path: ['r', 'aof'], label: 'logs the wipe', tone: 'bad', at: 1 }] } }],
      },
      {
        title: 'Cache or data store',
        say: 'As a pure cache, persistence is optional, but an RDB gives a warm restart and avoids a stampede. As a store of truth, turn on AOF and put the data directory on a volume. A container without a volume forgets everything.',
        on: ['app', 'r', 'aof'], tags: { aof: 'needs a volume' },
        levers: [{ label: 'Container without a volume', then: 'The files live inside the container. When it is replaced, they are gone, and Redis starts empty. Mount a volume on the data directory.', set: { down: ['aof'], tags: { aof: 'lost with container', r: 'empty' }, hot: ['app'] } }],
      },
    ],
    quiz: [
      { q: 'What is the default appendfsync policy, and what can a crash cost?', options: ['always, nothing', 'everysec, about one second of writes', 'no, about a day of writes'], answer: 1, why: 'The default is everysec. You may lose about one second if there is a disaster.' },
      { q: 'Why does a snapshot need extra memory?', options: ['The file is built in RAM first', 'Copy-on-write: pages the parent changes are copied for the child', 'The AOF is copied into RAM'], answer: 1, why: 'The child shares pages with the parent. A page the parent writes is copied once. Heavy writes mean more copies.' },
      { q: 'RDB and AOF are both on. Which file does Redis use at restart?', options: ['The RDB, it is faster', 'The AOF, it is the most complete', 'Both, merged'], answer: 1, why: 'Redis uses the AOF to rebuild the dataset because it is guaranteed to be the most complete.' },
      { q: 'Is a replica a backup?', options: ['Yes, it holds a full copy', 'No, it copies mistakes such as FLUSHALL too'], answer: 1, why: 'Replication sends every change, including a wipe. A backup is an older file, kept somewhere else.' },
      { q: 'What does BGREWRITEAOF do?', options: ['Writes a snapshot to dump.rdb', 'Compacts the AOF in the background', 'Replays the AOF into a replica'], answer: 1, why: 'It builds a new, smaller base file and starts a new incremental file.' },
    ],
    explain: { prompt: 'Your Redis holds sessions and a leaderboard. Explain which persistence you would turn on, and what you would lose in a crash.', points: ['RDB: snapshot by fork, loses writes since the last snapshot', 'AOF: log with fsync policy, everysec loses about a second', 'Copy-on-write and fork cost: leave memory headroom', 'Both on: restart uses the AOF, RDB files are the backup', 'A replica is not a backup; use a volume in containers'] },
    drill: { task: 'Run Redis in Docker with AOF and RDB, kill it hard, and measure what you lose.', done: ['With a volume, the data survives a container replacement', 'With appendfsync always, kill -9 loses no acknowledged write in your test', 'A restore test from an RDB copy gets the old data back', 'A script alerts when the last successful save is older than your limit'] },
    cards: [
      { id: 'c1', q: 'How does BGSAVE avoid blocking clients?', a: 'It forks. The child writes the file, and the parent keeps serving.' },
      { id: 'c2', q: 'Default appendfsync and its loss window?', a: 'everysec. You may lose about one second of writes.' },
      { id: 'c3', q: 'Which file does Redis use at restart when both are on?', a: 'The AOF, because it is the most complete.' },
      { id: 'c4', q: 'Why can a snapshot double memory use?', a: 'Copy-on-write. Each page the parent writes during the snapshot is copied once.' },
      { id: 'c5', q: 'Why is a replica not a backup?', a: 'It receives every change, including a FLUSHALL or a bad delete.' },
    ],
    sources: [
      { label: 'Redis, persistence', url: 'https://redis.io/docs/latest/operate/oss_and_stack/management/persistence/' },
      { label: 'Redis, BGSAVE', url: 'https://redis.io/docs/latest/commands/bgsave/' },
      { label: 'Redis, BGREWRITEAOF', url: 'https://redis.io/docs/latest/commands/bgrewriteaof/' },
    ],
  },
  {
    id: 'replication-and-sentinel', station: 'Replication and Sentinel', title: 'Replication and Sentinel', minutes: 30,
    hook: 'A copy is not a failover. See what replicas give you, what Sentinel adds, and how a split loses writes.',
    nodes: [
      { id: 'app', kind: 'svc', x: 65, y: 230, label: 'App' },
      { id: 'm', kind: 'cache', x: 280, y: 85, label: 'Primary' },
      { id: 'r1', kind: 'cache', x: 530, y: 100, label: 'Replica 1' },
      { id: 'r2', kind: 'cache', x: 540, y: 310, label: 'Replica 2' },
      { id: 'sen', kind: 'node', x: 290, y: 360, label: 'Sentinels (3)' },
    ],
    edges: [['app', 'm'], ['m', 'r1'], ['m', 'r2'], ['sen', 'm'], ['sen', 'r1'], ['sen', 'r2'], ['app', 'sen'], ['app', 'r1']],
    steps: [
      {
        title: 'A replica is a live copy',
        say: 'A replica connects to the primary and receives every write. It starts with a full copy, then follows the stream. Replicas are read-only by default. Use them to read and as a standby.',
        on: ['app', 'm', 'r1', 'r2'],
        flows: [{ path: ['app', 'm'], label: 'SET' }, { path: ['m', 'r1'], label: 'write', tone: 'copy', at: 1 }, { path: ['m', 'r2'], label: 'write', tone: 'copy', at: 1.2 }],
        code: `REPLICAOF 10.0.0.5 6379
INFO replication`,
      },
      {
        title: 'Asynchronous: reads can be stale',
        say: 'The primary answers the client before the replicas have the write. A read from a replica can return old data. A read right after your own write is the usual victim.',
        on: ['app', 'm', 'r1'], tags: { m: '120', r1: '120' },
        flows: [{ path: ['app', 'm'], label: 'SET 120' }, { path: ['m', 'app'], label: 'OK', tone: 'ok', at: 0.9 }, { path: ['m', 'r1'], label: 'write', tone: 'copy', at: 1.2 }],
        levers: [{ label: 'Read from the replica at once', then: 'The write is still on its way. The replica answers with 100, not 120. Read your own writes from the primary, or accept short staleness on purpose.', set: { hot: ['r1'], tags: { m: '120', r1: '100' }, flows: [{ path: ['app', 'm'], label: 'SET 120' }, { path: ['app', 'm'], label: 'GET (replica)', at: 0.6 }, { path: ['m', 'r1'], label: 'write, late', tone: 'bad', at: 2 }] } }],
      },
      {
        title: 'Partial or full resync',
        say: 'A replica that reconnects sends its replication id and offset with PSYNC. If the primary backlog still holds the missing bytes, only those are sent. If not, a full resync copies everything.',
        on: ['m', 'r1'], tags: { r1: 'offset 9000' },
        flows: [{ path: ['r1', 'm'], label: 'PSYNC id 9000' }, { path: ['m', 'r1'], label: 'missing bytes', tone: 'ok', at: 1.2 }],
        inside: 'Every primary has a replication id and an offset that grows with each byte of the write stream. The pair names an exact version of the data. If the backlog no longer holds what the replica needs, the primary makes a fresh RDB in the background, buffers new writes, and sends both.',
        levers: [{ label: 'Link down longer than the backlog', then: 'The primary must build a new RDB and send it all. On a big dataset that costs memory, disk and bandwidth. Size the backlog (repl-backlog-size) to cover your longest normal outage.', set: { hot: ['m'], tags: { r1: 'full resync' }, flows: [{ path: ['r1', 'm'], label: 'PSYNC id 9000' }, { path: ['m', 'r1'], label: 'full RDB copy', tone: 'bad', at: 1.2, dur: 2 }], meters: [{ label: 'Resync cost', value: 'full copy', pct: 90, bad: true }] } }],
      },
      {
        title: 'The primary dies. Now what?',
        say: 'Plain replication does not promote anyone. A person must pick a replica, promote it, and point the app and the other replicas at it. At 3 a.m. that is slow. Sentinel automates it.',
        on: ['app', 'm', 'r1', 'r2'], down: ['m'], cut: [['app', 'm']], tags: { m: 'down' },
        flows: [{ path: ['m', 'r1'], label: 'no stream', tone: 'bad' }],
        meters: [{ label: 'Writes accepted', value: '0', pct: 0, bad: true }],
      },
      {
        title: 'Sentinel sees it',
        say: 'Each Sentinel pings the primary. One Sentinel with no answer marks it subjectively down (SDOWN). When enough Sentinels agree, the quorum, it becomes objectively down (ODOWN).',
        on: ['m', 'sen', 'r1', 'r2'], down: ['m'], tags: { m: 'SDOWN, then ODOWN', sen: 'quorum 2 of 3' },
        flows: [{ path: ['sen', 'm'], label: 'PING', tone: 'bad' }, { path: ['sen', 'm'], label: 'PING', tone: 'bad', at: 0.6 }],
      },
      {
        title: 'The failover vote',
        say: 'One Sentinel asks the others to authorize the failover. A majority must say yes. It then promotes the best replica, points the others at it, and publishes the new address.',
        on: ['m', 'sen', 'r1', 'r2'], down: ['m'], hot: ['r1'], tags: { r1: 'new primary', sen: 'majority: 2 of 3' },
        flows: [{ path: ['sen', 'r1'], label: 'promote', tone: 'ok' }, { path: ['sen', 'r2'], label: 'follow r1', tone: 'copy', at: 1.2 }],
        code: `sentinel monitor mymaster 10.0.0.5 6379 2
sentinel down-after-milliseconds mymaster 5000
sentinel failover-timeout mymaster 60000`,
      },
      {
        title: 'Why three Sentinels',
        say: 'The quorum only detects the failure. The failover itself needs a majority of all Sentinels. With two Sentinels, losing one leaves no majority. Run three or more, on separate machines.',
        on: ['m', 'sen', 'r1', 'r2'], down: ['m'], tags: { sen: '3 up, majority 2' },
        flows: [{ path: ['sen', 'r1'], label: 'promote', tone: 'ok' }],
        levers: [{ label: 'Only 2 Sentinels, 1 dies', then: 'One Sentinel left is not a majority of two. It will not start a failover. The primary is down and nobody replaces it. Three Sentinels survive the loss of one.', set: { tags: { sen: '1 of 2 up' }, hot: ['sen'], flows: [{ path: ['sen', 'm'], label: 'PING', tone: 'bad' }, { path: ['sen', 'r1'], label: 'no majority', tone: 'bad', at: 1 }], meters: [{ label: 'Failover', value: 'blocked', pct: 0, bad: true }] } }],
      },
      {
        title: 'The app asks Sentinel',
        say: 'The app must not hold a fixed primary address. It asks the Sentinels who the primary is, and follows when that changes. Use a client with Sentinel support. Spring Data Redis has it.',
        on: ['app', 'sen', 'r1'], tags: { r1: 'primary now' },
        flows: [{ path: ['app', 'sen'], label: 'who is primary?' }, { path: ['sen', 'app'], label: 'r1 is primary', tone: 'ok', at: 1 }, { path: ['app', 'r1'], label: 'SET', at: 2 }],
        code: `spring:
  data:
    redis:
      sentinel:
        master: mymaster
        nodes: s1:26379,s2:26379,s3:26379`,
      },
      {
        title: 'Split brain loses writes',
        say: 'A network split can cut the old primary off. Clients on its side keep writing. After the failover, it returns as a replica and its newer writes are discarded. Limit this with min-replicas-to-write.',
        on: ['app', 'm', 'r1', 'sen'], hot: ['m'], tags: { m: 'isolated', r1: 'new primary' }, cut: [['m', 'r1'], ['sen', 'm']],
        flows: [{ path: ['app', 'm'], label: 'SET (accepted)', tone: 'bad' }, { path: ['sen', 'r1'], label: 'promote', tone: 'ok', at: 1 }],
        code: `min-replicas-to-write 1
min-replicas-max-lag 10`,
        inside: 'WAIT 1 100 blocks the client until one replica confirms the write, or 100 ms pass. It lowers the chance of losing that write. It does not make Redis strongly consistent: a failover can still lose a write that was acknowledged.',
        levers: [{ label: 'Set min-replicas-to-write 1', then: 'The old primary stops accepting writes when it cannot reach a replica within the lag limit. The loss window shrinks to about that limit. The cost: if both replicas are down, writes stop.', set: { tags: { m: 'refuses writes', r1: 'new primary' }, flows: [{ path: ['app', 'm'], label: 'SET refused', tone: 'bad' }, { path: ['sen', 'r1'], label: 'promote', tone: 'ok', at: 1 }] } }],
      },
      {
        title: 'What this does not give you',
        say: 'Sentinel gives failover, not capacity. All the data still lives on one primary, and every write goes through it. Replicas help reads only. For more memory or write throughput, you need Cluster.',
        on: ['app', 'm', 'r1', 'r2'], tags: { m: 'all the data', r1: 'copy', r2: 'copy' },
        flows: [{ path: ['app', 'm'], label: 'all writes' }],
      },
    ],
    quiz: [
      { q: 'You have 5 Sentinels and quorum 2. How many must authorize the failover?', options: ['2', '3, a majority of the 5', 'All 5'], answer: 1, why: 'The quorum only marks the primary as failing. A majority of all Sentinels must authorize the failover itself.' },
      { q: 'Why do replicas return stale data sometimes?', options: ['Replication is asynchronous', 'Replicas cache reads', 'Replicas sync once an hour'], answer: 0, why: 'The primary answers before replicas have the write. A replica lags a little.' },
      { q: 'Why run three Sentinels instead of two?', options: ['Two cannot form a majority after losing one', 'Three are faster', 'Redis requires an odd number'], answer: 0, why: 'A failover needs a majority. With three, losing one still leaves two.' },
      { q: 'What does min-replicas-to-write 1 do?', options: ['Forces reads from replicas', 'The primary refuses writes when it cannot reach a replica in time', 'Makes replication synchronous'], answer: 1, why: 'It shrinks the loss window after a split. It does not make replication synchronous.' },
      { q: 'Does Sentinel add write capacity?', options: ['Yes, replicas take writes', 'No, one primary still takes all writes'], answer: 1, why: 'Sentinel gives high availability only. Use Cluster to split data and writes.' },
    ],
    explain: { prompt: 'The primary host dies at night. Walk through what happens with Sentinel, what the app does, and which writes can be lost.', points: ['Sentinels ping, SDOWN then ODOWN by quorum', 'A majority authorizes one Sentinel to run the failover', 'The best replica is promoted, the others follow', 'The client asks Sentinel for the new address', 'Async replication: the last writes may be lost; mitigate with min-replicas'] },
    drill: { task: 'Start one primary, two replicas and three Sentinels with Docker Compose, then stop the primary.', done: ['A failover happens and the app keeps working without a restart', 'A test shows a write made just before the stop is lost or kept, and you can explain why', 'With two Sentinels, killing one blocks the failover', 'min-replicas-to-write 1 makes an isolated primary refuse writes'] },
    cards: [
      { id: 'c1', q: 'Is Redis replication synchronous?', a: 'No. It is asynchronous by default. WAIT can ask for acknowledgment but does not make it strongly consistent.' },
      { id: 'c2', q: 'What does the Sentinel quorum do?', a: 'It is how many Sentinels must agree the primary is down. The failover needs a majority of all Sentinels.' },
      { id: 'c3', q: 'How many Sentinels at least, and where?', a: 'Three, on separate machines, so one loss still leaves a majority.' },
      { id: 'c4', q: 'What lets a reconnecting replica avoid a full resync?', a: 'PSYNC with its replication id and offset, and a primary backlog that still holds the gap.' },
      { id: 'c5', q: 'What does Sentinel not solve?', a: 'Capacity. All data and writes stay on one primary.' },
    ],
    sources: [
      { label: 'Redis, replication', url: 'https://redis.io/docs/latest/operate/oss_and_stack/management/replication/' },
      { label: 'Redis, Sentinel', url: 'https://redis.io/docs/latest/operate/oss_and_stack/management/sentinel/' },
      { label: 'Redis, WAIT', url: 'https://redis.io/docs/latest/commands/wait/' },
    ],
  },
  {
    id: 'cluster-and-hot-keys', station: 'Cluster and hot keys', title: 'Cluster, slots and hot keys', minutes: 32,
    hook: 'Cluster spreads keys over nodes. It cannot spread one key. Learn the slot rules and the hot key trap.',
    nodes: [
      { id: 'app', kind: 'svc', x: 65, y: 235, label: 'App' },
      { id: 'a', kind: 'cache', x: 300, y: 85, label: 'Node A' },
      { id: 'b', kind: 'cache', x: 545, y: 180, label: 'Node B' },
      { id: 'c', kind: 'cache', x: 330, y: 360, label: 'Node C' },
    ],
    edges: [['app', 'a'], ['app', 'b'], ['app', 'c'], ['a', 'b'], ['b', 'c'], ['a', 'c']],
    steps: [
      {
        title: 'Why a cluster',
        say: 'One primary has one CPU for commands and one machine of RAM. Cluster splits the keys across several primaries. Each has its own replicas, and clients talk to all of them.',
        on: ['app', 'a', 'b', 'c'], tags: { a: 'share 1', b: 'share 2', c: 'share 3' },
        flows: [{ path: ['app', 'a'], label: 'keys' }, { path: ['app', 'b'], label: 'keys', at: 0.2 }, { path: ['app', 'c'], label: 'keys', at: 0.4 }],
      },
      {
        title: '16384 slots',
        say: 'Every key maps to a slot: CRC16 of the key, modulo 16384. Each primary owns a range of slots. The slot decides the node. You can ask Redis for the slot of any key.',
        on: ['app', 'a', 'b', 'c'], tags: { a: '0-5460', b: '5461-10922', c: '10923-16383' },
        flows: [{ path: ['app', 'a'], label: 'user:7' }, { path: ['app', 'c'], label: 'order:99', at: 0.8 }],
        code: `CLUSTER KEYSLOT user:7
CLUSTER KEYSLOT order:99`,
      },
      {
        title: 'Smart clients and MOVED',
        say: 'The client keeps a map of slots to nodes and goes straight to the right one. If the map is old, the node answers MOVED with the right address. The client updates its map and retries.',
        on: ['app', 'a', 'b'], tags: { b: 'owns slot 8000' },
        flows: [{ path: ['app', 'a'], label: 'GET user:7' }, { path: ['a', 'app'], label: 'MOVED to B', tone: 'bad', at: 1 }, { path: ['app', 'b'], label: 'GET user:7', at: 2 }, { path: ['b', 'app'], label: 'value', tone: 'ok', at: 3 }],
        levers: [{ label: 'Client without cluster support', then: 'It talks to one node only. Any key in another slot gets MOVED and the call fails. Use a cluster-aware client, such as Lettuce or Jedis in cluster mode.', set: { hot: ['a'], tags: { a: 'only node it knows' }, flows: [{ path: ['app', 'a'], label: 'GET user:7' }, { path: ['a', 'app'], label: 'MOVED, fails', tone: 'bad', at: 1 }] } }],
      },
      {
        title: 'Multi-key needs one slot',
        say: 'MGET, transactions and scripts need all their keys in the same slot. If not, Redis answers CROSSSLOT. Put related keys together with a hash tag: only the part in braces is hashed.',
        on: ['app', 'a', 'b'],
        flows: [{ path: ['app', 'a'], label: 'MSET {7} keys', tone: 'ok' }],
        code: `MSET user:{7}:profile "..." user:{7}:cart "..."
CLUSTER KEYSLOT user:{7}:cart`,
        levers: [
          { label: 'MGET keys from two slots', then: 'The keys live on different nodes, so Redis refuses with CROSSSLOT. Use hash tags for keys that belong together, or send one command per slot.', set: { tags: { a: 'slot 5798', b: 'slot 8000' }, flows: [{ path: ['app', 'a'], label: 'MGET u:1 u:2' }, { path: ['a', 'app'], label: 'CROSSSLOT', tone: 'bad', at: 1 }] } },
          { label: 'Tag every key with {shop}', then: 'All keys share one slot, so one node holds and serves them all. You kept Cluster and lost its point. Tag by something with many values, such as the user id.', set: { hot: ['a'], fill: { a: 9 }, tags: { a: 'all {shop} keys' }, flows: burst(['app', 'a'], 5, 'bad', 0.2) } },
        ],
      },
      {
        title: 'Grow without stopping',
        say: 'To add a node, move some slots to it. Keys move one slot at a time while the cluster keeps serving. During a move, ASK redirects a request for a key that has already moved.',
        on: ['app', 'a', 'c'], tags: { c: 'gets slots' },
        flows: [{ path: ['a', 'c'], label: 'move slot 77', tone: 'copy' }, { path: ['app', 'a'], label: 'GET key', at: 1.2 }, { path: ['a', 'app'], label: 'ASK node C', tone: 'bad', at: 2.2 }],
      },
      {
        title: 'A node fails',
        say: 'Each primary needs a replica. If a primary is unreachable long enough, the other primaries vote and its replica takes over. If a slot range has no node left, the cluster stops serving by default.',
        on: ['app', 'a', 'b', 'c'], down: ['a'], tags: { a: 'down' },
        flows: [{ path: ['app', 'b'], label: 'GET', tone: 'ok' }],
        levers: [{ label: 'Node A had no replica', then: 'Slots 0 to 5460 have no owner. With cluster-require-full-coverage yes, the default, the cluster stops accepting writes. Give every primary at least one replica.', set: { tags: { a: 'slots uncovered' }, hot: ['app'], flows: [{ path: ['app', 'b'], label: 'SET refused', tone: 'bad' }], meters: [{ label: 'Writes accepted', value: 'none', pct: 0, bad: true }] } }],
      },
      {
        title: 'Writes can be lost',
        say: 'Replication between nodes is asynchronous. A primary can acknowledge a write and fail before its replica gets it. Cluster works hard to keep writes on the majority side. It gives no guarantee.',
        on: ['app', 'a', 'b'], hot: ['a'], tags: { a: 'acked, not copied' },
        flows: [{ path: ['app', 'a'], label: 'SET', tone: 'ok' }, { path: ['a', 'app'], label: 'OK', tone: 'ok', at: 0.8 }],
        inside: 'On a partition, the minority side keeps accepting writes until the node timeout passes, then refuses. If a primary on the minority side is failed over in the meantime, the writes it accepted are discarded when it rejoins as a replica.',
      },
      {
        title: 'The hot key',
        say: 'One key lives in one slot on one node. If most reads ask for the same product, that node saturates and the others idle. Adding nodes does not help.',
        on: ['app', 'a', 'b', 'c'], hot: ['b'], tags: { b: 'product:7' },
        flows: burst(['app', 'b'], 5, 'bad', 0.18, '80 % of reads'),
        meters: [{ label: 'Node B CPU', value: '95 %', pct: 95, bad: true }, { label: 'Nodes A and C', value: '10 %', pct: 10 }],
        inside: 'A hot key is one kind of hotspot. A big key, or a hash tag shared by many keys, does the same: one node carries it. Watch CPU and memory per node, not the cluster average, because an average hides one node at 95 percent.',
        levers: [{ label: 'Add a fourth node', then: 'The new node takes other slots. The hot key still lives on Node B, so Node B stays hot. More nodes spread keys, not the load on one key.', set: { tags: { b: 'still hot' }, meters: [{ label: 'Node B CPU', value: '95 %', pct: 95, bad: true }, { label: 'New node', value: '5 %', pct: 5 }] } }],
      },
      {
        title: 'Find it and fix it',
        say: 'Find it with per-node CPU and redis-cli --hotkeys, which needs an LFU policy. Fix it with a short local cache in the app, copies of the key read at random, or reads from replicas.',
        on: ['app', 'a', 'b', 'c'], hot: ['b'], tags: { app: 'local cache 1 s' },
        flows: [{ path: ['app', 'b'], label: '10 % reach Redis', tone: 'ok' }],
        meters: [{ label: 'Node B CPU', value: '12 %', pct: 12 }],
        code: `CONFIG SET maxmemory-policy allkeys-lfu
redis-cli --hotkeys
READONLY   # replica connection: stale reads are fine`,
        levers: [
          { label: 'Make copies: product:7:0..9', then: 'Reads pick a copy at random, and the copies land on different nodes. The cost: a write must update or delete all copies, and they can differ for a moment.', set: { tags: { a: 'copy :3', b: 'copy :7', c: 'copy :1' }, flows: [{ path: ['app', 'a'], label: 'product:7:3', tone: 'ok' }, { path: ['app', 'b'], label: 'product:7:7', tone: 'ok', at: 0.3 }, { path: ['app', 'c'], label: 'product:7:1', tone: 'ok', at: 0.6 }], meters: [{ label: 'Node B CPU', value: '30 %', pct: 30 }] } },
          { label: 'No local cache, no copies', then: 'Every read reaches the one node. The first sale or news event will saturate it, and the whole cluster looks fine except for one node. Alert on per-node CPU.', set: { tags: { app: 'no cache' }, flows: burst(['app', 'b'], 5, 'bad', 0.18), meters: [{ label: 'Node B CPU', value: '95 %', pct: 95, bad: true }] } },
        ],
      },
      {
        title: 'What Cluster costs you',
        say: 'Cluster has only database 0, so no SELECT. Cross-slot work is limited. Key design now matters. Use Sentinel if one primary is enough. Use Cluster when you need more memory or write rate than one machine.',
        on: ['app', 'a', 'b', 'c'], tags: { a: 'db 0 only', b: 'db 0 only', c: 'db 0 only' },
      },
    ],
    quiz: [
      { q: 'How is the slot of a key computed?', options: ['CRC16(key) mod 16384', 'SHA-1(key) mod 1024', 'The first letter of the key'], answer: 0, why: 'There are 16384 slots. Each primary owns a range of them.' },
      { q: 'MGET with keys from two slots returns CROSSSLOT. What is the usual fix?', options: ['Raise a config limit', 'Put the keys in the same slot with a hash tag, or send one command per slot', 'Use SELECT 1'], answer: 1, why: 'Multi-key commands, transactions and scripts need one slot. Hash tags choose the part of the key that is hashed.' },
      { q: 'One product key gets most of the reads. You add three nodes. What changes?', options: ['The load on that key spreads out', 'Nothing for that key: it still lives on one node', 'The key moves to every node'], answer: 1, why: 'A key lives in one slot on one node. Fix it with a local cache, key copies, or replica reads.' },
      { q: 'The client gets MOVED. What should it do?', options: ['Fail the request', 'Retry on the node in the reply, and update its slot map', 'Wait for the cluster to heal'], answer: 1, why: 'MOVED means the slot belongs to another node. A cluster client follows it and refreshes its map.' },
      { q: 'Which tool finds hot keys, and what does it need?', options: ['redis-cli --hotkeys, with an LFU eviction policy', 'KEYS *, with no setting', 'INFO memory, with AOF on'], answer: 0, why: 'The hotkeys scan reads access frequency counters, which exist only under an LFU policy.' },
    ],
    explain: { prompt: 'Your product page uses one key per product on a 3-primary cluster, and one product goes viral. Explain what you see and what you do.', points: ['Slot is CRC16 mod 16384, a key lives on one node', 'One node saturates while the others idle', 'Adding nodes does not help a single key', 'Local cache, key copies or replica reads', 'Find it with per-node CPU and --hotkeys on an LFU policy'] },
    drill: { task: 'Start a 3-primary cluster, load keys, and force a hot key and a CROSSSLOT error.', done: ['CLUSTER KEYSLOT shows two keys in different slots, and a hash tag puts them together', 'A load test on one key shows one node at high CPU and two idle', 'A 1 second local cache cuts the load on that node', 'Stopping a primary with a replica keeps the cluster serving'] },
    cards: [
      { id: 'c1', q: 'How many slots, and how is a key mapped?', a: '16384 slots. Slot = CRC16(key) mod 16384.' },
      { id: 'c2', q: 'What is a hash tag?', a: 'The part of a key in braces. Only that part is hashed, so keys with the same tag share a slot.' },
      { id: 'c3', q: 'What error appears when multi-key keys span slots?', a: 'CROSSSLOT.' },
      { id: 'c4', q: 'Does adding nodes fix a hot key?', a: 'No. The key still lives on one node. Use a local cache, key copies or replica reads.' },
      { id: 'c5', q: 'What does redis-cli --hotkeys need?', a: 'An LFU maxmemory-policy.' },
    ],
    sources: [
      { label: 'Redis, scale with Redis Cluster', url: 'https://redis.io/docs/latest/operate/oss_and_stack/management/scaling/' },
      { label: 'Redis, Cluster specification', url: 'https://redis.io/docs/latest/operate/oss_and_stack/reference/cluster-spec/' },
      { label: 'Redis, redis-cli', url: 'https://redis.io/docs/latest/develop/tools/cli/' },
    ],
  },
];
