import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import {
  DEFAULT_GAME_CONFIG,
  gameDayOf,
  HP_POTION_ID,
  potionHeal,
  purchaseError,
  RAID_LOOT,
  SHOP_ITEMS,
  shopItem,
  type PurchaseError,
  type ShopActionResponse,
  type ShopDto,
} from '@deadlinehero/shared';
import { AppError } from '../common/app-error';
import { CLOCK, type Clock } from '../common/clock';
import { GameService } from '../game/game.service';
import { PrismaService } from '../prisma/prisma.service';
import { UsersService } from '../users/users.service';

type Tx = Prisma.TransactionClient;
const config = DEFAULT_GAME_CONFIG;

const PURCHASE_ERRORS: Record<PurchaseError, () => AppError> = {
  UNKNOWN_ITEM: () => new AppError(HttpStatus.NOT_FOUND, 'ITEM_NOT_FOUND', 'Obiectul nu există în magazin'),
  LEVEL_TOO_LOW: () => new AppError(HttpStatus.CONFLICT, 'LEVEL_TOO_LOW', 'Nivelul tău e prea mic pentru acest obiect'),
  ALREADY_OWNED: () => new AppError(HttpStatus.CONFLICT, 'ALREADY_OWNED', 'Ai deja acest obiect (sau numărul maxim)'),
  NOT_ENOUGH_COINS: () => new AppError(HttpStatus.CONFLICT, 'NOT_ENOUGH_COINS', 'Nu ai destul aur'),
};

export const ShopErrors = {
  notOwned: () => new AppError(HttpStatus.CONFLICT, 'ITEM_NOT_OWNED', 'Nu ai acest obiect'),
  notEquippable: () => new AppError(HttpStatus.CONFLICT, 'NOT_EQUIPPABLE', 'Obiectul nu se poate echipa'),
  potionLimit: () =>
    new AppError(HttpStatus.CONFLICT, 'POTION_DAILY_LIMIT', `Poți bea cel mult ${config.hpPotionsPerDay} poțiuni pe zi`),
  hpFull: () => new AppError(HttpStatus.CONFLICT, 'HP_FULL', 'Viața ta e deja plină'),
};

const isUniqueViolation = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';

/**
 * Magazinul și inventarul (UC7). Cumpărarea rulează într-o tranzacție cu rândul utilizatorului
 * blocat: verifică monedele, nivelul și limita, scrie rândul PURCHASE în registru și adaugă
 * obiectul în inventar. Antetul Idempotency-Key intră în cheia unică a registrului, deci
 * un dublu click nu cumpără de două ori.
 */
