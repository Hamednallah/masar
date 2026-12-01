export type LineId = 'data' | 'msg' | 'sys' | 'plat' | 'web' | 'store';
export type Kind =
  | 'client' | 'svc' | 'db' | 'cache' | 'queue' | 'log' | 'worker' | 'lock' | 'doc' | 'node' | 'pod' | 'lb' | 'flag' | 'clock' | 'bin';
export type Tone = 'go' | 'ok' | 'bad' | 'copy';

export interface SceneNode { id: string; kind: Kind; x: number; y: number; label: string }
export interface Flow { path: string[]; label?: string; tone?: Tone; at?: number; dur?: number }
export interface Meter { label: string; value: string; pct: number; bad?: boolean }
export interface Step {
  title: string;
  say: string;
  on?: string[];
  hot?: string[];
  down?: string[];
  tags?: Record<string, string>;
  fill?: Record<string, number>;
  cut?: [string, string][];
  flows?: Flow[];
  meters?: Meter[];
}
export interface Quiz { q: string; options: string[]; answer: number; why: string }
/** The id never changes: saved review state hangs on it. */
export interface Card { id: string; q: string; a: string }
export interface Lesson {
  id: string;
  line: LineId;
  station: string;
  title: string;
  hook: string;
  minutes: number;
  nodes: SceneNode[];
  edges: [string, string][];
  steps: Step[];
  quiz: Quiz;
  cards: Card[];
  sources: { label: string; url: string }[];
}
