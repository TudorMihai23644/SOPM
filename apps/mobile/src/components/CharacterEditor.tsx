import { appearanceFields, randomAppearance, withAppearance, type Appearance, type Equipped, type HeroMood } from '@deadlinehero/shared';
import { Pressable, Text, View } from 'react-native';
import { radius, space, TOUCH, useTheme } from '../lib/theme';
import { t } from '../lib/i18n';
import { HeroPortrait } from './HeroPortrait';
import { Button, Label } from './ui';

interface Props {
  value: Appearance;
  onChange: (value: Appearance) => void;
  equipped?: Partial<Equipped>;
  mood?: HeroMood;
}

/** Editorul de personaj: gen, piele, coafură, culori; previzualizarea se schimbă pe loc. */
export function CharacterEditor({ value, onChange, equipped, mood = 'vigorous' }: Props) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: space.md }}>
      <View style={{ alignItems: 'center', gap: space.sm }}>
        <HeroPortrait mood={mood} size={128} appearance={value} equipped={equipped} />
        <Button title={`🎲 ${t('La întâmplare')}`} variant="ghost" onPress={() => onChange(randomAppearance())} />
      </View>
      {appearanceFields(value).map((field) => (
        <View key={field.key} style={{ gap: space.xs }}>
          <Label>{t(field.label)}</Label>
          <View accessibilityRole="radiogroup" accessibilityLabel={t(field.label)} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {field.options.map((option) => {
              const selected = value[field.key] === option.value;
              const onPress = () => onChange(withAppearance(value, field.key, option.value));
              return option.color ? (
                <Pressable
                  key={option.value}
                  accessibilityRole="radio"
                  accessibilityLabel={t(option.label)}
                  accessibilityState={{ selected }}
                  onPress={onPress}
                  style={{
                    width: TOUCH,
                    height: TOUCH,
                    borderRadius: TOUCH / 2,
                    borderWidth: selected ? 3 : 2,
                    borderColor: selected ? colors.gold : colors.line,
                    backgroundColor: option.color,
                  }}
                />
              ) : (
                <Pressable
                  key={option.value}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  onPress={onPress}
                  style={{
                    minHeight: TOUCH,
                    paddingHorizontal: space.md,
                    justifyContent: 'center',
                    borderWidth: 2,
                    borderRadius: radius.sm,
                    borderColor: selected ? colors.gold : colors.line,
                    backgroundColor: selected ? colors.panel2 : 'transparent',
                  }}
                >
                  <Text style={{ color: selected ? colors.gold : colors.muted, fontWeight: '700' }}>{t(option.label)}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
    </View>
  );
}
