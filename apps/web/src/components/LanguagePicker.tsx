import { LOCALE_LABELS, LOCALES } from '@deadlinehero/shared';
import { setLocale, t, useLocale } from '../lib/i18n';

/** Alegerea limbii (română / engleză); numele limbilor rămân în limba lor. */
export function LanguagePicker({ compact = false }: { compact?: boolean }) {
  const locale = useLocale();
  const option = (active: boolean) =>
    compact
      ? `min-h-11 px-3 font-display text-xs font-bold tracking-wider uppercase ${active ? 'text-gold' : 'text-muted hover:text-ink'}`
      : `inline-flex min-h-11 items-center gap-2 rounded-[3px] border-2 px-4 font-display text-sm font-bold tracking-wider uppercase ${
          active ? 'border-gold bg-gold/10 text-gold' : 'border-line text-muted hover:text-ink'
        }`;
  return (
    <div role="group" aria-label={t('Limbă')} className={compact ? 'flex justify-center' : 'flex flex-wrap gap-2'}>
      {LOCALES.map((l) => (
        <button key={l} type="button" lang={l} className={option(locale === l)} aria-pressed={locale === l} onClick={() => setLocale(l)}>
          {compact ? l.toUpperCase() : LOCALE_LABELS[l]}
        </button>
      ))}
    </div>
  );
}
