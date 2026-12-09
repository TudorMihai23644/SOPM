import { Inject, Injectable } from '@nestjs/common';
import type { Prisma, Task } from '@prisma/client';
import { DEFAULT_GAME_CONFIG, nextOccurrence, type Recurrence } from '@deadlinehero/shared';
import { CLOCK, type Clock } from '../common/clock';
import { PrismaService } from '../prisma/prisma.service';

type Tx = Prisma.TransactionClient;
const config = DEFAULT_GAME_CONFIG;

/**
 * Activitățile recurente (Versiunea 2). Când o apariție iese din „Urmează” (finalizată,
 * abandonată sau restantă), se creează următoarea, la aceeași oră locală, cu pașii debifați.
 * Marcajul next_spawned, pus printr-o actualizare condiționată, face crearea idempotentă.
 */
@Injectable()
export class RecurrenceService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /** Creează apariția următoare, dacă e cazul; întoarce noua activitate sau null. */
  async spawnNext(tx: Tx, task: Task, now: Date = this.clock.now()): Promise<Task | null> {
    if (!task.recurrence || task.status === 'UPCOMING') return null;
    const claimed = await tx.task.updateMany({ where: { id: task.id, nextSpawned: false }, data: { nextSpawned: true } });
    if (claimed.count === 0) return null;

    const owner = await tx.user.findUniqueOrThrow({ where: { id: task.ownerId }, select: { timezone: true } });
    // Limita de activități active rămâne valabilă: peste ea, seria se oprește aici.
    const active = await tx.task.count({ where: { ownerId: task.ownerId, status: { in: ['UPCOMING', 'OVERDUE'] } } });
    if (active >= config.maxActiveTasks) return null;

    const deadlineAt = nextOccurrence(
      task.deadlineAt,
      task.recurrence as Recurrence,
      owner.timezone,
      now,
      config.minDeadlineLeadSeconds * 1000,
    );
    const steps = await tx.subtask.findMany({ where: { taskId: task.id }, orderBy: { position: 'asc' } });
    const next = await tx.task.create({
      data: {
        ownerId: task.ownerId,
        title: task.title,
        description: task.description,
        deadlineAt,
        difficulty: task.difficulty,
        recurrence: task.recurrence,
        seriesId: task.seriesId ?? task.id,
        createdAt: now,
        updatedAt: now,
        subtasks: { create: steps.map((s) => ({ title: s.title, position: s.position })) },
      },
    });
    await tx.historyLog.create({
      data: {
        userId: next.ownerId,
        taskId: next.id,
        taskTitle: next.title,
        event: 'CREATED',
        toStatus: 'UPCOMING',
        at: now,
        note: 'RECURRING',
      },
    });
    return next;
  }

  /** Recuperare: apariițiile ieșite din „Urmează” fără succesor (de exemplu, devenite restante în job). */
  async spawnPending(ownerId?: string): Promise<number> {
    const pending = await this.prisma.task.findMany({
      where: { recurrence: { not: null }, nextSpawned: false, status: { not: 'UPCOMING' }, ...(ownerId ? { ownerId } : {}) },
      select: { id: true },
      take: 500,
    });
    let spawned = 0;
    for (const { id } of pending) {
      const created = await this.prisma.$transaction(async (tx) => {
        const task = await tx.task.findUnique({ where: { id } });
        return task ? this.spawnNext(tx, task) : null;
      });
      if (created) spawned += 1;
    }
    return spawned;
  }
}
