import fs from 'fs';
import path from 'path';

interface AppVersionMeta {
  appId: string;
  appName: string;
  versionName: string;
  versionCode: number;
}

const root = process.cwd();
const versionFile = path.join(root, 'app-version.json');
const pkgFile = path.join(root, 'package.json');
const capFile = path.join(root, 'capacitor.config.json');
const gradleFile = path.join(root, 'android', 'app', 'build.gradle');

const meta = JSON.parse(fs.readFileSync(versionFile, 'utf8')) as AppVersionMeta;

if (!meta.appId || !meta.versionName || !Number.isInteger(meta.versionCode) || meta.versionCode <= 0) {
  throw new Error('Invalid app-version.json: requires appId, versionName, and positive integer versionCode.');
}

// 1. Sync package.json version
const pkg = JSON.parse(fs.readFileSync(pkgFile, 'utf8')) as Record<string, unknown>;
pkg.version = meta.versionName;
fs.writeFileSync(pkgFile, `${JSON.stringify(pkg, null, 2)}\n`, 'utf8');

// 2. Sync capacitor.config.json appId & appName cleanly while preserving existing fields
if (fs.existsSync(capFile)) {
  const cap = JSON.parse(fs.readFileSync(capFile, 'utf8')) as Record<string, unknown>;
  cap.appId = meta.appId;
  cap.appName = meta.appName;
  fs.writeFileSync(capFile, `${JSON.stringify(cap, null, 2)}\n`, 'utf8');
}

// 3. If Capacitor Android project exists, sync applicationId, versionCode, and versionName in build.gradle
if (fs.existsSync(gradleFile)) {
  let gradle = fs.readFileSync(gradleFile, 'utf8');
  gradle = gradle
    .replace(/applicationId\s+"[^"]+"/, `applicationId "${meta.appId}"`)
    .replace(/versionCode\s+\d+/, `versionCode ${meta.versionCode}`)
    .replace(/versionName\s+"[^"]+"/, `versionName "${meta.versionName}"`);
  fs.writeFileSync(gradleFile, gradle, 'utf8');
  console.log(`Synced Android build.gradle -> ${meta.appId} v${meta.versionName} (${meta.versionCode})`);
} else {
  console.log(`Synced app version -> ${meta.appId} v${meta.versionName} (${meta.versionCode})`);
}
