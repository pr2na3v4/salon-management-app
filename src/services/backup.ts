import { File } from 'expo-file-system';
import * as DocumentPicker from 'expo-document-picker';
import type { SalonData } from '@/domain/models';
import { parseSalonData } from '@/domain/backupValidation';
import { shareTextFile } from '@/services/fileExports';

export function createBackupText(data: SalonData): string {
  return JSON.stringify({ format: 'salon-cashflow', backupVersion: 1, exportedAt: new Date().toISOString(), data }, null, 2);
}

export async function exportJsonBackup(data: SalonData): Promise<void> {
  const date = new Date().toISOString().slice(0, 10);
  await shareTextFile(`salon-cashflow-backup-${date}.json`, createBackupText(data), 'application/json', 'Share salon backup');
}

export async function pickSalonBackup(): Promise<SalonData | null> {
  const result = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/json'], copyToCacheDirectory: true, multiple: false });
  if (result.canceled) return null;
  const file = new File(result.assets[0].uri);
  let parsed: unknown;
  try { parsed = JSON.parse(await file.text()) as unknown; }
  catch { throw new Error('This file is not valid JSON. Your current records have not changed.'); }
  if (typeof parsed !== 'object' || parsed === null || !('format' in parsed) || !('backupVersion' in parsed) || !('data' in parsed)) {
    throw new Error('This does not look like a Salon Cashflow backup. Your current records have not changed.');
  }
  const wrapper = parsed as { format?: unknown; backupVersion?: unknown; data?: unknown };
  if (wrapper.format !== 'salon-cashflow' || wrapper.backupVersion !== 1) throw new Error('This backup version is not supported. Your current records have not changed.');
  return parseSalonData(wrapper.data);
}

export async function exportCsvFile(filename: string, csv: string): Promise<void> {
  await shareTextFile(filename, csv, 'text/csv', 'Share salon report');
}
