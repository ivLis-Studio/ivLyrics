import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join, relative } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { unzipSync, zipSync } from 'fflate';

const installer = fileURLToPath(new URL('../updater/install.sh', import.meta.url));
const uninstaller = fileURLToPath(new URL('../updater/uninstall.sh', import.meta.url));
const previous = '7.1.16';
const latest = '7.1.17';
const canRun = process.platform !== 'win32'
    && spawnSync('unzip', ['-v'], { stdio: 'ignore' }).status === 0;
const canRunUninstall = canRun && spawnSync('python3', ['-c', 'import pty'], { stdio: 'ignore' }).status === 0;
const canHoldInstallerGuard = canRun && spawnSync('perl', ['-e', '1'], { stdio: 'ignore' }).status === 0;
const builtVersion = process.env.IVLYRICS_TEST_PACKAGE_VERSION;

// Runs a command in a terminal and types one answer when the question appears.
function runInTerminal(env, command, question, answer) {
    const result = spawnSync('python3', ['-c', String.raw`
import os, pty, select, sys

pid, fd = pty.fork()
if pid == 0:
    os.execv('/bin/bash', ['/bin/bash', '-c', sys.argv[1]])

output = bytearray()
confirmed = False
while True:
    if select.select([fd], [], [], 0.1)[0]:
        try:
            output.extend(os.read(fd, 65536))
        except OSError:
            pass
        if not confirmed and sys.argv[2].encode() in output:
            confirmed = True
            os.write(fd, sys.argv[3].encode() + b'\n')
    finished, status = os.waitpid(pid, os.WNOHANG)
    if finished:
        os.close(fd)
        sys.stdout.buffer.write(output)
        sys.exit(os.WEXITSTATUS(status) if os.WIFEXITED(status) else 1)
`, command, question, answer], {
        env: { ...env, TERM: 'dumb' }, encoding: 'utf8', timeout: 15000,
    });
    assert.ifError(result.error);
    return { status: result.status, output: result.stdout + result.stderr };
}

const runUninstaller = env => runInTerminal({ ...env, IVL_TEST_SCRIPT: uninstaller },
    'exec bash "$IVL_TEST_SCRIPT"', 'Are you sure you want to uninstall ivLyrics?', 'y');

