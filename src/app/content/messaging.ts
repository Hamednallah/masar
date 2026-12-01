import { Lesson } from '../core/model';

export const MESSAGING: Lesson[] = [
  {
    id: 'outbox', line: 'msg', station: 'Outbox', title: 'The outbox and the inbox', minutes: 7,
    hook: 'Save the order and send the event, without losing either one.',
    nodes: [
      { id: 'svc', kind: 'svc', x: 90, y: 95, label: 'Order service' },
      { id: 'db', kind: 'db', x: 90, y: 335, label: 'Orders + outbox' },
      { id: 'relay', kind: 'worker', x: 300, y: 335, label: 'Relay' },
      { id: 'bus', kind: 'log', x: 510, y: 335, label: 'Broker' },
      { id: 'mail', kind: 'svc', x: 510, y: 95, label: 'Email service' },
      { id: 'in', kind: 'db', x: 300, y: 95, label: 'Inbox' },
    ],
    edges: [['svc', 'db'], ['svc', 'bus'], ['db', 'relay'], ['relay', 'bus'], ['bus', 'mail'], ['mail', 'in']],
    steps: [
      { title: 'The dual write', say: 'The service saves the order, then publishes an event. If it dies between the two, the order exists and nobody hears about it.', on: ['svc', 'db', 'bus'], cut: [['svc', 'bus']], flows: [{ path: ['svc', 'db'], label: 'save', tone: 'ok' }], down: ['bus'] },
      { title: 'One transaction, two rows', say: 'Write the order and an outbox row in the same transaction. Both commit or neither does. Nothing is sent yet.', on: ['svc', 'db'], hot: ['db'], fill: { db: 3 }, flows: [{ path: ['svc', 'db'], label: 'order + event', tone: 'ok' }] },
      { title: 'A relay publishes', say: 'A separate worker reads the outbox and sends each row. If it crashes after sending, it sends again. Delivery is at least once.', on: ['svc', 'db', 'relay', 'bus'], hot: ['relay'], fill: { db: 2, bus: 4 }, flows: [{ path: ['db', 'relay', 'bus'], label: 'event 7' }, { path: ['relay', 'bus'], label: 'event 7 again', tone: 'copy', at: 2.3 }] },
      { title: 'The inbox drops the copy', say: 'The consumer stores the event id in the same transaction as its effect. A second copy hits the unique key and is skipped.', on: ['bus', 'mail', 'in', 'relay'], hot: ['in'], flows: [{ path: ['bus', 'mail', 'in'], label: 'event 7', tone: 'ok' }, { path: ['bus', 'mail', 'in'], label: 'event 7', tone: 'bad', at: 2.2 }], tags: { in: 'unique id' } },
      { title: 'Two classic mistakes', say: 'Committing the inbox row first loses the event if the effect rolls back. Using topic, partition and offset as the id misses a republished copy.', on: ['bus', 'mail', 'in', 'relay', 'db'], hot: ['mail', 'in'], tags: { mail: 'same transaction', db: 'stable event id' }, flows: [{ path: ['mail', 'in'], label: 'effect + id', tone: 'ok' }] },
    ],
    quiz: { q: 'What guarantee do outbox plus inbox give end to end?', options: ['Exactly-once delivery', 'At-least-once delivery with idempotent processing', 'At-most-once delivery'], answer: 1, why: 'Copies still travel. The consumer makes the second one harmless. Say effectively once, not exactly once.' },
    cards: [
      { id: 'c1', q: 'Why an outbox?', a: 'It turns a write to two systems into one database transaction plus a retryable send.' },
      { id: 'c2', q: 'When must the inbox row commit?', a: 'In the same transaction as the effect.' },
      { id: 'c3', q: 'What is a good dedupe key?', a: 'The stable outbox or business id, never topic-partition-offset.' },
    ],
    sources: [{ label: 'Debezium, outbox event router', url: 'https://debezium.io/documentation/reference/stable/transformations/outbox-event-router.html' }],
  },
  {
    id: 'kafka-rabbit', line: 'msg', station: 'Kafka or RabbitMQ', title: 'Kafka or RabbitMQ', minutes: 7,
    hook: 'A queue hands out work. A log remembers what happened.',
    nodes: [
      { id: 'p', kind: 'svc', x: 85, y: 220, label: 'Producer' },
      { id: 'q', kind: 'queue', x: 295, y: 100, label: 'Queue' },
      { id: 'l', kind: 'log', x: 295, y: 335, label: 'Log' },
      { id: 'c1', kind: 'worker', x: 515, y: 80, label: 'Worker 1' },
      { id: 'c2', kind: 'worker', x: 515, y: 215, label: 'Worker 2' },
      { id: 'c3', kind: 'worker', x: 515, y: 335, label: 'Reporting' },
    ],
    edges: [['p', 'q'], ['p', 'l'], ['q', 'c1'], ['q', 'c2'], ['l', 'c2'], ['l', 'c3']],
    steps: [
      { title: 'Queue: share the work', say: 'RabbitMQ gives each message to one worker. After the ack it is gone. Add workers and the pile shrinks faster.', on: ['p', 'q', 'c1', 'c2'], hot: ['q'], fill: { q: 3 }, flows: [{ path: ['p', 'q', 'c1'], label: 'job 1' }, { path: ['p', 'q', 'c2'], label: 'job 2', at: 0.6 }] },
      { title: 'Log: keep the history', say: 'Kafka appends and keeps. Every consumer group reads the whole log at its own offset, so adding a reader never takes work from another.', on: ['p', 'l', 'c2', 'c3'], hot: ['l'], fill: { l: 7 }, flows: [{ path: ['p', 'l', 'c2'], label: 'event' }, { path: ['l', 'c3'], label: 'same event', tone: 'copy', at: 1 }] },
      { title: 'Order has limits', say: 'Kafka keeps order inside one partition. The same key lands on the same partition only while the partition count stays the same.', on: ['p', 'l', 'c2', 'c3'], hot: ['l'], tags: { l: 'key = orderId' }, flows: [{ path: ['p', 'l'], label: '1' }, { path: ['p', 'l'], label: '2', at: 0.5 }, { path: ['p', 'l'], label: '3', at: 1 }] },
      { title: 'Failure paths differ', say: 'RabbitMQ can dead-letter after a delivery limit on quorum queues. A Kafka consumer that stops at a bad record blocks its partition until you handle it.', hot: ['q', 'l'], fill: { q: 2, l: 7 }, tags: { q: 'delivery limit', l: 'stuck offset' }, flows: [{ path: ['q', 'c1', 'q'], label: 'retry', tone: 'bad', dur: 0.8 }] },
      { title: 'Choose by the question', say: 'Tasks to finish once: queue. Facts many teams replay: log. The line is softer now: RabbitMQ has streams, and Kafka has share groups.', hot: ['q', 'l'], tags: { q: 'do this', l: 'this happened' } },
    ],
    quiz: { q: 'Three teams need every order event, and one wants last month again.', options: ['One RabbitMQ queue', 'A Kafka topic with one group per team', 'A database trigger'], answer: 1, why: 'Independent readers and replay are what a retained log is for. RabbitMQ streams could also do it; a plain queue cannot.' },
    cards: [
      { id: 'c1', q: 'Default acks for a Kafka producer since 3.0?', a: 'acks=all, with idempotence enabled.' },
      { id: 'c2', q: 'How does RabbitMQ 4 keep a queue available?', a: 'Quorum queues. Classic mirroring was removed.' },
      { id: 'c3', q: 'What happened to ZooKeeper in Kafka 4?', a: 'Removed. KRaft is the only mode.' },
    ],
    sources: [{ label: 'Apache Kafka documentation', url: 'https://kafka.apache.org/documentation/' }, { label: 'RabbitMQ, quorum queues', url: 'https://www.rabbitmq.com/docs/quorum-queues' }],
  },
  {
    id: 'saga', line: 'msg', station: 'Saga', title: 'Sagas and compensation', minutes: 6,
    hook: 'Three services, no shared transaction, and the second one says no.',
    nodes: [
      { id: 'o', kind: 'svc', x: 90, y: 100, label: 'Order' },
      { id: 's', kind: 'svc', x: 300, y: 100, label: 'Stock' },
      { id: 'p', kind: 'svc', x: 510, y: 100, label: 'Payment' },
      { id: 'c', kind: 'flag', x: 300, y: 335, label: 'Orchestrator' },
    ],
    edges: [['o', 's'], ['s', 'p'], ['c', 'o'], ['c', 's'], ['c', 'p']],
    steps: [
      { title: 'Local steps only', say: 'Each service commits its own transaction. No lock spans all three, so the whole flow is only eventually consistent.', on: ['o', 's', 'p'], flows: [{ path: ['o', 's', 'p'], label: 'next', tone: 'ok' }] },
      { title: 'Choreography', say: 'Each service reacts to the event before it. Nothing is in charge, which is simple for two steps and hard to follow for seven.', on: ['o', 's', 'p'], hot: ['o', 's', 'p'], flows: [{ path: ['o', 's'], label: 'OrderPlaced' }, { path: ['s', 'p'], label: 'StockReserved', at: 1.1 }] },
      { title: 'Orchestration', say: 'One component stores the state and tells each service what to do. You can see where a stuck order is.', hot: ['c'], tags: { c: 'state stored' }, flows: [{ path: ['c', 'o'] }, { path: ['c', 's'], at: 1 }, { path: ['c', 'p'], at: 2 }] },
      { title: 'Undo is a new action', say: 'Payment fails. You cannot roll back a commit, so you compensate: release the stock, cancel the order. Every step must be safe to repeat.', down: ['p'], tags: { p: 'declined' }, flows: [{ path: ['c', 's'], label: 'release', tone: 'bad' }, { path: ['c', 'o'], label: 'cancel', tone: 'bad', at: 1.1 }] },
      { title: 'Find the pivot', say: 'Before the pivot, failures go back through compensation. After it, retry forward. Put steps that cannot be undone, like an email, last.', hot: ['p'], tags: { p: 'pivot' }, flows: [{ path: ['c', 'p'], label: 'retry', tone: 'ok' }] },
    ],
    quiz: { q: 'Where does sending the confirmation email belong?', options: ['First, so the user sees progress', 'After the pivot', 'In the compensation'], answer: 1, why: 'An email cannot be unsent. Put it where the flow can only go forward.' },
    cards: [
      { id: 'c1', q: 'Choreography versus orchestration?', a: 'Events with nobody in charge, versus one component that stores state and gives commands.' },
      { id: 'c2', q: 'What must every saga step be?', a: 'Idempotent, because it will be retried.' },
    ],
    sources: [{ label: 'Microsoft, saga pattern', url: 'https://learn.microsoft.com/en-us/azure/architecture/patterns/saga' }],
  },
];
