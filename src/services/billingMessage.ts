import type { Customer, Recovery, WorkEntry } from '@/domain/models';
import { displayDate, formatINR } from '@/domain/format';
import { getOutstandingForEntry } from '@/domain/ledger';

export function buildBillMessage(entry: WorkEntry, customer: Customer, recoveries: Recovery[]): string {
  const recovered = recoveries
    .filter((item) => item.workEntryId === entry.id)
    .reduce((sum, item) => sum + item.amount, 0);
  const paidToDate = entry.cashReceived + entry.onlineReceived + recovered;
  const services = entry.serviceItems.map((item) => item.serviceName).join(', ') || entry.serviceNameSnapshot;

  return [
    `Hi ${customer.name}, here is your salon bill for ${displayDate(entry.date)}.`,
    `Services: ${services}`,
    `Total: ${formatINR(entry.totalAmount)}`,
    `Paid so far: ${formatINR(paidToDate)}`,
    `Balance due: ${formatINR(getOutstandingForEntry(entry, recoveries))}`,
    'Thank you!',
  ].join('\n');
}
