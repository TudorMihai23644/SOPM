import { RAID_REWARD_COINS, shopItem, type MeDto, type RaidDto } from '@deadlinehero/shared';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { StatBar } from './StatBar';

function timeLeft(endsAt: string): string {
  const ms = Date.parse(endsAt) - Date.now();
  if (ms <= 0) return 'gata';
  const hours = Math.floor(ms / 3_600_000);
  return hours >= 24 ? `${Math.floor(hours / 24)} z ${hours % 24} h` : `${hours} h ${Math.floor((ms % 3_600_000) / 60_000)} min`;
}

function Reward({ raid }: { raid: RaidDto }) {
  if (!raid.myReward) return null;
  const item = raid.myReward.itemId ? shopItem(raid.myReward.itemId) : null;
  return (
    <p className="text-sm text-heal">
      Recompensa ta: ◈ {raid.myReward.coins} aur
      {item ? ` și trofeul ${item.icon} ${item.name} (îl poți echipa din Magazin)` : ''}.
    </p>
  );
}

/** Raidul de echipă: bossul săptămânii, cu bara de viață și cine l-a lovit cel mai tare. */
export function RaidPanel({ me }: { me: MeDto }) {
  const { data, isPending, isError } = useQuery({ queryKey: ['raid'], queryFn: api.teams.raid, refetchInterval: 30_000 });

  if (isPending) return <p className="text-muted">Bossul se apropie…</p>;
  if (isError) return <p role="alert" className="text-blood">✖ Raidul nu s-a putut încărca.</p>;
  const { current: raid, previous } = data;
  const defeated = raid.status === 'DEFEATED';

  return (
    <section aria-labelledby="raid-title" className={`panel panel-ornate space-y-4 p-5 ${defeated ? 'border-heal' : 'border-blood/70'}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-display text-xs tracking-[0.2em] text-muted uppercase">Raidul săptămânii</p>
          <h2 id="raid-title" className="font-display text-xl font-bold text-ink">
            <span aria-hidden className={`mr-2 text-3xl ${defeated ? 'grayscale' : ''}`}>
              {raid.bossIcon}
            </span>
            {raid.bossName}
          </h2>
        </div>
        <p className={`font-display text-sm font-bold ${defeated ? 'text-heal' : 'text-gold'}`}>
          {defeated ? '✓ Învins!' : `Fuge în ${timeLeft(raid.endsAt)}`}
        </p>
      </div>

      <StatBar label="Viața bossului" value={raid.hp} max={raid.maxHp} color="hp" />

      <p className="text-sm text-muted">
        Fiecare XP câștigat la timp de un membru îi ia bossului tot atâta viață. Învins până duminică la 23:59, fiecare membru
        primește ◈ {RAID_REWARD_COINS} aur și un trofeu.
      </p>
      <Reward raid={raid} />

      {raid.contributors.length > 0 ? (
        <ol className="space-y-1 text-sm" aria-label="Cine a lovit bossul">
          {raid.contributors.map((c, i) => (
            <li key={c.userId} className="flex justify-between gap-3">
              <span className={c.userId === me.id ? 'font-bold text-gold' : 'text-ink'}>
                {i === 0 ? '⚔ ' : ''}
                {c.nickname}
                {c.userId === me.id ? ' (tu)' : ''}
              </span>
              <span className="tabular-nums text-muted">−{c.damage} HP</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-sm text-muted">Nimeni nu l-a lovit încă. Termină o misiune la timp ca să dai prima lovitură.</p>
      )}

      {previous && (
        <p className="border-t border-line pt-3 text-sm text-muted">
          Săptămâna trecută: {previous.bossIcon} {previous.bossName} —{' '}
          {previous.status === 'DEFEATED' ? <span className="text-heal">învins</span> : <span>a scăpat cu {previous.hp} HP</span>}.
        </p>
      )}
    </section>
  );
}
