import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react';
import { getOutstandingForEntry } from '@/domain/ledger';
import { createId, emptySalonData, type Customer, type Expense, type Recovery, type SalonData, type Service, type WorkEntry, type WorkServiceSnapshot } from '@/domain/models';
import { normalizePhoneNumber, validateExpense, validateRecovery, validateWorkEntry } from '@/domain/validation';
import { normalizeCustomerName } from '@/domain/customers';
import { parseSalonData } from '@/domain/backupValidation';
import { loadSalonData, saveSalonData } from '@/data/salonRepository';

type WorkInput = Omit<WorkEntry, 'id' | 'createdAt' | 'updatedAt' | 'serviceId' | 'serviceNameSnapshot'> & { id?: string };
type ServiceInput = { id?: string; name: string; currentRate: number; active?: boolean };
type ExpenseInput = Omit<Expense, 'id' | 'createdAt'> & { id?: string };
type SalonContextValue = {
  data: SalonData;
  isReady: boolean;
  storageError: string | null;
  saveService(input: ServiceInput): Promise<void>;
  saveCustomer(input: { id?: string; name: string; phoneNumber: string }): Promise<Customer>;
  archiveService(id: string): Promise<void>;
  saveWorkEntry(input: WorkInput): Promise<void>;
  deleteWorkEntry(id: string): Promise<void>;
  saveExpense(input: ExpenseInput): Promise<void>;
  deleteExpense(id: string): Promise<void>;
  saveRecovery(input: Omit<Recovery, 'id'>): Promise<void>;
  replaceData(value: unknown): Promise<void>;
};

const SalonContext = createContext<SalonContextValue | null>(null);

