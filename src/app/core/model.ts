export type Kind =
  | 'client' | 'svc' | 'db' | 'cache' | 'queue' | 'log' | 'worker' | 'lock' | 'doc' | 'node' | 'pod' | 'lb' | 'flag' | 'clock' | 'bin'
  | 'table' | 'index' | 'ext' | 'session' | 'page' | 'signal' | 'person';
export type Tone = 'go' | 'ok' | 'bad' | 'copy';

export interface SceneNode { id: string; kind: Kind; x: number; y: number; label: string }
export interface Flow { path: string[]; label?: string; tone?: Tone; at?: number; dur?: number }
export interface Meter { label: string; value: string; pct: number; bad?: boolean }
/** A lever on the bench. Flipping it lays its state over the step. */
export interface Lever { label: string; then: string; set: Partial<SceneState> }
export type Mark = 'hot' | 'ok' | 'bad' | 'off';
export interface SeqMessage { from: string; to: string; text: string; kind: 'call' | 'async' | 'reply'; mark?: Mark }
export interface SeqFrame { frame: 'loop' | 'alt' | 'opt' | 'par'; parts: { guard: string; items: SeqItem[] }[] }
export interface SeqStop { stop: string; mark?: Mark }
export interface SeqNote { note: string; at: string }
export type SeqItem = SeqMessage | SeqFrame | SeqStop | SeqNote;
export interface Sequence { type: 'sequence'; lifelines: { id: string; label: string }[]; items: SeqItem[] }
export interface ChartState { id: string; x: number; y: number; label?: string; kind?: 'start' | 'end' | 'choice'; mark?: Mark }
export interface ChartMove { from: string; to: string; text?: string; via?: [number, number][]; mark?: Mark }
export interface StateChart { type: 'state'; states: ChartState[]; moves: ChartMove[]; note?: { x: number; y: number; text: string } }
/** How many of this table sit at one end of a line, one to many: the maximum, then the minimum. */
export type Cardinality = '1' | '0..1' | '1..*' | '0..*';
/** A row of a table: a key, a column, and its type or constraint. */
export interface ErRow { key?: 'PK' | 'FK' | 'PK,FK'; name: string; type?: string; mark?: 'hot' }
export interface ErEntity { id: string; x: number; y: number; name: string; rows: ErRow[]; mark?: Mark }
/** `ends` holds the mark at `a`, then the mark at `b`. A solid line is identifying, a dashed one is not. */
export interface ErLink { a: string; b: string; ends: [Cardinality, Cardinality]; label: string; identifying?: boolean; via?: [number, number][]; mark?: Mark }
export interface ErDiagram { type: 'er'; entities: ErEntity[]; links: ErLink[]; note?: { x: number; y: number; text: string } }
export type Multiplicity = '1' | '0..1' | '*' | '1..*';
export interface ClassBox { id: string; x: number; y: number; name: string; stereotype?: string; attrs?: string[]; ops?: string[]; mark?: Mark }
/** The diamond of a composition or aggregation sits at `from`, the triangle of a generalization at `to`. `mult` holds the end at `from`, then at `to`. */
export interface ClassLink {
  kind: 'association' | 'composition' | 'aggregation' | 'generalization' | 'dependency';
  from: string; to: string; label?: string; mult?: [Multiplicity, Multiplicity]; arrow?: boolean; via?: [number, number][]; mark?: Mark;
}
export interface ClassDiagram { type: 'class'; classes: ClassBox[]; links: ClassLink[]; note?: { x: number; y: number; text: string } }
/** A flat UML drawing. A step carries one, and a lever's `set.sheet` replaces it whole. */
export type Sheet = Sequence | StateChart | ErDiagram | ClassDiagram;
export interface SceneState {
  sheet?: Sheet;
  on?: string[];
  hot?: string[];
  down?: string[];
  tags?: Record<string, string>;
  fill?: Record<string, number>;
  cut?: [string, string][];
  flows?: Flow[];
  meters?: Meter[];
}
export interface Step extends SceneState {
  title: string;
  say: string;
  code?: string;
  /** How it works inside, for the second reading. */
  inside?: string;
  levers?: Lever[];
}
export interface Quiz { q: string; options: string[]; answer: number; why: string }
/** The id never changes: saved review state hangs on it. */
export interface Card { id: string; q: string; a: string }
export interface Lesson {
  id: string;
  station: string;
  title: string;
  hook: string;
  minutes: number;
  nodes: SceneNode[];
  edges: [string, string][];
  steps: Step[];
  quiz: Quiz[];
  /** Say this aloud, then compare. */
  explain?: { prompt: string; points: string[] };
  drill?: { task: string; done: string[] };
  cards: Card[];
  sources: { label: string; url: string }[];
}

export interface Qa { q: string; a: string }
/** What a path opens with and what it ends with. */
export interface Pack {
  path: string;
  intro: string[];
  terms: { term: string; def: string }[];
  /** To memorise. Becomes review cards. */
  must: Card[];
  interview: { easy: Qa[]; mid: Qa[]; hard: Qa[] };
  sources: { label: string; url: string }[];
}
