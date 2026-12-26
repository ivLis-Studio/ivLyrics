import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const DISCORD_RELEASE_NOTES_CHUNK_SIZE = 3800;

export const RELEASE_PLATFORM_CONFIG = Object.freeze({
  pc: Object.freeze({
    label: 'PC',
    heading: '🖥️ PC Update',
    color: 0x8B5CF6
  }),
  android: Object.freeze({
    label: 'Android',
    heading: '🤖 Android Update',
    color: 0x3DDC84
  }),
  ios: Object.freeze({
    label: 'iOS',
    heading: '🍎 iOS Update',
    color: 0x0A84FF
  })
});

function truncate(value, maxLength) {
  const text = String(value ?? '');
  if (text.length <= maxLength) return text;
  return `${text.slice(0, Math.max(0, maxLength - 1))}…`;
}

export function normalizeDiscordWebhookUrl(value) {
  try {
    const url = new URL(String(value || '').trim());
    const allowedHost = url.hostname === 'discord.com' || url.hostname === 'discordapp.com';
    if (
      url.protocol !== 'https:'
      || !allowedHost
      || !/^\/api\/webhooks\/[^/]+\/[^/]+/.test(url.pathname)
    ) {
      return null;
    }
    url.searchParams.set('wait', 'true');
    return url.toString();
  } catch {
    return null;
  }
}

export function splitReleaseNotes(value, maxLength = DISCORD_RELEASE_NOTES_CHUNK_SIZE) {
  if (!Number.isInteger(maxLength) || maxLength < 1 || maxLength > 4096) {
    throw new Error('Release note chunk length must be between 1 and 4096.');
  }

  const source = String(value ?? '') || 'No release notes were provided.';
  const chunks = [];
  let remaining = source;

  while (remaining.length > maxLength) {
    let splitAt = remaining.lastIndexOf('\n', maxLength + 1);
    if (splitAt < Math.floor(maxLength / 2)) {
      splitAt = maxLength;
    } else {
      splitAt += 1;
    }
    const previousCodeUnit = remaining.charCodeAt(splitAt - 1);
    const nextCodeUnit = remaining.charCodeAt(splitAt);
    if (
      previousCodeUnit >= 0xD800 && previousCodeUnit <= 0xDBFF
      && nextCodeUnit >= 0xDC00 && nextCodeUnit <= 0xDFFF
    ) {
      splitAt -= 1;
    }
    chunks.push(remaining.slice(0, splitAt));
    remaining = remaining.slice(splitAt);
  }

  if (remaining || chunks.length === 0) {
    chunks.push(remaining);
  }
  return chunks;
}

export function buildReleaseWebhookMessages({
  platform,
  tag,
  title,
  body,
  releaseUrl,
  now = Date.now()
}) {
  const config = RELEASE_PLATFORM_CONFIG[String(platform || '').toLowerCase()];
  if (!config) {
    throw new Error('RELEASE_PLATFORM must be pc, android, or ios.');
  }

  const normalizedReleaseUrl = new URL(String(releaseUrl || ''));
  if (normalizedReleaseUrl.protocol !== 'https:') {
    throw new Error('Release URL must use HTTPS.');
  }

  const chunks = splitReleaseNotes(body);
  const timestamp = new Date(now).toISOString();

  return chunks.map((description, index) => {
    const part = index + 1;
    const isFirst = index === 0;
    const partLabel = chunks.length > 1 ? ` • Part ${part}/${chunks.length}` : '';
    const embedTitle = isFirst
      ? `[${config.label}] ${title || tag}`
      : `[${config.label}] Release Notes ${part}/${chunks.length}`;

    return {
      username: 'ivLyrics Releases',
      allowed_mentions: { parse: [] },
      content: `**${config.heading} Released**${partLabel}`,
      embeds: [{
        title: truncate(embedTitle, 256),
        url: normalizedReleaseUrl.toString(),
        description,
        color: config.color,
        fields: [
          { name: 'Platform', value: config.label, inline: true },
          { name: 'Version', value: truncate(tag || 'Unknown', 1024), inline: true },
          { name: 'GitHub Release', value: `[Open release](${normalizedReleaseUrl.toString()})`, inline: false }
        ],
        footer: {
          text: chunks.length > 1
            ? `ivLyrics ${config.label} • Release notes ${part} of ${chunks.length}`
            : `ivLyrics ${config.label}`
        },
        timestamp
      }]
    };
  });
}

