import { formatMessage } from './i18n';
import type { TaskDto } from './tasks';

/** Traducătorul aplicației (t); implicit, textul românesc. */
export type Translator = (key: string, ...args: unknown[]) => string;
const romanian: Translator = (key, ...args) => formatMessage(key, args);

/**
 * Notificări locale pe telefon (Versiunea 2). Telefonul își programează singur amintirile pentru
 * misiunile care urmează; serverul nu trimite nimic. Planul se recalculează la fiecare schimbare
 * a listei, deci o misiune finalizată sau mutată nu mai sună la vechiul termen.
 */
export const REMINDER_LEADS = [15, 60, 180, 1440] as const;
export type ReminderLead = (typeof REMINDER_LEADS)[number];

export const REMINDER_LEAD_LABELS: Record<ReminderLead, string> = {
  15: '15 minute',
  60: 'o oră',
  180: '3 ore',
  1440: 'o zi',
};

export interface ReminderPrefs {
  enabled: boolean;
  /** Cu cât timp înainte de termen vine amintirea. */
  leadMinutes: ReminderLead;
  /** Încă o notificare chiar la termen („monstrul atacă”). */
  atDeadline: boolean;
}

export const DEFAULT_REMINDER_PREFS: ReminderPrefs = { enabled: true, leadMinutes: 60, atDeadline: true };

/** iOS păstrează cel mult 64 de notificări programate; rămânem sub limită. */
export const MAX_SCHEDULED_REMINDERS = 60;

export interface PlannedReminder {
  /** Identificator stabil: același task și același tip dau aceeași cheie. */
  key: string;
  taskId: string;
  at: Date;
  title: string;
  body: string;
}

const MINUTE = 60_000;

export function parseReminderPrefs(raw: string | null | undefined): ReminderPrefs {
  if (!raw) return DEFAULT_REMINDER_PREFS;
  try {
    const value = JSON.parse(raw) as Partial<ReminderPrefs>;
    return {
      enabled: typeof value.enabled === 'boolean' ? value.enabled : DEFAULT_REMINDER_PREFS.enabled,
      leadMinutes: REMINDER_LEADS.includes(value.leadMinutes as ReminderLead)
        ? (value.leadMinutes as ReminderLead)
        : DEFAULT_REMINDER_PREFS.leadMinutes,
      atDeadline: typeof value.atDeadline === 'boolean' ? value.atDeadline : DEFAULT_REMINDER_PREFS.atDeadline,
    };
  } catch {
    return DEFAULT_REMINDER_PREFS;
  }
}

function leadText(minutes: number, tr: Translator): string {
  const label = REMINDER_LEAD_LABELS[minutes as ReminderLead];
  return label ? tr(label) : tr('{0} minute', minutes);
}

/** Amintirile de programat pentru misiunile care urmează, în ordine cronologică. */
export function planReminders(
  tasks: Pick<TaskDto, 'id' | 'title' | 'status' | 'deadlineAt' | 'difficulty'>[],
  now: Date,
  prefs: ReminderPrefs,
  tr: Translator = romanian,
): PlannedReminder[] {
  if (!prefs.enabled) return [];
  const plan: PlannedReminder[] = [];
  for (const task of tasks) {
    if (task.status !== 'UPCOMING') continue;
    const deadline = new Date(task.deadlineAt).getTime();
    const boss = task.difficulty === 'HARD';
    const leads = new Set<number>([prefs.leadMinutes]);
    // Pentru un boss vine și un avertisment cu o zi înainte.
    if (boss) leads.add(1440);
    for (const lead of leads) {
      const at = deadline - lead * MINUTE;
      if (at <= now.getTime()) continue;
      plan.push({
        key: `${task.id}:${lead}`,
        taskId: task.id,
        at: new Date(at),
        title: boss ? tr('♛ Boss-ul se apropie: {0}', task.title) : tr('⧗ {0}', task.title),
        body: tr('Termenul e peste {0}. Termin-o la timp ca să nu pierzi viață.', leadText(lead, tr)),
      });
    }
    if (prefs.atDeadline && deadline > now.getTime()) {
      plan.push({
        key: `${task.id}:0`,
        taskId: task.id,
        at: new Date(deadline),
        title: tr('⚔ Monstrul atacă: {0}', task.title),
        body: tr('Termenul a trecut. O mai poți termina, dar pentru mai puțină experiență.'),
      });
    }
  }
  return plan.sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, MAX_SCHEDULED_REMINDERS);
}
