import { describe, expect, it } from 'vitest';
import { LESSON, LESSONS } from './all';
import { ORDER, PATHS } from './paths';
import { SceneState } from '../core/model';
import { check as problemsOf } from '../sheet/check';
import { WEEKS } from './plan';

describe('lessons', () => {
  it.each(LESSONS.map(l => [l.id, l] as const))('%s is complete and consistent', (_, l) => {
    const ids = new Set(l.nodes.map(n => n.id));
    const known = (id: string) => expect(ids.has(id), `${l.id}: ${id}`).toBe(true);
    l.edges.flat().forEach(known);
    const linked = new Set(l.edges.flatMap(([a, b]) => [`${a}>${b}`, `${b}>${a}`]));
    const check = (st: SceneState, where: string) => {
      if (st.sheet) expect(problemsOf(st.sheet), where).toEqual([]);
      [...(st.on ?? []), ...(st.hot ?? []), ...(st.down ?? []), ...Object.keys(st.tags ?? {}), ...Object.keys(st.fill ?? {}), ...(st.cut ?? []).flat()].forEach(known);
      for (const f of st.flows ?? []) {
        f.path.forEach(known);
        f.path.slice(1).forEach((id, i) => expect(linked.has(`${f.path[i]}>${id}`), `${where}: ${f.path[i]} to ${id} has no track`).toBe(true));
        if (st.on) f.path.forEach(id => expect(st.on, `${where}: hidden ${id}`).toContain(id));
      }
    };
    for (const s of l.steps) {
      expect(s.say.split(/\s+/).length, s.title).toBeLessThanOrEqual(45);
      expect((s.inside ?? '').split(/\s+/).length, s.title).toBeLessThanOrEqual(70);
      check(s, `${l.id} / ${s.title}`);
      for (const lever of s.levers ?? []) {
        expect(lever.then.split(/\s+/).length, lever.label).toBeLessThanOrEqual(45);
        check({ ...s, ...lever.set }, `${l.id} / ${s.title} / ${lever.label}`);
      }
    }
    expect(l.quiz.length).toBeGreaterThanOrEqual(1);
    for (const q of l.quiz) expect(q.options[q.answer], q.q).toBeTruthy();
    expect(!!l.explain, 'explain and drill come together').toBe(!!l.drill);
    expect(l.cards.length).toBeGreaterThanOrEqual(2);
    expect(new Set(l.cards.map(c => c.id)).size).toBe(l.cards.length);
    expect(l.sources.length).toBeGreaterThanOrEqual(1);
    for (const n of l.nodes) {
      expect(n.x).toBeGreaterThanOrEqual(60);
      expect(n.x).toBeLessThanOrEqual(545);
      expect(n.y).toBeGreaterThanOrEqual(78);
      expect(n.y).toBeLessThanOrEqual(375);
    }
  });

  it('gives every plan task its own id', () => {
    const ids = WEEKS.flatMap(w => w.tasks.map(t => t.id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('puts every lesson once on a path', () => {
    expect([...ORDER].sort()).toEqual([...LESSON.keys()].sort());
  });

  it('resolves a stop to its full lesson first, then the short one, and leaves planned stops without an id', () => {
    const stop = (name: string) => PATHS.flatMap(p => p.levels.flatMap(l => l.stops)).find(s => s.name === name)!;
    expect(stop('Signals, computed, effect')).toEqual({ name: 'Signals, computed, effect', slug: 'angular', id: 'angular-deep' });
    expect(stop('Cache-aside')).toEqual({ name: 'Cache-aside', slug: 'redis', id: 'redis' });
    expect(stop('Estimation')).toEqual({ name: 'Estimation', slug: 'estimation', id: undefined });
  });

  it('gives a path no two stops with the same name', () => {
    for (const p of PATHS) {
      const names = p.levels.flatMap(l => l.stops.map(s => s.name));
      expect(new Set(names).size, p.name).toBe(names.length);
    }
  });
});
