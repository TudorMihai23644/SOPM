import { RolloverService } from '../src/users/rollover.service';
import { createTestApp, HOUR, MINUTE, signUp, type TestContext } from './helpers';

describe('Magazin și inventar (e2e)', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestApp();
  });

  beforeEach(async () => {
    // 12:00 ora României.
    ctx.clock.set('2026-12-15T10:00:00.000Z');
    await ctx.prisma.user.deleteMany();
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  /** Un jucător cu aur și nivel date direct în baza de date. */
  async function player(coins = 500, level = 1, hp = 100) {
    const client = await signUp(ctx.server);
    const xpTotal = 25 * (level - 1) * (level + 2);
    await ctx.prisma.user.update({ where: { id: client.id }, data: { coins, level, xpTotal, hp } });
    // Soldul de pornire intră și în registru, ca soldul să rămână egal cu suma registrului.
    await ctx.prisma.rewardLedger.create({
      data: { userId: client.id, kind: 'COINS', delta: coins, reason: 'TEST_SEED', refType: 'TEST', refId: client.id },
    });
    const me = async () => (await client.get('/me').expect(200)).body;
    const buy = (itemId: string, key?: string) => {
      const req = client.post('/shop/purchase', { itemId });
      return key ? req.set('Idempotency-Key', key) : req;
    };
    return { ...client, me, buy };
  }

  async function expectCoinsMatchLedger(userId: string) {
    const user = await ctx.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const sum = await ctx.prisma.rewardLedger.aggregate({ where: { userId, kind: 'COINS' }, _sum: { delta: true } });
    expect(user.coins).toBe(sum._sum.delta ?? 0);
  }

  it('arată catalogul, cu obiectele deținute și echipate', async () => {
    const ana = await player();
    const res = await ana.get('/shop').expect(200);
    expect(res.body).toMatchObject({ coins: 500, level: 1, potionsUsedToday: 0, potionsPerDay: 2 });
    expect(res.body.items.find((i: { id: string }) => i.id === 'theme-ember')).toMatchObject({ price: 100, owned: 0, equipped: false });
  });

  it('cumpără un obiect, scade aurul, îl pune în inventar și îl echipează dacă slotul e liber', async () => {
    const ana = await player();
    const res = await ana.buy('theme-frost').expect(200);
    expect(res.body.user).toMatchObject({ coins: 350 + 20, equipped: { theme: 'theme-frost' } });
    expect(res.body.shop.items.find((i: { id: string }) => i.id === 'theme-frost')).toMatchObject({ owned: 1, equipped: true });

    // Al doilea obiect din același slot nu-l înlocuiește pe primul.
    const second = await ana.buy('theme-ember').expect(200);
    expect(second.body.user.equipped.theme).toBe('theme-frost');
    await expectCoinsMatchLedger(ana.id);
  });

  it('refuză: aur insuficient, nivel prea mic, obiect deja deținut, obiect inexistent', async () => {
    const poor = await player(40);
    expect((await poor.buy('theme-ember').expect(409)).body.code).toBe('NOT_ENOUGH_COINS');

    const ana = await player(1000, 1);
    expect((await ana.buy('theme-royal').expect(409)).body.code).toBe('LEVEL_TOO_LOW');
    await ana.buy('badge-quill').expect(200);
    expect((await ana.buy('badge-quill').expect(409)).body.code).toBe('ALREADY_OWNED');
    expect((await ana.buy('nu-exista').expect(404)).body.code).toBe('ITEM_NOT_FOUND');
    await ana.buy('streak-freeze').expect(200);
    await ana.buy('streak-freeze').expect(200);
    expect((await ana.buy('streak-freeze').expect(409)).body.code).toBe('ALREADY_OWNED');
    expect((await ana.me()).streakFreezes).toBe(2);
  });

  it('un dublu click cu aceeași cheie de idempotență cumpără o singură dată', async () => {
    const ana = await player(500);
    const results = await Promise.all([1, 2, 3].map(() => ana.buy('hp-potion', 'cheie-dublu-click-1')));
    expect(results.every((r) => r.status === 200)).toBe(true);
    const me = await ana.me();
    expect(me).toMatchObject({ coins: 470 + 20, hpPotions: 1 });
    // O cheie nouă înseamnă o cumpărare nouă.
    await ana.buy('hp-potion', 'cheie-dublu-click-2').expect(200);
    expect((await ana.me()).hpPotions).toBe(2);
    await expectCoinsMatchLedger(ana.id);
  });

  it('cumpărările simultane nu duc aurul sub zero', async () => {
    const ana = await player(100);
    // 100 − 30 + 20 (realizarea „Cumpărător”) = 90: încă trei poțiuni, apoi aurul se termină.
    const results = await Promise.all(Array.from({ length: 5 }, () => 'hp-potion').map((id) => ana.buy(id)));
    expect(results.filter((r) => r.status === 200)).toHaveLength(4);
    expect(await ana.me()).toMatchObject({ coins: 0, hpPotions: 4 });
    await expectCoinsMatchLedger(ana.id);
  });

  it('echipează și dezechipează; nu se poate echipa ce nu deții', async () => {
    const ana = await player();
    await ana.buy('head-laurel').expect(200);
    await ana.post('/shop/items/head-laurel/unequip').expect(200);
    expect((await ana.me()).equipped.head).toBeNull();
    const res = await ana.post('/shop/items/head-laurel/equip').expect(200);
    expect(res.body.user.equipped.head).toBe('head-laurel');
    expect((await ana.post('/shop/items/acc-shield/equip').expect(409)).body.code).toBe('ITEM_NOT_OWNED');
    expect((await ana.post('/shop/items/hp-potion/equip').expect(409)).body.code).toBe('NOT_EQUIPPABLE');
  });

  it('poțiunea dă +25 HP, cel mult 2 pe zi; nu se bea cu viața plină', async () => {
    const ana = await player(500, 1, 40);
    for (let i = 0; i < 3; i++) await ana.buy('hp-potion').expect(200);

    const first = await ana.post('/shop/potion/use').expect(200);
    expect(first.body).toMatchObject({ hpGained: 25, user: { hp: 65, hpPotions: 2 } });
    await ana.post('/shop/potion/use').expect(200);
    expect((await ana.post('/shop/potion/use').expect(409)).body.code).toBe('POTION_DAILY_LIMIT');
    expect((await ana.me()).hp).toBe(90);

    // Ziua de joc nouă începe la 04:00 (02:00 UTC iarna).
    ctx.clock.set('2026-12-16T02:30:00.000Z');
    await ana.post('/shop/potion/use').expect(200);
    expect(await ana.me()).toMatchObject({ hp: 100, hpPotions: 0 });

    const full = await player(500, 1, 100);
    await full.buy('hp-potion').expect(200);
    expect((await full.post('/shop/potion/use').expect(409)).body.code).toBe('HP_FULL');
    expect((await full.post('/shop/potion/use').expect(409)).body.code).toBe('HP_FULL');
  });

  it('Streak Freeze păstrează seria peste o zi fără misiuni și se consumă', async () => {
    const ana = await player(500);
    await ana.buy('streak-freeze').expect(200);
    const complete = async () => {
      const task = (await ana.post('/tasks', { title: 'Zilnic', deadlineAt: new Date(ctx.clock.now().getTime() + 2 * HOUR).toISOString(), difficulty: 'EASY' }).expect(201)).body;
      ctx.clock.advance(5 * MINUTE);
      return (await ana.post(`/tasks/${task.id}/complete`).expect(200)).body;
    };

    await complete(); // 15 decembrie: seria 1
    ctx.clock.set('2026-12-17T10:00:00.000Z'); // 16 decembrie ratat
    expect((await ana.me()).streakDays).toBe(1); // freeze-ul o acoperă
    await ctx.app.get(RolloverService).run(ctx.clock.now());
    expect(await ana.me()).toMatchObject({ streakDays: 1, streakFreezes: 0 });

    const res = await complete(); // 17 decembrie: seria continuă
    expect(res.user.streakDays).toBe(2);
    const uses = await ctx.prisma.itemUse.findMany({ where: { userId: ana.id } });
    expect(uses).toEqual([expect.objectContaining({ itemId: 'streak-freeze', gameDay: '2026-12-16' })]);
  });

  it('fără Streak Freeze, o zi ratată rupe seria', async () => {
    const ana = await player(500);
    const task = (await ana.post('/tasks', { title: 'Azi', deadlineAt: new Date(ctx.clock.now().getTime() + 2 * HOUR).toISOString(), difficulty: 'EASY' }).expect(201)).body;
    ctx.clock.advance(5 * MINUTE);
    await ana.post(`/tasks/${task.id}/complete`).expect(200);
    ctx.clock.set('2026-12-17T10:00:00.000Z');
    expect((await ana.me()).streakDays).toBe(0);
  });

  it('inventarul apare în exportul de date', async () => {
    const ana = await player();
    await ana.buy('badge-quill').expect(200);
    const res = await ana.get('/me/export').expect(200);
    expect(res.body.inventory).toEqual([expect.objectContaining({ itemId: 'badge-quill', quantity: 1, equippedIn: 'badge' })]);
  });
});
