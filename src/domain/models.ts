export type PaymentMethod = 'cash' | 'online';
export type ExpenseCategory = 'salon' | 'household' | 'groceries' | 'medicines' | 'other';

export const EXPENSE_CATEGORIES: { value: ExpenseCategory; label: string }[] = [
  { value: 'salon', label: 'Salon' },
  { value: 'household', label: 'Household' },
  { value: 'groceries', label: 'Groceries' },
  { value: 'medicines', label: 'Medicines' },
  { value: 'other', label: 'Other' },
];

export type Service = { id: string; name: string; currentRate: number; active: boolean };
export type Customer = { id: string; name: string; phoneNumber: string };
export type WorkServiceSnapshot = { serviceId: string; serviceName: string; amount: number };
export type WorkEntry = {
  id: string;
  date: string;
  time: string;
  customerName: string;
  customerId?: string;
  serviceId: string;
  serviceNameSnapshot: string;
  serviceItems: WorkServiceSnapshot[];
  stylistName: string;
  totalAmount: number;
  cashReceived: number;
  onlineReceived: number;
  createdAt: string;
  updatedAt: string;
};
export type Recovery = {
  id: string;
  workEntryId: string;
  date: string;
  amount: number;
  paymentMethod: PaymentMethod;
  note: string;
};
export type Expense = {
  id: string;
  date: string;
  category: ExpenseCategory;
  amount: number;
  note: string;
  createdAt: string;
};
export type SalonData = {
  schemaVersion: 1;
  services: Service[];
  customers: Customer[];
  workEntries: WorkEntry[];
  recoveries: Recovery[];
  expenses: Expense[];
};

export function emptySalonData(): SalonData {
  return { schemaVersion: 1, services: [], customers: [], workEntries: [], recoveries: [], expenses: [] };
}

export function createId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}
