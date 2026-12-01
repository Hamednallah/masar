import { Lesson } from '../core/model';

export const SYSTEMS: Lesson[] = [
  {
    id: 'cap', line: 'sys', station: 'CAP', title: 'CAP, then PACELC', minutes: 6,
    hook: 'The choice appears only when the network breaks. The bill arrives every day.',
    nodes: [
      { id: 'u', kind: 'client', x: 300, y: 95, label: 'Client' },
      { id: 'a', kind: 'db', x: 110, y: 310, label: 'Riyadh' },
      { id: 'b', kind: 'db', x: 490, y: 310, label: 'Jeddah' },
    ],
    edges: [['u', 'a'], ['u', 'b'], ['a', 'b']],
    steps: [
      { title: 'Two copies, healthy link', say: 'A write reaches Riyadh and is copied to Jeddah. While the link works you can have consistent and available together.', flows: [{ path: ['u', 'a'], label: 'write 8' }, { path: ['a', 'b'], label: 'copy 8', tone: 'copy', at: 1.1 }], tags: { a: '8', b: '8' } },
      { title: 'The link breaks', say: 'A partition. Riyadh has a new value that Jeddah cannot hear. Someone asks Jeddah. Now you must choose.', cut: [['a', 'b']], hot: ['b'], tags: { a: '9', b: '8' }, flows: [{ path: ['u', 'b'], label: 'read?' }] },
      { title: 'Choose consistency', say: 'Jeddah refuses to answer until it can be sure. Users there see errors, but nobody sees an old value.', cut: [['a', 'b']], down: ['b'], tags: { a: '9' }, flows: [{ path: ['u', 'b'], label: 'read' }, { path: ['b', 'u'], label: 'error', tone: 'bad', at: 1.1 }] },
      { title: 'Choose availability', say: 'Jeddah answers with what it has. Users are served, some with an old value, and the copies must be reconciled later.', cut: [['a', 'b']], tags: { a: '9', b: '8, old' }, flows: [{ path: ['u', 'b'], label: 'read' }, { path: ['b', 'u'], label: '8', tone: 'copy', at: 1.1 }] },
      { title: 'Else: latency or consistency', say: 'PACELC adds the normal day. Waiting for Jeddah before confirming is safer and slower. Decide per operation, not per company.', tags: { a: '9', b: '9' }, flows: [{ path: ['u', 'a', 'b', 'a', 'u'], label: 'wait for copy', tone: 'ok', dur: 0.7 }], meters: [{ label: 'Wait for the remote copy', value: 'slower, safer', pct: 80 }] },
    ],
    quiz: { q: 'In CAP, what does consistency mean?', options: ['The C in ACID', 'Linearizability', 'Foreign keys hold'], answer: 1, why: 'Every read sees the latest completed write, as if there were one copy. ACID consistency is about rules inside one database.' },
    cards: [
      { id: 'c1', q: 'When does CAP force a choice?', a: 'Only during a network partition.' },
      { id: 'c2', q: 'Expand PACELC.', a: 'If Partition: Availability or Consistency. Else: Latency or Consistency.' },
    ],
    sources: [{ label: 'Gilbert and Lynch, Perspectives on the CAP Theorem', url: 'https://groups.csail.mit.edu/tds/papers/Gilbert/Brewer2.pdf' }],
  },
  {
    id: 'design-method', line: 'sys', station: 'Design interview', title: 'The 45-minute design', minutes: 6,
    hook: 'The same six stops every time, so you never wonder what comes next.',
    nodes: [
      { id: 'ask', kind: 'client', x: 90, y: 100, label: 'Clarify' },
      { id: 'est', kind: 'clock', x: 300, y: 100, label: 'Estimate' },
      { id: 'api', kind: 'doc', x: 510, y: 100, label: 'API and data' },
      { id: 'box', kind: 'node', x: 510, y: 340, label: 'Big picture' },
      { id: 'deep', kind: 'worker', x: 300, y: 340, label: 'Deep dive' },
      { id: 'end', kind: 'flag', x: 90, y: 340, label: 'Trade-offs' },
    ],
    edges: [['ask', 'est'], ['est', 'api'], ['api', 'box'], ['box', 'deep'], ['deep', 'end']],
    steps: [
      { title: 'Clarify, 5 minutes', say: 'Who uses it, what are the two main actions, and what may never go wrong? Say what you will leave out.', hot: ['ask'], tags: { ask: '0 to 5' } },
      { title: 'Estimate, 5 minutes', say: 'A day is about 100,000 seconds. Daily requests divided by that gives the average; multiply for the peak. Round hard.', hot: ['est'], tags: { est: '5 to 10' }, flows: [{ path: ['ask', 'est'], tone: 'ok' }], meters: [{ label: '10 million a day', value: 'about 100 a second', pct: 30 }] },
      { title: 'API and data, 5 minutes', say: 'Write three endpoints and the main tables. The interviewer now knows exactly what the boxes must do.', hot: ['api'], tags: { api: '10 to 15' }, flows: [{ path: ['est', 'api'], tone: 'ok' }] },
      { title: 'Big picture, 10 minutes', say: 'Draw the request path from client to storage. Keep it plain; add a cache or a queue only when a number demands it.', hot: ['box'], tags: { box: '15 to 25' }, flows: [{ path: ['api', 'box'], tone: 'ok' }] },
      { title: 'Deep dive and close, 20 minutes', say: 'Pick the hardest part and go down: failure, concurrency, growth. Then name what you gave up and what you would measure.', hot: ['deep', 'end'], tags: { deep: '25 to 40', end: '40 to 45' }, flows: [{ path: ['box', 'deep', 'end'], tone: 'ok' }] },
    ],
    quiz: { q: '86 million requests a day. Average per second?', options: ['About 1,000', 'About 10,000', 'About 100,000'], answer: 0, why: '86,400,000 divided by 86,400 seconds is 1,000.' },
    cards: [
      { id: 'c1', q: 'Seconds in a day, rounded for estimates?', a: 'About 100,000 (86,400).' },
      { id: 'c2', q: 'When do you add a cache or a queue?', a: 'When a number from the estimate demands it.' },
    ],
    sources: [{ label: 'Google SRE workbook, non-abstract design', url: 'https://sre.google/workbook/non-abstract-design/' }],
  },
];
