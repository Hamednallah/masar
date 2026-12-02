import type { Pt } from '../core/geometry';
import type { ClassDiagram, ErDiagram, Mark } from '../core/model';
import { SHEET, classSize, erSize, maxWidth, noteBox, textW } from '../core/notation';
import { markLen } from './shapes';
import type { EndMark } from './shapes';
import { CROP, LABEL_PX, border, crosses, labelBox, labelTries, overlap, segments } from './state-layout';
import type { Box, LLabel } from './state-layout';

export interface LText { x: number; y: number; t: string; cls: string; mark?: 'hot' }
/** `head` is the tinted height of the name; `rules` are the y of the lines that divide the compartments. */
export interface LBox { id: string; x: number; y: number; w: number; h: number; mark?: Mark; head: number; rules: number[]; texts: LText[] }
/** `at` is on the border of the box and (ux, uy) points along the line, away from the box. */
export interface LEnd { at: Pt; ux: number; uy: number; mark?: EndMark; mult?: LLabel }
export interface LLine { i: number; pts: Pt[]; dashed: boolean; ends: [LEnd, LEnd]; label?: LLabel; mark?: Mark; mid: Pt }
export interface BoxLayout { view: { x: number; y: number; w: number; h: number }; boxes: LBox[]; lines: LLine[]; note?: { x: number; y: number; w: number; h: number; lines: string[] }; problems: string[] }
interface LineIn { name: string; from: string; to: string; via?: [number, number][]; label?: string; dashed: boolean; marks: [EndMark?, EndMark?]; mults: [string?, string?]; mark?: Mark }

const HEAD = 44, ROW = 30, PAD = 14, LINE = 28;
// A mark reaches 12 to each side of its line: labels and multiplicities keep further off than that, at any angle.
const LABEL_GAP = 16, MULT_OFF = 30, MULT_ALONG = 8;

function erBox(e: ErDiagram['entities'][number]): LBox {
  const { w, h, keyCol } = erSize(e), top = e.y - h / 2, left = e.x - w / 2;
  const rows = e.rows.flatMap((r, i) => {
    const y = top + HEAD + 25 + i * ROW, mark = r.mark && { mark: r.mark };
    return [
      ...(r.key ? [{ x: left + PAD, y, t: r.key, cls: 'hl k', ...mark }] : []),
      { x: left + PAD + keyCol, y, t: r.name, cls: 'hl', ...mark },
      ...(r.type ? [{ x: left + w - PAD, y, t: r.type, cls: 'small end', ...mark }] : []),
    ];
  });
  return { id: e.id, x: e.x, y: e.y, w, h, mark: e.mark, head: HEAD, rules: [top + HEAD], texts: [{ x: e.x, y: top + 29, t: e.name, cls: 'b mid' }, ...rows] };
}

function classBox(c: ClassDiagram['classes'][number]): LBox {
  const { w, h, head, attrs } = classSize(c), top = c.y - h / 2, left = c.x - w / 2;
  const lines = (list: string[] | undefined, y0: number) => (list ?? []).map((t, i) => ({ x: left + PAD, y: y0 + 27 + i * LINE, t, cls: 'hl' }));
  const rules = [...(c.attrs?.length || c.ops?.length ? [top + head] : []), ...(c.attrs?.length && c.ops?.length ? [top + head + attrs] : [])];
  const texts = [...(c.stereotype ? [{ x: c.x, y: top + 19, t: `<<${c.stereotype}>>`, cls: 'small mid' }] : []), { x: c.x, y: top + (c.stereotype ? 24 : 0) + 27, t: c.name, cls: 'b mid' }];
  return { id: c.id, x: c.x, y: c.y, w, h, mark: c.mark, head, rules, texts: [...texts, ...lines(c.attrs, top + head), ...lines(c.ops, top + head + attrs)] };
}

const WHOLE: Partial<Record<ClassDiagram['links'][number]['kind'], EndMark>> = { composition: 'composition', aggregation: 'aggregation' };
function classLine(l: ClassDiagram['links'][number]): LineIn {
  const head = l.arrow ? 'open' : undefined;
  const marks: LineIn['marks'] = l.kind === 'generalization' ? [undefined, 'generalization'] : l.kind === 'dependency' ? [undefined, 'open'] : [WHOLE[l.kind], head];
  return { name: `the ${l.kind} from ${l.from} to ${l.to}`, from: l.from, to: l.to, via: l.via, label: l.label, dashed: l.kind === 'dependency', marks, mults: [l.mult?.[0], l.mult?.[1]], mark: l.mark };
}

const rectOf = (b: LBox): Box => ({ x0: b.x - b.w / 2, y0: b.y - b.h / 2, x1: b.x + b.w / 2, y1: b.y + b.h / 2 });
const unit = (p: Pt, q: Pt) => { const len = Math.hypot(q.x - p.x, q.y - p.y) || 1; return { ux: (q.x - p.x) / len, uy: (q.y - p.y) / len }; };
const pad = (b: Box, k: number): Box => ({ x0: b.x0 - k, y0: b.y0 - k, x1: b.x1 + k, y1: b.y1 + k });

