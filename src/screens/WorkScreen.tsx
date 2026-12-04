import { useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Badge, Button, Card, ChoiceChips, EmptyState, FormSheet, Heading, Page, TextField } from '@/components/ui';
import { formatINR, localDateString, localTimeString, shiftDate, displayDate } from '@/domain/format';
import type { WorkEntry } from '@/domain/models';
import { getOutstandingForEntry } from '@/domain/ledger';
import { useSalon } from '@/state/SalonProvider';
import { colors, radius, spacing } from '@/theme';

export default function WorkScreen() {
  const { data, isReady, saveWorkEntry, deleteWorkEntry } = useSalon();
  const router = useRouter();
  const [date, setDate] = useState(localDateString());
  const [visible, setVisible] = useState(false);
  const [editing, setEditing] = useState<WorkEntry | null>(null);
  const [formDate, setFormDate] = useState(date);
  const [time, setTime] = useState(localTimeString());
  const [customerName, setCustomerName] = useState('');
  const [stylistName, setStylistName] = useState('');
  const [serviceId, setServiceId] = useState('');
  const [amount, setAmount] = useState('');
  const [cash, setCash] = useState('');
  const [online, setOnline] = useState('');
  const [error, setError] = useState('');
  const services = data.services.filter((item) => item.active);
  const entries = useMemo(() => data.workEntries.filter((item) => item.date === date).sort((a, b) => b.time.localeCompare(a.time)), [data.workEntries, date]);
  const selectedService = services.find((item) => item.id === serviceId);

  function openForm(entry?: WorkEntry) {
    const firstService = services[0];
    setEditing(entry ?? null);
    setFormDate(entry?.date ?? date);
    setTime(entry?.time ?? localTimeString());
    setCustomerName(entry?.customerName ?? '');
    setStylistName(entry?.stylistName ?? '');
    setServiceId(entry?.serviceId ?? firstService?.id ?? '');
    setAmount(String(entry?.totalAmount ?? firstService?.currentRate ?? ''));
    setCash(String(entry?.cashReceived ?? ''));
    setOnline(String(entry?.onlineReceived ?? ''));
    setError('');
    setVisible(true);
  }

  async function save() {
    try {
      if (!selectedService && !editing?.serviceNameSnapshot) throw new Error('Add a service before recording work.');
      await saveWorkEntry({
        id: editing?.id, date: formDate.trim(), time: time.trim(), customerName: customerName.trim(),
        serviceId: serviceId || editing?.serviceId || '', serviceNameSnapshot: editing?.serviceNameSnapshot,
        stylistName: stylistName.trim(), totalAmount: Number(amount), cashReceived: Number(cash) || 0, onlineReceived: Number(online) || 0,
      });
      setDate(formDate.trim()); setVisible(false);
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Work could not be saved.'); }
  }

  function askDelete(entry: WorkEntry) {
    Alert.alert('Delete this work entry?', 'This can’t be undone. Entries with recoveries must stay in the ledger.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteWorkEntry(entry.id).catch((error: unknown) => Alert.alert('Could not delete', error instanceof Error ? error.message : 'Try again.')) },
    ]);
  }

  return <Page>
    <Heading title="Daily work" subtitle="Record each service and how it was paid." />
    <Card style={styles.dateCard}>
      <View style={styles.dateRow}>
        <Pressable style={styles.dateArrow} onPress={() => setDate((value) => shiftDate(value, -1))}><Text style={styles.arrowText}>‹</Text></Pressable>
        <View style={{ flex: 1 }}><Text style={styles.dateLabel}>WORK DATE</Text><Text style={styles.dateValue}>{displayDate(date)}</Text></View>
        <Pressable style={styles.dateArrow} onPress={() => setDate((value) => shiftDate(value, 1))}><Text style={styles.arrowText}>›</Text></Pressable>
      </View>
      <Button title="Add work" onPress={() => openForm()} />
    </Card>
    <View style={styles.totalRow}><Text style={styles.totalLabel}>{entries.length} {entries.length === 1 ? 'entry' : 'entries'}</Text><Text style={styles.totalValue}>{formatINR(entries.reduce((sum, item) => sum + item.totalAmount, 0))}</Text></View>
    {!isReady ? <Card><Text style={styles.muted}>Opening your ledger…</Text></Card> : null}
    {!entries.length && isReady ? <EmptyState title="No work recorded for this day" message="Add the first service entry. Unpaid amounts will be tracked as customer balances." /> : null}
    {entries.map((entry) => {
      const due = getOutstandingForEntry(entry, data.recoveries);
      return <Card key={entry.id} style={styles.entryCard}>
        <View style={styles.entryTop}><View style={{ flex: 1, gap: 4 }}><Text style={styles.serviceName}>{entry.serviceNameSnapshot}</Text><Text style={styles.muted}>{entry.time}{entry.customerName ? ` · ${entry.customerName}` : ' · Customer not named'}</Text></View><Text style={styles.amount}>{formatINR(entry.totalAmount)}</Text></View>
        {entry.stylistName ? <Text style={styles.stylist}>Stylist · {entry.stylistName}</Text> : null}
        <View style={styles.badges}><Badge tone="sage">Cash {formatINR(entry.cashReceived)}</Badge><Badge tone="sage">Online {formatINR(entry.onlineReceived)}</Badge>{due > 0 ? <Badge tone="warning">Due {formatINR(due)}</Badge> : <Badge>Paid</Badge>}</View>
        <View style={styles.entryActions}><Button title="Edit" variant="secondary" compact onPress={() => openForm(entry)} /><Button title="Delete" variant="quiet" compact onPress={() => askDelete(entry)} /></View>
      </Card>;
    })}
    <FormSheet visible={visible} title={editing ? 'Edit work' : 'New work entry'} onClose={() => setVisible(false)}>
      {services.length ? <ChoiceChips label="Service" value={serviceId} options={services.map((item) => ({ value: item.id, label: `${item.name} · ${formatINR(item.currentRate)}` }))} onChange={(id) => { setServiceId(id); const found = services.find((item) => item.id === id); if (found) setAmount(String(found.currentRate)); }} /> : <Card style={styles.noService}><Text style={styles.noServiceText}>Add a service and price before recording work.</Text><Button title="Set up services" variant="secondary" onPress={() => { setVisible(false); router.push('/services'); }} /></Card>}
      <TextField label="Date (YYYY-MM-DD)" value={formDate} onChangeText={setFormDate} placeholder="2026-12-04" />
      <View style={styles.twoFields}><View style={{ flex: 1 }}><TextField label="Time (24-hour)" value={time} onChangeText={setTime} placeholder="09:30" /></View><View style={{ flex: 1 }}><TextField label="Stylist (optional)" value={stylistName} onChangeText={setStylistName} placeholder="Name" /></View></View>
      <TextField label="Customer (optional)" value={customerName} onChangeText={setCustomerName} placeholder="Customer name" />
      <TextField label="Service amount (₹)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0" />
      <View style={styles.twoFields}><View style={{ flex: 1 }}><TextField label="Cash received (₹)" value={cash} onChangeText={setCash} keyboardType="decimal-pad" placeholder="0" /></View><View style={{ flex: 1 }}><TextField label="Online received (₹)" value={online} onChangeText={setOnline} keyboardType="decimal-pad" placeholder="0" /></View></View>
      <Text style={styles.formHint}>Remaining {formatINR(Math.max(0, (Number(amount) || 0) - (Number(cash) || 0) - (Number(online) || 0)))} will be tracked as unpaid.</Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button title={editing ? 'Save changes' : 'Save work'} onPress={() => void save()} />
    </FormSheet>
  </Page>;
}

