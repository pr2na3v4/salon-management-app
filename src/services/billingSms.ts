import * as SMS from 'expo-sms';
import type { Customer, Recovery, WorkEntry } from '@/domain/models';
import { buildBillMessage } from '@/services/billingMessage';

export { buildBillMessage } from '@/services/billingMessage';

export async function sendBillSms(entry: WorkEntry, customer: Customer, recoveries: Recovery[]): Promise<'sent' | 'cancelled' | 'unknown'> {
  if (!(await SMS.isAvailableAsync())) throw new Error('SMS is not available on this device.');
  const { result } = await SMS.sendSMSAsync(customer.phoneNumber, buildBillMessage(entry, customer, recoveries));
  return result;
}
