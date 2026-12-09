import { raidBoss, raidLoot, raidMaxHp, raidWeek, RAID_BOSSES } from '../src/raid';
import { purchaseError, shopItem } from '../src/shop';

describe('raidul de echipă', () => {
  it('săptămâna începe luni la 00:00, ora României', () => {
    // Miercuri 16 decembrie 2026, 12:00 în România.
    const week = raidWeek(new Date('2026-12-16T10:00:00Z'));
    expect(week.weekStart).toBe('2026-12-14');
    expect(week.startsAt.toISOString()).toBe('2026-12-13T22:00:00.000Z');
    expect(week.endsAt.toISOString()).toBe('2026-12-20T22:00:00.000Z');
    // Duminică 23:59 e încă aceeași săptămână; luni 00:00 e următoarea.
    expect(raidWeek(new Date('2026-12-20T21:59:00Z')).weekStart).toBe('2026-12-14');
    expect(raidWeek(new Date('2026-12-20T22:00:00Z')).weekStart).toBe('2026-12-21');
  });

  it('HP-ul bossului e 100 × membri, iar bossul se schimbă de la o săptămână la alta', () => {
    expect(raidMaxHp(3)).toBe(300);
    expect(raidMaxHp(0)).toBe(100);
    expect(RAID_BOSSES).toContain(raidBoss('2026-12-14'));
    expect(raidBoss('2026-12-14')).not.toBe(raidBoss('2026-12-21'));
  });

  it('trofeul e primul nedeținut; trofeele nu se vând', () => {
    expect(raidLoot([])).toBe('raid-fang');
    expect(raidLoot(['raid-fang'])).toBe('raid-banner');
    expect(raidLoot(['raid-fang', 'raid-banner', 'raid-crystal', 'raid-bone-crown'])).toBeNull();
    expect(shopItem('raid-fang')?.slot).toBe('badge');
    expect(purchaseError('raid-fang', { coins: 999, level: 10, owned: 0 })).toBe('UNKNOWN_ITEM');
  });
});
