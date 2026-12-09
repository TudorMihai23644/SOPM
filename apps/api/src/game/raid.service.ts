import { Injectable } from '@nestjs/common';
import type { Prisma, Raid } from '@prisma/client';
import {
  RAID_REWARD_COINS,
  raidBoss,
  raidLoot,
  raidMaxHp,
  raidWeek,
  type RaidDto,
  type RaidResponse,
} from '@deadlinehero/shared';
import { PrismaService } from '../prisma/prisma.service';

type Tx = Prisma.TransactionClient;
type Client = Tx | PrismaService;

/**
 * Raidul de echipă. Bossul săptămânii are HP = 100 × membri (la apariție). Fiecare XP primit la
 * timp de un membru îi scade tot atâta HP. Victoria notează recompensele tuturor membrilor;
 * plata (50 de monede + un trofeu) se face separat, câte o tranzacție pe membru, ca să nu se
 * blocheze mai mulți utilizatori în aceeași tranzacție.
 */
@Injectable()
export class RaidService {
  constructor(private readonly prisma: PrismaService) {}

  /** Bossul săptămânii pentru echipă; apare la prima nevoie (luni sau la prima lovitură). */
  async ensure(client: Client, teamId: string, now: Date): Promise<Raid> {
    const week = raidWeek(now);
    const existing = await client.raid.findUnique({ where: { teamId_weekStart: { teamId, weekStart: week.weekStart } } });
    if (existing) return existing;
    const members = await client.teamMember.count({ where: { teamId } });
    // Două cereri simultane: cheia unică (echipă, săptămână) păstrează un singur boss.
    await client.raid.createMany({
      data: [{ teamId, weekStart: week.weekStart, maxHp: raidMaxHp(members), startsAt: week.startsAt, endsAt: week.endsAt }],
      skipDuplicates: true,
    });
    return client.raid.findUniqueOrThrow({ where: { teamId_weekStart: { teamId, weekStart: week.weekStart } } });
  }

  /** XP primit la timp → lovitură în bossul echipei. Se apelează în tranzacția recompensei. */
  async hit(tx: Tx, userId: string, xp: number, now: Date): Promise<void> {
    if (xp <= 0) return;
    const membership = await tx.teamMember.findUnique({ where: { userId } });
    if (!membership) return;
    const { id } = await this.ensure(tx, membership.teamId, now);
    await tx.$queryRaw`SELECT id FROM raids WHERE id = ${id}::uuid FOR UPDATE`;
    const raid = await tx.raid.findUniqueOrThrow({ where: { id } });
    if (raid.defeatedAt || now >= raid.endsAt || now < raid.startsAt) return;

    const damage = Math.min(xp, raid.maxHp - raid.damage);
    await tx.raidContribution.upsert({
      where: { raidId_userId: { raidId: id, userId } },
      create: { raidId: id, userId, damage },
      update: { damage: { increment: damage } },
    });
    const total = raid.damage + damage;
    await tx.raid.update({ where: { id }, data: { damage: total, ...(total >= raid.maxHp ? { defeatedAt: now } : {}) } });
    if (total < raid.maxHp) return;

    // Victorie: fiecare membru actual primește recompensa (plătită de payout).
    const members = await tx.teamMember.findMany({ where: { teamId: raid.teamId }, select: { userId: true } });
    await tx.raidReward.createMany({
      data: members.map((m) => ({ raidId: id, userId: m.userId, coins: RAID_REWARD_COINS })),
      skipDuplicates: true,
    });
  }

  /** Undo: XP-ul retras îi redă bossului HP-ul, dacă bossul încă trăiește. */
  async unhit(tx: Tx, userId: string, xp: number, completedAt: Date): Promise<void> {
    if (xp <= 0) return;
    const membership = await tx.teamMember.findUnique({ where: { userId } });
    if (!membership) return;
    const raid = await tx.raid.findUnique({
      where: { teamId_weekStart: { teamId: membership.teamId, weekStart: raidWeek(completedAt).weekStart } },
    });
    if (!raid) return;
    await tx.$queryRaw`SELECT id FROM raids WHERE id = ${raid.id}::uuid FOR UPDATE`;
    const fresh = await tx.raid.findUniqueOrThrow({ where: { id: raid.id } });
    if (fresh.defeatedAt) return;
    const contribution = await tx.raidContribution.findUnique({ where: { raidId_userId: { raidId: raid.id, userId } } });
    const heal = Math.min(xp, contribution?.damage ?? 0);
    if (heal <= 0) return;
    await tx.raidContribution.update({
      where: { raidId_userId: { raidId: raid.id, userId } },
      data: { damage: { decrement: heal } },
    });
    await tx.raid.update({ where: { id: raid.id }, data: { damage: { decrement: heal } } });
  }

