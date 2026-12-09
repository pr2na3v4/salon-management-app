import { useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Badge, Button, Card, ChoiceChips, EmptyState, FormSheet, Heading, Notice, Page, SearchField, TextField } from '@/components/ui';
import { EXPENSE_CATEGORIES, type Expense, type ExpenseCategory } from '@/domain/models';
import { displayDate, formatINR, localDateString, shiftDate } from '@/domain/format';
import { useSalon } from '@/state/SalonProvider';
import { triggerHaptic } from '@/services/haptics';
import { colors, radius, spacing } from '@/theme';

type DateView = 'day' | 'all';

export default function ExpensesScreen() {
  const { data, storageError, saveExpense, deleteExpense } = useSalon();
  const [date, setDate] = useState(localDateString());
  const [dateView, setDateView] = useState<DateView>('day');
  const [search, setSearch] = useState('');
  const [visible, setVisible] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [formDate, setFormDate] = useState(date);
  const [category, setCategory] = useState<ExpenseCategory>('salon');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const expenses = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return data.expenses
      .filter((item) => dateView === 'all' || item.date === date)
      .filter((item) => !query || [item.date, item.category, item.note, item.amount].some((value) => String(value).toLocaleLowerCase().includes(query)))
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  }, [data.expenses, dateView, date, search]);
  const otherDayCount = data.expenses.filter((item) => item.date !== date).length;

  function openForm(expense?: Expense) {
    setEditing(expense ?? null); setFormDate(expense?.date ?? date); setCategory(expense?.category ?? 'salon');
    setAmount(expense ? String(expense.amount) : ''); setNote(expense?.note ?? ''); setError(''); setVisible(true);
  }
  async function save() {
    try { await saveExpense({ id: editing?.id, date: formDate.trim(), category, amount: Number(amount), note: note.trim() }); await triggerHaptic('success'); setDate(formDate.trim()); setDateView('day'); setVisible(false); }
    catch (caught) { await triggerHaptic('error'); setError(caught instanceof Error ? caught.message : 'Expense could not be saved.'); }
  }
  function askDelete(expense: Expense) {
    Alert.alert('Delete this expense?', 'This can’t be undone.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => { void triggerHaptic('confirm'); deleteExpense(expense.id).catch(async () => { await triggerHaptic('error'); Alert.alert('Could not delete', 'Please try again.'); }); } }]);
  }

  return <Page>
    <Heading title="Expenses" subtitle="Keep salon and other spending easy to review." />
    {storageError ? <Notice>{storageError} Restore a backup before making new entries.</Notice> : null}
    <SearchField value={search} onChangeText={setSearch} placeholder="Search note, category, amount or date" />
    <Card style={styles.dateCard}>
      <ChoiceChips label="Show records" value={dateView} options={[{ value: 'day', label: 'Selected day' }, { value: 'all', label: 'All dates' }]} onChange={setDateView} />
      {dateView === 'day' ? <View style={styles.dateRow}><Pressable style={styles.dateArrow} accessibilityLabel="Previous day" onPress={() => setDate((value) => shiftDate(value, -1))}><Text style={styles.arrow}>‹</Text></Pressable><View style={{ flex: 1 }}><Text style={styles.dateLabel}>EXPENSE DATE</Text><Text style={styles.dateValue}>{displayDate(date)}</Text></View><Pressable style={styles.dateArrow} accessibilityLabel="Next day" onPress={() => setDate((value) => shiftDate(value, 1))}><Text style={styles.arrow}>›</Text></Pressable></View> : <Text style={styles.muted}>Showing all {data.expenses.length} saved expenses.</Text>}
      <Button title="Add expense" onPress={() => openForm()} />
    </Card>
    <View style={styles.totalRow}><Text style={styles.muted}>{expenses.length} {expenses.length === 1 ? 'expense' : 'expenses'}{dateView === 'day' ? '' : ' · all dates'}</Text><Text style={styles.total}>{formatINR(expenses.reduce((sum, item) => sum + item.amount, 0))}</Text></View>
    {dateView === 'day' && !expenses.length && otherDayCount > 0 ? <Notice tone="sage">Your earlier expenses are still saved. Choose “All dates” above to see {otherDayCount} expenses from other days.</Notice> : null}
    {!expenses.length ? <EmptyState title={search.trim() ? 'No matching expenses' : dateView === 'all' ? 'No expenses recorded yet' : 'No expenses for this day'} message={search.trim() ? 'Try a different note, category, amount, or date.' : 'Record salon costs, household spending, groceries, medicines, or another expense.'} /> : null}
    {expenses.map((expense) => <Card key={expense.id} style={styles.expenseCard}>
      <View style={styles.expenseTop}><View style={{ flex: 1, gap: spacing.xs }}><Badge tone={expense.category === 'salon' ? 'sage' : 'neutral'}>{EXPENSE_CATEGORIES.find((item) => item.value === expense.category)?.label ?? 'Other'}</Badge>{expense.note ? <Text style={styles.note}>{expense.note}</Text> : <Text style={styles.muted}>{displayDate(expense.date)}</Text>}{dateView === 'all' && expense.note ? <Text style={styles.muted}>{displayDate(expense.date)}</Text> : null}</View><Text style={styles.total}>{formatINR(expense.amount)}</Text></View>
      <View style={styles.actions}><Button title="Edit" compact variant="secondary" onPress={() => openForm(expense)} /><Button title="Delete" compact variant="quiet" onPress={() => askDelete(expense)} /></View>
    </Card>)}
    <FormSheet visible={visible} title={editing ? 'Edit expense' : 'New expense'} onClose={() => setVisible(false)}>
      <TextField label="Date (YYYY-MM-DD)" value={formDate} onChangeText={setFormDate} placeholder="2026-12-06" />
      <ChoiceChips label="Category" value={category} options={EXPENSE_CATEGORIES} onChange={setCategory} />
      <TextField label="Amount (₹)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0" />
      <TextField label="Note (optional)" value={note} onChangeText={setNote} placeholder="What was this for?" />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button title={editing ? 'Save changes' : 'Save expense'} onPress={() => void save()} />
    </FormSheet>
  </Page>;
}

const styles = StyleSheet.create({
  dateCard: { gap: spacing.md }, dateRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  dateArrow: { width: 42, height: 42, borderRadius: radius.pill, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' }, arrow: { fontSize: 25, color: colors.accent },
  dateLabel: { color: colors.muted, fontSize: 10, fontWeight: '800', letterSpacing: 1.1 }, dateValue: { color: colors.ink, fontSize: 17, fontWeight: '700', marginTop: 2 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md }, total: { color: colors.ink, fontSize: 16, fontWeight: '800' }, muted: { color: colors.muted, fontSize: 13 },
  expenseCard: { gap: spacing.md }, expenseTop: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md }, note: { color: colors.ink, fontSize: 14 }, actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm }, error: { color: colors.warning, fontSize: 13, fontWeight: '600' },
});
