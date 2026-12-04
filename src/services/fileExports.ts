import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

export async function shareTextFile(filename: string, contents: string, mimeType: string, dialogTitle: string): Promise<void> {
  const file = new File(Paths.cache, filename);
  if (file.exists) file.delete();
  file.create();
  await file.write(contents);
  if (!(await Sharing.isAvailableAsync())) throw new Error('File sharing is not available on this device.');
  await Sharing.shareAsync(file.uri, { dialogTitle, mimeType, UTI: mimeType === 'text/csv' ? 'public.comma-separated-values-text' : 'public.json' });
}
