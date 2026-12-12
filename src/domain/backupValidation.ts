import type { Customer, Expense, Recovery, SalonData, Service, WorkEntry, WorkServiceSnapshot } from './models';
import { EXPENSE_CATEGORIES } from './models';
import { normalizePhoneNumber } from './validation';

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const isString = (value: unknown) => typeof value === 'string';
const isAmount = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;
const isDate = (value: unknown): value is string => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
};
const paymentMethods = ['cash', 'online'];

function parseServiceItems(item: Record<string, unknown>, serviceId: string, serviceNameSnapshot: string, totalAmount: number): WorkServiceSnapshot[] {
  if (item.serviceItems === undefined) return [{ serviceId, serviceName: serviceNameSnapshot, amount: totalAmount }];
  if (!Array.isArray(item.serviceItems) || item.serviceItems.length === 0) throw new Error('A work entry must have at least one service.');
  const parsed = item.serviceItems.map((value: unknown) => {
    if (!isRecord(value)) throw new Error('A selected service in this backup is invalid.');
    const { serviceId, serviceName, amount } = value;
    if (!isString(serviceId) || !serviceId || !isString(serviceName) || !serviceName || !isAmount(amount)) {
      throw new Error('A selected service in this backup is invalid.');
    }
    return { serviceId, serviceName, amount };
  });
  const servicesTotal = parsed.reduce((sum, service) => sum + service.amount, 0);
  if (Math.abs(servicesTotal - totalAmount) > 0.01) throw new Error('Service totals do not match a work entry amount.');
  return parsed;
}

export function parseSalonData(value: unknown): SalonData {
  if (!isRecord(value) || value.schemaVersion !== 1) throw new Error('This backup version is not supported.');
  if (!Array.isArray(value.services) || !Array.isArray(value.workEntries) || !Array.isArray(value.recoveries) || !Array.isArray(value.expenses)) {
    throw new Error('The backup is missing one or more salon record lists.');
  }
  const services: Service[] = value.services.map((item: unknown) => {
    if (!isRecord(item)) throw new Error('A service in this backup is invalid.');
    const { id, name, currentRate, active } = item;
    if (!isString(id) || !isString(name) || !isAmount(currentRate) || typeof active !== 'boolean') throw new Error('A service in this backup is invalid.');
    return { id, name, currentRate, active };
  });
  const rawCustomers = value.customers === undefined ? [] : value.customers;
  if (!Array.isArray(rawCustomers)) throw new Error('The customer list in this backup is invalid.');
  const customers: Customer[] = rawCustomers.map((item: unknown) => {
    if (!isRecord(item)) throw new Error('A customer in this backup is invalid.');
    const { id, name, phoneNumber } = item;
    const normalizedPhone = isString(phoneNumber) ? normalizePhoneNumber(phoneNumber) : null;
    if (!isString(id) || !id.trim() || !isString(name) || !name.trim() || !normalizedPhone) throw new Error('A customer in this backup is invalid.');
    return { id: id.trim(), name: name.trim(), phoneNumber: normalizedPhone };
  });
  if (new Set(customers.map((customer) => customer.id)).size !== customers.length) throw new Error('Customer IDs in this backup must be unique.');
  const customerIds = new Set(customers.map((customer) => customer.id));
  const workEntries: WorkEntry[] = value.workEntries.map((item: unknown) => {
    if (!isRecord(item)) throw new Error('A work entry in this backup is invalid.');
    const { id, date, time, customerName, customerId, serviceId, serviceNameSnapshot, stylistName, totalAmount, cashReceived, onlineReceived, createdAt, updatedAt } = item;
    if (!isString(id) || !isDate(date) || !isString(time) || !isString(customerName) || !isString(serviceId) ||
        !isString(serviceNameSnapshot) || !isString(stylistName) || !isAmount(totalAmount) || !isAmount(cashReceived) ||
        !isAmount(onlineReceived) || !isString(createdAt) || !isString(updatedAt) || cashReceived + onlineReceived > totalAmount ||
        (customerId !== undefined && customerId !== '' && (!isString(customerId) || !customerIds.has(customerId)))) {
      throw new Error('A work entry in this backup is invalid.');
    }
    const serviceItems = parseServiceItems(item, serviceId, serviceNameSnapshot, totalAmount);
    return { id, date, time, customerName, ...(isString(customerId) && customerId ? { customerId } : {}), serviceId: serviceItems[0].serviceId, serviceNameSnapshot: serviceItems.map((service) => service.serviceName).join(' + '), serviceItems, stylistName, totalAmount, cashReceived, onlineReceived, createdAt, updatedAt };
  });
  const recoveries: Recovery[] = value.recoveries.map((item: unknown) => {
    if (!isRecord(item)) throw new Error('A recovery in this backup is invalid.');
    const { id, workEntryId, date, amount, paymentMethod, note } = item;
    if (!isString(id) || !isString(workEntryId) || !isDate(date) || !isAmount(amount) || amount <= 0 ||
        !paymentMethods.includes(String(paymentMethod)) || !isString(note)) throw new Error('A recovery in this backup is invalid.');
    return { id, workEntryId, date, amount, paymentMethod: paymentMethod as Recovery['paymentMethod'], note };
  });
  const expenses: Expense[] = value.expenses.map((item: unknown) => {
    if (!isRecord(item)) throw new Error('An expense in this backup is invalid.');
    const { id, date, category, amount, note, createdAt } = item;
    if (!isString(id) || !isDate(date) || !isAmount(amount) || amount <= 0 ||
        !EXPENSE_CATEGORIES.some((known) => known.value === category) || !isString(note) || !isString(createdAt)) {
      throw new Error('An expense in this backup is invalid.');
    }
    return { id, date, category: category as Expense['category'], amount, note, createdAt };
  });
  const recoveryTotals = new Map<string, number>();
  for (const recovery of recoveries) {
    const work = workEntries.find((entry) => entry.id === recovery.workEntryId);
    if (!work) throw new Error('A recovery in this backup has no matching work entry.');
    const total = (recoveryTotals.get(work.id) ?? 0) + recovery.amount;
    if (work.cashReceived + work.onlineReceived + total > work.totalAmount) throw new Error('Recovery amounts exceed a work entry balance.');
    recoveryTotals.set(work.id, total);
  }
  return { schemaVersion: 1, services, customers, workEntries, recoveries, expenses };
}
