import Constants from 'expo-constants';
import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

const updateManifestUrl = 'https://github.com/pr2na3v4/salon-management-app/releases/download/version-3.0-latest/update.json';
const apkUrlPrefix = 'https://github.com/pr2na3v4/salon-management-app/releases/download/version-3.0-latest/';

export type AvailableAppUpdate = {
  version: string;
  versionCode: number;
  apkUrl: string;
  sha256: string;
  releaseNotes?: string;
};

export function getInstalledVersionCode() {
  return Constants.expoConfig?.android?.versionCode ?? 0;
}

export async function checkForAppUpdate(): Promise<AvailableAppUpdate | null> {
  if (Platform.OS !== 'android') return null;

  const response = await fetch(updateManifestUrl, { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`Update check failed (${response.status}).`);
  const value: unknown = await response.json();
  if (!value || typeof value !== 'object') throw new Error('The update information is invalid.');
  const update = value as Partial<AvailableAppUpdate>;
  if (typeof update.version !== 'string' || typeof update.versionCode !== 'number' || !Number.isInteger(update.versionCode) ||
    typeof update.apkUrl !== 'string' || !update.apkUrl.startsWith(apkUrlPrefix) ||
    typeof update.sha256 !== 'string' || !/^[a-f0-9]{64}$/i.test(update.sha256)) {
    throw new Error('The update information is incomplete.');
  }
  if (update.versionCode <= getInstalledVersionCode()) return null;
  return update as AvailableAppUpdate;
}

export async function downloadAndOpenUpdate(update: AvailableAppUpdate, onProgress: (percent: number) => void) {
  const destination = new File(Paths.cache, 'salon-cashflow-update.apk');
  const apk = await File.downloadFileAsync(update.apkUrl, destination, {
    idempotent: true,
    onProgress: ({ bytesWritten, totalBytes }) => {
      if (totalBytes > 0) onProgress(Math.min(100, Math.floor(bytesWritten / totalBytes * 100)));
    },
  });

  if (apk.size < 1_000_000) throw new Error('The downloaded APK is incomplete. Check your internet connection and try again.');
  const actualHash = await apk.digest('SHA-256');
  if (actualHash.toLowerCase() !== update.sha256.toLowerCase()) {
    apk.delete();
    throw new Error('The downloaded file did not pass its integrity check. Please try again later.');
  }

  await apk.preview({ mimeType: 'application/vnd.android.package-archive' });
}
