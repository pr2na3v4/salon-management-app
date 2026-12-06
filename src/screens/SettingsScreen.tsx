import { useState } from 'react';
import { Alert, StyleSheet, Text } from 'react-native';
import { Button, Card, Heading, Notice, Page } from '@/components/ui';
import { createSalonBackupWorkbook, pickSalonBackup, shareWorkbook } from '@/services/excel';
import { useSalon } from '@/state/SalonProvider';
import { colors, spacing } from '@/theme';

export default function SettingsScreen() {
  const { data, storageError, replaceData } = useSalon();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function exportBackup() {
    setBusy(true); setMessage(''); setError('');
    try {
      const date = new Date().toISOString().slice(0, 10);
      await shareWorkbook(createSalonBackupWorkbook(data), `salon-cashflow-backup-${date}.xlsx`, 'Save Excel backup');
      setMessage('Your Excel backup is ready to share or save.');
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Backup could not be created.'); }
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
          setBusy(true);
          replaceData(backup).then(() => setMessage('Backup restored to this phone.')).catch((caught: unknown) => setError(caught instanceof Error ? caught.message : 'Backup could not be restored.')).finally(() => setBusy(false));
        } },
      ]);
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Backup could not be read.'); }
    finally { setBusy(false); }
  }

  return <Page>
    <Heading title="Backup & settings" subtitle="Your salon ledger stays on this phone unless you export a backup." />
    {storageError ? <Notice>{storageError} Restore a backup before making new entries.</Notice> : null}
    <Notice tone="sage">No cloud database is connected. Keep a backup somewhere safe if you may change or reset this phone.</Notice>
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
  card: { gap: spacing.md }, cardTitle: { color: colors.ink, fontSize: 16, fontWeight: '700' }, body: { color: colors.muted, fontSize: 14, lineHeight: 21 }, footnote: { color: colors.muted, fontSize: 12, lineHeight: 18, textAlign: 'center' },
});