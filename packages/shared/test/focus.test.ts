import { focusBreakMinutes, focusMonster, focusOutcome, focusRewardXp, startFocusSchema } from '../src/focus';

describe('modul Focus', () => {
  const start = new Date('2026-12-15T10:00:00Z');
  const at = (seconds: number) => new Date(start.getTime() + seconds * 1000);

  it('sesiunea e completă de la 95% din durata planificată', () => {
    expect(focusOutcome(start, at(1425), 1500)).toBe('COMPLETED');
    expect(focusOutcome(start, at(1424), 1500)).toBe('INTERRUPTED');
    expect(focusOutcome(start, at(3000), 1500)).toBe('COMPLETED');
  });

  it('XP bonus după dificultate, doar cu activitate și cel mult 4 pe zi', () => {
    expect(focusRewardXp('EASY', 0)).toBe(5);
    expect(focusRewardXp('MEDIUM', 3)).toBe(10);
    expect(focusRewardXp('HARD', 0)).toBe(15);
    expect(focusRewardXp('HARD', 4)).toBe(0);
    expect(focusRewardXp(null, 0)).toBe(0);
  });

  it('pauza e de 5 minute, iar după fiecare a 4-a sesiune de 15', () => {
    expect(focusBreakMinutes(1)).toBe(5);
    expect(focusBreakMinutes(3)).toBe(5);
    expect(focusBreakMinutes(4)).toBe(15);
    expect(focusBreakMinutes(8)).toBe(15);
  });

  it('monstrul depinde de dificultate; boss la Greu', () => {
    expect(focusMonster('HARD').boss).toBe(true);
    expect(focusMonster('EASY').boss).toBe(false);
    expect(focusMonster(null).boss).toBe(false);
  });

  it('durata e între 15 și 50 de minute, implicit 25', () => {
    expect(startFocusSchema.parse({})).toEqual({ minutes: 25 });
    expect(startFocusSchema.safeParse({ minutes: 14 }).success).toBe(false);
    expect(startFocusSchema.safeParse({ minutes: 51 }).success).toBe(false);
    expect(startFocusSchema.safeParse({ minutes: 30, taskId: 'x' }).success).toBe(false);
  });
});
