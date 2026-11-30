import 'dotenv/config';
import express from 'express';
import path from 'path';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';

const PORT = 3000;
const ttsCache = new Map<string, string>();

function createGeminiClient(apiKey: string, apiVersion?: 'v1beta') {
  return new GoogleGenAI({
    apiKey,
    ...(apiVersion ? { apiVersion } : {}),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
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

  app.post('/api/tts', async (req, res) => {
    const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    const slow = Boolean(req.body?.slow);

    if (!rawText || rawText.length > 300) {
      res.status(400).json({ error: 'Invalid text parameter' });
      return;
    }

    const cacheKey = `${slow ? 'slow' : 'norm'}:${rawText.toLowerCase()}`;
    const cached = ttsCache.get(cacheKey);
    if (cached) {
      res.json({ audioBase64: cached, mimeType: 'audio/wav', cached: true });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({ error: 'GEMINI_API_KEY is not configured on the server' });
      return;
    }

    try {
      const result = await withTtsSlot(async () => {
        const ai = new GoogleGenAI({
          apiKey,
          apiVersion: 'v1beta',
          httpOptions: {
            headers: {
              'User-Agent': 'aistudio-build',
            },
          },
        });

        let lastErr: unknown;
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            const response = await ai.models.generateContent({
              model: 'gemini-3.8-flash-lite-tts',
              contents: [
                {
                  role: 'user',
                  parts: [{ text: rawText }],
                },
              ],
              config: {
                responseModalities: ['AUDIO'],
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: { voiceName: 'Kore' },
                  },
                },
              },
            });
            const inlineData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
            if (inlineData?.data) {
              return { data: inlineData.data, mimeType: inlineData.mimeType || 'audio/wav' };
            }
            lastErr = new Error('Empty audio payload from TTS model');
          } catch (err) {
            lastErr = err;
            const msg = err instanceof Error ? err.message : '';
            if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('403')) {
              break;
            }
            if (attempt < 1) {
              await new Promise((r) => setTimeout(r, 250));
            }
          }
        }
        throw lastErr;
      });

      if (ttsCache.size >= 200) {
        const firstKey = ttsCache.keys().next().value;
        if (firstKey) ttsCache.delete(firstKey);
      }
      ttsCache.set(cacheKey, result.data);

      res.json({ audioBase64: result.data, mimeType: result.mimeType, cached: false });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'TTS generation failed';
      const status = message.includes('429') || message.includes('RESOURCE_EXHAUSTED') ? 429 : 500;
      console.error('TTS error:', status, message.slice(0, 180));
      res.status(status).json({ error: message });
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
    const maybeStatus = (err as { status?: number })?.status;
    if (typeof maybeStatus === 'number' && maybeStatus >= 400) return maybeStatus;
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) return 429;
    if (msg.includes('503') || msg.includes('UNAVAILABLE')) return 503;
    if (msg.includes('403') || msg.includes('PERMISSION_DENIED')) return 403;
    if (msg.includes('400') || msg.includes('INVALID_ARGUMENT')) return 400;
    return 500;
  }

  async function generateJsonWithRetry<T>(
    apiKey: string,
    params: {
      prompt: string;
      systemInstruction: string;
      responseSchema: Record<string, unknown>;
    }
  ): Promise<T> {
    const ai = createGeminiClient(apiKey);
    const modelSequence: Array<{ model: string; thinkingLevel: ThinkingLevel }> = [
      { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW },
      { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW },
      { model: 'gemini-3.1-flash-lite', thinkingLevel: ThinkingLevel.LOW },
    ];
    let lastErr: unknown;
    for (let attempt = 0; attempt < modelSequence.length; attempt++) {
      const { model, thinkingLevel } = modelSequence[attempt];
      try {
        const response = await ai.models.generateContent({
          model,
          contents: params.prompt,
          config: {
            systemInstruction: params.systemInstruction,
            thinkingConfig: { thinkingLevel },
            responseMimeType: 'application/json',
            responseSchema: params.responseSchema,
          },
        });
        const rawJson = response.text ?? '';
        if (!rawJson.trim()) {
          throw new Error('Empty response text from model');
        }
        return parseModelJson<T>(rawJson);
      } catch (err) {
        lastErr = err;
        const status = extractErrorStatus(err);
        if (status === 429 || status === 403 || status === 400) {
          throw err;
        }
        if (attempt < modelSequence.length - 1) {
          await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
        }
      }
    }
    throw lastErr;
  }

  app.post('/api/ai/story', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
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
      }>(apiKey, {
        prompt,
        systemInstruction:
          'Ты опытный российский педагог-логопед и автор букваря для начинающих читателей. Пиши только на правильном, добром и простом русском языке. Выводи строго валидный JSON по схеме.',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING, description: 'Короткий заголовок из 2–3 слов' },
            sentences: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Массив из 3–4 коротких простых предложений для чтения вслух',
            },
            comprehensionQuestion: {
              type: Type.STRING,
              description: 'Простой вопрос на понимание смысла текста',
            },
            options: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  text: { type: Type.STRING },
                  isCorrect: { type: Type.BOOLEAN },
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
      const status = extractErrorStatus(err);
      console.error('AI story error:', status, message.slice(0, 260));
      res.status(status).json({
        error:
          status === 429
            ? 'Достигнут лимит запросов к ИИ. Попробуйте немного позже.'
            : 'Не удалось составить историю. Попробуйте ещё раз.',
        detail: message.slice(0, 180),
      });
    }
  });

  app.post('/api/ai/parent-insights', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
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
      }>(apiKey, {
        prompt,
        systemInstruction:
          'Ты детский логопед-методист, специалист по обучению чтению с нуля. Помни золотое правило: учим чистым звукам («м», «р»), не названиям букв («эм», «эр»). Пиши тепло, конкретно и коротко на русском языке.',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: {
              type: Type.STRING,
              description: '2–3 предложения с оценкой темпа, сильных сторон и текущей зоны роста',
            },
            focusItems: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2–3 коротких практических совета для занятий дома',
            },
            offlineGame: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                durationMin: { type: Type.NUMBER },
                steps: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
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
      const status = extractErrorStatus(err);
      console.error('AI parent insights error:', status, message.slice(0, 260));
      res.status(status).json({
        error:
          status === 429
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
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
