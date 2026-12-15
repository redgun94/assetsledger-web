import { relativeDay } from './relative-day.pipe';

describe('relativeDay', () => {
  const now = new Date(2026, 11, 14, 10, 0);

  it('describes recent days', () => {
    expect(relativeDay('2026-12-14T08:00:00', now)).toBe('Today');
    expect(relativeDay('2026-12-13T23:59:00', now)).toBe('Yesterday');
    expect(relativeDay('2026-12-05T12:00:00', now)).toBe('9 days ago');
  });

  it('shows the date when older than 30 days', () => {
    expect(relativeDay('2026-10-03T12:00:00', now)).toBe('Oct 3, 2026');
  });

  it('handles missing or invalid values', () => {
    expect(relativeDay(null, now)).toBe('—');
    expect(relativeDay('nope', now)).toBe('—');
  });
});
