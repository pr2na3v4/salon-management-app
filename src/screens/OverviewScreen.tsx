import { useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Card, Heading, Notice, Page } from '@/components/ui';
import { getDailySummary, getPaymentCountsInRange, getRangeSummary } from '@/domain/ledger';
import { displayDate, formatINR, localDateString, shiftDate } from '@/domain/format';
import { EXPENSE_CATEGORIES } from '@/domain/models';
import { FinanceChart, type FinanceChartPoint, type FinanceChartSeries } from '@/components/FinanceChart';
import { DailyPieChart } from '@/components/DailyPieChart';
import { useSalon } from '@/state/SalonProvider';
import { colors, radius, spacing } from '@/theme';

function Metric({ label, value, tone = 'normal' }: { label: string; value: number; tone?: 'normal' | 'good' | 'warm' }) {
  return <View style={[styles.metric, tone === 'good' && styles.metricGood, tone === 'warm' && styles.metricWarm]}>
    <Text style={styles.metricLabel}>{label}</Text>
    <Text style={styles.metricValue}>{formatINR(value)}</Text>
  </View>;
}

function PaymentMetric({ label, value, count }: { label: string; value: number; count: number }) {
  return <View style={[styles.metric, styles.metricGood]}>
    <Text style={styles.metricLabel}>{label}</Text>
    <Text style={styles.metricValue}>{formatINR(value)}</Text>
    <Text style={styles.metricCaption}>{count} {count === 1 ? 'payment' : 'payments'}</Text>
  </View>;
}

const chartSeries: FinanceChartSeries[] = [
  { key: 'service', label: 'Service value', color: colors.accentDark },
  { key: 'cash', label: 'Cash', color: colors.sage },
  { key: 'online', label: 'Online', color: '#4C8AA6' },
  { key: 'expenses', label: 'Expenses', color: colors.warning },
];

