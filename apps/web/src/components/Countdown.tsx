import { useEffect, useState } from 'react';
import { t } from '../lib/i18n';

const pad = (n: number) => String(n).padStart(2, '0');

/** Timpul rămas până la termen: „02:14:33” sub o zi, „3z 05h” peste. */
export function Countdown({ deadline }: { deadline: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const ms = new Date(deadline).getTime() - now;
  if (ms <= 0) return <span className="inline-flex rounded-full bg-blood/15 px-2.5 py-1 text-xs font-bold text-blood">{t('Timpul a expirat')}</span>;

  const totalSeconds = Math.floor(ms / 1000);
  const days = Math.floor(totalSeconds / 86_400);
  const hours = Math.floor((totalSeconds % 86_400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const urgent = ms < 3_600_000;

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold tabular-nums ${
        urgent ? 'animate-flicker bg-blood/15 text-blood' : days === 0 ? 'bg-ember/15 text-ember' : 'bg-white/[0.06] text-muted'
      }`}
    >
      ⧗ {days > 0 ? t('{0}z {1}h', days, pad(hours)) : `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`}
    </span>
  );
}
