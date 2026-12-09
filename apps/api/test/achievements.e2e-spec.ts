import { RolloverService } from '../src/users/rollover.service';
import { createTestApp, HOUR, MINUTE, signUp, type TestContext } from './helpers';

describe('Realizări (e2e)', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestApp();
  });

  beforeEach(async () => {
    ctx.clock.set('2026-12-15T10:00:00.000Z');
    await ctx.prisma.user.deleteMany();
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  async function player() {
    const client = await signUp(ctx.server);
    const complete = async () => {
      const deadlineAt = new Date(ctx.clock.now().getTime() + 2 * HOUR).toISOString();
      const task = (await client.post('/tasks', { title: 'Misiune', deadlineAt, difficulty: 'EASY' }).expect(201)).body;
      ctx.clock.advance(5 * MINUTE);
      return (await client.post(`/tasks/${task.id}/complete`).expect(200)).body;
    };
    const me = async () => (await client.get('/me').expect(200)).body;
    const list = async () =>
      (await client.get('/achievements').expect(200)).body as { code: string; progress: number; goal: number; earnedAt: string | null }[];
    return { ...client, complete, me, list };
  }

  const ledger = (userId: string) =>
    ctx.prisma.rewardLedger.findMany({ where: { userId, reason: 'ACHIEVEMENT' }, orderBy: { refId: 'asc' } });

  it('prima misiune la timp dă realizarea, o insignă și 20 de monede, o singură dată', async () => {
    const ana = await player();
    const first = await ana.complete();
    const me = await ana.me();
    expect(me.achievements).toEqual(['first-quest']);
    expect(me.coins).toBe(first.user.coins);
    expect(me.coins).toBe(first.reward.coins + 20);

    await ana.complete();
    expect((await ana.me()).achievements).toEqual(['first-quest']);
    expect(await ledger(ana.id)).toEqual([expect.objectContaining({ delta: 20, refId: 'first-quest' })]);
  });

  it('arată progresul fiecărei realizări', async () => {
    const ana = await player();
    for (let i = 0; i < 3; i++) await ana.complete();
    const list = await ana.list();
    expect(list).toHaveLength(10);
    expect(list.find((a) => a.code === 'first-quest')).toMatchObject({ progress: 1, goal: 1, earnedAt: expect.any(String) });
    expect(list.find((a) => a.code === 'punctual')).toMatchObject({ progress: 3, goal: 10, earnedAt: null });
    expect(list.find((a) => a.code === 'level-5')).toMatchObject({ progress: 1, earnedAt: null });
  });

  it('10 misiuni la timp dau „Punctual”', async () => {
    const ana = await player();
    for (let i = 0; i < 10; i++) await ana.complete();
    expect((await ana.me()).achievements).toEqual(expect.arrayContaining(['first-quest', 'punctual']));
  });

  it('prima achiziție dă „Cumpărător”', async () => {
    const ana = await player();
    await ctx.prisma.user.update({ where: { id: ana.id }, data: { coins: 100 } });
    await ctx.prisma.rewardLedger.create({
      data: { userId: ana.id, kind: 'COINS', delta: 100, reason: 'TEST_SEED', refType: 'TEST', refId: ana.id },
    });
    const res = await ana.post('/shop/purchase', { itemId: 'badge-quill' }).expect(200);
    expect(res.body.user).toMatchObject({ achievements: ['shopper'], coins: 100 - 50 + 20 });
  });

  it('7 zile curate la rând dau „Săptămână curată”; o zi ratată resetează numărătoarea', async () => {
    const ana = await player();
    const rollover = ctx.app.get(RolloverService);
    await rollover.run(ctx.clock.now());
    for (let day = 0; day < 7; day++) {
      ctx.clock.set(new Date(Date.parse('2026-12-15T10:00:00.000Z') + day * 24 * HOUR).toISOString());
      await ana.complete();
      ctx.clock.set(new Date(Date.parse('2026-12-16T03:00:00.000Z') + day * 24 * HOUR).toISOString());
      await rollover.run(ctx.clock.now());
    }
    const me = await ana.me();
    expect(me.achievements).toEqual(expect.arrayContaining(['clean-week', 'streak-7']));
    expect((await ctx.prisma.user.findUniqueOrThrow({ where: { id: ana.id } })).cleanDayRun).toBe(7);

    // O zi fără nicio finalizare nu e curată: numărătoarea revine la zero.
    ctx.clock.set('2026-12-23T03:00:00.000Z');
    await rollover.run(ctx.clock.now());
    expect((await ctx.prisma.user.findUniqueOrThrow({ where: { id: ana.id } })).cleanDayRun).toBe(0);
  });

  it('lista acordă și progresul făcut înainte (recuperare), o singură dată', async () => {
    const ana = await player();
    await ctx.prisma.user.update({ where: { id: ana.id }, data: { level: 5, xpTotal: 25 * 4 * 7 } });
    const list = await ana.list();
    expect(list.find((a) => a.code === 'level-5')?.earnedAt).not.toBeNull();
    await ana.list();
    expect(await ledger(ana.id)).toEqual([expect.objectContaining({ refId: 'level-5', delta: 20 })]);
  });

  it('realizările apar în exportul de date', async () => {
    const ana = await player();
    await ana.complete();
    const res = await ana.get('/me/export').expect(200);
    expect(res.body.achievements).toEqual([expect.objectContaining({ code: 'first-quest' })]);
  });
});