export default function OverviewScreen() {
  const { data, isReady, storageError } = useSalon();
  const router = useRouter();
  const [selectedDate, setSelectedDate] = useState(localDateString());
  const today = localDateString();
  const saturday = new Date().getDay() === 6;
  const weekStart = shiftDate(today, -new Date().getDay());
  const weekEnd = shiftDate(weekStart, 6);
  const summary = useMemo(() => getDailySummary(data, selectedDate), [data, selectedDate]);
  const weeklySummary = useMemo(() => getRangeSummary(data, weekStart, weekEnd), [data, weekStart, weekEnd]);
  const weeklyCounts = useMemo(() => getPaymentCountsInRange(data, weekStart, weekEnd), [data, weekStart, weekEnd]);
  const weeklyChart: FinanceChartPoint[] = useMemo(() => Array.from({ length: 7 }, (_, index) => {
    const date = shiftDate(weekStart, index);
    const day = getDailySummary(data, date);
    const [year, month, dateOfMonth] = date.split('-').map(Number);
    const label = new Intl.DateTimeFormat('en-IN', { weekday: 'short' }).format(new Date(year, month - 1, dateOfMonth));
    return { label, values: { service: day.serviceValue, cash: day.cashReceived, online: day.onlineReceived, expenses: day.expenses } };
  }), [data, weekStart]);
  const openEntries = data.workEntries.filter((entry) => entry.totalAmount - entry.cashReceived - entry.onlineReceived - data.recoveries.filter((item) => item.workEntryId === entry.id).reduce((sum, item) => sum + item.amount, 0) > 0).length;

  if (saturday) {
    return <Page>
      <Heading overline="SATURDAY CLOSEOUT" title="Weekly cashflow" subtitle={`${displayDate(weekStart)} – ${displayDate(weekEnd)} · Sunday through Saturday`} />
      {storageError ? <Notice>{storageError} Changes may not be saved until the storage issue is resolved.</Notice> : null}
      {!isReady ? <Card><Text style={styles.muted}>Opening your salon ledger…</Text></Card> : null}
      <Card style={styles.hero}>
        <Text style={styles.heroLabel}>WEEKLY NET CASHFLOW</Text>
        <Text style={styles.heroValue}>{formatINR(weeklySummary.netCashflow)}</Text>
        <Text style={styles.heroCaption}>Money received during the week, after expenses</Text>
        <View style={styles.heroLine}><Text style={styles.heroSmall}>Received</Text><Text style={styles.heroSmallValue}>{formatINR(weeklySummary.totalReceived)}</Text></View>
        <View style={styles.heroLine}><Text style={styles.heroSmall}>Expenses</Text><Text style={styles.heroSmallValue}>{formatINR(weeklySummary.expenses)}</Text></View>
      </Card>
      <View style={styles.grid}>
        <PaymentMetric label="Cash payments" value={weeklySummary.cashReceived} count={weeklyCounts.cash} />
        <PaymentMetric label="Online payments" value={weeklySummary.onlineReceived} count={weeklyCounts.online} />
        <Metric label="Service value" value={weeklySummary.serviceValue} />
        <Metric label="Total expenses" value={weeklySummary.expenses} tone="warm" />
      </View>
      <Card style={styles.categoryCard}>
        <Text style={styles.quickTitle}>Expenses by category</Text>
        {EXPENSE_CATEGORIES.map((category) => <View key={category.value} style={styles.categoryLine}>
          <Text style={styles.categoryName}>{category.label}</Text>
          <Text style={styles.categoryAmount}>{formatINR(weeklySummary.expensesByCategory[category.value])}</Text>
        </View>)}
      </Card>
      <FinanceChart title="This week" series={chartSeries} points={weeklyChart} />
      <Text style={styles.footnote}>Your records stay on this phone. Export a backup in More → Backup & settings.</Text>
    </Page>;
  }

  return <Page>
    <Heading overline="YOUR SALON, AT A GLANCE" title="Daily cashflow" subtitle="Income and expenses for the selected day." />
    {storageError ? <Notice>{storageError} Changes may not be saved until the storage issue is resolved.</Notice> : null}
    {!isReady ? <Card><Text style={styles.muted}>Opening your salon ledger…</Text></Card> : null}
    <Card style={styles.dateCard}>
      <Pressable style={styles.dateArrow} accessibilityLabel="Previous day" onPress={() => setSelectedDate((value) => shiftDate(value, -1))}><Text style={styles.dateArrowText}>‹</Text></Pressable>
      <View style={styles.selectedDate}>
        <Text style={styles.dateLabel}>{selectedDate === today ? 'TODAY' : 'SELECTED DAY'}</Text>
        <Text style={styles.dateValue}>{displayDate(selectedDate)}</Text>
      </View>
      <Pressable style={styles.dateArrow} accessibilityLabel="Next day" onPress={() => setSelectedDate((value) => shiftDate(value, 1))}><Text style={styles.dateArrowText}>›</Text></Pressable>
      {selectedDate !== today ? <Pressable style={styles.todayButton} onPress={() => setSelectedDate(today)}><Text style={styles.todayButtonText}>Today</Text></Pressable> : null}
    </Card>
    <Card style={styles.hero}>
      <Text style={styles.heroLabel}>NET CASHFLOW</Text>
      <Text style={styles.heroValue}>{formatINR(summary.netCashflow)}</Text>
      <Text style={styles.heroCaption}>Money received on {displayDate(selectedDate)}, after expenses</Text>
      <View style={styles.heroLine}><Text style={styles.heroSmall}>Received</Text><Text style={styles.heroSmallValue}>{formatINR(summary.totalReceived)}</Text></View>
      <View style={styles.heroLine}><Text style={styles.heroSmall}>Expenses</Text><Text style={styles.heroSmallValue}>{formatINR(summary.expenses)}</Text></View>
    </Card>
    <View style={styles.grid}>
      <Metric label="Service value" value={summary.serviceValue} />
      <Metric label="Cash received" value={summary.cashReceived} tone="good" />
      <Metric label="Online received" value={summary.onlineReceived} tone="good" />
      <Metric label="Open balances overall" value={summary.outstanding} tone="warm" />
    </View>
    <Card style={styles.quickCard}>
      <Text style={styles.quickTitle}>Quick entry</Text>
      <Text style={styles.muted}>Keep the ledger up to date as work happens.</Text>
      <View style={styles.quickActions}>
        <Pressable style={styles.quickAction} onPress={() => router.push('/(tabs)/work')}><Text style={styles.actionIcon}>＋</Text><Text style={styles.actionText}>Add work</Text></Pressable>
        <Pressable style={styles.quickAction} onPress={() => router.push('/(tabs)/expenses')}><Text style={styles.actionIcon}>−</Text><Text style={styles.actionText}>Add expense</Text></Pressable>
      </View>
    </Card>
    <Card style={styles.smallCard}>
      <View style={styles.row}><Text style={styles.smallTitle}>Unpaid work</Text><Text style={styles.count}>{openEntries}</Text></View>
      <Text style={styles.muted}>Open customer balances are kept separate from cash received.</Text>
    </Card>
    <DailyPieChart title="Daily financial pie chart" slices={[
      { key: 'cash', label: 'Cash received', value: summary.cashReceived, color: colors.sage },
      { key: 'online', label: 'Online received', value: summary.onlineReceived, color: '#4C8AA6' },
      { key: 'expenses', label: 'Expenses', value: summary.expenses, color: colors.warning },
    ]} />
    <Text style={styles.footnote}>Your records stay on this phone. Export a backup in More → Backup & settings.</Text>
  </Page>;
}

