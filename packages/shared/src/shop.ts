/**
 * Magazinul (Versiunea 2): catalogul, prețurile și regulile de cumpărare, ca funcții pure.
 * Serverul e autoritatea; interfața folosește aceleași funcții doar ca previzualizare.
 */
import { z } from 'zod';
import { DEFAULT_GAME_CONFIG, type GameConfig } from './config';
import type { MeDto } from './types';

export const SHOP_KINDS = ['THEME', 'BADGE', 'AVATAR_ITEM', 'CONSUMABLE'] as const;
export type ShopKind = (typeof SHOP_KINDS)[number];

/** Sloturile avatarului, plus tema și insigna afișată: câte un obiect echipat per slot. */
export const EQUIP_SLOTS = ['theme', 'badge', 'head', 'body', 'accessory', 'background'] as const;
export type EquipSlot = (typeof EQUIP_SLOTS)[number];

export const SHOP_KIND_LABELS: Record<ShopKind, string> = {
  THEME: 'Teme',
  BADGE: 'Insigne',
  AVATAR_ITEM: 'Haine și accesorii',
  CONSUMABLE: 'Obiecte utile',
};

export const EQUIP_SLOT_LABELS: Record<EquipSlot, string> = {
  theme: 'Temă',
  badge: 'Insignă',
  head: 'Cap',
  body: 'Corp',
  accessory: 'Accesoriu',
  background: 'Fundal',
};

export interface ShopItemDef {
  id: string;
  kind: ShopKind;
  /** Slotul în care se echipează; null pentru obiectele utile (se consumă). */
  slot: EquipSlot | null;
  name: string;
  description: string;
  price: number;
  minLevel: number;
  /** Simbolul afișat în listă (web și mobil). */
  icon: string;
  /** Câte bucăți poți avea; 1 pentru cosmetice. */
  maxOwned: number;
}

export const STREAK_FREEZE_ID = 'streak-freeze';
export const HP_POTION_ID = 'hp-potion';

/** Catalogul, cu prețurile inițiale din Specificații (teme 100–200, insigne 50–150, haine 80–300). */
export const SHOP_ITEMS: readonly ShopItemDef[] = [
  { id: 'theme-ember', kind: 'THEME', slot: 'theme', name: 'Forja de jar', description: 'Paletă de cărbune și jar roșu.', price: 100, minLevel: 1, icon: '🔥', maxOwned: 1 },
  { id: 'theme-frost', kind: 'THEME', slot: 'theme', name: 'Cetatea de obsidian', description: 'Paletă de negru adânc și roșu stins.', price: 150, minLevel: 1, icon: '🖤', maxOwned: 1 },
  { id: 'theme-forest', kind: 'THEME', slot: 'theme', name: 'Trandafirul negru', description: 'Paletă de catifea neagră și petale roșii.', price: 150, minLevel: 2, icon: '🥀', maxOwned: 1 },
  { id: 'theme-royal', kind: 'THEME', slot: 'theme', name: 'Coroana de rubin', description: 'Paletă de rubin și negru, pentru eroii încercați.', price: 200, minLevel: 5, icon: '👑', maxOwned: 1 },

  { id: 'badge-quill', kind: 'BADGE', slot: 'badge', name: 'Pana cronicarului', description: 'Pentru cine își notează fiecare misiune.', price: 50, minLevel: 1, icon: '🪶', maxOwned: 1 },
  { id: 'badge-skull', kind: 'BADGE', slot: 'badge', name: 'Vânătorul de schelete', description: 'Teroarea misiunilor ratate.', price: 100, minLevel: 2, icon: '💀', maxOwned: 1 },
  { id: 'badge-crown', kind: 'BADGE', slot: 'badge', name: 'Coroana campionului', description: 'Doar pentru eroii de nivel 5.', price: 150, minLevel: 5, icon: '🏆', maxOwned: 1 },

  { id: 'head-laurel', kind: 'AVATAR_ITEM', slot: 'head', name: 'Cunună de lauri', description: 'O cunună aurie peste coif.', price: 80, minLevel: 1, icon: '🌿', maxOwned: 1 },
  { id: 'head-horns', kind: 'AVATAR_ITEM', slot: 'head', name: 'Coarne de demon', description: 'Coarne negre în locul penei.', price: 200, minLevel: 3, icon: '😈', maxOwned: 1 },
  { id: 'body-cape', kind: 'AVATAR_ITEM', slot: 'body', name: 'Mantie purpurie', description: 'O mantie grea, prinsă cu fibule de aur.', price: 120, minLevel: 1, icon: '🧣', maxOwned: 1 },
  { id: 'body-gold', kind: 'AVATAR_ITEM', slot: 'body', name: 'Armură aurie', description: 'Coif și armură poleite cu aur.', price: 300, minLevel: 5, icon: '🛡', maxOwned: 1 },
  { id: 'acc-shield', kind: 'AVATAR_ITEM', slot: 'accessory', name: 'Scut runic', description: 'Un scut cu rune care strălucesc.', price: 100, minLevel: 1, icon: '🔰', maxOwned: 1 },
  { id: 'acc-sword', kind: 'AVATAR_ITEM', slot: 'accessory', name: 'Sabie de foc', description: 'O lamă care arde fără să se stingă.', price: 150, minLevel: 2, icon: '🗡', maxOwned: 1 },
  { id: 'bg-moon', kind: 'AVATAR_ITEM', slot: 'background', name: 'Lună de sânge', description: 'Fundal roșu, cu luna plină.', price: 150, minLevel: 1, icon: '🌕', maxOwned: 1 },
  { id: 'bg-castle', kind: 'AVATAR_ITEM', slot: 'background', name: 'Castelul din nori', description: 'Fundal de noapte, cu un castel în depărtare.', price: 180, minLevel: 3, icon: '🏰', maxOwned: 1 },

  { id: STREAK_FREEZE_ID, kind: 'CONSUMABLE', slot: null, name: 'Streak Freeze', description: 'Protejează seria o zi fără nicio misiune terminată la timp. Se folosește singur.', price: 50, minLevel: 1, icon: '🧊', maxOwned: 2 },
  { id: HP_POTION_ID, kind: 'CONSUMABLE', slot: null, name: 'Poțiune de viață', description: '+25 HP. Cel mult 2 poțiuni pe zi.', price: 30, minLevel: 1, icon: '🧪', maxOwned: 5 },
];

