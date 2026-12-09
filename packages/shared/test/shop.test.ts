import { freezesNeeded, potionHeal, purchaseError, SHOP_ITEMS, shopItem, THEME_PALETTES } from '../src/shop';

describe('magazinul', () => {
  it('are prețurile din Specificații pe categorii', () => {
    const prices = (kind: string) => SHOP_ITEMS.filter((i) => i.kind === kind).map((i) => i.price);
    expect(Math.min(...prices('THEME'))).toBeGreaterThanOrEqual(100);
    expect(Math.max(...prices('THEME'))).toBeLessThanOrEqual(200);
    expect(Math.min(...prices('BADGE'))).toBeGreaterThanOrEqual(50);
    expect(Math.max(...prices('BADGE'))).toBeLessThanOrEqual(150);
    expect(Math.min(...prices('AVATAR_ITEM'))).toBeGreaterThanOrEqual(80);
    expect(Math.max(...prices('AVATAR_ITEM'))).toBeLessThanOrEqual(300);
    expect(shopItem('streak-freeze')).toMatchObject({ price: 50, maxOwned: 2 });
    expect(shopItem('hp-potion')).toMatchObject({ price: 30 });
  });

  it('are id-uri unice și o paletă pentru fiecare temă', () => {
    expect(new Set(SHOP_ITEMS.map((i) => i.id)).size).toBe(SHOP_ITEMS.length);
    for (const theme of SHOP_ITEMS.filter((i) => i.kind === 'THEME')) expect(THEME_PALETTES[theme.id]).toBeDefined();
  });

  it('verifică obiectul, nivelul, limita și monedele, în această ordine', () => {
    expect(purchaseError('nu-exista', { coins: 999, level: 9, owned: 0 })).toBe('UNKNOWN_ITEM');
    expect(purchaseError('theme-royal', { coins: 999, level: 4, owned: 0 })).toBe('LEVEL_TOO_LOW');
    expect(purchaseError('theme-ember', { coins: 999, level: 1, owned: 1 })).toBe('ALREADY_OWNED');
    expect(purchaseError('streak-freeze', { coins: 999, level: 1, owned: 2 })).toBe('ALREADY_OWNED');
    expect(purchaseError('theme-ember', { coins: 99, level: 1, owned: 0 })).toBe('NOT_ENOUGH_COINS');
    expect(purchaseError('theme-ember', { coins: 100, level: 1, owned: 0 })).toBeNull();
  });

  it('poțiunea dă +25 HP fără să treacă de 100, de cel mult 2 ori pe zi', () => {
    expect(potionHeal(50, 0)).toBe(25);
    expect(potionHeal(90, 1)).toBe(10);
    expect(potionHeal(100, 0)).toBe(0);
    expect(potionHeal(10, 2)).toBeNull();
  });

  it('Streak Freeze acoperă câte o zi ratată, doar dacă sunt destule', () => {
    expect(freezesNeeded(5, '2026-12-14', '2026-12-15', 2)).toBe(0);
    expect(freezesNeeded(5, '2026-12-15', '2026-12-15', 2)).toBe(0);
    expect(freezesNeeded(5, '2026-12-13', '2026-12-15', 2)).toBe(1);
    expect(freezesNeeded(5, '2026-12-12', '2026-12-15', 2)).toBe(2);
    expect(freezesNeeded(5, '2026-12-11', '2026-12-15', 2)).toBeNull();
    expect(freezesNeeded(5, '2026-12-13', '2026-12-15', 0)).toBeNull();
    expect(freezesNeeded(0, '2026-12-13', '2026-12-15', 2)).toBeNull();
  });
});
