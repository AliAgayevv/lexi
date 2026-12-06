import { describe, expect, it } from 'vitest';
import { mnemonicOptions } from '../schemas/mnemonic.js';
import { WordInputSchema } from '../schemas/words.js';
import { isLeechAfter, leechPrompt, snoozeUntilLapses, type LeechFields } from './leech.js';

const w = (over: Partial<LeechFields> = {}): LeechFields => ({
  isLeech: true,
  lapses: 4,
  leechSnoozedUntilLapses: null,
  mnemonic: null,
  mnemonicSetAtLapses: null,
  ...over,
});

describe('leech threshold', () => {
  it('becomes a leech at the threshold and stays one', () => {
    expect(isLeechAfter(false, 3, 4)).toBe(false);
    expect(isLeechAfter(false, 4, 4)).toBe(true);
    expect(isLeechAfter(false, 2, 2)).toBe(true);
    expect(isLeechAfter(true, 0, 4)).toBe(true);
  });
});

describe('leechPrompt', () => {
  it('shows the banner for a leech without a hint', () => {
    expect(leechPrompt(w())).toBe('BANNER');
    expect(leechPrompt(w({ isLeech: false }))).toBeNull();
  });

  it('"Not now" hides it until the next lapse', () => {
    const snoozed = w({ leechSnoozedUntilLapses: snoozeUntilLapses(4) });
    expect(snoozed.leechSnoozedUntilLapses).toBe(5);
    expect(leechPrompt(snoozed)).toBeNull();
    expect(leechPrompt({ ...snoozed, lapses: 5 })).toBe('BANNER');
  });

  it('with a hint: nothing, then "Hint not helping?" after 2 more lapses', () => {
    const hinted = w({ mnemonic: 'a hint', mnemonicSetAtLapses: 4 });
    expect(leechPrompt(hinted)).toBeNull();
    expect(leechPrompt({ ...hinted, lapses: 5 })).toBeNull();
    expect(leechPrompt({ ...hinted, lapses: 6 })).toBe('EDIT_HINT');
    // The banner rules are unchanged: a snooze does not matter once there is a hint.
    expect(leechPrompt({ ...hinted, lapses: 6, leechSnoozedUntilLapses: 9 })).toBe('EDIT_HINT');
  });
});

describe('mnemonic limits', () => {
  it('keeps up to two options, parts first, each at most 200 characters', () => {
    expect(
      mnemonicOptions({ parts: ' bene (good) + volent (wishing) ', keyword: 'Turkish "bene" …' }),
    ).toEqual([
      { kind: 'PARTS', text: 'bene (good) + volent (wishing)' },
      { kind: 'KEYWORD', text: 'Turkish "bene" …' },
    ]);
    expect(mnemonicOptions({ parts: null, keyword: 'x'.repeat(201) })).toEqual([]);
    expect(mnemonicOptions({ parts: '  ', keyword: 'x'.repeat(200) })).toHaveLength(1);
  });

  it('a saved mnemonic is at most 200 characters', () => {
    const base = { term: 'a', definition: 'b', examples: ['c'] };
    expect(WordInputSchema.safeParse({ ...base, mnemonic: 'x'.repeat(200) }).success).toBe(true);
    expect(WordInputSchema.safeParse({ ...base, mnemonic: 'x'.repeat(201) }).success).toBe(false);
  });
});
