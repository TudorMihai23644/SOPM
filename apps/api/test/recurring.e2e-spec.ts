import { OverdueService } from '../src/tasks/overdue.service';
import { createTestApp, MINUTE, signUp, type TestContext } from './helpers';

describe('Activități recurente și subtask-uri (e2e)', () => {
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

  // Termen azi la 18:30 ora României.
  const DEADLINE = '2026-12-16T16:30:00.000Z';
  type Task = { id: string; status: string; deadlineAt: string; recurrence: string | null; subtasks: { id: string; title: string; done: boolean }[] };

  async function player() {
    const client = await signUp(ctx.server);
    const active = async () =>
      (await client.get('/tasks?status=UPCOMING,OVERDUE&sort=deadline').expect(200)).body.items as Task[];
    return { ...client, active };
  }

  it('creează o activitate cu repetare și pași', async () => {
    const ana = await player();
    const res = await ana
      .post('/tasks', { title: 'Sală', deadlineAt: DEADLINE, difficulty: 'EASY', recurrence: 'DAILY', subtasks: ['Încălzire', 'Forță'] })
      .expect(201);
    expect(res.body).toMatchObject({
      recurrence: 'DAILY',
      subtasks: [
        { title: 'Încălzire', done: false },
        { title: 'Forță', done: false },
      ],
    });
  });

  it('finalizarea creează următoarea apariție, la aceeași oră, cu pașii debifați, o singură dată', async () => {
    const ana = await player();
    const task = (
      await ana.post('/tasks', { title: 'Sală', deadlineAt: DEADLINE, difficulty: 'EASY', recurrence: 'DAILY', subtasks: ['Încălzire'] }).expect(201)
    ).body as Task;
    await ana.patch(`/tasks/${task.id}/subtasks/${task.subtasks[0].id}`, { done: true }).expect(200);
    ctx.clock.advance(5 * MINUTE);
    await ana.post(`/tasks/${task.id}/complete`).expect(200);

    const next = await ana.active();
    expect(next).toHaveLength(1);
    expect(next[0]).toMatchObject({ deadlineAt: '2026-12-17T16:30:00.000Z', recurrence: 'DAILY', subtasks: [{ title: 'Încălzire', done: false }] });

    // Undo + refinalizare nu creează o a treia apariție.
    await ana.post(`/tasks/${task.id}/undo`).expect(200);
    await ana.post(`/tasks/${task.id}/complete`).expect(200);
    expect(await ana.active()).toHaveLength(1);
    const history = (await ana.get('/history?limit=50').expect(200)).body.items;
    expect(history.filter((h: { event: string }) => h.event === 'CREATED')).toHaveLength(2);
  });

  it('o apariție ratată creează și ea următoarea (prin job), sărind peste zilele trecute', async () => {
    const ana = await player();
    await ana.post('/tasks', { title: 'Raport', deadlineAt: DEADLINE, difficulty: 'MEDIUM', recurrence: 'WEEKDAYS' }).expect(201);
    ctx.clock.set('2026-12-19T09:00:00.000Z'); // sâmbătă
    await ctx.app.get(OverdueService).markAllOverdue();
    const tasks = await ana.active();
    expect(tasks.map((t) => [t.status, t.deadlineAt])).toEqual([
      ['OVERDUE', DEADLINE],
      ['UPCOMING', '2026-12-21T16:30:00.000Z'], // luni
    ]);
  });

  it('abandonarea nu oprește seria; editarea cu recurrence: null o oprește', async () => {
    const ana = await player();
    const t = (await ana.post('/tasks', { title: 'Citit', deadlineAt: DEADLINE, difficulty: 'EASY', recurrence: 'WEEKLY' }).expect(201)).body;
    await ana.post(`/tasks/${t.id}/cancel`).expect(200);
    const [next] = await ana.active();
    expect(next.deadlineAt).toBe('2026-12-23T16:30:00.000Z');

    const stopped = await ana.patch(`/tasks/${next.id}`, { recurrence: null }).expect(200);
    expect(stopped.body.recurrence).toBeNull();
    ctx.clock.advance(5 * MINUTE);
    await ana.post(`/tasks/${next.id}/complete`).expect(200);
    expect(await ana.active()).toHaveLength(0);
  });

  it('pașii: adăugare, bifare, redenumire, ștergere; doar pe activități active și ale tale', async () => {
    const ana = await player();
    const t = (await ana.post('/tasks', { title: 'Proiect', deadlineAt: DEADLINE, difficulty: 'HARD' }).expect(201)).body as Task;
    let res = await ana.post(`/tasks/${t.id}/subtasks`, { title: 'Schiță' }).expect(201);
    res = await ana.post(`/tasks/${t.id}/subtasks`, { title: 'Ciornă' }).expect(201);
    const [a, b] = res.body.subtasks;
    res = await ana.patch(`/tasks/${t.id}/subtasks/${a.id}`, { done: true, title: 'Schiță finală' }).expect(200);
    expect(res.body.subtasks).toEqual([
      { id: a.id, title: 'Schiță finală', done: true },
      { id: b.id, title: 'Ciornă', done: false },
    ]);
    res = await ana.delete(`/tasks/${t.id}/subtasks/${b.id}`).expect(200);
    expect(res.body.subtasks).toHaveLength(1);

    // Bifarea unui pas nu aduce XP.
    expect((await ana.get('/me').expect(200)).body.xpTotal).toBe(0);

    await ana.post(`/tasks/${t.id}/subtasks`, { title: '' }).expect(400);
    await ana.patch(`/tasks/${t.id}/subtasks/${b.id}`, { done: true }).expect(404);

    const bob = await player();
    await bob.post(`/tasks/${t.id}/subtasks`, { title: 'Intrus' }).expect(404);

    ctx.clock.advance(5 * MINUTE);
    await ana.post(`/tasks/${t.id}/complete`).expect(200);
    expect((await ana.post(`/tasks/${t.id}/subtasks`, { title: 'Târziu' }).expect(409)).body.code).toBe('TASK_NOT_ACTIVE');
  });

  it('cel mult 20 de pași', async () => {
    const ana = await player();
    const subtasks = Array.from({ length: 20 }, (_, i) => `Pas ${i + 1}`);
    const t = (await ana.post('/tasks', { title: 'Lung', deadlineAt: DEADLINE, difficulty: 'EASY', subtasks }).expect(201)).body;
    expect((await ana.post(`/tasks/${t.id}/subtasks`, { title: 'Al 21-lea' }).expect(409)).body.code).toBe('TOO_MANY_SUBTASKS');
  });

  it('exportul include pașii', async () => {
    const ana = await player();
    await ana.post('/tasks', { title: 'X', deadlineAt: DEADLINE, difficulty: 'EASY', subtasks: ['Unu'] }).expect(201);
    const res = await ana.get('/me/export').expect(200);
    expect(res.body.tasks[0].subtasks).toEqual([expect.objectContaining({ title: 'Unu', done: false })]);
  });
});
