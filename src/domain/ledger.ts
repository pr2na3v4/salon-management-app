import type { Expense, ExpenseCategory, Recovery, SalonData, WorkEntry } from './models';

export type CashflowSummary = {
  serviceValue: number;
  cashReceived: number;
  onlineReceived: number;
  totalReceived: number;
  expenses: number;
  netCashflow: number;
  outstanding: number;
  expensesByCategory: Record<ExpenseCategory, number>;
};

const zeroCategories = (): Record<ExpenseCategory, number> => ({
  salon: 0, household: 0, groceries: 0, medicines: 0, other: 0,
});

export function getOutstandingForEntry(entry: WorkEntry, recoveries: Recovery[]): number {
  const recovered = recoveries
    .filter((item) => item.workEntryId === entry.id)
    .reduce((sum, item) => sum + item.amount, 0);
  return Math.max(0, entry.totalAmount - entry.cashReceived - entry.onlineReceived - recovered);
}

function buildSummary(data: SalonData, work: WorkEntry[], recoveries: Recovery[], expenses: Expense[]): CashflowSummary {
  const cashRecovered = recoveries.filter((item) => item.paymentMethod === 'cash').reduce((sum, item) => sum + item.amount, 0);
  const onlineRecovered = recoveries.filter((item) => item.paymentMethod === 'online').reduce((sum, item) => sum + item.amount, 0);
  const cashReceived = work.reduce((sum, item) => sum + item.cashReceived, 0) + cashRecovered;
  const onlineReceived = work.reduce((sum, item) => sum + item.onlineReceived, 0) + onlineRecovered;
  const expensesByCategory = zeroCategories();
  for (const expense of expenses) expensesByCategory[expense.category] += expense.amount;
  return {
    serviceValue: work.reduce((sum, item) => sum + item.totalAmount, 0),
    cashReceived,
    onlineReceived,
    totalReceived: cashReceived + onlineReceived,
    expenses: expenses.reduce((sum, item) => sum + item.amount, 0),
    netCashflow: cashReceived + onlineReceived - expenses.reduce((sum, item) => sum + item.amount, 0),
    outstanding: data.workEntries.reduce((sum, entry) => sum + getOutstandingForEntry(entry, data.recoveries), 0),
    expensesByCategory,
  };
}

export function getDailySummary(data: SalonData, date: string): CashflowSummary {
  const work = data.workEntries.filter((item) => item.date === date);
  const recoveries = data.recoveries.filter((item) => item.date === date);
  const expenses = data.expenses.filter((item) => item.date === date);
  return buildSummary(data, work, recoveries, expenses);
}

export function getRangeSummary(data: SalonData, startDate: string, endDate: string): CashflowSummary {
  const inRange = (date: string) => date >= startDate && date <= endDate;
  const work = data.workEntries.filter((item) => inRange(item.date));
  const recoveries = data.recoveries.filter((item) => inRange(item.date));
  const expenses = data.expenses.filter((item) => inRange(item.date));
  return buildSummary(data, work, recoveries, expenses);
}

export function getPaymentCountsInRange(data: SalonData, startDate: string, endDate: string): { cash: number; online: number } {
  const inRange = (date: string) => date >= startDate && date <= endDate;
  const workEntries = data.workEntries.filter((item) => inRange(item.date));
  const recoveries = data.recoveries.filter((item) => inRange(item.date));
  return {
    cash: workEntries.filter((item) => item.cashReceived > 0).length + recoveries.filter((item) => item.paymentMethod === 'cash' && item.amount > 0).length,
    online: workEntries.filter((item) => item.onlineReceived > 0).length + recoveries.filter((item) => item.paymentMethod === 'online' && item.amount > 0).length,
  };
}

export type CustomerBalance = { customerName: string; workEntries: WorkEntry[]; outstanding: number };
export function getCustomerBalances(data: SalonData): CustomerBalance[] {
  const grouped = new Map<string, CustomerBalance>();
  for (const entry of data.workEntries) {
    const outstanding = getOutstandingForEntry(entry, data.recoveries);
    if (outstanding <= 0) continue;
    const customerName = entry.customerName.trim() || 'Unknown customer';
    const key = customerName.toLocaleLowerCase();
    const current = grouped.get(key) ?? { customerName, workEntries: [], outstanding: 0 };
    current.workEntries.push(entry);
    current.outstanding += outstanding;
    grouped.set(key, current);
  }
  return [...grouped.values()].sort((a, b) => a.customerName.localeCompare(b.customerName));
}
