import { useEffect, useState } from 'react';
import { t } from '../lib/i18n';

interface UndoToastProps {
  message: string;
  until: string;
  onUndo: () => void;
  onExpire: () => void;
}

/** Mesajul „Anulează”, vizibil cât timp Undo mai e posibil (10 secunde). */
export function UndoToast({ message, until, onUndo, onExpire }: UndoToastProps) {
  const remaining = () => Math.max(0, Math.ceil((new Date(until).getTime() - Date.now()) / 1000));
  const [seconds, setSeconds] = useState(remaining);

  useEffect(() => {
    const timer = setInterval(() => {
      const left = remaining();
      setSeconds(left);
      if (left <= 0) onExpire();
    }, 250);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [until]);

  return (
    <div role="status" className="panel fixed inset-x-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 lg:bottom-4 mx-auto flex max-w-md items-center justify-between gap-4 border-gold px-4 py-3">
      <span className="text-ink">{message}</span>
      <button
        type="button"
        onClick={onUndo}
        className="min-h-11 shrink-0 rounded-lg border-2 border-line px-3 font-display text-sm font-bold tracking-wider text-gold uppercase hover:border-gold"
      >
        {t('Anulează ·')}{' '}{seconds}{t('s')}
      </button>
    </div>
  );
}
