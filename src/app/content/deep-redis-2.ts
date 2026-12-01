import type { Flow, Lesson, Tone } from '../core/model';

const burst = (path: string[], n: number, tone: Tone, gap = 0.22, label?: string): Flow[] =>
  Array.from({ length: n }, (_, i) => ({
    path,
    tone,
    at: i * gap,
    dur: 0.9,
    label: i === Math.floor(n / 2) ? label : undefined,
  }));

export const REDIS_MORE_2: Lesson[] = [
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
];
