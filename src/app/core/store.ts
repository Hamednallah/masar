import { DestroyRef, Injectable, computed, effect, inject, signal } from '@angular/core';
import { CATALOG, PACK_META } from '../content/catalog';
import { BY_ID, ORDER } from '../content/paths';

const NUMBERS = ['stability', 'stabilityFast', 'difficulty', 'state', 'reps', 'lapses', 'scheduledDays', 'learningStep'] as const;
export type CardState = Record<(typeof NUMBERS)[number], number> & { scheduleStatus: string; cardId: string; dueAt: string; lastReviewAt: string | null };
export interface Progress {
  version: 1;
  done: Record<string, string>;
  at: Record<string, number>;
  tasks: Record<string, true>;
  blocks: Record<string, string[]>;
  said: Record<string, true>;
  drilled: Record<string, true>;
  /** Paths whose must-know facts are in the review deck. */
  learn: Record<string, true>;
  /** Interview answers: 1 missed, 2 shaky, 3 solid. */
  asked: Record<string, number>;
  cards: Record<string, CardState>;
}
export const EMPTY: Progress = { version: 1, done: {}, at: {}, tasks: {}, blocks: {}, said: {}, drilled: {}, learn: {}, asked: {}, cards: {} };
export const KEY = 'masar:progress';
const obj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const keep = <T>(v: unknown, ok: (x: unknown) => boolean) =>
  Object.fromEntries(Object.entries(obj(v) ? v : {}).filter(([, x]) => ok(x))) as Record<string, T>;
const date = (v: unknown) => typeof v === 'string' && !Number.isNaN(Date.parse(v));

function card(x: unknown): CardState | null {
  if (!obj(x) || !date(x['dueAt']) || !(x['lastReviewAt'] === null || date(x['lastReviewAt']))) return null;
  if (typeof x['scheduleStatus'] !== 'string' || typeof x['cardId'] !== 'string' || !NUMBERS.every(k => Number.isFinite(x[k]))) return null;
  const numbers = Object.fromEntries(NUMBERS.map(k => [k, x[k]]));
  return { ...numbers, scheduleStatus: x['scheduleStatus'], cardId: x['cardId'], dueAt: x['dueAt'], lastReviewAt: x['lastReviewAt'] } as CardState;
}

/** A file or stored value is untrusted: keep only what has the right shape. */
export function parse(text: string): Progress {
  const raw: unknown = JSON.parse(text);
  if (!obj(raw) || raw['version'] !== 1) throw new Error('This is not a Masar progress file.');
  return {
    version: 1,
    done: keep<string>(raw['done'], date),
    at: keep<number>(raw['at'], x => Number.isInteger(x) && (x as number) >= 0 && (x as number) < 50),
    tasks: keep<true>(raw['tasks'], x => x === true),
    blocks: keep<string[]>(raw['blocks'], x => Array.isArray(x) && x.every(s => typeof s === 'string')),
    said: keep<true>(raw['said'], x => x === true),
    drilled: keep<true>(raw['drilled'], x => x === true),
    learn: keep<true>(raw['learn'], x => x === true),
    asked: keep<number>(raw['asked'], x => x === 1 || x === 2 || x === 3),
    cards: Object.fromEntries(Object.entries(obj(raw['cards']) ? raw['cards'] : {}).flatMap(([k, x]) => { const c = card(x); return c ? [[k, c]] : []; })),
  };
}

export const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** A review card by id, with where its text lives: a lesson of the path, or its must-know pack when lesson is null. */
export interface CardRef { id: string; path: string; lesson: string | null; card: string }

@Injectable({ providedIn: 'root' })
export class Store {
  readonly p = signal<Progress>(this.load());
  readonly saveFailed = signal(false);
  private readonly now = signal(new Date());
  readonly today = computed(() => dayKey(this.now()));

