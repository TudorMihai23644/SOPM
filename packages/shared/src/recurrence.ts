import { z } from 'zod';
import { zonedParts, zonedTimeToUtc } from './time';

/**
 * Activități recurente și subtask-uri (Versiunea 2). O activitate recurentă își creează singură
 * următoarea apariție când iese din „Urmează” (finalizată, abandonată sau restantă), la aceeași
 * oră locală. Subtask-urile sunt o listă de pași; nu aduc XP separat, ca să nu poată fi exploatate.
 */
export const RECURRENCES = ['DAILY', 'WEEKDAYS', 'WEEKLY'] as const;
export type Recurrence = (typeof RECURRENCES)[number];

export const RECURRENCE_LABELS: Record<Recurrence, string> = {
  DAILY: 'Zilnic',
  WEEKDAYS: 'În zilele lucrătoare',
  WEEKLY: 'Săptămânal',
};

export const MAX_SUBTASKS = 20;

export const recurrenceSchema = z.enum(RECURRENCES, { error: 'Alegeți cât de des se repetă' });

export const subtaskTitleSchema = z
  .string({ error: 'Pasul are nevoie de un titlu' })
  .trim()
  .min(1, { error: 'Pasul are nevoie de un titlu' })
  .max(120, { error: 'Pasul poate avea cel mult 120 de caractere' });

export const createSubtaskSchema = z.object({ title: subtaskTitleSchema });
export type CreateSubtaskInput = z.input<typeof createSubtaskSchema>;

export const updateSubtaskSchema = z
  .strictObject({ title: subtaskTitleSchema.optional(), done: z.boolean().optional() }, { error: 'Câmp necunoscut' })
  .refine((value) => Object.keys(value).length > 0, { error: 'Nimic de modificat' });
export type UpdateSubtaskInput = z.input<typeof updateSubtaskSchema>;

export interface SubtaskDto {
  id: string;
  title: string;
  done: boolean;
}

const DAY_MS = 86_400_000;

/**
 * Următorul termen al unei activități recurente: aceeași oră locală, în următoarea zi permisă de
 * regulă, sărind peste apariițiile deja trecute (cu cel puțin `minLeadMs` în viitor față de `now`).
 */
export function nextOccurrence(deadline: Date, recurrence: Recurrence, timeZone: string, now: Date, minLeadMs = 60_000): Date {
  const p = zonedParts(deadline, timeZone);
  let day = Date.UTC(p.year, p.month - 1, p.day);
  const at = (utcDay: number) => {
    const d = new Date(utcDay);
    const base = zonedTimeToUtc(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), p.hour, timeZone);
    return new Date(base.getTime() + p.minute * 60_000 + p.second * 1000);
  };
  for (let i = 0; i < 800; i++) {
    day += (recurrence === 'WEEKLY' ? 7 : 1) * DAY_MS;
    const weekday = new Date(day).getUTCDay();
    if (recurrence === 'WEEKDAYS' && (weekday === 0 || weekday === 6)) continue;
    const candidate = at(day);
    if (candidate.getTime() >= now.getTime() + minLeadMs) return candidate;
  }
  throw new Error('nextOccurrence: nicio apariție găsită');
}
