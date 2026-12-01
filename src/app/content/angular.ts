import type { Lesson } from '../core/model';

export const ANGULAR: Lesson[] = [
  {
    id: 'ng-component', station: 'Your first component', title: 'Your first component', minutes: 25,
    hook: 'Start from zero. By the end you can build a counter and say why the page changes.',
    nodes: [
      { id: 'cls', kind: 'svc', x: 110, y: 130, label: 'Class' },
      { id: 'tpl', kind: 'doc', x: 110, y: 330, label: 'Template' },
      { id: 'cmp', kind: 'worker', x: 310, y: 230, label: 'Compiler' },
      { id: 'br', kind: 'client', x: 510, y: 230, label: 'Browser' },
    ],
    edges: [['cls', 'cmp'], ['tpl', 'cmp'], ['cmp', 'br'], ['br', 'cls'], ['cls', 'tpl']],
    steps: [
      { title: 'What Angular is for', say: 'A web page is a picture of some data. When the data changes, the picture must change too. Angular keeps the two in step so you do not edit the page by hand.', on: ['cls', 'br'], flows: [{ path: ['br', 'cls'], label: 'click' }, { path: ['cls', 'br'], label: 'new picture', tone: 'ok', at: 1.3 }], tags: { cls: 'data', br: 'picture' }, inside: 'Without a framework you would write: find the element, change its text, remember every place that shows the number. That list is what breaks when an app grows.' },
      { title: 'A component has two halves', say: 'The class holds the data and what can happen to it. The template is HTML that shows it. One component is one piece of the screen.', on: ['cls', 'tpl'], hot: ['cls', 'tpl'], code: "@Component({\n  selector: 'app-counter',\n  template: `<p>Hello</p>`,\n})\nexport class Counter {}" },
      { title: 'The selector is a new tag', say: 'app-counter becomes an HTML tag you can use in another template. List the class in that component\'s imports first.', on: ['cls', 'tpl', 'br'], hot: ['tpl'], code: "@Component({\n  selector: 'app-root',\n  imports: [Counter],\n  template: `<app-counter />`,\n})\nexport class App {}", levers: [{ label: 'Forget the import', then: 'The build stops: app-counter is not a known element. Add Counter to imports.', set: { down: ['tpl'], tags: { tpl: 'not a known element' } } }] },
      { title: 'The compiler joins them', say: 'ng serve runs the compiler each time you save. It checks your template against your class, then produces JavaScript for the browser.', hot: ['cmp'], flows: [{ path: ['cls', 'cmp'] }, { path: ['tpl', 'cmp'], at: 0.2 }, { path: ['cmp', 'br'], label: 'JavaScript', tone: 'ok', at: 1.4 }], inside: 'Your template becomes a function with two parts: one that creates the elements once, and one that updates the parts that can change. That is why a typo in a template is a build error, not a surprise for the user.' },
      { title: 'Show a value', say: 'Double braces put a value from the class into the text. Angular escapes it, so a user cannot inject HTML.', on: ['cls', 'tpl', 'br'], flows: [{ path: ['cls', 'tpl'], label: 'name', tone: 'copy' }], tags: { br: 'Hello Ahmed' }, code: "export class Hello {\n  name = 'Ahmed';\n}\n// template\n<p>Hello {{ name }}</p>" },
      { title: 'State that changes: a signal', say: 'A signal is a box with a value. Read it by calling it: count(). Change it with set or update.', on: ['cls', 'tpl', 'br'], hot: ['cls'], tags: { cls: 'count = 0' }, code: 'count = signal(0);\n\n<p>{{ count() }}</p>', levers: [{ label: 'Forget the ()', then: 'You print the box, not the value inside it. Angular warns you: the signal is not invoked.', set: { tags: { cls: 'count = 0', br: '[Signal: 0]' }, down: ['br'] } }] },
      { title: 'React to the user', say: 'Round brackets listen to an event. The click calls a method, the method changes the signal, and the page follows.', on: ['cls', 'tpl', 'br'], code: 'add() {\n  this.count.update(n => n + 1);\n}\n\n<button (click)="add()">Add</button>', tags: { br: '0' }, levers: [{ label: 'Click Add', then: 'Event, method, signal, page. This loop is the whole idea of Angular.', set: { tags: { br: '1', cls: 'count = 1' }, flows: [{ path: ['br', 'cls'], label: 'click' }, { path: ['cls', 'tpl'], label: 'count()', tone: 'ok', at: 1.2 }] } }] },
      { title: 'Why only that text changed', say: 'While drawing the template, Angular noted that it read count. When count changes, Angular knows which view to update. Nothing else is checked for it.', hot: ['tpl'], flows: [{ path: ['cls', 'tpl'], label: 'count changed', tone: 'ok' }], inside: 'Older Angular used Zone.js: after any click or timer it checked the component tree from the top, unless you limited it. Zoneless has been the default since v21, and a signal read in a template is what tells Angular to update.' },
      { title: 'Square and round brackets', say: 'Square brackets send a value in. Round brackets listen for something coming out. Remember: [in] and (out).', on: ['cls', 'tpl', 'br'], code: '<button [disabled]="count() >= 10" (click)="add()">\n  Add\n</button>', levers: [{ label: 'Reach ten', then: 'disabled becomes true and the button stops. You never touched the element yourself.', set: { tags: { cls: 'count = 10', br: 'disabled' }, flows: [{ path: ['cls', 'tpl'], label: '[disabled]', tone: 'copy' }] } }] },
      { title: 'Put it together', say: 'This is a complete component. Read it line by line and say what each line does before you go on.', code: "import { Component, signal } from '@angular/core';\n\n@Component({\n  selector: 'app-counter',\n  template: `\n    <p>{{ count() }}</p>\n    <button [disabled]=\"count() >= 10\"\n            (click)=\"add()\">Add</button>\n  `,\n})\nexport class Counter {\n  count = signal(0);\n  add() { this.count.update(n => n + 1); }\n}", flows: [{ path: ['br', 'cls'], label: 'click' }, { path: ['cls', 'tpl'], tone: 'ok', at: 1.2 }] },
    ],
    quiz: [
      { q: 'You see [Signal: 5] on the page. What is missing?', options: ['An import', 'The () after the signal', 'A semicolon'], answer: 1, why: 'A signal is read by calling it.' },
      { q: 'Which line listens to a click?', options: ['[click]="add()"', '(click)="add()"', '{{ add() }}'], answer: 1, why: 'Round brackets are for events coming out of the element.' },
      { q: 'app-counter is not a known element. First check?', options: ['The imports of the component that uses it', 'The node version', 'The CSS file'], answer: 0, why: 'A component must be imported where its tag is used.' },
      { q: 'How should count change by one?', options: ['this.count = this.count + 1', 'this.count.update(n => n + 1)', 'count()++'], answer: 1, why: 'Change the value inside the signal, so everything that reads it is told.' },
    ],
    explain: { prompt: 'A friend who knows only HTML asks why the number on the page changes after a click. Tell them.', points: ['The click calls a method in the class', 'The method changes a signal', 'The template read that signal, so Angular updates that view', 'You never edited the page yourself'] },
    drill: { task: 'Build a counter with Add, Remove and Reset.', done: ['It never goes below 0 or above 10', 'Buttons that cannot act are disabled', 'The text says "Empty" at 0 and "Full" at 10', 'You wrote it without copying'] },
    cards: [
      { id: 'c1', q: 'What are the two halves of a component?', a: 'A class with data and methods, and a template that shows it.' },
      { id: 'c2', q: 'How do you read and change a signal?', a: 'Read with count(). Change with set() or update().' },
      { id: 'c3', q: '[x] and (x) mean what?', a: '[x] sends a value in. (x) listens to an event coming out.' },
      { id: 'c4', q: 'How does Angular know what to update?', a: 'It records which signals a template reads, and updates that view when one changes.' },
    ],
    sources: [
      { label: 'angular.dev, components', url: 'https://angular.dev/guide/components' },
      { label: 'angular.dev, signals', url: 'https://angular.dev/guide/signals' },
      { label: 'angular.dev, NG8109 signal not invoked', url: 'https://angular.dev/extended-diagnostics/NG8109' },
    ],
  },
];
