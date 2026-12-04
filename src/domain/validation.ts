import type { ExpenseCategory, PaymentMethod } from './models';

export type ValidationResult = { valid: true } | { valid: false; message: string };
const okay: ValidationResult = { valid: true };
const fail = (message: string): ValidationResult => ({ valid: false, message });
export const isValidCalendarDate = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
};
const isAmount = (value: number) => Number.isFinite(value) && value >= 0;

export function validateWorkEntry(input: {
  date: string; serviceId: string; totalAmount: number; cashReceived: number; onlineReceived: number;
}): ValidationResult {
  if (!isValidCalendarDate(input.date)) return fail('Enter a valid date in YYYY-MM-DD format.');
  if (!input.serviceId.trim()) return fail('Choose a service.');
  if (![input.totalAmount, input.cashReceived, input.onlineReceived].every(isAmount)) return fail('Amounts must be zero or more.');
  if (input.cashReceived + input.onlineReceived > input.totalAmount) return fail('Cash and online payments cannot exceed the service amount.');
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
