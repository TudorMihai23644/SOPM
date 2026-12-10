import { REMINDER_LEAD_LABELS, REMINDER_LEADS } from '@deadlinehero/shared';
import { useState } from 'react';
import { Pressable, Switch, Text, View } from 'react-native';
import { ensureNotificationPermission, sendTestReminder, setReminderPrefs, useReminderPrefs } from '../lib/reminders';
import { radius, space, TOUCH, useTheme } from '../lib/theme';
import { Body, Button, Label, Notice } from './ui';
import { t } from '../lib/i18n';

function Toggle({ label, hint, value, onChange }: { label: string; hint: string; value: boolean; onChange: (value: boolean) => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: TOUCH }}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.ink, fontWeight: '700', fontSize: 16 }}>{label}</Text>
        <Text style={{ color: colors.muted }}>{hint}</Text>
      </View>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.gold, false: colors.line }}
        thumbColor={colors.panel}
      />
    </View>
  );
}

/** Setările amintirilor locale (Versiunea 2), în Profil. */
export function ReminderSettings() {
  const { colors } = useTheme();
  const prefs = useReminderPrefs();
  const [message, setMessage] = useState<{ text: string; tone: 'heal' | 'gold' } | null>(null);

  async function enable(enabled: boolean) {
    setMessage(null);
    if (enabled && !(await ensureNotificationPermission())) {
      setMessage({ text: t('Notificările sunt blocate. Activează-le din setările telefonului.'), tone: 'gold' });
      return;
    }
    await setReminderPrefs({ enabled });
  }

  return (
    <>
      <Toggle
        label={t('Amintiri pentru termene')}
        hint={t('Notificări pe telefon, chiar dacă aplicația e închisă.')}
        value={prefs.enabled}
        onChange={(enabled) => void enable(enabled)}
      />
      {prefs.enabled && (
        <>
          <Label>{t('Cu cât timp înainte')}</Label>
          <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {REMINDER_LEADS.map((lead) => {
              const selected = prefs.leadMinutes === lead;
              return (
                <Pressable
                  key={lead}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  onPress={() => void setReminderPrefs({ leadMinutes: lead })}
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
                  <Text style={{ color: selected ? colors.gold : colors.muted, fontWeight: '700' }}>{t(REMINDER_LEAD_LABELS[lead])}</Text>
                </Pressable>
              );
            })}
          </View>
          <Toggle
            label={t('Și la termen')}
            hint={t('Încă o notificare când monstrul atacă.')}
            value={prefs.atDeadline}
            onChange={(atDeadline) => void setReminderPrefs({ atDeadline })}
          />
          <Body muted>{t('Pentru un boss primești și un avertisment cu o zi înainte.')}</Body>
          <Button
            title={t('Trimite o notificare de probă')}
            variant="secondary"
            onPress={() =>
              void sendTestReminder().then((ok) =>
                setMessage(
                  ok
                    ? { text: t('Vine în 5 secunde.'), tone: 'heal' }
                    : { text: t('Notificările sunt blocate. Activează-le din setările telefonului.'), tone: 'gold' },
                ),
              )
            }
          />
        </>
      )}
      <Notice message={message?.text} tone={message?.tone} />
    </>
  );
}
