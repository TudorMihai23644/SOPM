import {
  HERO_MOOD_A11Y_LABELS,
  HERO_MOOD_LABELS,
  heroSvg,
  shopItem,
  type Appearance,
  type Equipped,
  type HeroMood,
} from '@deadlinehero/shared';
import { useId, useMemo } from 'react';
import { t } from '../lib/i18n';

/** Ilustrații vectoriale pentru erou și monștri (fără pixel art). */

export { moodForHp, type HeroMood } from '@deadlinehero/shared';

/** Portretul eroului: aspectul ales (gen, piele, păr, ochi) și obiectele echipate din magazin. */
export function HeroPortrait({
  mood,
  size = 96,
  equipped,
  appearance,
  caption = true,
}: {
  mood: HeroMood;
  size?: number;
  equipped?: Partial<Equipped>;
  appearance?: Partial<Appearance>;
  caption?: boolean;
}) {
  const id = useId();
  const svg = useMemo(
    () => heroSvg({ mood, size, equipped, appearance, idPrefix: `p${id}` }),
    [mood, size, equipped, appearance, id],
  );
  const label = t(HERO_MOOD_A11Y_LABELS[`${appearance?.gender ?? 'male'}-${mood}`]);
  const worn = [equipped?.head, equipped?.body, equipped?.accessory, equipped?.background]
    .map((itemId) => (itemId ? t(shopItem(itemId)?.name) : null))
    .filter(Boolean);

  return (
    <figure className="flex flex-col items-center gap-1">
      {/* SVG-ul e construit doar din tabelele fixe din pachetul comun, nu din text introdus de utilizator. */}
      <div
        role="img"
        aria-label={worn.length ? t('{0}, cu {1}', label, worn.join(', ')) : label}
        style={{ width: size, height: size }}
        dangerouslySetInnerHTML={{ __html: svg }}
      />
      {caption && (
        <figcaption className={`font-display text-xs font-bold tracking-wider uppercase ${mood === 'fallen' ? 'text-blood' : 'text-muted'}`}>
          {t(HERO_MOOD_LABELS[mood])}
        </figcaption>
      )}
    </figure>
  );
}

/** Craniul unei misiuni ratate; cu coarne și ochi de jar pentru un Boss. */
export function MonsterIcon({ boss = false, size = 56 }: { boss?: boolean; size?: number }) {
  const id = useId();
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} role="img" aria-label={boss ? 'Demon' : 'Craniu'}>
      <defs>
        <radialGradient id={`${id}-bone`} cx="45%" cy="35%" r="70%">
          <stop offset="0%" stopColor={boss ? '#b8434a' : '#efe6d2'} />
          <stop offset="70%" stopColor={boss ? '#6e141a' : '#b9ab8e'} />
          <stop offset="100%" stopColor={boss ? '#2a0608' : '#5e5340'} />
        </radialGradient>
        <filter id={`${id}-glow`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="1.6" />
        </filter>
      </defs>
      {boss && (
        <g fill="#2a2018" stroke="#d9ab4a" strokeWidth="0.8">
          <path d="M17 22C9 16 8 8 12 3c1 7 5 11 11 13z" />
          <path d="M47 22c8-6 9-14 5-19-1 7-5 11-11 13z" />
        </g>
      )}
      <path
        d="M32 10c12 0 21 8 21 20 0 7-3 11-7 13v7c0 2-2 4-4 4H22c-2 0-4-2-4-4v-7c-4-2-7-6-7-13 0-12 9-20 21-20z"
        fill={`url(#${id}-bone)`}
        stroke="#1e1b17"
        strokeWidth="1.2"
      />
      <g fill="#0b0907">
        <path d="M19 31c0-4 3-6 6-6s6 3 5 7-4 5-7 5-4-3-4-6z" />
        <path d="M45 31c0-4-3-6-6-6s-6 3-5 7 4 5 7 5 4-3 4-6z" />
        <path d="M32 37l-3 6h6z" />
      </g>
      <g fill={boss ? '#ff8a2a' : '#d0323b'}>
        <circle cx="25" cy="31.5" r="2.6" filter={`url(#${id}-glow)`} />
        <circle cx="39" cy="31.5" r="2.6" filter={`url(#${id}-glow)`} />
        <circle cx="25" cy="31.5" r="1.2" />
        <circle cx="39" cy="31.5" r="1.2" />
      </g>
      <g stroke="#1e1b17" strokeWidth="1">
        {[24, 28, 32, 36, 40].map((x) => (
          <path key={x} d={`M${x} 47v6`} />
        ))}
      </g>
    </svg>
  );
}