/** Positions from the author. Lines run border to border, with their marks next to the boxes; labels and multiplicities sit clear of every box, line and other label. */
export function layoutBoxes(d: ErDiagram | ClassDiagram): BoxLayout {
  const boxes = d.type === 'er' ? d.entities.map(erBox) : d.classes.map(classBox);
  const ins: LineIn[] = d.type === 'er'
    ? d.links.map(l => ({ name: `the line from ${l.a} to ${l.b}`, from: l.a, to: l.b, via: l.via, label: l.label, dashed: !l.identifying, marks: l.ends, mults: [], mark: l.mark }))
    : d.links.map(classLine);
  const at = new Map(boxes.map(b => [b.id, b])), problems: string[] = [];
  const clip = (b: LBox) => ({ kind: 'box' as const, x: b.x, y: b.y, w: b.w, h: b.h });
  const lines: LLine[] = ins.map((l, i) => {
    const a = at.get(l.from)!, b = at.get(l.to)!, via = (l.via ?? []).map(([x, y]) => ({ x, y }));
    const pts = [border(clip(a), via[0] ?? b), ...via, border(clip(b), via.at(-1) ?? a)];
    const longest = [...segments(pts)].sort((x, y) => y.len - x.len)[0];
    return { i, pts, dashed: l.dashed, mark: l.mark, mid: { x: (longest.p.x + longest.q.x) / 2, y: (longest.p.y + longest.q.y) / 2 }, ends: [{ at: pts[0], ...unit(pts[0], pts[1]), mark: l.marks[0] }, { at: pts.at(-1)!, ...unit(pts.at(-1)!, pts.at(-2)!), mark: l.marks[1] }] };
  });

  const note = d.note && { x: d.note.x, y: d.note.y, ...noteBox(d.note.text) };
  const noteRect: Box | undefined = note && { x0: note.x, y0: note.y, x1: note.x + note.w, y1: note.y + note.h };
  const solid: Box[] = [...boxes.map(b => pad(rectOf(b), 6)), ...(noteRect ? [noteRect] : [])];
  const placed: Box[] = [];
  const clear = (r: Box) => r.x0 >= 0 && r.x1 <= SHEET.w && r.y0 >= 0 && r.y1 <= SHEET.h && !solid.some(o => overlap(o, r)) && !placed.some(o => overlap(pad(o, 3), r)) && !lines.some(l => segments(l.pts).some(s => crosses(s.p, s.q, r)));

  lines.forEach((line, i) => {
    const l = ins[i], segs = segments(line.pts), first = segs[0].len, last = segs.at(-1)!.len, [m0, m1] = line.ends.map(e => markLen(e.mark));
    if (segs.length === 1 ? first < m0 + m1 + 10 : first < m0 || last < m1) problems.push(`${l.name} is too short for its marks`);
    line.ends.forEach((e, k) => {
      const text = l.mults[k];
      if (!text) return;
      const w = Math.ceil(textW(text, LABEL_PX)) + 8, h = 24, along = Math.abs(e.ux) * (w / 2) + Math.abs(e.uy) * (h / 2);
      let nx = -e.uy, ny = e.ux;
      if (ny > 0 || (ny === 0 && nx < 0)) { nx = -nx; ny = -ny; }
      const tries = [1, -1].map(side => ({ text, cx: Math.round(e.at.x + e.ux * (MULT_ALONG + along) + nx * side * MULT_OFF), cy: Math.round(e.at.y + e.uy * (MULT_ALONG + along) + ny * side * MULT_OFF), w, h }));
      const found = tries.find(t => clear(labelBox(t)));
      if (!found) problems.push(`the multiplicity "${text}" of ${l.name} has no free place`);
      e.mult = found ?? tries[0];
      placed.push(labelBox(e.mult));
    });
  });
  lines.forEach((line, i) => {
    const l = ins[i];
    if (!l.label) return;
    const tries = labelTries(l.label, [...segments(line.pts)].sort((x, y) => y.len - x.len)[0], undefined, LABEL_GAP), found = tries.find(t => clear(labelBox(t)));
    if (!found) problems.push(`the label "${l.label}" of ${l.name} has no free place`);
    line.label = found ?? tries[0];
    placed.push(labelBox(line.label));
  });

  lines.forEach((line, i) => {
    for (const b of boxes) if (b.id !== ins[i].from && b.id !== ins[i].to && segments(line.pts).some(s => crosses(s.p, s.q, rectOf(b)))) problems.push(`${ins[i].name} runs through ${b.id}`);
  });
  if (noteRect) for (const b of boxes) if (overlap(noteRect, rectOf(b))) problems.push(`the note covers ${b.id}`);

  const all: Box[] = [...boxes.map(rectOf), ...(noteRect ? [noteRect] : []), ...placed, ...lines.flatMap(l => l.pts.map(p => ({ x0: p.x, y0: p.y, x1: p.x, y1: p.y })))];
  const x0 = Math.min(...all.map(b => b.x0)) - CROP, y0 = Math.min(...all.map(b => b.y0)) - CROP;
  const view = { x: x0, y: y0, w: Math.max(...all.map(b => b.x1)) + CROP - x0, h: Math.max(...all.map(b => b.y1)) + CROP - y0 };
  if (all.length && view.w > maxWidth(15)) problems.push(`the diagram is ${view.w} units wide, at most ${maxWidth(15)}: bring the boxes closer`);
  return { view: all.length ? view : { x: 0, y: 0, w: SHEET.w, h: SHEET.h }, boxes, lines, note, problems };
}
