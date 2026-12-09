import type { Subtask, Task } from '@prisma/client';
import { DEFAULT_GAME_CONFIG, type HistoryEntryDto, type HistoryEvent, type Recurrence, type TaskDto } from '@deadlinehero/shared';

export type TaskWithSubtasks = Task & { subtasks?: Subtask[] };
/** Pașii, în ordine; se include la fiecare citire a unei activități. */
export const WITH_SUBTASKS = { subtasks: { orderBy: { position: 'asc' } } } as const;
import type { HistoryLog } from '@prisma/client';

export function undoDeadline(task: Pick<Task, 'status' | 'undoUsed' | 'completedAt'>): Date | null {
  if (task.status !== 'COMPLETED' || task.undoUsed || !task.completedAt) return null;
  return new Date(task.completedAt.getTime() + DEFAULT_GAME_CONFIG.undoWindowSeconds * 1000);
}

export function toTaskDto(task: TaskWithSubtasks, now: Date): TaskDto {
  const undoUntil = undoDeadline(task);
  return {
    id: task.id,
    title: task.title,
    description: task.description,
    deadlineAt: task.deadlineAt.toISOString(),
    difficulty: task.difficulty,
    status: task.status,
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString(),
    completedAt: task.completedAt?.toISOString() ?? null,
    overdueAt: task.overdueAt?.toISOString() ?? null,
    postponeCount: task.postponeCount,
    postponesLeft: Math.max(0, DEFAULT_GAME_CONFIG.maxPostpones - task.postponeCount),
    undoAvailableUntil: undoUntil && undoUntil > now ? undoUntil.toISOString() : null,
    recurrence: (task.recurrence as Recurrence | null) ?? null,
    subtasks: (task.subtasks ?? []).map((s) => ({ id: s.id, title: s.title, done: s.done })),
  };
}

export function toHistoryDto(entry: HistoryLog): HistoryEntryDto {
  return {
    id: entry.id,
    taskId: entry.taskId,
    taskTitle: entry.taskTitle,
    event: entry.event as HistoryEvent,
    fromStatus: entry.fromStatus,
    toStatus: entry.toStatus,
    note: entry.note,
    at: entry.at.toISOString(),
  };
}
