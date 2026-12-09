import {
  aiAccessErrorResponse,
  consumeAiQuota,
  requireAiAccess,
} from '../lib/access';
import {
  extractErrorStatus,
  generateJsonWithRetry,
  hasConfiguredAiTextProvider,
  jsonResponse,
  markPolzaKeyInvalid,
} from '../lib/polza';

export default async (req: Request): Promise<Response> => {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  if (!hasConfiguredAiTextProvider()) {
    return jsonResponse({ error: 'Сервер генерации историй пока не настроен.' }, 503);
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, 400);
  }

  const unlockedWords: string[] = Array.isArray(body.unlockedWords)
    ? body.unlockedWords.filter((w): w is string => typeof w === 'string').slice(0, 12)
    : [];
  const masteredLetters: string[] = Array.isArray(body.masteredLetters)
    ? body.masteredLetters.filter((l): l is string => typeof l === 'string').slice(0, 20)
    : [];
  const masteredSyllables: string[] = Array.isArray(body.masteredSyllables)
    ? body.masteredSyllables.filter((s): s is string => typeof s === 'string').slice(0, 20)
    : [];
  const theme = typeof body.theme === 'string' ? body.theme.trim().slice(0, 60) : '';

  try {
    const access = await requireAiAccess(req);
    await consumeAiQuota(access, 'story');
  } catch (error) {
    return aiAccessErrorResponse(error);
  }

  try {
    const prompt = [
      'Составь короткую добрую микроисторию для ребёнка, который учится читать по слогам с нуля (возраст 5–8 лет).',
      unlockedWords.length > 0
        ? `Обязательно используй знакомые ребёнку слова: ${unlockedWords.join(', ')}.`
        : 'Используй самые простые 1–2-сложные русские слова (мама, дом, кот, луна, рама).',
      masteredLetters.length > 0 ? `Освоенные буквы: ${masteredLetters.join(', ')}.` : '',
      masteredSyllables.length > 0 ? `Освоенные слоги: ${masteredSyllables.join(', ')}.` : '',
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
      return jsonResponse(
        { error: 'Модель вернула неполную структуру истории. Попробуйте ещё раз.' },
        502
      );
    }

    const normalizedOptions = parsed.options.slice(0, 3).map((opt, idx) => ({
      id: `ai_opt_${idx}_${Date.now()}`,
      text: String(opt.text ?? '').trim() || `Вариант ${idx + 1}`,
      isCorrect: Boolean(opt.isCorrect),
    }));
    if (!normalizedOptions.some((option) => option.isCorrect)) {
      normalizedOptions[0].isCorrect = true;
    }

    return jsonResponse({
      story: {
        id: `st_ai_${Date.now()}`,
        title: parsed.title.trim(),
        sentences: parsed.sentences
          .slice(0, 4)
          .map((sentence) => String(sentence).trim())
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
    return jsonResponse(
      {
        error: isAuthFailure
          ? 'Сервис ИИ временно недоступен: проверьте учётные данные на сервере.'
          : rawStatus === 429
            ? 'Достигнут лимит запросов к ИИ. Попробуйте немного позже.'
            : 'Не удалось составить историю. Попробуйте ещё раз.',
        detail: message.slice(0, 180),
      },
      status
    );
  }
};