export function SalonProvider({ children }: PropsWithChildren) {
  const [data, setData] = useState<SalonData>(emptySalonData);
  const [isReady, setIsReady] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const current = useRef(data);
  const loadFailed = useRef(false);
  const queue = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    let active = true;
    loadSalonData().then((loaded) => {
      if (!active) return;
      current.current = loaded;
      setData(loaded);
      setIsReady(true);
    }).catch((error: unknown) => {
      if (!active) return;
      loadFailed.current = true;
      setStorageError(error instanceof Error ? error.message : 'Saved data could not be read. Export a backup or restore a valid copy.');
      setIsReady(true);
    });
    return () => { active = false; };
  }, []);

  const commit = useCallback((update: (previous: SalonData) => SalonData, allowLoadFailure = false): Promise<void> => {
    const task = queue.current.then(async () => {
      if (!isReady) throw new Error('Wait for your salon ledger to finish loading before saving.');
      if (loadFailed.current && !allowLoadFailure) throw new Error('Saved data could not be read. Restore a valid backup before making changes.');
      const next = update(current.current);
      await saveSalonData(next);
      current.current = next;
      if (allowLoadFailure) loadFailed.current = false;
      setData(next);
      setStorageError(null);
    });
    queue.current = task.catch(() => undefined);
    return task;
  }, [isReady]);

  const saveService = useCallback(async (input: ServiceInput) => {
    const name = input.name.trim();
    if (!name) throw new Error('Enter a service name.');
    if (!Number.isFinite(input.currentRate) || input.currentRate < 0) throw new Error('Enter a valid service price.');
    await commit((previous) => {
      const existing = input.id ? previous.services.find((item) => item.id === input.id) : undefined;
      const next: Service = { id: existing?.id ?? createId('service'), name, currentRate: input.currentRate, active: input.active ?? existing?.active ?? true };
      const services = existing ? previous.services.map((item) => item.id === existing.id ? next : item) : [...previous.services, next];
      return { ...previous, services };
    });
  }, [commit]);

  const archiveService = useCallback(async (id: string) => {
    await commit((previous) => ({ ...previous, services: previous.services.map((item) => item.id === id ? { ...item, active: false } : item) }));
  }, [commit]);

  const saveCustomer = useCallback(async (input: { id?: string; name: string; phoneNumber: string }): Promise<Customer> => {
    const name = input.name.trim();
    const phoneNumber = normalizePhoneNumber(input.phoneNumber);
    if (!name) throw new Error('Enter the customer name.');
    if (!phoneNumber) throw new Error('Enter a phone number with 7–15 digits. You may include a leading +.');
    let savedCustomer: Customer | undefined;
    await commit((previous) => {
      const existing = input.id ? previous.customers.find((item) => item.id === input.id) : undefined;
      if (input.id && !existing) throw new Error('This customer could not be found. Refresh the customer list and try again.');
      const duplicate = previous.customers.find((item) => item.id !== existing?.id && normalizeCustomerName(item.name) === normalizeCustomerName(name) && normalizePhoneNumber(item.phoneNumber) === phoneNumber);
      if (duplicate) throw new Error('This customer is already saved. Select the matching saved profile instead.');
      const customer: Customer = { id: existing?.id ?? createId('customer'), name, phoneNumber };
      const customers = existing ? previous.customers.map((item) => item.id === existing.id ? customer : item) : [...previous.customers, customer];
      savedCustomer = customer;
      return { ...previous, customers };
    });
    if (!savedCustomer) throw new Error('Customer could not be saved.');
    return savedCustomer;
  }, [commit]);

  const saveWorkEntry = useCallback(async (input: WorkInput) => {
    const validation = validateWorkEntry(input);
    if (!validation.valid) throw new Error(validation.message);
    const now = new Date().toISOString();
    await commit((previous) => {
      const existing = input.id ? previous.workEntries.find((item) => item.id === input.id) : undefined;
      const linkedCustomer = input.customerId ? previous.customers.find((item) => item.id === input.customerId) : undefined;
      if (input.customerId && !linkedCustomer) throw new Error('Choose a customer from the saved customer list.');
      const serviceItems: WorkServiceSnapshot[] = input.serviceItems.map((item) => {
        const known = previous.services.find((service) => service.id === item.serviceId);
        const historic = existing?.serviceItems.find((service) => service.serviceId === item.serviceId);
        if (known?.active) return { ...item, serviceName: historic?.serviceName ?? known.name };
        if (historic) return { ...historic, amount: item.amount };
        throw new Error('Choose active services for this work entry.');
      });
      const entry: WorkEntry = {
        ...input,
        customerName: linkedCustomer?.name ?? input.customerName.trim(),
        id: existing?.id ?? createId('work'),
        serviceId: serviceItems[0].serviceId,
        serviceNameSnapshot: serviceItems.map((item) => item.serviceName).join(' + '),
        serviceItems,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      const priorRecoveries = previous.recoveries.filter((item) => item.workEntryId === entry.id).reduce((sum, item) => sum + item.amount, 0);
      if (entry.cashReceived + entry.onlineReceived + priorRecoveries > entry.totalAmount) throw new Error('The new amount would be lower than payments already received.');
      const workEntries = existing ? previous.workEntries.map((item) => item.id === entry.id ? entry : item) : [...previous.workEntries, entry];
      return { ...previous, workEntries };
    });
  }, [commit]);

  const deleteWorkEntry = useCallback(async (id: string) => {
    await commit((previous) => {
      if (previous.recoveries.some((item) => item.workEntryId === id)) throw new Error('This work has recoveries. Keep its history and edit it instead.');
      return { ...previous, workEntries: previous.workEntries.filter((item) => item.id !== id) };
    });
  }, [commit]);

  const saveExpense = useCallback(async (input: ExpenseInput) => {
    const validation = validateExpense(input);
    if (!validation.valid) throw new Error(validation.message);
    const now = new Date().toISOString();
    await commit((previous) => {
      const existing = input.id ? previous.expenses.find((item) => item.id === input.id) : undefined;
      const expense: Expense = { ...input, id: existing?.id ?? createId('expense'), createdAt: existing?.createdAt ?? now };
      const expenses = existing ? previous.expenses.map((item) => item.id === expense.id ? expense : item) : [...previous.expenses, expense];
      return { ...previous, expenses };
    });
  }, [commit]);

  const deleteExpense = useCallback(async (id: string) => {
    await commit((previous) => ({ ...previous, expenses: previous.expenses.filter((item) => item.id !== id) }));
  }, [commit]);

  const saveRecovery = useCallback(async (input: Omit<Recovery, 'id'>) => {
    await commit((previous) => {
      const entry = previous.workEntries.find((item) => item.id === input.workEntryId);
      if (!entry) throw new Error('The original work entry could not be found.');
      const outstanding = getOutstandingForEntry(entry, previous.recoveries);
      const validation = validateRecovery(input, outstanding);
      if (!validation.valid) throw new Error(validation.message);
      return { ...previous, recoveries: [...previous.recoveries, { ...input, id: createId('recovery') }] };
    });
  }, [commit]);

  const replaceData = useCallback(async (value: unknown) => {
    const parsed = parseSalonData(value);
    await commit(() => parsed, true);
  }, [commit]);

  const value = useMemo(() => ({ data, isReady, storageError, saveService, saveCustomer, archiveService, saveWorkEntry, deleteWorkEntry, saveExpense, deleteExpense, saveRecovery, replaceData }),
    [data, isReady, storageError, saveService, saveCustomer, archiveService, saveWorkEntry, deleteWorkEntry, saveExpense, deleteExpense, saveRecovery, replaceData]);
  return <SalonContext.Provider value={value}>{children}</SalonContext.Provider>;
}

export function useSalon(): SalonContextValue {
  const context = useContext(SalonContext);
  if (!context) throw new Error('useSalon must be used inside SalonProvider.');
  return context;
}
