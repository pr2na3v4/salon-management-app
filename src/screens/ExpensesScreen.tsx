import { useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Badge, Button, Card, ChoiceChips, EmptyState, FormSheet, Heading, Page, TextField } from '@/components/ui';
import { EXPENSE_CATEGORIES, type Expense, type ExpenseCategory } from '@/domain/models';
import { displayDate, formatINR, localDateString, shiftDate } from '@/domain/format';
import { useSalon } from '@/state/SalonProvider';
import { colors, radius, spacing } from '@/theme';

export default function ExpensesScreen() {
  const { data, saveExpense, deleteExpense } = useSalon();
  const [date, setDate] = useState(localDateString());
  const [visible, setVisible] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [formDate, setFormDate] = useState(date);
  const [category, setCategory] = useState<ExpenseCategory>('salon');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const expenses = useMemo(() => data.expenses.filter((item) => item.date === date).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [data.expenses, date]);

  function openForm(expense?: Expense) {
    setEditing(expense ?? null); setFormDate(expense?.date ?? date); setCategory(expense?.category ?? 'salon');
    setAmount(expense ? String(expense.amount) : ''); setNote(expense?.note ?? ''); setError(''); setVisible(true);
  }
  async function save() {
    try { await saveExpense({ id: editing?.id, date: formDate.trim(), category, amount: Number(amount), note: note.trim() }); setDate(formDate.trim()); setVisible(false); }
    catch (caught) { setError(caught instanceof Error ? caught.message : 'Expense could not be saved.'); }
  }
  function askDelete(expense: Expense) {
    Alert.alert('Delete this expense?', 'This can’t be undone.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => deleteExpense(expense.id).catch(() => Alert.alert('Could not delete', 'Please try again.')) }]);
  }

  return <Page>
    <Heading title="Expenses" subtitle="Keep salon and other spending easy to review." />
    <Card style={styles.dateCard}>
      <View style={styles.dateRow}><Pressable style={styles.dateArrow} onPress={() => setDate((value) => shiftDate(value, -1))}><Text style={styles.arrow}>‹</Text></Pressable><View style={{ flex: 1 }}><Text style={styles.dateLabel}>EXPENSE DATE</Text><Text style={styles.dateValue}>{displayDate(date)}</Text></View><Pressable style={styles.dateArrow} onPress={() => setDate((value) => shiftDate(value, 1))}><Text style={styles.arrow}>›</Text></Pressable></View>
      <Button title="Add expense" onPress={() => openForm()} />
    </Card>
    <View style={styles.totalRow}><Text style={styles.muted}>{expenses.length} {expenses.length === 1 ? 'expense' : 'expenses'}</Text><Text style={styles.total}>{formatINR(expenses.reduce((sum, item) => sum + item.amount, 0))}</Text></View>
    {!expenses.length ? <EmptyState title="No expenses for this day" message="Record salon costs, household spending, groceries, medicines, or another expense." /> : null}
    {expenses.map((expense) => <Card key={expense.id} style={styles.expenseCard}>
      <View style={styles.expenseTop}><View style={{ flex: 1, gap: spacing.xs }}><Badge tone={expense.category === 'salon' ? 'sage' : 'neutral'}>{EXPENSE_CATEGORIES.find((item) => item.value === expense.category)?.label ?? 'Other'}</Badge>{expense.note ? <Text style={styles.note}>{expense.note}</Text> : <Text style={styles.muted}>{displayDate(expense.date)}</Text>}</View><Text style={styles.total}>{formatINR(expense.amount)}</Text></View>
      <View style={styles.actions}><Button title="Edit" compact variant="secondary" onPress={() => openForm(expense)} /><Button title="Delete" compact variant="quiet" onPress={() => askDelete(expense)} /></View>
    </Card>)}
    <FormSheet visible={visible} title={editing ? 'Edit expense' : 'New expense'} onClose={() => setVisible(false)}>
      <TextField label="Date (YYYY-MM-DD)" value={formDate} onChangeText={setFormDate} placeholder="2026-12-04" />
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
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, total: { color: colors.ink, fontSize: 16, fontWeight: '800' }, muted: { color: colors.muted, fontSize: 13 },
  expenseCard: { gap: spacing.md }, expenseTop: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md }, note: { color: colors.ink, fontSize: 14 }, actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm }, error: { color: colors.warning, fontSize: 13, fontWeight: '600' },
});
