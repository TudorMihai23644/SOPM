import { TASK_STATUS_LABELS, type TaskStatus } from '@deadlinehero/shared';
import { t } from '../lib/i18n';

const STYLES: Record<TaskStatus, { icon: string; className: string }> = {
  UPCOMING: { icon: '⚔', className: 'bg-white/[0.06] text-ink' },
  OVERDUE: { icon: '☠', className: 'bg-blood/15 text-blood' },
  COMPLETED: { icon: '✓', className: 'bg-heal/15 text-heal' },
  CANCELLED: { icon: '✕', className: 'bg-white/[0.06] text-muted' },
};

/** Starea are mereu pictogramă și text, nu doar culoare. */
export function StatusBadge({ status }: { status: TaskStatus }) {
  const { icon, className } = STYLES[status];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${className}`}>
      <span aria-hidden="true">{icon}</span>
      {t(TASK_STATUS_LABELS[status])}
    </span>
  );
}
