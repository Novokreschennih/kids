import 'dotenv/config';
import { setDefaultResultOrder } from 'node:dns';
import { GoogleGenAI, ThinkingLevel, Type, type Schema } from '@google/genai';
import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';

setDefaultResultOrder('ipv4first');

const PORT = Number(process.env.PORT || 3000);
const POLZA_BASE_URL = 'https://polza.ai/api/v1';
const ttsCache = new Map<string, { data: string; mimeType: string }>();
const ttsTimeoutMs = Math.max(3000, Number(process.env.POLZA_TTS_TIMEOUT_MS || 9000));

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

function resolveTtsVoice(model: string, configuredVoice?: string): string {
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

type TtsKind = 'default' | 'phoneme' | 'syllable' | 'word' | 'sentence' | 'child';

const TTS_INSTRUCTIONS: Record<TtsKind, string> = {
  default: 'Говори нейтрально, спокойно и отчётливо.',
  phoneme: 'Произнеси чистый звук, а не название буквы. Не добавляй лишних звуков и слов.',
  syllable: 'Произнеси слог слитно, без пауз между звуками.',
  word: 'Произнеси слово медленно, естественно и отчётливо.',
  sentence: 'Прочитай предложение выразительно, ясно и естественно.',
  child: 'Говори тепло, по-доброму и с лёгкой улыбкой, как любимая няня или воспитательница. Не официально и не спеша. Ребёнок слушает.',
};

class PolzaApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'PolzaApiError';
    this.status = status;
  }
}

const PLACEHOLDER_POLZA_KEYS = new Set(['MY_POLZA_AI_API_KEY', 'YOUR_POLZA_AI_API_KEY']);
const POLZA_AUTH_COOLDOWN_MS = 5 * 60 * 1000;
let invalidatedPolzaKey: { key: string; until: number } | null = null;

function isConfiguredPolzaApiKey(rawKey = process.env.POLZA_AI_API_KEY): boolean {
  const trimmed = rawKey?.trim() ?? '';
  return Boolean(trimmed && !PLACEHOLDER_POLZA_KEYS.has(trimmed) && !trimmed.startsWith('MY_'));
}

function isPolzaKeyTemporarilyInvalid(rawKey = process.env.POLZA_AI_API_KEY): boolean {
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

function markPolzaKeyInvalid(rawKey = process.env.POLZA_AI_API_KEY): void {
  const trimmed = rawKey?.trim() ?? '';
  if (!trimmed) return;
  invalidatedPolzaKey = { key: trimmed, until: Date.now() + POLZA_AUTH_COOLDOWN_MS };
}

function getPolzaApiKey(): string {
  const apiKey = process.env.POLZA_AI_API_KEY?.trim() ?? '';
  if (!isConfiguredPolzaApiKey(apiKey)) {
    throw new PolzaApiError(503, 'Polza.ai API key is not configured on the server.');
  }
  if (isPolzaKeyTemporarilyInvalid(apiKey)) {
    throw new PolzaApiError(503, 'Polza.ai API key authentication failed recently.');
  }
  return apiKey;
}

function isConfiguredGeminiApiKey(rawKey = process.env.GEMINI_API_KEY): boolean {
  const trimmed = rawKey?.trim() ?? '';
  return Boolean(
    trimmed &&
      !PLACEHOLDER_POLZA_KEYS.has(trimmed) &&
      !trimmed.startsWith('MY_') &&
      !trimmed.startsWith('YOUR_')
  );
}

function hasConfiguredAiTextProvider(): boolean {
  return (
    (isConfiguredPolzaApiKey() && !isPolzaKeyTemporarilyInvalid()) ||
    isConfiguredGeminiApiKey()
  );
}

let cachedGeminiClient: { key: string; client: GoogleGenAI } | null = null;
function getGeminiTextClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim() ?? '';
  if (!isConfiguredGeminiApiKey(apiKey)) {
    throw new PolzaApiError(503, 'Gemini API key is not configured on the server.');
  }
  if (!cachedGeminiClient || cachedGeminiClient.key !== apiKey) {
    cachedGeminiClient = {
      key: apiKey,
      client: new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      }),
    };
  }
  return cachedGeminiClient.client;
}

