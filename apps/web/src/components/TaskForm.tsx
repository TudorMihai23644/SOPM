import {
  createTaskSchema,
  DEFAULT_GAME_CONFIG,
  DIFFICULTIES,
  DIFFICULTY_LABELS,
  RECURRENCE_LABELS,
  RECURRENCES,
  updateTaskSchema,
  type Difficulty,
  type Recurrence,
  type TaskDto,
} from '@deadlinehero/shared';
import { useId, useState, type FormEvent } from 'react';
import { serverErrors, validate, type FieldErrors } from '../lib/form-errors';
import { fromLocalInput, toLocalInput } from '../lib/time';
import { Button } from './Button';
import { TextField } from './TextField';
import { t } from '../lib/i18n';

interface TaskFormProps {
  /** Activitatea editată; lipsește la creare. */
  task?: TaskDto;
  onSubmit: (values: Record<string, unknown>) => Promise<unknown>;
  onCancel: () => void;
}

const DIFFICULTY_HINTS: Record<Difficulty, string> = Object.fromEntries(
  DIFFICULTIES.map((d) => {
    const v = DEFAULT_GAME_CONFIG.difficulty[d];
    return [d, t('+{0} XP · ◈ {1} aur · −{2} viață dacă o ratezi', v.xp, v.coins, v.hpLoss)];
  }),
) as Record<Difficulty, string>;

function defaultDeadline(): string {
  const date = new Date(Date.now() + 24 * 60 * 60 * 1000);
  date.setMinutes(0, 0, 0);
  return toLocalInput(date);
}

