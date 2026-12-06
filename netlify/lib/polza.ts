const POLZA_BASE_URL = 'https://polza.ai/api/v1';

const GEMINI_TTS_VOICES = new Set([
  'Zephyr', 'Puck', 'Charon', 'Kore', 'Fenrir', 'Leda', 'Orus', 'Aoede',
  'Callirrhoe', 'Autonoe', 'Enceladus', 'Iapetus', 'Umbriel', 'Algieba',
  'Despina', 'Erinome', 'Algenib', 'Rasalgethi', 'Laomedeia', 'Achernar',
  'Alnilam', 'Schedar', 'Gacrux', 'Pulcherrima', 'Achird', 'Zubenelgenubi',
  'Vindemiatrix', 'Sadachbia', 'Sadaltager', 'Sulafat',
]);

const OPENAI_TTS_VOICES = new Set([
  'alloy', 'ash', 'ballad', 'coral', 'echo', 'fable',
  'onyx', 'nova', 'sage', 'shimmer', 'verse', 'marin', 'cedar',
]);

export type TtsKind = 'default' | 'phoneme' | 'syllable' | 'word' | 'sentence' | 'child';

export const TTS_INSTRUCTIONS: Record<TtsKind, string> = {
  default: 'Говори нейтрально, спокойно и отчётливо.',
  phoneme: 'Произнеси чистый звук, а не название буквы. Не добавляй лишних звуков и слов.',
  syllable: 'Произнеси слог слитно, без пауз между звуками.',
  word: 'Произнеси слово медленно, естественно и отчётливо.',
  sentence: 'Прочитай предложение выразительно, ясно и естественно.',
  child: 'Говори тепло, по-доброму и с лёгкой улыбкой, как любимая няня или воспитательница. Не официально и не спеша. Ребёнок слушает.',
};

export class PolzaApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'PolzaApiError';
    this.status = status;
  }
}

export function resolveTtsVoice(model: string, configuredVoice?: string): string {
  const trimmed = configuredVoice?.trim();
  if (model.toLowerCase().includes('gemini')) {
    if (trimmed && GEMINI_TTS_VOICES.has(trimmed)) {
      return trimmed;
    }
    return 'Aoede';
  }
  if (trimmed && OPENAI_TTS_VOICES.has(trimmed.toLowerCase())) {
    return trimmed.toLowerCase();
  }
  return 'nova';
}

const PLACEHOLDER_KEYS = new Set(['MY_POLZA_AI_API_KEY', 'YOUR_POLZA_AI_API_KEY']);
const AUTH_COOLDOWN_MS = 5 * 60 * 1000;
let invalidatedPolzaKey: { key: string; until: number } | null = null;

export function isConfiguredPolzaApiKey(rawKey = process.env.POLZA_AI_API_KEY): boolean {
  const trimmed = rawKey?.trim() ?? '';
  return Boolean(trimmed && !PLACEHOLDER_KEYS.has(trimmed) && !trimmed.startsWith('MY_'));
}

export function isPolzaKeyTemporarilyInvalid(rawKey = process.env.POLZA_AI_API_KEY): boolean {
  const trimmed = rawKey?.trim() ?? '';
  if (!trimmed || !invalidatedPolzaKey) return false;
  if (invalidatedPolzaKey.key !== trimmed) {
    invalidatedPolzaKey = null;
    return false;
  }
  if (Date.now() >= invalidatedPolzaKey.until) {
    invalidatedPolzaKey = null;
    return false;
  }
  return true;
}

export function markPolzaKeyInvalid(rawKey = process.env.POLZA_AI_API_KEY): void {
  const trimmed = rawKey?.trim() ?? '';
  if (!trimmed) return;
  invalidatedPolzaKey = { key: trimmed, until: Date.now() + AUTH_COOLDOWN_MS };
}

export function getPolzaApiKey(): string {
  const apiKey = process.env.POLZA_AI_API_KEY?.trim() ?? '';
  if (!isConfiguredPolzaApiKey(apiKey)) {
    throw new PolzaApiError(503, 'Polza.ai API key is not configured on the server.');
  }
  if (isPolzaKeyTemporarilyInvalid(apiKey)) {
    throw new PolzaApiError(503, 'Polza.ai API key authentication failed recently.');
  }
  return apiKey;
}