  readonly doneCount = computed(() => CATALOG.filter(r => this.p().done[r.id]).length);
  readonly next = computed(() => BY_ID.get(ORDER.find(id => !this.p().done[id]) ?? ORDER[0])!);
  readonly deck = computed<CardRef[]>(() => [
    ...CATALOG.filter(r => this.p().done[r.id]).flatMap(r => r.cards.map(card => ({ id: `${r.id}:${card}`, path: r.path, lesson: r.id, card }))),
    ...PACK_META.filter(k => this.p().learn[k.path]).flatMap(k => k.must.map(card => ({ id: `must-${k.path}:${card}`, path: k.path, lesson: null, card }))),
  ]);

  constructor() {
    effect(() => {
      const p = this.p();
      try {
        localStorage.setItem(KEY, JSON.stringify(p));
        this.saveFailed.set(false);
      } catch {
        this.saveFailed.set(true);
      }
    });
    const fromOtherTab = (e: StorageEvent) => {
      if (e.key === KEY && e.newValue) this.take(e.newValue);
    };
    const onShow = () => {
      if (document.visibilityState !== 'visible') return;
      this.now.set(new Date());
      try {
        const text = localStorage.getItem(KEY);
        if (text && text !== JSON.stringify(this.p())) this.take(text);
      } catch {
        this.saveFailed.set(true);
      }
    };
    window.addEventListener('storage', fromOtherTab);
    document.addEventListener('visibilitychange', onShow);
    const clock = setInterval(() => this.now.set(new Date()), 15_000);
    inject(DestroyRef).onDestroy(() => {
      window.removeEventListener('storage', fromOtherTab);
      document.removeEventListener('visibilitychange', onShow);
      clearInterval(clock);
    });
  }

  due(): CardRef[] {
    const cards = this.p().cards, now = this.now();
    return this.deck().filter(c => !cards[c.id] || Date.parse(cards[c.id].dueAt) <= now.getTime());
  }
  finish(id: string) {
    this.p.update(p => ({ ...p, done: { ...p.done, [id]: p.done[id] ?? new Date().toISOString() }, at: { ...p.at, [id]: 0 } }));
  }
  stand(id: string, step: number) {
    this.p.update(p => ({ ...p, at: { ...p.at, [id]: step } }));
  }
  grade(id: string, n: 1 | 2 | 3) {
    this.p.update(p => ({ ...p, asked: { ...p.asked, [id]: n } }));
  }
  toggle(list: 'tasks' | 'said' | 'drilled' | 'learn', id: string) {
    this.p.update(p => {
      const { [id]: was, ...rest } = p[list];
      return { ...p, [list]: was ? rest : { ...p[list], [id]: true } };
    });
  }
  /** Passed the questions, said it aloud, built the drill. */
  mastered(id: string) {
    const p = this.p();
    return !!p.done[id] && !!p.said[id] && !!p.drilled[id];
  }
  toggleBlock(id: string) {
    this.p.update(p => {
      const day = p.blocks[this.today()] ?? [];
      return { ...p, blocks: { ...p.blocks, [this.today()]: day.includes(id) ? day.filter(b => b !== id) : [...day, id] } };
    });
  }
  saveCard(id: string, state: CardState) {
    this.now.set(new Date());
    this.p.update(p => ({ ...p, cards: { ...p.cards, [id]: state } }));
  }
  import(text: string) {
    this.p.set(parse(text));
  }

  private take(text: string) {
    try {
      this.p.set(parse(text));
    } catch (e) {
      console.error('Progress from another tab is unreadable and was ignored.', e);
    }
  }
  private load(): Progress {
    let text: string | null = null;
    try {
      text = localStorage.getItem(KEY);
      return text ? parse(text) : EMPTY;
    } catch (e) {
      console.error('Saved progress is unreadable. A copy is kept.', e);
      try {
        if (text) localStorage.setItem(KEY + ':unreadable', text);
      } catch {
        // storage is full or blocked; saveFailed shows it on the next write
      }
      return EMPTY;
    }
  }
}
