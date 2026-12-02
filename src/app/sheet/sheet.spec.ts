import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Sheet } from '../core/model';
import { keyOf } from './key';
import { SheetView } from './sheet';

const sequence: Sheet = {
  type: 'sequence',
  lifelines: [{ id: 'a', label: 'Relay' }, { id: 'b', label: 'PostgreSQL' }, { id: 'c', label: 'Kafka' }],
  items: [
    { from: 'a', to: 'b', text: 'SELECT unsent rows', kind: 'call', mark: 'hot' },
    { from: 'b', to: 'a', text: 'rows', kind: 'reply' },
    { frame: 'alt', parts: [{ guard: 'sent', items: [{ from: 'a', to: 'c', text: 'publish', kind: 'async' }] }, { guard: 'failed', items: [{ stop: 'a', mark: 'bad' }, { from: 'c', to: 'b', text: 'ack', kind: 'async', mark: 'off' }] }] },
    { note: 'Row stays unsent', at: 'a' },
  ],
};
const chart: Sheet = {
  type: 'state',
  states: [{ id: 's', x: 60, y: 100, kind: 'start' }, { id: 'c', x: 160, y: 100, kind: 'choice' }, { id: 'n', x: 400, y: 100, label: 'New', mark: 'hot' }, { id: 'e', x: 700, y: 100, kind: 'end' }],
  moves: [{ from: 's', to: 'c' }, { from: 'c', to: 'n', text: '[new]' }, { from: 'n', to: 'e', text: 'persist', mark: 'bad' }],
  note: { x: 40, y: 300, text: 'merge is not a move' },
};

function show(sheet: Sheet, reduced = true) {
  vi.stubGlobal('matchMedia', () => ({ matches: reduced, addEventListener() {}, removeEventListener() {} }));
  const f = TestBed.createComponent(SheetView);
  f.componentRef.setInput('sheet', sheet);
  f.componentRef.setInput('caption', 'The relay loop');
  f.detectChanges();
  return f;
}
beforeEach(() => TestBed.configureTestingModule({}));

describe('a sequence sheet', () => {
  it('is one image named by the caption, inside a labelled region', () => {
    const el: HTMLElement = show(sequence).nativeElement;
    const region = el.querySelector<HTMLElement>('[role="region"]')!;
    expect(region.getAttribute('aria-label')).toBe('Diagram');
    const svg = region.querySelector('svg')!;
    expect(svg.getAttribute('role')).toBe('img');
    expect(svg.getAttribute('aria-label')).toBe('The relay loop');
  });
  it('says the same in words, in order, in a list that only a screen reader sees', () => {
    const ol = show(sequence).nativeElement.querySelector('ol.sr') as HTMLElement;
    expect([...ol.querySelectorAll('li')].map(li => li.textContent)).toEqual([
      'Relay calls PostgreSQL: SELECT unsent rows, the point of this step', 'PostgreSQL replies to Relay: rows', 'alt, sent:', 'Relay sends to Kafka: publish',
      'otherwise, failed:', 'Relay stops, broken', 'Kafka sends to PostgreSQL: ack, did not happen', 'end of alt', 'Note at Relay: Row stays unsent',
    ]);
  });
  it('draws a call with a filled head, a reply with a dashed line, and an async message with an open head on a solid line', () => {
    const el: HTMLElement = show(sequence).nativeElement;
    const msgs = [...el.querySelectorAll('g.msg')];
    expect(msgs).toHaveLength(4);
    const head = (g: Element) => g.querySelector('path.head')!.getAttribute('class');
    const dashed = (g: Element) => g.querySelector('path.ln')!.classList.contains('dash');
    expect([0, 1, 2, 3].map(i => [head(msgs[i]), dashed(msgs[i])])).toEqual([['head solid', false], ['head open', true], ['head open', false], ['head open', false]]);
  });
  it('shows the activation of the call, the divider of the alt, the cross of the stop and the note', () => {
    const el: HTMLElement = show(sequence).nativeElement;
    expect(el.querySelectorAll('rect.bar')).toHaveLength(1);
    expect(el.querySelectorAll('path.cut')).toHaveLength(1);
    expect(el.querySelectorAll('path.cross')).toHaveLength(1);
    expect(el.querySelectorAll('g.note')).toHaveLength(1);
    expect(el.querySelectorAll('rect.frame-box')).toHaveLength(1);
    expect(el.querySelector('path.tab')).not.toBeNull();
  });
  it('ends the lifeline where it stops and marks the first hot message', () => {
    const el: HTMLElement = show(sequence).nativeElement;
    const lines = [...el.querySelectorAll('path.life')].map(p => p.getAttribute('d')!);
    const ys = lines.map(d => Number(d.split('L')[1].split(' ')[1]));
    expect(Math.min(...ys)).toBeLessThan(Math.max(...ys));
    expect(el.querySelector('.hot')!.classList.contains('msg')).toBe(true);
    expect(el.querySelectorAll('.off')).toHaveLength(1);
  });
  it('draws the messages one after another, each with its own place in the order', () => {
    const el: HTMLElement = show(sequence).nativeElement;
    const order = [...el.querySelectorAll<SVGElement>('g.item')].map(g => Number(g.style.getPropertyValue('--i'))).sort((a, b) => a - b);
    expect(order).toEqual([0, 1, 2, 3, 4, 5]);
    expect(el.querySelector<SVGElement>('svg')!.style.getPropertyValue('--per')).toBe('0.3s');
  });
  it('spreads the messages over at most 3 seconds', () => {
    const many: Sheet = { ...(sequence as Extract<Sheet, { type: 'sequence' }>), items: Array.from({ length: 14 }, () => ({ from: 'a', to: 'b', text: 'x', kind: 'async' as const })) };
    const el: HTMLElement = show(many).nativeElement, per = Number(el.querySelector<SVGElement>('svg')!.style.getPropertyValue('--per').replace('s', ''));
    expect(per * 14).toBeLessThanOrEqual(3);
  });
});

