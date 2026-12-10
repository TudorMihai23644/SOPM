import { DIFFICULTY_LABELS, shopItem, type Difficulty, type MeDto, type TaskDto } from '@deadlinehero/shared';
import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { dateLocale, t } from '../lib/i18n';
import { CountUp } from '../lib/motion';
import { activeTasksQuery } from '../lib/queries';
import { formatRelative } from '../lib/time';
import { AchievementBadges } from './Achievements';
import { HeroPortrait, moodForHp } from './Portrait';

/** Tabla de misiuni ascultă acest eveniment și deschide formularul de misiune nouă. */
export const NEW_QUEST_EVENT = 'deadlinehero:new-quest';
export const openNewQuest = () => window.dispatchEvent(new Event(NEW_QUEST_EVENT));

const pill =
  'btn inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-bold transition disabled:opacity-50';

function useActiveTasks(): TaskDto[] {
  return useQuery(activeTasksQuery).data?.items ?? [];
}

function greeting(hour: number): string {
  if (hour < 5) return t('Noapte bună');
  if (hour < 12) return t('Bună dimineața');
  if (hour < 18) return t('Bună ziua');
  return t('Bună seara');
}

/** Salutul de sus, cu data și câte misiuni cer atenție, plus acțiunile rapide. */
export function Greeting({ me }: { me: MeDto }) {
  const tasks = useActiveTasks();
  const now = new Date();
  const date = new Intl.DateTimeFormat(dateLocale(), { weekday: 'long', day: 'numeric', month: 'long' }).format(now);
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-2xl font-bold text-ink sm:text-4xl">
          {greeting(now.getHours())}, <span className="glow-gold text-gold">{me.nickname}</span>
        </h1>
        <p className="mt-1 text-muted first-letter:uppercase">
          {date} · {tasks.length === 1 ? t('o misiune cere atenția ta') : t('{0} misiuni cer atenția ta', tasks.length)}
        </p>
      </div>
      <div className="hidden gap-2 sm:flex">
        <Link to="/istoric" className={`${pill} border border-white/15 bg-white/[0.06] text-ink backdrop-blur-md hover:bg-white/10`}>
          <span aria-hidden="true">⟲</span> {t('Cronică')}
        </Link>
        <button type="button" onClick={openNewQuest} className={`${pill} bg-ink text-panel shadow-[0_8px_24px_rgb(0_0_0/0.4)]`}>
          <span aria-hidden="true">+</span> {t('Misiune nouă')}
        </button>
      </div>
    </div>
  );
}

/** Inelul de progres spre nivelul următor. */
function Ring({ percent, children }: { percent: number; children: ReactNode }) {
  const r = 70;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative grid h-44 w-44 shrink-0 place-items-center">
      <svg viewBox="0 0 160 160" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx="80" cy="80" r={r} fill="none" stroke="rgb(255 255 255 / 0.14)" strokeWidth="10" />
        <circle
          cx="80"
          cy="80"
          r={r}
          fill="none"
          stroke="white"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - percent / 100)}
          className="transition-[stroke-dashoffset] duration-1000 ease-out"
          style={{ filter: 'drop-shadow(0 0 8px rgb(255 255 255 / 0.45))' }}
        />
      </svg>
      <div className="text-center">{children}</div>
    </div>
  );
}

