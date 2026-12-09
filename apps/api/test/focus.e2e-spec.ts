import { FocusService } from '../src/focus/focus.service';
import { createTestApp, HOUR, MINUTE, signUp, type TestContext } from './helpers';

describe('Modul Focus (e2e)', () => {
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
    const task = async (difficulty = 'HARD') =>
      (
        await client
          .post('/tasks', { title: 'Raport', deadlineAt: new Date(ctx.clock.now().getTime() + 6 * HOUR).toISOString(), difficulty })
          .expect(201)
      ).body;
    const start = async (body: object = {}) => (await client.post('/focus/start', body).expect(201)).body;
    const finish = async (id: string) => (await client.post(`/focus/${id}/finish`).expect(200)).body;
    return { ...client, task, start, finish };
  }

  it('o sesiune de 25 de minute pe o activitate grea dă 15 XP la final', async () => {
    const ana = await player();
    const t = await ana.task('HARD');
    const started = await ana.start({ taskId: t.id });
    expect(started.session).toMatchObject({ status: 'RUNNING', plannedSeconds: 1500, taskTitle: 'Raport', difficulty: 'HARD' });
    expect(started.summary.running.id).toBe(started.session.id);

    ctx.clock.advance(25 * MINUTE);
    const done = await ana.finish(started.session.id);
    expect(done.session).toMatchObject({ status: 'COMPLETED', rewardXp: 15 });
    expect(done.user.xpTotal).toBe(15);
    expect(done.summary).toMatchObject({ running: null, completedToday: 1, rewardedToday: 1, completedTotal: 1, breakMinutes: 5 });
  });

  it('serverul verifică durata: sub 95% sesiunea e întreruptă, fără XP și fără penalizare', async () => {
    const ana = await player();
    const t = await ana.task('MEDIUM');
    const { session } = await ana.start({ taskId: t.id, minutes: 20 });
    ctx.clock.advance(18 * MINUTE + 59_000); // 1139 s < 95% din 1200 s
    const res = await ana.finish(session.id);
    expect(res.session).toMatchObject({ status: 'INTERRUPTED', rewardXp: 0 });
    expect(res.user).toMatchObject({ xpTotal: 0, hp: 100 });
    expect((await ana.post(`/focus/${session.id}/finish`).expect(409)).body.code).toBe('FOCUS_NOT_RUNNING');
  });

  it('fără activitate nu dă XP, dar sesiunea contează', async () => {
    const ana = await player();
    const { session } = await ana.start({ minutes: 15 });
    ctx.clock.advance(15 * MINUTE);
    const res = await ana.finish(session.id);
    expect(res.session).toMatchObject({ status: 'COMPLETED', rewardXp: 0, taskId: null });
    expect(res.summary.completedTotal).toBe(1);
  });

  it('cel mult 4 sesiuni recompensate pe zi; pauza lungă după a 4-a', async () => {
    const ana = await player();
    const t = await ana.task('EASY');
    const rewards: number[] = [];
    let last;
    for (let i = 0; i < 5; i++) {
      const { session } = await ana.start({ taskId: t.id, minutes: 15 });
      ctx.clock.advance(15 * MINUTE);
      last = await ana.finish(session.id);
      rewards.push(last.session.rewardXp);
      if (i === 3) expect(last.summary.breakMinutes).toBe(15);
    }
    expect(rewards).toEqual([5, 5, 5, 5, 0]);
    expect(last.user.xpTotal).toBe(20);
  });

  it('o sesiune nouă o întrerupe pe cea rămasă deschisă; întreruperea manuală', async () => {
    const ana = await player();
    const first = await ana.start();
    ctx.clock.advance(MINUTE);
    const second = await ana.start();
    const history = (await ana.get('/focus/history').expect(200)).body;
    expect(history.recent.map((s: { status: string }) => s.status)).toEqual(['RUNNING', 'INTERRUPTED']);
    expect(history.recent[1].id).toBe(first.session.id);
    const res = await ana.post(`/focus/${second.session.id}/interrupt`).expect(200);
    expect(res.body.session.status).toBe('INTERRUPTED');
  });

  it('validează durata și activitatea', async () => {
    const ana = await player();
    await ana.post('/focus/start', { minutes: 10 }).expect(400);
    await ana.post('/focus/start', { minutes: 60 }).expect(400);
    await ana.post('/focus/start', { taskId: '00000000-0000-4000-8000-000000000000' }).expect(404);
    const t = await ana.task();
    ctx.clock.advance(2 * MINUTE);
    await ana.post(`/tasks/${t.id}/complete`).expect(200);
    expect((await ana.post('/focus/start', { taskId: t.id }).expect(409)).body.code).toBe('TASK_NOT_ACTIVE');

    const bob = await player();
    await bob.post('/focus/start', { taskId: t.id }).expect(404);
    await bob.post(`/focus/${(await ana.start()).session.id}/finish`).expect(404);
  });

  it('focus-cleanup întrerupe sesiunile uitate după durata + 5 minute', async () => {
    const ana = await player();
    const { session } = await ana.start({ minutes: 25 });
    const focus = ctx.app.get(FocusService);
    ctx.clock.advance(29 * MINUTE);
    expect(await focus.cleanup(ctx.clock.now())).toBe(0);
    ctx.clock.advance(2 * MINUTE);
    expect(await focus.cleanup(ctx.clock.now())).toBe(1);
    expect((await ana.post(`/focus/${session.id}/finish`).expect(409)).body.code).toBe('FOCUS_NOT_RUNNING');
  });

  it('10 sesiuni complete dau „Vânător de monștri”', async () => {
    const ana = await player();
    for (let i = 0; i < 10; i++) {
      const { session } = await ana.start({ minutes: 15 });
      ctx.clock.advance(15 * MINUTE);
      await ana.finish(session.id);
    }
    expect((await ana.get('/me').expect(200)).body.achievements).toContain('monster-hunter');
    const exported = (await ana.get('/me/export').expect(200)).body;
    expect(exported.focusSessions).toHaveLength(10);
  });
});
