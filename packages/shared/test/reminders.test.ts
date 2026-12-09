import { DEFAULT_REMINDER_PREFS, parseReminderPrefs, planReminders } from '../src/reminders';

const now = new Date('2026-12-16T10:00:00Z');
const task = (id: string, deadlineAt: string, extra: Partial<{ status: 'UPCOMING' | 'OVERDUE' | 'COMPLETED'; difficulty: 'EASY' | 'MEDIUM' | 'HARD' }> = {}) => ({
  id,
  title: `Misiunea ${id}`,
  deadlineAt,
  status: extra.status ?? ('UPCOMING' as const),
  difficulty: extra.difficulty ?? ('MEDIUM' as const),
});

describe('amintirile locale', () => {
  it('o amintire înainte și una la termen, în ordine', () => {
    const plan = planReminders([task('b', '2026-12-16T18:00:00Z'), task('a', '2026-12-16T12:00:00Z')], now, DEFAULT_REMINDER_PREFS);
    expect(plan.map((r) => [r.key, r.at.toISOString()])).toEqual([
      ['a:60', '2026-12-16T11:00:00.000Z'],
      ['a:0', '2026-12-16T12:00:00.000Z'],
      ['b:60', '2026-12-16T17:00:00.000Z'],
      ['b:0', '2026-12-16T18:00:00.000Z'],
    ]);
  });

  it('sare peste momentele trecute și peste misiunile care nu mai urmează', () => {
    const plan = planReminders(
      [task('a', '2026-12-16T10:30:00Z'), task('x', '2026-12-17T10:00:00Z', { status: 'COMPLETED' }), task('y', '2026-12-16T09:00:00Z', { status: 'OVERDUE' })],
      now,
      DEFAULT_REMINDER_PREFS,
    );
    expect(plan.map((r) => r.key)).toEqual(['a:0']);
  });

  it('boss-ul primește și avertismentul cu o zi înainte', () => {
    const plan = planReminders([task('b', '2026-12-18T10:00:00Z', { difficulty: 'HARD' })], now, { ...DEFAULT_REMINDER_PREFS, atDeadline: false });
    expect(plan.map((r) => r.key)).toEqual(['b:1440', 'b:60']);
    expect(plan[0].title).toContain('Boss');
  });

  it('dezactivat înseamnă nicio notificare; limita de 60', () => {
    expect(planReminders([task('a', '2026-12-17T10:00:00Z')], now, { ...DEFAULT_REMINDER_PREFS, enabled: false })).toEqual([]);
    const many = Array.from({ length: 50 }, (_, i) => task(String(i), new Date(now.getTime() + (i + 2) * 3_600_000).toISOString()));
    expect(planReminders(many, now, DEFAULT_REMINDER_PREFS)).toHaveLength(60);
  });

  it('preferințele stricate revin la valorile implicite', () => {
    expect(parseReminderPrefs('nu e json')).toEqual(DEFAULT_REMINDER_PREFS);
    expect(parseReminderPrefs('{"enabled":false,"leadMinutes":7}')).toEqual({ ...DEFAULT_REMINDER_PREFS, enabled: false });
    expect(parseReminderPrefs('{"leadMinutes":15,"atDeadline":false}')).toEqual({ enabled: true, leadMinutes: 15, atDeadline: false });
  });
});
