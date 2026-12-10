import { z } from 'zod';
import type { Equipped } from './shop';

/** Aspectul eroului (personalizarea personajului): ales la înregistrare și schimbat din profil. */

export const GENDERS = ['male', 'female'] as const;
export type Gender = (typeof GENDERS)[number];
export const GENDER_LABELS: Record<Gender, string> = { male: 'Masculin', female: 'Feminin' };

export const SKIN_TONES = {
  porcelain: '#f8dcc8',
  fair: '#eec1a0',
  tan: '#d9a274',
  olive: '#b98458',
  brown: '#8d5a3b',
  deep: '#5c3a26',
} as const;
export type SkinTone = keyof typeof SKIN_TONES;
export const SKIN_TONE_LABELS: Record<SkinTone, string> = {
  porcelain: 'Porțelan',
  fair: 'Deschisă',
  tan: 'Bronzată',
  olive: 'Măslinie',
  brown: 'Brună',
  deep: 'Închisă',
};

export const HAIR_STYLES = ['short', 'long', 'ponytail', 'mohawk', 'bald'] as const;
export type HairStyle = (typeof HAIR_STYLES)[number];
export const HAIR_STYLE_LABELS: Record<HairStyle, string> = {
  short: 'Scurt',
  long: 'Lung',
  ponytail: 'Coadă',
  mohawk: 'Creastă',
  bald: 'Chel',
};

export const HAIR_COLORS = {
  black: '#1f1a18',
  brown: '#5a3a22',
  blonde: '#d9b46a',
  red: '#b4471f',
  silver: '#cfcbc4',
  blue: '#3a5fa8',
} as const;
export type HairColor = keyof typeof HAIR_COLORS;
export const HAIR_COLOR_LABELS: Record<HairColor, string> = {
  black: 'Negru',
  brown: 'Castaniu',
  blonde: 'Blond',
  red: 'Roșcat',
  silver: 'Argintiu',
  blue: 'Albastru',
};

export const EYE_COLORS = {
  brown: '#5a3a1e',
  blue: '#3d7cc9',
  green: '#4c8a3c',
  grey: '#7d8790',
  amber: '#c98a1e',
} as const;
export type EyeColor = keyof typeof EYE_COLORS;
export const EYE_COLOR_LABELS: Record<EyeColor, string> = {
  brown: 'Căprui',
  blue: 'Albaștri',
  green: 'Verzi',
  grey: 'Gri',
  amber: 'Chihlimbar',
};

export const FACIAL_HAIR = ['none', 'stubble', 'beard'] as const;
export type FacialHair = (typeof FACIAL_HAIR)[number];
export const FACIAL_HAIR_LABELS: Record<FacialHair, string> = { none: 'Fără', stubble: 'Țepi', beard: 'Barbă' };

function keysOf<T extends Record<string, string>>(record: T) {
  return Object.keys(record) as [keyof T & string, ...(keyof T & string)[]];
}

function choice<T extends readonly [string, ...string[]]>(values: T) {
  return z.enum(values, { error: 'Opțiune de aspect necunoscută' });
}

export const appearanceSchema = z.strictObject(
  {
    gender: choice(GENDERS),
    skin: choice(keysOf(SKIN_TONES)),
    hairStyle: choice(HAIR_STYLES),
    hairColor: choice(keysOf(HAIR_COLORS)),
    eyeColor: choice(keysOf(EYE_COLORS)),
    facialHair: choice(FACIAL_HAIR),
  },
  { error: 'Opțiune de aspect necunoscută' },
);
export type Appearance = z.output<typeof appearanceSchema>;

export const DEFAULT_APPEARANCE: Appearance = {
  gender: 'male',
  skin: 'fair',
  hairStyle: 'short',
  hairColor: 'brown',
  eyeColor: 'brown',
  facialHair: 'none',
};

