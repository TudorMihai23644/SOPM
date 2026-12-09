import {
  DEFAULT_GAME_CONFIG,
  DIFFICULTY_LABELS,
  focusMonster,
  type FocusActionResponse,
  type FocusSessionDto,
  type Page,
  type TaskDto,
} from '@deadlinehero/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Pressable, Text, View } from 'react-native';
import { Body, Button, Card, FormError, Label, Loading, Notice, Screen, StatBar } from '../src/components/ui';
import { api, ApiRequestError } from '../src/lib/api';
import { ACTIVE_TASKS_KEY } from '../src/lib/queries';
import { font, radius, space, TOUCH, useTheme } from '../src/lib/theme';

const config = DEFAULT_GAME_CONFIG;
const DURATIONS = [15, 25, 35, 50];

function clock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** Ține ecranul aprins doar cât timp e montat (în timpul sesiunii). */
function KeepAwake() {
  useKeepAwake();
  return null;
}

/**
 * Modul Focus (Pomodoro): cronometrul rulează pe telefon, monstrul pierde viață cât timp
 * utilizatorul rămâne concentrat. Serverul decide la final dacă sesiunea e completă.
 * Peste 15 secunde în fundal, sesiunea se întrerupe (fără bonus, fără penalizare).
 */
export default function FocusScreen() {
  const { taskId: initialTaskId } = useLocalSearchParams<{ taskId?: string }>();
  const { colors, settings, reduceMotion } = useTheme();
  const queryClient = useQueryClient();
  const tasks = queryClient.getQueryData<Page<TaskDto>>(ACTIVE_TASKS_KEY)?.items.filter((t) => t.status !== 'COMPLETED') ?? [];
  const summary = useQuery({ queryKey: ['focus'], queryFn: api.focus.history });

  const [taskId, setTaskId] = useState<string | null>(initialTaskId ?? null);
  const [minutes, setMinutes] = useState(config.focusDefaultMinutes);
  const [session, setSession] = useState<FocusSessionDto | null>(null);
  const [now, setNow] = useState(Date.now());
  const [breakUntil, setBreakUntil] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const finishing = useRef(false);
  const backgroundSince = useRef<number | null>(null);
  const haptics = !settings.calm;

  // O sesiune rămasă deschisă (aplicația a fost închisă) se reia de unde a rămas.
  useEffect(() => {
    if (!session && summary.data?.running) setSession(summary.data.running);
  }, [summary.data, session]);

  const apply = useCallback(
    (res: FocusActionResponse) => {
      queryClient.setQueryData(['focus'], res.summary);
      queryClient.setQueryData(['me'], res.user);
    },
    [queryClient],
  );

  const end = useCallback(
    async (kind: 'finish' | 'interrupt', reason?: string) => {
      if (!session || finishing.current) return;
      finishing.current = true;
      setBusy(true);
      try {
        const res = kind === 'finish' ? await api.focus.finish(session.id) : await api.focus.interrupt(session.id);
        apply(res);
        setSession(null);
        if (res.session.status === 'COMPLETED') {
          const monster = focusMonster(res.session.difficulty);
          setNotice(
            `${monster.icon} ${monster.name} a fost învins!` +
              (res.session.rewardXp > 0 ? ` +${res.session.rewardXp} XP.` : res.session.taskId ? ' (Limita de XP Focus pe azi a fost atinsă.)' : ''),
          );
          setBreakUntil(Date.now() + res.summary.breakMinutes * 60_000);
          if (haptics) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } else {
          setNotice(reason ?? 'Sesiunea a fost întreruptă. Fără bonus, dar nici penalizare.');
          if (haptics) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        }
      } catch (e) {
        // Sesiunea a fost deja închisă (de exemplu de focus-cleanup): se reîncarcă starea.
        if (e instanceof ApiRequestError && e.body.code === 'FOCUS_NOT_RUNNING') setSession(null);
        setError(e instanceof ApiRequestError ? e.message : 'A apărut o eroare.');
        void summary.refetch();
      } finally {
        finishing.current = false;
        setBusy(false);
      }
    },
    [session, apply, haptics, summary],
  );

  // Ticăitul cronometrului.
  useEffect(() => {
    if (!session && !breakUntil) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [session, breakUntil]);

  const remaining = session ? (Date.parse(session.startedAt) + session.plannedSeconds * 1000 - now) / 1000 : 0;
  useEffect(() => {
    if (session && remaining <= 0) void end('finish');
  }, [session, remaining, end]);

  // Regula de fundal: peste 15 secunde în afara aplicației, sesiunea se întrerupe.
  useEffect(() => {
    if (!session) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') {
        backgroundSince.current ??= Date.now();
        return;
      }
      const away = backgroundSince.current ? (Date.now() - backgroundSince.current) / 1000 : 0;
      backgroundSince.current = null;
      if (away > config.focusBackgroundSeconds) {
        void end('interrupt', `Ai ieșit din aplicație ${Math.round(away)} de secunde: sesiunea s-a întrerupt.`);
      }
    });
    return () => sub.remove();
  }, [session, end]);

  async function start() {
    setBusy(true);
    setError(undefined);
    setNotice(null);
    setBreakUntil(null);
    try {
      const res = await api.focus.start({ minutes, ...(taskId ? { taskId } : {}) });
      apply(res);
      setSession(res.session);
      setNow(Date.now());
      if (haptics) void Haptics.selectionAsync();
    } catch (e) {
      setError(e instanceof ApiRequestError ? e.message : 'A apărut o eroare.');
    } finally {
      setBusy(false);
    }
  }

  if (summary.isLoading) return <Loading text="Monstrul se apropie…" />;
  const data = summary.data;

  if (session) {
    const monster = focusMonster(session.difficulty);
    const monsterHp = Math.max(0, Math.round((remaining / session.plannedSeconds) * 100));
    const scale = reduceMotion ? 1 : 0.6 + (monsterHp / 100) * 0.4;
    return (
      <Screen edges={['bottom']}>
        <KeepAwake />
        <Card tone={monster.boss ? 'blood' : 'mana'}>
          <View style={{ alignItems: 'center', gap: space.sm }}>
            <Label>{session.taskTitle ?? 'Concentrare liberă'}</Label>
            <Text
              accessibilityLabel={`${monster.name}, ${monsterHp}% viață`}
              style={{ fontSize: monster.boss ? 120 : 96, transform: [{ scale }] }}
            >
              {monster.icon}
            </Text>
            <Text style={[font.display, { color: colors.ink, fontSize: 18 }]}>{monster.name}</Text>
            <View style={{ alignSelf: 'stretch' }}>
              <StatBar label="Viața monstrului" value={monsterHp} max={100} kind="hp" />
            </View>
            <Text
              accessibilityRole="timer"
              accessibilityLabel={`Timp rămas ${clock(remaining)}`}
              style={[font.display, { color: colors.gold, fontSize: 56, fontVariant: ['tabular-nums'] }]}
            >
              {clock(remaining)}
            </Text>
            <Body muted>Rămâi în aplicație: după 15 secunde în fundal sesiunea se întrerupe.</Body>
          </View>
        </Card>
        <FormError message={error} />
        <Button title="Renunță la sesiune" variant="danger" loading={busy} onPress={() => void end('interrupt')} />
      </Screen>
    );
  }

  const breakLeft = breakUntil ? (breakUntil - now) / 1000 : 0;
  const selected = tasks.find((t) => t.id === taskId);
  const xp = selected ? config.focusXp[selected.difficulty] : 0;

  return (
    <Screen edges={['bottom']}>
      <Notice message={notice} />
      <FormError message={error} />
      {breakLeft > 0 && (
        <Card tone="gold">
          <Label>Pauză</Label>
          <Text style={[font.display, { color: colors.gold, fontSize: 40 }]}>{clock(breakLeft)}</Text>
          <Button title="Sari peste pauză" variant="ghost" onPress={() => setBreakUntil(null)} />
        </Card>
      )}

      <Card>
        <Label>Durată</Label>
        <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
          {DURATIONS.map((m) => (
            <Pressable
              key={m}
              accessibilityRole="radio"
              accessibilityState={{ selected: minutes === m }}
              onPress={() => setMinutes(m)}
              style={{
                minHeight: TOUCH,
                minWidth: 64,
                justifyContent: 'center',
                alignItems: 'center',
                borderRadius: radius.sm,
                borderWidth: 2,
                borderColor: minutes === m ? colors.gold : colors.line,
                backgroundColor: minutes === m ? colors.panel2 : 'transparent',
              }}
            >
              <Text style={{ color: minutes === m ? colors.gold : colors.ink, fontWeight: '800' }}>{m} min</Text>
            </Pressable>
          ))}
        </View>

        <Label>Activitate</Label>
        <Pressable
          accessibilityRole="radio"
          accessibilityState={{ selected: taskId === null }}
          onPress={() => setTaskId(null)}
          style={{ minHeight: TOUCH, justifyContent: 'center' }}
        >
          <Text style={{ color: taskId === null ? colors.gold : colors.ink, fontWeight: taskId === null ? '800' : '400' }}>
            {taskId === null ? '● ' : '○ '}Fără activitate (fără XP, dar contează pentru realizări)
          </Text>
        </Pressable>
        {tasks.map((t) => (
          <Pressable
            key={t.id}
            accessibilityRole="radio"
            accessibilityState={{ selected: taskId === t.id }}
            onPress={() => setTaskId(t.id)}
            style={{ minHeight: TOUCH, justifyContent: 'center' }}
          >
            <Text style={{ color: taskId === t.id ? colors.gold : colors.ink, fontWeight: taskId === t.id ? '800' : '400' }}>
              {taskId === t.id ? '● ' : '○ '}
              {t.title} · {DIFFICULTY_LABELS[t.difficulty]}
              {t.status === 'OVERDUE' ? ' · restantă' : ''}
            </Text>
          </Pressable>
        ))}
        <Body muted>
          {selected
            ? `Recompensă la final: +${xp} XP (sub plafonul Stamina).`
            : 'Alege o activitate pentru bonusul de XP.'}
          {data ? ` Sesiuni recompensate azi: ${data.rewardedToday}/${data.rewardedPerDay}.` : ''}
        </Body>
        <Button title={`Pornește Focus · ${minutes} min`} loading={busy} onPress={() => void start()} />
      </Card>

      {data && (
        <Card>
          <Label>Azi</Label>
          <Body>
            {data.completedToday} sesiuni complete · {data.completedTotal} în total
          </Body>
          {data.recent.slice(0, 5).map((s) => (
            <Body key={s.id} muted>
              {s.status === 'COMPLETED' ? '✓' : s.status === 'RUNNING' ? '…' : '✕'} {Math.round(s.plannedSeconds / 60)} min ·{' '}
              {s.taskTitle ?? 'fără activitate'}
              {s.rewardXp > 0 ? ` · +${s.rewardXp} XP` : ''}
            </Body>
          ))}
        </Card>
      )}
      <Button title="Înapoi" variant="ghost" onPress={() => router.back()} />
    </Screen>
  );
}
