import type { Customer } from './models';
import { normalizePhoneNumber } from './validation';

export function normalizeCustomerName(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLocaleLowerCase();
}

export function findCustomerSuggestions(customers: Customer[], query: string, limit = 5): Customer[] {
  const search = normalizeCustomerName(query);
  if (!search) return [];
  return customers
    .filter((customer) => normalizeCustomerName(customer.name).includes(search) || (customer.phoneNumber.replace(/\D/g, '').includes(search.replace(/\D/g, '')) && /\d/.test(search)))
    .sort((left, right) => {
      const leftName = normalizeCustomerName(left.name);
      const rightName = normalizeCustomerName(right.name);
      const leftRank = leftName === search ? 0 : leftName.startsWith(search) ? 1 : 2;
      const rightRank = rightName === search ? 0 : rightName.startsWith(search) ? 1 : 2;
      return leftRank - rightRank || left.name.localeCompare(right.name);
    })
    .slice(0, limit);
}

export function isSameCustomer(name: string, phoneNumber: string, customer: Customer): boolean {
  const phone = normalizePhoneNumber(phoneNumber);
  return normalizeCustomerName(name) === normalizeCustomerName(customer.name) && phone !== null && phone === normalizePhoneNumber(customer.phoneNumber);
}
