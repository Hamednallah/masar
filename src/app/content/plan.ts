export const BLOCKS = [
  { id: 'recall', name: 'Recall', minutes: 30 },
  { id: 'project', name: 'Project', minutes: 120 },
  { id: 'theory', name: 'Theory', minutes: 60 },
  { id: 'practice', name: 'Practice', minutes: 30 },
] as const;

/** Task ids never change: saved ticks hang on them. */
export const WEEKS = [
  { name: 'Week 1', goal: 'Angular basics on a real API', tasks: [{ id: 'w1t1', name: 'Run the backend with Docker Compose' }, { id: 'w1t2', name: 'Write the OpenAPI contract' }, { id: 'w1t3', name: 'New Angular app with routing' }, { id: 'w1t4', name: 'Vehicle list with signals and control flow' }, { id: 'w1t5', name: 'Vehicle details with input() and computed()' }, { id: 'w1t6', name: 'Read every SQL statement the list page sends' }] },
  { name: 'Week 2', goal: 'Data in, data out', tasks: [{ id: 'w2t1', name: 'httpResource for the list with filters' }, { id: 'w2t2', name: 'Interceptor for the token and tenant header' }, { id: 'w2t3', name: 'Login with Signal Forms' }, { id: 'w2t4', name: 'Route guards by role' }, { id: 'w2t5', name: 'Fix one N+1 and show the query counts' }, { id: 'w2t6', name: 'Add one index and keep both plans' }] },
  { name: 'Week 3', goal: 'State, cache and messages', tasks: [{ id: 'w3t1', name: 'State in a signal service' }, { id: 'w3t2', name: 'Arabic layout, right to left' }, { id: 'w3t3', name: 'Component tests' }, { id: 'w3t4', name: 'Redis cache-aside with invalidation' }, { id: 'w3t5', name: 'Outbox to RabbitMQ' }, { id: 'w3t6', name: 'The same event on Kafka, one page of differences' }] },
  { name: 'Week 4', goal: 'Ship and explain', tasks: [{ id: 'w4t1', name: 'Lazy routes and a bundle check' }, { id: 'w4t2', name: 'Accessibility pass' }, { id: 'w4t3', name: 'Kubernetes locally: deployment, probes, HPA' }, { id: 'w4t4', name: 'CI green on every push' }, { id: 'w4t5', name: 'README with trade-offs' }, { id: 'w4t6', name: 'Two 45-minute mock designs' }] },
];

export const PROMPTS = [
  'Design a URL shortener. Ten minutes, estimates first.',
  'Explain the outbox to someone who only knows REST.',
  'A page is slow. List your first five checks.',
  'Design rate limiting for fifty gateways.',
  'Explain CAP with one bank example.',
  'Draw a saga for a hotel booking and find the pivot.',
  'Write the index for the three filters on your list page.',
  'When would you refuse microservices?',
  'Design a notification service with retries.',
  'Explain readiness and liveness with one bad example of each.',
  'Cache a product page. How does it go stale?',
  'Explain write skew without using the word transaction.',
];
