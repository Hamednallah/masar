import { Lesson } from '../core/model';

export const PLATFORM: Lesson[] = [
  {
    id: 'k8s', line: 'plat', station: 'Kubernetes', title: 'A rollout without dropped requests', minutes: 7,
    hook: 'Zero downtime is four settings working together.',
    nodes: [
      { id: 'u', kind: 'client', x: 75, y: 220, label: 'Users' },
      { id: 's', kind: 'lb', x: 225, y: 220, label: 'Service' },
      { id: 'p1', kind: 'pod', x: 400, y: 80, label: 'Pod v1' },
      { id: 'p2', kind: 'pod', x: 400, y: 220, label: 'Pod v1' },
      { id: 'p3', kind: 'pod', x: 400, y: 360, label: 'Pod v2' },
      { id: 'h', kind: 'flag', x: 535, y: 220, label: 'HPA' },
    ],
    edges: [['u', 's'], ['s', 'p1'], ['s', 'p2'], ['s', 'p3'], ['h', 'p1'], ['h', 'p2'], ['h', 'p3']],
    steps: [
      { title: 'Only ready pods get traffic', say: 'A Service sends requests to pods whose readiness probe passes. A failing readiness probe removes the pod; it does not restart it.', on: ['u', 's', 'p1', 'p2'], flows: [{ path: ['u', 's', 'p1'], tone: 'ok' }, { path: ['u', 's', 'p2'], tone: 'ok', at: 0.7 }] },
      { title: 'Liveness restarts', say: 'A failing liveness probe kills the container. Never check the database there, or one slow database restarts every pod.', on: ['u', 's', 'p1', 'p2'], down: ['p2'], tags: { p2: 'restart' }, flows: [{ path: ['u', 's', 'p1'], tone: 'ok' }] },
      { title: 'New pod first', say: 'With maxUnavailable 0 and maxSurge 1, v2 must become ready before a v1 pod is stopped. Capacity never drops.', on: ['u', 's', 'p1', 'p2', 'p3'], hot: ['p3'], tags: { p3: 'ready' }, flows: [{ path: ['u', 's', 'p3'], label: 'v2', tone: 'ok' }, { path: ['u', 's', 'p1'], at: 0.6 }] },
      { title: 'Leave slowly', say: 'The old pod gets SIGTERM and must finish its requests. A short preStop pause lets load balancers stop sending first.', on: ['u', 's', 'p1', 'p2', 'p3'], down: ['p1'], tags: { p1: 'draining' }, flows: [{ path: ['p1', 's', 'u'], label: 'last reply', tone: 'copy' }, { path: ['u', 's', 'p3'], tone: 'ok', at: 1 }] },
      { title: 'Let one owner set the count', say: 'The HPA changes replicas from CPU use as a share of the request. Remove spec.replicas from the manifest, or each apply resets it.', hot: ['h'], tags: { h: 'owns replicas' }, flows: [{ path: ['h', 'p2'], tone: 'copy' }], meters: [{ label: 'CPU, share of request', value: '72 %', pct: 72 }] },
    ],
    quiz: { q: 'The database is slow. Which probe should fail?', options: ['Liveness', 'Neither liveness; perhaps readiness', 'Both'], answer: 1, why: 'Restarting pods cannot fix the database and removes capacity while it recovers.' },
    cards: [
      { id: 'c1', q: 'Readiness versus liveness?', a: 'Readiness removes the pod from traffic. Liveness restarts the container.' },
      { id: 'c2', q: 'What does a CPU target in an HPA measure against?', a: 'The resource request, not the limit.' },
      { id: 'c3', q: 'Does a NetworkPolicy always apply?', a: 'Only if the network plugin enforces it.' },
    ],
    sources: [{ label: 'Kubernetes, probes', url: 'https://kubernetes.io/docs/concepts/workloads/pods/probes/' }, { label: 'Kubernetes, HPA', url: 'https://kubernetes.io/docs/tasks/run-application/horizontal-pod-autoscale/' }],
  },
  {
    id: 'cloud', line: 'plat', station: 'Cloud', title: 'Survive one zone', minutes: 6,
    hook: 'Draw the smallest architecture that keeps working when a data centre does not.',
    nodes: [
      { id: 'u', kind: 'client', x: 75, y: 220, label: 'Users' },
      { id: 'lb', kind: 'lb', x: 215, y: 220, label: 'Load balancer' },
      { id: 'a', kind: 'node', x: 375, y: 100, label: 'App, zone A' },
      { id: 'b', kind: 'node', x: 375, y: 340, label: 'App, zone B' },
      { id: 'd1', kind: 'db', x: 530, y: 100, label: 'Primary' },
      { id: 'd2', kind: 'db', x: 530, y: 340, label: 'Standby' },
    ],
    edges: [['u', 'lb'], ['lb', 'a'], ['lb', 'b'], ['a', 'd1'], ['b', 'd2'], ['d1', 'd2'], ['b', 'd1']],
    steps: [
      { title: 'One zone is one failure', say: 'Everything in zone A is cheap and simple. When the zone fails, so do you. Write that down as a decision.', on: ['u', 'lb', 'a', 'd1'], flows: [{ path: ['u', 'lb', 'a', 'd1'], label: 'request' }] },
      { title: 'Stateless app in two zones', say: 'Keep sessions out of the app, then run a copy in zone B. The load balancer stops sending to a zone that fails its health check.', on: ['u', 'lb', 'a', 'b', 'd1'], hot: ['a', 'b'], flows: [{ path: ['u', 'lb', 'a'], tone: 'ok' }, { path: ['u', 'lb', 'b'], tone: 'ok', at: 0.6 }] },
      { title: 'A standby in the other zone', say: 'A synchronous standby confirms each write before the user sees success. Writes get slower; a failed zone loses no committed data.', hot: ['d2'], flows: [{ path: ['a', 'd1'], label: 'write' }, { path: ['d1', 'd2'], label: 'copy', tone: 'copy', at: 1.1 }] },
      { title: 'Failover', say: 'Zone A goes dark. The standby becomes primary and clients reconnect. Use short DNS caching and retries with backoff and jitter.', down: ['a', 'd1'], hot: ['d2'], tags: { d2: 'primary now' }, flows: [{ path: ['u', 'lb', 'b', 'd2'], label: 'request', tone: 'ok' }] },
      { title: 'A standby is not a backup', say: 'A bad DELETE is copied to the standby in milliseconds. Keep backups, test a restore, and know how much data and time you can lose.', hot: ['d1', 'd2'], tags: { d1: 'DELETE', d2: 'DELETE too' }, flows: [{ path: ['d1', 'd2'], label: 'bad write', tone: 'bad' }] },
    ],
    quiz: { q: 'What do RPO and RTO measure?', options: ['Data you may lose and time to recover', 'Requests and throughput', 'Cost per region'], answer: 0, why: 'Recovery point: how much data. Recovery time: how long.' },
    cards: [
      { id: 'c1', q: 'Why is a standby not a backup?', a: 'It copies mistakes as faithfully as good writes.' },
      { id: 'c2', q: 'What must be true before you scale an app to two zones?', a: 'It is stateless: sessions and files live elsewhere.' },
    ],
    sources: [{ label: 'Amazon RDS, Multi-AZ', url: 'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Concepts.MultiAZ.html' }],
  },
];
