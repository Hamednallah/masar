import type { Lesson } from '../core/model';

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
];
