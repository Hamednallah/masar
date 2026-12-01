import type { Flow, Lesson, Tone } from '../core/model';

const burst = (path: string[], n: number, tone: Tone, gap = 0.22, label?: string): Flow[] =>
  Array.from({ length: n }, (_, i) => ({
    path,
    tone,
    at: i * gap,
    dur: 0.9,
    label: i === Math.floor(n / 2) ? label : undefined,
  }));

export const REDIS_MORE: Lesson[] = [
  {
    id: 'data-types-and-what-they-cost',
    station: 'Data types and what they cost',
    title: 'Data types and what they cost',
    minutes: 25,
    hook: 'Pick the type by the question you ask. Then learn which commands quietly hurt every other client.',
    nodes: [
      { id: 'app', kind: 'svc', x: 80, y: 235, label: 'App' },
      { id: 'r', kind: 'cache', x: 300, y: 95, label: 'Redis' },
      { id: 'c2', kind: 'client', x: 545, y: 235, label: 'Other clients' },
      { id: 'bg', kind: 'worker', x: 300, y: 370, label: 'Free-memory thread' },
    ],
    edges: [
      ['app', 'r'],
      ['c2', 'r'],
      ['r', 'bg'],
    ],
    steps: [
      {
        title: 'One thread, one command at a time',
        say: 'Redis runs commands one after another. Each command is tiny, so this is fast. But one slow command makes every other client wait in line.',
        on: ['app', 'r', 'c2'],
        hot: ['r'],
        flows: [
          { path: ['app', 'r'], label: 'GET' },
          { path: ['c2', 'r'], label: 'GET', at: 0.5 },
          { path: ['r', 'app'], tone: 'ok', at: 1.2 },
          { path: ['r', 'c2'], tone: 'ok', at: 1.5 },
        ],
        meters: [{ label: 'Command time', value: '0.1 ms', pct: 4 }],
        inside:
          'Redis 8 can use extra threads to read and write network data. Commands still run on one thread, in order. So a command that walks a huge key delays every client, not only you. Cost in Redis is shared, and you pay it with other people latency.',
      },
      {
        title: 'Strings: bytes with a name',
        say: 'A string holds bytes, up to 512 MB. It stores text, JSON, numbers and counters. INCR adds one in a single step, so a counter needs no lock.',
        on: ['app', 'r'],
        flows: [
          { path: ['app', 'r'], label: 'INCR visits' },
          { path: ['r', 'app'], label: '1043', tone: 'ok', at: 1 },
        ],
        code: `SET page:home "<html>..." EX 60
GET page:home
INCR visits:2026-12-01`,
        levers: [
          {
            label: 'Put a 5 MB JSON in one key',
            then: 'Every GET moves 5 MB over the network and keeps Redis busy copying it. Keep values small. Split a big object into fields, or into pages.',
            set: {
              hot: ['r'],
              tags: { r: '5 MB value' },
              flows: [
                { path: ['app', 'r'], label: 'GET' },
                { path: ['r', 'app'], label: '5 MB', tone: 'bad', at: 1, dur: 2 },
              ],
              meters: [{ label: 'Bytes per GET', value: '5 MB', pct: 92, bad: true }],
            },
          },
        ],
      },
      {
        title: 'Hashes: an object with fields',
        say: 'A hash is one key with many fields. You change one field without reading the rest. A JSON string needs read, change, write, and two writers can erase each other.',
        on: ['app', 'r'],
        flows: [
          { path: ['app', 'r'], label: 'HINCRBY visits' },
          { path: ['r', 'app'], label: '8', tone: 'ok', at: 1 },
        ],
        code: `HSET user:7 name Sara plan pro visits 0
HINCRBY user:7 visits 1
HGET user:7 plan`,
        inside:
          'Small hashes, sets and sorted sets use a compact listpack: one block of memory, read in order. Past a size limit, such as hash-max-listpack-entries, Redis converts them to a hash table. Many small hashes often use less memory than many separate keys.',
        levers: [
          {
            label: 'Store the user as one JSON string',
            then: 'Two requests read the same JSON, change different fields, and write back. The second write erases the first change. A hash updates each field on its own.',
            set: {
              on: ['app', 'r', 'c2'],
              hot: ['r'],
              tags: { r: 'lost update' },
              flows: [
                { path: ['app', 'r'], label: 'GET user' },
                { path: ['c2', 'r'], label: 'GET user', at: 0.2 },
                { path: ['app', 'r'], label: 'SET json A', at: 1.2 },
                { path: ['c2', 'r'], label: 'SET json B', tone: 'bad', at: 1.6 },
              ],
            },
          },
        ],
      },
      {
        title: 'Lists and sets',
        say: 'A list pushes and pops at both ends in constant time. A set keeps unique members and checks membership fast. Reading the middle of a long list walks it, so that costs more.',
        on: ['app', 'r'],
        flows: [
          { path: ['app', 'r'], label: 'LPUSH recent' },
          { path: ['app', 'r'], label: 'SISMEMBER', at: 1 },
          { path: ['r', 'app'], label: '1', tone: 'ok', at: 2 },
        ],
        code: `LPUSH recent:7 p81
LTRIM recent:7 0 49
SADD tags:p81 red sale
SISMEMBER tags:p81 sale`,
      },
      {
        title: 'Sorted sets: ranked by score',
        say: 'A sorted set keeps members ordered by score. Add and update cost O(log N). The top ten is a range read. Use it for leaderboards, delay queues and time windows.',
        on: ['app', 'r'],
        tags: { r: 'board' },
        flows: [
          { path: ['app', 'r'], label: 'ZADD 1500 sara' },
          { path: ['app', 'r'], label: 'ZRANGE 0 2 REV', at: 1 },
          { path: ['r', 'app'], label: 'top 3', tone: 'ok', at: 2 },
        ],
        code: `ZADD board 1500 sara 1320 omar
ZINCRBY board 50 omar
ZRANGE board 0 2 REV WITHSCORES
ZRANK board sara`,
        inside:
          'Redis keeps a skip list for the order and a hash table for direct lookup. So ZSCORE is a direct lookup, and a range read costs O(log N + M), where M is how many members you ask for. Ask for a page, not the whole set.',
      },
      {
        title: 'Count without storing',
        say: 'To count unique visitors, a set stores every id. A HyperLogLog uses at most 12 KB for any count, with a standard error of 0.81 percent. You cannot list the members.',
        on: ['app', 'r'],
        flows: [
          { path: ['app', 'r'], label: 'PFADD uniq u91' },
          { path: ['app', 'r'], label: 'PFCOUNT', at: 1 },
          { path: ['r', 'app'], label: '~1.2 M', tone: 'ok', at: 2 },
        ],
        meters: [{ label: 'Memory', value: '12 KB', pct: 3 }],
        code: `PFADD uniq:2026-12-01 u91 u12 u44
PFCOUNT uniq:2026-12-01`,
        levers: [
          {
            label: 'Use a set for 50 M visitors',
            then: 'A set holds every id, so memory grows with the count. Fifty million ids is gigabytes. Use a set only when you must read the members back.',
            set: {
              hot: ['r'],
              fill: { r: 9 },
              tags: { r: 'set: every id' },
              meters: [{ label: 'Memory', value: 'GBs', pct: 95, bad: true }],
            },
          },
        ],
      },
      {
        title: 'Big keys block everyone',
        say: 'A hash with ten million fields is one key. DEL frees all that memory on the main thread, and every client waits. UNLINK removes the key at once and frees memory in the background.',
        on: ['app', 'r', 'c2', 'bg'],
        flows: [
          { path: ['app', 'r'], label: 'UNLINK big' },
          { path: ['r', 'bg'], label: 'free memory', tone: 'copy', at: 1 },
          { path: ['c2', 'r'], label: 'GET', at: 1.4 },
          { path: ['r', 'c2'], tone: 'ok', at: 2 },
        ],
        meters: [{ label: 'Wait for others', value: '< 1 ms', pct: 3 }],
        code: `UNLINK sessions:big
redis-cli --bigkeys`,
        inside:
          'Big keys hurt in more places: a snapshot, a replica sync and a Cluster slot all carry the weight. Find them with redis-cli --bigkeys or --memkeys. Prevent them by design: bucket one huge hash into many small ones, for example by user id modulo 100.',
        levers: [
          {
            label: 'Delete it with DEL',
            then: 'DEL frees the memory on the main thread. Other clients wait until it ends. Use UNLINK for big keys, and delete big collections in chunks.',
            set: {
              hot: ['r'],
              tags: { r: 'blocked' },
              flows: [
                { path: ['app', 'r'], label: 'DEL big' },
                { path: ['c2', 'r'], label: 'GET waits', tone: 'bad', at: 0.6 },
              ],
              meters: [{ label: 'Wait for others', value: '800 ms', pct: 90, bad: true }],
            },
          },
        ],
      },
      {
        title: 'KEYS blocks, SCAN walks',
        say: 'KEYS pattern walks every key in one command, so it blocks Redis. SCAN walks a little at a time with a cursor. It may return a key twice, so make the work safe to repeat.',
        on: ['app', 'r', 'c2'],
        flows: [
          { path: ['app', 'r'], label: 'SCAN 0 COUNT 200' },
          { path: ['r', 'app'], label: 'cursor 17', tone: 'ok', at: 1 },
          { path: ['app', 'r'], label: 'SCAN 17', at: 2 },
        ],
        code: `SCAN 0 MATCH sess:* COUNT 200
SCAN 17 MATCH sess:* COUNT 200
# stop when the cursor comes back as 0`,
        levers: [
          {
            label: 'Run KEYS sess:* in production',
            then: 'One command walks every key and nothing else runs. On a big database this is a visible outage. Use SCAN, or keep an index set of the keys you need.',
            set: {
              hot: ['r'],
              tags: { r: 'walking all keys' },
              flows: [
                { path: ['app', 'r'], label: 'KEYS sess:*' },
                { path: ['c2', 'r'], label: 'GET waits', tone: 'bad', at: 0.6 },
              ],
              meters: [{ label: 'Wait for others', value: '2 s', pct: 100, bad: true }],
            },
          },
        ],
      },
      {
        title: 'Choose by the question',
        say: 'Pick the type by the question you ask most: by key, by field, by rank, by recency, unique or count. Give every cache key a TTL. A hash field can also have its own TTL since Redis 7.4.',
        on: ['app', 'r'],
        flows: [{ path: ['app', 'r'], label: 'HEXPIRE otp' }],
        code: `HSET user:7 otp 482913
HEXPIRE user:7 300 FIELDS 1 otp`,
        levers: [
          {
            label: 'Forget the TTL on cache keys',
            then: 'Keys pile up until memory is full. Then the eviction policy, not you, decides what to drop. Set a TTL when you write a cache key.',
            set: { hot: ['r'], fill: { r: 9 }, tags: { r: 'no TTL, full' } },
          },
        ],
      },
    ],
    quiz: [
      {
        q: 'Why can KEYS * hurt production?',
        options: [
          'It returns keys in random order',
          'It runs on the main thread and walks every key',
          'It copies the keyspace to disk',
        ],
        answer: 1,
        why: 'Commands run one at a time. A command that walks every key makes all other clients wait. SCAN splits the walk into small steps.',
      },
      {
        q: 'What is the difference between UNLINK and DEL?',
        options: [
          'UNLINK frees the memory in a background thread',
          'UNLINK keeps the key for 60 seconds',
          'UNLINK works only on strings',
        ],
        answer: 0,
        why: 'Both remove the key. DEL also frees memory on the main thread, which blocks others on a big key.',
      },
      {
        q: 'Two requests update different fields of one user at the same time. Which design avoids a lost update?',
        options: ['One JSON string, read then write', 'A hash, HSET per field', 'A list of fields'],
        answer: 1,
        why: 'HSET changes one field at a time. With one JSON string, the second write replaces the first change.',
      },
      {
        q: 'You count unique visitors, and a 1 percent error is fine. What do you use?',
        options: ['HyperLogLog', 'A set of all ids', 'A sorted set'],
        answer: 0,
        why: 'A HyperLogLog needs at most 12 KB for any count. A set grows with every visitor.',
      },
      {
        q: 'Which command returns the top three of a leaderboard?',
        options: ['ZRANGE board 0 2 REV WITHSCORES', 'LRANGE board 0 2', 'SMEMBERS board'],
        answer: 0,
        why: 'A sorted set orders by score. A range read with REV gives the highest first.',
      },
    ],
    explain: {
      prompt:
        'A teammate wants to store users as JSON strings and list sessions with KEYS. Explain what you would change, and why.',
      points: [
        'Commands run one at a time, so cost is shared',
        'A hash updates one field without a read-modify-write race',
        'KEYS blocks, SCAN walks with a cursor and may repeat',
        'DEL on a big key blocks, UNLINK frees in the background',
        'Pick the type by the question you ask most',
      ],
    },
    drill: {
      task: 'Build a small leaderboard and a unique-visitor counter in a Spring Boot test with a real Redis.',
      done: [
        'The top 3 come back in the right order after ZINCRBY',
        'The visitor count is within 2 percent for 100,000 ids',
        'A scan test lists every key once, even when the result has duplicates',
        'A 5 MB value is rejected by your own size check',
      ],
    },
    cards: [
      {
        id: 'c1',
        q: 'Why is a hash better than a JSON string for a user object?',
        a: 'You change one field at a time, with no read-modify-write race.',
      },
      {
        id: 'c2',
        q: 'KEYS or SCAN in production?',
        a: 'SCAN. KEYS walks every key in one command and blocks Redis.',
      },
      {
        id: 'c3',
        q: 'DEL or UNLINK for a key with millions of members?',
        a: 'UNLINK. It frees the memory in a background thread.',
      },
      {
        id: 'c4',
        q: 'What does a HyperLogLog trade away?',
        a: 'Exactness (0.81 percent error) and the member list. It needs at most 12 KB.',
      },
      {
        id: 'c5',
        q: 'Cost of a sorted set range read?',
        a: 'O(log N + M), where M is the number of members returned.',
      },
    ],
    sources: [
      { label: 'Redis, data types', url: 'https://redis.io/docs/latest/develop/data-types/' },
      { label: 'Redis, UNLINK', url: 'https://redis.io/docs/latest/commands/unlink/' },
      { label: 'Redis, SCAN', url: 'https://redis.io/docs/latest/commands/scan/' },
      {
        label: 'Redis, HyperLogLog',
        url: 'https://redis.io/docs/latest/develop/data-types/probabilistic/hyperloglogs/',
      },
      {
        label: 'Redis, memory optimization',
        url: 'https://redis.io/docs/latest/operate/oss_and_stack/management/optimization/memory-optimization/',
      },
    ],
  },
  {
    id: 'write-through-and-write-behind',
    station: 'Write-through and write-behind',
    title: 'Write-through and write-behind',
    minutes: 28,
    hook: 'Two ways to write both stores. One is safe but slower. The other is fast and can lose a write.',
    nodes: [
      { id: 'app', kind: 'svc', x: 75, y: 225, label: 'App' },
      { id: 'r', kind: 'cache', x: 290, y: 90, label: 'Redis' },
      { id: 'db', kind: 'db', x: 535, y: 235, label: 'Database' },
      { id: 'w', kind: 'worker', x: 320, y: 365, label: 'Flusher' },
    ],
    edges: [
      ['app', 'r'],
      ['app', 'db'],
      ['r', 'w'],
      ['w', 'db'],
    ],
    steps: [
      {
        title: 'Three ways to write',
        say: 'Cache-aside deletes the key after a database write. Write-through writes the cache and the database in one call. Write-behind writes the cache now and the database later.',
        on: ['app', 'r', 'db'],
        tags: { r: 'cache-aside' },
        flows: [
          { path: ['app', 'db'], label: 'UPDATE 120' },
          { path: ['app', 'r'], label: 'DEL', tone: 'bad', at: 1.2 },
        ],
      },
      {
        title: 'Write-through',
        say: 'Write-through writes the database, then the cache, in one call. The cache is always warm for keys you wrote. The cost: each write pays for two stores, and there are two things that can fail.',
        on: ['app', 'r', 'db'],
        tags: { db: '120', r: '120' },
        flows: [
          { path: ['app', 'db'], label: 'UPDATE 120' },
          { path: ['app', 'r'], label: 'SET 120', tone: 'copy', at: 1.2 },
        ],
        code: `repo.updatePrice(7, 120);   // database first, it is the truth
redis.set("product:7", json(p), Duration.ofMinutes(10));`,
      },
      {
        title: 'Two writes, no transaction',
        say: 'Redis and the database cannot commit together. If the second write fails, they disagree. Write the database first, because it is the truth. Then handle a cache failure on purpose.',
        on: ['app', 'r', 'db'],
        tags: { db: '120', r: '120' },
        flows: [
          { path: ['app', 'db'], label: 'UPDATE 120' },
          { path: ['app', 'r'], label: 'SET 120', tone: 'copy', at: 1.2 },
        ],
        levers: [
          {
            label: 'Redis fails after the commit',
            then: 'The database says 120, Redis says 100, and no error reaches the user. On a cache error, delete the key and retry. Keep a TTL, so stale data ends.',
            set: {
              hot: ['r'],
              tags: { db: '120', r: '100' },
              flows: [
                { path: ['app', 'db'], label: 'UPDATE 120' },
                { path: ['app', 'r'], label: 'timeout', tone: 'bad', at: 1.2 },
              ],
            },
          },
          {
            label: 'Write the cache first',
            then: 'If the database write fails, Redis holds a price that never existed. Readers see it until the TTL ends. So the database goes first.',
            set: {
              hot: ['r'],
              tags: { db: '100', r: '120, not saved' },
              flows: [
                { path: ['app', 'r'], label: 'SET 120', tone: 'copy' },
                { path: ['app', 'db'], label: 'rolled back', tone: 'bad', at: 1.2 },
              ],
            },
          },
        ],
      },
      {
        title: 'Two writers, two orders',
        say: 'Two writers update the same row. The database sees 100 and then 120. Redis sees 120 and then 100. Now they disagree until the TTL ends, and no error is raised.',
        on: ['app', 'r', 'db'],
        hot: ['r'],
        tags: { db: '120', r: '100' },
        flows: [
          { path: ['app', 'db'], label: '100' },
          { path: ['app', 'db'], label: '120', at: 0.5 },
          { path: ['app', 'r'], label: 'SET 120', tone: 'copy', at: 1.3 },
          { path: ['app', 'r'], label: 'SET 100', tone: 'bad', at: 2.1 },
        ],
        inside:
          'A set can be made safe only if it carries a version. A short script compares the stored version with the new one, and writes only when the new one is higher. The other fix is to serialize the writers of one key, with a lock or one queue per key.',
        levers: [
          {
            label: 'Delete the key, do not set it',
            then: 'A delete cannot leave a wrong value behind. The next read loads the truth from the database. Under concurrent writers, delete is safer than set.',
            set: {
              tags: { db: '120', r: 'empty' },
              hot: ['db'],
              flows: [
                { path: ['app', 'db'], label: '120' },
                { path: ['app', 'r'], label: 'DEL', tone: 'ok', at: 1.2 },
              ],
            },
          },
        ],
      },
      {
        title: 'Write-behind',
        say: 'The app writes only to Redis and answers at once. A worker copies the change to the database later. Writes are fast, and the database sees fewer, bigger writes.',
        on: ['app', 'r', 'w', 'db'],
        flows: [
          { path: ['app', 'r'], label: 'SET 120' },
          { path: ['r', 'app'], label: 'OK', tone: 'ok', at: 0.9 },
          { path: ['r', 'w'], label: 'batch', tone: 'copy', at: 1.8 },
          { path: ['w', 'db'], label: 'UPSERT', at: 2.8 },
        ],
        meters: [
          { label: 'Write time', value: '1 ms', pct: 4 },
          { label: 'Database writes', value: 'batched', pct: 20 },
        ],
      },
      {
        title: 'The loss window',
        say: 'Until the flusher runs, the change exists only in Redis. If Redis loses it, the user was told the write worked, and it is gone. AOF and replicas narrow this window. They do not close it.',
        on: ['app', 'r', 'w', 'db'],
        hot: ['r'],
        tags: { r: 'not flushed' },
        flows: [
          { path: ['app', 'r'], label: 'SET 120' },
          { path: ['r', 'app'], label: 'OK', tone: 'ok', at: 0.9 },
        ],
        levers: [
          {
            label: 'Redis crashes before the flush',
            then: 'Every change not yet in the database is lost. This is fine for view counters. It is never fine for orders or money.',
            set: {
              down: ['r'],
              cut: [
                ['app', 'r'],
                ['r', 'w'],
              ],
              tags: { r: 'unflushed lost' },
              hot: ['app'],
              meters: [{ label: 'Acked, then lost', value: 'last seconds', pct: 60, bad: true }],
            },
          },
        ],
      },
      {
        title: 'Make the flush safe',
        say: 'Do not keep the queue in app memory. Write the value and a change entry to a Redis stream in one transaction. The worker reads the stream, writes the database, then acknowledges.',
        on: ['app', 'r', 'w', 'db'],
        flows: [
          { path: ['app', 'r'], label: 'MULTI HSET XADD' },
          { path: ['r', 'w'], label: 'XREADGROUP', tone: 'copy', at: 1.5 },
          { path: ['w', 'db'], label: 'UPSERT', at: 2.5 },
          { path: ['w', 'r'], label: 'XACK', tone: 'ok', at: 3.5 },
        ],
        code: `MULTI
HSET product:7 price 120
XADD flush:products * id 7 price 120
EXEC`,
        inside:
          'If the worker dies before XACK, the entry stays pending and another worker claims it later. So a change is written at least once, maybe twice. That is why the database write must be an upsert that is safe to repeat. In Cluster, give both keys the same hash tag so they share a slot.',
      },
      {
        title: 'Order and duplicates',
        say: 'A retry can run an old change after a newer one. Guard with a version: the database accepts a change only if its version is higher. Repeats and late arrivals then do nothing.',
        on: ['w', 'db'],
        tags: { db: 'version 5' },
        flows: [
          { path: ['w', 'db'], label: 'v5 price 130' },
          { path: ['w', 'db'], label: 'v4 late retry', tone: 'bad', at: 1.2 },
        ],
        code: `UPDATE product SET price = :price, version = :v
WHERE id = :id AND version < :v;`,
        levers: [
          {
            label: 'Skip the version check',
            then: 'A late retry of version 4 overwrites version 5. The database now holds an old price, and nothing reports it.',
            set: {
              hot: ['db'],
              tags: { db: 'old price' },
              flows: [
                { path: ['w', 'db'], label: 'v5 price 130' },
                { path: ['w', 'db'], label: 'v4 price 120', tone: 'bad', at: 1.2 },
              ],
            },
          },
        ],
      },
      {
        title: 'The backlog',
        say: 'If the flusher is slower than the writers, the stream grows in memory. Watch its length and the age of its oldest entry. When the lag passes a limit, slow down or refuse writes.',
        on: ['app', 'r', 'w', 'db'],
        fill: { r: 4 },
        tags: { r: 'backlog 10 k' },
        flows: [
          { path: ['app', 'r'], label: 'XADD' },
          { path: ['r', 'w'], label: 'XREADGROUP', at: 1 },
        ],
        meters: [{ label: 'Oldest entry', value: '3 s', pct: 10 }],
        levers: [
          {
            label: 'Flusher down for an hour',
            then: 'The stream grows until Redis memory is full. Then writes fail, or eviction runs. Alert on lag long before that, and stop accepting writes at a limit.',
            set: {
              down: ['w'],
              hot: ['r'],
              fill: { r: 9 },
              tags: { r: 'backlog 4 M' },
              meters: [
                { label: 'Redis memory', value: '96 %', pct: 96, bad: true },
                { label: 'Oldest entry', value: '1 h', pct: 100, bad: true },
              ],
            },
          },
          {
            label: 'Cap the stream with MAXLEN',
            then: 'MAXLEN drops the oldest entries, even if they never reached the database. You traded memory for lost writes. Prefer back-pressure to trimming.',
            set: {
              hot: ['r'],
              fill: { r: 6 },
              tags: { r: 'oldest dropped' },
              meters: [{ label: 'Lost changes', value: 'silent', pct: 70, bad: true }],
            },
          },
        ],
      },
      {
        title: 'Which one, when',
        say: 'Mostly reads, mixed writers: cache-aside. One writer per key, cache must be warm: write-through. Huge write rate and a small loss is fine, such as counters: write-behind.',
        on: ['app', 'r', 'db', 'w'],
        tags: { r: 'choose' },
      },
    ],
    quiz: [
      {
        q: 'In write-through, which store do you write first?',
        options: [
          'The cache, because it is faster',
          'The database, because it is the truth',
          'Both at once, in a transaction',
        ],
        answer: 1,
        why: 'If the second write fails, a missing cache value is harmless and a cache value that never reached the database is a lie. Redis and a database cannot share one transaction.',
      },
      {
        q: 'What is the main risk of write-behind?',
        options: [
          'The cache gets cold',
          'An acknowledged write is lost if Redis fails before the flush',
          'Reads become slower',
        ],
        answer: 1,
        why: 'The user is told the write succeeded while it exists only in Redis. AOF and replicas reduce the window and do not remove it.',
      },
      {
        q: 'Why must the flusher write an upsert guarded by a version?',
        options: [
          'Entries can arrive twice or late',
          'Redis streams are unordered',
          'The database needs it for indexes',
        ],
        answer: 0,
        why: 'A pending entry is delivered again after a crash. A guard like WHERE version < :v makes a repeat or a late entry harmless.',
      },
      {
        q: 'Two writers use SET on the same key and finish in a different order than in the database. What is the safest change?',
        options: [
          'Make the TTL longer',
          'Delete the key after the database write',
          'Add a second Redis',
        ],
        answer: 1,
        why: 'A delete cannot leave a wrong value. The next read loads the truth.',
      },
      {
        q: 'Which data fits write-behind best?',
        options: ['Page view counters', 'Payment records', 'Stock reservations'],
        answer: 0,
        why: 'Losing a few counts is acceptable. Losing a payment is not.',
      },
    ],
    explain: {
      prompt:
        'Explain write-through and write-behind to a teammate, and say when you would refuse write-behind.',
      points: [
        'Write-through: database first, then cache',
        'No shared transaction, so handle a cache failure on purpose',
        'Concurrent writers can leave the cache wrong; delete or version',
        'Write-behind: fast ack, flush later, loss window',
        'Stream plus idempotent versioned upsert, and watch the backlog',
      ],
    },
    drill: {
      task: 'Build a write-behind counter for page views: Redis stream in front, a worker writing batches to PostgreSQL.',
      done: [
        'Killing the worker mid-batch and restarting gives the right final count',
        'Replaying the same entry twice does not double the count',
        'A metric shows the stream length and the oldest entry age',
        'At a set lag limit the endpoint answers 503 instead of growing memory',
      ],
    },
    cards: [
      {
        id: 'c1',
        q: 'Write-through order of writes?',
        a: 'Database first, then cache. On a cache error, delete the key and retry.',
      },
      {
        id: 'c2',
        q: 'Main risk of write-behind?',
        a: 'Acknowledged writes are lost if Redis fails before the flush.',
      },
      {
        id: 'c3',
        q: 'How do you make the flush safe to repeat?',
        a: 'A stream plus a worker that upserts with a version guard (WHERE version < :v).',
      },
      {
        id: 'c4',
        q: 'Why prefer back-pressure to MAXLEN on a flush stream?',
        a: 'MAXLEN drops the oldest entries, even if they never reached the database.',
      },
      {
        id: 'c5',
        q: 'Which of the three patterns is the safest default?',
        a: 'Cache-aside: write the database, delete the key.',
      },
    ],
    sources: [
      {
        label: 'Redis, transactions',
        url: 'https://redis.io/docs/latest/develop/using-commands/transactions/',
      },
      { label: 'Redis, streams', url: 'https://redis.io/docs/latest/develop/data-types/streams/' },
      {
        label: 'Redis, persistence',
        url: 'https://redis.io/docs/latest/operate/oss_and_stack/management/persistence/',
      },
    ],
  },
  {
    id: 'rate-limiting',
    station: 'Rate limiting',
    title: 'Rate limiting that survives a crash',
    minutes: 30,
    hook: 'One counter in Redis is easy. Making it atomic, exact and safe when Redis is down is the real work.',
    nodes: [
      { id: 'cl', kind: 'client', x: 70, y: 230, label: 'Client' },
      { id: 'a1', kind: 'svc', x: 275, y: 85, label: 'API node 1' },
      { id: 'a2', kind: 'svc', x: 300, y: 365, label: 'API node 2' },
      { id: 'r', kind: 'cache', x: 530, y: 225, label: 'Redis' },
    ],
    edges: [
      ['cl', 'a1'],
      ['cl', 'a2'],
      ['a1', 'r'],
      ['a2', 'r'],
    ],
    steps: [
      {
        title: 'Count in one place',
        say: 'The limit is 100 requests a minute. With two API nodes counting in memory, one user gets 200. Put the counter in Redis, so every node adds to the same number.',
        on: ['cl', 'a1', 'a2', 'r'],
        hot: ['r'],
        tags: { r: 'count 57' },
        flows: [
          { path: ['cl', 'a1'], label: 'request' },
          { path: ['cl', 'a2'], label: 'request', at: 0.4 },
          { path: ['a1', 'r'], label: 'INCR', at: 1.2 },
          { path: ['a2', 'r'], label: 'INCR', at: 1.6 },
        ],
        levers: [
          {
            label: 'Count in each node',
            then: 'Each node allows 100, so the user gets 200. The more nodes you add, the weaker the limit becomes. A shared counter keeps one number.',
            set: {
              hot: ['a1', 'a2'],
              tags: { a1: '100', a2: '100' },
              flows: burst(['cl', 'a1'], 3, 'ok').concat(burst(['cl', 'a2'], 3, 'ok', 0.22)),
              meters: [{ label: 'Allowed per minute', value: '200', pct: 100, bad: true }],
            },
          },
        ],
      },
      {
        title: 'Fixed window counter',
        say: 'One key per user and minute. INCR adds one and returns the new count. Over the limit, answer 429. The key expires with its window.',
        on: ['a1', 'r'],
        flows: [
          { path: ['a1', 'r'], label: 'INCR rl:u7' },
          { path: ['r', 'a1'], label: '58', tone: 'ok', at: 1 },
        ],
        code: `INCR rl:u7:29404820
EXPIRE rl:u7:29404820 60`,
      },
      {
        title: 'INCR then EXPIRE can leave a key forever',
        say: 'These are two commands. If the app dies between them, the key has no TTL. The counter never resets, and the user is blocked for good. Make the two one step.',
        on: ['a1', 'r'],
        flows: [
          { path: ['a1', 'r'], label: 'INCR' },
          { path: ['a1', 'r'], label: 'EXPIRE', at: 1.2 },
        ],
        code: `local n = redis.call('INCR', KEYS[1])
if n == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
return n`,
        inside:
          'A script runs as one unit: no other command runs in between. From Redis 7.0, EXPIRE also takes NX, which sets a TTL only if the key has none. So MULTI, INCR key, EXPIRE key 60 NX, EXEC also works.',
        levers: [
          {
            label: 'App dies between the two calls',
            then: 'The key stays with no TTL. After the limit, this user gets 429 forever. Run INCR and EXPIRE in one script, or in one MULTI and EXEC block.',
            set: {
              down: ['a1'],
              hot: ['r'],
              tags: { r: 'no TTL' },
              flows: [{ path: ['a1', 'r'], label: 'INCR' }],
              meters: [{ label: 'User blocked for', value: 'forever', pct: 100, bad: true }],
            },
          },
        ],
      },
      {
        title: 'The edge burst',
        say: 'A fixed window resets at a clock time. 100 requests at 11:59:59 and 100 at 12:00:00 are all allowed. That is 200 in two seconds. A fixed window can allow up to twice the limit at the edge.',
        on: ['cl', 'a1', 'r'],
        flows: [
          { path: ['cl', 'a1'], label: '100 at 11:59:59' },
          { path: ['a1', 'r'], label: 'INCR', at: 1 },
        ],
        levers: [
          {
            label: 'Burst before and after edge',
            then: 'Both bursts fit in their own window, so both pass. The limit is per window, not per any 60 seconds. If that matters, use a sliding window or a token bucket.',
            set: {
              hot: ['r'],
              tags: { r: '200 in 2 s' },
              flows: burst(['cl', 'a1'], 3, 'ok').concat(
                burst(['cl', 'a1'], 3, 'ok', 0.22).map((f) => ({ ...f, at: (f.at ?? 0) + 1.5 })),
              ),
              meters: [{ label: 'Seen in 2 s', value: '200', pct: 100, bad: true }],
            },
          },
        ],
      },
      {
        title: 'Sliding window log',
        say: 'Keep each request time in a sorted set. Drop entries older than the window, then count the rest. The limit is exact. The price is memory: one entry for every request.',
        on: ['a1', 'r'],
        tags: { r: 'sorted set' },
        flows: [
          { path: ['a1', 'r'], label: 'ZREMRANGEBYSCORE' },
          { path: ['a1', 'r'], label: 'ZCARD', at: 1 },
          { path: ['a1', 'r'], label: 'ZADD', at: 2 },
        ],
        code: `local t = redis.call('TIME')
local now = t[1] * 1000 + math.floor(t[2] / 1000)
redis.call('ZREMRANGEBYSCORE', KEYS[1], 0, now - ARGV[1])
if redis.call('ZCARD', KEYS[1]) >= tonumber(ARGV[2]) then
  return 0
end
redis.call('ZADD', KEYS[1], now, ARGV[3])
redis.call('PEXPIRE', KEYS[1], ARGV[1])
return 1`,
        inside:
          'Redis runs the whole script with no other command in between, so the count and the add are one step. The member must be unique, such as a request id. Two requests in the same millisecond with the same member would count once. The time comes from Redis, so nodes with different clocks agree.',
      },
      {
        title: 'Token bucket',
        say: 'A bucket holds up to 20 tokens and refills at a steady rate. Each request takes one token. Bursts pass up to the bucket size, then the rate is steady. It needs only two fields per user.',
        on: ['cl', 'a1', 'r'],
        tags: { r: 'tokens, ts' },
        flows: [
          { path: ['a1', 'r'], label: 'EVALSHA bucket' },
          { path: ['r', 'a1'], label: '1 = allowed', tone: 'ok', at: 1 },
        ],
        code: `local t = redis.call('TIME')
local now = t[1] * 1000 + math.floor(t[2] / 1000)
local cap, rate = tonumber(ARGV[1]), tonumber(ARGV[2])
local b = redis.call('HMGET', KEYS[1], 'tokens', 'ts')
local tokens = tonumber(b[1]) or cap
local ts = tonumber(b[2]) or now
tokens = math.min(cap, tokens + (now - ts) * rate)
local ok = tokens >= 1
if ok then tokens = tokens - 1 end
redis.call('HSET', KEYS[1], 'tokens', tokens, 'ts', now)
redis.call('PEXPIRE', KEYS[1], 60000)
return ok and 1 or 0`,
        levers: [
          {
            label: 'Client sends 25 at once',
            then: 'The first 20 pass and empty the bucket. The next 5 get 429. After that, one request passes for each refill step. The burst is allowed, and bounded.',
            set: {
              hot: ['r'],
              tags: { r: '0 tokens' },
              flows: [
                ...burst(['cl', 'a1'], 4, 'ok', 0.15),
                ...burst(['cl', 'a1'], 3, 'bad', 0.15).map((f) => ({
                  ...f,
                  at: (f.at ?? 0) + 0.8,
                })),
              ],
              meters: [
                { label: 'Passed', value: '20 of 25', pct: 80 },
                { label: 'Refused', value: '5', pct: 20, bad: true },
              ],
            },
          },
        ],
      },
      {
        title: 'Why a script, not app code',
        say: 'Do not GET the count, add in Java, then SET. Two requests read the same value and both pass. A script runs on Redis as one step, so read, decide and write cannot interleave.',
        on: ['a1', 'a2', 'r'],
        flows: [
          { path: ['a1', 'r'], label: 'EVAL', tone: 'ok' },
          { path: ['a2', 'r'], label: 'EVAL', tone: 'ok', at: 1.2 },
        ],
        levers: [
          {
            label: 'Check in app code',
            then: 'Both nodes read 99 and both allow. The limit was 100, and 101 got through. Under load this happens all the time. Move the check into the script.',
            set: {
              hot: ['r'],
              tags: { r: 'both saw 99' },
              flows: [
                { path: ['a1', 'r'], label: 'GET 99' },
                { path: ['a2', 'r'], label: 'GET 99', at: 0.2 },
                { path: ['a1', 'r'], label: 'SET 100', tone: 'bad', at: 1.2 },
                { path: ['a2', 'r'], label: 'SET 100', tone: 'bad', at: 1.5 },
              ],
            },
          },
        ],
      },
      {
        title: 'A pipeline is not atomic',
        say: 'A pipeline sends many commands in one trip. It saves round trips and nothing else. Other clients commands can run between yours. MULTI and EXEC run as one block. A script also does, and it can branch.',
        on: ['a1', 'a2', 'r'],
        flows: [
          { path: ['a1', 'r'], label: 'ZCARD' },
          { path: ['a2', 'r'], label: 'ZADD', tone: 'bad', at: 0.7 },
          { path: ['a1', 'r'], label: 'ZADD', at: 1.4 },
        ],
        levers: [
          {
            label: 'Use a pipeline for check and add',
            then: 'Node 2 added a request between the check and the add of node 1. The check was out of date before the add ran. Use a script for check-then-act.',
            set: {
              hot: ['r'],
              tags: { r: 'interleaved' },
              meters: [{ label: 'Over the limit by', value: '+1', pct: 30, bad: true }],
            },
          },
        ],
      },
      {
        title: 'Say no clearly',
        say: 'Answer 429 with a Retry-After header, so good clients wait. Key by user or API key, not only by IP: an office shares one IP. Add a wider limit by IP for anonymous traffic.',
        on: ['cl', 'a1', 'r'],
        flows: [
          { path: ['cl', 'a1'], label: 'request' },
          { path: ['a1', 'r'], label: 'limit check', at: 1 },
          { path: ['a1', 'cl'], label: '429 Retry-After', tone: 'bad', at: 2 },
        ],
        code: `HTTP/1.1 429 Too Many Requests
Retry-After: 12`,
      },
      {
        title: 'When Redis is down',
        say: 'Decide before it happens. Fail open: allow traffic and keep a small in-memory limit per node. Fail closed: refuse. Use closed for login and paid SMS. Use open for normal reads.',
        on: ['cl', 'a1', 'a2', 'r'],
        down: ['r'],
        cut: [
          ['a1', 'r'],
          ['a2', 'r'],
        ],
        tags: { r: 'timeout' },
        flows: [{ path: ['cl', 'a1'], label: 'request' }],
        levers: [
          {
            label: 'Fail open with a local limit',
            then: 'Each node keeps its own small limit while Redis is down. The limit is weaker, and the API stays up. Use a short timeout, so requests do not wait for Redis.',
            set: {
              hot: ['a1', 'a2'],
              tags: { a1: 'local limit', a2: 'local limit' },
              flows: [
                { path: ['cl', 'a1'], label: 'request' },
                { path: ['a1', 'cl'], label: '200', tone: 'ok', at: 1 },
              ],
            },
          },
          {
            label: 'Fail closed on login',
            then: 'No counter means no guarantee against password guessing, so refuse. A short outage of login is cheaper than an open door.',
            set: {
              hot: ['a1'],
              flows: [
                { path: ['cl', 'a1'], label: 'login' },
                { path: ['a1', 'cl'], label: '503', tone: 'bad', at: 1 },
              ],
            },
          },
        ],
      },
    ],
    quiz: [
      {
        q: 'You run INCR and then EXPIRE as two calls. What can go wrong?',
        options: [
          'The counter goes negative',
          'The app dies between them and the key has no TTL',
          'EXPIRE resets the count to zero',
        ],
        answer: 1,
        why: 'The key then never resets and the user stays blocked. Use one script, or MULTI with EXPIRE key seconds NX.',
      },
      {
        q: 'What is the weakness of a fixed window counter?',
        options: [
          'It needs a lot of memory',
          'It can allow up to twice the limit around the window edge',
          'It cannot be shared by two nodes',
        ],
        answer: 1,
        why: 'A burst before and a burst after the reset are counted in two different windows.',
      },
      {
        q: 'Why is a sliding window check done in a Lua script?',
        options: [
          'Lua is faster than Java',
          'The count and the add must not interleave with other clients',
          'Redis cannot run ZCARD outside a script',
        ],
        answer: 1,
        why: 'A script runs as one step. Without it, two requests could both see 99 and both add one.',
      },
      {
        q: 'Is a pipeline atomic?',
        options: [
          'Yes, every command runs together',
          'No, it only saves round trips',
          'Only when it has more than 10 commands',
        ],
        answer: 1,
        why: 'Other clients commands can run between pipelined commands. MULTI and EXEC, or a script, give one block.',
      },
      {
        q: 'Redis is down. What do you do for the login endpoint?',
        options: ['Fail open', 'Fail closed, or use a strict local limit', 'Retry forever'],
        answer: 1,
        why: 'Login limits protect against password guessing. Normal reads can fail open.',
      },
    ],
    explain: {
      prompt:
        'Design a per-user limit of 100 requests a minute for 4 API nodes. Say which algorithm, why, and what happens when Redis is down.',
      points: [
        'A shared counter in Redis, not per node memory',
        'Atomic check and update in one script',
        'Fixed window edge burst, and the alternatives',
        'Token bucket for bursts with a steady rate',
        'Fail open or closed, decided per endpoint',
      ],
    },
    drill: {
      task: 'Add a token bucket limiter to one endpoint of your Spring Boot project, using a Lua script.',
      done: [
        'A test with 200 parallel requests lets exactly the limit through',
        'A killed app between calls leaves no key without a TTL',
        'Responses carry 429 and a Retry-After header',
        'With Redis stopped, the endpoint follows your open or closed choice',
      ],
    },
    cards: [
      {
        id: 'c1',
        q: 'Why does a counter belong in Redis, not in each node?',
        a: 'With N nodes, each counting alone, the user gets N times the limit.',
      },
      {
        id: 'c2',
        q: 'How do you avoid a key with no TTL?',
        a: 'Run INCR and EXPIRE in one script, or MULTI with EXPIRE key seconds NX.',
      },
      { id: 'c3', q: 'Fixed window flaw?', a: 'Up to twice the limit around the window edge.' },
      {
        id: 'c4',
        q: 'Is a pipeline atomic?',
        a: 'No. MULTI/EXEC or a script gives one atomic block.',
      },
      {
        id: 'c5',
        q: 'Fail open or closed?',
        a: 'Decide per endpoint: closed for login and paid actions, open for normal reads.',
      },
    ],
    sources: [
      { label: 'Redis, EXPIRE', url: 'https://redis.io/docs/latest/commands/expire/' },
      {
        label: 'Redis, scripting with Lua',
        url: 'https://redis.io/docs/latest/develop/programmability/eval-intro/',
      },
      {
        label: 'Redis, transactions',
        url: 'https://redis.io/docs/latest/develop/using-commands/transactions/',
      },
      {
        label: 'Redis, sorted sets',
        url: 'https://redis.io/docs/latest/develop/data-types/sorted-sets/',
      },
    ],
  },
  {
    id: 'locks-and-fencing',
    station: 'Locks and fencing',
    title: 'Locks, and why they need fencing',
    minutes: 30,
    hook: 'SET NX PX is a good lock until a process pauses. A fencing token is what makes it safe.',
    nodes: [
      { id: 'a', kind: 'svc', x: 70, y: 110, label: 'Client A' },
      { id: 'b', kind: 'svc', x: 70, y: 340, label: 'Client B' },
      { id: 'r', kind: 'lock', x: 290, y: 225, label: 'Lock key' },
      { id: 's', kind: 'db', x: 535, y: 110, label: 'Storage' },
      { id: 'rep', kind: 'cache', x: 535, y: 340, label: 'Replica or Redis 2' },
    ],
    edges: [
      ['a', 'r'],
      ['b', 'r'],
      ['a', 's'],
      ['b', 's'],
      ['r', 'rep'],
      ['a', 'rep'],
      ['b', 'rep'],
    ],
    steps: [
      {
        title: 'Why a lock',
        say: 'Two workers start the nightly settlement. It must run once. A lock lets one worker in. Redis can hold that lock, because one SET command is atomic.',
        on: ['a', 'b', 'r'],
        flows: [
          { path: ['a', 'r'], label: 'try lock' },
          { path: ['b', 'r'], label: 'try lock', at: 0.3 },
        ],
      },
      {
        title: 'Take it with SET NX PX',
        say: 'NX sets the key only if it is absent. PX 30000 expires it after 30 seconds, so a dead worker cannot hold it forever. The value is a random token that only A knows.',
        on: ['a', 'b', 'r'],
        hot: ['r'],
        tags: { r: 'owner A' },
        flows: [
          { path: ['a', 'r'], label: 'SET NX PX', tone: 'ok' },
          { path: ['b', 'r'], label: 'nil', tone: 'bad', at: 1.1 },
        ],
        code: 'SET lock:settle 9f3c-a1 NX PX 30000',
      },
      {
        title: 'Release only your own',
        say: 'Release by comparing the token and deleting, in one script. A plain DEL can remove a lock that now belongs to someone else.',
        on: ['a', 'b', 'r'],
        tags: { r: 'owner A' },
        flows: [{ path: ['a', 'r'], label: 'EVAL compare, DEL', tone: 'ok' }],
        code: `if redis.call('GET', KEYS[1]) == ARGV[1] then
  return redis.call('DEL', KEYS[1])
end
return 0`,
        inside:
          'Redis 8.4 adds DELEX key IFEQ token, which does the compare and the delete in one command. On older versions, use the Lua script. You need one of them because GET then DEL as two calls could run after the lock changed hands.',
        levers: [
          {
            label: 'Release with a plain DEL',
            then: 'A is slow. Its lock expired and B took it. A finishes and sends DEL, which removes B lock. Now C can enter while B still works.',
            set: {
              hot: ['r'],
              tags: { r: 'owner B, deleted' },
              flows: [
                { path: ['a', 'r'], label: 'DEL', tone: 'bad' },
                { path: ['b', 'r'], label: 'holds lock', at: 1.2 },
              ],
            },
          },
        ],
      },
      {
        title: 'The pause problem',
        say: 'A pauses for longer than 30 seconds, for example a long GC or a slow call. The lock expires and B takes it. A wakes up, still believes it holds the lock, and writes.',
        on: ['a', 'b', 'r', 's'],
        tags: { r: 'expired', a: 'thinks it holds', b: 'holds' },
        flows: [
          { path: ['b', 's'], label: 'write B', tone: 'ok' },
          { path: ['a', 's'], label: 'write A', tone: 'bad', at: 1.5 },
        ],
        meters: [{ label: 'A paused for', value: '35 s', pct: 85, bad: true }],
        inside:
          'The lock lives in Redis. The storage does not know about it. A has no way to hear that its lock expired while it was paused. A watchdog that renews the TTL cannot run in a paused process either. Renewal helps with slow work, not with a frozen client.',
        levers: [
          {
            label: 'Make the TTL longer',
            then: 'A longer TTL makes it less likely that a pause outlasts it. It also makes a crashed worker block others for longer. It never makes the overlap impossible.',
            set: {
              tags: { r: 'TTL 10 min', a: 'paused' },
              hot: ['r'],
              meters: [{ label: 'Crashed owner blocks', value: '10 min', pct: 90, bad: true }],
            },
          },
        ],
      },
      {
        title: 'A fencing token',
        say: 'Give each lock grant a number that only grows. The storage remembers the highest number it has seen and refuses lower ones. A late write from A carries an old number and is refused.',
        on: ['a', 'b', 'r'],
        tags: { r: 'token 34' },
        flows: [
          { path: ['a', 'r'], label: 'token 33', tone: 'copy' },
          { path: ['b', 'r'], label: 'token 34', tone: 'ok', at: 1.2 },
        ],
        code: `if redis.call('SET', KEYS[1], ARGV[1], 'NX', 'PX', ARGV[2]) then
  return redis.call('INCR', KEYS[2])
end
return 0`,
        inside:
          'The keys carry a hash tag, such as lock:{settle} and fence:{settle}, so they share one slot in a Cluster and the script may touch both. The counter must never go backwards. If Redis loses it in a failover, tokens repeat. A database sequence or a version column is a sturdier source.',
      },
      {
        title: 'The storage checks it',
        say: 'The check must live where the write lands. The storage compares the token with the last one it accepted. A late write from A fails, even though A still thinks it holds the lock.',
        on: ['a', 'b', 's'],
        tags: { s: 'last token 34' },
        flows: [
          { path: ['b', 's'], label: 'token 34 ok', tone: 'ok' },
          { path: ['a', 's'], label: 'token 33 refused', tone: 'bad', at: 1.5 },
        ],
        code: `UPDATE settlement SET state = :s, fence = :f
WHERE id = :id AND fence < :f;`,
        levers: [
          {
            label: 'Storage ignores the token',
            then: 'Without a check in the storage, the number does nothing. A is not listening to Redis any more, so only the storage can stop it.',
            set: {
              hot: ['s'],
              tags: { s: 'accepts both' },
              flows: [
                { path: ['b', 's'], label: 'write B', tone: 'ok' },
                { path: ['a', 's'], label: 'write A', tone: 'bad', at: 1.5 },
              ],
            },
          },
        ],
      },
      {
        title: 'Failover breaks the promise',
        say: 'A takes the lock on the primary. The primary crashes before the replica gets the key. The replica becomes primary. B takes the same lock. Replication is asynchronous, so this can happen.',
        on: ['a', 'b', 'r', 'rep'],
        hot: ['rep'],
        tags: { r: 'crashed', rep: 'new primary' },
        down: ['r'],
        flows: [
          { path: ['a', 'r'], label: 'SET NX', tone: 'ok' },
          { path: ['b', 'rep'], label: 'SET NX', tone: 'ok', at: 1.6 },
        ],
        code: `SET lock:settle 9f3c-a1 NX PX 30000
WAIT 1 100`,
        levers: [
          {
            label: 'Add WAIT 1 100',
            then: 'WAIT blocks until one replica confirms the write, or 100 ms pass. It makes losing the lock less likely. It does not make Redis strongly consistent, and a failover can still lose it.',
            set: {
              down: [],
              hot: ['r'],
              tags: { r: 'owner A', rep: 'has the key' },
              flows: [
                { path: ['a', 'r'], label: 'SET NX', tone: 'ok' },
                { path: ['r', 'rep'], label: 'copy', tone: 'copy', at: 1 },
              ],
            },
          },
        ],
      },
      {
        title: 'Redlock is a different thing',
        say: 'Redlock asks five independent primaries, not replicas. The lock counts only if a majority agrees within the validity time. SET NX PX on one node is not Redlock. Neither gives a fencing token for free.',
        on: ['a', 'r', 'rep'],
        tags: { r: '1 of 5', rep: '2 of 5' },
        flows: [
          { path: ['a', 'r'], label: 'SET NX PX', tone: 'ok' },
          { path: ['a', 'rep'], label: 'SET NX PX', tone: 'ok', at: 0.2 },
        ],
        inside:
          'The Redis page on locks says to add fencing tokens even with Redlock. Redis TTLs do not use a monotonic clock, so a clock jump can end a lock early. If a wrong overlap costs money, do not rely on the lock alone.',
      },
      {
        title: 'Do you need a lock at all?',
        say: 'A lock for efficiency only saves duplicate work, so SET NX PX is enough. A lock for correctness needs fencing, or no lock at all: a unique constraint, a version column, or SELECT FOR UPDATE SKIP LOCKED.',
        on: ['a', 'b', 's'],
        hot: ['s'],
        tags: { s: 'version 7' },
        flows: [
          { path: ['a', 's'], label: '1 row changed', tone: 'ok' },
          { path: ['b', 's'], label: '0 rows changed', tone: 'bad', at: 1.2 },
        ],
        code: `UPDATE settlement SET state = 'done', version = version + 1
WHERE id = :id AND version = :seen;`,
        levers: [
          {
            label: 'Version column, no lock',
            then: 'Both try the UPDATE. One changes 1 row, the other changes 0 and backs off. The database decides, so nothing can overlap, and there is no lock to expire.',
            set: { tags: { s: 'version 8' }, hot: ['s'] },
          },
        ],
      },
    ],
    quiz: [
      {
        q: 'Why is the lock value a random token?',
        options: [
          'So Redis can sort locks',
          'So only the owner releases it',
          'So the lock can be renewed by anyone',
        ],
        answer: 1,
        why: 'The release script compares the token before it deletes. A plain DEL could remove a lock that now belongs to another client.',
      },
      {
        q: 'Does SET key value NX PX 30000 give you a fencing token?',
        options: [
          'Yes, the value is the token',
          'No, you need a growing number checked by the storage',
          'Yes, the TTL is the token',
        ],
        answer: 1,
        why: 'The value is random, not ordered. A fencing token must grow, and the storage must refuse lower ones.',
      },
      {
        q: 'Who must reject the late write from a paused client?',
        options: ['Redis', 'The storage that receives the write', 'The load balancer'],
        answer: 1,
        why: 'The paused client does not know its lock is gone. Only the storage sees both writers.',
      },
      {
        q: 'What does Redlock require?',
        options: [
          'A lock on a replica of one primary',
          'A majority of independent primaries, within the validity time',
          'A lock held for at least 10 seconds',
        ],
        answer: 1,
        why: 'Redlock uses N independent masters, with no replication between them. A single SET NX PX is not Redlock.',
      },
      {
        q: 'A primary with the lock crashes before the replica receives it. What can happen?',
        options: [
          'Nothing, the replica has everything',
          'The replica becomes primary and a second client takes the same lock',
          'The lock is released safely',
        ],
        answer: 1,
        why: 'Replication is asynchronous. A failover can lose the last writes, including a lock.',
      },
    ],
    explain: {
      prompt:
        'A teammate says SET NX PX makes the nightly job safe. Explain what can still go wrong and what you would add.',
      points: [
        'Take with NX PX and a random token',
        'Release with compare-and-delete in one script',
        'A pause can outlast the TTL, so two clients write',
        'A growing fencing token checked by the storage',
        'Failover loses the lock; consider a version column instead',
      ],
    },
    drill: {
      task: 'Protect a nightly job with a Redis lock, then prove the pause case with a test.',
      done: [
        'Two instances started together run the job once',
        'A test that sleeps past the TTL shows the second instance enters',
        'The storage write is refused for the old token',
        'A version-column version of the same job needs no lock and still passes',
      ],
    },
    cards: [
      {
        id: 'c1',
        q: 'How do you take a single-instance lock?',
        a: 'SET key token NX PX ttl, where token is random and unique.',
      },
      {
        id: 'c2',
        q: 'How do you release it safely?',
        a: 'Compare the token and delete in one step: a Lua script, or DELEX IFEQ on Redis 8.4.',
      },
      {
        id: 'c3',
        q: 'What stops a paused client from writing late?',
        a: 'A fencing token that grows, checked by the storage.',
      },
      {
        id: 'c4',
        q: 'Is SET NX PX the same as Redlock?',
        a: 'No. Redlock uses a majority of independent primaries. Neither gives a fencing token alone.',
      },
      {
        id: 'c5',
        q: 'A lock alternative that needs no TTL?',
        a: 'A version column or a unique constraint, decided by the database.',
      },
    ],
    sources: [
      {
        label: 'Redis, distributed locks',
        url: 'https://redis.io/docs/latest/develop/clients/patterns/distributed-locks/',
      },
      { label: 'Redis, SET', url: 'https://redis.io/docs/latest/commands/set/' },
      { label: 'Redis, WAIT', url: 'https://redis.io/docs/latest/commands/wait/' },
    ],
  },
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
