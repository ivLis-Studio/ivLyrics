import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { zipSync } from 'fflate';

const isWindows = process.platform === 'win32';
const shell = isWindows ? 'powershell.exe' : 'pwsh';
// A PowerShell 7 runner passes its module paths through Node unchanged. Let
// Windows PowerShell 5.1 resolve its own modules for the installer fixture.
const shellEnv = isWindows
    ? Object.fromEntries(Object.entries(process.env).filter(([key]) => key.toUpperCase() !== 'PSMODULEPATH'))
    : process.env;
const canRun = isWindows ||
    spawnSync(shell, ['-NoProfile', '-NonInteractive', '-Command', 'exit 0'], { stdio: 'ignore' }).status === 0;
const builtVersion = process.env.IVLYRICS_TEST_PACKAGE_VERSION;

test('the Windows installer starts the Spicetify installer under the default execution policy', { skip: !canRun }, context => {
    const root = mkdtempSync(join(tmpdir(), 'ivlyrics-windows-spicetify-'));
    context.after(() => rmSync(root, { recursive: true, force: true }));
    const installer = fileURLToPath(new URL('../updater/install.ps1', import.meta.url)).replaceAll("'", "''");
    const result = spawnSync(shell, ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', [
        'function Invoke-WebRequest { param($Uri, $OutFile, $TimeoutSec, [switch]$UseBasicParsing)',
        'if ($OutFile) { Set-Content -LiteralPath $OutFile -Value \'Write-Output "ran inside the window of the user"\' } }',
        'function powershell.exe { Write-Output "child process: $args"; $global:LASTEXITCODE = 0 }',
        'function Read-Host { "" }',
        'function Start-Sleep {}',
        'function Clear-Host {}',
        '$env:PATH = $env:TEMP',
        `& '${installer}'`,
    ].join('\n')], { encoding: 'utf8', timeout: 60_000, env: { ...shellEnv, TEMP: root, TMP: root } });
    assert.ifError(result.error);
    assert.match(result.stdout, /child process: -NoProfile -ExecutionPolicy Bypass -File .*spicetify_install_/, result.stdout + result.stderr);
    assert.doesNotMatch(result.stdout, /ran inside the window of the user/);
});

