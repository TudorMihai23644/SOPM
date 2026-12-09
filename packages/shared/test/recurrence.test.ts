import { nextOccurrence } from '../src/recurrence';
import { createTaskSchema, updateTaskSchema } from '../src/tasks';

const TZ = 'Europe/Bucharest';

describe('activitățile recurente', () => {
  // Miercuri 16 decembrie 2026, 18:30 în România.
  const deadline = new Date('2026-12-16T16:30:00Z');

  it('zilnic: a doua zi, la aceeași oră locală', () => {
    expect(nextOccurrence(deadline, 'DAILY', TZ, deadline).toISOString()).toBe('2026-12-17T16:30:00.000Z');
  });

  it('săptămânal: peste 7 zile', () => {
    expect(nextOccurrence(deadline, 'WEEKLY', TZ, deadline).toISOString()).toBe('2026-12-23T16:30:00.000Z');
  });

  it('în zilele lucrătoare: vinerea sare la luni', () => {
    const friday = new Date('2026-12-18T16:30:00Z');
    expect(nextOccurrence(friday, 'WEEKDAYS', TZ, friday).toISOString()).toBe('2026-12-21T16:30:00.000Z');
  });

  it('sare peste apariițiile deja trecute', () => {
    const later = new Date('2026-12-20T10:00:00Z');
    expect(nextOccurrence(deadline, 'DAILY', TZ, later).toISOString()).toBe('2026-12-20T16:30:00.000Z');
  });

  it('păstrează ora locală peste schimbarea orei de vară', () => {
    const march = new Date('2027-03-27T16:30:00Z'); // sâmbătă 18:30 EET
    expect(nextOccurrence(march, 'DAILY', TZ, march).toISOString()).toBe('2027-03-28T15:30:00.000Z'); // 18:30 EEST
  });

  it('validează repetarea și pașii', () => {
    const base = { title: 'Sport', deadlineAt: deadline.toISOString(), difficulty: 'EASY' };
    expect(createTaskSchema.safeParse({ ...base, recurrence: 'DAILY', subtasks: ['Încălzire', 'Alergare'] }).success).toBe(true);
    expect(createTaskSchema.safeParse({ ...base, recurrence: 'HOURLY' }).success).toBe(false);
    expect(createTaskSchema.safeParse({ ...base, subtasks: Array(21).fill('x') }).success).toBe(false);
    expect(updateTaskSchema.safeParse({ recurrence: null }).success).toBe(true);
  });
});