function installerFixture(context, {
    brokenArchive = false, installedVersion = previous, registered = Boolean(installedVersion),
    failApply = false, rejectRoute = false, rejectApp = false, skipRegistrationWrite = false,
    badHash = false, needsBackup = false, incomplete = false, useProxy = false,
    multilineApps = false, githubDownloadFails = false, githubTimeout = '', proxyVersion = useProxy ? latest : "",
    differentMirrorArchive = false, uninstallFailure = '', compactGithubMetadata = false,
    archive = null, releaseVersion = latest,
    manifest = { name: 'ivLyrics', subfiles_extension: ['startup.js'] }, failProtocolRegistration = false,
    macosDefaultHandler = null, macosHandlerDelay = 0, macosStaleHandlerReappears = false,
} = {}) {
    const root = realpathSync(mkdtempSync(join(tmpdir(), 'ivlyrics-unix-installer-')));
    context.after(() => rmSync(root, { recursive: true, force: true }));
    const bin = join(root, 'bin');
    const home = join(root, 'home');
    const profile = join(root, 'active profile with spaces');
    const apps = join(profile, 'CustomApps');
    const app = join(apps, 'ivLyrics');
    const legacyBundle = join(home, 'Library/Application Support/ivLyrics/Updater/ivLyrics Updater.app');
    const backupBundle = join(root, 'archived profile/ivLyrics Updater.app');
    const secondBackupBundle = join(root, 'older archived profile/ivLyrics Updater.app');
    const activeConfig = join(profile, 'config-xpui.ini');
    const log = join(root, 'events');
    mkdirSync(bin);
    mkdirSync(home);
    mkdirSync(installedVersion ? app : apps, { recursive: true });
    writeFileSync(activeConfig, '');
    writeFileSync(log, '');
    writeFileSync(join(root, 'custom-apps'), registered ? 'other|ivLyrics\n' : 'other\n');
    const protocolFailure = join(root, 'protocol-failure');
    if (failProtocolRegistration) writeFileSync(protocolFailure, 'unavailable');
    writeFileSync(join(root, 'handler-delay'), `${macosHandlerDelay}\n`);
    if (macosDefaultHandler) {
        mkdirSync(backupBundle, { recursive: true });
        writeFileSync(join(backupBundle, 'marker'), 'existing bundle');
        writeFileSync(join(root, 'default-handler'), `${macosDefaultHandler}\n${backupBundle}\n`);
    }
    if (macosStaleHandlerReappears) {
        mkdirSync(secondBackupBundle, { recursive: true });
        writeFileSync(join(root, 'stale-handler-lookups'), [backupBundle, secondBackupBundle, backupBundle, ''].join('\n'));
    }
    const metadata = {
        url: 'https://api.github.com/repos/ivLis-Studio/ivLyrics/releases/123',
        tag_name: useProxy ? 'invalid' : `v${releaseVersion}`,
        assets: ['ivLyrics.zip.sha256', 'ivLyrics.zip'].map(name => ({
            name, browser_download_url: `https://release.example.test/${name}`,
        })),
    };
    writeFileSync(join(root, 'release.json'), JSON.stringify(metadata, null, compactGithubMetadata ? 0 : 2));
    if (installedVersion) {
        writeFileSync(join(app, 'version.txt'), installedVersion);
        writeFileSync(join(app, 'index.js'), 'original app');
        mkdirSync(join(app, 'updater/unix'), { recursive: true });
        writeFileSync(join(app, 'updater/unix/unregister-updater-protocol.sh'),
            'printf "unregister\\n" >> "$IVL_TEST_ROOT/events"\n');
        writeFileSync(join(app, 'updater/unix/linux-desktop-entry.sh'), '');
        if (!incomplete) {
            writeFileSync(join(app, 'manifest.json'), '{"name":"ivLyrics"}');
            writeFileSync(join(app, 'style.css'), 'body {}');
        }
    }

    const command = (name, code) => writeFileSync(join(bin, name), '#!/bin/bash\n' + code, { mode: 0o755 });
    command('spicetify', String.raw`
case "$*" in
    '-c') printf '%s/config-xpui.ini\n' "$IVL_TEST_PROFILE" ;;
    'config spotify_path') printf '%s/Spotify App\n' "$IVL_TEST_ROOT" ;;
    'config custom_apps')
        if [ "$IVL_TEST_MULTILINE_APPS" = true ]; then
            tr '|' '\n' < "$IVL_TEST_ROOT/custom-apps" | while IFS= read -r app; do printf '%s\r\n' "$app"; done
        else
            cat "$IVL_TEST_ROOT/custom-apps"
        fi
        ;;
    'config custom_apps ivLyrics')
        if [ "$IVL_TEST_SKIP_REGISTRATION_WRITE" = true ]; then
            printf 'warning  Failed to save config: permission denied\n' >&2
            exit 0
        fi
        printf 'other|ivLyrics\n' > "$IVL_TEST_ROOT/custom-apps"
        ;;
    'config custom_apps ivLyrics-')
        if [ "$IVL_TEST_UNINSTALL_FAILURE" = config-not-saved ]; then
            printf 'warning  Failed to save config: permission denied\n' >&2
            exit 0
        fi
        printf 'other\n' > "$IVL_TEST_ROOT/custom-apps"
        [ "$IVL_TEST_UNINSTALL_FAILURE" != config ]
        ;;
    '-n auto')
        printf 'auto\n' >> "$IVL_TEST_ROOT/events"
        if [ "$(cat "$IVL_TEST_ROOT/apply-blocked" 2>/dev/null)" = 'Spotify version and backup version are mismatched.' ]; then
            rm "$IVL_TEST_ROOT/apply-blocked"
            exit 0
        fi
        [ "$IVL_TEST_BACKUP_NEEDED" = true ] && touch "$IVL_TEST_ROOT/backed-up"
        ;;
    '-n restore backup')
        printf 'restore backup\n' >> "$IVL_TEST_ROOT/events"
        rm "$IVL_TEST_ROOT/apply-blocked"
        ;;
    apply)
        case "|$(cat "$IVL_TEST_ROOT/custom-apps")|" in
            *'|ivLyrics|'*) version=$(cat "$IVL_TEST_PROFILE/CustomApps/ivLyrics/version.txt" 2>/dev/null) ;;
            *) version='' ;;
        esac
        printf 'apply:%s\n' "$version" >> "$IVL_TEST_ROOT/events"
        if [ -f "$IVL_TEST_ROOT/apply-blocked" ]; then
            cat "$IVL_TEST_ROOT/apply-blocked"
            exit 1
        fi
        if [ "$IVL_TEST_PAUSE_APPLY" = true ] && [ "$version" = "$IVL_TEST_RELEASE_VERSION" ]; then
            while :; do /bin/sleep .05; done
        fi
        if [ -z "$version" ] && [ "$IVL_TEST_UNINSTALL_FAILURE" = version-mismatch ]; then
            printf 'error  Spotify version mismatch with Spicetify.\n' >&2
            exit 0
        fi
        if [ "$IVL_TEST_BACKUP_NEEDED" = true ] && [ ! -f "$IVL_TEST_ROOT/backed-up" ]; then
            exit 1
        fi
        if [ "$version" = "$IVL_TEST_ROUTE_REJECTED" ]; then
            printf 'error  Spotify version mismatch with Spicetify.\n' >&2
            exit 0
        fi
        if [ "$version" = "$IVL_TEST_APP_REJECTED" ]; then
            printf '\033[31merror\033[0m  Custom app "ivLyrics" does not have index.js\n' >&2
            printf 'success  Refreshed custom apps\n'
            exit 0
        fi
        if [ "$IVL_TEST_SPOTIFY_STAYS_OPEN" = true ]; then
            # Like exec.Command(...).Start() in the Spicetify CLI on Linux.
            /bin/sleep 60 </dev/null >/dev/null 2>&1 &
            printf '%s\n' "$!" > "$IVL_TEST_ROOT/spotify-pid"
        fi
        printf 'error  Custom app "other" not found\n' >&2
        [ "$version" != "$IVL_TEST_APPLY_FAIL" ] || exit 1
        rm -f "$IVL_TEST_ROOT/Spotify App/Apps/xpui.spa"
        ;;
    *) exit 1 ;;
esac`);
    command('curl', String.raw`
while [ "$#" -gt 0 ]; do
    case "$1" in
        https://*) url=$1 ;;
        -o) shift; output=$1 ;;
    esac
    shift
done
case "$url" in
    https://api.github.com) [ "$IVL_TEST_OFFLINE" != true ] ;;
    https://api.github.com/repos/ivLis-Studio/ivLyrics/releases/latest)
        cat "$IVL_TEST_ROOT/release.json"
        if [ "$IVL_TEST_GITHUB_TIMEOUT" = metadata ]; then exit 28; fi
        ;;
    https://release.example.test/ivLyrics.zip)
        [ "$IVL_TEST_PROXY" = false ] && [ "$IVL_TEST_GITHUB_DOWNLOAD_FAILS" = false ] &&
            cp "$IVL_TEST_ROOT/archive.zip" "$output"
        ;;
    https://release.example.test/ivLyrics.zip.sha256)
        [ "$IVL_TEST_PROXY" = false ] || exit 1
        cat "$IVL_TEST_ROOT/checksum"
        if [ "$IVL_TEST_GITHUB_TIMEOUT" = checksum ]; then exit 28; fi
        ;;
    'https://ivlis.kr/ivLyrics/proxy.php?action=version')
        [ -n "$IVL_TEST_PROXY_VERSION" ] || exit 1
        read -r hash file < "$IVL_TEST_ROOT/mirror-checksum"
        printf '{"zip_available":true, "tag_name":"v%s", "sha256":"%s"}\n' "$IVL_TEST_PROXY_VERSION" "$hash"
        ;;
    'https://ivlis.kr/ivLyrics/proxy.php?action=download')
        cp "$IVL_TEST_ROOT/mirror.zip" "$output"
        ;;
    *) exit 1 ;;
esac`);
    command('pgrep', 'printf "probe\n" >> "$IVL_TEST_ROOT/events"\nexit 1\n');
    command('pkill', 'exit 1\n');
    // Keep short installer recovery waits real while skipping network backoff.
    command('sleep', String.raw`
case "$1" in
    0.*|.*) exec /bin/sleep "$@" ;;
esac
`);
    command('clear', 'exit 0\n');
    command('xdg-mime', String.raw`
if [ "$*" = 'query default x-scheme-handler/ivlyrics-updater' ]; then
    printf '%s\n' 'ivlyrics-updater.desktop'
    exit 0
fi
[ "$*" = 'default ivlyrics-updater.desktop x-scheme-handler/ivlyrics-updater' ] || exit 1
printf 'register\n' >> "$IVL_TEST_ROOT/events"
`);
    command('update-desktop-database', 'exit 0\n');
    command('lsregister', String.raw`
printf '%s\n' "$@" >> "$IVL_TEST_ROOT/launch-services"
if [ "$1" = '-f' ]; then
    printf 'register\n' >> "$IVL_TEST_ROOT/events"
    [ ! -f "$IVL_TEST_ROOT/protocol-failure" ] || exit 1
    printf '%s\n' "$2" > "$IVL_TEST_ROOT/registered-handler"
elif [ "$1" = '-u' ]; then
    if [ -f "$IVL_TEST_ROOT/default-handler" ] && [ "$(tail -n +2 "$IVL_TEST_ROOT/default-handler")" = "$2" ]; then
        rm "$IVL_TEST_ROOT/default-handler"
    fi
    if [ -f "$IVL_TEST_ROOT/registered-handler" ] && [ "$(cat "$IVL_TEST_ROOT/registered-handler")" = "$2" ]; then
        rm "$IVL_TEST_ROOT/registered-handler"
    fi
fi
`);
    command('osascript', String.raw`
[ "$*" = '-l JavaScript - ivlyrics-updater://update' ] || exit 1
cat > /dev/null
read -r delay < "$IVL_TEST_ROOT/handler-delay"
if [ "$delay" -gt 0 ] && [ -f "$IVL_TEST_ROOT/registered-handler" ]; then
    printf '%s\n' "$((delay - 1))" > "$IVL_TEST_ROOT/handler-delay"
    exit 0
fi
if [ -s "$IVL_TEST_ROOT/stale-handler-lookups" ] && [ -f "$IVL_TEST_ROOT/registered-handler" ]; then
    printf 'kr.ivlis.ivlyrics.updater\n'
    head -1 "$IVL_TEST_ROOT/stale-handler-lookups"
    sed -n '2,$p' "$IVL_TEST_ROOT/stale-handler-lookups" > "$IVL_TEST_ROOT/remaining-lookups"
    mv "$IVL_TEST_ROOT/remaining-lookups" "$IVL_TEST_ROOT/stale-handler-lookups"
    exit 0
fi
if [ -f "$IVL_TEST_ROOT/default-handler" ]; then
    cat "$IVL_TEST_ROOT/default-handler"
elif [ -f "$IVL_TEST_ROOT/registered-handler" ]; then
    if [ -f "$IVL_TEST_ROOT/blocked-selection" ] &&
        cmp -s "$IVL_TEST_ROOT/blocked-selection" "$IVL_TEST_ROOT/registered-handler"; then
        exit 0
    fi
    printf 'kr.ivlis.ivlyrics.updater\n'
    cat "$IVL_TEST_ROOT/registered-handler"
fi
`);
    if (archive && process.platform === 'darwin') {
        mkdirSync(legacyBundle, { recursive: true });
    }

    const data = value => Buffer.from(value);
    const files = {
        'ivLyrics/index.js': data('new app'),
        'ivLyrics/manifest.json': data(JSON.stringify(manifest)),
        'ivLyrics/style.css': data('body {}'),
        'ivLyrics/version.txt': data(releaseVersion + '\n'),
        'ivLyrics/updater/unix/register-updater-protocol.sh': data([
            'printf "register\\n" >> "$IVL_TEST_ROOT/events"',
            'if [ "$IVL_TEST_PAUSE_PROTOCOL" = true ]; then while :; do /bin/sleep .05; done; fi',
            'if [ -f "$IVL_TEST_ROOT/protocol-failure" ]; then',
            '    printf "Fixture desktop registration failed.\\n" >&2',
            '    exit 1',
            'fi',
            '',
        ].join('\n')),
        'ivLyrics/docs/preview.bin': Buffer.alloc(2000),
    };
    if (!brokenArchive) files['ivLyrics/startup.js'] = data('console.log("startup")');
    const zip = archive ?? zipSync(files, { level: 0 });
    writeFileSync(join(root, 'archive.zip'), zip);
    const hash = badHash ? '0'.repeat(64) : createHash('sha256').update(zip).digest('hex');
    writeFileSync(join(root, 'checksum'), `${hash}  ivLyrics.zip\n`);
    const mirror = differentMirrorArchive
        ? zipSync({ ...files, 'ivLyrics/index.js': data('alternate build') }, { level: 0 }) : zip;
    const mirrorHash = differentMirrorArchive ? createHash('sha256').update(mirror).digest('hex') : hash;
    writeFileSync(join(root, 'mirror.zip'), mirror);
    writeFileSync(join(root, 'mirror-checksum'), `${mirrorHash}  ivLyrics.zip\n`);
    const env = {
        ...process.env,
        HOME: home,
        PATH: bin + delimiter + process.env.PATH,
        IVL_TEST_ROOT: root,
        IVL_TEST_PROFILE: profile,
        IVL_TEST_APPLY_FAIL: failApply ? releaseVersion : 'none',
        IVL_TEST_ROUTE_REJECTED: rejectRoute ? releaseVersion : 'none',
        IVL_TEST_BACKUP_NEEDED: String(needsBackup),
        IVL_TEST_PROXY: String(useProxy),
        IVL_TEST_RELEASE_VERSION: releaseVersion,
        IVL_TEST_PROXY_VERSION: proxyVersion,
        IVL_TEST_GITHUB_DOWNLOAD_FAILS: String(githubDownloadFails),
        IVL_TEST_GITHUB_TIMEOUT: githubTimeout,
        IVL_TEST_MULTILINE_APPS: String(multilineApps),
        IVL_TEST_APP_REJECTED: rejectApp ? releaseVersion : 'never',
        IVL_TEST_SKIP_REGISTRATION_WRITE: String(skipRegistrationWrite),
        IVL_TEST_UNINSTALL_FAILURE: uninstallFailure,
        XDG_DATA_HOME: join(root, 'desktop data'),
    };
    return {
        root, app, apps, legacyBundle, backupBundle, secondBackupBundle,
        desktopFile: join(env.XDG_DATA_HOME, 'applications', 'ivlyrics-updater.desktop'),
        run: (args, overrides) => spawnSync('bash', [installer, ...(args || [])], {
            encoding: 'utf8', timeout: 15000, env: { ...env, ...overrides },
        }),
        runProtocolRegistration: () => spawnSync('bash', [
            join(app, 'updater/unix/register-updater-protocol.sh'), app,
        ], { encoding: 'utf8', timeout: 15000, env }),
        // In a window of its own, which closes when the installer ends.
        runInWindow: overrides => runInTerminal({ ...env, ...overrides, IVL_TEST_SCRIPT: installer },
            'exec bash "$IVL_TEST_SCRIPT"', 'nothing is asked', ''),
        // Spicetify refuses every apply with this message until something removes the file.
        blockApply: message => writeFileSync(join(root, 'apply-blocked'), message),
        allowApply: () => rmSync(join(root, 'apply-blocked')),
        // Spotify updated itself, which put its original package back.
        updateSpotify: () => {
            mkdirSync(join(root, 'Spotify App/Apps'), { recursive: true });
            writeFileSync(join(root, 'Spotify App/Apps/xpui.spa'), '');
            writeFileSync(join(root, 'apply-blocked'), 'Spotify version and backup version are mismatched.');
        },
        startPausedInstall: (phase = 'APPLY') => spawn('bash', [installer], {
            detached: true, stdio: 'ignore', env: { ...env, [`IVL_TEST_PAUSE_${phase}`]: 'true' },
        }),
        uninstall: () => runUninstaller(env),
        // Spicetify is missing. System tools stay available, an installed Spicetify does not.
        withoutSpicetify: () => {
            rmSync(join(bin, 'spicetify'));
            return { ...env, IVL_TEST_SCRIPT: installer, PATH: [bin, '/usr/bin', '/bin', '/usr/sbin', '/sbin'].join(delimiter) };
        },
        readEvents: () => readFileSync(log, 'utf8').trim().split('\n').filter(Boolean),
        readApps: () => readFileSync(join(root, 'custom-apps'), 'utf8').trim(),
        readLaunchServices: () => existsSync(join(root, 'launch-services'))
            ? readFileSync(join(root, 'launch-services'), 'utf8').trimEnd().split('\n')
            : [],
        repairProtocolRegistration: () => rmSync(protocolFailure),
    };
}

