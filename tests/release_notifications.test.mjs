import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import {
  buildReleaseBatch, buildSingleNotification, parseReplaceMessageIds, selectReleaseRange
} from '../.github/scripts/prepare_release_notifications.mjs';
import {
  buildReleaseWebhookMessages, editReleaseWebhookMessage, normalizeDiscordWebhookUrl,
  postReleaseWebhookMessage, sendReleaseWebhook, verifyReleaseWebhookMessage
} from '../.github/scripts/send_release_webhook.mjs';

const repository = 'ivLis-Studio/ivLyrics';
const webhook = 'https://discord.com/api/webhooks/123/synthetic-test-token';
const releases = [21, 22, 23, 24, 25, 26].map(number => ({
  tag_name: `v6.6.${number}`, name: `Release ${number}`,
  html_url: `https://github.com/${repository}/releases/tag/v6.6.${number}`,
  body: `# v6.6.${number}\n\n한국어 릴리스 노트 ${number}\n\nEnglish notes ${number}\n`,
  draft: false, prerelease: false
}));

test('backfill selects published stable releases after the last announcement in version order', () => {
  const source = [...releases].reverse().concat([
    { ...releases[0], tag_name: 'v6.6.27', draft: true },
    { ...releases[0], tag_name: 'v6.6.28', prerelease: true },
    { ...releases[0], tag_name: 'v6.6.29-beta' }
  ]);
  assert.deepEqual(selectReleaseRange(source, 'v6.6.21').map(release => release.tag_name), ['v6.6.22', 'v6.6.23', 'v6.6.24', 'v6.6.25', 'v6.6.26']);
  assert.deepEqual(selectReleaseRange(source, 'v6.6.21', 'v6.6.23').map(release => release.tag_name), ['v6.6.22', 'v6.6.23']);
});

test('invalid or reversed ranges and missing notes stop preparation before sending', () => {
  for (const [after, through] of [['v6.6.20', ''], ['v6.6.21', 'v6.6.99'], ['v6.6.23', 'v6.6.22'], ['v6.6.21', 'v6.6.21']]) {
    assert.throws(() => selectReleaseRange(releases, after, through));
  }
  assert.throws(() => selectReleaseRange(releases.map(release => ({ ...release, body: '' })), 'v6.6.21'), /no published notes/);
});

test('one batch preserves every bilingual note, links and chronological release order without mentions', () => {
  const selected = selectReleaseRange(releases, 'v6.6.21');
  const batch = buildReleaseBatch(selected);
  const messages = buildReleaseWebhookMessages({ ...batch, now: 0 });
  assert.equal(batch.tag, 'v6.6.22 ~ v6.6.26');
  assert.equal(batch.releaseUrl, releases.at(-1).html_url);
  assert.equal(messages.map(message => message.embeds[0].description).join(''), batch.body);
  for (const release of selected) assert.ok(batch.body.includes(release.body.trim()));
  assert.ok(batch.body.indexOf('# v6.6.22') < batch.body.indexOf('# v6.6.26'));
  assert.ok(messages.every(message => message.allowed_mentions.parse.length === 0));
});

test('long notes retain all text across Discord-size chunks including emoji', () => {
  const body = ('한국어 English 🎵\n').repeat(1000);
  const messages = buildReleaseWebhookMessages({ platform: 'pc', tag: 'v6.6.26', title: 'Roundup', body, releaseUrl: releases.at(-1).html_url });
  assert.ok(messages.length > 1);
  assert.ok(messages.every(message => message.embeds[0].description.length <= 4096));
  assert.equal(messages.map(message => message.embeds[0].description).join(''), body);
});

test('successful webhook delivery requires a created-message receipt', async () => {
  assert.equal(new URL(normalizeDiscordWebhookUrl(webhook)).searchParams.get('wait'), 'true');
  const receipt = { id: '456', channel_id: '789' };
  assert.deepEqual(await postReleaseWebhookMessage(webhook, {}, { fetchImpl: async () => Response.json(receipt) }), receipt);
  await assert.rejects(postReleaseWebhookMessage(webhook, {}, { fetchImpl: async () => Response.json({}) }), /message receipt/);
});

test('rate limiting retries while rejected webhook credentials are not retried', async () => {
  const delays = [];
  let calls = 0;
  await postReleaseWebhookMessage(webhook, {}, {
    fetchImpl: async () => ++calls === 1 ? Response.json({ retry_after: 0.7 }, { status: 429 }) : Response.json({ id: '456', channel_id: '789' }),
    sleep: async delay => delays.push(delay)
  });
  assert.equal(calls, 2);
  assert.deepEqual(delays, [700]);
  calls = 0;
  await assert.rejects(postReleaseWebhookMessage(webhook, {}, { fetchImpl: async () => { calls++; return new Response(null, { status: 401 }); } }), /HTTP 401/);
  assert.equal(calls, 1);
});

