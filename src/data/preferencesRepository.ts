import AsyncStorage from '@react-native-async-storage/async-storage';

const PREFERENCES_KEY = 'salon.cashflow.preferences.v2';

export type ReminderClock = { enabled: boolean; time: string };
export type ReminderPreferences = {
  notificationsEnabled: boolean;
  dailySummary: ReminderClock;
  dailyClose: ReminderClock;
  unpaid: { enabled: boolean; days: number; time: string };
  weeklyTotals: ReminderClock;
  weeklyBackup: ReminderClock;
  hapticsEnabled: boolean;
  notifiedBalanceIds: string[];
};

export const DEFAULT_PREFERENCES: ReminderPreferences = {
  notificationsEnabled: false,
  dailySummary: { enabled: true, time: '20:00' },
  dailyClose: { enabled: true, time: '20:30' },
  unpaid: { enabled: true, days: 3, time: '10:00' },
  weeklyTotals: { enabled: true, time: '10:00' },
  weeklyBackup: { enabled: true, time: '10:15' },
  hapticsEnabled: true,
  notifiedBalanceIds: [],
};

const validTime = (value: unknown, fallback: string) =>
  typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value) ? value : fallback;

export async function loadPreferences(): Promise<ReminderPreferences> {
  const raw = await AsyncStorage.getItem(PREFERENCES_KEY);
  if (!raw) return DEFAULT_PREFERENCES;
  try {
    const saved = JSON.parse(raw) as Partial<ReminderPreferences>;
    const savedDays = saved.unpaid?.days;
    const clock = (key: 'dailySummary' | 'dailyClose' | 'weeklyTotals' | 'weeklyBackup'): ReminderClock => ({
      enabled: typeof saved[key]?.enabled === 'boolean' ? saved[key].enabled : DEFAULT_PREFERENCES[key].enabled,
      time: validTime(saved[key]?.time, DEFAULT_PREFERENCES[key].time),
    });
    return {
      notificationsEnabled: saved.notificationsEnabled === true,
      dailySummary: clock('dailySummary'),
      dailyClose: clock('dailyClose'),
      unpaid: {
        enabled: typeof saved.unpaid?.enabled === 'boolean' ? saved.unpaid.enabled : DEFAULT_PREFERENCES.unpaid.enabled,
        days: typeof savedDays === 'number' && Number.isInteger(savedDays) ? Math.max(1, Math.min(30, savedDays)) : DEFAULT_PREFERENCES.unpaid.days,
        time: validTime(saved.unpaid?.time, DEFAULT_PREFERENCES.unpaid.time),
      },
      weeklyTotals: clock('weeklyTotals'),
      weeklyBackup: clock('weeklyBackup'),
      hapticsEnabled: saved.hapticsEnabled !== false,
      notifiedBalanceIds: Array.isArray(saved.notifiedBalanceIds) ? saved.notifiedBalanceIds.filter((id): id is string => typeof id === 'string') : [],
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export async function savePreferences(value: ReminderPreferences): Promise<void> {
  await AsyncStorage.setItem(PREFERENCES_KEY, JSON.stringify(value));
}
