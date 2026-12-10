import { MAX_SUBTASKS, type Page, type TaskDto } from '@deadlinehero/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useId, useState, type FormEvent } from 'react';
import { api, ApiRequestError } from '../lib/api';
import { useOnline } from '../lib/offline';
import { activeTasksQuery } from '../lib/queries';
import { t } from '../lib/i18n';

/** Pașii unei misiuni: bifare, adăugare, ștergere (Versiunea 2). Nu aduc XP; doar arată progresul. */
export function SubtaskList({ task }: { task: TaskDto }) {
  const queryClient = useQueryClient();
  const inputId = useId();
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const online = useOnline();
  const active = (task.status === 'UPCOMING' || task.status === 'OVERDUE') && online;
  const done = task.subtasks.filter((s) => s.done).length;

  async function run(action: () => Promise<TaskDto>) {
    setBusy(true);
    setError(null);
    try {
      const updated = await action();
      queryClient.setQueryData<Page<TaskDto>>(activeTasksQuery.queryKey, (page) =>
        page ? { ...page, items: page.items.map((t) => (t.id === updated.id ? updated : t)) } : page,
      );
      return true;
    } catch (e) {
      setError(e instanceof ApiRequestError ? e.message : t('A apărut o eroare.'));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function add(event: FormEvent) {
    event.preventDefault();
    if (!title.trim()) return;
    if (await run(() => api.tasks.addSubtask(task.id, title.trim()))) setTitle('');
  }

  if (task.subtasks.length === 0 && !active) return null;
  // Offline, pașii se văd, dar nu se pot schimba până revine conexiunea.

  return (
    <div className="mt-3 space-y-1.5">
      {task.subtasks.length > 0 && (
        <>
          <p className="text-xs font-bold text-muted">
            {t('Pași')}{' '}{done}/{task.subtasks.length}
          </p>
          <ul className="space-y-1">
            {task.subtasks.map((s) => (
              <li key={s.id} className="group flex items-center gap-2 text-sm">
                <label className="flex min-h-9 flex-1 cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={s.done}
                    disabled={!active || busy}
                    onChange={() => void run(() => api.tasks.updateSubtask(task.id, s.id, { done: !s.done }))}
                    className="h-4 w-4 accent-[#ea5a72]"
                  />
                  <span className={s.done ? 'text-muted line-through' : 'text-ink'}>{s.title}</span>
                </label>
                {active && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void run(() => api.tasks.removeSubtask(task.id, s.id))}
                    aria-label={t('Șterge pasul „{0}”', s.title)}
                    className="min-h-9 px-2 text-muted opacity-60 hover:text-blood group-hover:opacity-100"
                  >
                    ✕
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      {active && task.subtasks.length < MAX_SUBTASKS && (
        <form onSubmit={add} className="flex gap-2">
          <label htmlFor={inputId} className="sr-only">
            {t('Pas nou pentru „')}{task.title}”
          </label>
          <input
            id={inputId}
            value={title}
            maxLength={120}
            placeholder={t('+ Adaugă un pas')}
            onChange={(e) => setTitle(e.target.value)}
            className="min-h-9 flex-1 rounded-xl border border-dashed border-white/15 bg-transparent px-3 text-sm text-ink outline-none placeholder:text-muted/70 focus:border-solid focus:border-gold focus:bg-white/[0.03]"
          />
          {title.trim() && (
            <button type="submit" disabled={busy} className="min-h-9 rounded-full bg-gold/15 px-3 text-xs font-bold text-gold">
              {t('Adaugă')}
            </button>
          )}
        </form>
      )}
      {error && (
        <p role="alert" className="text-sm text-blood">
          ✖ {error}
        </p>
      )}
    </div>
  );
}
