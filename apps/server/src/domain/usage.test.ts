import { describe, expect, it } from 'vitest';
import { estimateCostUsd } from './usage.js';

describe('estimateCostUsd', () => {
  it('prices input and output tokens per million', () => {
    expect(estimateCostUsd(1_000_000, 1_000_000, 0.1, 0.5)).toBe(0.6);
    expect(estimateCostUsd(1200, 300, 0.1, 0.5)).toBe(0.00027);
    expect(estimateCostUsd(0, 0, 0.1, 0.5)).toBe(0);
  });
});