/** Aspectul salvat în baza de date; valorile lipsă sau necunoscute primesc implicitul. */
export function parseAppearance(value: unknown): Appearance {
  const stored = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  const result = { ...DEFAULT_APPEARANCE };
  for (const key of Object.keys(DEFAULT_APPEARANCE) as (keyof Appearance)[]) {
    const field = appearanceSchema.shape[key].safeParse(stored[key]);
    if (field.success) (result as Record<string, string>)[key] = field.data;
  }
  return result;
}

export const APPEARANCE_FIELD_LABELS: Record<keyof Appearance, string> = {
  gender: 'Gen',
  skin: 'Culoarea pielii',
  hairStyle: 'Coafură',
  hairColor: 'Culoarea părului',
  eyeColor: 'Culoarea ochilor',
  facialHair: 'Barbă',
};

export interface AppearanceOption {
  value: string;
  /** Textul românesc, de tradus cu t(). */
  label: string;
  /** Mostra de culoare, pentru piele, păr și ochi. */
  color?: string;
}

export interface AppearanceField {
  key: keyof Appearance;
  label: string;
  options: AppearanceOption[];
}

const fromList = (values: readonly string[], labels: Record<string, string>) => values.map((value) => ({ value, label: labels[value] }));
const fromColors = (colors: Record<string, string>, labels: Record<string, string>) =>
  Object.entries(colors).map(([value, color]) => ({ value, label: labels[value], color }));

/** Câmpurile editorului de personaj, în ordinea afișării; barba apare doar la erou. */
export function appearanceFields(look: Pick<Appearance, 'gender'>): AppearanceField[] {
  const fields: AppearanceField[] = [
    { key: 'gender', label: APPEARANCE_FIELD_LABELS.gender, options: fromList(GENDERS, GENDER_LABELS) },
    { key: 'skin', label: APPEARANCE_FIELD_LABELS.skin, options: fromColors(SKIN_TONES, SKIN_TONE_LABELS) },
    { key: 'hairStyle', label: APPEARANCE_FIELD_LABELS.hairStyle, options: fromList(HAIR_STYLES, HAIR_STYLE_LABELS) },
    { key: 'hairColor', label: APPEARANCE_FIELD_LABELS.hairColor, options: fromColors(HAIR_COLORS, HAIR_COLOR_LABELS) },
    { key: 'eyeColor', label: APPEARANCE_FIELD_LABELS.eyeColor, options: fromColors(EYE_COLORS, EYE_COLOR_LABELS) },
  ];
  if (look.gender === 'male') fields.push({ key: 'facialHair', label: APPEARANCE_FIELD_LABELS.facialHair, options: fromList(FACIAL_HAIR, FACIAL_HAIR_LABELS) });
  return fields;
}

/** Schimbă o opțiune; la trecerea pe eroină barba dispare, iar coafura implicită devine lungă. */
export function withAppearance(look: Appearance, key: keyof Appearance, value: string): Appearance {
  const next = parseAppearance({ ...look, [key]: value });
  if (key === 'gender' && value === 'female') {
    next.facialHair = 'none';
    if (look.hairStyle === 'short') next.hairStyle = 'long';
  }
  return next;
}

/** Un personaj la întâmplare (butonul „Zaruri”). */
export function randomAppearance(random: () => number = Math.random): Appearance {
  const pick = <T>(values: readonly T[]) => values[Math.floor(random() * values.length) % values.length];
  const gender = pick(GENDERS);
  return {
    gender,
    skin: pick(Object.keys(SKIN_TONES) as SkinTone[]),
    hairStyle: pick(HAIR_STYLES),
    hairColor: pick(Object.keys(HAIR_COLORS) as HairColor[]),
    eyeColor: pick(Object.keys(EYE_COLORS) as EyeColor[]),
    facialHair: gender === 'male' ? pick(FACIAL_HAIR) : 'none',
  };
}

// ---------------------------------------------------------------------------------------------
// Portretul eroului, desenat o singură dată aici și afișat la fel pe web (SVG) și pe mobil (SvgXml).

export type HeroMood = 'vigorous' | 'steady' | 'wounded' | 'fallen';