describe('a state sheet', () => {
  it('is one image named by the caption, with its moves said in words', () => {
    const el: HTMLElement = show(chart).nativeElement;
    expect(el.querySelector('svg')!.getAttribute('aria-label')).toBe('The relay loop');
    expect([...el.querySelectorAll('ol.sr li')].map(li => li.textContent)).toEqual(['start becomes choice', 'choice, on [new], becomes New', 'New, on persist, becomes end, broken', 'State New, the point of this step', 'Note: merge is not a move']);
  });
  it('draws a state as a rounded box, a start as a filled circle, an end as a ring around a filled circle and a choice as a diamond', () => {
    const el: HTMLElement = show(chart).nativeElement;
    expect([...el.querySelectorAll('g.shape')].map(g => g.getAttribute('data-kind'))).toEqual(['start', 'choice', 'state', 'end']);
    expect(el.querySelector('g[data-kind="start"] path.solid')).not.toBeNull();
    expect(el.querySelectorAll('g[data-kind="end"] path')).toHaveLength(2);
    expect(el.querySelector('g[data-kind="end"] path.solid')).not.toBeNull();
    expect(el.querySelector('g[data-kind="choice"] path.box')!.getAttribute('d')).toMatch(/^M[\d. ]+L[\d. ]+L[\d. ]+L[\d. ]+Z$/);
    expect(el.querySelector('g[data-kind="state"] path.box')!.getAttribute('d')).toContain('A');
  });
  it('draws each move as a line with an open head and its text beside it', () => {
    const el: HTMLElement = show(chart).nativeElement;
    const moves = [...el.querySelectorAll('g.move')];
    expect(moves).toHaveLength(3);
    for (const m of moves) expect(m.querySelector('path.head')!.classList.contains('open')).toBe(true);
    expect(moves.map(m => m.querySelector('text')?.textContent ?? null)).toEqual([null, '[new]', 'persist']);
    expect(moves[2].classList.contains('bad')).toBe(true);
    expect(el.querySelector('g.shape.hot')).not.toBeNull();
  });
});

