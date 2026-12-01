export type Kind =
  | 'client' | 'svc' | 'db' | 'cache' | 'queue' | 'log' | 'worker' | 'lock' | 'doc' | 'node' | 'pod' | 'lb' | 'flag' | 'clock' | 'bin'
  | 'table' | 'index' | 'ext' | 'session' | 'page' | 'signal' | 'person';
export type Tone = 'go' | 'ok' | 'bad' | 'copy';

export interface SceneNode { id: string; kind: Kind; x: number; y: number; label: string }
export interface Flow { path: string[]; label?: string; tone?: Tone; at?: number; dur?: number }
export interface Meter { label: string; value: string; pct: number; bad?: boolean }
/** A lever on the bench. Flipping it lays its state over the step. */
export interface Lever { label: string; then: string; set: Partial<SceneState> }
export interface SceneState {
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
