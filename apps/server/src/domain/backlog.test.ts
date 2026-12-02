import { describe, expect, it } from 'vitest';
import { applyBacklogGuard } from './backlog.js';

describe('applyBacklogGuard', () => {
  it('keeps the normal amount up to 50 due reviews', () => {
    expect(applyBacklogGuard(0, 6)).toEqual({ cap: 6, reason: null });
    expect(applyBacklogGuard(50, 6)).toEqual({ cap: 6, reason: null });
  });

  it('reduces to 3 above 50', () => {
    const d = applyBacklogGuard(51, 6);
    expect(d.cap).toBe(3);
    expect(d.reason).toContain('51 reviews');
  });

  it('stops new words above 100', () => {
    const d = applyBacklogGuard(101, 6);
    expect(d.cap).toBe(0);
    expect(d.reason).toContain('no new words');
  });

  it('never raises the user setting and gives no reason when nothing changes', () => {
    expect(applyBacklogGuard(70, 2)).toEqual({ cap: 2, reason: null });
    expect(applyBacklogGuard(200, 0)).toEqual({ cap: 0, reason: null });
  });
});