const styles = StyleSheet.create({
  dateCard: { gap: spacing.md }, dateRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  dateArrow: { width: 42, height: 42, borderRadius: radius.pill, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' }, arrowText: { fontSize: 25, color: colors.accent, lineHeight: 28 },
  dateLabel: { color: colors.muted, fontSize: 10, fontWeight: '800', letterSpacing: 1.1 }, dateValue: { color: colors.ink, fontSize: 17, fontWeight: '700', marginTop: 2 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, totalLabel: { color: colors.muted, fontSize: 13, fontWeight: '600' }, totalValue: { color: colors.ink, fontSize: 16, fontWeight: '800' },
  entryCard: { gap: spacing.md }, entryTop: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md }, serviceName: { color: colors.ink, fontSize: 16, fontWeight: '700' }, amount: { color: colors.ink, fontSize: 16, fontWeight: '800' },
  muted: { color: colors.muted, fontSize: 13, lineHeight: 19 }, stylist: { color: colors.muted, fontSize: 12 }, badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }, entryActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm },
  twoFields: { flexDirection: 'row', gap: spacing.md }, formHint: { color: colors.muted, fontSize: 13 }, error: { color: colors.warning, fontSize: 13, fontWeight: '600' },
  noService: { backgroundColor: colors.accentSoft }, noServiceText: { color: colors.ink, fontSize: 14, lineHeight: 20 },
});

