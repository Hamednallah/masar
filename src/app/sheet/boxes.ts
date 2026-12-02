import { Component, ViewEncapsulation, computed, input } from '@angular/core';
import type { ClassDiagram, ErDiagram } from '../core/model';
import { layoutBoxes } from './box-layout';
import { badge, endMark, fold, line, page, rect } from './shapes';
import { classWords, erWords } from './words';

/** Tables or classes: boxes with compartments, joined by lines that carry their marks. */
@Component({ selector: 'app-boxes', templateUrl: './boxes.html', encapsulation: ViewEncapsulation.None })
export class BoxesView {
  readonly sheet = input.required<ErDiagram | ClassDiagram>();
  readonly caption = input('');
  readonly words = computed(() => { const s = this.sheet(); return s.type === 'er' ? erWords(s) : classWords(s); });
  readonly v = computed(() => {
    const l = layoutBoxes(this.sheet());
    return {
      ...l,
      per: Math.min(0.3, 3 / Math.max(1, l.lines.length)),
      viewBox: `${l.view.x} ${l.view.y} ${l.view.w} ${l.view.h}`,
      boxes: l.boxes.map(b => {
        const x = b.x - b.w / 2, y = b.y - b.h / 2;
        return { ...b, box: rect(x, y, b.w, b.h), tint: rect(x + 1, y + 1, b.w - 2, b.head - 1), rules: b.rules.map(r => line([x, r], [x + b.w, r])), badge: badge(b.mark, x + b.w - 2, y + 2) };
      }),
      lines: l.lines.map(m => ({ ...m, d: line(...m.pts.map(p => [p.x, p.y] as [number, number])), marks: m.ends.flatMap(e => (e.mark ? endMark(e.at.x, e.at.y, e.ux, e.uy, e.mark) : [])), badge: badge(m.mark, m.mid.x, m.mid.y) })),
      note: l.note && { ...l.note, d: page(l.note.x, l.note.y, l.note.w, l.note.h), fold: fold(l.note.x, l.note.y, l.note.w) },
    };
  });
}
