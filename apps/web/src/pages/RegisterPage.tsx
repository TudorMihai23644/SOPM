import { DEFAULT_APPEARANCE, DEFAULT_TIMEZONE, registerSchema } from '@deadlinehero/shared';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthLayout } from '../components/AuthLayout';
import { Button } from '../components/Button';
import { CharacterEditor } from '../components/CharacterEditor';
import { TextField } from '../components/TextField';
import { useAuth } from '../lib/auth';
import { serverErrors, validate, type FieldErrors } from '../lib/form-errors';
import { t } from '../lib/i18n';

function browserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || DEFAULT_TIMEZONE;
  } catch {
    return DEFAULT_TIMEZONE;
  }
}

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [values, setValues] = useState({ email: '', nickname: '', password: '' });
  const [appearance, setAppearance] = useState(DEFAULT_APPEARANCE);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const { data, errors: clientErrors } = validate(registerSchema, { ...values, appearance, timezone: browserTimezone() });
    setErrors(clientErrors);
    if (!data) return;
    setSubmitting(true);
    try {
      await register(data);
      navigate('/', { replace: true });
    } catch (error) {
      setErrors(serverErrors(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout title={t('Un erou nou')} subtitle={t('Îndeplinește-ți misiunile la timp, adună experiență și aur și nu-ți pierde viața.')}>
      <form className="space-y-4" onSubmit={onSubmit} noValidate>
        {errors.form && (
          <p role="alert" className="rounded-[3px] border-2 border-blood bg-blood/10 px-3 py-2 text-sm text-blood">
            {errors.form}
          </p>
        )}
        <TextField
          label={t('Email')}
          type="email"
          autoComplete="email"
          value={values.email}
          error={errors.email}
          onChange={(e) => setValues({ ...values, email: e.target.value })}
        />
        <TextField
          label={t('Poreclă')}
          autoComplete="username"
          hint={t('3–20 caractere: litere, cifre și . _ -')}
          value={values.nickname}
          error={errors.nickname}
          onChange={(e) => setValues({ ...values, nickname: e.target.value })}
        />
        <TextField
          label={t('Parolă')}
          type="password"
          autoComplete="new-password"
          hint={t('Cel puțin 10 caractere')}
          value={values.password}
          error={errors.password}
          onChange={(e) => setValues({ ...values, password: e.target.value })}
        />
        <fieldset className="space-y-2 border-t-2 border-line pt-4">
          <legend className="font-display text-sm font-bold text-gold">{t('Personajul tău')}</legend>
          <p className="text-sm text-muted">{t('Îl poți schimba oricând din Profil.')}</p>
          <CharacterEditor value={appearance} onChange={setAppearance} />
        </fieldset>
        <Button type="submit" className="w-full" loading={submitting}>
          {t('Creează eroul')}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted">
        {t('Ai deja cont?')}{' '}
        <Link to="/autentificare" className="font-bold text-gold hover:underline">
          {t('Intră în cont')}
        </Link>
      </p>
    </AuthLayout>
  );
}
