import { DEFAULT_GAME_CONFIG, DIFFICULTY_LABELS, RECURRENCE_LABELS, type Difficulty, type TaskDto } from '@deadlinehero/shared';
import type { ReactNode } from 'react';
import { burst } from '../lib/motion';
import { formatDateTime, formatRelative } from '../lib/time';
import { Countdown } from './Countdown';
import { MonsterIcon } from './Portrait';
import { StatusBadge } from './StatusBadge';
import { SubtaskList } from './SubtaskList';
import { t } from '../lib/i18n';

interface TaskCardProps {
  task: TaskDto;
  busy: boolean;
  onComplete: () => void;
  onEdit: () => void;
  onCancel: () => void;
  onDelete: () => void;
}

const DIFFICULTY_STYLE: Record<Difficulty, { chip: string; dot: string }> = {
  EASY: { chip: 'bg-heal/15 text-heal', dot: 'bg-heal' },
  MEDIUM: { chip: 'bg-coin/15 text-coin', dot: 'bg-coin' },
  HARD: { chip: 'bg-blood/15 text-blood', dot: 'bg-blood' },
};

const chip = 'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold';

const svg = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
const ICONS: Record<'edit' | 'abandon' | 'delete', ReactNode> = {
  edit: <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />,
  abandon: <path d="M4 22V4M4 4h12l-2 4 2 4H4" />,
  delete: <path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v5M14 11v5" />,
};

function IconButton({ icon, label, onClick, disabled, danger }: { icon: keyof typeof ICONS; label: string; onClick: () => void; disabled: boolean; danger?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={`grid h-11 w-11 place-items-center rounded-full text-muted transition hover:bg-white/[0.08] disabled:opacity-40 ${danger ? 'hover:text-blood' : 'hover:text-ink'}`}
    >
      <svg {...svg}>{ICONS[icon]}</svg>
    </button>
  );
}

export function TaskCard({ task, busy, onComplete, onEdit, onCancel, onDelete }: TaskCardProps) {
  const active = task.status === 'UPCOMING' || task.status === 'OVERDUE';
  const overdue = task.status === 'OVERDUE';
  const boss = task.difficulty === 'HARD';
  const values = DEFAULT_GAME_CONFIG.difficulty[task.difficulty];
  const style = DIFFICULTY_STYLE[task.difficulty];

  return (
    <li
      className={`panel relative overflow-hidden rounded-[22px] p-4 sm:p-5 ${active ? 'tilt' : 'opacity-70'} ${overdue ? 'border-blood/60' : ''}`}
      style={overdue ? { backgroundImage: 'radial-gradient(90% 120% at 100% 0%, rgb(255 61 79 / 0.14), transparent 60%)' } : undefined}
    >
      <div className="flex items-start gap-3 sm:gap-4">
        {active ? (
          <button
            type="button"
            onClick={(event) => {
              burst(event.currentTarget.closest('li'));
              onComplete();
            }}
            disabled={busy}
            aria-label={t('Marchează „{0}” ca finalizată', task.title)}
            title={t('Misiune îndeplinită')}
            className="group/check grid h-11 w-11 shrink-0 place-items-center rounded-full border-2 border-white/20 bg-white/[0.03] text-transparent transition hover:border-heal hover:bg-heal/15 hover:text-heal disabled:opacity-40"
          >
            <svg {...svg} width={20} height={20} strokeWidth={3}>
              <path d="m5 12 5 5L20 7" />
            </svg>
          </button>
        ) : (
          <span
            className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ${task.status === 'COMPLETED' ? 'bg-heal/20 text-heal' : 'bg-white/[0.06] text-muted'}`}
            aria-hidden="true"
          >
            {task.status === 'COMPLETED' ? '✓' : '✕'}
          </span>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className={`text-[17px] leading-snug font-bold break-words ${active ? 'text-ink' : 'text-muted line-through'}`}>{task.title}</h3>
              <p className="mt-0.5 text-sm text-muted">
                {task.status === 'COMPLETED' && task.completedAt ? (
                  <>{t('Îndeplinită')}{' '}{formatRelative(task.completedAt)}</>
                ) : (
                  <time dateTime={task.deadlineAt}>{formatDateTime(task.deadlineAt)}</time>
                )}
                {task.postponeCount > 0 && <>{' '}{t('· amânată')}{' '}{task.postponeCount === 1 ? t('o dată') : t('de {0} ori', task.postponeCount)}</>}
              </p>
            </div>
            {active && (
              <div className="shrink-0">
                <Countdown deadline={task.deadlineAt} />
              </div>
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className={`${chip} ${style.chip}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} aria-hidden="true" />
              {boss ? t('♛ Boss') : t(DIFFICULTY_LABELS[task.difficulty])}
            </span>
            {task.status !== 'UPCOMING' && <StatusBadge status={task.status} />}
            {task.recurrence && (
              <span className={`${chip} bg-mana/15 text-mana`} title={t('Activitate recurentă: următoarea apariție se creează singură')}>
                ↻ {t(RECURRENCE_LABELS[task.recurrence])}
              </span>
            )}
          </div>

          {task.description && <p className="mt-3 text-sm whitespace-pre-line text-ink/85">{task.description}</p>}
          <SubtaskList task={task} />

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2">
            {active ? (
              overdue ? (
                <p className="text-sm text-blood">
                  {t('Monstrul te-a lovit: −')}{values.hpLoss}{' '}{t('viață. Încă o poți termina pentru 25% experiență.')}
                </p>
              ) : (
                <p className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
                  <span className="sr-only">{t('Răsplată:')}</span>
                  <span className={`${chip} bg-white/[0.06] text-ink`}>+{values.xp} XP</span>
                  <span className={`${chip} bg-coin/15 text-coin`}>◈ {values.coins}</span>
                  <span className="sr-only">{t('· dacă o ratezi:')}</span>
                  <span className={`${chip} bg-blood/10 text-blood`} title={t('Misiunile ratate te rănesc')}>
                    −{values.hpLoss} ♥
                  </span>
                </p>
              )
            ) : (
              <span />
            )}
            <div className="-mr-2 flex">
              {task.status === 'UPCOMING' && <IconButton icon="edit" label={t('Editează')} onClick={onEdit} disabled={busy} />}
              {active && <IconButton icon="abandon" label={t('Abandonează')} onClick={onCancel} disabled={busy} />}
              <IconButton icon="delete" label={t('Șterge')} onClick={onDelete} disabled={busy} danger />
            </div>
          </div>
        </div>

        {overdue && (
          <div className="hidden shrink-0 self-center sm:block" aria-hidden="true">
            <MonsterIcon boss={boss} />
          </div>
        )}
      </div>
    </li>
  );
}