/** Cardul mare, în vin: starea eroului dintr-o privire și inelul de experiență. */
export function HeroCard({ me }: { me: MeDto }) {
  const tasks = useActiveTasks();
  const overdue = tasks.filter((task) => task.status === 'OVERDUE').length;
  const upcoming = tasks.length - overdue;
  const percent = me.xpToNextLevel > 0 ? Math.round((me.xpInLevel / me.xpToNextLevel) * 100) : 100;
  const badge = me.equipped.badge ? shopItem(me.equipped.badge) : undefined;
  const accent = (word: string) => <em className="font-[Georgia,serif] font-normal text-[#ffd0d8] italic">{word}</em>;
  const headline =
    overdue > 0 ? (
      <>
        {t('Monștrii')} {accent(t('atacă'))} {t('tabăra')}
      </>
    ) : upcoming > 0 ? (
      <>
        {t('O zi')} {accent(t('bună'))} {t('pentru fapte mari')}
      </>
    ) : (
      <>
        {t('Tabla e')} {accent(t('liberă'))}, {t('erou')}
      </>
    );

  const stats: [ReactNode, string][] = [
    [<><span className="text-coin">◈</span> <CountUp value={me.coins} /></>, t('aur')],
    [<CountUp value={me.xpTotal} />, t('XP total')],
    [<>🔥 {me.streakDays}</>, t('zile de serie')],
  ];

  return (
    <section
      aria-label={t('Starea eroului')}
      className="panel relative h-full overflow-hidden rounded-[26px] border-white/15 p-5 sm:p-8"
      style={{
        background:
          'radial-gradient(120% 90% at 85% 20%, rgb(255 255 255 / 0.12), transparent 55%), linear-gradient(135deg, #9b1f3b 0%, #6a1228 45%, #2a0711 100%)',
      }}
    >
      <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-bold text-white/90 backdrop-blur">
            <span className="h-1.5 w-1.5 rounded-full bg-white shadow-[0_0_8px_white]" />
            {t('Nivelul {0}', me.level)} · {tasks.length === 1 ? t('o misiune activă') : t('{0} misiuni active', tasks.length)}
            {badge && <span title={t(badge.name)}>{badge.icon}</span>}
          </p>
          <h2 className="mt-4 font-display text-2xl leading-tight font-bold text-white sm:text-4xl">{headline}</h2>
          <p className="mt-3 max-w-md text-white/75">
            {t('{0}% din drumul spre nivelul {1}.', percent, me.level + 1)}{' '}
            {overdue > 0 ? t('{0} restante te rănesc, {1} în curs.', overdue, upcoming) : t('Nicio misiune restantă. Ține-o tot așa.')}
          </p>

          <dl className="mt-6 flex flex-wrap gap-y-3">
            {stats.map(([value, label], i) => (
              <div key={label} className={`pr-4 sm:pr-6 ${i > 0 ? 'border-l border-white/20 pl-4 sm:pl-6' : ''}`}>
                <dd className="font-display text-2xl font-bold text-white tabular-nums">{value}</dd>
                <dt className="text-xs text-white/65">{label}</dt>
              </div>
            ))}
          </dl>

          <div className="mt-6 flex flex-wrap gap-2">
            <button type="button" onClick={openNewQuest} className={`${pill} bg-white text-[#4a0a18] shadow-[0_8px_24px_rgb(0_0_0/0.35)]`}>
              {t('Misiune nouă')} <span aria-hidden="true">↗</span>
            </button>
            <Link to="/magazin" className={`${pill} border border-white/40 text-white hover:bg-white/10`}>
              <span aria-hidden="true">◈</span> {t('Magazin')}
            </Link>
          </div>
          {me.achievements.length > 0 && (
            <div className="mt-4">
              <AchievementBadges codes={me.achievements} max={6} />
            </div>
          )}
        </div>

        <div className="relative hidden self-center sm:block">
          <Ring percent={percent}>
            <p className="font-display text-4xl font-bold text-white tabular-nums">{percent}%</p>
            <p className="text-xs text-white/70">{t('spre nivelul {0}', me.level + 1)}</p>
          </Ring>
          <span className="absolute -top-1 -right-1 grid h-14 w-14 place-items-center overflow-hidden rounded-full bg-gradient-to-br from-[#3a0612] to-black ring-4 ring-white/25">
            <HeroPortrait mood={moodForHp(me.hp)} size={56} equipped={me.equipped} appearance={me.appearance} caption={false} />
          </span>
        </div>
      </div>
    </section>
  );
}

