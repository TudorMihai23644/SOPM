import { achievement, shopItem, type MeDto } from '@deadlinehero/shared';
import { Text, View } from 'react-native';
import { font, space, useTheme } from '../lib/theme';
import { Card, StatBar } from './ui';
import { t } from '../lib/i18n';

/** Avatarul simplificat: expresia după HP, ca în specificații (70–100 energic … 0 KO). */
function mood(hp: number): { face: string; label: string } {
  if (hp >= 70) return { face: '😄', label: t('Energic') };
  if (hp >= 30) return { face: '😐', label: t('Obișnuit') };
  if (hp > 0) return { face: '😩', label: t('Obosit') };
  return { face: '💫', label: 'KO' };
}

export function Hud({ me }: { me: MeDto }) {
  const { colors } = useTheme();
  const m = mood(me.hp);
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <Text accessibilityLabel={t('Starea eroului: {0}', m.label)} style={{ fontSize: 40 }}>
          {m.face}
        </Text>
        <View style={{ flex: 1 }}>
          <Text style={[font.display, { color: colors.gold, fontSize: 20 }]}>
            {me.nickname}
            {me.equipped.badge ? ` ${shopItem(me.equipped.badge)?.icon ?? ''}` : ''}
            {me.achievements.length > 0 ? ` ${me.achievements.slice(-4).map((code) => achievement(code)?.icon ?? '').join('')}` : ''}
          </Text>
          <Text style={{ color: colors.muted }}>
            {t('Nivelul')}{' '}{me.level} · {m.label}
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text accessibilityLabel={t('{0} monede', me.coins)} style={[font.display, { color: colors.gold, fontSize: 20 }]}>
            ◈ {me.coins}
          </Text>
          {me.streakDays > 0 && (
            <Text style={{ color: colors.ember, fontWeight: '700' }}>
              🔥 {me.streakDays}{' '}{t('zile · ×')}{me.comboMultiplier.toFixed(2)}
              {me.streakFreezes > 0 ? ` · 🧊${me.streakFreezes}` : ''}
            </Text>
          )}
        </View>
      </View>
      <StatBar label={t('XP · nivelul {0}', me.level)} value={me.xpInLevel} max={me.xpToNextLevel} kind="xp" />
      <StatBar label={t('Viață (HP)')} value={me.hp} max={me.hpMax} kind="hp" />
      <StatBar label={t('Stamina azi')} value={me.staminaMax - me.staminaUsed} max={me.staminaMax} kind="stamina" />
    </Card>
  );
}