export async function polzaFetch(pathname: string, init: RequestInit): Promise<Response> {
  const apiKey = getPolzaApiKey();
  try {
    return await fetch(`${POLZA_BASE_URL}${pathname}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
    });
  } catch {
    throw new PolzaApiError(503, 'Polza.ai is temporarily unavailable.');
  }
}

export async function polzaResponseError(
  response: Response,
  operation: string
): Promise<PolzaApiError> {
  let detail = '';
  try {
    detail = (await response.text()).slice(0, 400);
  } catch {
    detail = '';
  }
  return new PolzaApiError(
    response.status,
    `Polza.ai ${operation} request failed (HTTP ${response.status})${detail ? `: ${detail}` : '.'}`
  );
}

/** Polza may return a streamed WAV with unknown RIFF/data lengths; browsers need concrete sizes. */
export function repairWavBase64Header(base64: string): string {
  const audio = Buffer.from(base64, 'base64');
  if (
    audio.length < 44 ||
    audio.toString('ascii', 0, 4) !== 'RIFF' ||
    audio.toString('ascii', 8, 12) !== 'WAVE'
  ) {
    return base64;
  }

  const dataOffset = audio.indexOf(Buffer.from('data', 'ascii'), 12);
  if (dataOffset === -1 || dataOffset + 8 > audio.length) return base64;

  const declaredDataSize = audio.readUInt32LE(dataOffset + 4);
  if (declaredDataSize === 0xffffffff || dataOffset + 8 + declaredDataSize > audio.length) {
    audio.writeUInt32LE(audio.length - dataOffset - 8, dataOffset + 4);
  }
  const declaredRiffSize = audio.readUInt32LE(4);
  if (declaredRiffSize === 0xffffffff || declaredRiffSize + 8 > audio.length) {
    audio.writeUInt32LE(audio.length - 8, 4);
  }

  return audio.toString('base64');
}

export function parseModelJson<T>(raw: string): T {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = (fenceMatch ? fenceMatch[1] : trimmed).trim();
  try {
    return JSON.parse(candidate) as T;
  } catch {
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(candidate.slice(start, end + 1)) as T;
    }
    throw new Error(`Invalid JSON from model: ${candidate.slice(0, 120)}`);
  }
}

export function extractErrorStatus(err: unknown): number {
  const maybeStatus = (err as { status?: unknown })?.status;
  if (typeof maybeStatus === 'number' && maybeStatus >= 400 && maybeStatus <= 599) {
    return maybeStatus;
  }
  return 500;
}

export async function generateJsonWithRetry<T>(params: {
  prompt: string;
  systemInstruction: string;
  responseSchema: Record<string, unknown>;
  schemaName: string;
  maxTokens: number;
}): Promise<T> {
  const model = process.env.POLZA_TEXT_MODEL || 'openai/gpt-4o-mini';
  let lastErr: unknown;

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await polzaFetch('/chat/completions', {
        method: 'POST',
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: params.systemInstruction },
            { role: 'user', content: params.prompt },
          ],
          response_format: {
            type: 'json_schema',
            json_schema: {
              name: params.schemaName,
              strict: true,
              schema: params.responseSchema,
            },
          },
          max_tokens: params.maxTokens,
        }),
      });
      if (!response.ok) {
        throw await polzaResponseError(response, 'chat completion');
      }

      const payload = (await response.json()) as {
        choices?: Array<{ message?: { content?: unknown } }>;
      };
      const rawJson = payload.choices?.[0]?.message?.content;
      if (typeof rawJson !== 'string' || !rawJson.trim()) {
        throw new PolzaApiError(502, 'Empty response text from model.');
      }
      return parseModelJson<T>(rawJson);
    } catch (err) {
      lastErr = err;
      const status = extractErrorStatus(err);
      if ((status >= 400 && status < 500) || attempt === 2) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
    }
  }
  throw lastErr;
}

export function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}
