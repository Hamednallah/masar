import { Component, DestroyRef, computed, effect, inject, input, linkedSignal, signal, untracked } from '@angular/core';
import { Lesson, SceneState, Tone } from '../core/model';
import { Pt, d, ease, pointAt, route } from '../core/geometry';
import { P, box } from './iso';
import { PARCEL, PARTS } from './parts';

const REST = 1.1;
const ground = (n: Pt): Pt => ({ x: (n.x - 300) / 39, y: (n.y - 225) / 39 });
const flat = (p: Pt) => P(p.x, p.y);
interface View { x: number; y: number; w: number; h: number }

@Component({ selector: 'app-scene', templateUrl: './scene.html', styleUrls: ['./scene.css', './parts.css'] })
export class Scene {
  readonly lesson = input.required<Lesson>();
  readonly state = input.required<SceneState>();
  readonly caption = input('');
  readonly paused = input(false);
  readonly parts = PARTS;
  readonly parcel = PARCEL;
  readonly cells = [0, 1, 2, 3, 4, 5, 6, 7];

  private readonly t = linkedSignal<unknown, number>({ source: () => this.state(), computation: () => 0 });
  private readonly media = matchMedia('(prefers-reduced-motion: reduce)');
  readonly reduced = signal(this.media.matches);

  private readonly at = computed(() => new Map(this.lesson().nodes.map(n => [n.id, ground(n)])));
  private readonly shown = computed(() => {
    const on = this.state().on;
    return this.lesson().nodes.filter(n => !on || on.includes(n.id));
  });

  readonly mat = computed(() => {
    const g = [...this.at().values()];
    const x0 = Math.floor(Math.min(...g.map(p => p.x)) - 1.8), y0 = Math.floor(Math.min(...g.map(p => p.y)) - 1.8);
    const x1 = Math.ceil(Math.max(...g.map(p => p.x)) + 1.8), y1 = Math.ceil(Math.max(...g.map(p => p.y)) + 1.8);
    const lines: { d: string; strong: boolean }[] = [];
    for (let x = x0 + 1; x < x1; x++) lines.push({ d: d([P(x, y0 + 0.4), P(x, y1 - 0.4)]), strong: x % 4 === 0 });
    for (let y = y0 + 1; y < y1; y++) lines.push({ d: d([P(x0 + 0.4, y), P(x1 - 0.4, y)]), strong: y % 4 === 0 });
    const ticks = Array.from({ length: (x1 - x0 - 1) * 5 }, (_, i) => {
      const x = x0 + 0.5 + i / 5;
      return d([P(x, y1 - 0.4), P(x, y1 - (i % 5 ? 0.55 : 0.7))]);
    });
    return { slab: box(x0, y0, -0.3, x1 - x0, y1 - y0, 0.3, 'mat'), shade: box(x0 + 0.3, y0 + 0.3, -0.7, x1 - x0, y1 - y0, 0, 'shade')[2].d, lines, ticks: ticks.join('') };
  });

  readonly edges = computed(() => {
    const cut = new Set((this.state().cut ?? []).flatMap(([a, b]) => [a + b, b + a]));
    const ids = new Set(this.shown().map(n => n.id));
    return this.lesson().edges.map(([a, b]) => ({ key: a + b, path: d(this.road(a, b)), show: ids.has(a) && ids.has(b), cut: cut.has(a + b) }));
  });

  readonly nodes = computed(() => {
    const s = this.state(), ids = new Set(this.shown().map(n => n.id));
    return this.lesson().nodes
      .map(n => ({
        ...n,
        g: this.at().get(n.id)!,
        p: flat(this.at().get(n.id)!),
        show: ids.has(n.id),
        hot: !!s.hot?.includes(n.id),
        down: !!s.down?.includes(n.id),
        tag: s.tags?.[n.id],
        fill: s.fill?.[n.id],
      }))
      .sort((a, b) => a.g.x + a.g.y - b.g.x - b.g.y);
  });

  private readonly flows = computed(() =>
    (this.state().flows ?? []).map(f => {
      const dur = f.dur ?? 1.1, at = f.at ?? 0;
      const legs = f.path.slice(1).map((id, i) => this.road(f.path[i], id));
      return { label: f.label, tone: (f.tone ?? 'go') as Tone, at, dur, legs, path: f.path, end: at + legs.length * dur };
    }),
  );
  private readonly total = computed(() => Math.max(0, ...this.flows().map(f => f.end)) + REST);