test('verification rereads the saved message and retries only reads after a rate limit', async () => {
  const receipt = { id: '456', channel_id: '789' };
  const message = { content: 'Released', embeds: [{ description: '한국어 English' }] };
  const calls = [];
  const verified = await verifyReleaseWebhookMessage(normalizeDiscordWebhookUrl(webhook), receipt, message, {
    fetchImpl: async (url, init) => {
      calls.push([url, init]);
      return calls.length === 1 ? Response.json({ retry_after: 0.1 }, { status: 429 }) : Response.json({ ...receipt, ...message });
    }, sleep: async () => {}
  });
  assert.deepEqual(verified, { messageId: '456', channelId: '789' });
  assert.ok(calls.every(([url, init]) => url.endsWith('/messages/456') && init === undefined));
  await assert.rejects(verifyReleaseWebhookMessage(webhook, receipt, message, { fetchImpl: async () => Response.json({ ...receipt, ...message, content: 'other' }) }), /saved content/);
});

test('Discord trimming surrounding whitespace is accepted while internal changes fail verification', async () => {
  const receipt = { id: '456', channel_id: '789' };
  const expected = { content: ' Released\n', embeds: [{ description: ' \n한국어\nEnglish\n\n' }] };
  const saved = { ...receipt, content: 'Released', embeds: [{ description: '한국어\nEnglish' }] };
  await verifyReleaseWebhookMessage(webhook, receipt, expected, { fetchImpl: async () => Response.json(saved) });
  await assert.rejects(verifyReleaseWebhookMessage(webhook, receipt, expected, {
    fetchImpl: async () => Response.json({ ...saved, embeds: [{ description: '한국어 English' }] })
  }), /saved content/);
});

test('partial batch recovery verifies its first message and only posts the unsent parts', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'ivlyrics-webhook-resume-'));
  try {
    const body = '한국어 English\n'.repeat(1000);
    const notesPath = join(folder, 'notes.md');
    await writeFile(notesPath, body);
    const messages = buildReleaseWebhookMessages({ platform: 'pc', tag: 'v6.6.26', title: 'Roundup', body, releaseUrl: releases.at(-1).html_url, now: 0 });
    const saved = new Map([['456', { id: '456', channel_id: '789', ...messages[0] }]]);
    const calls = [];
    let posts = 0;
    const result = await sendReleaseWebhook({
      RELEASE_WEBHOOK_URL: webhook, RELEASE_PLATFORM: 'pc', RELEASE_TAG: 'v6.6.26',
      RELEASE_TITLE: 'Roundup', RELEASE_NOTES_PATH: notesPath, GITHUB_REPOSITORY: repository
    }, {
      now: 0, resumeReceipts: [{ part: 1, messageId: '456', channelId: '789', verified: false }],
      fetchImpl: async (url, init) => {
        calls.push([url, init?.method || 'GET']);
        if (init?.method === 'POST') {
          const id = String(5000 + posts++);
          const value = { id, channel_id: '789', ...JSON.parse(init.body) };
          saved.set(id, value);
          return Response.json(value);
        }
        return Response.json(saved.get(new URL(url).pathname.split('/').at(-1)));
      }
    });
    assert.equal(calls[0][1], 'GET');
    assert.ok(calls[0][0].endsWith('/messages/456'));
    assert.equal(posts, messages.length - 1);
    assert.equal(result.length, messages.length);
    assert.equal(result[0].messageId, '456');
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});

test('batch delivery records partial receipts and uses the latest release URL for the range', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'ivlyrics-webhook-test-'));
  try {
    const notesPath = join(folder, 'notes.md');
    await writeFile(notesPath, '한국어\nEnglish');
    const recorded = [];
    let sent;
    const result = await sendReleaseWebhook({
      RELEASE_WEBHOOK_URL: webhook, RELEASE_PLATFORM: 'pc', RELEASE_TAG: 'v6.6.22 ~ v6.6.26',
      RELEASE_TITLE: 'Roundup', RELEASE_URL: releases.at(-1).html_url,
      RELEASE_NOTES_PATH: notesPath, GITHUB_REPOSITORY: repository
    }, {
      fetchImpl: async (url, init) => {
        if (init?.method === 'POST') sent = JSON.parse(init.body);
        return Response.json({ id: '456', channel_id: '789', ...sent });
      }, onReceipt: async receipt => recorded.push(receipt), now: 0
    });
    assert.equal(sent.embeds[0].url, releases.at(-1).html_url);
    assert.equal(sent.embeds[0].description, await readFile(notesPath, 'utf8'));
    assert.deepEqual(recorded.map(receipt => receipt.verified), [false, true]);
    assert.deepEqual(result, [{ messageId: '456', channelId: '789' }]);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});

