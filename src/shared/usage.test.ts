import { describe, expect, it } from 'vitest';
import { parseQuota, parseRateLimits, usageKey } from './usage';

describe('parseRateLimits', () => {
  it('reads both windows with reset times in ms', () => {
    expect(
      parseRateLimits(
        {
          five_hour: { used_percentage: 34.5, resets_at: 1_800_000_000 },
          seven_day: { used_percentage: 61, resets_at: 1_800_500_000 },
        },
        42,
      ),
    ).toEqual({
      fiveHour: { usedPercentage: 34.5, resetsAt: 1_800_000_000_000 },
      sevenDay: { usedPercentage: 61, resetsAt: 1_800_500_000_000 },
      updatedAt: 42,
    });
  });

  it('keeps a window without a reset time, clamps, and is null without data', () => {
    expect(parseRateLimits({ five_hour: { used_percentage: 120 } })?.fiveHour).toEqual({
      usedPercentage: 100,
      resetsAt: null,
    });
    expect(parseRateLimits(null)).toBeNull();
    expect(parseRateLimits({ five_hour: { used_percentage: 'x' } })).toBeNull();
  });
});

describe('parseQuota (spec §22.3)', () => {
  it('turns the share left into the share used', () => {
    expect(
      parseQuota(
        {
          'gemini-5h': { remaining_fraction: 0.75, reset_time: '2026-01-02T03:00:00Z' },
          'gemini-weekly': { remaining_fraction: 1.5 },
        },
        42,
      ),
    ).toEqual({
      fiveHour: { usedPercentage: 25, resetsAt: Date.parse('2026-01-02T03:00:00Z') },
      sevenDay: { usedPercentage: 0, resetsAt: null },
      updatedAt: 42,
    });
    expect(parseQuota(undefined)).toBeNull();
    expect(parseQuota({ 'gemini-5h': {} })).toBeNull();
  });

  it('is kept apart from Claude Code’s', () => {
    expect(usageKey('work')).toBe('work');
    expect(usageKey('work', 'antigravity')).not.toBe('work');
  });
});
