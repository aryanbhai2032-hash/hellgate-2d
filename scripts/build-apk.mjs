import { execFileSync } from 'node:child_process';
import { copyFile, mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const androidMain = join(root, 'android/app/src/main');
const buildDir = join(root, 'android/build');
const outDir = join(root, 'release');
const standaloneHtml = join(root, 'dist/standalone.html');

if (!existsSync(standaloneHtml)) {
  throw new Error('Missing dist/standalone.html — run "npm run build" first.');
}

async function findSdkRoot() {
  const candidates = [
    process.env.ANDROID_HOME,
    process.env.ANDROID_SDK_ROOT,
    '/opt/android-sdk',
    '/usr/local/lib/android/sdk'
  ].filter(Boolean);
  for (const dir of candidates) {
    if (existsSync(dir)) return dir;
  }
  throw new Error('Android SDK not found. Set ANDROID_HOME or ANDROID_SDK_ROOT.');
}

async function pickHighestVersion(dir, prefix = '') {
  const entries = (await readdir(dir)).filter((e) => e.startsWith(prefix));
  entries.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  if (entries.length === 0) throw new Error(`No SDK entries found in ${dir}`);
  return entries[entries.length - 1];
}

function run(cmd, args, opts = {}) {
  console.log(`> ${cmd} ${args.join(' ')}`);
  execFileSync(cmd, args, { stdio: 'inherit', ...opts });
}

const sdkRoot = await findSdkRoot();
const buildToolsVer = await pickHighestVersion(join(sdkRoot, 'build-tools'));
const platformName = await pickHighestVersion(join(sdkRoot, 'platforms'), 'android-');
const buildToolsDir = join(sdkRoot, 'build-tools', buildToolsVer);
const androidJar = join(sdkRoot, 'platforms', platformName, 'android.jar');

const aapt2 = join(buildToolsDir, 'aapt2');
const d8 = join(buildToolsDir, 'd8');
const zipalign = join(buildToolsDir, 'zipalign');
const apksigner = join(buildToolsDir, 'apksigner');

console.log(`Using Android SDK: ${sdkRoot} (platform=${platformName}, build-tools=${buildToolsVer})`);

if (existsSync(buildDir)) {
  await rm(buildDir, { recursive: true, force: true });
}
await mkdir(join(buildDir, 'gen'), { recursive: true });
await mkdir(join(buildDir, 'classes'), { recursive: true });
await mkdir(join(buildDir, 'dex'), { recursive: true });
await mkdir(join(buildDir, 'assets'), { recursive: true });
await mkdir(join(buildDir, 'res-zip'), { recursive: true });
await mkdir(outDir, { recursive: true });

// Stage single-file offline web game as Android asset
await copyFile(standaloneHtml, join(buildDir, 'assets/index.html'));

// 1. Compile Android resources with aapt2
const compiledRes = join(buildDir, 'res-zip/compiled.zip');
run(aapt2, ['compile', '--dir', join(androidMain, 'res'), '-o', compiledRes]);

// 2. Link resources + manifest + assets -> unsigned APK + R.java
const unsignedApk = join(buildDir, 'unsigned.apk');
run(aapt2, [
  'link',
  '-I', androidJar,
  '--manifest', join(androidMain, 'AndroidManifest.xml'),
  '--java', join(buildDir, 'gen'),
  '-A', join(buildDir, 'assets'),
  '-o', unsignedApk,
  compiledRes
]);

// 3. Compile Java sources -> bytecode classes (Java 11 target for broad Android ART compatibility)
const javaFiles = [
  join(androidMain, 'java/com/hellgate2d/app/MainActivity.java'),
  join(buildDir, 'gen/com/hellgate2d/app/R.java')
];
run('javac', [
  '-source', '11',
  '-target', '11',
  '-classpath', androidJar,
  '-d', join(buildDir, 'classes'),
  ...javaFiles
]);

// 4. Convert .class files -> classes.dex via d8
async function collectClasses(dir) {
  const result = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) result.push(...await collectClasses(full));
    else if (entry.name.endsWith('.class')) result.push(full);
  }
  return result;
}
const classFiles = await collectClasses(join(buildDir, 'classes'));
run(d8, [
  '--lib', androidJar,
  '--min-api', '24',
  '--output', join(buildDir, 'dex'),
  ...classFiles
]);

// 5. Add classes.dex to APK (using jar or zip)
run('zip', ['-j', '-u', unsignedApk, join(buildDir, 'dex/classes.dex')]);

// 6. Align APK on 4-byte boundary
const alignedApk = join(buildDir, 'aligned.apk');
run(zipalign, ['-f', '-p', '4', unsignedApk, alignedApk]);

// 7. Sign APK (uses provided release keystore env vars or generates a clean signing key)
let keystorePath = process.env.ANDROID_KEYSTORE_PATH || join(buildDir, 'hellgate2d-signing.jks');
const keystorePass = process.env.ANDROID_KEYSTORE_PASSWORD || 'hellgate2d';
const keyAlias = process.env.ANDROID_KEY_ALIAS || 'hellgate2d';

if (!existsSync(keystorePath)) {
  run('keytool', [
    '-genkeypair',
    '-v',
    '-keystore', keystorePath,
    '-alias', keyAlias,
    '-keyalg', 'RSA',
    '-keysize', '2048',
    '-validity', '10000',
    '-storepass', keystorePass,
    '-keypass', keystorePass,
    '-dname', 'CN=HELLGATE 2D, OU=Games, O=aryanbhai2032-hash, L=India, C=IN'
  ]);
}

const tag = process.env.RELEASE_TAG || 'v1.0.0';
const finalApk = join(outDir, `HELLGATE-2D-${tag}-android.apk`);
run(apksigner, [
  'sign',
  '--ks', keystorePath,
  '--ks-key-alias', keyAlias,
  '--ks-pass', `pass:${keystorePass}`,
  '--key-pass', `pass:${keystorePass}`,
  '--out', finalApk,
  alignedApk
]);

// 8. Verify signature integrity
run(apksigner, ['verify', '--print-certs', finalApk]);

const info = await stat(finalApk);
await writeFile(join(buildDir, 'apk-path.txt'), `${finalApk}\n`, 'utf8');
console.log(`SUCCESS: Signed Android APK built -> ${finalApk} (${(info.size / 1024).toFixed(1)} KB)`);