  /** Job-ul raid-payout: plătește recompensele notate și neplătite. Idempotent. Întoarce câte. */
  async payout(): Promise<number> {
    const pending = await this.prisma.raidReward.findMany({ where: { paidAt: null }, take: 200 });
    let paid = 0;
    for (const reward of pending) {
      const done = await this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM users WHERE id = ${reward.userId}::uuid FOR UPDATE`;
        const row = await tx.raidReward.findUnique({ where: { raidId_userId: { raidId: reward.raidId, userId: reward.userId } } });
        if (!row || row.paidAt) return false;
        const owned = await tx.inventoryItem.findMany({ where: { userId: reward.userId }, select: { itemId: true } });
        const itemId = raidLoot(owned.map((o) => o.itemId));
        const raid = await tx.raid.findUniqueOrThrow({ where: { id: reward.raidId } });
        await tx.rewardLedger.create({
          data: { userId: reward.userId, kind: 'COINS', delta: row.coins, reason: 'RAID_REWARD', refType: 'RAID', refId: reward.raidId },
        });
        await tx.user.update({ where: { id: reward.userId }, data: { coins: { increment: row.coins } } });
        if (itemId) {
          await tx.inventoryItem.create({ data: { userId: reward.userId, itemId, acquiredAt: raid.defeatedAt ?? new Date() } });
        }
        await tx.raidReward.update({
          where: { raidId_userId: { raidId: reward.raidId, userId: reward.userId } },
          data: { paidAt: raid.defeatedAt ?? new Date(), itemId },
        });
        return true;
      });
      if (done) paid += 1;
    }
    return paid;
  }

  /** Raidul săptămânii (și cel trecut) pentru echipa utilizatorului; null fără echipă. */
  async view(userId: string, now: Date): Promise<RaidResponse | null> {
    const membership = await this.prisma.teamMember.findUnique({ where: { userId } });
    if (!membership) return null;
    // Recompensele câștigate se plătesc și aici, nu doar la job, ca victoria să se vadă imediat.
    await this.payout();
    const current = await this.ensure(this.prisma, membership.teamId, now);
    const lastWeek = raidWeek(new Date(current.startsAt.getTime() - 60_000)).weekStart;
    const previous = await this.prisma.raid.findUnique({ where: { teamId_weekStart: { teamId: membership.teamId, weekStart: lastWeek } } });
    return { current: await this.toDto(current, userId, now), previous: previous ? await this.toDto(previous, userId, now) : null };
  }

  private async toDto(raid: Raid, viewerId: string, now: Date): Promise<RaidDto> {
    const [contributions, reward] = await Promise.all([
      this.prisma.raidContribution.findMany({
        where: { raidId: raid.id, damage: { gt: 0 } },
        orderBy: { damage: 'desc' },
        include: { user: { select: { nickname: true } } },
      }),
      this.prisma.raidReward.findUnique({ where: { raidId_userId: { raidId: raid.id, userId: viewerId } } }),
    ]);
    const boss = raidBoss(raid.weekStart);
    return {
      id: raid.id,
      weekStart: raid.weekStart,
      bossName: boss.name,
      bossIcon: boss.icon,
      maxHp: raid.maxHp,
      hp: Math.max(0, raid.maxHp - raid.damage),
      status: raid.defeatedAt ? 'DEFEATED' : now >= raid.endsAt ? 'ESCAPED' : 'ACTIVE',
      startsAt: raid.startsAt.toISOString(),
      endsAt: raid.endsAt.toISOString(),
      defeatedAt: raid.defeatedAt?.toISOString() ?? null,
      contributors: contributions.map((c) => ({ userId: c.userId, nickname: c.user.nickname, damage: c.damage })),
      myReward: reward ? { coins: reward.coins, itemId: reward.itemId } : null,
    };
  }
}
