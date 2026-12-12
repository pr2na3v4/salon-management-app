import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { loadPreferences, savePreferences } from '@/data/preferencesRepository';
import { getDailySummary, getRangeSummary, getOutstandingForEntry } from '@/domain/ledger';
import { formatINR, localDateString } from '@/domain/format';
import type { SalonData } from '@/domain/models';

const OWNER = 'salon-cashflow-v2';
const TEST_OWNER = 'salon-cashflow-test';
const reminderKinds = ['daily-summary', 'daily-close', 'unpaid', 'weekly-totals', 'weekly-backup'] as const;
export type ReminderKind = typeof reminderKinds[number];
export type ReminderStatus = {
  permissionGranted: boolean;
  remindersEnabled: boolean;
  scheduledCounts: Record<ReminderKind, number>;
  nextScheduledAt: Record<ReminderKind, string | null>;
  lastError: string | null;
};
let lastRefreshError: string | null = null;
let refreshQueue: Promise<void> = Promise.resolve();

async function prepareChannel() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('salon-reminders', {
      name: 'Salon reminders', importance: 5,
    });
  }
}

export async function requestLocalNotificationPermission(): Promise<boolean> {
  await prepareChannel();
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted;
}

export async function getReminderStatus(): Promise<ReminderStatus> {
  const [permissions, scheduled, preferences] = await Promise.all([
    Notifications.getPermissionsAsync(),
    Notifications.getAllScheduledNotificationsAsync(),
    loadPreferences(),
  ]);
  const scheduledCounts: Record<ReminderKind, number> = {
    'daily-summary': 0, 'daily-close': 0, unpaid: 0, 'weekly-totals': 0, 'weekly-backup': 0,
  };
  const nextScheduledAt: Record<ReminderKind, string | null> = {
    'daily-summary': null, 'daily-close': null, unpaid: null, 'weekly-totals': null, 'weekly-backup': null,
  };
  for (const request of scheduled) {
    if (!owned(request)) continue;
    const kind = request.content.data?.kind;
    if (typeof kind !== 'string' || !reminderKinds.includes(kind as ReminderKind)) continue;
    const reminderKind = kind as ReminderKind;
    scheduledCounts[reminderKind] += 1;
    const nextAt = getNextScheduledAt(request.trigger);
    if (nextAt && (!nextScheduledAt[reminderKind] || nextAt < nextScheduledAt[reminderKind]!)) {
      nextScheduledAt[reminderKind] = nextAt;
    }
  }
  return { permissionGranted: permissions.granted, remindersEnabled: preferences.notificationsEnabled, scheduledCounts, nextScheduledAt, lastError: lastRefreshError };
}

function getNextScheduledAt(trigger: Notifications.NotificationRequest['trigger']): string | null {
  if (!trigger || typeof trigger !== 'object') return null;
  const fields = trigger as unknown as Record<string, unknown>;
  const now = new Date();
  let next: Date | null = null;
  if (fields.type === 'date') {
    const timestamp = typeof fields.timestamp === 'number' ? fields.timestamp : typeof fields.date === 'number' ? fields.date : null;
    const dateValue = fields.date instanceof Date ? fields.date : null;
    if (timestamp !== null) next = new Date(timestamp < 100_000_000_000 ? timestamp * 1000 : timestamp);
    else if (dateValue) next = dateValue;
  } else if ((fields.type === 'daily' || fields.type === 'weekly') && typeof fields.hour === 'number' && typeof fields.minute === 'number') {
    next = new Date(now);
    next.setHours(fields.hour, fields.minute, 0, 0);
    if (fields.type === 'weekly' && typeof fields.weekday === 'number') {
      const targetDay = fields.weekday - 1;
      let days = (targetDay - now.getDay() + 7) % 7;
      if (days === 0 && next.getTime() <= now.getTime()) days = 7;
      next.setDate(next.getDate() + days);
    } else if (next.getTime() <= now.getTime()) {
      next.setDate(next.getDate() + 1);
    }
  }
  return next && next.getTime() > now.getTime() ? next.toISOString() : null;
}

