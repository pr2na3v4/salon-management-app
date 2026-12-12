import { useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import * as SMS from 'expo-sms';
import { useRouter } from 'expo-router';
import { Badge, Button, Card, ChoiceChips, EmptyState, FormSheet, Heading, MultiChoiceChips, Notice, Page, SearchField, TextField } from '@/components/ui';
import { formatINR, localDateString, localTimeString, shiftDate, displayDate, formatTime12Hour, parseTime12Hour } from '@/domain/format';
import type { WorkEntry, WorkServiceSnapshot } from '@/domain/models';
import { getOutstandingForEntry } from '@/domain/ledger';
import { useSalon } from '@/state/SalonProvider';
import { triggerHaptic } from '@/services/haptics';
import { buildBillMessage } from '@/services/billingMessage';
import { colors, radius, spacing } from '@/theme';

type DateView = 'day' | 'all';

export default function WorkScreen() {
  const { data, isReady, storageError, saveWorkEntry, deleteWorkEntry } = useSalon();
  const router = useRouter();
  const [date, setDate] = useState(localDateString());
  const [dateView, setDateView] = useState<DateView>('day');
  const [search, setSearch] = useState('');
  const [visible, setVisible] = useState(false);
  const [editing, setEditing] = useState<WorkEntry | null>(null);
  const [formDate, setFormDate] = useState(date);
  const [time, setTime] = useState(localTimeString());
  const [customerName, setCustomerName] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [customerSearch, setCustomerSearch] = useState('');
  const [stylistName, setStylistName] = useState('');
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [servicePrices, setServicePrices] = useState<Record<string, number>>({});
  const [cash, setCash] = useState('');
  const [online, setOnline] = useState('');
  const [error, setError] = useState('');
  const [sendingSmsId, setSendingSmsId] = useState('');
  const serviceOptions = data.services.filter((item) => item.active || (editing?.serviceItems ?? []).some((selected) => selected.serviceId === item.id));
  const totalAmount = selectedServiceIds.reduce((sum, id) => sum + (servicePrices[id] ?? 0), 0);
  const selectedCustomer = data.customers.find((item) => item.id === customerId);
  const matchingCustomers = useMemo(() => {
    const query = customerSearch.trim().toLocaleLowerCase();
    return data.customers.filter((item) => !query || `${item.name} ${item.phoneNumber}`.toLocaleLowerCase().includes(query)).slice(0, 5);
  }, [data.customers, customerSearch]);
  const entries = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return data.workEntries
      .filter((item) => dateView === 'all' || item.date === date)
      .filter((item) => !query || [item.date, formatTime12Hour(item.time), item.customerName, item.stylistName, item.serviceNameSnapshot, item.totalAmount, item.cashReceived, item.onlineReceived].some((value) => String(value).toLocaleLowerCase().includes(query)))
      .sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time));
  }, [data.workEntries, dateView, date, search]);
  const otherDayCount = data.workEntries.filter((item) => item.date !== date).length;

  function openForm(entry?: WorkEntry) {
    const initialItems: WorkServiceSnapshot[] = entry?.serviceItems ?? [];
    const first = data.services.find((item) => item.active);
    const items = entry ? initialItems : first ? [{ serviceId: first.id, serviceName: first.name, amount: first.currentRate }] : [];
    setEditing(entry ?? null);
    setFormDate(entry?.date ?? date);
    setTime(formatTime12Hour(entry?.time ?? localTimeString()));
    setCustomerName(entry?.customerName ?? '');
    setCustomerId(entry?.customerId ?? '');
    setCustomerSearch('');
    setStylistName(entry?.stylistName ?? '');
    setSelectedServiceIds(items.map((item) => item.serviceId));
    setServicePrices(Object.fromEntries(items.map((item) => [item.serviceId, item.amount])));
    setCash(String(entry?.cashReceived ?? ''));
    setOnline(String(entry?.onlineReceived ?? ''));
    setError('');
    setVisible(true);
  }

  function toggleService(id: string) {
    const selected = selectedServiceIds.includes(id);
    if (selected) {
      setSelectedServiceIds((previous) => previous.filter((serviceId) => serviceId !== id));
      return;
    }
    const service = serviceOptions.find((item) => item.id === id);
    if (!service) return;
    setServicePrices((previous) => ({ ...previous, [id]: service.currentRate }));
    setSelectedServiceIds((previous) => [...previous, id]);
  }

  async function save() {
    try {
      if (!selectedServiceIds.length) throw new Error('Choose at least one service.');
      const normalizedTime = parseTime12Hour(time);
      if (!normalizedTime) throw new Error('Enter the time like 9:30 AM or 2:15 PM.');
      const serviceItems: WorkServiceSnapshot[] = selectedServiceIds.map((id) => {
        const catalog = data.services.find((item) => item.id === id);
        const historical = editing?.serviceItems.find((item) => item.serviceId === id);
        return { serviceId: id, serviceName: historical?.serviceName ?? catalog?.name ?? '', amount: servicePrices[id] ?? catalog?.currentRate ?? 0 };
      });
      await saveWorkEntry({
        id: editing?.id, date: formDate.trim(), time: normalizedTime, customerName: selectedCustomer?.name ?? customerName.trim(), customerId: customerId || undefined,
        serviceItems, stylistName: stylistName.trim(), totalAmount, cashReceived: Number(cash) || 0, onlineReceived: Number(online) || 0,
      });
      await triggerHaptic('success');
      setDate(formDate.trim()); setDateView('day'); setVisible(false);
    } catch (caught) { await triggerHaptic('error'); setError(caught instanceof Error ? caught.message : 'Work could not be saved.'); }
  }

  function askDelete(entry: WorkEntry) {
    Alert.alert('Delete this work entry?', 'This can’t be undone. Entries with recoveries must stay in the ledger.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => { void triggerHaptic('confirm'); deleteWorkEntry(entry.id).catch(async (caught: unknown) => { await triggerHaptic('error'); Alert.alert('Could not delete', caught instanceof Error ? caught.message : 'Try again.'); }); } },
    ]);
  }

  async function messageBill(entry: WorkEntry) {
    const customer = data.customers.find((item) => item.id === entry.customerId);
    if (!customer) {
      Alert.alert('Customer phone number needed', 'Link this work entry to a saved customer before creating a bill message.');
      return;
    }
    setSendingSmsId(entry.id);
    try {
      if (!(await SMS.isAvailableAsync())) {
        Alert.alert('Text messages unavailable', 'This phone cannot open the SMS composer right now.');
        return;
      }
      await SMS.sendSMSAsync(customer.phoneNumber, buildBillMessage(entry, customer, data.recoveries));
    } catch (caught) {
      Alert.alert('Could not open text message', caught instanceof Error ? caught.message : 'Try again.');
    } finally {
      setSendingSmsId('');
    }
  }

  return <Page>
    <Heading title="Daily work" subtitle="Record each visit, select every service, and track how it was paid." />
    {storageError ? <Notice>{storageError} Restore a backup before making new entries.</Notice> : null}
    <SearchField value={search} onChangeText={setSearch} placeholder="Search customer, service, stylist or date" />
    <Card style={styles.dateCard}>
      <ChoiceChips label="Show records" value={dateView} options={[{ value: 'day', label: 'Selected day' }, { value: 'all', label: 'All dates' }]} onChange={setDateView} />
      {dateView === 'day' ? <View style={styles.dateRow}>
        <Pressable style={styles.dateArrow} accessibilityLabel="Previous day" onPress={() => setDate((value) => shiftDate(value, -1))}><Text style={styles.arrowText}>‹</Text></Pressable>
        <View style={{ flex: 1 }}><Text style={styles.dateLabel}>WORK DATE</Text><Text style={styles.dateValue}>{displayDate(date)}</Text></View>
        <Pressable style={styles.dateArrow} accessibilityLabel="Next day" onPress={() => setDate((value) => shiftDate(value, 1))}><Text style={styles.arrowText}>›</Text></Pressable>
      </View> : <Text style={styles.formHint}>Showing all {data.workEntries.length} saved work entries.</Text>}
      <Button title="Add work" onPress={() => openForm()} />
    </Card>
    <View style={styles.totalRow}><Text style={styles.totalLabel}>{entries.length} {entries.length === 1 ? 'entry' : 'entries'}{dateView === 'day' ? '' : ' · all dates'}</Text><Text style={styles.totalValue}>{formatINR(entries.reduce((sum, item) => sum + item.totalAmount, 0))}</Text></View>
    {!isReady ? <Card><Text style={styles.muted}>Opening your ledger…</Text></Card> : null}
    {dateView === 'day' && !entries.length && otherDayCount > 0 ? <Notice tone="sage">Your earlier work is still saved. Choose “All dates” above to see {otherDayCount} entries from other days.</Notice> : null}
    {!entries.length && isReady ? <EmptyState title={search.trim() ? 'No matching work' : dateView === 'all' ? 'No work recorded yet' : 'No work recorded for this day'} message={search.trim() ? 'Try a different customer, service, stylist, or date.' : 'Add the first service entry. Any unpaid amount stays on the customer balance list.'} /> : null}
    {entries.map((entry) => {
      const due = getOutstandingForEntry(entry, data.recoveries);
      return <Card key={entry.id} style={styles.entryCard}>
        <View style={styles.entryTop}><View style={{ flex: 1, gap: 4 }}><Text style={styles.serviceName}>{entry.serviceNameSnapshot}</Text><Text style={styles.muted}>{dateView === 'all' ? `${displayDate(entry.date)} · ` : ''}{formatTime12Hour(entry.time)}{entry.customerName ? ` · ${entry.customerName}` : ' · Customer not named'}</Text></View><Text style={styles.amount}>{formatINR(entry.totalAmount)}</Text></View>
        {entry.stylistName ? <Text style={styles.stylist}>Stylist · {entry.stylistName}</Text> : null}
        <View style={styles.badges}><Badge tone="sage">Cash {formatINR(entry.cashReceived)}</Badge><Badge tone="sage">Online {formatINR(entry.onlineReceived)}</Badge>{due > 0 ? <Badge tone="warning">Due {formatINR(due)}</Badge> : <Badge>Paid</Badge>}</View>
        <View style={styles.entryActions}>{entry.customerId ? <Button title={sendingSmsId === entry.id ? 'Opening…' : 'Bill SMS'} variant="secondary" compact disabled={!!sendingSmsId} onPress={() => void messageBill(entry)} /> : null}<Button title="Edit" variant="secondary" compact onPress={() => openForm(entry)} /><Button title="Delete" variant="quiet" compact onPress={() => askDelete(entry)} /></View>
      </Card>;
    })}
    <FormSheet visible={visible} title={editing ? 'Edit work' : 'New work entry'} onClose={() => setVisible(false)}>
      {serviceOptions.length ? <MultiChoiceChips label="Services · select all that apply" values={selectedServiceIds} options={serviceOptions.map((item) => ({ value: item.id, label: `${item.name} · ${formatINR(selectedServiceIds.includes(item.id) ? servicePrices[item.id] ?? item.currentRate : item.currentRate)}` }))} onChange={toggleService} /> : <Card style={styles.noService}><Text style={styles.noServiceText}>Add a service and price before recording work.</Text><Button title="Set up services" variant="secondary" onPress={() => { setVisible(false); router.push('/services'); }} /></Card>}
      <Card style={styles.totalCard}><View style={styles.totalRow}><Text style={styles.totalLabel}>Total service amount</Text><Text style={styles.totalValue}>{formatINR(totalAmount)}</Text></View><Text style={styles.formHint}>Selected service prices are added automatically.</Text></Card>
      <TextField label="Date (YYYY-MM-DD)" value={formDate} onChangeText={setFormDate} placeholder="2026-12-06" />
      <View style={styles.twoFields}><View style={{ flex: 1 }}><TextField label="Time (12-hour)" value={time} onChangeText={setTime} placeholder="9:30 AM" /></View><View style={{ flex: 1 }}><TextField label="Stylist (optional)" value={stylistName} onChangeText={setStylistName} placeholder="Name" /></View></View>
      <Card style={styles.customerPicker}>
        <Text style={styles.customerPickerTitle}>Saved customer (optional)</Text>
        {selectedCustomer ? <View style={styles.selectedCustomer}>
          <View style={{ flex: 1, gap: 3 }}><Text style={styles.customerMatchName}>{selectedCustomer.name}</Text><Text style={styles.formHint}>{selectedCustomer.phoneNumber}</Text></View>
          <Button title="Clear" variant="quiet" compact onPress={() => setCustomerId('')} />
        </View> : <>
          <SearchField value={customerSearch} onChangeText={setCustomerSearch} placeholder="Search saved customers" />
          {matchingCustomers.map((customer) => <Pressable key={customer.id} style={styles.customerMatch} accessibilityRole="button" onPress={() => { setCustomerId(customer.id); setCustomerName(customer.name); setCustomerSearch(''); }}>
            <Text style={styles.customerMatchName}>{customer.name}</Text><Text style={styles.formHint}>{customer.phoneNumber}</Text>
          </Pressable>)}
          {!matchingCustomers.length ? <Text style={styles.formHint}>{data.customers.length ? 'No matching customer. Try another search.' : 'No customer profiles saved yet.'}</Text> : null}
          <Button title="Manage customers" variant="secondary" onPress={() => router.push('/customers')} />
          <TextField label="Customer name for this visit (optional)" value={customerName} onChangeText={setCustomerName} placeholder="Name only; not saved to the customer list" />
        </>}
      </Card>
      <View style={styles.twoFields}><View style={{ flex: 1 }}><TextField label="Cash received (₹)" value={cash} onChangeText={setCash} keyboardType="decimal-pad" placeholder="0" /></View><View style={{ flex: 1 }}><TextField label="Online received (₹)" value={online} onChangeText={setOnline} keyboardType="decimal-pad" placeholder="0" /></View></View>
      <Text style={styles.formHint}>Remaining {formatINR(Math.max(0, totalAmount - (Number(cash) || 0) - (Number(online) || 0)))} will be tracked as unpaid.</Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button title={editing ? 'Save changes' : 'Save work'} onPress={() => void save()} />
    </FormSheet>
  </Page>;
}

