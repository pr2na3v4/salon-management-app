import { useCallback, useEffect, useState } from 'react';
import { Alert, StyleSheet, Switch, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Button, Card, Heading, Notice, Page, TextField } from '@/components/ui';
import { createSalonBackupWorkbook, pickSalonBackup, shareWorkbook } from '@/services/excel';
import { useSalon } from '@/state/SalonProvider';
import { colors, spacing } from '@/theme';
import { DEFAULT_PREFERENCES, loadPreferences, savePreferences, type ReminderPreferences } from '@/data/preferencesRepository';
import { formatTime12Hour, parseTime12Hour } from '@/domain/format';
import { getReminderStatus, refreshSalonReminders, requestLocalNotificationPermission, sendTestReminder, type ReminderStatus } from '@/services/notifications';
import { triggerHaptic } from '@/services/haptics';

type ClockKey = 'dailySummary' | 'dailyClose' | 'weeklyTotals' | 'weeklyBackup';
const initialTimeInputs = () => ({
  dailySummary: formatTime12Hour(DEFAULT_PREFERENCES.dailySummary.time),
  dailyClose: formatTime12Hour(DEFAULT_PREFERENCES.dailyClose.time),
  unpaid: formatTime12Hour(DEFAULT_PREFERENCES.unpaid.time),
  weeklyTotals: formatTime12Hour(DEFAULT_PREFERENCES.weeklyTotals.time),
  weeklyBackup: formatTime12Hour(DEFAULT_PREFERENCES.weeklyBackup.time),
});