/** Trofeele de raid (Versiunea 2): insigne care nu se vând, câștigate când echipa învinge bossul săptămânii. */
export const RAID_LOOT: readonly ShopItemDef[] = [
  { id: 'raid-fang', kind: 'BADGE', slot: 'badge', name: 'Colțul dragonului', description: 'Trofeu de raid: primul boss învins cu echipa.', price: 0, minLevel: 1, icon: '🦷', maxOwned: 1 },
  { id: 'raid-banner', kind: 'BADGE', slot: 'badge', name: 'Steagul raidului', description: 'Trofeu de raid: al doilea boss învins.', price: 0, minLevel: 1, icon: '🚩', maxOwned: 1 },
  { id: 'raid-crystal', kind: 'BADGE', slot: 'badge', name: 'Craniul de cristal', description: 'Trofeu de raid: al treilea boss învins.', price: 0, minLevel: 1, icon: '🔮', maxOwned: 1 },
  { id: 'raid-bone-crown', kind: 'BADGE', slot: 'badge', name: 'Coroana de oase', description: 'Trofeu de raid: al patrulea boss învins.', price: 0, minLevel: 1, icon: '🦴', maxOwned: 1 },
];

const FOR_SALE = new Map(SHOP_ITEMS.map((item) => [item.id, item]));
const BY_ID = new Map([...SHOP_ITEMS, ...RAID_LOOT].map((item) => [item.id, item]));

export function shopItem(id: string): ShopItemDef | undefined {
  return BY_ID.get(id);
}

export type PurchaseError = 'UNKNOWN_ITEM' | 'LEVEL_TOO_LOW' | 'ALREADY_OWNED' | 'NOT_ENOUGH_COINS';

/** Verificările de la cumpărare (UC7): obiect existent, nivel minim, sub limita deținută, monede suficiente. */
export function purchaseError(
  itemId: string,
  player: { coins: number; level: number; owned: number },
): PurchaseError | null {
  // Trofeele de raid nu se vând.
  const item = FOR_SALE.get(itemId);
  if (!item) return 'UNKNOWN_ITEM';
  if (player.level < item.minLevel) return 'LEVEL_TOO_LOW';
  if (player.owned >= item.maxOwned) return 'ALREADY_OWNED';
  if (player.coins < item.price) return 'NOT_ENOUGH_COINS';
  return null;
}