const styles = StyleSheet.create({
  dateCard: { gap: spacing.md }, dateRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  dateArrow: { width: 42, height: 42, borderRadius: radius.pill, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' }, arrowText: { fontSize: 25, color: colors.accent, lineHeight: 28 },
  dateLabel: { color: colors.muted, fontSize: 10, fontWeight: '800', letterSpacing: 1.1 }, dateValue: { color: colors.ink, fontSize: 17, fontWeight: '700', marginTop: 2 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md }, totalLabel: { color: colors.muted, fontSize: 13, fontWeight: '600' }, totalValue: { color: colors.ink, fontSize: 16, fontWeight: '800' },
  entryCard: { gap: spacing.md }, entryTop: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md }, serviceName: { color: colors.ink, fontSize: 16, fontWeight: '700' }, amount: { color: colors.ink, fontSize: 16, fontWeight: '800' },
  muted: { color: colors.muted, fontSize: 13, lineHeight: 19 }, stylist: { color: colors.muted, fontSize: 12 }, badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }, entryActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm },
  twoFields: { flexDirection: 'row', gap: spacing.md }, formHint: { color: colors.muted, fontSize: 13, lineHeight: 19 }, error: { color: colors.warning, fontSize: 13, fontWeight: '600' },
  customerPicker: { gap: spacing.sm }, customerPickerTitle: { color: colors.ink, fontSize: 14, fontWeight: '700' },
  selectedCustomer: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.accentSoft, borderRadius: radius.md, padding: spacing.md },
  customerMatch: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.md, padding: spacing.md, gap: 3 },
  customerMatchName: { color: colors.ink, fontSize: 14, fontWeight: '700' },
  noService: { backgroundColor: colors.accentSoft }, noServiceText: { color: colors.ink, fontSize: 14, lineHeight: 20 }, totalCard: { backgroundColor: colors.accentSoft },
});
