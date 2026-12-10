import { achievement, type MeDto } from '@deadlinehero/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useFx } from '../lib/fx';
import { t } from '../lib/i18n';

/** Lista realizărilor, cu progresul spre fiecare (pe pagina de profil). */
export function AchievementList({ me }: { me: MeDto }) {
  // Lista se recalculează când se schimbă realizările câștigate.
  const { data, isLoading, isError } = useQuery({
    queryKey: ['achievements', me.achievements.length],
    queryFn: api.achievements,
  });
  const queryClient = useQueryClient();
  const earnedCount = data?.filter((a) => a.earnedAt).length;
  // Lista poate acorda progresul recuperat: profilul (aurul, insignele) se reîncarcă.
  useEffect(() => {
    if (earnedCount !== undefined && earnedCount !== me.achievements.length) void queryClient.invalidateQueries({ queryKey: ['me'] });
  }, [earnedCount, me.achievements.length, queryClient]);
  if (isLoading) return <p className="text-muted">{t('Se încarcă…')}</p>;
  if (isError || !data) return <p role="alert" className="text-blood">{t('Realizările nu se pot încărca acum.')}</p>;
  const earned = data.filter((a) => a.earnedAt).length;
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">
        {earned}{' '}{t('din')}{' '}{data.length}{' '}{t('câștigate. Fiecare dă o insignă și 20 de monede, o singură dată.')}
      </p>
      <ul className="grid gap-3 sm:grid-cols-2">
        {data.map((a) => {
          const done = Boolean(a.earnedAt);
          return (
            <li key={a.code} className={`panel flex gap-3 p-3 ${done ? 'border-gold' : 'opacity-80'}`}>
              <span aria-hidden className={`text-2xl leading-none ${done ? '' : 'grayscale'}`}>
                {a.icon}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-display font-bold text-ink">
                  {t(a.name)}
                  {done && <span className="sr-only">{' '}{t('(câștigată)')}</span>}
                </p>
                <p className="text-sm text-muted">{t(a.description)}</p>
                <div
                  className="mt-2 h-1.5 overflow-hidden rounded-full bg-panel-2"
                  role="progressbar"
                  aria-label={t('Progres {0}', t(a.name))}
                  aria-valuemin={0}
                  aria-valuemax={a.goal}
                  aria-valuenow={a.progress}
                >
                  <div className="h-full bg-gold" style={{ width: `${(a.progress / a.goal) * 100}%` }} />
                </div>
                <p className="mt-1 text-xs text-muted tabular-nums">
                  {done ? t('Câștigată · {0}', new Date(a.earnedAt!).toLocaleDateString('ro-RO')) : `${a.progress} / ${a.goal}`}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Insignele realizărilor câștigate, în rând (lângă numele eroului). */
export function AchievementBadges({ codes, max = 5 }: { codes: string[]; max?: number }) {
  if (codes.length === 0) return null;
  const shown = codes.slice(-max).map((code) => achievement(code)).filter((a) => a !== undefined);
  return (
    <span className="inline-flex gap-1 align-middle" aria-label={t('Insigne: {0}', shown.map((a) => t(a.name)).join(', '))}>
      {shown.map((a) => (
        <span key={a.code} title={t(a.name)} aria-hidden className="text-sm">
          {a.icon}
        </span>
      ))}
    </span>
  );
}

/** Anunță realizările nou câștigate, oriunde în aplicație (din profilul actualizat). */
export function AchievementWatcher() {
  const { state } = useAuth();
  const fx = useFx();
  const authenticated = state.status === 'authenticated';
  const { data: me } = useQuery({ queryKey: ['me'], queryFn: api.me, enabled: authenticated });
  const known = useRef<{ id: string; codes: Set<string> } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!me) return;
    const before = known.current;
    known.current = { id: me.id, codes: new Set(me.achievements) };
    if (!before || before.id !== me.id) return;
    const fresh = me.achievements.filter((code) => !before.codes.has(code)).map((code) => achievement(code));
    if (fresh.length === 0) return;
    const names = fresh.map((a) => `${a?.icon ?? ''} ${t(a?.name) ?? ''}`.trim()).join(', ');
    setToast(t('Realizare deblocată: {0} · +{1} aur', names, 20 * fresh.length));
    fx.sfx('levelUp');
    fx.float(`🏆 ${fresh.length > 1 ? t('{0} realizări', fresh.length) : (t(fresh[0]?.name) ?? '')}`, 'xp');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-20 z-50 flex justify-center px-4">
      {toast && (
        <p className="panel panel-ornate pointer-events-auto border-gold px-4 py-3 font-display font-bold text-gold shadow-lg">
          🏆 {toast}
        </p>
      )}
    </div>
  );
}
