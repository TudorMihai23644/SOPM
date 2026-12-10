import { DEFAULT_APPEARANCE, registerSchema } from '@deadlinehero/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform } from 'react-native';
import { CharacterEditor } from '../src/components/CharacterEditor';
import { Body, Button, Card, Field, FormError, Screen, Title } from '../src/components/ui';
import { fieldErrors } from '../src/lib/api';
import { useAuth } from '../src/lib/auth';
import { validate } from '../src/lib/form';
import { t } from '../src/lib/i18n';

function deviceTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Bucharest';
  } catch {
    return 'Europe/Bucharest';
  }
}

export default function RegisterScreen() {
  const { register } = useAuth();
  const [values, setValues] = useState({ email: '', nickname: '', password: '' });
  const [appearance, setAppearance] = useState(DEFAULT_APPEARANCE);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  async function submit() {
    const payload = { ...values, appearance, timezone: deviceTimezone() };
    const { data, errors: clientErrors } = validate(registerSchema, payload);
    setErrors(clientErrors);
    if (!data) return;
    setBusy(true);
    try {
      await register(payload);
    } catch (error) {
      setErrors(fieldErrors(error));
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen edges={['top', 'bottom']}>
        <Title size={26}>{t('Un erou nou')}</Title>
        <Body muted>{t('Primești 100 HP și pornești de la nivelul 1.')}</Body>
        <Card>
          <FormError message={errors.form} />
          <Field
            label={t('Email')}
            value={values.email}
            error={errors.email}
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
            onChangeText={(email) => setValues({ ...values, email })}
          />
          <Field
            label={t('Poreclă')}
            value={values.nickname}
            error={errors.nickname}
            autoCapitalize="none"
            maxLength={20}
            hint={t('3–20 caractere: litere, cifre și . _ -')}
            onChangeText={(nickname) => setValues({ ...values, nickname })}
          />
          <Field
            label={t('Parolă')}
            value={values.password}
            error={errors.password}
            secureTextEntry
            autoComplete="new-password"
            hint={t('Cel puțin 10 caractere.')}
            onChangeText={(password) => setValues({ ...values, password })}
          />
        </Card>
        <Card>
          <Title size={18}>{t('Personajul tău')}</Title>
          <Body muted>{t('Îl poți schimba oricând din Profil.')}</Body>
          <CharacterEditor value={appearance} onChange={setAppearance} />
          <Button title={t('Creează contul')} loading={busy} onPress={() => void submit()} />
        </Card>
        <Button title={t('Am deja cont')} variant="ghost" onPress={() => router.back()} />
      </Screen>
    </KeyboardAvoidingView>
  );
}