test('Windows installation and removal validate or restore the active profile', { skip: !canRun }, context => {
    const root = mkdtempSync(join(tmpdir(), 'ivlyrics-windows-upgrade-'));
    context.after(() => rmSync(root, { recursive: true, force: true }));
    const complete = builtVersion
        ? fileURLToPath(new URL('../dist/ivLyrics.zip', import.meta.url))
        : join(root, 'complete.zip');
    const broken = join(root, 'broken.zip');
    const mirror = join(root, 'mirror.zip');
    const files = {
        'ivLyrics/index.js': Buffer.from('function render() {}'),
        'ivLyrics/manifest.json': Buffer.from('{"name":"ivLyrics","subfiles_extension":["startup.js"]}'),
        'ivLyrics/style.css': Buffer.from('body {}'),
        'ivLyrics/version.txt': Buffer.from((builtVersion || '7.1.17') + '\n'),
        'ivLyrics/updater/windows/register-updater-protocol.ps1': readFileSync(new URL('../updater/windows/register-updater-protocol.ps1', import.meta.url)),
        'ivLyrics/updater/windows/ivlyrics-updater.ps1': readFileSync(new URL('../updater/windows/ivlyrics-updater.ps1', import.meta.url)),
        'ivLyrics/padding.bin': Buffer.alloc(1500),
    };
    writeFileSync(broken, zipSync(files, { level: 0 }));
    writeFileSync(mirror, zipSync({ ...files, 'ivLyrics/startup.js': Buffer.from('void 1') }, { level: 0 }));
    if (!builtVersion) {
        writeFileSync(complete, zipSync({ ...files, 'ivLyrics/startup.js': Buffer.from('void 0') }, { level: 0 }));
    }
    const result = spawnSync(shell, [
        '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass',
        '-File', fileURLToPath(new URL('./fixtures/windows-installer-upgrade.ps1', import.meta.url)),
        '-Installer', fileURLToPath(new URL('../updater/install.ps1', import.meta.url)),
        '-Uninstaller', fileURLToPath(new URL('../updater/uninstall.ps1', import.meta.url)),
        '-CompleteZip', complete, '-BrokenZip', broken, '-MirrorZip', mirror,
        ...(builtVersion ? ['-Version', builtVersion] : []),
    ], { encoding: 'utf8', timeout: 120_000, env: shellEnv });
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /PASS administrator-only Windows sessions run Spicetify with --bypass-admin/);
    assert.match(result.stdout, /PASS a silent config write failure aborts installation/);
    assert.match(result.stdout, /PASS first-install rollback/);
    assert.match(result.stdout, /PASS offline recovery of an interrupted first install/);
    assert.match(result.stdout, /PASS offline recovery of an interrupted upgrade/);
    assert.match(result.stdout, /PASS clean install and version check/);
    assert.match(result.stdout, /PASS DXC checksum failure and same-version repair/);
    assert.match(result.stdout, /Microsoft Store Spotify is protected.*spotify\.com/);
    assert.match(result.stdout, /PASS DXC architecture selection and Microsoft Store guidance/);
    assert.match(result.stdout, /PASS DXC uninstall preserves third-party DLLs/);
    assert.match(result.stdout, /PASS a lagging release leaves the newer installation intact/);
    assert.match(result.stdout, /PASS forced reinstall uses the verified proxy archive/);
    assert.match(result.stdout, /PASS registered updater retains the selected profile and state paths/);
    assert.match(result.stdout, /PASS missing custom app registration repaired in place/);
    assert.match(result.stdout, /PASS a current installation returns after an update of Spotify/);
    assert.match(result.stdout, /PASS interrupted install repair/);
    assert.match(result.stdout, /PASS fallback after GitHub asset download failure/);
    assert.match(result.stdout, /PASS a same-version mirror must match the published checksum/);
    assert.match(result.stdout, /PASS package and checksum validation/);
    assert.match(result.stdout, /PASS an outdated Spicetify backup is renewed during an upgrade/);
    assert.match(result.stdout, /PASS an apply that Spicetify refuses does not block the next attempt/);
    assert.match(result.stdout, /PASS upgrade rollback/);
    assert.match(result.stdout, /PASS a route injection failure rolls back even with exit code zero/);
    assert.match(result.stdout, /PASS a skipped app refresh rolls back even with exit code zero/);
    if (isWindows) assert.match(result.stdout, /PASS NTFS junction rollback and upgrade/);
    assert.match(result.stdout, /PASS removal succeeds after Spotify or Spicetify was updated/);
    assert.match(result.stdout, /PASS removal retains installation after exit-code/);
    assert.match(result.stdout, /PASS a silent config write failure aborts removal/);
    assert.match(result.stdout, /PASS removal retains installation after version-mismatch/);
    assert.match(result.stdout, /PASS removal rejects an active installation and can be retried/);
});
test('the one-line install and uninstall commands leave the PowerShell window open', { skip: !canRun }, context => {
    const root = mkdtempSync(join(tmpdir(), 'ivlyrics-windows-one-line-'));
    context.after(() => rmSync(root, { recursive: true, force: true }));
    writeFileSync(join(root, 'config-xpui.ini'), '');
    // Nothing is installed, the network is down and the registry is out of reach.
    const fakes = [
        'function Invoke-WebRequest { throw "offline" }',
        'function spicetify { $global:LASTEXITCODE = 0; Join-Path $env:TEMP "config-xpui.ini" }',
        'function Test-Path { [CmdletBinding()] param([string]$LiteralPath, [string]$PathType)',
        'if ($LiteralPath -notlike "HKCU:*") { Microsoft.PowerShell.Management\\Test-Path @PSBoundParameters } }',
        'function Clear-Host {}',
    ].join('\n');
    for (const [script, message, status] of [
        ['install.ps1', /No network connection/, 1],
        ['uninstall.ps1', /ivLyrics is not installed/, 0],
    ]) {
        const path = fileURLToPath(new URL('../updater/' + script, import.meta.url)).replaceAll("'", "''");
        const result = spawnSync(shell, ['-NoProfile', '-NonInteractive', '-Command',
            `${fakes}\nGet-Content -LiteralPath '${path}' -Raw | Invoke-Expression\nWrite-Output "window open after $LASTEXITCODE"`],
        { encoding: 'utf8', timeout: 60_000, env: { ...shellEnv, TEMP: root, TMP: root, LOCALAPPDATA: root, APPDATA: root } });
        assert.ifError(result.error);
        assert.match(result.stdout, message);
        assert.match(result.stdout, new RegExp('window open after ' + status), script + result.stdout + result.stderr);
    }
});
