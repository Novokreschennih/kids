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
    return jsonResponse({ error: 'Сервер ИИ-разбора пока не настроен.' }, 503);
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, 400);
  }

  const ctx = body.context as Record<string, unknown> | undefined;
  if (!ctx || typeof ctx !== 'object') {
    return jsonResponse({ error: 'Отсутствуют данные прогресса для анализа.' }, 400);
  }

  try {
    const access = await requireAiAccess(req);
    await consumeAiQuota(access, 'insights');
  } catch (error) {
    return aiAccessErrorResponse(error);
  }

  try {
    const prompt = [
      'Проанализируй учебный прогресс ребёнка в приложении для обучения чтению с нуля по звуковому методу:',
      `- Текущий уровень: ${Number(ctx.currentLevel ?? 0)} из 5`,
      `- Освоенные звуки/буквы: ${(Array.isArray(ctx.masteredLetters) ? ctx.masteredLetters : []).join(', ') || 'пока осваиваются'}`,
      `- Освоенные слоги: ${(Array.isArray(ctx.masteredSyllables) ? ctx.masteredSyllables : []).join(', ') || 'пока осваиваются'}`,
      `- Элементы, требующие внимания: ${(Array.isArray(ctx.strugglingItems) ? ctx.strugglingItems : []).join(', ') || 'нет выраженных трудностей'}`,
      `- Прочитанные самостоятельно слова: ${(Array.isArray(ctx.unlockedWords) ? ctx.unlockedWords : []).join(', ') || 'пока 0'}`,
      `- За последние 7 дней: выполнено ${Number(ctx.recent7DaysExercises ?? 0)} упражнений, из них верно с 1-й попытки: ${Number(ctx.recent7DaysCorrect ?? 0)}`,
      `- Типичные трудности: ${
        Array.isArray(ctx.errorPatterns) && ctx.errorPatterns.length > 0
          ? ctx.errorPatterns
              .map((error: { label?: string; count?: number }) => `${error.label} (${error.count})`)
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
      return jsonResponse({ error: 'Не удалось сформировать структурированный разбор.' }, 502);
    }

    return jsonResponse({
      insights: {
        summary: parsed.summary.trim(),
        focusItems: parsed.focusItems.slice(0, 3).map((item) => String(item).trim()).filter(Boolean),
        offlineGame: {
          title: parsed.offlineGame.title.trim(),
          durationMin: Math.max(3, Math.min(15, Number(parsed.offlineGame.durationMin ?? 5))),
          steps: Array.isArray(parsed.offlineGame.steps)
            ? parsed.offlineGame.steps.slice(0, 4).map((step) => String(step).trim()).filter(Boolean)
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
    return jsonResponse(
      {
        error: isAuthFailure
          ? 'Сервис ИИ временно недоступен: проверьте учётные данные на сервере.'
          : rawStatus === 429
            ? 'Достигнут лимит запросов к ИИ. Попробуйте немного позже.'
            : 'Не удалось получить разбор от методиста. Попробуйте ещё раз.',
        detail: message.slice(0, 180),
      },
      status
    );
  }
};
