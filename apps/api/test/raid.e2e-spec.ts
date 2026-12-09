import { RaidService } from '../src/game/raid.service';
import { createTestApp, HOUR, MINUTE, signUp, type TestContext } from './helpers';

describe('Raid de echipă (e2e)', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestApp();
  });

  beforeEach(async () => {
    // Miercuri 16 decembrie 2026, 12:00 în România.
    ctx.clock.set('2026-12-16T10:00:00.000Z');
    await ctx.prisma.user.deleteMany();
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  async function player() {
    const client = await signUp(ctx.server);
    const complete = async (difficulty = 'HARD', late = false) => {
      const deadlineAt = new Date(ctx.clock.now().getTime() + 2 * HOUR).toISOString();
      const task = (await client.post('/tasks', { title: 'Lovitură', deadlineAt, difficulty }).expect(201)).body;
      if (late) {
        await ctx.prisma.task.update({ where: { id: task.id }, data: { status: 'OVERDUE', overdueAt: ctx.clock.now() } });
      }
      ctx.clock.advance(2 * MINUTE);
      return (await client.post(`/tasks/${task.id}/complete`).expect(200)).body;
    };
    const raid = async () => (await client.get('/teams/me/raid').expect(200)).body;
    return { ...client, complete, raid };
  }

  async function team(size: number) {
    const members = await Promise.all(Array.from({ length: size }, () => player()));
    const created = await members[0].post('/teams', { name: 'Ghilda' }).expect(201);
    for (const m of members.slice(1)) await m.post('/teams/join', { code: created.body.inviteCode }).expect(200);
    return members;
  }

  it('bossul săptămânii are 100 HP pe membru și ține de luni până duminică', async () => {
    const [ana] = await team(3);
    const { current, previous } = await ana.raid();
    expect(current).toMatchObject({ weekStart: '2026-12-14', maxHp: 300, hp: 300, status: 'ACTIVE', contributors: [], myReward: null });
    expect(current.endsAt).toBe('2026-12-20T22:00:00.000Z');
    expect(current.bossName).toEqual(expect.any(String));
    expect(previous).toBeNull();
  });

  it('XP-ul primit la timp lovește bossul; cel întârziat nu', async () => {
    const [ana, bob] = await team(2);
    const done = await ana.complete('HARD'); // 50 × 1,05 = 52 XP
    await bob.complete('EASY', true); // întârziată: 25% XP, nu lovește
    const { current } = await ana.raid();
    expect(current.hp).toBe(200 - done.reward.xp);
    expect(current.contributors).toEqual([{ userId: ana.id, nickname: expect.any(String), damage: done.reward.xp }]);
  });

  it('Undo îi redă bossului HP-ul', async () => {
    const [ana] = await team(2);
    const deadlineAt = new Date(ctx.clock.now().getTime() + 2 * HOUR).toISOString();
    const task = (await ana.post('/tasks', { title: 'X', deadlineAt, difficulty: 'MEDIUM' }).expect(201)).body;
    ctx.clock.advance(2 * MINUTE);
    await ana.post(`/tasks/${task.id}/complete`).expect(200);
    expect((await ana.raid()).current.hp).toBeLessThan(200);
    await ana.post(`/tasks/${task.id}/undo`).expect(200);
    expect((await ana.raid()).current.hp).toBe(200);
  });

  it('bossul învins dă fiecărui membru 50 de monede și un trofeu, o singură dată', async () => {
    const [ana, bob] = await team(2);
    // Bob nu lovește deloc, dar e membru: primește și el recompensa.
    // Plafonul Stamina (150 XP/zi) obligă lupta să țină mai multe zile.
    for (let i = 0; i < 4 && (await ana.raid()).current.status === 'ACTIVE'; i++) {
      await ana.complete('HARD');
      ctx.clock.advance(8 * HOUR);
    }
    const { current } = await ana.raid();
    expect(current).toMatchObject({ status: 'DEFEATED', hp: 0, defeatedAt: expect.any(String) });
    expect(current.myReward).toEqual({ coins: 50, itemId: 'raid-fang' });

    // Recompensele s-au plătit deja când Ana a deschis raidul; payout-ul repetat nu plătește de două ori.
    await ctx.app.get(RaidService).payout();
    const bobRaid = (await bob.raid()).current;
    expect(bobRaid.myReward).toEqual({ coins: 50, itemId: 'raid-fang' });
    expect((await bob.get('/me').expect(200)).body.coins).toBe(50);
    const ledger = await ctx.prisma.rewardLedger.findMany({ where: { userId: bob.id, reason: 'RAID_REWARD' } });
    expect(ledger).toHaveLength(1);

    // Trofeul se vede în magazin ca insignă deținută și se poate echipa, dar nu cumpăra.
    const shop = (await bob.get('/shop').expect(200)).body;
    expect(shop.items.find((i: { id: string }) => i.id === 'raid-fang')).toMatchObject({ owned: 1, price: 0 });
    await bob.post('/shop/items/raid-fang/equip').expect(200);
    expect((await bob.post('/shop/purchase', { itemId: 'raid-banner' }).expect(404)).body.code).toBe('ITEM_NOT_FOUND');

    // După victorie, alte lovituri nu mai schimbă nimic.
    await ana.complete('HARD');
    expect((await ana.raid()).current.hp).toBe(0);
  });

  it('luni apare alt boss; cel nebătut a scăpat', async () => {
    const [ana] = await team(2);
    await ana.complete('EASY');
    ctx.clock.set('2026-12-21T08:00:00.000Z'); // luni
    const { current, previous } = await ana.raid();
    expect(current).toMatchObject({ weekStart: '2026-12-21', hp: 200, status: 'ACTIVE' });
    expect(previous).toMatchObject({ weekStart: '2026-12-14', status: 'ESCAPED' });
    expect(previous.hp).toBeLessThan(200);
  });

  it('fără echipă, raidul nu există', async () => {
    const solo = await player();
    expect((await solo.get('/teams/me/raid').expect(404)).body.code).toBe('NO_TEAM');
    await solo.complete('HARD'); // nu aruncă: fără echipă nu e niciun boss de lovit
  });
});
