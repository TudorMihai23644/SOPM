import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { MAX_SUBTASKS, type TaskDto } from '@deadlinehero/shared';
import { AppError } from '../common/app-error';
import { CLOCK, type Clock } from '../common/clock';
import { PrismaService } from '../prisma/prisma.service';
import { TaskErrors } from './errors';
import { toTaskDto, WITH_SUBTASKS } from './task.mapper';

type Tx = Prisma.TransactionClient;

export const SubtaskErrors = {
  notFound: () => new AppError(HttpStatus.NOT_FOUND, 'SUBTASK_NOT_FOUND', 'Pasul nu există'),
  tooMany: () => new AppError(HttpStatus.CONFLICT, 'TOO_MANY_SUBTASKS', `O activitate poate avea cel mult ${MAX_SUBTASKS} pași`),
};

/** Pașii unei activități (Versiunea 2). Se modifică doar cât activitatea e activă; nu aduc XP. */
@Injectable()
export class SubtasksService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  add(userId: string, taskId: string, title: string): Promise<TaskDto> {
    return this.change(userId, taskId, async (tx) => {
      const count = await tx.subtask.count({ where: { taskId } });
      if (count >= MAX_SUBTASKS) throw SubtaskErrors.tooMany();
      const last = await tx.subtask.findFirst({ where: { taskId }, orderBy: { position: 'desc' } });
      await tx.subtask.create({ data: { taskId, title, position: (last?.position ?? -1) + 1 } });
    });
  }

  update(userId: string, taskId: string, subtaskId: string, data: { title?: string; done?: boolean }): Promise<TaskDto> {
    return this.change(userId, taskId, async (tx) => {
      const updated = await tx.subtask.updateMany({ where: { id: subtaskId, taskId }, data });
      if (updated.count === 0) throw SubtaskErrors.notFound();
    });
  }

  remove(userId: string, taskId: string, subtaskId: string): Promise<TaskDto> {
    return this.change(userId, taskId, async (tx) => {
      const deleted = await tx.subtask.deleteMany({ where: { id: subtaskId, taskId } });
      if (deleted.count === 0) throw SubtaskErrors.notFound();
    });
  }

  private change(userId: string, taskId: string, apply: (tx: Tx) => Promise<void>): Promise<TaskDto> {
    return this.prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<{ status: string }[]>`
        SELECT status::text FROM tasks WHERE id = ${taskId}::uuid AND owner_id = ${userId}::uuid FOR UPDATE`;
      if (rows.length === 0) throw TaskErrors.notFound();
      if (rows[0].status !== 'UPCOMING' && rows[0].status !== 'OVERDUE') throw TaskErrors.notActive();
      await apply(tx);
      const now = this.clock.now();
      const task = await tx.task.update({ where: { id: taskId }, data: { updatedAt: now }, include: WITH_SUBTASKS });
      return toTaskDto(task, now);
    });
  }
}