describe('the sheet component', () => {
  it('switches on the type of the sheet', () => {
    const f = show(sequence);
    expect(f.nativeElement.querySelector('app-sequence')).not.toBeNull();
    f.componentRef.setInput('sheet', chart);
    f.detectChanges();
    expect(f.nativeElement.querySelector('app-sequence')).toBeNull();
    expect(f.nativeElement.querySelector('app-state')).not.toBeNull();
  });
  it('draws again from the first message when asked to replay, and when the sheet changes', () => {
    const f = show(sequence, false), first = f.nativeElement.querySelector('svg');
    f.componentInstance.replay();
    f.detectChanges();
    const second = f.nativeElement.querySelector('svg');
    expect(second).not.toBe(first);
    f.componentRef.setInput('sheet', { ...sequence });
    f.detectChanges();
    expect(f.nativeElement.querySelector('svg')).not.toBe(second);
  });
  it('stops the motion while paused', () => {
    const f = show(sequence, false);
    expect(f.nativeElement.querySelector('.paper').classList.contains('paused')).toBe(false);
    f.componentRef.setInput('paused', true);
    f.detectChanges();
    expect(f.nativeElement.querySelector('.paper').classList.contains('paused')).toBe(true);
  });
  it('takes the keyboard and says it scrolls only when the drawing is larger than its box, across or down', () => {
    const f = show(sequence), region: HTMLElement = f.nativeElement.querySelector('[role="region"]');
    const set = (sizes: Record<string, number>) => {
      for (const [name, value] of Object.entries(sizes)) Object.defineProperty(region, name, { value, configurable: true });
      window.dispatchEvent(new Event('resize'));
      f.detectChanges();
      return [region.tabIndex, region.getAttribute('aria-label')];
    };
    expect(set({ scrollWidth: 100, clientWidth: 100, scrollHeight: 100, clientHeight: 100 })).toEqual([-1, 'Diagram']);
    expect(set({ scrollWidth: 101 })).toEqual([0, 'Diagram, scrolls']);
    expect(set({ scrollWidth: 100 })).toEqual([-1, 'Diagram']);
    expect(set({ scrollHeight: 101 })).toEqual([0, 'Diagram, scrolls']);
    expect(set({ scrollHeight: 100 })).toEqual([-1, 'Diagram']);
  });
  it('measures again when the sheet changes, without waiting for a resize', () => {
    const f = show(sequence), region: HTMLElement = f.nativeElement.querySelector('[role="region"]');
    expect(region.tabIndex).toBe(-1);
    Object.defineProperty(region, 'scrollWidth', { value: 900, configurable: true });
    f.componentRef.setInput('sheet', chart);
    f.detectChanges();
    f.detectChanges();
    expect(region.tabIndex).toBe(0);
  });
  it('lets go of the resize listener when it is destroyed', () => {
    const remove = vi.spyOn(window, 'removeEventListener'), f = show(sequence);
    f.destroy();
    expect(remove).toHaveBeenCalledWith('resize', expect.any(Function));
    remove.mockRestore();
  });
  it('brings the first hot element to the middle of the box when the drawing is wider than it', () => {
    const f = show(sequence), region: HTMLElement = f.nativeElement.querySelector('[role="region"]');
    const rect = (left: number, top: number, width: number, height: number) => ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON() {} }) as DOMRect;
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      return this === region ? rect(0, 0, 400, 300) : this.tagName === 'text' && this.closest('.hot') ? rect(700, 200, 100, 20) : rect(0, 0, 0, 0);
    });
    f.componentInstance.replay();
    f.detectChanges();
    TestBed.tick();
    expect([region.scrollLeft, region.scrollTop]).toEqual([700 + 50 - 200, 200 + 10 - 150]);
    vi.restoreAllMocks();
  });
  it('starts at the top left when nothing is hot', () => {
    const f = show({ ...(sequence as Extract<Sheet, { type: 'sequence' }>), items: [{ from: 'a', to: 'b', text: 'x', kind: 'async' }] }), region: HTMLElement = f.nativeElement.querySelector('[role="region"]');
    region.scrollLeft = 80;
    region.scrollTop = 40;
    f.componentInstance.replay();
    f.detectChanges();
    TestBed.tick();
    expect([region.scrollLeft, region.scrollTop]).toEqual([0, 0]);
  });
  it('reports reduced motion when the user asks for it, follows the setting while open and lets go of it on destroy', () => {
    let listener: () => void = () => {}, removed = 0, matches = false;
    vi.stubGlobal('matchMedia', () => ({ get matches() { return matches; }, addEventListener: (_: string, l: () => void) => (listener = l), removeEventListener: () => removed++ }));
    const f = TestBed.createComponent(SheetView);
    f.componentRef.setInput('sheet', sequence);
    f.detectChanges();
    expect(f.componentInstance.reduced()).toBe(false);
    matches = true;
    listener();
    expect(f.componentInstance.reduced()).toBe(true);
    f.destroy();
    expect(removed).toBe(1);
    expect(show(sequence, true).componentInstance.reduced()).toBe(true);
  });
});