const BAR: Record<Difficulty, string> = { EASY: 'bg-heal', MEDIUM: 'bg-coin', HARD: 'bg-blood' };
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** Calendarul săptămânii, cu termenele apropiate. */
export function AgendaCard() {
  const tasks = useActiveTasks();
  const now = new Date();
  const locale = dateLocale();
  const monday = new Date(now);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d;
  });
  const busy = new Set(tasks.map((task) => dayKey(new Date(task.deadlineAt))));
  const today = tasks.filter((task) => dayKey(new Date(task.deadlineAt)) === dayKey(now)).length;
  const next = tasks.slice(0, 3);
  const time = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' });
  const short = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' });

  return (
    <section aria-label={t('Agenda săptămânii')} className="panel flex flex-col rounded-[26px] p-5">
      <div className="flex items-start gap-3">
        <p className="font-display text-5xl leading-none font-bold text-gold tabular-nums">{String(now.getDate()).padStart(2, '0')}</p>
        <div className="min-w-0">
          <p className="font-display font-bold text-ink first-letter:uppercase">
            {new Intl.DateTimeFormat(locale, { weekday: 'long' }).format(now)}
          </p>
          <p className="text-sm text-muted first-letter:uppercase">
            {new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(now)} · {today === 1 ? t('un termen azi') : t('{0} termene azi', today)}
          </p>
        </div>
      </div>

      <ol className="mt-4 grid grid-cols-7 gap-1 rounded-2xl border border-white/10 bg-white/[0.03] p-1.5">
        {week.map((d) => {
          const isToday = dayKey(d) === dayKey(now);
          return (
            <li
              key={d.toISOString()}
              className={`flex flex-col items-center rounded-xl py-1.5 ${
                isToday ? 'bg-gradient-to-b from-[#c2304d] to-[#6e1024] text-white shadow-[0_6px_16px_rgb(142_27_51/0.5)]' : 'text-muted'
              }`}
              aria-current={isToday ? 'date' : undefined}
            >
              <span className="text-[10px] uppercase">{new Intl.DateTimeFormat(locale, { weekday: 'narrow' }).format(d)}</span>
              <span className={`font-display text-sm font-bold ${isToday ? '' : 'text-ink'}`}>{d.getDate()}</span>
              <span className={`mt-0.5 h-1 w-1 rounded-full ${busy.has(dayKey(d)) ? (isToday ? 'bg-white' : 'bg-gold') : 'bg-transparent'}`} />
            </li>
          );
        })}
      </ol>

      <ul className="mt-4 flex-1 space-y-2">
        {next.length === 0 && <li className="py-6 text-center text-sm text-muted">{t('Niciun termen. Odihnește-te, erou.')}</li>}
        {next.map((task, i) => {
          const deadline = new Date(task.deadlineAt);
          const overdue = task.status === 'OVERDUE';
          return (
            <li key={task.id} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-2.5">
              <span className="w-12 shrink-0 text-center text-xs font-bold text-muted tabular-nums">
                {dayKey(deadline) === dayKey(now) ? time.format(deadline) : short.format(deadline)}
              </span>
              <span className={`h-9 w-1 shrink-0 rounded-full ${overdue ? 'bg-blood' : BAR[task.difficulty]}`} aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold text-ink">{task.title}</span>
                <span className={`block text-xs ${overdue ? 'text-blood' : 'text-muted'}`}>
                  {overdue ? t('Restantă') : t(DIFFICULTY_LABELS[task.difficulty])} · {formatRelative(task.deadlineAt)}
                </span>
              </span>
              {i === 0 && !overdue && (
                <span className="rounded-full bg-gold/15 px-2 py-0.5 text-[10px] font-bold text-gold uppercase">{t('Următoarea')}</span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

interface TileProps {
  icon: string;
  label: string;
  value: number;
  suffix?: string;
  note: string;
  chip?: string;
  percent?: number;
  bar?: string;
  featured?: boolean;
}

function Tile({ icon, label, value, suffix, note, chip, percent, bar = 'bg-gold', featured }: TileProps) {
  return (
    <div
      className={`panel tilt flex flex-col rounded-[22px] p-4 sm:p-5 ${featured ? 'border-white/15' : ''}`}
      style={featured ? { background: 'linear-gradient(145deg, #a3203f 0%, #5e0f22 60%, #2a0711 100%)' } : undefined}
    >
      <div className="flex items-center justify-between">
        <span className={`grid h-10 w-10 place-items-center rounded-full text-lg ${featured ? 'bg-white/15' : 'bg-white/[0.06]'}`} aria-hidden="true">
          {icon}
        </span>
        {chip && (
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${featured ? 'bg-white/20 text-white' : 'bg-white/[0.06] text-muted'}`}>{chip}</span>
        )}
      </div>
      <p className={`mt-3 font-display text-2xl font-bold tabular-nums sm:mt-4 sm:text-3xl ${featured ? 'text-white' : 'text-ink'}`}>
        <CountUp value={value} />
        {suffix && <span className={`text-base ${featured ? 'text-white/60' : 'text-muted'}`}>{suffix}</span>}
      </p>
      <p className={`mt-1 text-sm font-bold ${featured ? 'text-white' : 'text-ink'}`}>{label}</p>
      <p className={`text-xs ${featured ? 'text-white/70' : 'text-muted'}`}>{note}</p>
      {percent !== undefined && (
        <div className={`mt-4 h-1.5 overflow-hidden rounded-full ${featured ? 'bg-white/20' : 'bg-white/[0.08]'}`} aria-hidden="true">
          <div className={`h-full rounded-full ${bar} transition-[width] duration-1000`} style={{ width: `${Math.min(100, Math.max(0, percent))}%` }} />
        </div>
      )}
    </div>
  );
}

/** Rândul de patru carduri cu viața, Stamina, experiența și aurul. */
export function StatTiles({ me }: { me: MeDto }) {
  const stamina = me.staminaMax - me.staminaUsed;
  return (
    <section aria-label={t('Statistici')} className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      <Tile
        icon="♥"
        label={t('Viață')}
        value={me.hp}
        suffix={` / ${me.hpMax}`}
        note={t('Misiunile ratate te rănesc')}
        chip={me.hpPotions > 0 ? `🧪 ×${me.hpPotions}` : undefined}
        percent={(me.hp / me.hpMax) * 100}
        bar="bg-blood"
      />
      <Tile
        icon="⚡"
        label={t('Stamina')}
        value={stamina}
        suffix={` / ${me.staminaMax}`}
        note={t('XP pe care îl mai poți primi azi')}
        percent={(stamina / me.staminaMax) * 100}
        bar="bg-mana"
      />
      <Tile
        icon="✦"
        label={t('Experiență totală')}
        value={me.xpTotal}
        note={t('{0} / {1} spre nivelul {2}', me.xpInLevel, me.xpToNextLevel, me.level + 1)}
        chip={`×${me.comboMultiplier.toFixed(2)}`}
        percent={(me.xpInLevel / Math.max(1, me.xpToNextLevel)) * 100}
        bar="bg-white"
        featured
      />
      <Tile
        icon="◈"
        label={t('Aur')}
        value={me.coins}
        note={t('Cheltuie-l în Magazin')}
        chip={me.streakFreezes > 0 ? `🧊 ×${me.streakFreezes}` : undefined}
      />
    </section>
  );
}
