import { useMemo } from 'react';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Card, Heading, Notice, Page } from '@/components/ui';
import { getDailySummary } from '@/domain/ledger';
import { formatINR, localDateString } from '@/domain/format';
import { useSalon } from '@/state/SalonProvider';
import { colors, radius, spacing } from '@/theme';

function Metric({ label, value, tone = 'normal' }: { label: string; value: number; tone?: 'normal' | 'good' | 'warm' }) {
  return <View style={[styles.metric, tone === 'good' && styles.metricGood, tone === 'warm' && styles.metricWarm]}>
    <Text style={styles.metricLabel}>{label}</Text>
    <Text style={styles.metricValue}>{formatINR(value)}</Text>
  </View>;
}

export default function OverviewScreen() {
  const { data, isReady, storageError } = useSalon();
  const router = useRouter();
  const today = localDateString();
  const summary = useMemo(() => getDailySummary(data, today), [data, today]);
  const openEntries = data.workEntries.filter((entry) => entry.totalAmount - entry.cashReceived - entry.onlineReceived - data.recoveries.filter((item) => item.workEntryId === entry.id).reduce((sum, item) => sum + item.amount, 0) > 0).length;
  return <Page>
    <Heading overline="YOUR SALON, AT A GLANCE" title="Today" subtitle={new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())} />
    {storageError ? <Notice>{storageError} Changes may not be saved until the storage issue is resolved.</Notice> : null}
    {!isReady ? <Card><Text style={styles.muted}>Opening your salon ledger…</Text></Card> : null}
    <Card style={styles.hero}>
      <Text style={styles.heroLabel}>NET CASHFLOW</Text>
      <Text style={styles.heroValue}>{formatINR(summary.netCashflow)}</Text>
      <Text style={styles.heroCaption}>Money received today, after expenses</Text>
      <View style={styles.heroLine}><Text style={styles.heroSmall}>Received</Text><Text style={styles.heroSmallValue}>{formatINR(summary.totalReceived)}</Text></View>
      <View style={styles.heroLine}><Text style={styles.heroSmall}>Expenses</Text><Text style={styles.heroSmallValue}>{formatINR(summary.expenses)}</Text></View>
    </Card>
    <View style={styles.grid}>
      <Metric label="Service value" value={summary.serviceValue} />
      <Metric label="Cash received" value={summary.cashReceived} tone="good" />
      <Metric label="Online received" value={summary.onlineReceived} tone="good" />
      <Metric label="Open balances" value={summary.outstanding} tone="warm" />
    </View>
    <Card style={styles.quickCard}>
      <Text style={styles.quickTitle}>Quick entry</Text>
      <Text style={styles.muted}>Keep today’s records up to date as work happens.</Text>
      <View style={styles.quickActions}>
        <Pressable style={styles.quickAction} onPress={() => router.push('/(tabs)/work')}><Text style={styles.actionIcon}>＋</Text><Text style={styles.actionText}>Add work</Text></Pressable>
        <Pressable style={styles.quickAction} onPress={() => router.push('/(tabs)/expenses')}><Text style={styles.actionIcon}>−</Text><Text style={styles.actionText}>Add expense</Text></Pressable>
      </View>
    </Card>
    <Card style={styles.smallCard}>
      <View style={styles.row}><Text style={styles.smallTitle}>Unpaid work</Text><Text style={styles.count}>{openEntries}</Text></View>
      <Text style={styles.muted}>Open customer balances are kept separate from cash received.</Text>
    </Card>
    <Text style={styles.footnote}>Your records stay on this phone. Export a backup in More → Backup & settings.</Text>
  </Page>;
}

const styles = StyleSheet.create({
  hero: { backgroundColor: colors.accentDark, borderColor: colors.accentDark, padding: spacing.xl, gap: spacing.sm },
  heroLabel: { color: '#F4DED0', fontSize: 11, fontWeight: '800', letterSpacing: 1.5 },
  heroValue: { color: colors.white, fontSize: 34, fontWeight: '800', marginTop: 2 },
  heroCaption: { color: '#F4DED0', fontSize: 13, marginBottom: spacing.sm },
  heroLine: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.18)' },
  heroSmall: { color: '#F4DED0', fontSize: 13 }, heroSmallValue: { color: colors.white, fontSize: 13, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  metric: { width: '48%', flexGrow: 1, minHeight: 92, padding: spacing.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, justifyContent: 'space-between' },
  metricGood: { backgroundColor: '#F4F8F2' }, metricWarm: { backgroundColor: '#FCF5EF' },
  metricLabel: { color: colors.muted, fontSize: 12, fontWeight: '600' }, metricValue: { color: colors.ink, fontSize: 18, fontWeight: '700' },
  quickCard: { gap: spacing.sm }, quickTitle: { color: colors.ink, fontSize: 17, fontWeight: '700' }, muted: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  quickActions: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.sm },
  quickAction: { flex: 1, minHeight: 80, alignItems: 'center', justifyContent: 'center', gap: spacing.xs, backgroundColor: colors.accentSoft, borderRadius: radius.md },
  actionIcon: { color: colors.accent, fontSize: 25, fontWeight: '500' }, actionText: { color: colors.accentDark, fontSize: 13, fontWeight: '700' },
  smallCard: { gap: spacing.sm }, row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, smallTitle: { color: colors.ink, fontSize: 15, fontWeight: '700' }, count: { color: colors.accent, fontSize: 20, fontWeight: '800' },
  footnote: { color: colors.muted, fontSize: 12, textAlign: 'center', lineHeight: 18, paddingHorizontal: spacing.md },
});