export async function sendTestReminder(): Promise<void> {
  if (!(await requestLocalNotificationPermission())) throw new Error('Allow Salon Cashflow notifications in your phone settings, then try again.');
  await Notifications.scheduleNotificationAsync({
    content: { title: 'Salon Cashflow test reminder', body: 'Your phone can show Salon Cashflow notifications.', data: { owner: TEST_OWNER, kind: 'test' } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 5, ...(Platform.OS === 'android' ? { channelId: 'salon-reminders' } : {}) },
  });
}

function owned(request: Notifications.NotificationRequest): boolean {
  return request.content.data?.owner === OWNER;
}

function trigger(hour: number, minute: number): Notifications.WeeklyTriggerInput {
  return {
    type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
    weekday: 7,
    hour,
    minute,
    ...(Platform.OS === 'android' ? { channelId: 'salon-reminders' } : {}),
  };
}

async function schedule(
  kind: string,
  title: string,
  body: string,
  time: string,
  extra: Record<string, string> = {},
): Promise<string> {
  const [hour, minute] = time.split(':').map(Number);
  return Notifications.scheduleNotificationAsync({
    content: { title, body, data: { owner: OWNER, kind, ...extra } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute, ...(Platform.OS === 'android' ? { channelId: 'salon-reminders' } : {}) },
  });
}

async function scheduleWeekly(kind: string, title: string, body: string, time: string, destination: string) {
  const [hour, minute] = time.split(':').map(Number);
  await Notifications.scheduleNotificationAsync({
    content: { title, body, data: { owner: OWNER, kind, destination } },
    trigger: trigger(hour, minute),
  });
}

async function scheduleCashflowSummaries(data: SalonData, time: string): Promise<void> {
  const [hour, minute] = time.split(':').map(Number);
  const today = new Date();
  for (let offset = 0; offset < 14; offset += 1) {
    const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset);
    day.setHours(hour, minute, 0, 0);
    if (day.getTime() <= Date.now()) continue;
    const date = localDateString(day);
    const summary = getDailySummary(data, date);
    await Notifications.scheduleNotificationAsync({
      content: {
        title: `Cashflow summary · ${date}`,
        body: `Cash ${formatINR(summary.cashReceived)} · Online ${formatINR(summary.onlineReceived)} · Expenses ${formatINR(summary.expenses)}`,
        data: { owner: OWNER, kind: 'daily-summary', date, destination: '/(tabs)/index' },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: day, ...(Platform.OS === 'android' ? { channelId: 'salon-reminders' } : {}) },
    });
  }
}

function weeklyRange(now = new Date()): { start: string; end: string } {
  const startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
  const endDate = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + 6);
  return { start: localDateString(startDate), end: localDateString(endDate) };
}

function makeDueAt(createdAt: string, days: number, time: string): Date {
  const created = new Date(createdAt);
  const due = new Date(created.getFullYear(), created.getMonth(), created.getDate() + days);
  const [hour, minute] = time.split(':').map(Number);
  due.setHours(hour, minute, 0, 0);
  return due;
}