export default function SettingsScreen() {
  const { data, storageError, replaceData } = useSalon();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [statusError, setStatusError] = useState('');
  const [reminderStatus, setReminderStatus] = useState<ReminderStatus | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [preferences, setPreferences] = useState<ReminderPreferences>(DEFAULT_PREFERENCES);
  const [timeInputs, setTimeInputs] = useState(initialTimeInputs);
  const [unpaidDays, setUnpaidDays] = useState(String(DEFAULT_PREFERENCES.unpaid.days));

  const refreshReminderStatus = useCallback(async () => {
    try {
      setReminderStatus(await getReminderStatus());
      setStatusError('');
    } catch (caught) {
      setStatusError(caught instanceof Error ? caught.message : 'Phone reminder status could not be read.');
    }
  }, []);

  useFocusEffect(useCallback(() => {
    void refreshReminderStatus();
  }, [refreshReminderStatus]));

  useEffect(() => {
    loadPreferences().then((saved) => {
      setPreferences(saved);
      setTimeInputs({
        dailySummary: formatTime12Hour(saved.dailySummary.time),
        dailyClose: formatTime12Hour(saved.dailyClose.time),
        unpaid: formatTime12Hour(saved.unpaid.time),
        weeklyTotals: formatTime12Hour(saved.weeklyTotals.time),
        weeklyBackup: formatTime12Hour(saved.weeklyBackup.time),
      });
      setUnpaidDays(String(saved.unpaid.days));
      setLoaded(true);
    }).catch(() => setError('Notification settings could not be loaded.'));
  }, []);

  function setClockEnabled(key: ClockKey, enabled: boolean) {
    setPreferences((previous) => ({ ...previous, [key]: { ...previous[key], enabled } }));
  }

  function setTimeInput(key: keyof ReturnType<typeof initialTimeInputs>, value: string) {
    setTimeInputs((previous) => ({ ...previous, [key]: value }));
  }

  async function turnOnReminders() {
    setBusy(true); setError(''); setMessage('');
    try {
      const granted = await requestLocalNotificationPermission();
      if (!granted) {
        setError('Notifications are off for Salon Cashflow. Allow them in your phone settings, then try again.');
        return;
      }
      const next = { ...preferences, notificationsEnabled: true };
      await savePreferences(next);
      setPreferences(next);
      await refreshSalonReminders(data);
      await refreshReminderStatus();
      setMessage('Reminders are on and use your phone’s local time.');
      await triggerHaptic('success');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Reminders could not be turned on.');
      await triggerHaptic('error');
    } finally { setBusy(false); }
  }

  async function saveReminderSettings() {
    const normalized = {
      dailySummary: parseTime12Hour(timeInputs.dailySummary),
      dailyClose: parseTime12Hour(timeInputs.dailyClose),
      unpaid: parseTime12Hour(timeInputs.unpaid),
      weeklyTotals: parseTime12Hour(timeInputs.weeklyTotals),
      weeklyBackup: parseTime12Hour(timeInputs.weeklyBackup),
    };
    if (Object.values(normalized).some((value) => value === null)) {
      setError('Enter each reminder time like 9:30 AM or 2:15 PM.');
      return;
    }
    const days = Number(unpaidDays);
    if (!Number.isInteger(days) || days < 1 || days > 30) {
      setError('Choose between 1 and 30 days for unpaid reminders.');
      return;
    }
    setBusy(true); setError(''); setMessage('');
    try {
      const next: ReminderPreferences = {
        ...preferences,
        dailySummary: { ...preferences.dailySummary, time: normalized.dailySummary! },
        dailyClose: { ...preferences.dailyClose, time: normalized.dailyClose! },
        unpaid: { ...preferences.unpaid, days, time: normalized.unpaid! },
        weeklyTotals: { ...preferences.weeklyTotals, time: normalized.weeklyTotals! },
        weeklyBackup: { ...preferences.weeklyBackup, time: normalized.weeklyBackup! },
      };
      await savePreferences(next);
      setPreferences(next);
      await refreshSalonReminders(data);
      await refreshReminderStatus();
      setMessage('Reminder settings saved on this phone.');
      await triggerHaptic('success');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Reminder settings could not be saved.');
      await triggerHaptic('error');
    } finally { setBusy(false); }
  }

  async function sendTest() {
    setBusy(true); setError(''); setMessage('');
    try {
      await sendTestReminder();
      setMessage('A test notification is scheduled in about five seconds. Check the phone notification shade.');
      await refreshReminderStatus();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The test notification could not be scheduled.');
    } finally { setBusy(false); }
  }

  async function toggleHaptics(enabled: boolean) {
    const next = { ...preferences, hapticsEnabled: enabled };
    setPreferences(next);
    try { await savePreferences(next); }
    catch { setError('Vibration preference could not be saved.'); }
  }

  async function exportBackup() {
    setBusy(true); setMessage(''); setError('');
    try {
      const date = new Date().toLocaleDateString('en-CA');
      await shareWorkbook(createSalonBackupWorkbook(data), `salon-cashflow-backup-${date}.xlsx`, 'Save Excel backup');
      setMessage('Your Excel backup is ready to share or save.');
      await triggerHaptic('success');
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Backup could not be created.'); await triggerHaptic('error'); }
    finally { setBusy(false); }
  }

  async function restoreBackup() {
    setBusy(true); setMessage(''); setError('');
    try {
      const backup = await pickSalonBackup();
      if (!backup) return;
      setBusy(false);
      Alert.alert('Replace current records?', 'The valid backup will replace all salon records currently saved on this phone.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Replace records', style: 'destructive', onPress: () => {
          void triggerHaptic('confirm');
          setBusy(true);
          replaceData(backup).then(async () => { setMessage('Backup restored to this phone.'); await triggerHaptic('success'); }).catch(async (caught: unknown) => { setError(caught instanceof Error ? caught.message : 'Backup could not be restored.'); await triggerHaptic('error'); }).finally(() => setBusy(false));
        } },
      ]);
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Backup could not be read.'); await triggerHaptic('error'); }
    finally { setBusy(false); }
  }

  function renderClock(key: ClockKey, label: string, help: string) {
    return <View key={key} style={styles.reminderItem}>
      <View style={styles.row}><View style={styles.flex}><Text style={styles.cardTitle}>{label}</Text><Text style={styles.body}>{help}</Text></View><Switch value={preferences[key].enabled} onValueChange={(value) => setClockEnabled(key, value)} /></View>
      <TextField label="Time (12-hour, phone local time)" value={timeInputs[key]} onChangeText={(value) => setTimeInput(key, value)} placeholder="8:00 PM" />
    </View>;
  }

  return <Page>
    <Heading title="Backup & settings" subtitle="Your salon ledger stays on this phone unless you export a backup." />
    {storageError ? <Notice>{storageError} Restore a backup before making new entries.</Notice> : null}
    <Notice tone="sage">No cloud database is connected. Keep a backup somewhere safe if you may change or reset this phone.</Notice>
    <Card style={styles.card}>
      <Text style={styles.cardTitle}>Reminders</Text>
      <Text style={styles.body}>Daily reminders use your phone’s local time. Saturday totals cover Sunday through Saturday and include cash and online recoveries saved on this phone.</Text>
      <Text style={styles.body}>{preferences.notificationsEnabled ? 'Reminders are enabled.' : 'Allow notifications to receive reminders.'}</Text>
      <Button title={busy ? 'Working…' : preferences.notificationsEnabled ? 'Refresh phone reminders' : 'Enable phone reminders'} variant="secondary" onPress={() => void turnOnReminders()} disabled={busy || !loaded} />
      <View style={styles.statusPanel}>
        <Text style={styles.cardTitle}>Phone reminder status</Text>
        <Text style={styles.body}>{reminderStatus ? `Notifications ${reminderStatus.permissionGranted ? 'allowed' : 'blocked'} · ${reminderStatus.remindersEnabled ? 'reminders enabled' : 'reminders turned off'}` : 'Checking the phone’s notification settings…'}</Text>
        {reminderStatus ? <Text style={styles.body}>Scheduled now · Daily summary {reminderStatus.scheduledCounts['daily-summary']} · Daily close {reminderStatus.scheduledCounts['daily-close']} · Unpaid {reminderStatus.scheduledCounts.unpaid} · Saturday totals {reminderStatus.scheduledCounts['weekly-totals']} · Saturday backup {reminderStatus.scheduledCounts['weekly-backup']}</Text> : null}
        {reminderStatus ? <Text style={styles.body}>Next expected · {([
          ['Daily summary', 'daily-summary'], ['Daily close', 'daily-close'], ['Unpaid balance', 'unpaid'], ['Saturday totals', 'weekly-totals'], ['Saturday backup', 'weekly-backup'],
        ] as const).map(([label, kind]) => {
          const value = reminderStatus.nextScheduledAt[kind];
          return `${label}: ${value ? new Date(value).toLocaleString(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' }) : 'not scheduled'}`;
        }).join(' · ')}</Text> : null}
        {reminderStatus?.lastError ? <Notice>Last schedule problem: {reminderStatus.lastError}</Notice> : null}
        {statusError ? <Notice>{statusError}</Notice> : null}
        <Button title={busy ? 'Working…' : 'Send test notification in 5 seconds'} variant="secondary" onPress={() => void sendTest()} disabled={busy} />
      </View>
      {renderClock('dailySummary', 'Daily cashflow summary', 'A reminder with today’s cash, online receipts, and expenses.')}
      {renderClock('dailyClose', 'Daily expense and close reminder', 'A prompt to enter remaining expenses and review the day.')}
      <View style={styles.reminderItem}>
        <View style={styles.row}><View style={styles.flex}><Text style={styles.cardTitle}>Unpaid balance reminder</Text><Text style={styles.body}>Remind once after a balance has remained open for the chosen number of days.</Text></View><Switch value={preferences.unpaid.enabled} onValueChange={(enabled) => setPreferences((previous) => ({ ...previous, unpaid: { ...previous.unpaid, enabled } }))} /></View>
        <View style={styles.twoFields}><View style={styles.flex}><TextField label="After how many days (1–30)" value={unpaidDays} onChangeText={setUnpaidDays} keyboardType="numeric" placeholder="3" /></View><View style={styles.flex}><TextField label="Time (12-hour)" value={timeInputs.unpaid} onChangeText={(value) => setTimeInput('unpaid', value)} placeholder="10:00 AM" /></View></View>
      </View>
      {renderClock('weeklyTotals', 'Saturday weekly payment totals', 'Includes cash and online payments for Sunday through Saturday.')}
      {renderClock('weeklyBackup', 'Saturday Excel backup reminder', 'A prompt to save an .xlsx backup on your salon holiday.')}
      <View style={styles.row}><View style={styles.flex}><Text style={styles.cardTitle}>Vibration feedback</Text><Text style={styles.body}>Use gentle vibration for successful saves, errors, and confirmations.</Text></View><Switch value={preferences.hapticsEnabled} onValueChange={(value) => void toggleHaptics(value)} /></View>
      <Button title={busy ? 'Saving…' : 'Save reminder settings'} onPress={() => void saveReminderSettings()} disabled={busy || !loaded} />
    </Card>
    <Card style={styles.card}>
      <Text style={styles.cardTitle}>Your records</Text>
      <Text style={styles.body}>{data.services.length} services · {data.workEntries.length} work entries · {data.expenses.length} expenses · {data.recoveries.length} recoveries</Text>
    </Card>
    <Card style={styles.card}>
      <Text style={styles.cardTitle}>Create an Excel backup</Text>
      <Text style={styles.body}>Save a complete .xlsx workbook with separate sheets for services, work and selected services, expenses, and recovery history.</Text>
      <Button title={busy ? 'Working…' : 'Export Excel backup'} onPress={() => void exportBackup()} disabled={busy || !!storageError} />
    </Card>
    <Card style={styles.card}>
      <Text style={styles.cardTitle}>Restore a backup</Text>
      <Text style={styles.body}>Choose an Excel backup or an older Salon Cashflow JSON backup. The app checks it before asking you to replace current records.</Text>
      <Button title={busy ? 'Working…' : 'Choose backup file'} variant="secondary" onPress={() => void restoreBackup()} disabled={busy} />
    </Card>
    {message ? <Notice tone="sage">{message}</Notice> : null}
    {error ? <Notice>{error}</Notice> : null}
    <Text style={styles.footnote}>This version does not sync between devices. Restoring a backup replaces the records currently on this phone.</Text>
  </Page>;
}

const styles = StyleSheet.create({
  card: { gap: spacing.md }, statusPanel: { gap: spacing.sm, backgroundColor: colors.background, borderRadius: 12, padding: spacing.md }, cardTitle: { color: colors.ink, fontSize: 16, fontWeight: '700' }, body: { color: colors.muted, fontSize: 14, lineHeight: 21 }, footnote: { color: colors.muted, fontSize: 12, lineHeight: 18, textAlign: 'center' },
  reminderItem: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.md, gap: spacing.md }, row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md }, flex: { flex: 1 }, twoFields: { flexDirection: 'row', gap: spacing.md },
});
