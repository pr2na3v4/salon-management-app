import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

const [apkPath, manifestPath] = process.argv.slice(2);
if (!apkPath || !manifestPath) throw new Error('Usage: node scripts/create-update-manifest.mjs <apk-path> <manifest-path>');

const appConfig = JSON.parse(await readFile(new URL('../app.json', import.meta.url), 'utf8'));
const apk = await readFile(apkPath);
const manifest = {
  version: appConfig.expo.version,
  versionCode: appConfig.expo.android.versionCode,
  apkUrl: 'https://github.com/pr2na3v4/salon-management-app/releases/download/version-3.0-latest/salon-cashflow.apk',
  sha256: createHash('sha256').update(apk).digest('hex'),
  releaseNotes: 'Version 3 update',
};

await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
