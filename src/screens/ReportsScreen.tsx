import { useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { Button, Card, Heading, Page, TextField } from '@/components/ui';
import { displayDate, formatINR, localDateString } from '@/domain/format';
import { getRangeSummary } from '@/domain/ledger';
import { EXPENSE_CATEGORIES } from '@/domain/models';
import { createCsvReport } from '@/services/csvReport';
import { exportCsvFile } from '@/services/backup';
import { isValidCalendarDate } from '@/domain/validation';
import { useSalon } from '@/state/SalonProvider';
import { colors, spacing } from '@/theme';

export default function ReportsScreen() {
  const { data } = useSalon();
  const today = localDateString();
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [busy, setBusy] = useState(false);
  const validRange = isValidCalendarDate(startDate) && isValidCalendarDate(endDate) && startDate <= endDate;
  const summary = useMemo(() => validRange ? getRangeSummary(data, startDate, endDate) : null, [data, startDate, endDate, validRange]);
  async function shareCsv() {
    if (!validRange) return;
    setBusy(true);
    try { await exportCsvFile(`salon-report-${startDate}-to-${endDate}.csv`, createCsvReport(data, startDate, endDate)); }
    catch (error) { Alert.alert('Report not shared', error instanceof Error ? error.message : 'Please try again.'); }
    finally { setBusy(false); }
  }
  return <Page>
    <Heading title="Reports" subtitle="Review service value, received money, expenses, and balances." />
    <Card style={styles.card}>
      <Text style={styles.cardTitle}>Choose a date range</Text>
      <TextField label="From (YYYY-MM-DD)" value={startDate} onChangeText={setStartDate} placeholder="2026-12-01" />
      <TextField label="To (YYYY-MM-DD)" value={endDate} onChangeText={setEndDate} placeholder="2026-12-04" />
      {!validRange ? <Text style={styles.error}>Enter valid dates, with the start date before the end date.</Text> : <Text style={styles.period}>{displayDate(startDate)} — {displayDate(endDate)}</Text>}
    </Card>
    {summary ? <>
      <Card style={styles.hero}><Text style={styles.heroLabel}>NET CASHFLOW</Text><Text style={styles.heroTotal}>{formatINR(summary.netCashflow)}</Text><Text style={styles.heroHint}>Cash and online receipts, including recoveries, less expenses</Text></Card>
      <Card style={styles.card}>
        <Text style={styles.cardTitle}>Money movement</Text>
        <Row label="Service value" value={formatINR(summary.serviceValue)} />
        <Row label="Cash received" value={formatINR(summary.cashReceived)} />
        <Row label="Online received" value={formatINR(summary.onlineReceived)} />
        <Row label="Total received" value={formatINR(summary.totalReceived)} strong />
        <Row label="Expenses" value={`− ${formatINR(summary.expenses)}`} />
      </Card>
      <Card style={styles.card}>
        <Text style={styles.cardTitle}>Expenses by category</Text>
        {EXPENSE_CATEGORIES.map((category) => <Row key={category.value} label={category.label} value={formatINR(summary.expensesByCategory[category.value])} />)}
      </Card>
      <Card style={styles.openCard}><Text style={styles.cardTitle}>Open balances</Text><Text style={styles.openTotal}>{formatINR(summary.outstanding)}</Text><Text style={styles.heroHint}>All unpaid work across every date, as of today</Text></Card>
      <Button title={busy ? 'Preparing report…' : 'Export CSV'} onPress={() => void shareCsv()} disabled={busy} />
    </> : null}
  </Page>;
}

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return <View style={styles.row}><Text style={[styles.rowLabel, strong && styles.strong]}>{label}</Text><Text style={[styles.rowValue, strong && styles.strong]}>{value}</Text></View>;
}

const styles = StyleSheet.create({
  card: { gap: spacing.md }, cardTitle: { color: colors.ink, fontSize: 16, fontWeight: '700' }, period: { color: colors.muted, fontSize: 12 },
  hero: { backgroundColor: colors.accentDark, borderColor: colors.accentDark }, heroLabel: { color: '#F4DED0', fontSize: 10, fontWeight: '800', letterSpacing: 1.3 }, heroTotal: { color: colors.white, fontSize: 30, fontWeight: '800' }, heroHint: { color: '#F4DED0', fontSize: 12, lineHeight: 18 },
  row: { minHeight: 28, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md }, rowLabel: { color: colors.muted, fontSize: 13 }, rowValue: { color: colors.ink, fontSize: 13, fontWeight: '600' }, strong: { color: colors.ink, fontWeight: '800' },
  openCard: { backgroundColor: '#FCF5EF', gap: spacing.xs }, openTotal: { color: colors.warning, fontSize: 24, fontWeight: '800' }, error: { color: colors.warning, fontSize: 13 },
});
