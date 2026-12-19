import type { ExpenseCategory, PaymentMethod, WorkServiceSnapshot } from './models';

export type ValidationResult = { valid: true } | { valid: false; message: string };
const okay: ValidationResult = { valid: true };
const fail = (message: string): ValidationResult => ({ valid: false, message });
export function normalizePhoneNumber(value: string): string | null {
  const normalized = value.trim().replace(/[\s().-]/g, '');
  const withIndiaCode = /^\d{10}$/.test(normalized) ? `+91${normalized}` : normalized;
  return /^\+?\d{7,15}$/.test(withIndiaCode) ? withIndiaCode : null;
}

export const isValidCalendarDate = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
};
const isAmount = (value: number) => Number.isFinite(value) && value >= 0;

export function validateWorkEntry(input: {
  date: string; serviceItems: WorkServiceSnapshot[]; totalAmount: number; cashReceived: number; onlineReceived: number;
}): ValidationResult {
  if (!isValidCalendarDate(input.date)) return fail('Enter a valid date in YYYY-MM-DD format.');
  if (!input.serviceItems.length) return fail('Choose at least one service.');
  if (input.serviceItems.some((service) => !service.serviceId.trim() || !service.serviceName.trim() || !isAmount(service.amount))) return fail('Each selected service must have a valid price.');
  if (![input.totalAmount, input.cashReceived, input.onlineReceived].every(isAmount)) return fail('Amounts must be zero or more.');
  const servicesTotal = input.serviceItems.reduce((sum, service) => sum + service.amount, 0);
  if (Math.abs(servicesTotal - input.totalAmount) > 0.01) return fail('The work total must match the selected service prices.');
  if (input.cashReceived + input.onlineReceived > input.totalAmount) return fail('Cash and online payments cannot exceed the service total.');
  return okay;
}

export function validateExpense(input: { date: string; category: ExpenseCategory; amount: number }): ValidationResult {
  if (!isValidCalendarDate(input.date)) return fail('Enter a valid date in YYYY-MM-DD format.');
  if (!input.category) return fail('Choose an expense category.');
  if (!Number.isFinite(input.amount) || input.amount <= 0) return fail('Enter an amount greater than zero.');
  return okay;
}

export function validateRecovery(input: { date: string; amount: number; paymentMethod: PaymentMethod }, outstanding: number): ValidationResult {
  if (!isValidCalendarDate(input.date)) return fail('Enter a valid date in YYYY-MM-DD format.');
  if (!Number.isFinite(input.amount) || input.amount <= 0) return fail('Enter a recovery amount greater than zero.');
  if (input.amount > outstanding) return fail('Recovery cannot be higher than the remaining balance.');
  return okay;
}