async function syncReminders(data: SalonData): Promise<void> {
  const preferences = await loadPreferences();
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const existing = scheduled.filter(owned);
  const granted = (await Notifications.getPermissionsAsync()).granted;
  if (!preferences.notificationsEnabled || !granted) {
    await Promise.all(existing.map((item) => Notifications.cancelScheduledNotificationAsync(item.identifier)));
    return;
  }

  await prepareChannel();
  const weekly = weeklyRange();
  const weeklyTotals = getRangeSummary(data, weekly.start, weekly.end);
  const keepBalance = new Set<string>();
  const currentBalanceIds = new Set(data.workEntries.filter((entry) => getOutstandingForEntry(entry, data.recoveries) > 0).map((entry) => entry.id));
  const presented = await Notifications.getPresentedNotificationsAsync();
  const alreadyPresented = new Set(presented
    .filter((item) => item.request.content.data?.owner === OWNER)
    .map((item) => item.request.content.data?.entryId)
    .filter((id): id is string => typeof id === 'string'));
  const notifiedIds = new Set(preferences.notifiedBalanceIds);
  for (const id of alreadyPresented) notifiedIds.add(id);
  for (const entry of data.workEntries) {
    if (!currentBalanceIds.has(entry.id) || !preferences.unpaid.enabled) continue;
    const dueAt = makeDueAt(entry.createdAt, preferences.unpaid.days, preferences.unpaid.time);
    const dueKey = String(dueAt.getTime());
    const balanceAmount = getOutstandingForEntry(entry, data.recoveries);
    const currentRequest = existing.find((item) => item.content.data?.kind === 'unpaid' && item.content.data?.entryId === entry.id && item.content.data?.dueAt === dueKey && item.content.data?.amount === String(balanceAmount));
    if (currentRequest) {
      keepBalance.add(currentRequest.identifier);
      continue;
    }
    if (notifiedIds.has(entry.id)) continue;
    const when = dueAt.getTime() > Date.now() ? dueAt : new Date(Date.now() + 60_000);
    const identifier = await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Review an unpaid balance',
        body: `${entry.customerName || 'A customer'} has ${formatINR(balanceAmount)} still due. Open Balances to review it.`,
        data: { owner: OWNER, kind: 'unpaid', entryId: entry.id, destination: '/(tabs)/balances', dueAt: dueKey, amount: String(balanceAmount) },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when, ...(Platform.OS === 'android' ? { channelId: 'salon-reminders' } : {}) },
    });
    if (dueAt.getTime() <= Date.now()) {
      notifiedIds.add(entry.id);
      keepBalance.add(identifier);
    }
  }

  await Promise.all(existing.filter((item) => item.content.data?.kind === 'unpaid' && !keepBalance.has(item.identifier)).map((item) => Notifications.cancelScheduledNotificationAsync(item.identifier)));
  const replaceKinds = new Set(['daily-summary', 'daily-close', 'weekly-totals', 'weekly-backup']);
  await Promise.all(existing.filter((item) => replaceKinds.has(String(item.content.data?.kind))).map((item) => Notifications.cancelScheduledNotificationAsync(item.identifier)));

  if (preferences.dailySummary.enabled) {
    await scheduleCashflowSummaries(data, preferences.dailySummary.time);
  }
  if (preferences.dailyClose.enabled) {
    await schedule('daily-close', 'Close out the salon day', 'Record any remaining expenses and review today’s cashflow.', preferences.dailyClose.time, { destination: '/(tabs)/expenses' });
  }
  if (preferences.weeklyTotals.enabled) {
    await scheduleWeekly('weekly-totals', `This week · ${formatINR(weeklyTotals.totalReceived)} received`, `Cash ${formatINR(weeklyTotals.cashReceived)} · Online ${formatINR(weeklyTotals.onlineReceived)} · Sunday through Saturday`, preferences.weeklyTotals.time, '/reports');
  }
  if (preferences.weeklyBackup.enabled) {
    await scheduleWeekly('weekly-backup', 'Save your salon Excel backup', 'Open Backup & settings to save an up-to-date .xlsx copy.', preferences.weeklyBackup.time, '/settings');
  }
  const retainedNotifiedIds = [...notifiedIds].filter((id) => currentBalanceIds.has(id));
  if (retainedNotifiedIds.length !== preferences.notifiedBalanceIds.length || retainedNotifiedIds.some((id) => !preferences.notifiedBalanceIds.includes(id))) {
    await savePreferences({ ...preferences, notifiedBalanceIds: retainedNotifiedIds });
  }
}

export function refreshSalonReminders(data: SalonData): Promise<void> {
  const current = refreshQueue.then(async () => {
    try {
      await syncReminders(data);
      lastRefreshError = null;
    } catch (error) {
      lastRefreshError = error instanceof Error ? error.message : 'Phone reminders could not be scheduled.';
      throw error;
    }
  });
  refreshQueue = current.catch(() => undefined);
  return current;
}
