/** Builds the web game, copies it into the Android project and makes a debug APK. */
import { execSync } from 'node:child_process';
import fs from 'node:fs';

const run = (cmd, cwd = '.') => execSync(cmd, { cwd, stdio: 'inherit' });

run('npm run build');
run('npx cap sync android');
run(process.platform === 'win32' ? '.\\gradlew.bat assembleDebug' : './gradlew assembleDebug', 'android');
fs.copyFileSync('android/app/build/outputs/apk/debug/app-debug.apk', 'HolyHouse-debug.apk');
console.log('\nHolyHouse-debug.apk is ready');

// `npm run android:release`: the signed bundle Google Play takes
if (process.argv.includes('--release')) {
  run(process.platform === 'win32' ? '.\\gradlew.bat bundleRelease' : './gradlew bundleRelease', 'android');
  fs.copyFileSync('android/app/build/outputs/bundle/release/app-release.aab', 'HolyHouse-release.aab');
  console.log('\nHolyHouse-release.aab is ready for Play Console');
}