describe('the key of a sheet', () => {
  it('lists only the notation present, each once, in a fixed order', () => {
    expect(keyOf(sequence).map(k => k.label)).toEqual(['Call, the sender waits', 'Async, the sender goes on', 'Reply', 'Busy, from call to reply', 'Stopped', 'One of', 'Note', 'The point of this step', 'Broken', 'Did not happen']);
    expect(keyOf(chart).map(k => k.label)).toEqual(['State', 'Start', 'End', 'Choice', 'Move: trigger [guard] / effect', 'Note', 'The point of this step', 'Broken']);
  });
  it('names the operators of the frames present', () => {
    const s: Sheet = { type: 'sequence', lifelines: [], items: [{ frame: 'loop', parts: [{ guard: 'g', items: [] }] }, { frame: 'par', parts: [{ guard: '', items: [] }, { guard: '', items: [] }] }] };
    expect(keyOf(s).map(k => k.label)).toEqual(['Repeats / At the same time']);
  });
  it('draws a call with a filled head and a reply with a dashed line and an open head', () => {
    const k = Object.fromEntries(keyOf(sequence).map(x => [x.id, x.glyph.map(g => g.c)]));
    expect(k['call']).toEqual(['ln', 'head solid']);
    expect(k['reply']).toEqual(['ln dash', 'head open']);
  });
  it('draws the mark of a state sheet as a state, and of a sequence sheet as an arrow', () => {
    const mark = (k: ReturnType<typeof keyOf>, id: string) => k.find(x => x.id === id)!.glyph.map(g => g.c);
    expect(mark(keyOf(chart), 'hot')).toEqual(['box']);
    expect(mark(keyOf(chart), 'bad')).toEqual(['box', 'solid', 'tick']);
    expect(mark(keyOf(sequence), 'hot')).toEqual(['ln', 'head solid']);
  });
  it('lists the mark of a stop, and gives ok and bad a tick or a cross besides the colour', () => {
    const s: Sheet = { type: 'sequence', lifelines: [], items: [{ stop: 'a', mark: 'bad' }, { from: 'a', to: 'b', text: 'x', kind: 'async', mark: 'ok' }] };
    expect(keyOf(s).filter(k => k.mark).map(k => [k.label, k.glyph.map(g => g.c).includes('tick')])).toEqual([['Works', true], ['Broken', true]]);
  });
});

describe('the marks in the drawing', () => {
  it('puts a tick or a cross at the middle of an ok or bad message, and none on a hot or an unmarked one', () => {
    const marked = (mark?: 'ok' | 'bad' | 'hot'): Sheet => ({ type: 'sequence', lifelines: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }], items: [{ from: 'a', to: 'b', text: 'x', kind: 'async', mark }] });
    const ticks = (m?: 'ok' | 'bad' | 'hot') => show(marked(m)).nativeElement.querySelectorAll('g.msg path.tick').length;
    expect([ticks('ok'), ticks('bad'), ticks('hot'), ticks()]).toEqual([1, 1, 0, 0]);
  });
  it('marks a state, a move and a stop the same way, and draws a marked stop in its colour', () => {
    const el: HTMLElement = show({ ...(chart as Extract<Sheet, { type: 'state' }>), states: [{ id: 'a', x: 100, y: 100, label: 'A', mark: 'ok' }, { id: 'b', x: 500, y: 100, label: 'B' }], moves: [{ from: 'a', to: 'b', text: 'go', mark: 'bad' }] }).nativeElement;
    expect(el.querySelectorAll('g.shape.ok path.tick')).toHaveLength(1);
    expect(el.querySelectorAll('g.move.bad path.tick')).toHaveLength(1);
    const stop: HTMLElement = show({ type: 'sequence', lifelines: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }], items: [{ stop: 'a', mark: 'bad' }] }).nativeElement;
    expect(stop.querySelector('g.stop.bad path.cross')).not.toBeNull();
    expect(stop.querySelectorAll('g.stop path.tick')).toHaveLength(1);
  });
});

describe('the colours of the drawing', () => {
  const css = () => { show(sequence); return [...document.querySelectorAll('style')].map(x => x.textContent).join('\n'); };
  const token = (name: string) => css().match(new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`))![1];
  const lum = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((t, v, i) => t + v * [0.2126, 0.7152, 0.0722][i], 0);
  const ratio = (a: string, b: string) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
  it('draws the lines of a mark at 3:1 on the paper and its text at 4.5:1', () => {
    const paper = token('paper');
    for (const line of ['go', 'ok', 'bad', 'off']) expect(ratio(token(line), paper), `line ${line}`).toBeGreaterThanOrEqual(3);
    for (const text of ['go-ink', 'ok', 'bad', 'off-ink']) expect(ratio(token(text), paper), `text ${text}`).toBeGreaterThanOrEqual(4.5);
  });
  it('rings the focused sheet in white, which stands out from the mat of the light theme (#1f7a74) and the dark theme (#1b6b67)', () => {
    expect(css()).toMatch(/\.paper:focus-visible\s*\{[^}]*outline:\s*3px solid #fff/);
    for (const mat of ['#1f7a74', '#1b6b67']) expect(ratio('#ffffff', mat)).toBeGreaterThanOrEqual(3);
  });
});
