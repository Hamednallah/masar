import type { Sheet } from '../core/model';
import { notation } from '../core/notation';
import { layoutSequence } from './sequence-layout';
import { layoutState } from './state-layout';

/** Every problem of a sheet in words: the rules of the notation, then what the layout cannot fit. */
export function check(s: Sheet): string[] {
  const rules = notation(s);
  return rules.length ? rules : (s.type === 'sequence' ? layoutSequence(s) : layoutState(s)).problems;
}
