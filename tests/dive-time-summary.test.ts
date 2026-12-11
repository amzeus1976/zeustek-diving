import { describe, expect, it } from 'vitest';
import { diveTimeSummary } from '../lib/dive-time-summary';

const dive = (entityId: string, bottomTimeMin: number | null, diveTypes: string[] = []) =>
  ({ entityId, bottomTimeMin, diveTypes });
const session = (relatedDiveId: string | null, bottomTimeMin?: number) =>
  ({ evidenceType: 'pool-session', relatedDiveId, payload: { bottomTimeMin, sessionDurationMin: 120 } });

describe('underwater time summary', () => {
  it('counts open-water dives, unlinked pool sessions and linked scuba time once', () => {
    const result = diveTimeSummary([
      dive('sea', 42), dive('pool', 18, ['Pool (indoor)']), dive('pool-two', 12, ['Confined Water']),
    ], [session('pool', 19), session('pool', 17), session(null, 14)]);
    expect(result).toEqual({
      totalMinutes: 86,
      openWater: { count: 1, minutes: 42, missing: 0 },
      confinedWater: { count: 3, minutes: 44, missing: 0 },
      poolTraining: { count: 2, minutes: 32, missing: 0 },
    });
  });

  it('uses saved pool bottom time if the linked dive lacks it and excludes session duration', () => {
    const result = diveTimeSummary([dive('pool', null, ['Pool'])], [
      session('pool', 20), session(null), { evidenceType: 'other', relatedDiveId: null, payload: { bottomTimeMin: 50 } },
    ]);
    expect(result.confinedWater).toEqual({ count: 2, minutes: 20, missing: 1 });
    expect(result.poolTraining).toEqual(result.confinedWater);
    expect(result.openWater.count).toBe(0);
    expect(result.totalMinutes).toBe(20);
  });
});