/** Cât HP aduce o poțiune: +25, fără să treacă de maxim; null dacă limita zilnică e atinsă. */
export function potionHeal(hp: number, usedToday: number, config: GameConfig = DEFAULT_GAME_CONFIG): number | null {
  if (usedToday >= config.hpPotionsPerDay) return null;
  return Math.max(0, Math.min(config.hpPotionHp, config.hpMax - hp));
}

/**
 * Câte Streak Freeze trebuie consumate ca seria să supraviețuiască până azi: câte o zi de joc
 * ratată între ultima zi din serie și azi. 0 dacă nu lipsește nicio zi; null dacă seria s-a pierdut
 * oricum (nu există serie sau nu sunt destule).
 */
export function freezesNeeded(streakDays: number, lastStreakDay: string | null, today: string, available: number): number | null {
  if (!lastStreakDay || streakDays <= 0) return null;
  const days = Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${lastStreakDay}T00:00:00Z`)) / 86_400_000);
  const missed = days - 1;
  if (missed <= 0) return 0;
  return missed <= available ? missed : null;
}

export const purchaseSchema = z.object({
  itemId: z.string({ error: 'Alegeți un obiect' }).trim().min(1, { error: 'Alegeți un obiect' }).max(40),
});
export type PurchaseInput = z.input<typeof purchaseSchema>;

export interface ShopItemDto extends ShopItemDef {
  owned: number;
  equipped: boolean;
}

export interface ShopDto {
  items: ShopItemDto[];
  coins: number;
  level: number;
  potionsUsedToday: number;
  potionsPerDay: number;
}

export interface ShopActionResponse {
  shop: ShopDto;
  user: MeDto;
  /** HP primit de la o poțiune. */
  hpGained?: number;
}

/** Obiectele echipate, pe sloturi; null = nimic. */
export type Equipped = Record<EquipSlot, string | null>;

export const EMPTY_EQUIPPED: Equipped = { theme: null, badge: null, head: null, body: null, accessory: null, background: null };

/** Paletele temelor din magazin: înlocuiesc culorile de bază, peste modul întunecat sau deschis. */
export interface ThemePalette {
  bg: string;
  panel: string;
  panel2: string;
  line: string;
  gold: string;
  ember: string;
}

export const THEME_PALETTES: Record<string, { dark: ThemePalette; light: ThemePalette }> = {
  'theme-ember': {
    dark: { bg: '#0c0505', panel: '#1b0a0a', panel2: '#2a1111', line: '#5c2222', gold: '#ff5a4a', ember: '#ff3b2f' },
    light: { bg: '#f7eaea', panel: '#fdf6f6', panel2: '#f1dada', line: '#d49a9a', gold: '#9a1a12', ember: '#a3180e' },
  },
  'theme-frost': {
    dark: { bg: '#040203', panel: '#0d0708', panel2: '#170b0e', line: '#3d1a20', gold: '#d94a5f', ember: '#b8283e' },
    light: { bg: '#f3eeef', panel: '#fbf8f8', panel2: '#e6dcde', line: '#b9a0a5', gold: '#6e1024', ember: '#7a1426' },
  },
  'theme-forest': {
    dark: { bg: '#0a0307', panel: '#170911', panel2: '#25101b', line: '#5a1a33', gold: '#ff4f7b', ember: '#e0305e' },
    light: { bg: '#f7eaef', panel: '#fdf6f9', panel2: '#f0d9e2', line: '#d29ab0', gold: '#8e1440', ember: '#9a1846' },
  },
  'theme-royal': {
    dark: { bg: '#0b0204', panel: '#1a060b', panel2: '#2b0a13', line: '#6a1426', gold: '#ff2e4c', ember: '#ff6b81' },
    light: { bg: '#f8e9ec', panel: '#fdf5f7', panel2: '#f2d6dc', line: '#d8909f', gold: '#9e0f26', ember: '#a8162f' },
  },
};