test('a single release notification keeps one platform and only takes valid message IDs to replace', () => {
  const android = {
    tag_name: 'v2.0.30', name: 'ivLyrics Android v2.0.30', body: '# notes\n',
    html_url: 'https://github.com/ivLis-Studio/ivLyrics-Android/releases/tag/v2.0.30', draft: false, prerelease: false
  };
  const ids = parseReplaceMessageIds(' 1582516394572906558,1582516395458039959 ');
  assert.deepEqual(ids, ['1582516394572906558', '1582516395458039959']);
  const notification = buildSingleNotification('android', android, ids);
  assert.equal(notification.repository, 'ivLis-Studio/ivLyrics-Android');
  assert.deepEqual(notification.replaceMessageIds, ids);
  assert.equal('replaceMessageIds' in buildSingleNotification('android', android), false);
  assert.deepEqual(parseReplaceMessageIds(''), []);
  assert.throws(() => parseReplaceMessageIds('1582516394572906558 abc'), /message IDs/);
  assert.throws(() => parseReplaceMessageIds('1582516394572906558 1582516394572906558'), /twice/);
  assert.throws(() => buildSingleNotification('web', android), /pc, android, or ios/);
  assert.throws(() => buildSingleNotification('android', { ...android, prerelease: true }), /stable release/);
  assert.throws(() => buildSingleNotification('android', { ...android, body: ' ' }), /no published notes/);
});

test('replacing an announcement edits each earlier message in place and never posts a new one', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'ivlyrics-webhook-replace-'));
  try {
    const body = '한국어 English\n'.repeat(400);
    const notesPath = join(folder, 'notes.md');
    await writeFile(notesPath, body);
    const env = {
      RELEASE_WEBHOOK_URL: webhook, RELEASE_PLATFORM: 'android', RELEASE_TAG: 'v2.0.30',
      RELEASE_TITLE: 'ivLyrics Android v2.0.30', RELEASE_NOTES_PATH: notesPath, GITHUB_REPOSITORY: 'ivLis-Studio/ivLyrics-Android'
    };
    const messages = buildReleaseWebhookMessages({ platform: 'android', tag: 'v2.0.30', title: env.RELEASE_TITLE, body, releaseUrl: 'https://github.com/ivLis-Studio/ivLyrics-Android/releases/tag/v2.0.30', now: 0 });
    assert.equal(messages.length, 2);
    const ids = ['1582516394572906558', '1582516395458039959'];
    const saved = new Map(ids.map(id => [id, { id, channel_id: '789', content: 'old', embeds: [{ description: 'stats' }] }]));
    const calls = [];
    const fetchImpl = async (url, init) => {
      const { pathname, searchParams } = new URL(url);
      calls.push([init?.method || 'GET', pathname.split('/').at(-1), searchParams.has('wait')]);
      const id = pathname.split('/').at(-1);
      if (init?.method === 'PATCH') {
        const edit = JSON.parse(init.body);
        assert.equal('username' in edit, false);
        saved.set(id, { ...saved.get(id), ...edit });
      }
      return Response.json(saved.get(id));
    };
    const result = await sendReleaseWebhook(env, { now: 0, replaceMessageIds: ids, fetchImpl });
    assert.deepEqual(result.map(receipt => receipt.messageId), ids);
    assert.deepEqual(calls, [['PATCH', ids[0], false], ['GET', ids[0], false], ['PATCH', ids[1], false], ['GET', ids[1], false]]);
    assert.equal(saved.get(ids[1]).embeds[0].description, messages[1].embeds[0].description);
    calls.length = 0;
    await assert.rejects(sendReleaseWebhook(env, { now: 0, replaceMessageIds: ids.slice(0, 1), fetchImpl }), /needs 2 message ID/);
    assert.equal(calls.length, 0);
    await assert.rejects(editReleaseWebhookMessage(normalizeDiscordWebhookUrl(webhook), ids[0], messages[0], {
      fetchImpl: async () => Response.json({ id: '1', channel_id: '789' })
    }), /instead of/);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});
