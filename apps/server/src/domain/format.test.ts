import { describe, expect, it } from 'vitest';
import { chooseFormat } from './format.js';

describe('chooseFormat', () => {
  it('young cards use recognition', () => {
    expect(chooseFormat({ reps: 0, stability: 0 }, true)).toBe('RECOGNITION');
    expect(chooseFormat({ reps: 1, stability: 10 }, true)).toBe('RECOGNITION');
    expect(chooseFormat({ reps: 5, stability: 2.9 }, true)).toBe('RECOGNITION');
  });

  it('mature cards alternate production and cloze', () => {
    expect(chooseFormat({ reps: 2, stability: 3 }, true)).toBe('PRODUCTION');
    expect(chooseFormat({ reps: 3, stability: 8 }, true)).toBe('CLOZE');
    expect(chooseFormat({ reps: 4, stability: 20 }, true)).toBe('PRODUCTION');
  });

  it('falls back to production when no cloze sentence exists', () => {
    expect(chooseFormat({ reps: 3, stability: 8 }, false)).toBe('PRODUCTION');
  });
});
