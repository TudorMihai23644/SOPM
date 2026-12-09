import { Controller, Get, UseGuards } from '@nestjs/common';
import { ACHIEVEMENTS, type AchievementDto } from '@deadlinehero/shared';
import { CurrentUserId } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { GameService } from '../game/game.service';
import { PrismaService } from '../prisma/prisma.service';

/** Realizările utilizatorului și progresul spre fiecare (REQ-15). */
@Controller('achievements')
@UseGuards(JwtAuthGuard)
export class AchievementsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly game: GameService,
  ) {}

  @Get()
  async list(@CurrentUserId() userId: string): Promise<AchievementDto[]> {
    // Recuperare: progresul făcut înainte de realizări (sau între evenimente) se acordă acum; idempotent.
    await this.prisma.$transaction((tx) => this.game.checkAchievements(tx, userId));
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, include: { achievements: true } });
    const stats = await this.game.achievementStats(this.prisma, user);
    const earnedAt = new Map(user.achievements.map((a) => [a.code, a.earnedAt.toISOString()]));
    return ACHIEVEMENTS.map((a) => ({
      ...a,
      progress: earnedAt.has(a.code) ? a.goal : Math.min(stats[a.metric], a.goal),
      earnedAt: earnedAt.get(a.code) ?? null,
    }));
  }
}
