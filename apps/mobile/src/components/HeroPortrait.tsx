import { HERO_MOOD_A11Y_LABELS, heroSvg, type Appearance, type Equipped, type HeroMood } from '@deadlinehero/shared';
import { useId, useMemo } from 'react';
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { t } from '../lib/i18n';

/** Portretul eroului, același desen ca pe web (aspectul ales și obiectele echipate). */
export function HeroPortrait({
  mood,
  size = 64,
  appearance,
  equipped,
}: {
  mood: HeroMood;
  size?: number;
  appearance?: Partial<Appearance>;
  equipped?: Partial<Equipped>;
}) {
  const id = useId();
  const xml = useMemo(() => heroSvg({ mood, size, appearance, equipped, idPrefix: `m${id}` }), [mood, size, appearance, equipped, id]);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={t(HERO_MOOD_A11Y_LABELS[`${appearance?.gender ?? 'male'}-${mood}`])}>
      <SvgXml xml={xml} width={size} height={size} />
    </View>
  );
}
