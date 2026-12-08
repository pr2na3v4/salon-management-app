import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Card, ChoiceChips, EmptyState, FormSheet, Heading, Notice, Page, TextField } from '@/components/ui';
import { displayDate, formatINR, localDateString } from '@/domain/format';
import { getCustomerBalances, getOutstandingForEntry } from '@/domain/ledger';
import type { PaymentMethod, WorkEntry } from '@/domain/models';
import { useSalon } from '@/state/SalonProvider';
import { triggerHaptic } from '@/services/haptics';
import { colors, spacing } from '@/theme';

const methods: { value: PaymentMethod; label: string }[] = [{ value: 'cash', label: 'Cash' }, { value: 'online', label: 'Online' }];

export default function BalancesScreen() {
  const { data, storageError, saveRecovery } = useSalon();
  const [entry, setEntry] = useState<WorkEntry | null>(null);
  const [visible, setVisible] = useState(false);
  const [date, setDate] = useState(localDateString());
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const customers = useMemo(() => getCustomerBalances(data), [data]);
  const totalOutstanding = customers.reduce((sum, customer) => sum + customer.outstanding, 0);
  const recoveries = [...data.recoveries].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);

  function openRecovery(work: WorkEntry) {
    setEntry(work); setDate(localDateString()); setAmount(String(getOutstandingForEntry(work, data.recoveries))); setMethod('cash'); setNote(''); setError(''); setVisible(true);
  }
  async function recordRecovery() {
    if (!entry) return;
    try {
      await saveRecovery({ workEntryId: entry.id, date: date.trim(), amount: Number(amount), paymentMethod: method, note: note.trim() });
      await triggerHaptic('success');
      setVisible(false);
    } catch (caught) { await triggerHaptic('error'); setError(caught instanceof Error ? caught.message : 'Recovery could not be saved.'); }
  }

  return <Page>
    <Heading title="Customer balances" subtitle="Record money received later and keep open amounts visible." />
    {storageError ? <Notice>{storageError} Restore a backup before making changes.</Notice> : null}
    <Card style={styles.summary}><Text style={styles.summaryLabel}>TOTAL STILL OWED</Text><Text style={styles.summaryValue}>{formatINR(totalOutstanding)}</Text><Text style={styles.summaryHint}>{customers.length} {customers.length === 1 ? 'customer' : 'customers'} with an open balance</Text></Card>
    {!customers.length ? <EmptyState title="All balances are clear" message="If a service is paid later, leave part of its amount unpaid when recording work. It will appear here." /> : null}
    {customers.map((customer) => <Card key={customer.customerName.toLowerCase()} style={styles.customerCard}>
      <View style={styles.customerTop}><Text style={styles.customerName}>{customer.customerName}</Text><Text style={styles.customerTotal}>{formatINR(customer.outstanding)}</Text></View>
      {customer.workEntries.sort((a, b) => b.date.localeCompare(a.date)).map((work) => {
        const due = getOutstandingForEntry(work, data.recoveries);
        const prior = work.totalAmount - work.cashReceived - work.onlineReceived - due;
        return <View key={work.id} style={styles.workLine}>
          <View style={{ flex: 1, gap: 3 }}><Text style={styles.workName}>{work.serviceNameSnapshot} · {displayDate(work.date)}</Text><Text style={styles.workHint}>{prior > 0 ? `${formatINR(prior)} recovered` : `Started ${formatINR(work.totalAmount - work.cashReceived - work.onlineReceived)}`}</Text></View>
          <View style={styles.dueColumn}><Text style={styles.due}>{formatINR(due)}</Text><Button title="Recover" compact onPress={() => openRecovery(work)} /></View>
        </View>;
      })}
    </Card>)}
    {recoveries.length ? <>
      <Text style={styles.sectionTitle}>Recent recoveries</Text>
      {recoveries.map((recovery) => {
        const work = data.workEntries.find((item) => item.id === recovery.workEntryId);
        return <View key={recovery.id} style={styles.recoveryLine}>
          <View style={{ flex: 1, gap: 2 }}><Text style={styles.workName}>{work?.customerName.trim() || 'Unknown customer'}</Text><Text style={styles.workHint}>{displayDate(recovery.date)} · {recovery.paymentMethod === 'cash' ? 'Cash' : 'Online'}</Text></View>
          <Text style={styles.recoveredAmount}>{formatINR(recovery.amount)}</Text>
        </View>;
      })}
    </> : null}
    <FormSheet visible={visible} title="Record a recovery" onClose={() => setVisible(false)}>
      {entry ? <Card style={styles.recoverySummary}><Text style={styles.workName}>{entry.customerName || 'Unknown customer'} · {entry.serviceNameSnapshot}</Text><Text style={styles.workHint}>Remaining {formatINR(getOutstandingForEntry(entry, data.recoveries))}</Text></Card> : null}
      <TextField label="Recovery date (YYYY-MM-DD)" value={date} onChangeText={setDate} placeholder="2026-12-04" />
      <TextField label="Amount received (₹)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0" />
      <ChoiceChips label="Received by" value={method} options={methods} onChange={setMethod} />
      <TextField label="Note (optional)" value={note} onChangeText={setNote} placeholder="Add a short note" />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button title="Save recovery" onPress={() => void recordRecovery()} />
    </FormSheet>
  </Page>;
}

const styles = StyleSheet.create({
  summary: { backgroundColor: colors.accentDark, borderColor: colors.accentDark, gap: spacing.xs }, summaryLabel: { color: '#F4DED0', fontSize: 10, fontWeight: '800', letterSpacing: 1.4 }, summaryValue: { color: colors.white, fontSize: 30, fontWeight: '800' }, summaryHint: { color: '#F4DED0', fontSize: 13 },
  customerCard: { gap: spacing.md }, customerTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md }, customerName: { color: colors.ink, fontSize: 16, fontWeight: '700', flex: 1 }, customerTotal: { color: colors.warning, fontSize: 16, fontWeight: '800' },
  workLine: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.md, flexDirection: 'row', alignItems: 'center', gap: spacing.md }, workName: { color: colors.ink, fontSize: 13, fontWeight: '700' }, workHint: { color: colors.muted, fontSize: 12 }, dueColumn: { alignItems: 'flex-end', gap: spacing.xs }, due: { color: colors.warning, fontSize: 14, fontWeight: '800' },
  sectionTitle: { color: colors.ink, fontSize: 18, fontWeight: '700', marginTop: spacing.sm }, recoveryLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: colors.border, paddingVertical: spacing.md }, recoveredAmount: { color: colors.sage, fontSize: 14, fontWeight: '800' },
  recoverySummary: { backgroundColor: colors.accentSoft }, error: { color: colors.warning, fontSize: 13, fontWeight: '600' },
});

