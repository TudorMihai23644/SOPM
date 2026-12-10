import { appearanceFields, randomAppearance, withAppearance, type Appearance, type Equipped, type HeroMood } from '@deadlinehero/shared';
import { useId } from 'react';
import { t } from '../lib/i18n';
import { HeroPortrait } from './Portrait';

interface Props {
  value: Appearance;
  onChange: (value: Appearance) => void;
  equipped?: Partial<Equipped>;
  mood?: HeroMood;
}

/** Editorul de personaj: gen, piele, coafură, culori; previzualizarea se schimbă pe loc. */
export function CharacterEditor({ value, onChange, equipped, mood = 'vigorous' }: Props) {
  const baseId = useId();
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
      <div className="flex flex-col items-center gap-2 sm:sticky sm:top-4">
        <HeroPortrait mood={mood} size={140} equipped={equipped} appearance={value} caption={false} />
        <button
          type="button"
          onClick={() => onChange(randomAppearance())}
          className="min-h-11 rounded-[3px] border-2 border-line px-3 font-display text-xs font-bold tracking-wider text-muted uppercase hover:border-gold hover:text-gold"
        >
          🎲 {t('La întâmplare')}
        </button>
      </div>
      <div className="flex-1 space-y-3">
        {appearanceFields(value).map((field) => {
          const labelId = `${baseId}-${field.key}`;
          return (
            <div key={field.key} role="radiogroup" aria-labelledby={labelId}>
              <p id={labelId} className="mb-1.5 font-display text-xs font-bold tracking-wider text-muted uppercase">
                {t(field.label)}
              </p>
              <div className="flex flex-wrap gap-2">
                {field.options.map((option) => {
                  const active = value[field.key] === option.value;
                  const select = () => onChange(withAppearance(value, field.key, option.value));
                  return option.color ? (
                    <button
                      key={option.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      aria-label={t(option.label)}
                      title={t(option.label)}
                      onClick={select}
                      className={`size-9 rounded-full border-2 transition ${active ? 'border-gold ring-2 ring-gold/50' : 'border-line hover:border-ink'}`}
                      style={{ backgroundColor: option.color }}
                    />
                  ) : (
                    <button
                      key={option.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={select}
                      className={`min-h-9 rounded-[3px] border-2 px-3 font-display text-xs font-bold tracking-wider uppercase ${
                        active ? 'border-gold bg-gold/10 text-gold' : 'border-line text-muted hover:text-ink'
                      }`}
                    >
                      {t(option.label)}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
