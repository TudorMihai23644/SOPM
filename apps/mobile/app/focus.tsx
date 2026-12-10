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
import { t } from '../src/lib/i18n';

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
            t('{0} {1} a fost învins!', monster.icon, t(monster.name)) +
              (res.session.rewardXp > 0 ? t(' +{0} XP.', res.session.rewardXp) : res.session.taskId ? t(' (Limita de XP Focus pe azi a fost atinsă.)') : ''),
          );
          setBreakUntil(Date.now() + res.summary.breakMinutes * 60_000);
          if (haptics) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } else {
          setNotice(reason ?? t('Sesiunea a fost întreruptă. Fără bonus, dar nici penalizare.'));
          if (haptics) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        }
      } catch (e) {
        // Sesiunea a fost deja închisă (de exemplu de focus-cleanup): se reîncarcă starea.
        if (e instanceof ApiRequestError && e.body.code === 'FOCUS_NOT_RUNNING') setSession(null);
        setError(e instanceof ApiRequestError ? e.message : t('A apărut o eroare.'));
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
        void end('interrupt', t('Ai ieșit din aplicație {0} de secunde: sesiunea s-a întrerupt.', Math.round(away)));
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
      setError(e instanceof ApiRequestError ? e.message : t('A apărut o eroare.'));
    } finally {
      setBusy(false);
    }
  }

  if (summary.isLoading) return <Loading text={t('Monstrul se apropie…')} />;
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
            <Label>{session.taskTitle ?? t('Concentrare liberă')}</Label>
            <Text
              accessibilityLabel={t('{0}, {1}% viață', t(monster.name), monsterHp)}
              style={{ fontSize: monster.boss ? 120 : 96, transform: [{ scale }] }}
            >
              {monster.icon}
            </Text>
            <Text style={[font.display, { color: colors.ink, fontSize: 18 }]}>{t(monster.name)}</Text>
            <View style={{ alignSelf: 'stretch' }}>
              <StatBar label={t('Viața monstrului')} value={monsterHp} max={100} kind="hp" />
            </View>
            <Text
              accessibilityRole="timer"
              accessibilityLabel={t('Timp rămas {0}', clock(remaining))}
              style={[font.display, { color: colors.gold, fontSize: 56, fontVariant: ['tabular-nums'] }]}
            >
              {clock(remaining)}
            </Text>
            <Body muted>{t('Rămâi în aplicație: după 15 secunde în fundal sesiunea se întrerupe.')}</Body>
          </View>
        </Card>
        <FormError message={error} />
        <Button title={t('Renunță la sesiune')} variant="danger" loading={busy} onPress={() => void end('interrupt')} />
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
          <Label>{t('Pauză')}</Label>
          <Text style={[font.display, { color: colors.gold, fontSize: 40 }]}>{clock(breakLeft)}</Text>
          <Button title={t('Sari peste pauză')} variant="ghost" onPress={() => setBreakUntil(null)} />
        </Card>
      )}

      <Card>
        <Label>{t('Durată')}</Label>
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
              <Text style={{ color: minutes === m ? colors.gold : colors.ink, fontWeight: '800' }}>{m}{' '}{t('min')}</Text>
            </Pressable>
          ))}
        </View>

        <Label>{t('Activitate')}</Label>
        <Pressable
          accessibilityRole="radio"
          accessibilityState={{ selected: taskId === null }}
          onPress={() => setTaskId(null)}
          style={{ minHeight: TOUCH, justifyContent: 'center' }}
        >
          <Text style={{ color: taskId === null ? colors.gold : colors.ink, fontWeight: taskId === null ? '800' : '400' }}>
            {taskId === null ? '● ' : '○ '}{t('Fără activitate (fără XP, dar contează pentru realizări)')}
          </Text>
        </Pressable>
        {tasks.map((task) => (
          <Pressable
            key={task.id}
            accessibilityRole="radio"
            accessibilityState={{ selected: taskId === task.id }}
            onPress={() => setTaskId(task.id)}
            style={{ minHeight: TOUCH, justifyContent: 'center' }}
          >
            <Text style={{ color: taskId === task.id ? colors.gold : colors.ink, fontWeight: taskId === task.id ? '800' : '400' }}>
              {taskId === task.id ? '● ' : '○ '}
              {task.title} · {t(DIFFICULTY_LABELS[task.difficulty])}
              {task.status === 'OVERDUE' ? t(' · restantă') : ''}
            </Text>
          </Pressable>
        ))}
        <Body muted>
          {selected
            ? t('Recompensă la final: +{0} XP (sub plafonul Stamina).', xp)
            : t('Alege o activitate pentru bonusul de XP.')}
          {data ? t(' Sesiuni recompensate azi: {0}/{1}.', data.rewardedToday, data.rewardedPerDay) : ''}
        </Body>
        <Button title={t('Pornește Focus · {0} min', minutes)} loading={busy} onPress={() => void start()} />
      </Card>

      {data && (
        <Card>
          <Label>{t('Azi')}</Label>
          <Body>
            {data.completedToday}{' '}{t('sesiuni complete ·')}{' '}{data.completedTotal}{' '}{t('în total')}
          </Body>
          {data.recent.slice(0, 5).map((s) => (
            <Body key={s.id} muted>
              {s.status === 'COMPLETED' ? '✓' : s.status === 'RUNNING' ? '…' : '✕'} {Math.round(s.plannedSeconds / 60)}{' '}{t('min ·')}{' '}
              {s.taskTitle ?? t('fără activitate')}
              {s.rewardXp > 0 ? t(' · +{0} XP', s.rewardXp) : ''}
            </Body>
          ))}
        </Card>
      )}
      <Button title={t('Înapoi')} variant="ghost" onPress={() => router.back()} />
    </Screen>
  );
}