  readonly parcels = computed(() => {
    const t = this.t();
    return this.flows().flatMap((f, i) => {
      const leg = Math.floor((t - f.at) / f.dur);
      if (t < f.at || leg >= f.legs.length) return [];
      const k = ease((t - f.at) / f.dur - leg), p = pointAt(f.legs[leg], k);
      const size = Math.min(1, k / 0.14, (1 - k) / 0.14);
      return [{ key: i, tone: f.tone, label: k > 0.2 && k < 0.8 ? f.label : undefined, x: p.x, y: p.y, size }];
    });
  });

  readonly rings = computed(() => {
    const t = this.t();
    return this.flows().flatMap((f, i) =>
      f.legs.flatMap((_, k) => {
        const age = t - (f.at + (k + 1) * f.dur) + 0.08;
        const p = flat(this.at().get(f.path[k + 1])!);
        return age > 0 && age < 0.6 ? [{ key: `${i}-${k}`, ...p, tone: f.tone, r: 44 + age * 46, o: 1 - age / 0.6 }] : [];
      }),
    );
  });

  /** Reduced motion: numbered markers, spread along the track they share. */
  readonly stills = computed(() => {
    const legs = this.flows()
      .flatMap((f, i) => f.legs.map((_, k) => {
        const [a, b] = [f.path[k], f.path[k + 1]].sort();
        return { key: `${i}-${k}`, tone: f.tone, label: k ? '' : f.label, at: f.at + k * f.dur, a, b };
      }))
      .sort((x, y) => x.at - y.at);
    return legs.map((m, i) => {
      const shared = legs.filter(o => o.a === m.a && o.b === m.b);
      const k = 0.25 + (0.5 * (shared.indexOf(m) + 1)) / (shared.length + 1);
      return { ...m, n: i + 1, up: shared.indexOf(m) % 2 ? 36 : -22, ...pointAt(this.road(m.a, m.b), k) };
    });
  });

  /** The camera frames what the step is about. */
  private readonly frame = computed<View>(() => {
    const p = this.shown().map(n => flat(this.at().get(n.id)!));
    const x0 = Math.min(...p.map(q => q.x)) - 118, x1 = Math.max(...p.map(q => q.x)) + 118;
    const y0 = Math.min(...p.map(q => q.y)) - 118, y1 = Math.max(...p.map(q => q.y)) + 82;
    const w = Math.max(480, x1 - x0), h = Math.max(350, y1 - y0);
    return { x: (x0 + x1 - w) / 2, y: (y0 + y1 - h) / 2, w, h };
  });
  private readonly cam = signal<View | null>(null);
  readonly viewBox = computed(() => {
    const v = this.cam() ?? this.frame();
    return `${v.x.toFixed(1)} ${v.y.toFixed(1)} ${v.w.toFixed(1)} ${v.h.toFixed(1)}`;
  });

  constructor() {
    const onMedia = () => this.reduced.set(this.media.matches);
    this.media.addEventListener('change', onMedia);
    inject(DestroyRef).onDestroy(() => this.media.removeEventListener('change', onMedia));

    const playing = computed(() => !this.paused() && !this.reduced() && this.flows().length > 0);
    effect(onCleanup => {
      if (!playing()) return;
      let last = performance.now();
      const tick = (ms: number) => {
        this.t.update(t => (t + Math.max(0, Math.min(0.05, (ms - last) / 1000))) % this.total());
        last = ms;
        raf = requestAnimationFrame(tick);
      };
      let raf = requestAnimationFrame(tick);
      onCleanup(() => cancelAnimationFrame(raf));
    });

    effect(onCleanup => {
      const to = this.frame(), from = untracked(this.cam);
      if (!from || this.reduced()) {
        this.cam.set(to);
        return;
      }
      const start = performance.now();
      const move = (ms: number) => {
        const k = ease(Math.min(1, Math.max(0, (ms - start) / 750)));
        this.cam.set({ x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k, w: from.w + (to.w - from.w) * k, h: from.h + (to.h - from.h) * k });
        if (k < 1) raf = requestAnimationFrame(move);
      };
      let raf = requestAnimationFrame(move);
      onCleanup(() => cancelAnimationFrame(raf));
    });
  }

  replay() {
    this.t.set(0);
  }

  private road(a: string, b: string): Pt[] {
    const from = this.at().get(a), to = this.at().get(b);
    if (!from || !to) throw new Error(`${this.lesson().id}: unknown node ${from ? b : a}`);
    return route(from, to).map(flat);
  }
}