test('the Unix installer upgrades the CustomApps beside the active Spicetify config', { skip: !canRun }, context => {
    const fx = installerFixture(context);
    const result = fx.run();
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.equal(readFileSync(join(fx.app, 'version.txt'), 'utf8').trim(), latest);
    assert.ok(existsSync(join(fx.app, 'startup.js')));
    assert.deepEqual(fx.readEvents(), ['probe', 'probe', `apply:${latest}`, 'register']);
    assert.equal(fx.readApps(), 'other|ivLyrics');
    assert.equal(existsSync(join(fx.apps, '.ivLyrics-install.lock')), false);
});

test('the Unix installer obtains both GitHub assets from compact release metadata', { skip: !canRun }, context => {
    const fx = installerFixture(context, { compactGithubMetadata: true });
    const result = fx.run();
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /Found version: v7\.1\.17 \(via GitHub\)/);
    assert.equal(readFileSync(join(fx.app, 'version.txt'), 'utf8').trim(), latest);
    assert.deepEqual(fx.readEvents(), ['probe', 'probe', `apply:${latest}`, 'register']);
});

test('a piped Unix installer asks the terminal before it installs Spicetify', { skip: !canRunUninstall }, context => {
    const fx = installerFixture(context, { installedVersion: null });
    const result = runInTerminal(fx.withoutSpicetify(), 'cat "$IVL_TEST_SCRIPT" | bash',
        'Would you like to install Spicetify now?', 'n');
    assert.equal(result.status, 1, result.output);
    assert.match(result.output, /Installation cancelled/);
    assert.doesNotMatch(result.output, /Installing Spicetify/);
});

test('a Unix installer without a terminal does not install Spicetify by itself', { skip: !canRun }, context => {
    const fx = installerFixture(context, { installedVersion: null });
    // A new session has no controlling terminal, like the background updater.
    const result = spawnSync('bash', [installer], {
        env: fx.withoutSpicetify(), detached: true, input: '', encoding: 'utf8', timeout: 15000,
    });
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stdout, /Installation cancelled/);
});

test('a redundant Unix update does not probe or stop Spotify', { skip: !canRun }, context => {
    const fx = installerFixture(context, { installedVersion: latest });
    const result = fx.run();
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /Already up to date/);
    assert.deepEqual(fx.readEvents(), []);
});

test('a current Unix install returns after Spotify updated itself', { skip: !canRun }, context => {
    const fx = installerFixture(context, { installedVersion: latest, badHash: true });
    fx.updateSpotify();
    const result = fx.run();
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /Spotify starts without it/);
    assert.doesNotMatch(result.stdout, /Already up to date/);
    const applied = ['probe', 'probe', `apply:${latest}`, 'auto', `apply:${latest}`];
    assert.deepEqual(fx.readEvents(), applied);
    assert.equal(readFileSync(join(fx.app, 'index.js'), 'utf8'), 'original app', 'nothing is downloaded');

    assert.match(fx.run().stdout, /Already up to date/);
    assert.deepEqual(fx.readEvents(), applied);
});

test('the Unix installer shows why Spicetify refuses to work before it changes anything', { skip: !canRun }, context => {
    const fx = installerFixture(context);
    writeFileSync(join(fx.root, 'bin/spicetify'), `#!/bin/bash
if [ "$*" = -c ]; then printf '%s/config-xpui.ini\\n' "$IVL_TEST_PROFILE"; exit 0; fi
printf 'error  Spicetify should NOT be run with administrator or root privileges\\n'
exit 1
`, { mode: 0o755 });
    const result = fx.run();
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stderr, /should NOT be run with administrator or root privileges/);
    assert.doesNotMatch(result.stdout, /Downloading/);
    assert.equal(existsSync(join(fx.apps, '.ivLyrics-install.guard')), false);
    assert.equal(readFileSync(join(fx.app, 'version.txt'), 'utf8'), previous);
});

test('a guard file left behind by sudo does not block a Unix upgrade', { skip: !canRun }, context => {
    const fx = installerFixture(context);
    writeFileSync(join(fx.apps, '.ivLyrics-install.guard'), '', { mode: 0o444 });
    const result = fx.run();
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.equal(readFileSync(join(fx.app, 'version.txt'), 'utf8').trim(), latest);
});

test('the Unix installer names a CustomApps folder it may not write to', { skip: !canRun || process.getuid() === 0 }, context => {
    const fx = installerFixture(context);
    spawnSync('chmod', ['555', fx.apps]);
    const result = fx.run();
    spawnSync('chmod', ['755', fx.apps]);
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stdout, /No permission to write to .*CustomApps/);
    assert.doesNotMatch(result.stdout, /may be in progress/);
});

// Stands in for Spotify for Linux, whose main process ignores SIGTERM. A stop request
// (MPRIS Quit or pkill) starts the shutdown, and the client stays visible for `exitProbes`
// more probes, like one that is still writing a crash dump after pkill stopped its helpers.
function simulateRunningSpotify(fx, { mpris = 'unavailable', exitProbes = 0, exitsOnKill = true } = {}) {
    const stub = (name, code) => writeFileSync(join(fx.root, 'bin', name), '#!/bin/bash\n' + code, { mode: 0o755 });
    const stop = `[ -f "$IVL_TEST_ROOT/spotify-stopping" ] || printf '%s\\n' ${exitProbes} > "$IVL_TEST_ROOT/spotify-stopping"\n`;
    stub('pgrep', String.raw`
printf 'probe\n' >> "$IVL_TEST_ROOT/events"
[ "$*" = '-x spotify' ] && [ ! -f "$IVL_TEST_ROOT/spotify-exited" ] || exit 1
[ -f "$IVL_TEST_ROOT/spotify-stopping" ] || exit 0
read -r left < "$IVL_TEST_ROOT/spotify-stopping"
if [ "$left" -le 0 ]; then
    touch "$IVL_TEST_ROOT/spotify-exited"
    exit 1
fi
printf '%s\n' "$((left - 1))" > "$IVL_TEST_ROOT/spotify-stopping"
`);
    stub('pkill', String.raw`
printf 'pkill %s\n' "$*" >> "$IVL_TEST_ROOT/events"
[ "$*" = '-x spotify' ] || exit 1
` + (exitsOnKill ? stop : ''));
    const quit = { unavailable: 'exit 1\n', ignored: 'exit 0\n', accepted: stop }[mpris];
    const mprisClient = (name, expected) => stub(name, String.raw`
if [ "$*" != '${expected}' ]; then
    printf 'unexpected ${name} %s\n' "$*" >> "$IVL_TEST_ROOT/events"
    exit 1
fi
printf 'mpris-quit:${name}\n' >> "$IVL_TEST_ROOT/events"
` + quit);
    mprisClient('busctl', '--user --timeout=5 call org.mpris.MediaPlayer2.spotify /org/mpris/MediaPlayer2 org.mpris.MediaPlayer2 Quit');
    mprisClient('dbus-send', '--session --print-reply --reply-timeout=5000 --dest=org.mpris.MediaPlayer2.spotify /org/mpris/MediaPlayer2 org.mpris.MediaPlayer2.Quit');
}

const spotifyStopEvents = events => events.filter(event => event !== 'probe');
const linuxQuitAttempts = process.platform === 'linux' ? ['mpris-quit:busctl', 'mpris-quit:dbus-send'] : [];

test('a Unix upgrade asks Spotify to quit over MPRIS before killing it', { skip: !canRun || process.platform !== 'linux' }, context => {
    const fx = installerFixture(context);
    simulateRunningSpotify(fx, { mpris: 'accepted', exitProbes: 2 });
    const result = fx.run();
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /Spotify closed/);
    assert.equal(readFileSync(join(fx.app, 'version.txt'), 'utf8').trim(), latest);
    assert.deepEqual(spotifyStopEvents(fx.readEvents()), ['mpris-quit:busctl', `apply:${latest}`, 'register']);
});

test('a Unix upgrade kills Spotify when it accepts the MPRIS request but keeps running', { skip: !canRun || process.platform !== 'linux' }, context => {
    const fx = installerFixture(context);
    simulateRunningSpotify(fx, { mpris: 'ignored', exitProbes: 1 });
    const result = fx.run();
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.equal(readFileSync(join(fx.app, 'version.txt'), 'utf8').trim(), latest);
    assert.deepEqual(spotifyStopEvents(fx.readEvents()),
        ['mpris-quit:busctl', 'pkill -x Spotify', 'pkill -x spotify', `apply:${latest}`, 'register']);
});

