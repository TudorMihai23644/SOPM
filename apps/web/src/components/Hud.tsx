import type { MeDto } from '@deadlinehero/shared';
import { useQuery } from '@tanstack/react-query';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useFx } from '../lib/fx';
import { consumeSilentUpdate } from '../lib/player';
import { activeTasksQuery } from '../lib/queries';
import { emitScene, supportsWebGL } from '../scene/events';
import { HeroPortrait, moodForHp } from './Portrait';
import { t } from '../lib/i18n';

// Scena 3D (Three.js) se încarcă separat, după restul paginii.
const HeroScene = lazy(() => import('../scene/HeroScene'));

/**
 * Panoul eroului. Compară profilul cu cel anterior: o scădere de viață produce
 * o lovitură, iar revenirea la 50 cu aur pierdut înseamnă căderea eroului.
 */
export function Hud({ me }: { me: MeDto }) {
  const fx = useFx();
  const previous = useRef(me);
  const [shaking, setShaking] = useState(false);
  const webgl = useMemo(supportsWebGL, []);
  const show3d = webgl && !fx.settings.calm;
  const { data } = useQuery(activeTasksQuery);
  const enemies = useMemo(
    () => (data?.items ?? []).filter((t) => t.status === 'OVERDUE').map((t) => ({ id: t.id, boss: t.difficulty === 'HARD' })),
    [data],
  );

  useEffect(() => {
    const before = previous.current;
    previous.current = me;
    if (consumeSilentUpdate() || before.id !== me.id) return;

    const lostHp = before.hp - me.hp;
    const ko = me.hp > before.hp && me.coins < before.coins && me.xpTotal === before.xpTotal;
    if (ko) {
      emitScene({ type: 'ko' });
      setTimeout(() => fx.ko(before.coins - me.coins), show3d ? 1500 : 0);
      fx.hit();
    } else if (lostHp > 0) {
      emitScene({ type: 'hit' });
      fx.float(t('−{0} viață', lostHp), 'damage');
      fx.sfx('damage');
      fx.hit();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me]);

  useEffect(() => {
    if (fx.hitCount === 0) return;
    setShaking(true);
    const timer = setTimeout(() => setShaking(false), 500);
    return () => clearTimeout(timer);
  }, [fx.hitCount]);

  const portrait = (
    <div className="flex h-full items-center justify-center">
      <HeroPortrait mood={moodForHp(me.hp)} size={120} equipped={me.equipped} appearance={me.appearance} />
    </div>
  );

  return (
    <section aria-label={t('Arena eroului')} className={`panel overflow-hidden rounded-[26px] ${shaking && !show3d ? 'animate-shake border-blood' : ''}`}>
      <div className="relative h-52 sm:h-72">
        {show3d ? <Suspense fallback={portrait}>{<HeroScene enemies={enemies} />}</Suspense> : portrait}
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between p-4">
          <p className="font-display text-lg font-bold text-ink drop-shadow">{t('Arena')}</p>
          <p
            className={`rounded-full px-3 py-1 text-xs font-bold backdrop-blur-md ${
              enemies.length > 0 ? 'bg-blood/25 text-blood' : 'bg-white/10 text-ink/80'
            }`}
          >
            {enemies.length === 0
              ? t('Liniște în tabără')
              : enemies.length === 1
                ? t('☠ un monstru în arenă')
                : t('☠ {0} monștri în arenă', enemies.length)}
          </p>
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/40 to-transparent" aria-hidden="true" />
      </div>
    </section>
  );
}
