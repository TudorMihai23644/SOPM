import request from 'supertest';
import { DEFAULT_APPEARANCE } from '@deadlinehero/shared';
import { API, createTestApp, signUp, type TestContext } from './helpers';

describe('Personalizarea personajului (e2e)', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestApp();
  });

  beforeEach(async () => {
    ctx.clock.set('2026-12-15T10:00:00.000Z');
    await ctx.prisma.team.deleteMany();
    await ctx.prisma.user.deleteMany();
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  const heroine = { gender: 'female', skin: 'brown', hairStyle: 'ponytail', hairColor: 'red', eyeColor: 'green', facialHair: 'none' };

  it('un cont nou fără aspect primește aspectul implicit', async () => {
    const ana = await signUp(ctx.server, 'ana_look');
    const me = await ana.get('/me').expect(200);
    expect(me.body.appearance).toEqual(DEFAULT_APPEARANCE);
  });

  it('aspectul ales la înregistrare se salvează și apare în export', async () => {
    const res = await request(ctx.server)
      .post(`${API}/auth/register`)
      .send({ email: 'ioana@example.com', password: 'parola-lunga-1', nickname: 'ioana', appearance: heroine })
      .expect(201);
    expect(res.body.user.appearance).toEqual(heroine);
    const stored = await ctx.prisma.user.findUniqueOrThrow({ where: { email: 'ioana@example.com' } });
    expect(stored.appearance).toEqual(heroine);
  });

  it('PATCH /me schimbă aspectul și respinge opțiunile necunoscute', async () => {
    const ana = await signUp(ctx.server, 'ana_edit');
    const res = await ana.patch('/me', { appearance: heroine }).expect(200);
    expect(res.body.appearance).toEqual(heroine);
    await ana.patch('/me', { appearance: { ...heroine, skin: 'verde' } }).expect(400);
    await ana.patch('/me', { appearance: { ...heroine, hat: 'tricorn' } }).expect(400);
    await ana.patch('/me', { appearance: { gender: 'male' } }).expect(400);
    const exported = await ana.get('/me/export').expect(200);
    expect(exported.body.profile.appearance).toEqual(heroine);
  });

  it('valorile vechi sau stricate din baza de date cad pe implicit, câmp cu câmp', async () => {
    const ana = await signUp(ctx.server, 'ana_old');
    await ctx.prisma.user.update({ where: { email: 'ana_old@example.com' }, data: { appearance: { skin: 'deep', hairColor: 42 } } });
    const me = await ana.get('/me').expect(200);
    expect(me.body.appearance).toEqual({ ...DEFAULT_APPEARANCE, skin: 'deep' });
  });
});
