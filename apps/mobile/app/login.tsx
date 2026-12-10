import { loginSchema } from '@deadlinehero/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Text } from 'react-native';
import { Body, Button, Card, Field, FormError, Screen, Title } from '../src/components/ui';
import { fieldErrors } from '../src/lib/api';
import { useAuth } from '../src/lib/auth';
import { validate } from '../src/lib/form';
import { space } from '../src/lib/theme';
import { t } from '../src/lib/i18n';

export default function LoginScreen() {
  const { login } = useAuth();
  const [values, setValues] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  async function submit() {
    const { data, errors: clientErrors } = validate(loginSchema, values);
    setErrors(clientErrors);
    if (!data) return;
    setBusy(true);
    try {
      await login(values);
    } catch (error) {
      setErrors(fieldErrors(error));
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen edges={['top', 'bottom']}>
        <Text importantForAccessibility="no" style={{ fontSize: 56, textAlign: 'center', marginTop: space.xl }}>
          ⚔
        </Text>
        <Title size={30}>{t('DeadlineHero')}</Title>
        <Body muted>{t('Termenele tale devin misiuni. Termină-le la timp ca să câștigi experiență și aur.')}</Body>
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
            label={t('Parolă')}
            value={values.password}
            error={errors.password}
            secureTextEntry
            autoComplete="current-password"
            onChangeText={(password) => setValues({ ...values, password })}
            onSubmitEditing={() => void submit()}
          />
          <Button title={t('Intră în joc')} loading={busy} onPress={() => void submit()} />
          <Button title={t('Ai uitat parola?')} variant="ghost" onPress={() => router.push('/forgot')} />
        </Card>
        <Button title={t('Creează un cont nou')} variant="secondary" onPress={() => router.push('/register')} />
      </Screen>
    </KeyboardAvoidingView>
  );
}
