import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { InventoryItem, User } from '@prisma/client';
import {
  comboMultiplier,
  currentStreak,
  DEFAULT_GAME_CONFIG,
  EMPTY_EQUIPPED,
  freezesNeeded,
  gameDayOf,
  HP_POTION_ID,
  levelProgress,
  parseAppearance,
  STREAK_FREEZE_ID,
  type EquipSlot,
  type Equipped,
  type MeDto,
} from '@deadlinehero/shared';
import type { Prisma } from '@prisma/client';
import { AppError } from '../common/app-error';
import { CLOCK, type Clock } from '../common/clock';
import { PrismaService } from '../prisma/prisma.service';

const config = DEFAULT_GAME_CONFIG;

export function toMeDto(
  user: User,
  now: Date,
  staminaUsed: number,
  teamId: string | null = null,
  inventory: Pick<InventoryItem, 'itemId' | 'quantity' | 'equippedIn'>[] = [],
  achievements: string[] = [],
): MeDto {
  const equipped: Equipped = { ...EMPTY_EQUIPPED };
  for (const row of inventory) if (row.equippedIn) equipped[row.equippedIn as EquipSlot] = row.itemId;
  const quantity = (itemId: string) => inventory.find((row) => row.itemId === itemId)?.quantity ?? 0;
  const progress = levelProgress(user.xpTotal);
  const today = gameDayOf(now, user.timezone, config.gameDayStartHour);
  // Zilele ratate pe care un Streak Freeze le va acoperi (la rollover sau la următoarea finalizare) nu rup seria afișată.
  const covered = (freezesNeeded(user.streakDays, user.lastStreakDay, today, quantity(STREAK_FREEZE_ID)) ?? 0) > 0;
  const streakDays = covered ? user.streakDays : currentStreak(user.streakDays, user.lastStreakDay, today);
  // COMBO-ul pentru următoarea finalizare: azi numără deja dacă seria a fost prelungită azi.
  const nextStreakDays = user.lastStreakDay === today ? streakDays : streakDays + 1;
  return {
    id: user.id,
    email: user.email,
    nickname: user.nickname,
    timezone: user.timezone,
    xpTotal: user.xpTotal,
    level: user.level,
    xpInLevel: progress.xpInLevel,
    xpToNextLevel: progress.xpNeeded,
    hp: user.hp,
    hpMax: config.hpMax,
    coins: user.coins,
    streakDays,
    comboMultiplier: comboMultiplier(nextStreakDays),
    staminaUsed,
    staminaMax: config.staminaDailyXp,
    teamId,
    appearance: parseAppearance(user.appearance),
    equipped,
    streakFreezes: quantity(STREAK_FREEZE_ID),
    hpPotions: quantity(HP_POTION_ID),
    achievements,
    createdAt: user.createdAt.toISOString(),
  };
}

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async getMe(userId: string, client: PrismaService | Prisma.TransactionClient = this.prisma): Promise<MeDto> {
    const user = await client.user.findUnique({
      where: { id: userId },
      include: { membership: { select: { teamId: true } }, inventory: true, achievements: { orderBy: { earnedAt: 'asc' } } },
    });
    if (!user) throw new AppError(HttpStatus.UNAUTHORIZED, 'INVALID_SESSION', 'Contul nu mai există');
    const now = this.clock.now();
    const today = gameDayOf(now, user.timezone, config.gameDayStartHour);
    const stamina = await client.dailyStamina.findUnique({
      where: { userId_gameDay: { userId, gameDay: new Date(`${today}T00:00:00Z`) } },
    });
    return toMeDto(user, now, stamina?.xpAwarded ?? 0, user.membership?.teamId ?? null, user.inventory, user.achievements.map((a) => a.code));
  }
}