test('a Unix upgrade waits for a killed Spotify that is still shutting down', { skip: !canRun }, context => {
    const fx = installerFixture(context);
    simulateRunningSpotify(fx, { exitProbes: 5 });
    const result = fx.run();
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /Spotify closed/);
    assert.equal(readFileSync(join(fx.app, 'version.txt'), 'utf8').trim(), latest);
    assert.deepEqual(spotifyStopEvents(fx.readEvents()),
        [...linuxQuitAttempts, 'pkill -x Spotify', 'pkill -x spotify', `apply:${latest}`, 'register']);
});

test('a Unix upgrade leaves the installation alone when Spotify cannot be closed', { skip: !canRun }, context => {
    const fx = installerFixture(context);
    simulateRunningSpotify(fx, { exitsOnKill: false });
    const result = fx.run();
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stdout, /Could not close Spotify/);
    assert.equal(readFileSync(join(fx.app, 'version.txt'), 'utf8'), previous);
    assert.equal(readFileSync(join(fx.app, 'index.js'), 'utf8'), 'original app');
    assert.equal(fx.readApps(), 'other|ivLyrics');
    assert.deepEqual(spotifyStopEvents(fx.readEvents()), [...linuxQuitAttempts, 'pkill -x Spotify', 'pkill -x spotify']);
    assert.ok(!existsSync(join(fx.apps, '.ivLyrics-install.lock')));
});

test('a failed Unix upgrade preserves existing registration when Spicetify lists one app per line', { skip: !canRun }, context => {
    const fx = installerFixture(context, { multilineApps: true, failApply: true });
    const result = fx.run();
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.equal(fx.readApps(), 'other|ivLyrics');
    assert.equal(readFileSync(join(fx.app, 'version.txt'), 'utf8'), previous);
    assert.deepEqual(fx.readEvents(), ['probe', 'probe', `apply:${latest}`, `apply:${previous}`]);
});

test('a lagging release leaves the newer Unix installation and Spotify alone', { skip: !canRun }, context => {
    const installedVersion = '7.1.100';
    const fx = installerFixture(context, { installedVersion, badHash: true, useProxy: true });
    const result = fx.run();
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /Installed version 7\.1\.100 is newer/);
    assert.equal(readFileSync(join(fx.app, 'version.txt'), 'utf8').trim(), installedVersion);
    assert.deepEqual(fx.readEvents(), []);
    assert.equal(existsSync(join(fx.apps, '.ivLyrics-install.lock')), false);
});

test('malformed GitHub metadata falls back to the verified proxy archive', { skip: !canRun }, context => {
    const fx = installerFixture(context, { useProxy: true });
    const result = fx.run();
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /via proxy/);
    assert.equal(readFileSync(join(fx.app, 'version.txt'), 'utf8').trim(), latest);
    assert.deepEqual(fx.readEvents(), ['probe', 'probe', `apply:${latest}`, 'register']);
});

test('timed-out GitHub metadata is discarded before using a verified proxy archive', { skip: !canRun }, context => {
    const fx = installerFixture(context, { githubTimeout: 'metadata', proxyVersion: latest });
    const result = fx.run();
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /Found version: .*via proxy/);
    assert.doesNotMatch(result.stdout, /Found version: .*via GitHub/);
    assert.equal(readFileSync(join(fx.app, 'version.txt'), 'utf8').trim(), latest);
});

test('a timed-out checksum response cannot replace the current installation', { skip: !canRun }, context => {
    const fx = installerFixture(context, { githubTimeout: 'checksum' });
    const result = fx.run();
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.deepEqual(fx.readEvents(), []);
    assert.equal(fx.readApps(), 'other|ivLyrics');
    assert.equal(readFileSync(join(fx.app, 'version.txt'), 'utf8').trim(), previous);
    assert.ok(!existsSync(join(fx.apps, '.ivLyrics-install.lock')));
});

test('a GitHub archive download failure falls back to the same version on the mirror', { skip: !canRun }, context => {
    const fx = installerFixture(context, { githubDownloadFails: true, proxyVersion: latest });
    const result = fx.run();
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /via proxy/);
    assert.equal(readFileSync(join(fx.app, 'version.txt'), 'utf8').trim(), latest);
    assert.deepEqual(fx.readEvents(), ['probe', 'probe', `apply:${latest}`, 'register']);
});

test('a lagging mirror cannot substitute another version after a GitHub download failure', { skip: !canRun }, context => {
    const fx = installerFixture(context, { githubDownloadFails: true, proxyVersion: previous });
    const result = fx.run();
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.equal(readFileSync(join(fx.app, 'version.txt'), 'utf8').trim(), previous);
    assert.deepEqual(fx.readEvents(), []);
});

test('a mirror with the same version and a different valid ZIP is rejected before applying', { skip: !canRun }, context => {
    const fx = installerFixture(context, { githubDownloadFails: true, proxyVersion: latest, differentMirrorArchive: true });
    const result = fx.run();
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stdout, /Proxy checksum does not match the GitHub release/);
    assert.equal(readFileSync(join(fx.app, 'index.js'), 'utf8'), 'original app');
    assert.equal(fx.readApps(), 'other|ivLyrics');
    assert.deepEqual(fx.readEvents(), []);
});

