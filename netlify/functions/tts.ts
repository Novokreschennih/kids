import { createHash } from 'node:crypto';
import { setDefaultResultOrder } from 'node:dns';
import { getStore } from '@netlify/blobs';
import {
  aiAccessErrorResponse,
  consumeAiQuota,
  requireAiAccess,
  type AiAccess,
} from '../lib/access';
import {
  PolzaApiError,
  TTS_INSTRUCTIONS,
  extractErrorStatus,
  getPolzaApiKey,
  isConfiguredPolzaApiKey,
  isPolzaKeyTemporarilyInvalid,
  jsonResponse,
  markPolzaKeyInvalid,
  polzaFetch,
  polzaResponseError,
  repairWavBase64Header,
  resolveTtsVoice,
  type TtsKind,
} from '../lib/polza';

// Netlify's runtime may prefer IPv6, and the first cold connection to Polza
// over IPv6 can hang. IPv4-first keeps the first Gemini TTS request fast.
setDefaultResultOrder('ipv4first');

const ttsCache = new Map<string, { data: string; mimeType: string }>();
const ttsTimeoutMs = Math.max(3000, Number(process.env.POLZA_TTS_TIMEOUT_MS || 9000));
const ttsBlobCacheTtlMs =
  Math.max(1, Number(process.env.POLZA_TTS_CACHE_TTL_DAYS || 90)) * 24 * 60 * 60 * 1000;
let activeTtsCalls = 0;
const ttsWaiters: Array<() => void> = [];
let ttsBlobStore: ReturnType<typeof getStore> | null | undefined;

function getTtsBlobStore(): ReturnType<typeof getStore> | null {
  if (ttsBlobStore !== undefined) return ttsBlobStore;
  try {
    ttsBlobStore = getStore('slogomir-tts-cache');
  } catch (error) {
    console.warn(
      'TTS cache store unavailable:',
      error instanceof Error ? error.message : String(error)
    );
    ttsBlobStore = null;
  }
  return ttsBlobStore;
}

function persistentCacheKey(cacheKey: string): string {
  return createHash('sha256').update(cacheKey).digest('hex');
}

async function withTtsSlot<T>(fn: () => Promise<T>): Promise<T> {
  if (activeTtsCalls >= 2) {
    await new Promise<void>((resolve) => ttsWaiters.push(resolve));
  }
  activeTtsCalls++;
  try {
    return await fn();
  } finally {
    activeTtsCalls--;
    ttsWaiters.shift()?.();
  }
}

