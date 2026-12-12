import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, Card, EmptyState, FormSheet, Heading, Notice, Page, SearchField, TextField } from '@/components/ui';
import type { Customer } from '@/domain/models';
import { findCustomerSuggestions, isSameCustomer, normalizeCustomerName } from '@/domain/customers';
import { useSalon } from '@/state/SalonProvider';
import { colors, spacing } from '@/theme';

export default function CustomersScreen() {
  const { data, isReady, storageError, saveCustomer } = useSalon();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [visible, setVisible] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [name, setName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const customers = useMemo(() => {
    const search = query.trim().toLocaleLowerCase();
    return data.customers.filter((customer) => !search || `${customer.name} ${customer.phoneNumber}`.toLocaleLowerCase().includes(search))
      .sort((left, right) => left.name.localeCompare(right.name));
  }, [data.customers, query]);
  const suggestedCustomers = useMemo(() => findCustomerSuggestions(data.customers.filter((customer) => customer.id !== editing?.id), name), [data.customers, editing?.id, name]);
  const sameNameCustomers = useMemo(() => {
    const normalizedName = normalizeCustomerName(name);
    return normalizedName ? data.customers.filter((customer) => customer.id !== editing?.id && normalizeCustomerName(customer.name) === normalizedName) : [];
  }, [data.customers, editing?.id, name]);
  const exactCustomer = suggestedCustomers.find((customer) => isSameCustomer(name, phoneNumber, customer));

  function openForm(customer?: Customer) {
    setEditing(customer ?? null);
    setName(customer?.name ?? '');
    setPhoneNumber(customer?.phoneNumber ?? '');
    setError('');
    setVisible(true);
  }

  async function save() {
    setBusy(true);
    setError('');
    try {
      await saveCustomer({ id: editing?.id, name, phoneNumber });
      setVisible(false);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Customer could not be saved.');
    } finally {
      setBusy(false);
    }
  }

  return <Page>
    <Button title="Back" variant="quiet" onPress={() => router.back()} />
    <Heading title="Customers" subtitle="Save each customer once and select them for future visits and bills." />
    {storageError ? <Notice>{storageError} Restore a backup before editing customers.</Notice> : null}
    <Button title="Add customer" onPress={() => openForm()} disabled={!!storageError} />
    <SearchField value={query} onChangeText={setQuery} placeholder="Search customer name or phone" />
    {!isReady ? <Card><Text style={styles.muted}>Opening your customer list…</Text></Card> : null}
    {!customers.length && isReady ? <EmptyState title={query.trim() ? 'No matching customers' : 'No customers saved yet'} message={query.trim() ? 'Try another name or phone number.' : 'Add a customer to reuse their phone number when recording work.'} /> : null}
    {customers.map((customer) => <Card key={customer.id} style={styles.customerCard}>
      <Pressable accessibilityRole="button" style={styles.customerInfo} onPress={() => router.push({ pathname: '/customer/[id]', params: { id: customer.id } })}>
        <Text style={styles.customerName}>{customer.name}</Text>
        <Text style={styles.phone}>{customer.phoneNumber}</Text>
        <Text style={styles.detailHint}>View bills and history</Text>
      </Pressable>
      <Button title="Edit" variant="secondary" compact onPress={() => openForm(customer)} disabled={!!storageError} />
    </Card>)}
    <FormSheet visible={visible} title={editing ? 'Edit customer' : 'Add customer'} onClose={() => setVisible(false)}>
      <TextField label="Customer name" value={name} onChangeText={setName} placeholder="Full name" />
      <TextField label="Phone number" value={phoneNumber} onChangeText={setPhoneNumber} placeholder="+91 98765 43210" keyboardType="phone-pad" />
      <Text style={styles.muted}>Use 7–15 digits. A leading + and spaces are allowed.</Text>
      {suggestedCustomers.map((customer) => <Pressable key={customer.id} style={styles.suggestion} accessibilityRole="button" onPress={() => { setVisible(false); router.push({ pathname: '/customer/[id]', params: { id: customer.id } }); }}>
        <Text style={styles.customerName}>{customer.name}</Text><Text style={styles.phone}>{customer.phoneNumber}</Text><Text style={styles.detailHint}>View saved customer</Text>
      </Pressable>)}
      {sameNameCustomers.length ? <Notice tone={exactCustomer ? 'sage' : 'warning'}>{exactCustomer ? 'This customer is already saved with the same phone number. Open the saved profile above instead.' : 'A customer with this name is already saved. Check the phone number before saving a separate profile.'}</Notice> : null}
      {error ? <Notice>{error}</Notice> : null}
      <Button title={busy ? 'Saving…' : editing ? 'Save changes' : sameNameCustomers.length ? 'Save separate profile' : 'Save customer'} onPress={() => void save()} disabled={busy || !!exactCustomer || !!storageError} />
    </FormSheet>
  </Page>;
}

const styles = StyleSheet.create({
  customerCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  customerInfo: { flex: 1, gap: spacing.xs },
  customerName: { color: colors.ink, fontSize: 16, fontWeight: '700' },
  phone: { color: colors.accentDark, fontSize: 14, fontWeight: '600' },
  detailHint: { color: colors.muted, fontSize: 12 },
  suggestion: { gap: spacing.xs, backgroundColor: colors.accentSoft, borderRadius: 12, padding: spacing.md },
  muted: { color: colors.muted, fontSize: 13, lineHeight: 19 },
});
