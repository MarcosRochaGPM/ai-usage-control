const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } = require('node:fs');
const { dirname, join } = require('node:path');
const { parseArgs } = require('node:util');
const appPackage = require('../package.json');

const root = join(__dirname, '..');
const packaging = join(root, 'packaging', 'windows');
const out = join(root, 'out');
const sdkVersion = '10.0.26100.0';

function run(file, args, cwd = root) {
  execFileSync(file, args, { cwd, stdio: 'inherit', windowsHide: true });
}

function manifestValue(value) {
  const escapes = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };
  return value.replace(/[&<>"']/g, (character) => escapes[character]);
}

function packageWindows() {
  if (process.platform !== 'win32' || process.arch !== 'x64') {
    throw new Error('Build the MSIX package with x64 Node.js on Windows.');
  }
  const { values } = parseArgs({ options: { 'store-identity': { type: 'string' } } });
  const storeIdentity = values['store-identity'];
  const identity = storeIdentity ? JSON.parse(readFileSync(storeIdentity, 'utf8')) : {
    name: 'AIUsageControl.Development',
    publisher: 'CN=AI Usage Control Development',
    publisherDisplayName: 'AI Usage Control Development',
    version: `${appPackage.version}.0`,
  };
  const fields = ['name', 'publisher', 'publisherDisplayName', 'version'];
  if (!fields.every((field) => typeof identity?.[field] === 'string' && identity[field].trim())) {
    throw new Error(`The identity must provide ${fields.join(', ')}.`);
  }
  if (!/^\d+\.\d+\.\d+\.0$/.test(identity.version)
      || identity.version.split('.').some((part) => Number(part) > 65_535)
      || (storeIdentity && Number(identity.version.split('.')[0]) === 0)) {
    throw new Error('Use a four-part MSIX version ending in .0. Store packages need a nonzero major version.');
  }

  if (process.env.VSCMD_ARG_TGT_ARCH !== 'x64') {
    throw new Error('Run the build from an x64 Visual Studio 2022 developer shell.');
  }
  const sdk = join(process.env['ProgramFiles(x86)'], 'Windows Kits', '10');
  const makeAppx = join(sdk, 'bin', sdkVersion, 'x64', 'makeappx.exe');
  const npm = process.env.npm_execpath;
  if (!npm) throw new Error('Run this build through npm run package:windows.');
  const electron = require('electron');

  mkdirSync(out, { recursive: true });
  const work = mkdtempSync(join(out, 'msix-'));
  try {
    const stage = join(work, 'package');
    // Keep resources unpacked so Windows and the external Claude status-line process can read them.
    cpSync(dirname(electron), stage, {
      recursive: true,
      filter: (file) => file !== join(dirname(electron), 'resources', 'default_app.asar'),
    });
    renameSync(join(stage, 'electron.exe'), join(stage, 'AI Usage Control.exe'));
    const app = join(stage, 'resources', 'app');
    mkdirSync(app, { recursive: true });
    for (const file of ['package.json', 'package-lock.json', 'LICENSE', 'settings', 'assets']) {
      cpSync(join(root, file), join(app, file), { recursive: true });
    }
    run(process.execPath, [require.resolve('typescript/bin/tsc'), '--outDir', join(app, 'dist')]);
    run(process.execPath, [npm, 'ci', '--omit=dev', '--no-audit', '--no-fund'], app);
    const pty = join(app, 'node_modules', 'node-pty');
    const prebuilds = join(pty, 'prebuilds');
    // The package declares x64. Keep the matching prebuild and the runtime files it loads.
    for (const platform of readdirSync(prebuilds)) {
      if (platform !== 'win32-x64') rmSync(join(prebuilds, platform), { recursive: true });
    }
    const bundledConpty = join(pty, 'third_party', 'conpty');
    for (const revision of readdirSync(bundledConpty, { withFileTypes: true })) {
      if (revision.isDirectory()) rmSync(join(bundledConpty, revision.name, 'win10-arm64'), { recursive: true, force: true });
    }
    for (const path of ['src', 'typings', 'scripts', 'binding.gyp', 'README.md',
      'prebuilds/win32-x64/conpty.pdb', 'prebuilds/win32-x64/conpty_console_list.pdb']) {
      rmSync(join(pty, path), { recursive: true, force: true });
    }
    run('cl.exe', [
      '/nologo', '/std:c++17', '/EHsc', '/O2', '/MT',
      `/I${join(sdk, 'Include', sdkVersion, 'cppwinrt')}`,
      `/Fe:${join(stage, 'resources', 'startup-task.exe')}`, join(packaging, 'startup-task.cpp'), 'windowsapp.lib',
    ], work);

    const manifest = readFileSync(join(packaging, 'AppxManifest.xml'), 'utf8');
    writeFileSync(join(stage, 'AppxManifest.xml'), manifest.replace(/\{\{(\w+)\}\}/g,
      (_token, field) => manifestValue(identity[field])));
    cpSync(join(packaging, 'Assets'), join(stage, 'Assets'), { recursive: true });

    const name = `ai-usage-control-${identity.version}-x64${storeIdentity ? '-store' : '-dev'}.msix`;
    const temporaryPackage = join(work, name);
    run(makeAppx, ['pack', '/d', stage, '/p', temporaryPackage, '/no']);
    const artifact = join(out, name);
    renameSync(temporaryPackage, artifact);
    const sha256 = createHash('sha256').update(readFileSync(artifact)).digest('hex');
    console.log(`Unsigned MSIX: ${artifact}\nWindows SDK: ${sdkVersion}\nSHA-256: ${sha256}`);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

try {
  packageWindows();
} catch (error) {
  console.error(`MSIX build failed: ${error.message}`);
  process.exitCode = 1;
}
