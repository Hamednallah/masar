import { Component, DestroyRef, computed, effect, inject, input, linkedSignal, signal } from '@angular/core';
import { Lesson, SceneNode, Tone } from '../core/model';
import { d, ease, pointAt, route } from '../core/geometry';
import { ICONS } from './icons';

const REST = 1.1;

@Component({
  selector: 'app-scene',
  templateUrl: './scene.html',
  styleUrl: './scene.css',
})
export class Scene {
  readonly lesson = input.required<Lesson>();
  readonly step = input.required<number>();
  readonly paused = input(false);
  readonly icons = ICONS;
  readonly cells = [0, 1, 2, 3, 4, 5, 6, 7];

  private readonly t = linkedSignal<unknown, number>({ source: () => this.now(), computation: () => 0 });
  private readonly media = matchMedia('(prefers-reduced-motion: reduce)');
  readonly reduced = signal(this.media.matches);

  readonly now = computed(() => this.lesson().steps[this.step()]);
  private readonly byId = computed(() => new Map(this.lesson().nodes.map(n => [n.id, n])));

  readonly edges = computed(() => {
    const s = this.now(), cut = new Set((s.cut ?? []).flatMap(([a, b]) => [a + b, b + a]));
    const on = (id: string) => !s.on || s.on.includes(id);
    return this.lesson().edges.map(([a, b]) => ({
      key: a + b,
      path: d(route(this.node(a), this.node(b))),
      show: on(a) && on(b),
      cut: cut.has(a + b),
    }));
  });

  readonly nodes = computed(() => {
    const s = this.now();
    return this.lesson().nodes.map(n => ({
      ...n,
      show: !s.on || s.on.includes(n.id),
      hot: !!s.hot?.includes(n.id),
      down: !!s.down?.includes(n.id),
      tag: s.tags?.[n.id],
      fill: s.fill?.[n.id],
    }));
  });

  private readonly flows = computed(() =>
    (this.now().flows ?? []).map(f => {
      const dur = f.dur ?? 1, at = f.at ?? 0;
      const legs = f.path.slice(1).map((id, i) => route(this.node(f.path[i]), this.node(id)));
      return { label: f.label, tone: (f.tone ?? 'go') as Tone, at, dur, legs, path: f.path, end: at + legs.length * dur };
    }),
  );
  private readonly total = computed(() => Math.max(0, ...this.flows().map(f => f.end)) + REST);

  readonly trains = computed(() => {
    const t = this.t();
    return this.flows().flatMap((f, i) => {
      const leg = Math.floor((t - f.at) / f.dur);
      if (t < f.at || leg >= f.legs.length) return [];
      const local = (t - f.at) / f.dur - leg;
      const f01 = ease(local);
      const trail = [1, 2, 3, 4].map(k => ({ ...pointAt(f.legs[leg], ease(Math.max(0, local - k * 0.035))), r: 12 - k * 2, o: 0.5 - k * 0.1 }));
      return [{ key: i, tone: f.tone, label: f01 > 0.2 && f01 < 0.8 ? f.label : undefined, trail, ...pointAt(f.legs[leg], f01) }];
    });
  });

  readonly pulses = computed(() => {
    const t = this.t();
    return this.flows().flatMap((f, i) =>
      f.legs.flatMap((_, k) => {
        const age = t - (f.at + (k + 1) * f.dur);
        const n = this.node(f.path[k + 1]);
        return age > 0 && age < 0.5 ? [{ key: `${i}-${k}`, x: n.x, y: n.y, tone: f.tone, r: 42 + age * 44, o: 1 - age * 2 }] : [];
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
      const at = 0.25 + (0.5 * (shared.indexOf(m) + 1)) / (shared.length + 1);
      return { ...m, n: i + 1, up: shared.indexOf(m) % 2 ? 34 : -20, ...pointAt(route(this.node(m.a), this.node(m.b)), at) };
    });
  });

  readonly summary = computed(() => `${this.lesson().title}. ${this.now().title}. ${this.now().say}`);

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
  }

  replay() {
    this.t.set(0);
  }

  private node(id: string): SceneNode {
    const n = this.byId().get(id);
    if (!n) throw new Error(`${this.lesson().id}: unknown node ${id}`);
    return n;
  }
}
