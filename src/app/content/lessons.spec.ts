import { describe, expect, it } from 'vitest';
import { LESSON, LESSONS, LINES, ORDER } from './lines';
import { WEEKS } from './plan';

describe('lessons', () => {
  it.each(LESSONS.map(l => [l.id, l] as const))('%s is complete and consistent', (_, l) => {
    const ids = new Set(l.nodes.map(n => n.id));
    const known = (id: string) => expect(ids.has(id), `${l.id}: ${id}`).toBe(true);
    l.edges.flat().forEach(known);
    const linked = new Set(l.edges.flatMap(([a, b]) => [`${a}>${b}`, `${b}>${a}`]));
    for (const s of l.steps) {
      expect(s.say.split(/\s+/).length, s.title).toBeLessThanOrEqual(45);
      [...(s.on ?? []), ...(s.hot ?? []), ...(s.down ?? []), ...Object.keys(s.tags ?? {}), ...Object.keys(s.fill ?? {}), ...(s.cut ?? []).flat()].forEach(known);
      for (const f of s.flows ?? []) {
        f.path.forEach(known);
        f.path.slice(1).forEach((id, i) => expect(linked.has(`${f.path[i]}>${id}`), `${l.id} / ${s.title}: ${f.path[i]} to ${id} has no track`).toBe(true));
        if (s.on) f.path.forEach(id => expect(s.on, `${l.id} / ${s.title}: hidden ${id}`).toContain(id));
      }
    }
    expect(l.quiz.options[l.quiz.answer]).toBeTruthy();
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

  it('puts every lesson once in the study order and once on the map', () => {
    expect([...ORDER].sort()).toEqual([...LESSON.keys()].sort());
    expect(LINES.flatMap(l => l.stops.filter(s => s.open).map(s => s.id)).sort()).toEqual([...LESSON.keys()].sort());
  });
});
