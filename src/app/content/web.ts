import { Lesson } from '../core/model';

export const WEB: Lesson[] = [
  {
    id: 'angular', line: 'web', station: 'Angular signals', title: 'Angular runs on signals now', minutes: 7,
    hook: 'If you last used NgModules and Zone.js, this is the part that changed.',
    nodes: [
      { id: 's', kind: 'cache', x: 90, y: 220, label: 'signal' },
      { id: 'c', kind: 'worker', x: 300, y: 100, label: 'computed' },
      { id: 'e', kind: 'flag', x: 300, y: 340, label: 'effect' },
      { id: 'v', kind: 'doc', x: 510, y: 220, label: 'template' },
    ],
    edges: [['s', 'c'], ['s', 'e'], ['c', 'v'], ['s', 'v']],
    steps: [
      { title: 'State is a signal', say: 'count = signal(0) holds a value. Read it with count(). Change it with set or update. Angular knows who read it.', on: ['s', 'v'], hot: ['s'], flows: [{ path: ['s', 'v'], label: 'count()' }], tags: { s: '1' } },
      { title: 'Derived state is computed', say: 'computed() runs when someone reads it, remembers the result, and recalculates only after a signal it used has changed.', on: ['s', 'c', 'v'], hot: ['c'], flows: [{ path: ['s', 'c', 'v'], label: 'total()', tone: 'ok' }] },
      { title: 'Effects talk to the outside', say: 'Use effect() to save, log or draw. Do not use it to copy one signal into another; that is what computed is for.', on: ['s', 'e', 'v'], hot: ['e'], flows: [{ path: ['s', 'e'], label: 'save', tone: 'copy' }] },
      { title: 'No Zone.js', say: 'Zoneless is the default since v21. Angular no longer guesses after every event; a signal read in a template tells it what to check.', hot: ['v'], flows: [{ path: ['s', 'v'], tone: 'ok' }, { path: ['s', 'c', 'v'], tone: 'ok', at: 0.2 }] },
      { title: 'Data and forms follow', say: 'httpResource fetches again when the signals in its URL change. Signal Forms are stable in v22. input() and output() replace the decorators.', hot: ['s', 'v'], tags: { s: 'userId()', v: 'user.value()' }, flows: [{ path: ['s', 'v'], label: 'refetch', tone: 'copy' }] },
    ],
    quiz: { q: 'Total price from items and tax. Which tool?', options: ['effect()', 'computed()', 'A subject'], answer: 1, why: 'It is derived state: no side effects, cached, and always in step with its inputs.' },
    cards: [
      { id: 'c1', q: 'When does a computed signal run?', a: 'When it is read after one of its dependencies changed.' },
      { id: 'c2', q: 'What is effect() for?', a: 'Side effects outside the signal graph. Not for copying state.' },
      { id: 'c3', q: 'What replaced @Input and @Output?', a: 'input() and output() functions.' },
    ],
    sources: [{ label: 'angular.dev, signals', url: 'https://angular.dev/guide/signals' }, { label: 'angular.dev, zoneless', url: 'https://angular.dev/api/core/provideZonelessChangeDetection' }, { label: 'angular.dev, signal forms', url: 'https://angular.dev/guide/forms/signals/models' }],
  },
  {
    id: 'nest', line: 'web', station: 'NestJS', title: 'The road through NestJS', minutes: 6,
    hook: 'Know the order and you know where each piece of code belongs.',
    nodes: [
      { id: 'r', kind: 'client', x: 75, y: 100, label: 'Request' },
      { id: 'm', kind: 'lb', x: 225, y: 100, label: 'Middleware' },
      { id: 'g', kind: 'lock', x: 375, y: 100, label: 'Guard' },
      { id: 'i', kind: 'worker', x: 525, y: 100, label: 'Interceptor' },
      { id: 'p', kind: 'doc', x: 525, y: 340, label: 'Pipe' },
      { id: 'c', kind: 'svc', x: 375, y: 340, label: 'Controller' },
      { id: 's', kind: 'node', x: 225, y: 340, label: 'Service' },
      { id: 'f', kind: 'bin', x: 75, y: 340, label: 'Filter' },
    ],
    edges: [['r', 'm'], ['m', 'g'], ['g', 'i'], ['i', 'p'], ['p', 'c'], ['c', 's'], ['s', 'f'], ['f', 'r']],
    steps: [
      { title: 'Middleware, then the guard', say: 'Middleware sees the raw request. The guard decides whether this user may enter. A refusal stops everything here.', on: ['r', 'm', 'g'], hot: ['g'], flows: [{ path: ['r', 'm', 'g'], tone: 'ok' }] },
      { title: 'The interceptor wraps the handler', say: 'It runs before and after the handler. Timing, caching and shaping the response belong here.', on: ['r', 'm', 'g', 'i'], hot: ['i'], flows: [{ path: ['r', 'm', 'g', 'i'], dur: 0.7 }] },
      { title: 'Pipes check the input', say: 'Pipes validate and convert each argument just before the method is called. A bad body never reaches your code.', on: ['r', 'm', 'g', 'i', 'p'], hot: ['p'], flows: [{ path: ['g', 'i', 'p'], label: 'body' }] },
      { title: 'Controller thin, service thick', say: 'The controller maps HTTP to a call. The service holds the rules. Static routes go above :id, or :id catches them.', on: ['r', 'm', 'g', 'i', 'p', 'c', 's'], hot: ['c', 's'], flows: [{ path: ['p', 'c', 's'], tone: 'ok' }], tags: { c: 'export before :id' } },
      { title: 'Errors leave by one door', say: 'An exception from any stop after the middleware goes to an exception filter, which turns it into one error shape.', hot: ['f'], flows: [{ path: ['s', 'f', 'r'], label: '409', tone: 'bad' }] },
    ],
    quiz: { q: 'Where do you reject a user without the right role?', options: ['Middleware', 'Guard', 'Pipe'], answer: 1, why: 'A guard knows which handler will run, so it can read that handler\'s role metadata.' },
    cards: [
      { id: 'c1', q: 'Request order in NestJS?', a: 'Middleware, guards, interceptors, pipes, handler, interceptors, filters on error.' },
      { id: 'c2', q: 'Why not authorise in middleware?', a: 'It does not know which handler will run.' },
    ],
    sources: [{ label: 'NestJS, request lifecycle', url: 'https://docs.nestjs.com/faq/request-lifecycle' }],
  },
  {
    id: 'express', line: 'web', station: 'Express 5', title: 'What Express 5 changed', minutes: 5,
    hook: 'Four habits from Express 4 that now break or do nothing.',
    nodes: [
      { id: 'r', kind: 'client', x: 85, y: 220, label: 'Request' },
      { id: 'm', kind: 'lb', x: 245, y: 220, label: 'Router' },
      { id: 'h', kind: 'svc', x: 420, y: 100, label: 'Async handler' },
      { id: 'e', kind: 'bin', x: 420, y: 340, label: 'Error handler' },
    ],
    edges: [['r', 'm'], ['m', 'h'], ['h', 'e'], ['e', 'm']],
    steps: [
      { title: 'Rejected promises are caught', say: 'An async handler that throws now reaches the error handler by itself. The catchAsync wrapper is no longer needed.', hot: ['h'], flows: [{ path: ['r', 'm', 'h'] }, { path: ['h', 'e'], label: 'throw', tone: 'bad', at: 2.1 }] },
      { title: 'New path syntax', say: 'The ? suffix is gone: write /reports{/:year}. Wildcards need a name: /files/*splat.', on: ['r', 'm', 'h'], hot: ['m'], tags: { m: '/files/*splat' }, flows: [{ path: ['r', 'm', 'h'], tone: 'ok' }] },
      { title: 'Simple query parser', say: 'The default parser is simple, so ?ids[]=1 is no longer an array called ids. Turn on the extended parser if you need that.', on: ['r', 'm', 'h'], hot: ['r'], tags: { r: '?ids[]=1' }, flows: [{ path: ['r', 'm'], label: 'ids[]', tone: 'copy' }] },
      { title: 'req.query is read-only', say: 'It is a getter now. Assigning to it does nothing useful. Parse into your own validated object instead.', on: ['r', 'm', 'h'], hot: ['h'], tags: { h: 'const q = parse()' }, flows: [{ path: ['m', 'h'], tone: 'ok' }] },
      { title: 'Order is still the design', say: 'Middleware runs in the order you add it. Resolve the tenant before the rate limiter that uses it, and add the error handler last.', hot: ['e'], flows: [{ path: ['r', 'm', 'h', 'e'], dur: 0.8 }] },
    ],
    quiz: { q: 'How does Express recognise an error handler?', options: ['By its name', 'By its four parameters', 'By its path'], answer: 1, why: '(err, req, res, next): four parameters. Register it last.' },
    cards: [
      { id: 'c1', q: 'What happens to a rejected promise in an Express 5 handler?', a: 'It is passed to the error handler.' },
      { id: 'c2', q: 'Express 5 wildcard syntax?', a: 'Named: /files/*splat.' },
    ],
    sources: [{ label: 'Express, migrating to 5', url: 'https://expressjs.com/en/guide/migrating-5.html' }],
  },
];
