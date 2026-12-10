import type { ButtonHTMLAttributes } from 'react';
import { t } from '../lib/i18n';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  loading?: boolean;
}

const VARIANTS = {
  primary:
    'btn-primary border-gold/70 bg-gradient-to-b from-[#c2304d] to-[#6e1024] text-white shadow-[0_0_18px_rgb(234_90_114/0.35)] hover:from-[#d63a59] hover:to-[#851530]',
  secondary: 'btn-secondary border-line bg-panel-2/60 text-ink backdrop-blur-md hover:border-gold hover:text-gold',
  danger: 'border-blood bg-gradient-to-b from-[#e0384a] to-[#7d1020] text-white hover:from-[#ef4b5c]',
  ghost: 'border-transparent bg-transparent text-muted hover:text-gold',
};

export function Button({ variant = 'primary', loading = false, disabled, className = '', children, ...rest }: ButtonProps) {
  return (
    <button
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`btn inline-flex min-h-11 items-center justify-center rounded-full border-2 px-4 py-2 font-display text-sm font-bold tracking-wider uppercase transition active:translate-y-px disabled:cursor-not-allowed disabled:opacity-45 disabled:saturate-[0.25] disabled:shadow-none ${VARIANTS[variant]} ${className}`}
      {...rest}
    >
      {loading ? t('Se încarcă…') : children}
    </button>
  );
}
