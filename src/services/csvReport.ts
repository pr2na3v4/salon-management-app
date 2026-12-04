import type { SalonData } from '@/domain/models';
import { EXPENSE_CATEGORIES } from '@/domain/models';
import { getOutstandingForEntry } from '@/domain/ledger';

function cell(value: string | number): string {
  const text = String(value ?? '');
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function createCsvReport(data: SalonData, startDate: string, endDate: string): string {
  const rows: (string | number)[][] = [[
    'Record type', 'Date', 'Time', 'Customer', 'Service or category', 'Stylist', 'Amount', 'Cash', 'Online', 'Remaining', 'Note',
  ]];
  const inRange = (date: string) => date >= startDate && date <= endDate;
  for (const work of data.workEntries.filter((item) => inRange(item.date))) {
    rows.push(['Work', work.date, work.time, work.customerName, work.serviceNameSnapshot, work.stylistName, work.totalAmount, work.cashReceived, work.onlineReceived, getOutstandingForEntry(work, data.recoveries), '']);
  }
  for (const recovery of data.recoveries.filter((item) => inRange(item.date))) {
    const work = data.workEntries.find((item) => item.id === recovery.workEntryId);
    rows.push(['Recovery', recovery.date, '', work?.customerName ?? '', work?.serviceNameSnapshot ?? '', '', recovery.amount,
      recovery.paymentMethod === 'cash' ? recovery.amount : 0, recovery.paymentMethod === 'online' ? recovery.amount : 0, '', recovery.note]);
  }
  for (const expense of data.expenses.filter((item) => inRange(item.date))) {
    const label = EXPENSE_CATEGORIES.find((category) => category.value === expense.category)?.label ?? 'Other';
    rows.push(['Expense', expense.date, '', '', label, '', expense.amount, 0, 0, '', expense.note]);
  }
  return rows.map((row) => row.map(cell).join(',')).join('\r\n');
}
