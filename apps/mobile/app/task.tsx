import {
  createTaskSchema,
  DEFAULT_GAME_CONFIG,
  DIFFICULTY_LABELS,
  updateTaskSchema,
  type Difficulty,
  type Recurrence,
  type Page,
  type TaskDto,
  type UpdateTaskInput,
} from '@deadlinehero/shared';
import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform } from 'react-native';
import { DeadlineField } from '../src/components/DeadlineField';
import { DifficultyPicker } from '../src/components/DifficultyPicker';
import { RecurrencePicker, SubtaskChecklist } from '../src/components/Subtasks';
import { Body, Button, Field, FormError, Notice, Screen } from '../src/components/ui';
import { api, fieldErrors } from '../src/lib/api';
import { validate } from '../src/lib/form';
import { ACTIVE_TASKS_KEY, defaultDeadline, refreshTaskData } from '../src/lib/queries';
import { t } from '../src/lib/i18n';

/** Crearea unei misiuni, sau editarea ei când primește ?id=. */
export default function TaskScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const queryClient = useQueryClient();
  const task = id ? queryClient.getQueryData<Page<TaskDto>>(ACTIVE_TASKS_KEY)?.items.find((t) => t.id === id) : undefined;

  const [values, setValues] = useState({
    title: task?.title ?? '',
    description: task?.description ?? '',
    deadline: task ? new Date(task.deadlineAt) : defaultDeadline(),
    difficulty: (task?.difficulty ?? 'MEDIUM') as Difficulty,
    recurrence: (task?.recurrence ?? null) as Recurrence | null,
    steps: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  if (id && !task) {
    return (
      <Screen edges={['bottom']}>
        <Notice tone="gold" message={t('Misiunea nu mai este activă.')} />
        <Button title={t('Înapoi')} onPress={() => router.back()} />
      </Screen>
    );
  }

  const deadlineChanged = task ? new Date(task.deadlineAt).getTime() !== values.deadline.getTime() : false;
  const postponing = task && deadlineChanged && values.deadline.getTime() > new Date(task.deadlineAt).getTime();

  async function submit() {
    const deadlineAt = values.deadline.toISOString();
    const tooSoon = values.deadline.getTime() < Date.now() + DEFAULT_GAME_CONFIG.minDeadlineLeadSeconds * 1000;
    let clientErrors: Record<string, string>;
    let send: () => Promise<unknown>;

    if (task) {
      const patch: UpdateTaskInput = {};
      if (values.title !== task.title) patch.title = values.title;
      if (values.description !== (task.description ?? '')) patch.description = values.description;
      if (deadlineChanged) patch.deadlineAt = deadlineAt;
      if (values.recurrence !== task.recurrence) patch.recurrence = values.recurrence;
      if (Object.keys(patch).length === 0) return router.back();
      clientErrors = validate(updateTaskSchema, patch).errors;
      send = () => api.tasks.update(task.id, patch);
    } else {
      const steps = values.steps
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
      const input = {
        title: values.title,
        description: values.description,
        deadlineAt,
        difficulty: values.difficulty,
        ...(values.recurrence ? { recurrence: values.recurrence } : {}),
        ...(steps.length ? { subtasks: steps } : {}),
      };
      clientErrors = validate(createTaskSchema, input).errors;
      send = () => api.tasks.create(input);
    }
    if ((!task || deadlineChanged) && tooSoon) clientErrors.deadlineAt ??= t('Termenul trebuie să fie în viitor');
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length > 0) return;

    setBusy(true);
    try {
      await send();
      await refreshTaskData(queryClient);
      router.back();
    } catch (error) {
      setErrors(fieldErrors(error));
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen edges={['bottom']}>
        <FormError message={errors.form} />
        <Field
          label={t('Titlu')}
          value={values.title}
          error={errors.title}
          maxLength={120}
          autoFocus={!task}
          placeholder={t('Ex.: Proiect SOPM, capitolul 3')}
          onChangeText={(title) => setValues({ ...values, title })}
        />
        <Field
          label={t('Descriere (opțional)')}
          value={values.description}
          error={errors.description}
          maxLength={2000}
          multiline
          onChangeText={(description) => setValues({ ...values, description })}
        />
        <DeadlineField value={values.deadline} error={errors.deadlineAt} onChange={(deadline) => setValues({ ...values, deadline })} />
        {task ? (
          <Body muted>
            {postponing
              ? task.postponesLeft > 0
                ? t('Amânare: recompensa scade la {0}%. Mai poți amâna de {1} ori.', DEFAULT_GAME_CONFIG.postponeMultiplier * 100, task.postponesLeft)
                : t('Nu mai poți amâna această misiune.')
              : t('Dificultatea ({0}) nu se mai schimbă după creare.', DIFFICULTY_LABELS[values.difficulty])}
          </Body>
        ) : (
          <DifficultyPicker value={values.difficulty} error={errors.difficulty} onChange={(difficulty) => setValues({ ...values, difficulty })} />
        )}
        <RecurrencePicker value={values.recurrence} onChange={(recurrence) => setValues({ ...values, recurrence })} />
        {values.recurrence && <Body muted>{t('Când o termini, o abandonezi sau o ratezi, apare următoarea, la aceeași oră.')}</Body>}
        {task ? (
          <SubtaskChecklist task={task} editable />
        ) : (
          <Field
            label={t('Pași (opțional, câte unul pe rând)')}
            value={values.steps}
            error={errors.subtasks}
            multiline
            onChangeText={(steps) => setValues({ ...values, steps })}
          />
        )}
        <Button title={task ? t('Salvează') : t('Adaugă misiunea')} loading={busy} onPress={() => void submit()} />
        {task && (
          <Button
            title={t('⏱ Focus pe această misiune')}
            variant="secondary"
            onPress={() => router.replace({ pathname: '/focus', params: { taskId: task.id } })}
          />
        )}
        <Button title={t('Renunță')} variant="ghost" onPress={() => router.back()} />
      </Screen>
    </KeyboardAvoidingView>
  );
}