if (builtVersion) {
    test('the packaged build replaces a legacy install and keeps its active Spicetify registration', { skip: !canRun }, context => {
        const archive = readFileSync(new URL('../dist/ivLyrics.zip', import.meta.url));
        const files = unzipSync(archive, { filter: file => file.name.startsWith('ivLyrics/updater/') });
        const fx = installerFixture(context, {
            archive, releaseVersion: builtVersion, githubDownloadFails: true, proxyVersion: builtVersion,
        });
        const result = fx.run();
        assert.equal(result.status, 0, result.stdout + result.stderr);
        assert.equal(readFileSync(join(fx.app, 'version.txt'), 'utf8').trim(), builtVersion);
        const manifest = JSON.parse(readFileSync(join(fx.app, 'manifest.json'), 'utf8'));
        assert.deepEqual(manifest.subfiles_extension, ['startup.js']);
        assert.ok(existsSync(join(fx.app, 'startup.js')));
        assert.deepEqual(readFileSync(join(fx.app, 'updater/unix/ivlyrics-updater.sh')),
            Buffer.from(files['ivLyrics/updater/unix/ivlyrics-updater.sh']));
        assert.equal(fx.readApps(), 'other|ivLyrics');
        assert.deepEqual(fx.readEvents(), ['probe', 'probe', `apply:${builtVersion}`, 'register']);
        const handler = join(fx.app, 'updater/unix/ivlyrics-updater.sh');
        if (process.platform === 'darwin') {
            const bundle = join(fx.app, 'updater/macos/ivLyrics Updater.app');
            const plist = spawnSync('/usr/bin/plutil', ['-convert', 'json', '-o', '-', join(bundle, 'Contents', 'Info.plist')], { encoding: 'utf8' });
            assert.equal(plist.status, 0, plist.stderr);
            const signature = spawnSync('/usr/bin/codesign', ['--verify', '--strict', bundle], { encoding: 'utf8' });
            assert.equal(signature.status, 0, signature.stderr);
            const info = JSON.parse(plist.stdout);
            assert.equal(info.CFBundleIdentifier, 'kr.ivlis.ivlyrics.updater');
            assert.deepEqual(info.CFBundleURLTypes, [{
                CFBundleURLName: 'ivLyrics Updater',
                CFBundleURLSchemes: ['ivlyrics-updater'],
            }]);
            const script = spawnSync('/usr/bin/osadecompile', [join(bundle, 'Contents', 'Resources', 'Scripts', 'main.scpt')], { encoding: 'utf8' });
            assert.equal(script.status, 0, script.stderr);
            assert.ok(script.stdout.includes(`set updaterScript to "${handler}"`), script.stdout);
            assert.ok(script.stdout.includes('runUpdater(theURL)'), script.stdout);
            assert.ok(!existsSync(fx.legacyBundle));
            assert.deepEqual(fx.readLaunchServices(), ['-f', bundle, '-u', fx.legacyBundle]);
        } else {
            const desktop = readFileSync(fx.desktopFile, 'utf8').split('\n');
            assert.ok(desktop.includes(`Exec=/bin/bash "${handler}" %u`));
            assert.ok(desktop.includes('MimeType=x-scheme-handler/ivlyrics-updater;'));
        }
    });

    test('a rejected macOS handler registration can be repaired without applying the release twice', {
        skip: !canRun || process.platform !== 'darwin',
    }, context => {
        const archive = readFileSync(new URL('../dist/ivLyrics.zip', import.meta.url));
        const fx = installerFixture(context, {
            archive, releaseVersion: builtVersion, failProtocolRegistration: true,
        });
        const failed = fx.run();
        assert.equal(failed.status, 1, failed.stdout + failed.stderr);
        assert.match(failed.stdout, /Updater protocol registration failed/);
        assert.equal(readFileSync(join(fx.app, 'version.txt'), 'utf8').trim(), builtVersion);
        assert.equal(fx.readApps(), 'other|ivLyrics');
        assert.ok(existsSync(fx.legacyBundle), 'the legacy updater must remain available after registration fails');
        assert.ok(!existsSync(join(fx.app, 'updater/macos/ivLyrics Updater.app')));
        fx.repairProtocolRegistration();
        const repaired = fx.run();
        assert.equal(repaired.status, 0, repaired.stdout + repaired.stderr);
        assert.deepEqual(fx.readEvents(), ['probe', 'probe', `apply:${builtVersion}`, 'register', 'register']);
    });

    test('failed macOS handler selection restores the previous bundle and displaced registrations', {
        skip: !canRun || process.platform !== 'darwin',
    }, context => {
        const archive = readFileSync(new URL('../dist/ivLyrics.zip', import.meta.url));
        const fx = installerFixture(context, { archive, releaseVersion: builtVersion });
        const bundle = join(fx.app, 'updater/macos/ivLyrics Updater.app');
        const installed = fx.run();
        assert.equal(installed.status, 0, installed.stdout + installed.stderr);
        writeFileSync(join(bundle, 'previous-marker'), 'previous bundle');
        mkdirSync(fx.backupBundle, { recursive: true });
        mkdirSync(fx.secondBackupBundle, { recursive: true });
        writeFileSync(join(fx.root, 'default-handler'), `kr.ivlis.ivlyrics.updater\n${fx.backupBundle}\n`);
        writeFileSync(join(fx.root, 'stale-handler-lookups'), `${fx.backupBundle}\n${fx.secondBackupBundle}\n`);
        writeFileSync(join(fx.root, 'blocked-selection'), `${bundle}\n`);
        rmSync(join(fx.root, 'registered-handler'));
        rmSync(join(fx.root, 'launch-services'));

        const failed = fx.runProtocolRegistration();

        assert.equal(failed.status, 1, failed.stdout + failed.stderr);
        assert.match(failed.stderr, /macOS has not selected the installed app/);
        assert.equal(readFileSync(join(bundle, 'previous-marker'), 'utf8'), 'previous bundle');
        assert.deepEqual(fx.readLaunchServices(), [
            '-f', bundle, '-u', fx.backupBundle, '-u', fx.secondBackupBundle, '-u', bundle,
            '-f', fx.secondBackupBundle, '-f', fx.backupBundle,
        ]);
        assert.equal(readFileSync(join(fx.root, 'registered-handler'), 'utf8').trim(), fx.backupBundle);
    });

    test('a macOS upgrade keeps its existing launcher available until the replacement registers', {
        skip: !canRun || process.platform !== 'darwin',
    }, context => {
        const archive = readFileSync(new URL('../dist/ivLyrics.zip', import.meta.url));
        const fx = installerFixture(context, {
            archive, releaseVersion: builtVersion, failProtocolRegistration: true,
        });
        const bundle = join(fx.app, 'updater/macos/ivLyrics Updater.app');
        const marker = join(bundle, 'previous-marker');
        mkdirSync(bundle, { recursive: true });
        writeFileSync(marker, 'previous launcher');
        writeFileSync(join(fx.root, 'default-handler'), `kr.ivlis.ivlyrics.updater\n${bundle}\n`);

        const failed = fx.run();
        assert.equal(failed.status, 1, failed.stdout + failed.stderr);
        assert.match(failed.stdout, /Updater protocol registration failed/);
        assert.equal(existsSync(marker), true, 'the in-app launcher must survive replacing the install directory');
        assert.equal(readFileSync(marker, 'utf8'), 'previous launcher');
        assert.ok(!fx.readLaunchServices().includes('-u'));
        assert.equal(readFileSync(join(fx.app, 'version.txt'), 'utf8').trim(), builtVersion);

        fx.repairProtocolRegistration();
        const repaired = fx.run();
        assert.equal(repaired.status, 0, repaired.stdout + repaired.stderr);
        assert.ok(existsSync(join(bundle, 'Contents/Info.plist')));
        assert.ok(!existsSync(marker));
        assert.deepEqual(fx.readEvents().filter(event => event.startsWith('apply:')), [`apply:${builtVersion}`]);
    });

    test('the macOS installer removes only the stale ivLyrics handler registration', {
        skip: !canRun || process.platform !== 'darwin',
    }, context => {
        const archive = readFileSync(new URL('../dist/ivLyrics.zip', import.meta.url));
        const fx = installerFixture(context, {
            archive, releaseVersion: builtVersion, macosDefaultHandler: 'kr.ivlis.ivlyrics.updater', macosHandlerDelay: 2,
        });
        const result = fx.run();
        assert.equal(result.status, 0, result.stdout + result.stderr);
        assert.deepEqual(fx.readLaunchServices(), [
            '-f', join(fx.app, 'updater/macos/ivLyrics Updater.app'), '-u', fx.backupBundle, '-u', fx.legacyBundle,
        ]);
        assert.equal(readFileSync(join(fx.backupBundle, 'marker'), 'utf8'), 'existing bundle');
    });

    test('the macOS installer waits when Launch Services reports an earlier stale handler again', {
        skip: !canRun || process.platform !== 'darwin',
    }, context => {
        const archive = readFileSync(new URL('../dist/ivLyrics.zip', import.meta.url));
        const fx = installerFixture(context, {
            archive, releaseVersion: builtVersion, macosStaleHandlerReappears: true,
        });
        const result = fx.run();
        assert.equal(result.status, 0, result.stdout + result.stderr);
        assert.deepEqual(fx.readLaunchServices(), [
            '-f', join(fx.app, 'updater/macos/ivLyrics Updater.app'),
            '-u', fx.backupBundle, '-u', fx.secondBackupBundle, '-u', fx.legacyBundle,
        ]);
    });

    test('the macOS installer reports a URL assigned to another application without unregistering it', {
        skip: !canRun || process.platform !== 'darwin',
    }, context => {
        const archive = readFileSync(new URL('../dist/ivLyrics.zip', import.meta.url));
        const fx = installerFixture(context, {
            archive, releaseVersion: builtVersion, macosDefaultHandler: 'test.another.handler',
        });
        const result = fx.run();
        assert.equal(result.status, 1, result.stdout + result.stderr);
        assert.match(result.stdout, /Updater protocol registration failed/);
        assert.match(result.stderr, /macOS has assigned ivlyrics-updater:\/\/ to another application/);
        assert.deepEqual(fx.readLaunchServices(), []);
        assert.ok(existsSync(fx.legacyBundle));
    });
}

test('a forced Unix install can restore the published version over a newer local build', { skip: !canRun }, context => {
    const fx = installerFixture(context, { installedVersion: '7.2.0' });
    const result = fx.run(['--force']);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.equal(readFileSync(join(fx.app, 'version.txt'), 'utf8').trim(), latest);
    assert.deepEqual(fx.readEvents(), ['probe', 'probe', `apply:${latest}`, 'register']);
});

test('a current Unix install that is absent from custom_apps is reapplied without downloading', { skip: !canRun }, context => {
    const fx = installerFixture(context, { installedVersion: latest, registered: false, badHash: true });
    const result = fx.run();
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.equal(fx.readApps(), 'other|ivLyrics');
    assert.equal(readFileSync(join(fx.app, 'index.js'), 'utf8'), 'original app');
    assert.deepEqual(fx.readEvents(), ['probe', 'probe', `apply:${latest}`]);
});

test('a failed Unix registration repair leaves the current package and other apps intact', { skip: !canRun }, context => {
    const fx = installerFixture(context, { installedVersion: latest, registered: false, failApply: true, badHash: true });
    const result = fx.run();
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.equal(fx.readApps(), 'other');
    assert.equal(readFileSync(join(fx.app, 'index.js'), 'utf8'), 'original app');
    assert.deepEqual(fx.readEvents(), ['probe', 'probe', `apply:${latest}`, 'apply:']);
    assert.equal(existsSync(join(fx.apps, '.ivLyrics-install.lock')), false);
});

test('an incomplete Unix install is repaired even if its version marker is current', { skip: !canRun }, context => {
    const fx = installerFixture(context, { installedVersion: latest, incomplete: true });
    const result = fx.run();
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.ok(existsSync(join(fx.app, 'startup.js')));
    assert.deepEqual(fx.readEvents(), ['probe', 'probe', `apply:${latest}`, 'register']);
});

test('a current legacy install with a missing declared subfile is repaired', { skip: !canRun }, context => {
    const fx = installerFixture(context, { installedVersion: latest });
    writeFileSync(join(fx.app, 'manifest.json'), JSON.stringify({
        name: 'ivLyrics', subfiles: ['langs/LangEn.js'], subfiles_extension: [],
    }, null, 2));
    const result = fx.run();
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.equal(readFileSync(join(fx.app, 'index.js'), 'utf8'), 'new app');
    assert.deepEqual(fx.readEvents(), ['probe', 'probe', `apply:${latest}`, 'register']);
});

test('a complete multiline legacy manifest remains current without downloading a release', { skip: !canRun }, context => {
    const fx = installerFixture(context, { installedVersion: latest, badHash: true });
    writeFileSync(join(fx.app, 'manifest.json'), JSON.stringify({
        name: 'ivLyrics', subfiles: ['langs/LangEn.js', 'Settings.js'], subfiles_extension: ['LyricsService.js'],
    }, null, '\t'));
    mkdirSync(join(fx.app, 'langs'));
    for (const path of ['langs/LangEn.js', 'Settings.js', 'LyricsService.js']) {
        writeFileSync(join(fx.app, path), 'void 0');
    }
    const result = fx.run();
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /Already up to date/);
    assert.deepEqual(fx.readEvents(), []);
});

test('a Unix archive missing a declared legacy entry leaves the existing installation untouched', { skip: !canRun }, context => {
    const fx = installerFixture(context, { manifest: {
        name: 'ivLyrics', subfiles: ['Pages.js'], subfiles_extension: ['startup.js'],
    } });
    const result = fx.run();
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stdout, /missing required files/);
    assert.equal(readFileSync(join(fx.app, 'version.txt'), 'utf8'), previous);
    assert.equal(fx.readApps(), 'other|ivLyrics');
    assert.deepEqual(fx.readEvents(), []);
});

