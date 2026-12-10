import { focusMonster } from '@deadlinehero/shared';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { formatDateTime } from '../lib/time';
import { t } from '../lib/i18n';

const STATUS = {
  COMPLETED: { label: 'Monstru învins', tone: 'text-heal' },
  INTERRUPTED: { label: 'Întreruptă', tone: 'text-muted' },
  RUNNING: { label: 'În desfășurare pe telefon', tone: 'text-mana' },
} as const;

/** Istoricul sesiunilor Focus. Sesiunile se pornesc doar din aplicația mobilă. */
export function FocusHistory() {
  const { data, isPending, isError } = useQuery({ queryKey: ['focus'], queryFn: api.focus.history });

  return (
    <section aria-labelledby="focus-title" className="mt-10 space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="focus-title" className="font-display text-xl font-bold text-gold">
          {t('Sesiuni Focus')}
        </h2>
        {data && (
          <p className="text-sm text-muted">
            {t('Azi')}{' '}{data.completedToday}{' '}{t('complete · XP primit pentru')}{' '}{data.rewardedToday}/{data.rewardedPerDay} · {data.completedTotal}{' '}{t('în total')}
          </p>
        )}
      </div>
      <p className="text-sm text-muted">
        {t('Modul Focus (Pomodoro) rulează în aplicația mobilă: un monstru pierde viață cât timp rămâi concentrat. Aici vezi istoricul.')}
      </p>
      {isPending ? (
        <p role="status" className="text-muted">
          {t('Se încarcă…')}
        </p>
      ) : isError ? (
        <p role="alert" className="text-blood">
          {t('Istoricul Focus nu se poate încărca acum.')}
        </p>
      ) : data.recent.length === 0 ? (
        <p className="panel border-dashed p-6 text-center text-muted">{t('Nicio sesiune încă. Pornește una din aplicația mobilă.')}</p>
      ) : (
        <ol className="panel divide-y-2 divide-line">
          {data.recent.map((s) => {
            const status = STATUS[s.status];
            return (
              <li key={s.id} className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3">
                <div className="min-w-0">
                  <p className="font-display font-bold break-words text-ink">
                    <span aria-hidden>{focusMonster(s.difficulty).icon} </span>
                    {s.taskTitle ?? t('Concentrare liberă')} · {Math.round(s.plannedSeconds / 60)}{' '}{t('min')}
                  </p>
                  <p className={`text-sm font-semibold uppercase ${status.tone}`}>
                    {t(status.label)}
                    {s.rewardXp > 0 && <span className="text-gold"> · +{s.rewardXp}{' '}{t('XP')}</span>}
                  </p>
                </div>
                <time dateTime={s.startedAt} className="text-sm text-muted tabular-nums">
                  {formatDateTime(s.startedAt)}
                </time>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
