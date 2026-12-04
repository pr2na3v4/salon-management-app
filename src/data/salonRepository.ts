import AsyncStorage from '@react-native-async-storage/async-storage';
import { emptySalonData } from '@/domain/models';
import { parseSalonData } from '@/domain/backupValidation';
import type { SalonData } from '@/domain/models';

const SALON_STORAGE_KEY = 'salon.cashflow.v1';

export async function loadSalonData(): Promise<SalonData> {
  const raw = await AsyncStorage.getItem(SALON_STORAGE_KEY);
  if (!raw) return emptySalonData();
  try {
    return parseSalonData(JSON.parse(raw) as unknown);
  } catch (error) {
    throw new Error(error instanceof Error ? error.message : 'Saved salon data could not be read.');
  }
}

export async function saveSalonData(data: SalonData): Promise<void> {
  await AsyncStorage.setItem(SALON_STORAGE_KEY, JSON.stringify(data));
}