test('a failed Unix protocol registration keeps the applied update and can be retried without reapplying', { skip: !canRun }, context => {
    const fx = installerFixture(context, { failProtocolRegistration: true });
    const failed = fx.run();
    assert.equal(failed.status, 1, failed.stdout + failed.stderr);
    assert.match(failed.stdout + failed.stderr, /Fixture desktop registration failed/);
    assert.doesNotMatch(failed.stdout, /updated successfully/);
    assert.equal(readFileSync(join(fx.app, 'version.txt'), 'utf8').trim(), latest);
    assert.equal(fx.readApps(), 'other|ivLyrics');
    assert.equal(existsSync(join(fx.apps, '.ivLyrics-install.lock')), false, failed.stdout + failed.stderr);
    fx.repairProtocolRegistration();
    const repaired = fx.run();
    assert.equal(repaired.status, 0, repaired.stdout + repaired.stderr);
    assert.match(repaired.stdout, /Updater protocol registered/);
    assert.deepEqual(fx.readEvents(), ['probe', 'probe', `apply:${latest}`, 'register', 'register']);
});

test('a failed Unix first install removes the new app and its config entry', { skip: !canRun }, context => {
    const fx = installerFixture(context, { installedVersion: null, failApply: true });
    const result = fx.run();
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.equal(existsSync(fx.app), false);
    assert.equal(fx.readApps(), 'other');
    assert.deepEqual(fx.readEvents(), ['probe', 'probe', `apply:${latest}`, 'auto', 'apply:']);
});

test('Unix installation rejects a successful config command that did not register the app', { skip: !canRun }, context => {
    const fx = installerFixture(context, { installedVersion: null, skipRegistrationWrite: true });
    const result = fx.run();
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stdout, /Could not register ivLyrics/);
    assert.equal(existsSync(fx.app), false);
    assert.equal(fx.readApps(), 'other');
    assert.deepEqual(fx.readEvents(), ['probe', 'probe']);
});

test('the Unix first install can prepare Spicetify when it needs a Spotify backup', { skip: !canRun }, context => {
    const fx = installerFixture(context, { installedVersion: null, needsBackup: true });
    const result = fx.run();
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.ok(existsSync(join(fx.app, 'startup.js')));
    assert.equal(fx.readApps(), 'other|ivLyrics');
    assert.deepEqual(fx.readEvents(), ['probe', 'probe', `apply:${latest}`, 'auto', `apply:${latest}`, 'register']);
});

for (const [updated, message, repair] of [
    ['Spotify', 'Spotify version and backup version are mismatched.', 'auto'],
    ['Spicetify', 'Preprocessed Spotify data is outdated. Please run "spicetify restore backup apply"', 'restore backup'],
]) {
    test(`a Unix upgrade renews the Spicetify backup after ${updated} was updated`, { skip: !canRun }, context => {
        const fx = installerFixture(context);
        fx.blockApply(message);
        const result = fx.run();
        assert.equal(result.status, 0, result.stdout + result.stderr);
        assert.equal(readFileSync(join(fx.app, 'version.txt'), 'utf8').trim(), latest);
        assert.deepEqual(fx.readEvents(), ['probe', 'probe', `apply:${latest}`, repair, `apply:${latest}`, 'register']);
        assert.equal(existsSync(join(fx.apps, '.ivLyrics-install.lock')), false);
    });
}

for (const installedVersion of [previous, null]) {
    test(`a Unix ${installedVersion ? 'upgrade' : 'first install'} that Spicetify cannot apply does not block the next attempt`,
        { skip: !canRun }, context => {
            const fx = installerFixture(context, { installedVersion });
            fx.blockApply("Cannot write to Spotify's application files");
            const failed = fx.run();
            assert.equal(failed.status, 1, failed.stdout + failed.stderr);
            assert.match(failed.stderr, /Cannot write to Spotify's application files/);
            assert.equal(existsSync(fx.app), Boolean(installedVersion));
            if (installedVersion) assert.equal(readFileSync(join(fx.app, 'index.js'), 'utf8'), 'original app');
            assert.equal(fx.readApps(), installedVersion ? 'other|ivLyrics' : 'other');
            assert.equal(existsSync(join(fx.apps, '.ivLyrics-install.lock')), false);

            fx.allowApply();
            const retry = fx.run();
            assert.equal(retry.status, 0, retry.stdout + retry.stderr);
            assert.equal(readFileSync(join(fx.app, 'version.txt'), 'utf8').trim(), latest);
        });
}

test('a Unix install leaves another operation’s lock and files alone', { skip: !canRun }, context => {
    const fx = installerFixture(context);
    const lock = join(fx.apps, '.ivLyrics-install.lock');
    mkdirSync(lock);
    const result = fx.run();
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stdout, /Another installation or removal may be in progress/);
    assert.equal(existsSync(lock), true);
    assert.equal(readFileSync(join(fx.app, 'index.js'), 'utf8'), 'original app');
    assert.deepEqual(fx.readEvents(), []);
});

test('a Unix installer acquires the guard after a departing process releases it',
    { skip: !canHoldInstallerGuard, timeout: 15000 }, async context => {
        const fx = installerFixture(context);
        const guard = join(fx.apps, '.ivLyrics-install.guard');
        const attempted = join(fx.root, 'guard-attempted');
        writeFileSync(join(fx.root, 'bin', 'flock'), String.raw`#!/bin/bash
if perl -e '
    use Fcntl qw(LOCK_EX LOCK_NB);
    open my $guard, ">>&=8" or exit 1;
    exit(flock($guard, LOCK_EX | LOCK_NB) ? 0 : 1);
'; then
    exit 0
fi
: > "$IVL_TEST_ROOT/guard-attempted"
exit 1
`, { mode: 0o755 });
        const holder = spawn('perl', ['-e', String.raw`
use Fcntl qw(LOCK_EX);
open my $guard, ">>", $ARGV[0] or die "Cannot open guard: $!";
flock($guard, LOCK_EX) or die "Cannot acquire guard: $!";
$| = 1;
print "locked\n";
my $deadline = time() + 5;
while (!-e $ARGV[1] && time() < $deadline) {
    select(undef, undef, undef, 0.01);
}
die "The installer never tried to acquire the guard" if !-e $ARGV[1];
select(undef, undef, undef, 0.15);
`, guard, attempted], { stdio: ['ignore', 'pipe', 'inherit'] });
        const exited = once(holder, 'exit');
        const ready = await Promise.race([
            once(holder.stdout, 'data').then(([chunk]) => chunk.toString().trim()),
            exited.then(() => ''),
        ]);
        assert.equal(ready, 'locked');

        const result = fx.run();
        assert.deepEqual(await exited, [0, null]);
        assert.equal(result.status, 0, result.stdout + result.stderr);
        assert.equal(readFileSync(join(fx.app, 'version.txt'), 'utf8').trim(), latest);
    });

test('the Spotify that Spicetify starts does not keep the Unix installer locked', { skip: !canHoldInstallerGuard }, context => {
    const fx = installerFixture(context);
    const installed = fx.run([], { IVL_TEST_SPOTIFY_STAYS_OPEN: 'true' });
    const spotify = Number(readFileSync(join(fx.root, 'spotify-pid'), 'utf8'));
    context.after(() => process.kill(spotify, 'SIGKILL'));
    assert.equal(installed.status, 0, installed.stdout + installed.stderr);
    const guard = spawnSync('perl', ['-e', 'use Fcntl qw(LOCK_EX LOCK_NB); open my $guard, ">>", $ARGV[0] or exit 2; exit(flock($guard, LOCK_EX | LOCK_NB) ? 0 : 1)',
        join(fx.apps, '.ivLyrics-install.guard')]);
    assert.equal(guard.status, 0, 'the running Spotify holds the installer guard');
    const repeated = fx.run(['--force']);
    assert.equal(repeated.status, 0, repeated.stdout + repeated.stderr);
});

test('the Spotify that Spicetify starts outlives the window of the update',
    { skip: !canRunUninstall || process.platform !== 'linux' }, async context => {
        const fx = installerFixture(context);
        const result = fx.runInWindow({ IVL_TEST_SPOTIFY_STAYS_OPEN: 'true' });
        assert.equal(result.status, 0, result.output);
        const spotify = readFileSync(join(fx.root, 'spotify-pid'), 'utf8').trim();
        await wait(200);
        const state = existsSync(`/proc/${spotify}/stat`) ? readFileSync(`/proc/${spotify}/stat`, 'utf8').split(') ')[1][0] : 'gone';
        if (state === 'S') process.kill(Number(spotify), 'SIGKILL');
        assert.equal(state, 'S', 'Spotify closed together with the window');
        assert.equal(installerFixture(context, { failApply: true }).runInWindow().status, 1, 'a refused apply is still noticed');
    });

test('a guard inherited by the running Spotify does not stop a Unix upgrade', { skip: !canHoldInstallerGuard }, async context => {
    const fx = installerFixture(context);
    const holder = spawn('perl', ['-e', String.raw`
use Fcntl qw(LOCK_EX);
open my $guard, ">>", $ARGV[0] or die "Cannot open guard: $!";
flock($guard, LOCK_EX) or die "Cannot acquire guard: $!";
$| = 1;
print "locked\n";
sleep 60;
`, join(fx.apps, '.ivLyrics-install.guard')], { stdio: ['ignore', 'pipe', 'inherit'] });
    context.after(() => holder.kill('SIGKILL'));
    await once(holder.stdout, 'data');
    const result = fx.run();
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.equal(readFileSync(join(fx.app, 'version.txt'), 'utf8').trim(), latest);
    assert.equal(existsSync(join(fx.apps, '.ivLyrics-install.lock')), false);
});

