import { achievement, moodForHp, shopItem, type MeDto } from '@deadlinehero/shared';
import { Text, View } from 'react-native';
import { font, radius, space } from '../lib/theme';
import { HeroPortrait } from './HeroPortrait';
import { t } from '../lib/i18n';

/** Starea după HP, ca în specificații (70–100 energic … 0 KO). */
function mood(hp: number): string {
  if (hp >= 70) return t('Energic');
  if (hp >= 30) return t('Obișnuit');
  if (hp > 0) return t('Obosit');
  return 'KO';
}

const WHITE = '#ffffff';
const SOFT = 'rgba(255,255,255,0.72)';

/** Bară albă pe fundalul de vin; valoarea apare și ca text, nu doar prin lungime. */
function Bar({ label, value, max, color = WHITE }: { label: string; value: number; max: number; color?: string }) {
  const percent = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max, now: value, text: t('{0} din {1}', value, max) }}
      style={{ gap: 6 }}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.sm }}>
        <Text numberOfLines={1} style={{ color: SOFT, fontSize: 12, fontWeight: '700', flexShrink: 1 }}>
          {label}
        </Text>
        <Text style={{ color: WHITE, fontSize: 12, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
          {value}/{max}
        </Text>
      </View>
      <View style={{ height: 6, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.18)', overflow: 'hidden' }}>
        <View style={{ width: `${percent}%`, height: '100%', borderRadius: radius.pill, backgroundColor: color }} />
      </View>
    </View>
  );
}

/** Cardul de vin din capul Tablei de misiuni: eroul, aurul, seria și cele trei bare. */
export function Hud({ me }: { me: MeDto }) {
  const badge = me.equipped.badge ? shopItem(me.equipped.badge)?.icon : undefined;
  const trophies = me.achievements.slice(-4).map((code) => achievement(code)?.icon ?? '').join('');
  return (
    <View
      style={{
        backgroundColor: '#6a1228',
        borderColor: 'rgba(255,255,255,0.15)',
        borderWidth: 1,
        borderRadius: 24,
        padding: space.lg,
        gap: space.lg,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <View style={{ borderRadius: radius.pill, overflow: 'hidden', borderWidth: 2, borderColor: 'rgba(255,255,255,0.3)' }}>
          <HeroPortrait mood={moodForHp(me.hp)} size={56} appearance={me.appearance} equipped={me.equipped} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text numberOfLines={1} style={[font.display, { color: WHITE, fontSize: 19 }]}>
            {me.nickname}
            {badge ? ` ${badge}` : ''}
          </Text>
          <Text numberOfLines={1} style={{ color: SOFT, fontSize: 13 }}>
            {t('Nivelul')}{' '}{me.level} · {mood(me.hp)}
            {trophies ? ` · ${trophies}` : ''}
          </Text>
        </View>
        <View
          accessibilityLabel={t('{0} monede', me.coins)}
          style={{ flexShrink: 0, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.14)', paddingHorizontal: 12, paddingVertical: 6 }}
        >
          <Text style={{ color: WHITE, fontSize: 15, fontWeight: '800', fontVariant: ['tabular-nums'] }}>◈ {me.coins}</Text>
        </View>
      </View>

      {me.streakDays > 0 && (
        <Text style={{ color: WHITE, fontSize: 13, fontWeight: '700' }}>
          🔥 {me.streakDays}{' '}{t('zile · ×')}{me.comboMultiplier.toFixed(2)}
          {me.streakFreezes > 0 ? ` · 🧊${me.streakFreezes}` : ''}
        </Text>
      )}

      <Bar label={t('XP · nivelul {0}', me.level)} value={me.xpInLevel} max={me.xpToNextLevel} />

      <View style={{ flexDirection: 'row', gap: space.sm }}>
        {[
          { label: t('Viață (HP)'), value: me.hp, max: me.hpMax, color: '#ff6b7d' },
          { label: t('Stamina azi'), value: me.staminaMax - me.staminaUsed, max: me.staminaMax, color: '#ffc2cb' },
        ].map((stat) => (
          <View key={stat.label} style={{ flex: 1, minWidth: 0, borderRadius: 16, backgroundColor: 'rgba(0,0,0,0.25)', padding: space.md }}>
            <Bar {...stat} />
          </View>
        ))}
      </View>
    </View>
  );
}
