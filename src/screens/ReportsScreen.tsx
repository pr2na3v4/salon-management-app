import { useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { Button, Card, Heading, Notice, Page, TextField } from '@/components/ui';
import { displayDate, formatINR, localDateString } from '@/domain/format';
import { getRangeSummary } from '@/domain/ledger';
import { EXPENSE_CATEGORIES } from '@/domain/models';
import { createSalonReportWorkbook, shareWorkbook } from '@/services/excel';
import { isValidCalendarDate } from '@/domain/validation';
import { useSalon } from '@/state/SalonProvider';
import { colors, spacing } from '@/theme';

export default function ReportsScreen() {
  const { data, storageError } = useSalon();
  const today = localDateString();
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [busy, setBusy] = useState(false);
  const validRange = isValidCalendarDate(startDate) && isValidCalendarDate(endDate) && startDate <= endDate;
  const summary = useMemo(() => validRange ? getRangeSummary(data, startDate, endDate) : null, [data, startDate, endDate, validRange]);
  async function shareExcel() {
    if (!validRange) return;
    setBusy(true);
    try { await shareWorkbook(createSalonReportWorkbook(data, startDate, endDate), `salon-report-${startDate}-to-${endDate}.xlsx`, 'Share Excel report'); }
    catch (error) { Alert.alert('Report not shared', error instanceof Error ? error.message : 'Please try again.'); }
    finally { setBusy(false); }
  }
  return <Page>
    <Heading title="Reports" subtitle="Review service value, received money, expenses, and balances." />
    {storageError ? <Notice>{storageError} The saved ledger must be restored before reports can be trusted.</Notice> : null}
    <Card style={styles.card}>
      <Text style={styles.cardTitle}>Choose a date range</Text>
      <TextField label="From (YYYY-MM-DD)" value={startDate} onChangeText={setStartDate} placeholder="2026-12-01" />
      <TextField label="To (YYYY-MM-DD)" value={endDate} onChangeText={setEndDate} placeholder="2026-12-06" />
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
      <Button title={busy ? 'Preparing Excel…' : 'Export Excel report'} onPress={() => void shareExcel()} disabled={busy || !!storageError} />
    </> : null}
  </Page>;
}

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return <View style={styles.row}><Text style={[styles.rowLabel, strong && styles.strong]}>{label}</Text><Text style={[styles.rowValue, strong && styles.strong]}>{value}</Text></View>;
}

const styles = StyleSheet.create({
  card: { gap: spacing.md }, cardTitle: { color: colors.ink, fontSize: 16, fontWeight: '700' },
  period: { color: colors.accentDark, fontSize: 13, fontWeight: '700' }, error: { color: colors.warning, fontSize: 13, fontWeight: '600' },
  hero: { backgroundColor: colors.accentDark, borderColor: colors.accentDark, gap: spacing.sm }, heroLabel: { color: '#F4DED0', fontSize: 11, fontWeight: '800', letterSpacing: 1.5 }, heroTotal: { color: colors.white, fontSize: 34, fontWeight: '800' }, heroHint: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md }, rowLabel: { color: colors.muted, fontSize: 14 }, rowValue: { color: colors.ink, fontSize: 14, fontWeight: '600' }, strong: { color: colors.ink, fontWeight: '800' },
  openCard: { backgroundColor: colors.accentSoft, gap: spacing.xs }, openTotal: { color: colors.accentDark, fontSize: 25, fontWeight: '800' },
});