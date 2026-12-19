import { PermissionsAndroid, Platform } from 'react-native';
import type { Customer, Recovery, WorkEntry } from '@/domain/models';
import { buildBillMessage } from '@/services/billingMessage';

export { buildBillMessage } from '@/services/billingMessage';

export async function sendBillSms(entry: WorkEntry, customer: Customer, recoveries: Recovery[]): Promise<void> {
  if (Platform.OS !== 'android') throw new Error('Direct billing SMS is available in the Android app only.');
  const permission = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.SEND_SMS, {
    title: 'Allow billing SMS',
    message: 'Salon Cashflow needs permission to send the bill to the customer using this phone’s SMS plan.',
    buttonPositive: 'Allow',
    buttonNegative: 'Not now',
  });
  if (permission !== PermissionsAndroid.RESULTS.GRANTED) throw new Error('SMS permission was not granted. No message was sent.');
  const directSms = await import('../../modules/direct-sms/src');
  await directSms.default.send(customer.phoneNumber, buildBillMessage(entry, customer, recoveries));
}