for (const installedVersion of [previous, null]) {
    test(`a killed Unix ${installedVersion ? 'upgrade' : 'first install'} is recovered on the next launch while offline`,
        { skip: !canRun, timeout: 15000 }, async context => {
            const fx = installerFixture(context, { installedVersion });
            const child = fx.startPausedInstall();
            const exited = once(child, 'exit');
            context.after(() => {
                if (child.exitCode == null && child.signalCode == null) process.kill(-child.pid, 'SIGKILL');
            });
            for (let attempt = 0; attempt < 200 && !fx.readEvents().includes(`apply:${latest}`); attempt++) await wait(20);
            assert.ok(fx.readEvents().includes(`apply:${latest}`), "first installer did not reach the live apply step");
            const competing = fx.run();
            assert.equal(competing.status, 1);
            assert.match(competing.stdout, /Another installation or removal may be in progress/);
            assert.equal(readFileSync(join(fx.app, 'version.txt'), 'utf8').trim(), latest);
            process.kill(-child.pid, 'SIGKILL');
            assert.deepEqual(await exited, [null, 'SIGKILL']);

            const recovered = fx.run([], { IVL_TEST_OFFLINE: 'true' });
            assert.equal(recovered.status, 1);
            assert.match(recovered.stdout, /Recovered interrupted ivLyrics installation/);
            assert.match(recovered.stdout, /No network connection/);
            assert.equal(existsSync(fx.app), Boolean(installedVersion));
            if (installedVersion) assert.equal(readFileSync(join(fx.app, 'index.js'), 'utf8'), 'original app');
            assert.equal(fx.readApps(), installedVersion ? 'other|ivLyrics' : 'other');
            assert.equal(fx.readEvents().at(-1), `apply:${installedVersion ?? ''}`);
            assert.equal(existsSync(join(fx.apps, '.ivLyrics-install.lock')), false);

            const retry = fx.run();
            assert.equal(retry.status, 0, retry.stdout + retry.stderr);
            assert.equal(readFileSync(join(fx.app, 'version.txt'), 'utf8').trim(), latest);
        });
}

test('a Unix restart keeps the applied release if the updater registration was interrupted',
    { skip: !canRun, timeout: 15000 }, async context => {
        const fx = installerFixture(context);
        const child = fx.startPausedInstall('PROTOCOL');
        const exited = once(child, 'exit');
        context.after(() => {
            if (child.exitCode == null && child.signalCode == null) process.kill(-child.pid, 'SIGKILL');
        });
        for (let attempt = 0; attempt < 200 && !fx.readEvents().includes('register'); attempt++) await wait(20);
        assert.ok(fx.readEvents().includes('register'), "installer did not finish applying the release");
        process.kill(-child.pid, 'SIGKILL');
        assert.deepEqual(await exited, [null, 'SIGKILL']);

        const recovered = fx.run();
        assert.equal(recovered.status, 0, recovered.stdout + recovered.stderr);
        assert.match(recovered.stdout, /Already up to date/);
        assert.equal(readFileSync(join(fx.app, 'version.txt'), 'utf8').trim(), latest);
        assert.deepEqual(fx.readEvents(), ['probe', 'probe', `apply:${latest}`, 'register', 'register']);
        assert.equal(existsSync(join(fx.apps, '.ivLyrics-install.lock')), false);
    });

for (const [failure, options, message] of [
    ['checksum mismatch', { badHash: true }, /Download failed/],
    ['missing startup entry point', { brokenArchive: true }, /missing required files/],
    ['Spicetify apply failure', { failApply: true }, /Rolling back/],
    ['Spicetify rejects the custom app route with exit code zero', { rejectRoute: true }, /Rolling back/],
    ['Spicetify skips refreshing the ivLyrics files with exit code zero', { rejectApp: true }, /Rolling back/],
]) {
    test(`a Unix upgrade preserves the previous installation after ${failure}`, { skip: !canRun }, context => {
        const fx = installerFixture(context, options);
        const result = fx.run();
        assert.equal(result.status, 1, result.stdout + result.stderr);
        assert.match(result.stdout, message);
        assert.equal(readFileSync(join(fx.app, 'index.js'), 'utf8'), 'original app');
        assert.equal(readFileSync(join(fx.app, 'version.txt'), 'utf8'), previous);
        assert.equal(existsSync(join(fx.app, 'startup.js')), false);
        assert.equal(fx.readApps(), 'other|ivLyrics');
        assert.equal(existsSync(join(fx.apps, '.ivLyrics-install.lock')), false);
        assert.deepEqual(fx.readEvents(), options.failApply || options.rejectRoute || options.rejectApp
            ? ['probe', 'probe', `apply:${latest}`, `apply:${previous}`]
            : []);
    });
}

for (const [failure, message, expectedEvents] of [
    ['config', /Could not remove ivLyrics from custom_apps/, []],
    ['config-not-saved', /Could not remove ivLyrics from custom_apps/, []],
    ['version-mismatch', /Spicetify could not apply removal/, ['apply:', `apply:${previous}`]],
]) {
    test(`a failed Unix removal restores registration after ${failure}`, { skip: !canRunUninstall }, context => {
        const fx = installerFixture(context, { uninstallFailure: failure, multilineApps: true });
        const result = fx.uninstall();
        assert.equal(result.status, 1, result.output);
        assert.match(result.output, message);
        assert.equal(readFileSync(join(fx.app, 'index.js'), 'utf8'), 'original app');
        assert.equal(fx.readApps(), 'other|ivLyrics');
        assert.deepEqual(fx.readEvents(), expectedEvents);
        assert.equal(existsSync(join(fx.apps, '.ivLyrics-install.lock')), false);
    });
}

test('Unix removal deletes files and unregisters the protocol after a successful apply', { skip: !canRunUninstall }, context => {
    const fx = installerFixture(context);
    const result = fx.uninstall();
    assert.equal(result.status, 0, result.output);
    assert.equal(existsSync(fx.app), false);
    assert.equal(fx.readApps(), 'other');
    assert.deepEqual(fx.readEvents(), ['apply:', 'unregister']);
    assert.equal(existsSync(join(fx.apps, '.ivLyrics-install.lock')), false);
});

for (const [updated, message, commands] of [
    ['Spotify', 'Spotify version and backup version are mismatched.', ['apply']],
    ['Spicetify', 'Preprocessed Spotify data is outdated. Please run "spicetify restore backup apply"',
        ['apply', '-n restore backup', 'apply']],
]) {
    test(`Unix removal succeeds after ${updated} was updated`, { skip: !canRunUninstall }, context => {
        const fx = installerFixture(context);
        const spicetify = join(fx.root, 'bin/spicetify');
        renameSync(spicetify, spicetify + '-current');
        writeFileSync(join(fx.root, 'outdated-backup'), message + '\n');
        writeFileSync(spicetify, `#!/bin/bash
case "$*" in
    apply)
        printf 'apply\\n' >> "$IVL_TEST_ROOT/events"
        if [ -f "$IVL_TEST_ROOT/outdated-backup" ]; then cat "$IVL_TEST_ROOT/outdated-backup"; exit 1; fi
        ;;
    '-n restore backup') printf '%s\\n' "$*" >> "$IVL_TEST_ROOT/events"; rm "$IVL_TEST_ROOT/outdated-backup" ;;
    *) exec "$0-current" "$@" ;;
esac
`, { mode: 0o755 });
        const result = fx.uninstall();
        assert.equal(result.status, 0, result.output);
        assert.equal(existsSync(fx.app), false);
        assert.equal(fx.readApps(), 'other');
        assert.deepEqual(fx.readEvents(), [...commands, 'unregister']);
        assert.equal(existsSync(join(fx.apps, '.ivLyrics-install.lock')), false);
    });
}

test('the standalone uninstaller protects a different profile when removing an older Linux install', { skip: !canRunUninstall }, context => {
    const fx = installerFixture(context);
    rmSync(join(fx.app, 'updater/unix/linux-desktop-entry.sh'));
    writeFileSync(join(fx.root, 'bin/uname'), '#!/bin/bash\nprintf "Linux\\n"\n', { mode: 0o755 });
    const otherLauncher = 'Exec=/bin/bash "/other/CustomApps/ivLyrics/updater/unix/ivlyrics-updater.sh" %u\n';
    mkdirSync(dirname(fx.desktopFile), { recursive: true });
    writeFileSync(fx.desktopFile, otherLauncher);

    const result = fx.uninstall();
    assert.equal(result.status, 0, result.output);
    assert.match(result.output, /registered for another Spicetify profile/);
    assert.equal(readFileSync(fx.desktopFile, 'utf8'), otherLauncher);
    assert.deepEqual(fx.readEvents(), ['apply:']);
    assert.equal(existsSync(fx.app), false);
});

