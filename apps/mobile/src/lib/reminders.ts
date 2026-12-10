import {
  DEFAULT_REMINDER_PREFS,
  parseReminderPrefs,
  planReminders,
  type ReminderPrefs,
  type TaskDto,
} from '@deadlinehero/shared';
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { t } from './i18n';
import { useSyncExternalStore } from 'react';

/**
 * Amintirile locale (Versiunea 2): telefonul programează singur notificările pentru misiunile
 * care urmează. Planul vine din @deadlinehero/shared (planReminders); aici doar se aplică.
 */
const PREFS_KEY = 'reminder-prefs';
const CHANNEL = 'reminders';

let prefs: ReminderPrefs = DEFAULT_REMINDER_PREFS;
let loaded = false;
const listeners = new Set<() => void>();
/** Semnătura ultimului plan aplicat: nu reprogramăm dacă nu s-a schimbat nimic. */
let lastSignature: string | null = null;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

function emit() {
  for (const listener of listeners) listener();
}

export async function loadReminderPrefs(): Promise<ReminderPrefs> {
  if (!loaded) {
    prefs = parseReminderPrefs(await SecureStore.getItemAsync(PREFS_KEY).catch(() => null));
    loaded = true;
    emit();
  }
  return prefs;
}

export async function setReminderPrefs(change: Partial<ReminderPrefs>): Promise<void> {
  prefs = { ...prefs, ...change };
  lastSignature = null;
  emit();
  await SecureStore.setItemAsync(PREFS_KEY, JSON.stringify(prefs)).catch(() => undefined);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  void loadReminderPrefs();
  return () => {
    listeners.delete(listener);
  };
}

export function useReminderPrefs(): ReminderPrefs {
  return useSyncExternalStore(subscribe, () => prefs);
}

/** Cere permisiunea (o singură dată, la nevoie); întoarce dacă notificările sunt permise. */
export async function ensureNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: t('Amintiri pentru misiuni'),
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}

export async function cancelAllReminders(): Promise<void> {
  lastSignature = null;
  await Notifications.cancelAllScheduledNotificationsAsync().catch(() => undefined);
}

/** Aduce notificările programate în acord cu lista de misiuni. */
export async function syncReminders(tasks: TaskDto[], now = new Date()): Promise<number> {
  const current = await loadReminderPrefs();
  const plan = planReminders(tasks, now, current, t);
  const signature = JSON.stringify(plan.map((r) => [r.key, r.at.getTime(), r.title]));
  if (signature === lastSignature) return plan.length;
  lastSignature = signature;

  await Notifications.cancelAllScheduledNotificationsAsync();
  if (plan.length === 0 || !(await ensureNotificationPermission())) return 0;
  for (const reminder of plan) {
    await Notifications.scheduleNotificationAsync({
      identifier: reminder.key,
      content: { title: reminder.title, body: reminder.body, data: { taskId: reminder.taskId }, sound: true },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: reminder.at, channelId: CHANNEL },
    });
  }
  return plan.length;
}

/** O notificare de probă, peste 5 secunde, din ecranul de setări. */
export async function sendTestReminder(): Promise<boolean> {
  if (!(await ensureNotificationPermission())) return false;
  await Notifications.scheduleNotificationAsync({
    content: { title: t('⧗ Amintirile funcționează'), body: t('Așa vei afla când se apropie un termen.'), sound: true },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 5, channelId: CHANNEL },
  });
  return true;
}