async function polzaFetch(pathname: string, init: RequestInit): Promise<Response> {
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

async function polzaResponseError(response: Response, operation: string): Promise<PolzaApiError> {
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
function repairWavBase64Header(base64: string): string {
  const audio = Buffer.from(base64, 'base64');
  if (audio.length < 44 || audio.toString('ascii', 0, 4) !== 'RIFF' || audio.toString('ascii', 8, 12) !== 'WAVE') {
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '100kb' }));

  let activeTtsCalls = 0;
  const ttsWaiters: Array<() => void> = [];

  async function withTtsSlot<T>(fn: () => Promise<T>): Promise<T> {
    if (activeTtsCalls >= 2) {
      await new Promise<void>((resolve) => ttsWaiters.push(resolve));
    }
    activeTtsCalls++;
    try {
      return await fn();
    } finally {
      activeTtsCalls--;
      const next = ttsWaiters.shift();
      if (next) next();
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

  app.post('/api/tts', async (req, res) => {
    const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    const slow = Boolean(req.body?.slow);
    const requestedSpeed: unknown = req.body?.speed;
    const requestedKind: unknown = req.body?.kind;

    if (!rawText || rawText.length > 300) {
      res.status(400).json({ error: 'Invalid text parameter' });
      return;
    }
    if (
      requestedSpeed !== undefined &&
      (typeof requestedSpeed !== 'number' || !Number.isFinite(requestedSpeed))
    ) {
      res.status(400).json({ error: 'Invalid speed parameter' });
      return;
    }
    if (
      requestedKind !== undefined &&
      (typeof requestedKind !== 'string' ||
        !['default', 'phoneme', 'syllable', 'word', 'sentence', 'child'].includes(requestedKind))
    ) {
      res.status(400).json({ error: 'Invalid kind parameter' });
      return;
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
      res.json({ audioBase64: cached.data, mimeType: cached.mimeType, cached: true });
      return;
    }

    if (!isConfiguredPolzaApiKey()) {
      res.status(200).json({
        audioBase64: null,
        fallback: 'browser',
        reason: 'tts_unconfigured',
      });
      return;
    }

    if (isPolzaKeyTemporarilyInvalid()) {
      res.status(200).json({
        audioBase64: null,
        fallback: 'browser',
        reason: 'tts_auth_unavailable',
      });
      return;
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
            requestBody.instructions = [TTS_INSTRUCTIONS[kind], paceInstruction].filter(Boolean).join(' ');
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
            if (err.status === 503 || err.status === 502 || err.status === 429 || err.status === 404) {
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

      res.json({ audioBase64: result.data, mimeType: result.mimeType, cached: false });
    } catch (err) {
      const status = extractErrorStatus(err);
      const isAuthFailure = status === 401 || status === 403;
      const reason = isAuthFailure
        ? 'tts_auth_unavailable'
        : status === 429
          ? 'rate_limited'
          : 'tts_unavailable';
      res.status(200).json({
        audioBase64: null,
        fallback: 'browser',
        reason,
      });
    }
  });

  function parseModelJson<T>(raw: string): T {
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

  function extractErrorStatus(err: unknown): number {
    const maybeStatus = (err as { status?: unknown })?.status;
    if (typeof maybeStatus === 'number' && maybeStatus >= 400 && maybeStatus <= 599) {
      return maybeStatus;
    }
    return 500;
  }

  function toGeminiSchema(node: Record<string, unknown>): Schema {
    const rawType = typeof node.type === 'string' ? node.type.toUpperCase() : 'OBJECT';
    const typeMap: Record<string, Type> = {
      OBJECT: Type.OBJECT,
      ARRAY: Type.ARRAY,
      STRING: Type.STRING,
      NUMBER: Type.NUMBER,
      INTEGER: Type.INTEGER,
      BOOLEAN: Type.BOOLEAN,
    };
    const out: Schema = {
      type: typeMap[rawType] ?? Type.STRING,
    };
    if (typeof node.description === 'string') {
      out.description = node.description;
    }
    if (Array.isArray(node.required)) {
      out.required = node.required.filter((item): item is string => typeof item === 'string');
    }
    if (node.properties && typeof node.properties === 'object') {
      const props: Record<string, Schema> = {};
      for (const [key, val] of Object.entries(node.properties as Record<string, Record<string, unknown>>)) {
        props[key] = toGeminiSchema(val);
      }
      out.properties = props;
    }
    if (node.items && typeof node.items === 'object') {
      out.items = toGeminiSchema(node.items as Record<string, unknown>);
    }
    return out;
  }

  async function generateJsonWithGemini<T>(params: {
    prompt: string;
    systemInstruction: string;
    responseSchema: Record<string, unknown>;
  }): Promise<T> {
    const ai = getGeminiTextClient();
    const schema = toGeminiSchema(params.responseSchema);
    const candidateModels = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'] as const;
    let lastErr: unknown;

    for (const model of candidateModels) {
      try {
        const response = await Promise.race([
          ai.models.generateContent({
            model,
            contents: params.prompt,
            config: {
              systemInstruction: params.systemInstruction,
              thinkingConfig: {
                thinkingLevel: model === 'gemini-4-hydrogen' ? ThinkingLevel.LOW : ThinkingLevel.MINIMAL,
              },
              responseMimeType: 'application/json',
              responseSchema: schema,
            },
          }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new PolzaApiError(504, `Gemini ${model} timed out.`)), 9000)
          ),
        ]);
        const rawJson = response.text;
        if (typeof rawJson !== 'string' || !rawJson.trim()) {
          throw new PolzaApiError(502, 'Empty response text from Gemini.');
        }
        return parseModelJson<T>(rawJson);
      } catch (err) {
        lastErr = err;
        const status = extractErrorStatus(err);
        if (status === 401 || status === 403 || status === 400) {
          throw new PolzaApiError(status, err instanceof Error ? err.message : 'Gemini request rejected.');
        }
      }
    }
    if (lastErr instanceof PolzaApiError) throw lastErr;
    const status = extractErrorStatus(lastErr);
    throw new PolzaApiError(status >= 400 ? status : 503, lastErr instanceof Error ? lastErr.message : 'Gemini request failed.');
  }

  async function generateJsonWithRetry<T>(params: {
    prompt: string;
    systemInstruction: string;
    responseSchema: Record<string, unknown>;
    schemaName: string;
    maxTokens: number;
  }): Promise<T> {
    if (isConfiguredPolzaApiKey() && !isPolzaKeyTemporarilyInvalid()) {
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
          if (status === 401 || status === 403) {
            markPolzaKeyInvalid();
            break;
          }
          if ((status >= 400 && status < 500) || attempt === 2) {
            break;
          }
          await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
        }
      }

      if (isConfiguredGeminiApiKey()) {
        return generateJsonWithGemini<T>(params);
      }
      throw lastErr;
    }

    if (isConfiguredGeminiApiKey()) {
      return generateJsonWithGemini<T>(params);
    }

    throw new PolzaApiError(503, 'AI text provider is not configured on the server.');
  }

  app.post('/api/ai/story', async (req, res) => {
    if (!hasConfiguredAiTextProvider()) {
      res.status(503).json({ error: 'Сервер генерации историй пока не настроен.' });
      return;
    }

    const childName =
      typeof req.body?.childName === 'string' && req.body.childName.trim()
        ? req.body.childName.trim().slice(0, 24)
        : 'Малыш';
    const unlockedWords: string[] = Array.isArray(req.body?.unlockedWords)
      ? req.body.unlockedWords.filter((w: unknown): w is string => typeof w === 'string').slice(0, 12)
      : [];
    const masteredLetters: string[] = Array.isArray(req.body?.masteredLetters)
      ? req.body.masteredLetters.filter((l: unknown): l is string => typeof l === 'string').slice(0, 20)
      : [];
    const masteredSyllables: string[] = Array.isArray(req.body?.masteredSyllables)
      ? req.body.masteredSyllables.filter((s: unknown): s is string => typeof s === 'string').slice(0, 20)
      : [];
    const theme =
      typeof req.body?.theme === 'string' ? req.body.theme.trim().slice(0, 60) : '';

    try {
      const prompt = [
        `Составь короткую добрую микроисторию для ребёнка по имени ${childName}, который учится читать по слогам с нуля (возраст 5–8 лет).`,
        unlockedWords.length > 0
          ? `Обязательно используй знакомые ребёнку слова: ${unlockedWords.join(', ')}.`
          : 'Используй самые простые 1–2-сложные русские слова (мама, дом, кот, луна, рама).',
        masteredLetters.length > 0
          ? `Освоенные буквы: ${masteredLetters.join(', ')}.`
          : '',
        masteredSyllables.length > 0
          ? `Освоенные слоги: ${masteredSyllables.join(', ')}.`
          : '',
        theme ? `Тема истории: ${theme}.` : 'Тема: уютная бытовая или природная сценка.',
        'Требования: ровно 3 или 4 коротких предложения (по 3–5 простых слов в каждом, без сложных причастий и длинных слов), 1 понятный вопрос на понимание смысла и ровно 3 коротких варианта ответа (из них ровно 1 верный).',
      ]
        .filter(Boolean)
        .join('\n');

      const parsed = await generateJsonWithRetry<{
        title?: string;
        sentences?: string[];
        comprehensionQuestion?: string;
        options?: Array<{ text?: string; isCorrect?: boolean }>;
      }>({
        prompt,
        schemaName: 'story_response',
        maxTokens: 1200,
        systemInstruction:
          'Ты опытный российский педагог-логопед и автор букваря для начинающих читателей. Пиши только на правильном, добром и простом русском языке. Выводи строго валидный JSON по схеме.',
        responseSchema: {
          type: 'object',
          additionalProperties: false,
          properties: {
            title: { type: 'string', description: 'Короткий заголовок из 2–3 слов' },
            sentences: {
              type: 'array',
              items: { type: 'string' },
              description: 'Массив из 3–4 коротких простых предложений для чтения вслух',
            },
            comprehensionQuestion: {
              type: 'string',
              description: 'Простой вопрос на понимание смысла текста',
            },
            options: {
              type: 'array',
              items: {
                type: 'object',
                additionalProperties: false,
                properties: {
                  text: { type: 'string' },
                  isCorrect: { type: 'boolean' },
                },
                required: ['text', 'isCorrect'],
              },
              description: 'Три варианта ответа, ровно один из которых верный',
            },
          },
          required: ['title', 'sentences', 'comprehensionQuestion', 'options'],
        },
      });

      if (
        !parsed.title ||
        !Array.isArray(parsed.sentences) ||
        parsed.sentences.length < 2 ||
        !parsed.comprehensionQuestion ||
        !Array.isArray(parsed.options) ||
        parsed.options.length < 2
      ) {
        res.status(502).json({ error: 'Модель вернула неполную структуру истории. Попробуйте ещё раз.' });
        return;
      }

      const normalizedOptions = parsed.options.slice(0, 3).map((opt, idx) => ({
        id: `ai_opt_${idx}_${Date.now()}`,
        text: String(opt.text ?? '').trim() || `Вариант ${idx + 1}`,
        isCorrect: Boolean(opt.isCorrect),
      }));
      if (!normalizedOptions.some((o) => o.isCorrect)) {
        normalizedOptions[0].isCorrect = true;
      }

      res.json({
        story: {
          id: `st_ai_${Date.now()}`,
          title: parsed.title.trim(),
          sentences: parsed.sentences
            .slice(0, 4)
            .map((s) => String(s).trim())
            .filter(Boolean),
          comprehensionQuestion: parsed.comprehensionQuestion.trim(),
          options: normalizedOptions,
          isAiGenerated: true,
        },
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Story generation failed';
      const rawStatus = extractErrorStatus(err);
      const isAuthFailure = rawStatus === 401 || rawStatus === 403;
      if (isAuthFailure) {
        markPolzaKeyInvalid();
      }
      const status = isAuthFailure ? 503 : rawStatus;
      console.warn('AI story unavailable:', status, message.slice(0, 260));
      res.status(status).json({
        error: isAuthFailure
          ? 'Сервис ИИ временно недоступен: проверьте учётные данные на сервере.'
          : rawStatus === 429
            ? 'Достигнут лимит запросов к ИИ. Попробуйте немного позже.'
            : 'Не удалось составить историю. Попробуйте ещё раз.',
        detail: message.slice(0, 180),
      });
    }
  });

  app.post('/api/ai/parent-insights', async (req, res) => {
    if (!hasConfiguredAiTextProvider()) {
      res.status(503).json({ error: 'Сервер ИИ-разбора пока не настроен.' });
      return;
    }

    const ctx = req.body?.context;
    if (!ctx || typeof ctx !== 'object') {
      res.status(400).json({ error: 'Отсутствуют данные прогресса для анализа.' });
      return;
    }

    try {
      const prompt = [
        `Проанализируй учебный прогресс ребёнка (${String(ctx.childName || 'Малыш')}) в приложении для обучения чтению с нуля по звуковому методу:`,
        `- Текущий уровень: ${Number(ctx.currentLevel ?? 0)} из 5`,
        `- Освоенные звуки/буквы: ${(Array.isArray(ctx.masteredLetters) ? ctx.masteredLetters : []).join(', ') || 'пока осваиваются'}`,
        `- Освоенные слоги: ${(Array.isArray(ctx.masteredSyllables) ? ctx.masteredSyllables : []).join(', ') || 'пока осваиваются'}`,
        `- Элементы, требующие внимания: ${(Array.isArray(ctx.strugglingItems) ? ctx.strugglingItems : []).join(', ') || 'нет выраженных трудностей'}`,
        `- Прочитанные самостоятельно слова: ${(Array.isArray(ctx.unlockedWords) ? ctx.unlockedWords : []).join(', ') || 'пока 0'}`,
        `- За последние 7 дней: выполнено ${Number(ctx.recent7DaysExercises ?? 0)} упражнений, из них верно с 1-й попытки: ${Number(ctx.recent7DaysCorrect ?? 0)}`,
        `- Типичные трудности: ${
          Array.isArray(ctx.errorPatterns) && ctx.errorPatterns.length > 0
            ? ctx.errorPatterns
                .map((e: { label?: string; count?: number }) => `${e.label} (${e.count})`)
                .join('; ')
            : 'ошибок не зафиксировано'
        }`,
        'Сформулируй бережную, конкретную и понятную родителю рекомендацию без осуждения ребёнка, опираясь только на приведённые данные.',
      ].join('\n');

      const parsed = await generateJsonWithRetry<{
        summary?: string;
        focusItems?: string[];
        offlineGame?: { title?: string; durationMin?: number; steps?: string[] };
      }>({
        prompt,
        schemaName: 'parent_insights_response',
        maxTokens: 1000,
        systemInstruction:
          'Ты детский логопед-методист, специалист по обучению чтению с нуля. Помни золотое правило: учим чистым звукам («м», «р»), не названиям букв («эм», «эр»). Пиши тепло, конкретно и коротко на русском языке.',
        responseSchema: {
          type: 'object',
          additionalProperties: false,
          properties: {
            summary: {
              type: 'string',
              description: '2–3 предложения с оценкой темпа, сильных сторон и текущей зоны роста',
            },
            focusItems: {
              type: 'array',
              items: { type: 'string' },
              description: '2–3 коротких практических совета для занятий дома',
            },
            offlineGame: {
              type: 'object',
              additionalProperties: false,
              properties: {
                title: { type: 'string' },
                durationMin: { type: 'number' },
                steps: {
                  type: 'array',
                  items: { type: 'string' },
                },
              },
              required: ['title', 'durationMin', 'steps'],
              description: 'Одна 5-минутная офлайн-игра без экрана на сегодня',
            },
          },
          required: ['summary', 'focusItems', 'offlineGame'],
        },
      });

      if (!parsed.summary || !Array.isArray(parsed.focusItems) || !parsed.offlineGame?.title) {
        res.status(502).json({ error: 'Не удалось сформировать структурированный разбор.' });
        return;
      }

      res.json({
        insights: {
          summary: parsed.summary.trim(),
          focusItems: parsed.focusItems.slice(0, 3).map((s) => String(s).trim()).filter(Boolean),
          offlineGame: {
            title: parsed.offlineGame.title.trim(),
            durationMin: Math.max(3, Math.min(15, Number(parsed.offlineGame.durationMin ?? 5))),
            steps: Array.isArray(parsed.offlineGame.steps)
              ? parsed.offlineGame.steps.slice(0, 4).map((s) => String(s).trim()).filter(Boolean)
              : [],
          },
        },
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Insights generation failed';
      const rawStatus = extractErrorStatus(err);
      const isAuthFailure = rawStatus === 401 || rawStatus === 403;
      if (isAuthFailure) {
        markPolzaKeyInvalid();
      }
      const status = isAuthFailure ? 503 : rawStatus;
      console.warn('AI parent insights unavailable:', status, message.slice(0, 260));
      res.status(status).json({
        error: isAuthFailure
          ? 'Сервис ИИ временно недоступен: проверьте учётные данные на сервере.'
          : rawStatus === 429
            ? 'Достигнут лимит запросов к ИИ. Попробуйте немного позже.'
            : 'Не удалось получить разбор от методиста. Попробуйте ещё раз.',
        detail: message.slice(0, 180),
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const hashedAssetsDir = `${path.join(distDir, 'assets')}${path.sep}`;
    app.use(
      express.static(distDir, {
        setHeaders(res, filePath) {
          if (filePath.startsWith(hashedAssetsDir)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else if (/\.(?:jpe?g|png|webp|mp3|wav|woff2?)$/i.test(filePath)) {
            res.setHeader('Cache-Control', 'public, max-age=604800, stale-while-revalidate=86400');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
