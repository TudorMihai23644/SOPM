import { MAX_SUBTASKS, RECURRENCE_LABELS, RECURRENCES, type Page, type Recurrence, type TaskDto } from '@deadlinehero/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { api, ApiRequestError } from '../lib/api';
import { useOnline } from '../lib/offline';
import { ACTIVE_TASKS_KEY } from '../lib/queries';
import { radius, space, TOUCH, useTheme } from '../lib/theme';
import { Button, Field, FormError, Label } from './ui';
import { t } from '../lib/i18n';

/** Alegerea repetării: o singură dată, zilnic, în zilele lucrătoare, săptămânal. */
export function RecurrencePicker({ value, onChange }: { value: Recurrence | null; onChange: (value: Recurrence | null) => void }) {
  const { colors } = useTheme();
  const options: [Recurrence | null, string][] = [[null, t('O dată')], ...RECURRENCES.map((r): [Recurrence, string] => [r, t(RECURRENCE_LABELS[r])])];
  return (
    <View style={{ gap: space.xs }}>
      <Label>{t('Se repetă')}</Label>
      <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {options.map(([key, label]) => {
          const selected = value === key;
          return (
            <Pressable
              key={label}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => onChange(key)}
              style={{
                minHeight: TOUCH,
                paddingHorizontal: space.md,
                justifyContent: 'center',
                borderRadius: radius.sm,
                borderWidth: 2,
                borderColor: selected ? colors.gold : colors.line,
                backgroundColor: selected ? colors.panel2 : 'transparent',
              }}
            >
              <Text style={{ color: selected ? colors.gold : colors.ink, fontWeight: '700' }}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Pașii unei misiuni active: bifare (și, cu `editable`, adăugare și ștergere). Nu aduc XP. */
export function SubtaskChecklist({ task, editable = false }: { task: TaskDto; editable?: boolean }) {
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const [current, setCurrent] = useState(task);
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const online = useOnline();
  const active = (current.status === 'UPCOMING' || current.status === 'OVERDUE') && online;

  async function run(action: () => Promise<TaskDto>) {
    setBusy(true);
    setError(undefined);
    try {
      const updated = await action();
      setCurrent(updated);
      queryClient.setQueryData<Page<TaskDto>>(ACTIVE_TASKS_KEY, (page) =>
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

  if (current.subtasks.length === 0 && !editable) return null;
  const done = current.subtasks.filter((s) => s.done).length;

  return (
    <View style={{ gap: space.xs }}>
      {current.subtasks.length > 0 && (
        <Label>
          {t('Pași')}{' '}{done}/{current.subtasks.length}
        </Label>
      )}
      {current.subtasks.map((s) => (
        <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: s.done, disabled: !active || busy }}
            disabled={!active || busy}
            onPress={() => void run(() => api.tasks.updateSubtask(current.id, s.id, { done: !s.done }))}
            style={{ flex: 1, minHeight: TOUCH, flexDirection: 'row', alignItems: 'center', gap: space.sm }}
          >
            <Text style={{ color: s.done ? colors.heal : colors.muted, fontSize: 20 }}>{s.done ? '☑' : '☐'}</Text>
            <Text style={{ color: s.done ? colors.muted : colors.ink, textDecorationLine: s.done ? 'line-through' : 'none', flex: 1 }}>
              {s.title}
            </Text>
          </Pressable>
          {editable && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('Șterge pasul {0}', s.title)}
              disabled={busy}
              onPress={() => void run(() => api.tasks.removeSubtask(current.id, s.id))}
              style={{ minHeight: TOUCH, minWidth: TOUCH, alignItems: 'center', justifyContent: 'center' }}
            >
              <Text style={{ color: colors.blood, fontSize: 16 }}>✕</Text>
            </Pressable>
          )}
        </View>
      ))}
      {editable && active && current.subtasks.length < MAX_SUBTASKS && (
        <View style={{ gap: space.xs }}>
          <Field label={t('Pas nou')} value={title} maxLength={120} onChangeText={setTitle} />
          <Button
            title={t('Adaugă pasul')}
            variant="secondary"
            disabled={!title.trim()}
            loading={busy}
            onPress={() => void run(() => api.tasks.addSubtask(current.id, title.trim())).then((ok) => ok && setTitle(''))}
          />
        </View>
      )}
      <FormError message={error} />
    </View>
  );
}
