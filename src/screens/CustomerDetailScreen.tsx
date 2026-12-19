import { useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Badge, Button, Card, EmptyState, Heading, Notice, Page } from '@/components/ui';
import { displayDate, formatINR, formatTime12Hour } from '@/domain/format';
import { getOutstandingForEntry } from '@/domain/ledger';
import { useSalon } from '@/state/SalonProvider';
import { buildBillMessage, sendBillSms } from '@/services/billingSms';
import { colors, spacing } from '@/theme';

export default function CustomerDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { data, isReady, storageError } = useSalon();
  const [sendingSmsId, setSendingSmsId] = useState('');
  const customer = data.customers.find((item) => item.id === id);
  const visits = useMemo(() => data.workEntries.filter((entry) => entry.customerId === id)
    .sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time)), [data.workEntries, id]);
  const recoveries = data.recoveries.filter((item) => visits.some((entry) => entry.id === item.workEntryId));
  const serviceValue = visits.reduce((sum, entry) => sum + entry.totalAmount, 0);
  const cashReceived = visits.reduce((sum, entry) => sum + entry.cashReceived, 0) + recoveries.filter((item) => item.paymentMethod === 'cash').reduce((sum, item) => sum + item.amount, 0);
  const onlineReceived = visits.reduce((sum, entry) => sum + entry.onlineReceived, 0) + recoveries.filter((item) => item.paymentMethod === 'online').reduce((sum, item) => sum + item.amount, 0);
  const outstanding = visits.reduce((sum, entry) => sum + getOutstandingForEntry(entry, data.recoveries), 0);

  async function messageBill(entry: typeof data.workEntries[number]) {
    if (!customer) return;
    const message = buildBillMessage(entry, customer, data.recoveries);
    Alert.alert('Send bill SMS?', `To ${customer.phoneNumber}\n\n${message}\n\nThis uses your phone plan and may incur carrier charges.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Send SMS', onPress: () => {
        setSendingSmsId(entry.id);
        void sendBillSms(entry, customer, data.recoveries)
          .then(() => Alert.alert('SMS requested', 'The bill was handed to your phone’s SMS service. Delivery depends on your carrier and network.'))
          .catch((caught) => Alert.alert('Could not send SMS', caught instanceof Error ? caught.message : 'Try again.'))
          .finally(() => setSendingSmsId(''));
      } },
    ]);
  }

  if (!customer) return <Page>
    <Heading title="Customer not found" subtitle="This customer may have been removed from the restored backup." />
    <Button title="Back to customers" variant="secondary" onPress={() => router.replace('/customers')} />
  </Page>;

  return <Page>
    <Heading overline="CUSTOMER DETAILS" title={customer.name} subtitle={customer.phoneNumber} />
    {storageError ? <Notice>{storageError} Restore a backup before making changes.</Notice> : null}
    <View style={styles.summaryGrid}>
      <Metric label="Visits" value={String(visits.length)} />
      <Metric label="Service value" value={formatINR(serviceValue)} />
      <Metric label="Cash received" value={formatINR(cashReceived)} />
      <Metric label="Online received" value={formatINR(onlineReceived)} />
    </View>
    <Card style={styles.balanceCard}>
      <Text style={styles.balanceLabel}>OPEN BALANCE</Text>
      <Text style={styles.balanceValue}>{formatINR(outstanding)}</Text>
      <Text style={styles.muted}>All unpaid work linked to this customer</Text>
    </Card>
    <View style={styles.sectionRow}><Text style={styles.sectionTitle}>Bills and visits</Text><Text style={styles.muted}>{visits.length}</Text></View>
    {!isReady ? <Card><Text style={styles.muted}>Opening customer history…</Text></Card> : null}
    {!visits.length && isReady ? <EmptyState title="No bills yet" message="New work linked to this customer will appear here." /> : null}
    {visits.map((entry) => {
      const due = getOutstandingForEntry(entry, data.recoveries);
      const paid = entry.cashReceived + entry.onlineReceived + data.recoveries.filter((item) => item.workEntryId === entry.id).reduce((sum, item) => sum + item.amount, 0);
      return <Card key={entry.id} style={styles.billCard}>
        <View style={styles.billHeader}>
          <View style={{ flex: 1, gap: 4 }}><Text style={styles.billService}>{entry.serviceNameSnapshot}</Text><Text style={styles.muted}>{displayDate(entry.date)} · {formatTime12Hour(entry.time)}</Text></View>
          <Text style={styles.billTotal}>{formatINR(entry.totalAmount)}</Text>
        </View>
        <Text style={styles.muted}>Paid so far {formatINR(paid)} · Balance due {formatINR(due)}</Text>
        <View style={styles.billFooter}>
          {due > 0 ? <Badge tone="warning">Due {formatINR(due)}</Badge> : <Badge>Paid</Badge>}
          <Button title={sendingSmsId === entry.id ? 'Sending…' : 'Bill SMS'} variant="secondary" compact disabled={!!sendingSmsId} onPress={() => void messageBill(entry)} />
        </View>
      </Card>;
    })}
    <Button title="Back to customers" variant="quiet" onPress={() => router.replace('/customers')} />
  </Page>;
}

function Metric({ label, value }: { label: string; value: string }) {
  return <View style={styles.metric}>
    <Text style={styles.metricLabel}>{label}</Text>
    <Text style={styles.metricValue}>{value}</Text>
  </View>;
}

const styles = StyleSheet.create({
  summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  metric: { width: '48%', flexGrow: 1, minHeight: 82, padding: spacing.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 14, justifyContent: 'space-between' },
  metricLabel: { color: colors.muted, fontSize: 12, fontWeight: '600' }, metricValue: { color: colors.ink, fontSize: 16, fontWeight: '700' },
  balanceCard: { backgroundColor: colors.accentDark, borderColor: colors.accentDark },
  balanceLabel: { color: '#F4DED0', fontSize: 10, fontWeight: '800', letterSpacing: 1.4 }, balanceValue: { color: colors.white, fontSize: 30, fontWeight: '800' },
  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md }, sectionTitle: { color: colors.ink, fontSize: 18, fontWeight: '700' },
  billCard: { gap: spacing.md }, billHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md }, billService: { color: colors.ink, fontSize: 15, fontWeight: '700' }, billTotal: { color: colors.ink, fontSize: 15, fontWeight: '800' },
  billFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  muted: { color: colors.muted, fontSize: 13, lineHeight: 19 },
});