/** Starea eroului după viață, ca în Specificații: energic, obișnuit, obosit, căzut. */
export function moodForHp(hp: number): HeroMood {
  if (hp <= 0) return 'fallen';
  if (hp < 30) return 'wounded';
  if (hp < 70) return 'steady';
  return 'vigorous';
}

/** Etichetele de stare; cheia `label` are câte o formă pentru erou și eroină. */
export const HERO_MOOD_LABELS: Record<HeroMood, string> = {
  vigorous: 'Plin de vigoare',
  steady: 'În formă',
  wounded: 'Rănit',
  fallen: 'Căzut',
};
export const HERO_MOOD_A11Y_LABELS: Record<`${Gender}-${HeroMood}`, string> = {
  'male-vigorous': 'Eroul tău e plin de vigoare',
  'male-steady': 'Eroul tău e în formă',
  'male-wounded': 'Eroul tău e rănit',
  'male-fallen': 'Eroul tău a căzut',
  'female-vigorous': 'Eroina ta e plină de vigoare',
  'female-steady': 'Eroina ta e în formă',
  'female-wounded': 'Eroina ta e rănită',
  'female-fallen': 'Eroina ta a căzut',
};

const BACKGROUNDS: Record<string, [string, string]> = {
  'bg-moon': ['#6e1a1e', '#120405'],
  'bg-castle': ['#1d2a44', '#05070d'],
};

/** Întunecă (factor < 1) sau luminează (factor > 1) o culoare #rrggbb. */
function shade(hex: string, factor: number): string {
  const n = parseInt(hex.slice(1), 16);
  const channel = (c: number) => Math.max(0, Math.min(255, Math.round(factor < 1 ? c * factor : c + (255 - c) * (factor - 1))));
  return `#${[n >> 16, (n >> 8) & 255, n & 255].map((c) => channel(c).toString(16).padStart(2, '0')).join('')}`;
}

export interface HeroSvgOptions {
  appearance?: Partial<Appearance>;
  equipped?: Partial<Equipped>;
  mood?: HeroMood;
  /** Prefix unic pentru id-urile gradientelor, ca mai multe portrete să poată sta pe aceeași pagină. */
  idPrefix?: string;
  size?: number;
}

/**
 * Portretul ca text SVG (viewBox 64×64). Toate valorile interpolate vin din tabelele de mai sus,
 * nu din textul utilizatorului, deci rezultatul se poate insera fără escapare.
 */
