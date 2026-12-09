import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { FocusSession, Prisma, Task } from '@prisma/client';
import {
  DEFAULT_GAME_CONFIG,
  focusBreakMinutes,
  focusOutcome,
  focusRewardXp,
  gameDayOf,
  type FocusActionResponse,
  type FocusSessionDto,
  type FocusSummaryDto,
  type StartFocusInput,
} from '@deadlinehero/shared';
import { AppError } from '../common/app-error';
import { CLOCK, type Clock } from '../common/clock';
import { GameService } from '../game/game.service';
import { PrismaService } from '../prisma/prisma.service';
import { UsersService } from '../users/users.service';

type Tx = Prisma.TransactionClient;
type Client = Tx | PrismaService;
type SessionWithTask = FocusSession & { task: Pick<Task, 'title' | 'difficulty'> | null };
const config = DEFAULT_GAME_CONFIG;

export const FocusErrors = {
  notFound: () => new AppError(HttpStatus.NOT_FOUND, 'FOCUS_NOT_FOUND', 'Sesiunea Focus nu există'),
  notRunning: () => new AppError(HttpStatus.CONFLICT, 'FOCUS_NOT_RUNNING', 'Sesiunea Focus s-a încheiat deja'),
  taskNotActive: () =>
    new AppError(HttpStatus.CONFLICT, 'TASK_NOT_ACTIVE', 'Focus se poate porni doar pe o activitate care urmează sau e restantă'),
};

export function toFocusDto(session: SessionWithTask): FocusSessionDto {
  return {
    id: session.id,
    taskId: session.taskId,
    taskTitle: session.task?.title ?? null,
    difficulty: session.task?.difficulty ?? null,
    plannedSeconds: session.plannedSeconds,
    startedAt: session.startedAt.toISOString(),
    endedAt: session.endedAt?.toISOString() ?? null,
    status: session.status,
    rewardXp: session.rewardXp,
  };
}

const withTask = { task: { select: { title: true, difficulty: true } } } as const;

/**
 * Modul Focus (REQ-28). Startul notează ora pe server; la final, sesiunea e completă doar dacă
 * a trecut cel puțin 95% din durata planificată. Bonusul de XP vine din dificultatea activității,
 * sub plafonul Stamina, pentru cel mult 4 sesiuni pe zi de joc.
 */