export function TaskForm({ task, onSubmit, onCancel }: TaskFormProps) {
  const descriptionId = useId();
  const recurrenceId = useId();
  const stepsId = useId();
  const [values, setValues] = useState({
    title: task?.title ?? '',
    description: task?.description ?? '',
    deadline: task ? toLocalInput(new Date(task.deadlineAt)) : defaultDeadline(),
    difficulty: (task?.difficulty ?? 'MEDIUM') as Difficulty,
    recurrence: (task?.recurrence ?? '') as Recurrence | '',
    steps: '',
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const deadlineAt = fromLocalInput(values.deadline);
    const minDeadline = Date.now() + DEFAULT_GAME_CONFIG.minDeadlineLeadSeconds * 1000;
    const deadlineChanged = !task || new Date(deadlineAt).getTime() !== new Date(task.deadlineAt).getTime();

    const recurrence = values.recurrence || null;
    const steps = values.steps
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    const payload: Record<string, unknown> = task
      ? {
          title: values.title,
          description: values.description,
          ...(deadlineChanged ? { deadlineAt } : {}),
          ...(recurrence !== task.recurrence ? { recurrence } : {}),
        }
      : {
          title: values.title,
          description: values.description,
          deadlineAt,
          difficulty: values.difficulty,
          ...(recurrence ? { recurrence } : {}),
          ...(steps.length ? { subtasks: steps } : {}),
        };

    const { data, errors: clientErrors } = task
      ? validate(updateTaskSchema, payload)
      : validate(createTaskSchema, payload);
    if (data && deadlineChanged && new Date(deadlineAt).getTime() < minDeadline) {
      clientErrors.deadlineAt = t('Termenul trebuie să fie în viitor');
    }
    setErrors(clientErrors);
    if (!data || Object.keys(clientErrors).length > 0) return;

    setSubmitting(true);
    try {
      await onSubmit(payload);
    } catch (error) {
      setErrors(serverErrors(error));
    } finally {
      setSubmitting(false);
    }
  }

  const postponeHint = task
    ? task.postponesLeft > 0
      ? t('Mutarea termenului mai târziu contează ca amânare (îți mai rămân {0}) și înjumătățește recompensa.', task.postponesLeft)
      : t('Ai folosit ambele amânări; termenul se mai poate doar apropia.')
    : undefined;

  return (
    <form className="space-y-4" onSubmit={handleSubmit} noValidate>
      {errors.form && (
        <p role="alert" className="rounded-[3px] border-2 border-blood bg-blood/10 px-3 py-2 text-sm text-blood">
          {errors.form}
        </p>
      )}
      <TextField
        label={t('Titlu')}
        value={values.title}
        maxLength={120}
        error={errors.title}
        autoFocus
        onChange={(e) => setValues({ ...values, title: e.target.value })}
      />
      <TextField
        label={t('Termen')}
        type="datetime-local"
        value={values.deadline}
        error={errors.deadlineAt}
        hint={postponeHint}
        onChange={(e) => setValues({ ...values, deadline: e.target.value })}
      />

      {task ? (
        <p className="text-sm text-muted">
          {t('Dificultate:')}{' '}<strong className="text-ink">{t(DIFFICULTY_LABELS[task.difficulty])}</strong>{' '}{t('(nu se mai poate schimba)')}
        </p>
      ) : (
        <fieldset>
          <legend className="mb-1.5 font-display text-xs font-bold tracking-wider text-muted uppercase">{t('Dificultate')}</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {DIFFICULTIES.map((difficulty) => (
              <label
                key={difficulty}
                className={`flex min-h-11 cursor-pointer flex-col rounded-[3px] border-2 px-3 py-2 text-sm transition ${
                  values.difficulty === difficulty
                    ? 'border-gold bg-gold/10 shadow-[0_0_10px_rgb(217_171_74/0.3)]'
                    : 'border-line hover:border-muted'
                }`}
              >
                <span className="flex items-center gap-2 font-bold uppercase">
                  <input
                    type="radio"
                    name="difficulty"
                    value={difficulty}
                    checked={values.difficulty === difficulty}
                    onChange={() => setValues({ ...values, difficulty })}
                    className="accent-[#d9ab4a]"
                  />
                  {difficulty === 'HARD' ? t('♛ Boss') : t(DIFFICULTY_LABELS[difficulty])}
                </span>
                <span className="mt-1 text-xs text-muted">{DIFFICULTY_HINTS[difficulty]}</span>
              </label>
            ))}
          </div>
          {errors.difficulty && <p className="mt-1 text-sm text-blood">✖ {errors.difficulty}</p>}
        </fieldset>
      )}

      <div className="space-y-1.5">
        <label htmlFor={recurrenceId} className="block font-display text-xs font-bold tracking-wider text-muted uppercase">
          {t('Se repetă')}
        </label>
        <select
          id={recurrenceId}
          value={values.recurrence}
          onChange={(e) => setValues({ ...values, recurrence: e.target.value as Recurrence | '' })}
          className="block min-h-11 w-full rounded-[3px] border-2 border-line bg-abyss/70 px-3 text-base text-ink outline-none focus:border-gold"
        >
          <option value="">{t('Nu, o singură dată')}</option>
          {RECURRENCES.map((r) => (
            <option key={r} value={r}>
              {t(RECURRENCE_LABELS[r])}
            </option>
          ))}
        </select>
        <p className="text-xs text-muted">
          {values.recurrence
            ? t('Când o termini, o abandonezi sau o ratezi, apare următoarea, la aceeași oră.')
            : t('Alege o regulă ca misiunea să revină singură.')}
        </p>
        {errors.recurrence && <p className="text-sm text-blood">✖ {errors.recurrence}</p>}
      </div>

      {!task && (
        <div className="space-y-1.5">
          <label htmlFor={stepsId} className="block font-display text-xs font-bold tracking-wider text-muted uppercase">
            {t('Pași')}{' '}<span className="font-normal normal-case">{t('(opțional, câte unul pe rând)')}</span>
          </label>
          <textarea
            id={stepsId}
            rows={3}
            value={values.steps}
            onChange={(e) => setValues({ ...values, steps: e.target.value })}
            className="block w-full rounded-[3px] border-2 border-line bg-abyss/70 px-3 py-2 text-base text-ink outline-none focus:border-gold"
          />
          {errors.subtasks && <p className="text-sm text-blood">✖ {errors.subtasks}</p>}
        </div>
      )}

      <div className="space-y-1.5">
        <label htmlFor={descriptionId} className="block font-display text-xs font-bold tracking-wider text-muted uppercase">
          {t('Descriere')}{' '}<span className="font-normal normal-case">{t('(opțional)')}</span>
        </label>
        <textarea
          id={descriptionId}
          rows={3}
          maxLength={2000}
          value={values.description}
          onChange={(e) => setValues({ ...values, description: e.target.value })}
          className="block w-full rounded-[3px] border-2 border-line bg-abyss/70 px-3 py-2 text-base text-ink outline-none focus:border-gold"
        />
        {errors.description && <p className="text-sm text-blood">✖ {errors.description}</p>}
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="secondary" onClick={onCancel}>
          {t('Renunță')}
        </Button>
        <Button type="submit" loading={submitting}>
          {task ? t('Salvează') : t('Acceptă misiunea')}
        </Button>
      </div>
    </form>
  );
}
