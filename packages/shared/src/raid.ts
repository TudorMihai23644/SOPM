import { RAID_LOOT } from './shop';
import { zonedParts, zonedTimeToUtc } from './time';

/**
 * Raidul de echipă (Versiunea 2): un boss pe săptămână, cu HP egal cu 100 × numărul de membri.
 * Fiecare XP primit la timp de un membru îi scade bossului tot atâta HP. Învins până duminică
 * la 23:59, fiecare membru primește 50 de monede și un trofeu; luni apare alt boss.
 */
export const RAID_HP_PER_MEMBER = 100;
export const RAID_REWARD_COINS = 50;
/** Săptămâna raidului se socotește în ora României, aceeași pentru toată echipa. */
export const RAID_TIMEZONE = 'Europe/Bucharest';

export const RAID_BOSSES = [
  { name: 'Hidra termenelor', icon: '🐍' },
  { name: 'Golemul amânării', icon: '🗿' },
  { name: 'Dragonul de cerneală', icon: '🐉' },
  { name: 'Regele scheleților', icon: '💀' },
  { name: 'Vrăjitoarea distragerii', icon: '🧙' },
  { name: 'Krakenul ședințelor', icon: '🐙' },
] as const;

export interface RaidWeek {
  /** Lunea săptămânii (AAAA-LL-ZZ), cheia raidului. */
  weekStart: string;
  startsAt: Date;
  /** Luni următoare, 00:00 (exclusiv). */
  endsAt: Date;
}

const DAY_MS = 86_400_000;

/** Săptămâna (luni 00:00 → luni următoare 00:00, ora României) în care cade un moment. */
export function raidWeek(now: Date, timeZone: string = RAID_TIMEZONE): RaidWeek {
  const p = zonedParts(now, timeZone);
  const local = Date.UTC(p.year, p.month - 1, p.day);
  const weekday = (new Date(local).getUTCDay() + 6) % 7; // luni = 0
  const monday = new Date(local - weekday * DAY_MS);
  const next = new Date(monday.getTime() + 7 * DAY_MS);
  const at = (d: Date) => zonedTimeToUtc(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), 0, timeZone);
  return { weekStart: monday.toISOString().slice(0, 10), startsAt: at(monday), endsAt: at(next) };
}

/** Bossul săptămânii: se rotește după numărul săptămânii. */
export function raidBoss(weekStart: string): (typeof RAID_BOSSES)[number] {
  const index = Math.floor(Date.parse(`${weekStart}T00:00:00Z`) / (7 * DAY_MS));
  return RAID_BOSSES[((index % RAID_BOSSES.length) + RAID_BOSSES.length) % RAID_BOSSES.length];
}

export function raidMaxHp(members: number): number {
  return RAID_HP_PER_MEMBER * Math.max(1, members);
}

/** Trofeul primit: primul pe care membrul nu-l are încă; null dacă le are pe toate (primește doar monede). */
export function raidLoot(owned: Iterable<string>): string | null {
  const have = new Set(owned);
  return RAID_LOOT.find((item) => !have.has(item.id))?.id ?? null;
}

export type RaidStatus = 'ACTIVE' | 'DEFEATED' | 'ESCAPED';

export interface RaidContributorDto {
  userId: string;
  nickname: string;
  damage: number;
}

export interface RaidDto {
  id: string;
  weekStart: string;
  bossName: string;
  bossIcon: string;
  maxHp: number;
  hp: number;
  status: RaidStatus;
  startsAt: string;
  endsAt: string;
  defeatedAt: string | null;
  contributors: RaidContributorDto[];
  /** Recompensa vizitatorului, dacă bossul a fost învins. */
  myReward: { coins: number; itemId: string | null } | null;
}

export interface RaidResponse {
  current: RaidDto;
  /** Raidul săptămânii trecute, dacă a existat. */
  previous: RaidDto | null;
}
