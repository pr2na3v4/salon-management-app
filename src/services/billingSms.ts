import * as SMS from 'expo-sms';
import type { Customer, Recovery, WorkEntry } from '@/domain/models';
import { buildBillMessage } from '@/services/billingMessage';

export async function openBillSmsComposer(entry: WorkEntry, customer: Customer, recoveries: Recovery[]): Promise<void> {
  if (!(await SMS.isAvailableAsync())) throw new Error('This phone cannot open the SMS composer right now.');
  await SMS.sendSMSAsync(customer.phoneNumber, buildBillMessage(entry, customer, recoveries));
}