@Injectable()
export class FocusService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly game: GameService,
    private readonly users: UsersService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  summary(userId: string): Promise<FocusSummaryDto> {
    return this.loadSummary(this.prisma, userId);
  }

  start(userId: string, input: Required<Pick<StartFocusInput, 'minutes'>> & { taskId?: string }): Promise<FocusActionResponse> {
    return this.prisma.$transaction(async (tx) => {
      const user = await this.game.lockUser(tx, userId);
      const now = this.clock.now();
      if (input.taskId) {
        const task = await tx.task.findFirst({ where: { id: input.taskId, ownerId: userId } });
        if (!task) throw new AppError(HttpStatus.NOT_FOUND, 'TASK_NOT_FOUND', 'Activitatea nu există');
        if (task.status !== 'UPCOMING' && task.status !== 'OVERDUE') throw FocusErrors.taskNotActive();
      }
      // O singură sesiune deschisă: una veche (aplicație închisă, telefon descărcat) se întrerupe.
      await tx.focusSession.updateMany({
        where: { userId, status: 'RUNNING' },
        data: { status: 'INTERRUPTED', endedAt: now },
      });
      const session = await tx.focusSession.create({
        data: {
          userId,
          taskId: input.taskId ?? null,
          plannedSeconds: input.minutes * 60,
          startedAt: now,
          gameDay: gameDayOf(now, user.timezone, config.gameDayStartHour),
        },
        include: withTask,
      });
      return this.respond(tx, userId, session);
    });
  }

  finish(userId: string, sessionId: string): Promise<FocusActionResponse> {
    return this.prisma.$transaction(async (tx) => {
      await this.game.lockUser(tx, userId);
      const session = await this.running(tx, userId, sessionId);
      const now = this.clock.now();
      if (focusOutcome(session.startedAt, now, session.plannedSeconds) === 'INTERRUPTED') {
        return this.respond(tx, userId, await this.close(tx, session.id, 'INTERRUPTED', now));
      }

      const rewardedToday = await tx.focusSession.count({
        where: { userId, gameDay: session.gameDay, status: 'COMPLETED', rewardXp: { gt: 0 } },
      });
      const xp = focusRewardXp(session.task?.difficulty ?? null, rewardedToday);
      const granted = xp > 0 ? await this.game.grantXp(tx, userId, xp, 'FOCUS', { refType: 'FOCUS', refId: session.id }, now) : 0;
      const closed = await this.close(tx, session.id, 'COMPLETED', now, granted);
      // „Vânător de monștri” numără sesiunile complete, cu sau fără activitate.
      await this.game.checkAchievements(tx, userId);
      return this.respond(tx, userId, closed);
    });
  }

  interrupt(userId: string, sessionId: string): Promise<FocusActionResponse> {
    return this.prisma.$transaction(async (tx) => {
      await this.game.lockUser(tx, userId);
      const session = await this.running(tx, userId, sessionId);
      return this.respond(tx, userId, await this.close(tx, session.id, 'INTERRUPTED', this.clock.now()));
    });
  }

  /** focus-cleanup: sesiunile RUNNING mult după durata planificată devin INTERRUPTED. Întoarce câte. */
  async cleanup(now: Date = this.clock.now()): Promise<number> {
    const stale = await this.prisma.focusSession.findMany({
      where: { status: 'RUNNING', startedAt: { lt: new Date(now.getTime() - config.focusCleanupGraceSeconds * 1000) } },
      select: { id: true, startedAt: true, plannedSeconds: true },
    });
    const expired = stale.filter(
      (s) => now.getTime() - s.startedAt.getTime() > (s.plannedSeconds + config.focusCleanupGraceSeconds) * 1000,
    );
    if (expired.length === 0) return 0;
    const result = await this.prisma.focusSession.updateMany({
      where: { id: { in: expired.map((s) => s.id) }, status: 'RUNNING' },
      data: { status: 'INTERRUPTED', endedAt: now },
    });
    return result.count;
  }

  private async running(tx: Tx, userId: string, sessionId: string): Promise<SessionWithTask> {
    const session = await tx.focusSession.findFirst({ where: { id: sessionId, userId }, include: withTask });
    if (!session) throw FocusErrors.notFound();
    if (session.status !== 'RUNNING') throw FocusErrors.notRunning();
    return session;
  }

  private close(tx: Tx, id: string, status: 'COMPLETED' | 'INTERRUPTED', now: Date, rewardXp = 0) {
    return tx.focusSession.update({ where: { id }, data: { status, endedAt: now, rewardXp }, include: withTask });
  }

  private async respond(tx: Tx, userId: string, session: SessionWithTask): Promise<FocusActionResponse> {
    return {
      session: toFocusDto(session),
      summary: await this.loadSummary(tx, userId),
      user: await this.users.getMe(userId, tx),
    };
  }

  private async loadSummary(client: Client, userId: string): Promise<FocusSummaryDto> {
    const user = await client.user.findUniqueOrThrow({ where: { id: userId }, select: { timezone: true } });
    const today = gameDayOf(this.clock.now(), user.timezone, config.gameDayStartHour);
    const [running, completedToday, rewardedToday, completedTotal, recent] = await Promise.all([
      client.focusSession.findFirst({ where: { userId, status: 'RUNNING' }, include: withTask }),
      client.focusSession.count({ where: { userId, gameDay: today, status: 'COMPLETED' } }),
      client.focusSession.count({ where: { userId, gameDay: today, status: 'COMPLETED', rewardXp: { gt: 0 } } }),
      client.focusSession.count({ where: { userId, status: 'COMPLETED' } }),
      client.focusSession.findMany({ where: { userId }, orderBy: { startedAt: 'desc' }, take: 50, include: withTask }),
    ]);
    return {
      running: running ? toFocusDto(running) : null,
      completedToday,
      rewardedToday,
      rewardedPerDay: config.focusRewardedPerDay,
      completedTotal,
      breakMinutes: focusBreakMinutes(completedToday),
      recent: recent.map(toFocusDto),
    };
  }
}
