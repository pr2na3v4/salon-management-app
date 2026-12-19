import { requireNativeModule } from 'expo-modules-core';

type DirectSmsNativeModule = { send(phoneNumber: string, message: string): Promise<void> };

export default requireNativeModule<DirectSmsNativeModule>('DirectSms');