function getRetryDelayMs(response, payload, attempt) {
  const headerValue = Number(response.headers.get('retry-after'));
  const payloadValue = Number(payload?.retry_after);
  const seconds = Number.isFinite(headerValue) && headerValue > 0
    ? headerValue
    : (Number.isFinite(payloadValue) && payloadValue > 0 ? payloadValue : 2 ** attempt);
  return Math.min(30_000, Math.max(500, Math.ceil(seconds * 1000)));
}

// Sends one create (POST) or edit (PATCH) request, retrying only rate limits and server errors,
// and returns Discord's saved-message receipt.
async function requestReleaseWebhookMessage(url, method, message, options) {
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const sleep = options.sleep || (milliseconds => new Promise(resolveSleep => setTimeout(resolveSleep, milliseconds)));
  const maxAttempts = options.maxAttempts || 4;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const response = await fetchImpl(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(message)
    });
    if (response.ok) {
      const receipt = await response.json();
      if (!/^\d+$/.test(receipt?.id || '') || !/^\d+$/.test(receipt?.channel_id || '')) {
        throw new Error(`Discord did not return a ${method === 'POST' ? 'created' : 'edited'} message receipt.`);
      }
      return receipt;
    }

    let responsePayload = null;
    if (response.status === 429) {
      try {
        responsePayload = await response.json();
      } catch {
        responsePayload = null;
      }
    }
    const retryable = response.status === 429 || response.status >= 500;
    if (!retryable || attempt === maxAttempts) {
      throw new Error(`Discord release webhook returned HTTP ${response.status}.`);
    }
    await sleep(getRetryDelayMs(response, responsePayload, attempt));
  }
}

function webhookMessageUrl(webhookUrl, messageId) {
  const url = new URL(webhookUrl);
  url.pathname = `${url.pathname.replace(/\/$/, '')}/messages/${messageId}`;
  url.searchParams.delete('wait');
  return url.toString();
}

export async function postReleaseWebhookMessage(webhookUrl, message, options = {}) {
  return requestReleaseWebhookMessage(webhookUrl, 'POST', message, options);
}

// Rewrites a message this webhook posted earlier, keeping its place in the channel.
// Discord does not accept a new username on edits, so the original sender name stays.
export async function editReleaseWebhookMessage(webhookUrl, messageId, message, options = {}) {
  if (!/^\d+$/.test(messageId || '')) throw new Error('A replaced message needs a Discord message ID.');
  const { username, ...edit } = message;
  const receipt = await requestReleaseWebhookMessage(webhookMessageUrl(webhookUrl, messageId), 'PATCH', edit, options);
  if (receipt.id !== messageId) throw new Error(`Discord edited message ${receipt.id} instead of ${messageId}.`);
  return receipt;
}

export async function verifyReleaseWebhookMessage(webhookUrl, receipt, message, options = {}) {
  const url = webhookMessageUrl(webhookUrl, receipt.id);
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const sleep = options.sleep || (milliseconds => new Promise(resolveSleep => setTimeout(resolveSleep, milliseconds)));
  const maxAttempts = options.maxAttempts || 4;
  let saved;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const response = await fetchImpl(url);
    if (response.ok) {
      saved = await response.json();
      break;
    }
    let payload = null;
    if (response.status === 429) {
      try { payload = await response.json(); } catch { /* Retry using the header. */ }
    }
    if ((response.status !== 429 && response.status < 500) || attempt === maxAttempts) {
      throw new Error(`Discord message ${receipt.id} was sent but verification returned HTTP ${response.status}; do not resend it blindly.`);
    }
    await sleep(getRetryDelayMs(response, payload, attempt));
  }
  // Discord trims surrounding whitespace from content and embed descriptions.
  // Compare the retained text while preserving every internal character.
  if (saved.id !== receipt.id || saved.channel_id !== receipt.channel_id
    || String(saved.content || '').trim() !== String(message.content || '').trim()
    || saved.embeds?.length !== message.embeds.length
    || saved.embeds.some((embed, index) => String(embed.description || '').trim() !== String(message.embeds[index].description || '').trim())) {
    throw new Error(`Discord message ${receipt.id} was sent but its saved content could not be verified.`);
  }
  if (saved.embeds.some((embed, index) => embed.description !== message.embeds[index].description)) {
    console.log(`Discord normalized boundary whitespace in message ${receipt.id}.`);
  }
  return { messageId: saved.id, channelId: saved.channel_id };
}

