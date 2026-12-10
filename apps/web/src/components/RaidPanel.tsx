import { RAID_REWARD_COINS, shopItem, type MeDto, type RaidDto } from '@deadlinehero/shared';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { StatBar } from './StatBar';
import { t } from '../lib/i18n';

function timeLeft(endsAt: string): string {
  const ms = Date.parse(endsAt) - Date.now();
  if (ms <= 0) return 'gata';
  const hours = Math.floor(ms / 3_600_000);
  return hours >= 24 ? t('{0} z {1} h', Math.floor(hours / 24), hours % 24) : t('{0} h {1} min', hours, Math.floor((ms % 3_600_000) / 60_000));
}

function Reward({ raid }: { raid: RaidDto }) {
  if (!raid.myReward) return null;
  const item = raid.myReward.itemId ? shopItem(raid.myReward.itemId) : null;
  return (
    <p className="text-sm text-heal">
      {t('Recompensa ta: ◈')}{' '}{raid.myReward.coins}{' '}{t('aur')}
      {item ? t(' și trofeul {0} {1} (îl poți echipa din Magazin)', item.icon, t(item.name)) : ''}.
    </p>
  );
}

/** Raidul de echipă: bossul săptămânii, cu bara de viață și cine l-a lovit cel mai tare. */
export function RaidPanel({ me }: { me: MeDto }) {
  const { data, isPending, isError } = useQuery({ queryKey: ['raid'], queryFn: api.teams.raid, refetchInterval: 30_000 });

  if (isPending) return <p className="text-muted">{t('Bossul se apropie…')}</p>;
  if (isError) return <p role="alert" className="text-blood">{t('✖ Raidul nu s-a putut încărca.')}</p>;
  const { current: raid, previous } = data;
  const defeated = raid.status === 'DEFEATED';

  return (
    <section aria-labelledby="raid-title" className={`panel panel-ornate space-y-4 p-5 ${defeated ? 'border-heal' : 'border-blood/70'}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-display text-xs tracking-[0.2em] text-muted uppercase">{t('Raidul săptămânii')}</p>
          <h2 id="raid-title" className="font-display text-xl font-bold text-ink">
            <span aria-hidden className={`mr-2 text-3xl ${defeated ? 'grayscale' : ''}`}>
              {raid.bossIcon}
            </span>
            {raid.bossName}
          </h2>
        </div>
        <p className={`font-display text-sm font-bold ${defeated ? 'text-heal' : 'text-gold'}`}>
          {defeated ? t('✓ Învins!') : t('Fuge în {0}', timeLeft(raid.endsAt))}
        </p>
      </div>

      <StatBar label={t('Viața bossului')} value={raid.hp} max={raid.maxHp} color="hp" />

      <p className="text-sm text-muted">
        {t('Fiecare XP câștigat la timp de un membru îi ia bossului tot atâta viață. Învins până duminică la 23:59, fiecare membru primește ◈')}{' '}{RAID_REWARD_COINS}{' '}{t('aur și un trofeu.')}
      </p>
      <Reward raid={raid} />

      {raid.contributors.length > 0 ? (
        <ol className="space-y-1 text-sm" aria-label={t('Cine a lovit bossul')}>
          {raid.contributors.map((c, i) => (
            <li key={c.userId} className="flex justify-between gap-3">
              <span className={c.userId === me.id ? 'font-bold text-gold' : 'text-ink'}>
                {i === 0 ? '⚔ ' : ''}
                {c.nickname}
                {c.userId === me.id ? ' (tu)' : ''}
              </span>
              <span className="tabular-nums text-muted">−{c.damage}{' '}{t('HP')}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-sm text-muted">{t('Nimeni nu l-a lovit încă. Termină o misiune la timp ca să dai prima lovitură.')}</p>
      )}

      {previous && (
        <p className="border-t border-line pt-3 text-sm text-muted">
          {t('Săptămâna trecută:')}{' '}{previous.bossIcon} {previous.bossName} —{' '}
          {previous.status === 'DEFEATED' ? <span className="text-heal">{t('învins')}</span> : <span>{t('a scăpat cu')}{' '}{previous.hp}{' '}{t('HP')}</span>}.
        </p>
      )}
    </section>
  );
}