export function heroSvg({ appearance, equipped, mood = 'vigorous', idPrefix = 'hero', size = 96 }: HeroSvgOptions): string {
  const look = parseAppearance(appearance);
  const id = idPrefix.replace(/[^A-Za-z0-9_-]/g, '');
  const female = look.gender === 'female';
  const skin = SKIN_TONES[look.skin];
  const skinShadow = shade(skin, 0.8);
  const hair = HAIR_COLORS[look.hairColor];
  const hairDark = shade(hair, 0.7);
  const eye = EYE_COLORS[look.eyeColor];
  const fallen = mood === 'fallen';
  const wounded = mood === 'wounded' || fallen;
  const [bgInner, bgOuter] = BACKGROUNDS[equipped?.background ?? ''] ?? ['#3a2c1f', '#0b0907'];
  const gold = equipped?.body === 'body-gold';
  const head = equipped?.head;
  const out: string[] = [];
  const add = (markup: string) => out.push(markup);

  add(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}">`);
  add(`<defs>
<radialGradient id="${id}-bg" cx="50%" cy="40%" r="60%"><stop offset="0%" stop-color="${bgInner}"/><stop offset="100%" stop-color="${bgOuter}"/></radialGradient>
<linearGradient id="${id}-steel" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${gold ? '#fbe3a1' : '#e4e6ea'}"/><stop offset="45%" stop-color="${gold ? '#d9ab4a' : '#9aa1ad'}"/><stop offset="100%" stop-color="${gold ? '#6e4a10' : '#3f444c'}"/></linearGradient>
<clipPath id="${id}-clip"><circle cx="32" cy="32" r="30"/></clipPath>
</defs>`);
  add(`<circle cx="32" cy="32" r="31" fill="url(#${id}-bg)" stroke="#d9ab4a" stroke-width="1.5"/>`);
  add(`<circle cx="32" cy="32" r="28" fill="none" stroke="#4a3a28" stroke-width="1"/>`);

  // Fundalul cumpărat și tot corpul, tăiate în cerc.
  add(`<g clip-path="url(#${id}-clip)">`);
  if (equipped?.background === 'bg-moon') add(`<circle cx="47" cy="15" r="7" fill="#f3d2b0" opacity="0.85"/>`);
  if (equipped?.background === 'bg-castle') {
    add(`<g fill="#0a0f1c" opacity="0.95"><path d="M2 62V44h4v-3h3v3h3v-6h3v-3h3v3h3v24z"/><path d="M62 62V46h-4v-3h-3v3h-3v-8h-3v-3h-3v3h-2v24z"/><circle cx="14" cy="12" r="0.8" fill="#cfd8ea"/><circle cx="50" cy="9" r="0.6" fill="#cfd8ea"/><circle cx="40" cy="16" r="0.5" fill="#cfd8ea"/></g>`);
  }

  add(`<g${fallen ? ' transform="rotate(-14 32 40) translate(0 3)" opacity="0.8"' : ''}>`);
  if (equipped?.body === 'body-cape') {
    add(`<path d="M4 66c2-12 10-18 28-18s26 6 28 18z" fill="#5b1a6b" stroke="#d9ab4a" stroke-width="0.8"/>`);
  }
  // Părul lung și coada stau în spatele capului.
  if (look.hairStyle === 'long') {
    add(`<path d="M18.5 30c0-11 6-17 13.5-17s13.5 6 13.5 17v16c-3.5 2.5-7.5 2.5-10 0V34h-7v12c-2.5 2.5-6.5 2.5-10 0z" fill="${hair}"/>`);
  }
  if (look.hairStyle === 'ponytail') {
    add(`<path d="M41 21c7 1 10 8 8 18-1 5-4 7-6 5 2-7 1-14-4-18z" fill="${hair}" stroke="${hairDark}" stroke-width="0.5"/>`);
    add(`<rect x="40.5" y="20" width="3" height="3.5" rx="1" fill="#d0323b" transform="rotate(30 42 21.75)"/>`);
  }
  // Armura de umeri și gâtul.
  add(`<rect x="28" y="41" width="8" height="9" fill="${skinShadow}"/>`);
  add(`<path d="M8 66c1-10 8-15 17-16h14c9 1 16 6 17 16z" fill="url(#${id}-steel)" stroke="#1e1b17" stroke-width="1"/>`);
  add(`<path d="M23 50c2.5 3 5.5 4.5 9 4.5s6.5-1.5 9-4.5" fill="none" stroke="#1e1b17" stroke-width="1"/>`);
  add(`<g fill="#1e1b17"><circle cx="16" cy="56" r="0.8"/><circle cx="48" cy="56" r="0.8"/></g>`);
  // Urechile și fața.
  add(`<g fill="${skin}" stroke="${skinShadow}" stroke-width="0.6"><ellipse cx="21" cy="32" rx="1.9" ry="3"/><ellipse cx="43" cy="32" rx="1.9" ry="3"/></g>`);
  add(
    female
      ? `<path d="M21.5 29c0-8 4.8-13 10.5-13s10.5 5 10.5 13v3c0 6.5-4.5 11.5-10.5 13-6-1.5-10.5-6.5-10.5-13z" fill="${skin}" stroke="${skinShadow}" stroke-width="0.7"/>`
      : `<path d="M21 29c0-8 5-13 11-13s11 5 11 13v3c0 7-4.5 12.5-11 13-6.5-.5-11-6-11-13z" fill="${skin}" stroke="${skinShadow}" stroke-width="0.7"/>`,
  );
  // Barba, doar la erou (eroina nu are opțiunea).
  if (!female && look.facialHair === 'beard') {
    add(`<path d="M21.5 33c.5 7 4.5 12.5 10.5 12.5s10-5.5 10.5-12.5c-1.5 3-3 4-5 4.5-1.5-1.5-3.5-2-5.5-2s-4 .5-5.5 2c-2-.5-3.5-1.5-5-4.5z" fill="${hair}"/>`);
  }
  if (!female && look.facialHair === 'stubble') {
    add(`<path d="M22.5 35c1 5.5 4.5 9.5 9.5 9.5s8.5-4 9.5-9.5c-2 3-4 4-6 4.2-1-.8-2.2-1.2-3.5-1.2s-2.5.4-3.5 1.2c-2-.2-4-1.2-6-4.2z" fill="${hair}" opacity="0.35"/>`);
  }
  // Ochii (după stare), sprâncenele, nasul și gura.
  if (fallen) {
    add(`<g stroke="#2a1d16" stroke-width="1.1" stroke-linecap="round"><path d="M25.5 30.5l3 3M28.5 30.5l-3 3M35.5 30.5l3 3M38.5 30.5l-3 3"/></g>`);
  } else {
    add(`<g><ellipse cx="27" cy="32" rx="2.3" ry="1.6" fill="#f6f1e8"/><ellipse cx="37" cy="32" rx="2.3" ry="1.6" fill="#f6f1e8"/>`);
    add(`<circle cx="27" cy="32" r="1.2" fill="${eye}"/><circle cx="37" cy="32" r="1.2" fill="${eye}"/>`);
    add(`<circle cx="27" cy="32" r="0.5" fill="#0b0907"/><circle cx="37" cy="32" r="0.5" fill="#0b0907"/>`);
    add(`<circle cx="27.4" cy="31.6" r="0.3" fill="#fff"/><circle cx="37.4" cy="31.6" r="0.3" fill="#fff"/></g>`);
    // Pleoapele grele când e rănit.
    if (wounded) add(`<g fill="${skin}"><path d="M24.5 30.3h5v1.9h-5z"/><path d="M34.5 30.3h5v1.9h-5z"/></g>`);
    if (female) add(`<g stroke="#1e1712" stroke-width="0.6" stroke-linecap="round"><path d="M24.8 31.3l-1-.6M24.9 30.7l-.7-.9M39.2 31.3l1-.6M39.1 30.7l.7-.9"/></g>`);
  }
  const brows: Record<HeroMood, string> = {
    vigorous: 'M24.5 28.2q2.5-1.6 5 -.2M34.5 28q2.5-1.4 5 .2',
    steady: 'M24.5 28.6h5M34.5 28.6h5',
    wounded: 'M24.5 28.4l5 1M34.5 29.4l5-1',
    fallen: 'M24.5 28.8l5 .6M34.5 29.4l5-.6',
  };
  add(`<path d="${brows[mood]}" fill="none" stroke="${hairDark}" stroke-width="${female ? 0.8 : 1.2}" stroke-linecap="round"/>`);
  add(`<path d="M32 33.5v3.2l-1.3.6" fill="none" stroke="${skinShadow}" stroke-width="0.8" stroke-linecap="round"/>`);
  const mouths: Record<HeroMood, string> = {
    vigorous: 'M28.5 39.5q3.5 3 7 0',
    steady: 'M29.5 40.2h5',
    wounded: 'M29 41.3q3-2.2 6 0',
    fallen: 'M30 40.8q2-1.6 4 0',
  };
  add(`<path d="${mouths[mood]}" fill="none" stroke="${female ? '#a8424b' : shade(skin, 0.55)}" stroke-width="${female ? 1.1 : 0.9}" stroke-linecap="round"/>`);
  if (mood === 'vigorous') add(`<g fill="#e5525a" opacity="0.22"><circle cx="25" cy="36" r="2"/><circle cx="39" cy="36" r="2"/></g>`);
  // Părul din față.
  const fronts: Record<HairStyle, string | null> = {
    short: 'M20.5 29c-1-9 5-15 11.5-15s12.5 6 11.5 15c-1.5-3.5-3.5-5.5-6-6-3.5 1.5-8 2-12.5 1-2 1-3.5 2.5-4.5 5z',
    long: 'M20 31c-1-10 5-17 12-17s13 7 12 17c-1-5-3-7.5-5.5-8.5-4.5 1-9 .2-12-2-3 2-5.3 5.5-6.5 10.5z',
    ponytail: 'M21 28c0-8 4.8-13 11-13s11 5 11 13c-3-3.5-6.8-5.5-11-5.5s-8 2-11 5.5z',
    mohawk: 'M29 23c-1-5 0-10 3-13 3 3 4 8 3 13-2 .6-4 .6-6 0z',
    bald: null,
  };
  const front = fronts[look.hairStyle];
  if (front) add(`<path d="${front}" fill="${hair}" stroke="${hairDark}" stroke-width="0.5"/>`);
  if (look.hairStyle === 'bald' || look.hairStyle === 'mohawk') {
    add(`<ellipse cx="27" cy="20" rx="3" ry="1.4" fill="#fff" opacity="0.18" transform="rotate(-20 27 20)"/>`);
  }
  // Rănile: un bandaj și o zgârietură.
  if (wounded) {
    add(`<rect x="33" y="21" width="10" height="3" rx="1" fill="#efe6d2" stroke="#b9ab8e" stroke-width="0.4" transform="rotate(25 38 22.5)"/>`);
    add(`<path d="M24 37.5l2.5 1.5" stroke="#b02a30" stroke-width="0.7" stroke-linecap="round"/>`);
  }
  // Obiectele de cap din magazin.
  if (head === 'head-horns') {
    add(`<path d="M20.5 24c3-2 7-3 11.5-3s8.5 1 11.5 3v2.6c-3-2-7-3-11.5-3s-8.5 1-11.5 3z" fill="#2a2018" stroke="#d0323b" stroke-width="0.5"/>`);
    add(`<g fill="#1e1712" stroke="#d0323b" stroke-width="0.7"><path d="M22.5 23.5C17 20 15.5 14 17.5 8.5c1 5 3.5 8.5 7.5 10.5z"/><path d="M41.5 23.5c5.5-3.5 7-9.5 5-15-1 5-3.5 8.5-7.5 10.5z"/></g>`);
  }
  if (head === 'head-laurel') {
    const leaves = [
      [19, 26, -60],
      [20.5, 21, -40],
      [24.5, 17, -20],
      [39.5, 17, 20],
      [43.5, 21, 40],
      [45, 26, 60],
    ];
    add(`<g fill="#7fae45" stroke="#3e6115" stroke-width="0.4">`);
    for (const [x, y, r] of leaves) add(`<ellipse cx="${x}" cy="${y}" rx="3.2" ry="1.5" transform="rotate(${r} ${x} ${y})"/>`);
    add(`<circle cx="32" cy="15" r="1.6" fill="#d9ab4a" stroke="none"/></g>`);
  }
  add(`</g></g>`);

  // Accesoriul, în față.
  if (equipped?.accessory === 'acc-shield') {
    add(`<g><path d="M45 43h13v7c0 6-6.5 9-6.5 9S45 56 45 50z" fill="#2b3a5c" stroke="#d9ab4a" stroke-width="1"/><path d="M51.5 46v9M48 50h7" stroke="#8cc7f0" stroke-width="1"/></g>`);
  }
  if (equipped?.accessory === 'acc-sword') {
    add(`<g stroke-linecap="round"><path d="M8 59l11-17" stroke="#ff8a2a" stroke-width="2.6"/><path d="M8 59l11-17" stroke="#ffd27a" stroke-width="1"/><path d="M6 53l7 4" stroke="#d9ab4a" stroke-width="1.6"/></g>`);
  }
  add(`</svg>`);
  return out.join('');
}