const styles = StyleSheet.create({
  dateCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  dateArrow: { width: 40, height: 40, borderRadius: radius.pill, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  dateArrowText: { color: colors.accent, fontSize: 25, lineHeight: 29 },
  selectedDate: { flex: 1, gap: 2 }, dateLabel: { color: colors.muted, fontSize: 10, fontWeight: '800', letterSpacing: 1.1 },
  dateValue: { color: colors.ink, fontSize: 16, fontWeight: '700' },
  todayButton: { minHeight: 38, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radius.pill, backgroundColor: colors.accentDark },
  todayButtonText: { color: colors.white, fontSize: 12, fontWeight: '700' },
  hero: { backgroundColor: colors.accentDark, borderColor: colors.accentDark, padding: spacing.xl, gap: spacing.sm },
  heroLabel: { color: '#F4DED0', fontSize: 11, fontWeight: '800', letterSpacing: 1.5 },
  heroValue: { color: colors.white, fontSize: 34, fontWeight: '800', marginTop: 2 },
  heroCaption: { color: '#F4DED0', fontSize: 13, marginBottom: spacing.sm },
  heroLine: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.18)' },
  heroSmall: { color: '#F4DED0', fontSize: 13 }, heroSmallValue: { color: colors.white, fontSize: 13, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  metric: { width: '48%', flexGrow: 1, minHeight: 92, padding: spacing.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, justifyContent: 'space-between' },
  metricGood: { backgroundColor: '#F4F8F2' }, metricWarm: { backgroundColor: '#FCF5EF' },
  metricLabel: { color: colors.muted, fontSize: 12, fontWeight: '600' }, metricValue: { color: colors.ink, fontSize: 18, fontWeight: '700' }, metricCaption: { color: colors.muted, fontSize: 11, fontWeight: '600' },
  quickCard: { gap: spacing.sm }, quickTitle: { color: colors.ink, fontSize: 17, fontWeight: '700' }, muted: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  categoryCard: { gap: spacing.sm }, categoryLine: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md, paddingVertical: spacing.xs }, categoryName: { color: colors.muted, fontSize: 13 }, categoryAmount: { color: colors.ink, fontSize: 13, fontWeight: '700' },
  quickActions: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.sm },
  quickAction: { flex: 1, minHeight: 80, alignItems: 'center', justifyContent: 'center', gap: spacing.xs, backgroundColor: colors.accentSoft, borderRadius: radius.md },
  actionIcon: { color: colors.accent, fontSize: 25, fontWeight: '500' }, actionText: { color: colors.accentDark, fontSize: 13, fontWeight: '700' },
  smallCard: { gap: spacing.sm }, row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, smallTitle: { color: colors.ink, fontSize: 15, fontWeight: '700' }, count: { color: colors.accent, fontSize: 20, fontWeight: '800' },
  footnote: { color: colors.muted, fontSize: 12, textAlign: 'center', lineHeight: 18, paddingHorizontal: spacing.md },
});

