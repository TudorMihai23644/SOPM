import {
  appearanceFields,
  appearanceSchema,
  DEFAULT_APPEARANCE,
  heroSvg,
  moodForHp,
  parseAppearance,
  randomAppearance,
  SKIN_TONES,
  withAppearance,
} from '../src/appearance';

describe('aspectul personajului', () => {
  it('parseAppearance păstrează valorile bune și înlocuiește restul cu implicitul', () => {
    expect(parseAppearance(null)).toEqual(DEFAULT_APPEARANCE);
    expect(parseAppearance({ skin: 'deep', hairColor: 'mov', extra: 1 })).toEqual({ ...DEFAULT_APPEARANCE, skin: 'deep' });
  });

  it('schema cere toate câmpurile și respinge opțiunile necunoscute', () => {
    expect(appearanceSchema.safeParse(DEFAULT_APPEARANCE).success).toBe(true);
    expect(appearanceSchema.safeParse({ ...DEFAULT_APPEARANCE, eyeColor: 'red' }).success).toBe(false);
    expect(appearanceSchema.safeParse({ gender: 'male' }).success).toBe(false);
  });

  it('trecerea pe eroină scoate barba și lungește părul scurt; barba apare doar la erou', () => {
    const bearded = { ...DEFAULT_APPEARANCE, facialHair: 'beard' as const };
    const heroine = withAppearance(bearded, 'gender', 'female');
    expect(heroine).toMatchObject({ gender: 'female', facialHair: 'none', hairStyle: 'long' });
    expect(appearanceFields(heroine).map((f) => f.key)).not.toContain('facialHair');
    expect(appearanceFields(DEFAULT_APPEARANCE).map((f) => f.key)).toContain('facialHair');
  });

  it('randomAppearance dă mereu un aspect valid', () => {
    for (const r of [0, 0.3, 0.6, 0.999]) expect(appearanceSchema.safeParse(randomAppearance(() => r)).success).toBe(true);
  });

  it('portretul folosește culoarea pielii și un prefix de id curățat', () => {
    const svg = heroSvg({ appearance: { skin: 'deep' }, idPrefix: ':r1:"><script>', mood: moodForHp(10) });
    expect(svg).toContain(SKIN_TONES.deep);
    expect(svg).not.toContain('<script');
    expect(svg).toContain('id="r1script-bg"');
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg.endsWith('</svg>')).toBe(true);
  });
});