function runUnixProtocolFixture(context, registered, uri = 'ivlyrics-updater://update', {
    linked = false, missingConfig = false, profileName = 'custom Spicetify', relativeRegistration = false,
    desktopOwner = 'ivlyrics-updater.desktop', previousLauncher = null, unregisterFrom = null, legacyLauncher = false,
} = {}) {
    const root = realpathSync(mkdtempSync(join(tmpdir(), 'ivlyrics-unix-protocol-')));
    context.after(() => rmSync(root, { recursive: true, force: true }));
    const profile = join(root, profileName);
    const app = join(profile, 'CustomApps', 'ivLyrics');
    const updater = join(app, 'updater', 'unix');
    if (linked) {
        const storage = join(root, 'linked app storage');
        mkdirSync(join(profile, 'CustomApps'), { recursive: true });
        mkdirSync(join(storage, 'updater', 'unix'), { recursive: true });
        symlinkSync(storage, app, 'dir');
    } else {
        mkdirSync(updater, { recursive: true });
    }
    if (!missingConfig) writeFileSync(join(profile, 'config-xpui.ini'), '');
    const handler = join(updater, 'ivlyrics-updater.sh');
    const register = join(updater, 'register-updater-protocol.sh');
    const unregister = join(updater, 'unregister-updater-protocol.sh');
    copyFileSync(new URL('../updater/unix/ivlyrics-updater.sh', import.meta.url), handler);
    copyFileSync(new URL('../updater/unix/register-updater-protocol.sh', import.meta.url), register);
    copyFileSync(new URL('../updater/unix/unregister-updater-protocol.sh', import.meta.url), unregister);
    copyFileSync(new URL('../updater/unix/linux-desktop-entry.sh', import.meta.url), join(updater, 'linux-desktop-entry.sh'));
    const bootstrap = join(root, 'installer.sh');
    writeFileSync(bootstrap, '# ivLyrics Installer for macOS/Linux\n#' + ' '.repeat(512) +
        '\nprintf "%s\\n" "$SPICETIFY_CONFIG" "${SPICETIFY_STATE:-}" "${XDG_STATE_HOME:-}" > "$IVL_TEST_ROOT/installer-environment"\n');
    const desktopFile = join(root, 'desktop', 'applications', 'ivlyrics-updater.desktop');
    const otherApp = join(root, 'second profile', 'CustomApps', 'ivLyrics');
    if (unregisterFrom === 'other') mkdirSync(otherApp, { recursive: true });
    const appToRemove = unregisterFrom === 'other' ? otherApp : unregisterFrom === 'current' ? app : '';
    if (previousLauncher !== null) {
        mkdirSync(dirname(desktopFile), { recursive: true });
        writeFileSync(desktopFile, previousLauncher);
    }

    const result = spawnSync('bash', ['-c', String.raw`
set -e
uname() { printf 'Linux\n'; }
curl() { [ "$1" = -fsSLo ] && cp "$IVL_TEST_INSTALLER" "$2"; }
xdg-mime() {
    case "$*" in
        'default ivlyrics-updater.desktop x-scheme-handler/ivlyrics-updater') return 0 ;;
        'default  x-scheme-handler/ivlyrics-updater') return 0 ;;
        'query default x-scheme-handler/ivlyrics-updater') printf '%s\n' "$IVL_TEST_DESKTOP_OWNER" ;;
        *) return 1 ;;
    esac
}
update-desktop-database() { :; }
open() { printf '%s\n' "$1" > "$IVL_TEST_ROOT/opened-log"; }
export -f uname curl xdg-mime update-desktop-database open
if [ "$IVL_TEST_REGISTER" = true ]; then
    SPICETIFY_STATE='backup $(literal) path' XDG_STATE_HOME='custom XDG state' bash "$2" "$3"
fi
if [ "$IVL_TEST_LEGACY_LAUNCHER" = true ]; then
    printf 'Exec=/bin/bash "%s" %%u\n' "$1" > "$XDG_DATA_HOME/applications/ivlyrics-updater.desktop"
fi
if [ -n "$IVL_TEST_UNREGISTER_FROM" ]; then
    bash "$5" "$IVL_TEST_UNREGISTER_FROM"
    exit
fi
unset SPICETIFY_CONFIG
export SPICETIFY_STATE="$IVL_TEST_ROOT/launcher state"
exec bash "$1" "$4"`, 'protocol-fixture', handler, register, relativeRegistration ? relative(root, app) : app, uri, unregister], {
        encoding: 'utf8',
        timeout: 15000,
        cwd: root,
        env: {
            ...process.env,
            XDG_STATE_HOME: join(root, 'state'),
            XDG_DATA_HOME: join(root, 'desktop'),
            IVL_TEST_ROOT: root,
            IVL_TEST_INSTALLER: bootstrap,
            IVL_TEST_REGISTER: String(registered),
            IVL_TEST_DESKTOP_OWNER: desktopOwner,
            IVL_TEST_LEGACY_LAUNCHER: String(legacyLauncher),
            IVL_TEST_UNREGISTER_FROM: appToRemove,
        },
    });
    const marker = join(root, 'installer-environment');
    const environment = existsSync(marker) ? readFileSync(marker, 'utf8').trimEnd().split('\n') : null;
    const launcher = existsSync(desktopFile) ? readFileSync(desktopFile, 'utf8') : null;
    return { root, profile, environment, result, launcher };
}

test('an older Unix protocol registration still finds the installed config', { skip: !canRun }, context => {
    const { root, profile, environment, result } = runUnixProtocolFixture(context, false);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.deepEqual(environment, [profile, join(root, 'launcher state'), join(root, 'state')]);
});

test('a Unix protocol update uses the registered Spicetify and XDG state paths from a different launch environment', { skip: !canRun }, context => {
    const { root, profile, environment, result } = runUnixProtocolFixture(context, true);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.deepEqual(environment, [profile, join(root, 'backup $(literal) path'), join(root, 'custom XDG state')]);
    const log = join(root, 'custom XDG state', 'ivLyrics', 'updater.log');
    assert.match(readFileSync(log, 'utf8'), /ivLyrics update completed/);
    assert.equal(existsSync(join(root, 'state', 'ivLyrics', 'updater.log')), false);
});

test('open-log opens the registered Linux log even after its Spicetify config was removed', { skip: !canRun }, context => {
    const { root, environment, result } = runUnixProtocolFixture(context, true, 'ivlyrics-updater://open-log', {
        missingConfig: true,
    });
    assert.equal(result.status, 0, result.stdout + result.stderr);
    const log = join(root, 'custom XDG state', 'ivLyrics', 'updater.log');
    assert.equal(readFileSync(join(root, 'opened-log'), 'utf8').trimEnd(), log);
    assert.equal(existsSync(log), true);
    assert.equal(environment, null);
});

test('a Unix protocol update follows the profile that owns a linked app', { skip: !canRun }, context => {
    const { root, profile, environment, result } = runUnixProtocolFixture(context, true, undefined, { linked: true });
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.deepEqual(environment, [profile, join(root, 'backup $(literal) path'), join(root, 'custom XDG state')]);
});

test('Linux launcher keeps a linked profile path with literal desktop entry characters', { skip: !canRun }, context => {
    const profileName = 'Mix 100% $Archive \\2026 "Disc" `take`';
    const { root, profile, result, launcher } = runUnixProtocolFixture(context, true, undefined, {
        linked: true, profileName, relativeRegistration: true,
    });
    assert.equal(result.status, 0, result.stdout + result.stderr);
    const escaped = ['Mix 100%%', String.raw`\\$Archive`, String.raw`\\\\2026`, String.raw`\\"Disc\\"`, '\\\\`take\\\\`'].join(' ');
    assert.ok(launcher.includes(`Exec=/bin/bash "${root}/${escaped}/CustomApps/ivLyrics/updater/unix/ivlyrics-updater.sh" %u\n`), launcher);
    assert.equal(profile, join(root, profileName));
});

test('Linux protocol registration reports and rolls back an unselected handler', { skip: !canRun }, context => {
    const previousLauncher = '[Desktop Entry]\nName=Existing updater\n';
    const { result, environment, launcher } = runUnixProtocolFixture(context, true, undefined, {
        desktopOwner: 'other.desktop', previousLauncher,
    });
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stderr, /Linux has not selected ivLyrics Updater/);
    assert.equal(launcher, previousLauncher);
    assert.equal(environment, null);
});

test('Linux removal only unregisters a launcher owned by the removed profile', { skip: !canRun }, context => {
    const otherProfile = runUnixProtocolFixture(context, true, undefined, { unregisterFrom: 'other' });
    assert.equal(otherProfile.result.status, 0, otherProfile.result.stdout + otherProfile.result.stderr);
    assert.match(otherProfile.launcher ?? '', /Exec=.+custom Spicetify/);

    const owner = runUnixProtocolFixture(context, true, undefined, { unregisterFrom: 'current', profileName: '100% music' });
    assert.equal(owner.result.status, 0, owner.result.stdout + owner.result.stderr);
    assert.equal(owner.launcher, null);

    const legacyOwner = runUnixProtocolFixture(context, true, undefined, { unregisterFrom: 'current', legacyLauncher: true });
    assert.equal(legacyOwner.result.status, 0, legacyOwner.result.stdout + legacyOwner.result.stderr);
    assert.equal(legacyOwner.launcher, null);
});

test('a Unix protocol update stops when its registered profile config is gone', { skip: !canRun }, context => {
    const { result, environment } = runUnixProtocolFixture(context, true, undefined, { missingConfig: true });
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stdout, /The registered Spicetify config is missing/);
    assert.equal(environment, null);
});

test('a failed update keeps the Linux terminal window open until the user has read it', { skip: !canRunUninstall }, context => {
    const root = mkdtempSync(join(tmpdir(), 'ivlyrics-unix-terminal-'));
    context.after(() => rmSync(root, { recursive: true, force: true }));
    writeFileSync(join(root, 'updater.sh'), 'uname() { printf "Linux\\n"; }\n' +
        readFileSync(new URL('../updater/unix/ivlyrics-updater.sh', import.meta.url), 'utf8'));
    const result = spawnSync('python3', ['-c', `
import os, pty, sys, time
pid, fd = pty.fork()
if pid == 0:
    os.execv('/bin/bash', ['/bin/bash', sys.argv[1], 'https://example.test/'])
output, waited = b'', False
while True:
    try:
        data = os.read(fd, 65536)
    except OSError:
        data = b''
    if not data:
        break
    output += data
    if b'Press Enter' in output and not waited:
        time.sleep(0.3)
        waited = os.waitpid(pid, os.WNOHANG)[0] == 0
        os.write(fd, b'\\n')
status = os.waitstatus_to_exitcode(os.waitpid(pid, 0)[1])
print(output.decode(), 'waited' if waited else 'closed', status)
`, join(root, 'updater.sh')], { encoding: 'utf8', timeout: 15000, env: { ...process.env, HOME: root, XDG_STATE_HOME: join(root, 'state') } });
    assert.ifError(result.error);
    assert.match(result.stdout, /The ivLyrics update failed\. Details: .*updater\.log/, result.stdout + result.stderr);
    assert.match(result.stdout, /waited 1/);
});

test('the Unix updater rejects an unsupported URI without invoking the installer', { skip: !canRun }, context => {
    const { result, environment } = runUnixProtocolFixture(context, false, 'https://example.test/');
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stdout, /Unsupported updater action/);
    assert.equal(environment, null);
});