@Injectable()
export class ShopService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly game: GameService,
    private readonly users: UsersService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  get(userId: string): Promise<ShopDto> {
    return this.load(this.prisma, userId);
  }

  async purchase(userId: string, itemId: string, idempotencyKey?: string): Promise<ShopActionResponse> {
    const refId = idempotencyKey ? `key:${idempotencyKey}` : `${itemId}:${randomUUID()}`;
    try {
      return await this.prisma.$transaction(async (tx) => {
        const user = await this.game.lockUser(tx, userId);
        // Aceeași cheie trimisă din nou: cumpărarea s-a făcut deja, se întoarce starea curentă.
        if (idempotencyKey) {
          const done = await tx.rewardLedger.findFirst({ where: { userId, reason: 'PURCHASE', refType: 'SHOP', refId } });
          if (done) return this.respond(tx, userId);
        }
        const stock = await tx.inventoryItem.findUnique({ where: { userId_itemId: { userId, itemId } } });
        const error = purchaseError(itemId, { coins: user.coins, level: user.level, owned: stock?.quantity ?? 0 });
        if (error) throw PURCHASE_ERRORS[error]();

        const item = shopItem(itemId)!;
        await this.game.spendCoins(tx, userId, item.price, 'PURCHASE', { refType: 'SHOP', refId });
        // Un obiect cosmetic se echipează singur dacă slotul lui e liber.
        const slotFree = item.slot ? !(await tx.inventoryItem.findFirst({ where: { userId, equippedIn: item.slot } })) : false;
        await tx.inventoryItem.upsert({
          where: { userId_itemId: { userId, itemId } },
          create: { userId, itemId, quantity: 1, equippedIn: slotFree ? item.slot : null, acquiredAt: this.clock.now() },
          update: { quantity: { increment: 1 } },
        });
        await this.game.checkAchievements(tx, userId);
        return this.respond(tx, userId);
      });
    } catch (error) {
      // Două cereri simultane cu aceeași cheie: a doua lovește cheia unică din registru.
      if (idempotencyKey && isUniqueViolation(error)) return this.respond(this.prisma, userId);
      throw error;
    }
  }

  equip(userId: string, itemId: string): Promise<ShopActionResponse> {
    return this.prisma.$transaction(async (tx) => {
      await this.game.lockUser(tx, userId);
      const item = shopItem(itemId);
      if (!item?.slot) throw ShopErrors.notEquippable();
      const stock = await tx.inventoryItem.findUnique({ where: { userId_itemId: { userId, itemId } } });
      if (!stock || stock.quantity < 1) throw ShopErrors.notOwned();
      await tx.inventoryItem.updateMany({ where: { userId, equippedIn: item.slot }, data: { equippedIn: null } });
      await tx.inventoryItem.update({ where: { userId_itemId: { userId, itemId } }, data: { equippedIn: item.slot } });
      return this.respond(tx, userId);
    });
  }

  unequip(userId: string, itemId: string): Promise<ShopActionResponse> {
    return this.prisma.$transaction(async (tx) => {
      await this.game.lockUser(tx, userId);
      const stock = await tx.inventoryItem.findUnique({ where: { userId_itemId: { userId, itemId } } });
      if (!stock) throw ShopErrors.notOwned();
      await tx.inventoryItem.update({ where: { userId_itemId: { userId, itemId } }, data: { equippedIn: null } });
      return this.respond(tx, userId);
    });
  }

  /** Poțiunea de viață: +25 HP, cel mult 2 pe zi de joc. */
  usePotion(userId: string): Promise<ShopActionResponse> {
    return this.prisma.$transaction(async (tx) => {
      const user = await this.game.lockUser(tx, userId);
      const stock = await tx.inventoryItem.findUnique({ where: { userId_itemId: { userId, itemId: HP_POTION_ID } } });
      if (!stock || stock.quantity < 1) throw ShopErrors.notOwned();

      const today = gameDayOf(this.clock.now(), user.timezone, config.gameDayStartHour);
      const usedToday = await tx.itemUse.count({ where: { userId, itemId: HP_POTION_ID, gameDay: today } });
      const heal = potionHeal(user.hp, usedToday);
      if (heal === null) throw ShopErrors.potionLimit();
      if (heal === 0) throw ShopErrors.hpFull();

      await tx.inventoryItem.update({
        where: { userId_itemId: { userId, itemId: HP_POTION_ID } },
        data: { quantity: { decrement: 1 } },
      });
      const use = await tx.itemUse.create({ data: { userId, itemId: HP_POTION_ID, gameDay: today, usedAt: this.clock.now() } });
      await this.game.healHp(tx, userId, heal, 'POTION', { refType: 'ITEM_USE', refId: use.id });
      return { ...(await this.respond(tx, userId)), hpGained: heal };
    });
  }

  private async respond(client: Tx | PrismaService, userId: string): Promise<ShopActionResponse> {
    return { shop: await this.load(client, userId), user: await this.users.getMe(userId, client) };
  }

  private async load(client: Tx | PrismaService, userId: string): Promise<ShopDto> {
    const user = await client.user.findUniqueOrThrow({ where: { id: userId }, include: { inventory: true } });
    const today = gameDayOf(this.clock.now(), user.timezone, config.gameDayStartHour);
    const potionsUsedToday = await client.itemUse.count({ where: { userId, itemId: HP_POTION_ID, gameDay: today } });
    const owned = new Map(user.inventory.map((row) => [row.itemId, row]));
    return {
      // Trofeele de raid apar doar după ce au fost câștigate (nu se vând).
      items: [...SHOP_ITEMS, ...RAID_LOOT.filter((item) => owned.has(item.id))].map((item) => ({
        ...item,
        owned: owned.get(item.id)?.quantity ?? 0,
        equipped: Boolean(owned.get(item.id)?.equippedIn),
      })),
      coins: user.coins,
      level: user.level,
      potionsUsedToday,
      potionsPerDay: config.hpPotionsPerDay,
    };
  }
}