async function readJsonWithTimeout<T>(response: Response, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      response.json() as Promise<T>,
      new Promise<T>((_, reject) => {
        timer = setTimeout(
          () => reject(new PolzaApiError(504, 'Polza.ai TTS response timed out.')),
          timeoutMs
        );
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export default async (req: Request): Promise<Response> => {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  let access: AiAccess;
  try {
    access = await requireAiAccess(req);
  } catch (error) {
    return aiAccessErrorResponse(error);
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, 400);
  }

  const rawText = typeof body.text === 'string' ? body.text.trim() : '';
  const slow = Boolean(body.slow);
  const requestedSpeed = body.speed;
  const requestedKind = body.kind;

  if (!rawText || rawText.length > 300) {
    return jsonResponse({ error: 'Invalid text parameter' }, 400);
  }
  if (
    requestedSpeed !== undefined &&
    (typeof requestedSpeed !== 'number' || !Number.isFinite(requestedSpeed))
  ) {
    return jsonResponse({ error: 'Invalid speed parameter' }, 400);
  }
  if (
    requestedKind !== undefined &&
    (typeof requestedKind !== 'string' ||
      !['default', 'phoneme', 'syllable', 'word', 'sentence', 'child'].includes(requestedKind))
  ) {
    return jsonResponse({ error: 'Invalid kind parameter' }, 400);
  }

  const kind = (requestedKind ?? 'default') as TtsKind;
  const speed =
    requestedSpeed === undefined
      ? slow
        ? 0.72
        : 0.85
      : Math.max(0.5, Math.min(1.2, requestedSpeed));
  const quantizedSpeed = Math.round(speed * 100) / 100;
  const primaryModel = process.env.POLZA_TTS_MODEL || 'openai/gpt-4o-mini-tts';
  const candidateModels = Array.from(
    new Set([primaryModel, 'openai/gpt-4o-mini-tts', 'openai/tts-1'])
  );
  const primaryVoice = resolveTtsVoice(primaryModel, process.env.POLZA_TTS_VOICE);
  const cacheKey = JSON.stringify({
    text: rawText,
    kind,
    speed: quantizedSpeed,
    model: primaryModel,
    voice: primaryVoice,
  });
  const cached = ttsCache.get(cacheKey);
  if (cached) {
    return jsonResponse({
      audioBase64: cached.data,
      mimeType: cached.mimeType,
      cached: true,
    });
  }

  const blobCacheKey = persistentCacheKey(cacheKey);
  const blobStore = getTtsBlobStore();
  if (blobStore) {
    try {
      const stored = (await blobStore.get(blobCacheKey, {
        type: 'json',
        consistency: 'strong',
      })) as { data?: string; mimeType?: string; createdAt?: number } | null;
      if (stored?.data) {
        const createdAt = Number(stored.createdAt ?? 0);
        const fresh = !createdAt || Date.now() - createdAt <= ttsBlobCacheTtlMs;
        if (fresh) {
          return jsonResponse({
            audioBase64: stored.data,
            mimeType: stored.mimeType || 'audio/wav',
            cached: true,
          });
        }
        await blobStore.delete(blobCacheKey).catch(() => {});
      }
    } catch (error) {
      console.warn(
        'TTS cache read failed:',
        error instanceof Error ? error.message : String(error)
      );
    }
  }

  if (!isConfiguredPolzaApiKey()) {
    return jsonResponse({
      audioBase64: null,
      fallback: 'browser',
      reason: 'tts_unconfigured',
    });
  }

  if (isPolzaKeyTemporarilyInvalid()) {
    return jsonResponse({
      audioBase64: null,
      fallback: 'browser',
      reason: 'tts_auth_unavailable',
    });
  }

  try {
    getPolzaApiKey();
  } catch {
    return jsonResponse({
      audioBase64: null,
      fallback: 'browser',
      reason: 'tts_unconfigured',
    });
  }

  try {
    await consumeAiQuota(access, 'tts');
  } catch (error) {
    return aiAccessErrorResponse(error);
  }

  try {
    const result = await withTtsSlot(async () => {
      let lastError: unknown;
      for (const candidateModel of candidateModels) {
        const candidateVoice = resolveTtsVoice(candidateModel, process.env.POLZA_TTS_VOICE);
        const isGeminiTts = candidateModel.toLowerCase().includes('gemini');
        const requestBody: Record<string, unknown> = {
          model: candidateModel,
          input: rawText,
          voice: candidateVoice,
          response_format: isGeminiTts ? 'mp3' : 'wav',
        };
        if (isGeminiTts) {
          const paceInstruction =
            quantizedSpeed <= 0.78
              ? 'Говори медленно и отчётливо, чтобы ребёнку было легко расслышать.'
              : quantizedSpeed < 0.95
                ? 'Говори немного медленнее обычного, мягко и чётко.'
                : '';
          requestBody.instructions = [TTS_INSTRUCTIONS[kind], paceInstruction]
            .filter(Boolean)
            .join(' ');
        } else {
          requestBody.speed = quantizedSpeed;
          if (candidateModel.includes('mini-tts')) {
            requestBody.instructions = TTS_INSTRUCTIONS[kind];
          }
        }

        const response = await polzaFetch('/audio/speech', {
          method: 'POST',
          body: JSON.stringify(requestBody),
          signal: AbortSignal.timeout(ttsTimeoutMs),
        });
        if (!response.ok) {
          const err = await polzaResponseError(response, 'TTS');
          if (err.status === 401 || err.status === 403) {
            markPolzaKeyInvalid();
            throw err;
          }
          lastError = err;
          if ([503, 502, 429, 404].includes(err.status)) {
            continue;
          }
          throw err;
        }

        const payload = await readJsonWithTimeout<{ audio?: unknown; contentType?: unknown }>(
          response,
          ttsTimeoutMs
        );
        if (typeof payload.audio !== 'string' || !payload.audio) {
          lastError = new PolzaApiError(502, 'Polza.ai TTS returned an empty audio payload.');
          continue;
        }
        return {
          data: repairWavBase64Header(payload.audio),
          mimeType:
            typeof payload.contentType === 'string' && payload.contentType
              ? payload.contentType
              : 'audio/wav',
        };
      }
      throw lastError ?? new PolzaApiError(503, 'Polza.ai TTS providers are temporarily unavailable.');
    });

    if (ttsCache.size >= 200) {
      const firstKey = ttsCache.keys().next().value;
      if (firstKey !== undefined) ttsCache.delete(firstKey);
    }
    ttsCache.set(cacheKey, result);

    if (blobStore) {
      try {
        await blobStore.setJSON(blobCacheKey, {
          data: result.data,
          mimeType: result.mimeType,
          createdAt: Date.now(),
        });
      } catch (error) {
        console.warn(
          'TTS cache write failed:',
          error instanceof Error ? error.message : String(error)
        );
      }
    }

    return jsonResponse({
      audioBase64: result.data,
      mimeType: result.mimeType,
      cached: false,
    });
  } catch (err) {
    const status = extractErrorStatus(err);
    const isAuthFailure = status === 401 || status === 403;
    const reason = isAuthFailure
      ? 'tts_auth_unavailable'
      : status === 429
        ? 'rate_limited'
        : 'tts_unavailable';
    return jsonResponse({
      audioBase64: null,
      fallback: 'browser',
      reason,
    });
  }
};