export async function sendReleaseWebhook(env = process.env, options = {}) {
  const webhookUrl = normalizeDiscordWebhookUrl(env.RELEASE_WEBHOOK_URL);
  if (!webhookUrl) {
    throw new Error('RELEASE_WEBHOOK_URL is missing or is not a Discord webhook URL.');
  }

  const platform = String(env.RELEASE_PLATFORM || '').toLowerCase();
  const tag = String(env.RELEASE_TAG || '').trim();
  const title = String(env.RELEASE_TITLE || '').trim();
  const notesPath = String(env.RELEASE_NOTES_PATH || '').trim();
  const repository = String(env.GITHUB_REPOSITORY || '').trim();
  if (!RELEASE_PLATFORM_CONFIG[platform] || !tag || !title || !notesPath || !repository) {
    throw new Error('Release webhook metadata is incomplete.');
  }

  const body = await readFile(notesPath, 'utf8');
  const releaseUrl = env.RELEASE_URL || `https://github.com/${repository}/releases/tag/${encodeURIComponent(tag)}`;
  const messages = buildReleaseWebhookMessages({
    platform,
    tag,
    title,
    body,
    releaseUrl,
    now: options.now
  });

  const previousReceipts = options.resumeReceipts || [];
  const previousByPart = new Map(previousReceipts.map(receipt => [receipt.part, receipt]));
  if (previousByPart.size !== previousReceipts.length || previousReceipts.some(receipt =>
    !Number.isInteger(receipt.part) || receipt.part < 1 || receipt.part > messages.length
    || !/^\d+$/.test(receipt.messageId || '') || !/^\d+$/.test(receipt.channelId || ''))) {
    throw new Error('Previous notification receipts are invalid for this batch.');
  }
  // Replacing edits the earlier announcement's messages in part order, so the corrected notes
  // must need exactly as many messages as were posted before.
  const replaceMessageIds = options.replaceMessageIds || [];
  if (replaceMessageIds.length && (replaceMessageIds.length !== messages.length
    || previousReceipts.some(receipt => receipt.messageId !== replaceMessageIds[receipt.part - 1]))) {
    throw new Error(`Replacing this announcement needs ${messages.length} message ID(s) in part order; got ${replaceMessageIds.length}.`);
  }
  const receipts = [];
  for (let index = 0; index < messages.length; index += 1) {
    const previous = previousByPart.get(index + 1);
    const receipt = previous
      ? { id: previous.messageId, channel_id: previous.channelId }
      : replaceMessageIds.length
        ? await editReleaseWebhookMessage(webhookUrl, replaceMessageIds[index], messages[index], options)
        : await postReleaseWebhookMessage(webhookUrl, messages[index], options);
    // Record the acknowledgement before verification so partial batches can be
    // recovered without posting already accepted messages a second time.
    await options.onReceipt?.({ messageId: receipt.id, channelId: receipt.channel_id, part: index + 1, verified: false });
    const verified = await verifyReleaseWebhookMessage(webhookUrl, receipt, messages[index], options);
    receipts.push(verified);
    await options.onReceipt?.({ ...verified, part: index + 1, verified: true });
    console.log(`Verified ${RELEASE_PLATFORM_CONFIG[platform].label} release notification ${index + 1}/${messages.length}: message ${verified.messageId}.`);
  }
  return receipts;
}

const entryPath = process.argv[1] ? pathToFileURL(resolve(process.argv[1])).href : '';
if (entryPath === import.meta.url) {
  sendReleaseWebhook().catch(error => {
    console.error(error?.message || error);
    process.exitCode = 1;
  });
}
