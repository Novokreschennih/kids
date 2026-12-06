import 'dotenv/config';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, rm, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import {
  AUDITORY_TASKS,
  LEVELS,
  PHONEMES,
  SENTENCES,
  STORIES,
  SYLLABLES,
  WORDS,
} from '../src/engine/curriculum';
import {
  CHILD_GREETING_TEMPLATE,
  CHILD_LEVEL_INTRO_TEMPLATES,
  CLOSED_SYLLABLES,
  CLOZE_SENTENCES,
  ODD_ONE_OUT_TASKS,
  SOUND_DOMINO_ROUNDS,
  STORY_CLAIMS,
} from '../src/engine/lessons';
import { PRIMER_PROMPTS } from '../src/engine/primerPrompts';
import {
  PILOT_LETTER_IDS,
  pilotLetter,
  pilotTaskText,
  pilotTransitionText,
} from '../src/engine/letterPilot';

const execFileAsync = promisify(execFile);
const clipsDir = path.resolve(process.cwd(), 'public/audio/speech/clips');
const manifestPath = path.resolve(process.cwd(), 'src/utils/localSpeechManifest.ts');
const workDir = path.resolve(process.cwd(), '.speech-clips-work');

const args = process.argv.slice(2);
const forceRegenerate = args.includes('--force');
const serverUrlArgIdx = args.indexOf('--server');
const serverUrl =
  serverUrlArgIdx >= 0 ? args[serverUrlArgIdx + 1] : 'http://localhost:3000';
const providerArgIdx = args.indexOf('--provider');
const provider = providerArgIdx >= 0 ? args[providerArgIdx + 1] : 'server';
const modelArgIdx = args.indexOf('--model');
const requestedModel = modelArgIdx >= 0 ? args[modelArgIdx + 1] : undefined;
const onlyArgIdx = args.indexOf('--only');
const onlyPrefix = onlyArgIdx >= 0 ? args[onlyArgIdx + 1] : undefined;
const staticTtsModel =
  requestedModel || process.env.POLZA_TTS_MODEL || 'google/gemini-3.8-flash-tts';

if (provider !== 'server' && provider !== 'polza') {
  throw new Error('Usage: tsx scripts/generate-static-clips.ts [--provider server|polza] [--model google/gemini-3.8-flash-tts] [--only <clip-prefix>] [--server http://localhost:3000] [--force]');
}

type ClipKind = 'word' | 'sentence';

interface StaticClipSpec {
  id: string;
  text: string;
  spokenText?: string;
  normalized: string;
  kind: ClipKind;
  speed: number;
  instructions?: string;
}

// Explicit alphabet letter names prevent Gemini from reading Cyrillic letters
// as Latin lookalikes (for example «Р» as English "R").
const LETTER_NAMES: Record<string, string> = {
  А: 'а',
  Б: 'бэ',
  В: 'вэ',
  Д: 'дэ',
  И: 'и',
  К: 'ка',
  Л: 'эл',
  М: 'эм',
  Н: 'эн',
  О: 'о',
  П: 'пэ',
  Р: 'эр',
  С: 'эс',
  У: 'у',
  Ш: 'ша',
  Ы: 'ы',
};

const LEVEL3_LABELS = [
  'Мыло', 'Луна', 'Лимон', 'Мама', 'Рама', 'Молоко', 'Дом', 'Кот',
  'Солнце', 'Рыба', 'Мяч', 'Лиса', 'Нора', 'Лес', 'Зонт', 'Ком',
];

const UI_FEEDBACK_PHRASES = [
  'Разминка дня. Слушай задание.',
  'Молодец! Верно!',
  'Послушай ещё раз!',
  'Отлично обведено!',
  'Послушай слово ещё раз!',
  'Попробуй собрать слово ещё раз!',
  'Нажми на слова, чтобы проверить',
  'Привет, Миша! Давай поиграем со звуками!',
  'Привет, Малыш! Давай поиграем со звуками!',
];

const NON_SINGLE_SOUND_IDS = new Set(['ph_hard_sign', 'ph_soft_sign']);

function buildClipSpecs(): StaticClipSpec[] {
  const byNormalized = new Map<
    string,
    {
      text: string;
      spokenText?: string;
      kind: ClipKind;
      speed: number;
      prefix: string;
      instructions?: string;
      explicitId?: string;
    }
  >();

  const register = (
    rawText: string,
    kind: ClipKind,
    speed: number,
    prefix: string,
    instructions?: string,
    spokenText?: string,
    explicitId?: string
  ) => {
    const trimmed = rawText.trim();
    const normalized = trimmed.toLowerCase();
    if (!normalized) return;
    if (!byNormalized.has(normalized)) {
      byNormalized.set(normalized, {
        text: trimmed,
        spokenText,
        kind,
        speed,
        prefix,
        instructions,
        explicitId,
      });
    }
  };

  // Level 0 prompts & option audio
  for (const task of AUDITORY_TASKS) {
    register(task.promptAudio, 'sentence', 0.85, 'aud_p');
    for (const opt of task.options) {
      register(opt.audioText, 'word', 0.82, 'aud_o');
    }
  }

  // Level 1 quiz prompts & sample words
  for (const unit of PHONEMES) {
    const prompt = NON_SINGLE_SOUND_IDS.has(unit.id)
      ? `Найди букву ${unit.letter}`
      : `Найди звук ${unit.soundCue}`;
    register(prompt, 'sentence', 0.85, 'l1_q');
    register(unit.sampleWord.toLowerCase(), 'word', 0.85, 'word');
  }

  // Level 2 merge instructions: «Соедини „Р“ и „А“».
  // The UI keeps the letters, while TTS receives explicit alphabet letter names.
  for (const syllable of SYLLABLES) {
    const consonantName = LETTER_NAMES[syllable.consonant];
    const vowelName = LETTER_NAMES[syllable.vowel];
    if (!consonantName || !vowelName) {
      throw new Error(`Missing Russian letter name for syllable ${syllable.id}`);
    }
    register(
      `Соедини «${syllable.consonant}» и «${syllable.vowel}»`,
      'sentence',
      0.85,
      'syl_q',
      'Произнеси фразу как задание для ребёнка. Названия букв в кавычках произнеси так, как они называются в алфавите, а не как отдельные звуки. Говори ясно, дружелюбно и не спеша.',
      `Соедини «${consonantName}» и «${vowelName}»`
    );
  }

  // Level 3 words & visual labels
  for (const w of WORDS) {
    register(w.word.toLowerCase(), 'word', 0.85, 'word');
  }
  for (const label of LEVEL3_LABELS) {
    register(label.toLowerCase(), 'word', 0.82, 'word');
  }

  // Level 4 sentences & clickable words
  for (const sent of SENTENCES) {
    register(sent.text, 'sentence', 0.85, 'sent');
    for (const word of sent.words) {
      register(word, 'word', 0.82, 'word');
    }
  }

  // Level 5 static stories, lines, comprehension questions, options
  for (const story of STORIES) {
    register(story.sentences.join(' '), 'sentence', 0.88, 'story_full');
    for (const line of story.sentences) {
      register(line, 'sentence', 0.85, 'story_line');
    }
    register(story.comprehensionQuestion, 'sentence', 0.88, 'story_q');
    for (const opt of story.options) {
      register(opt.text, 'sentence', 0.88, 'story_opt');
    }
  }

  // Level 0 Lesson 2 odd-one-out prompts & options
  for (const odd of ODD_ONE_OUT_TASKS) {
    register(odd.promptAudio, 'sentence', 0.85, 'odd_p');
    for (const opt of odd.options) {
      register(opt.audioText, 'word', 0.82, 'odd_o');
    }
  }

  // Level 1 Lesson 2 sound domino prompts & options
  for (const round of SOUND_DOMINO_ROUNDS) {
    register(round.promptAudio, 'sentence', 0.85, 'dom_p');
    for (const opt of round.options) {
      register(opt.audioText, 'word', 0.82, 'dom_o');
    }
  }

  // Level 2 Lesson 2 reverse & closed syllables
  for (const item of CLOSED_SYLLABLES) {
    register(item.spokenText, 'word', 0.78, 'csyl');
  }

  // Level 4 Lesson 2 cloze sentences & choices
  for (const cloze of CLOZE_SENTENCES) {
    register(cloze.fullText, 'sentence', 0.85, 'cloze');
    for (const opt of cloze.options) {
      register(opt, 'word', 0.82, 'word');
    }
  }

  // Level 5 Lesson 3 truth-or-fiction claims
  for (const claim of STORY_CLAIMS) {
    register(claim.statement, 'sentence', 0.85, 'claim');
  }

  // Level 1 letter pilot: task instructions and transitions.
  // These files intentionally keep their explicit pilot_* names because the
  // app and its manifest already reference them.
  for (const [letterIndex, letterId] of PILOT_LETTER_IDS.entries()) {
    const unit = pilotLetter(letterId);
    if (!unit) throw new Error(`Missing pilot letter ${letterId}`);
    const suffix = letterId.replace(/^ph_/, '');
    const spokenLetter = `«${unit.letter.toLowerCase()}»`;

    const stageInstructions: Record<1 | 2 | 3, string> = {
      1: 'Прочитай как задание для ребёнка. Букву в кавычках назови как русскую букву, а не как английскую. Говори спокойно, дружелюбно и не спеша.',
      2: 'Прочитай как задание. Гласный звук в кавычках протяни примерно на полсекунды, плавно и непрерывно, не разбивай на отдельные звуки. Не называй букву.',
      3: 'Прочитай как задание. Букву в кавычках назови как русскую букву. Слова «Их две» произнеси чётко и мягко.',
    };
    const stageSpoken: Record<1 | 2 | 3, string> = {
      1: `Обведи букву ${spokenLetter} и найди такую же.`,
      2: `Найди слово, где живёт звук ${spokenLetter}.`,
      3: `Найди все буквы ${spokenLetter}. Их две.`,
    };
    for (const stage of [1, 2, 3] as const) {
      register(
        pilotTaskText(unit, stage),
        'sentence',
        0.82,
        'pilot',
        stageInstructions[stage],
        stageSpoken[stage],
        `pilot_${suffix}_${stage}`
      );
    }

    const transitionText = pilotTransitionText(unit, letterIndex);
    const transitionSpoken =
      letterIndex === 0
        ? `Начинаем с буквы ${spokenLetter}.`
        : `Молодец! Теперь буква ${spokenLetter}.`;
    register(
      transitionText,
      'sentence',
      0.82,
      'pilot',
      'Скажи тепло и подбадривающе, не спеша. Букву в кавычках назови как русскую букву.',
      transitionSpoken,
      `pilot_${suffix}_next`
    );
  }

  // Journey map level intros
  for (const lvl of LEVELS) {
    register(`Уровень ${lvl.id}. ${lvl.title}. ${lvl.goal}`, 'sentence', 0.9, `lvl_${lvl.id}`);
  }

  // Common UI feedback & default greetings
  for (const phrase of UI_FEEDBACK_PHRASES) {
    register(phrase, 'sentence', 0.9, 'ui');
  }

  // Fixed parts of personalized intros. Only the child's name needs runtime TTS.
  register(CHILD_GREETING_TEMPLATE, 'sentence', 0.9, 'greet');
  for (const template of Object.values(CHILD_LEVEL_INTRO_TEMPLATES)) {
    register(template, 'sentence', 0.9, 'intro');
  }

  // Standard primer instructions. Each one is a bundled Aoede clip.
  for (const prompt of Object.values(PRIMER_PROMPTS)) {
    register(prompt, 'sentence', 0.9, 'prompt');
  }

  const specs: StaticClipSpec[] = [];
  for (const [normalized, item] of byNormalized.entries()) {
    const hash = createHash('sha1').update(normalized).digest('hex').slice(0, 10);
    specs.push({
      id: item.explicitId ?? `${item.prefix}_${hash}`,
      text: item.text,
      spokenText: item.spokenText,
      normalized,
      kind: item.kind,
      speed: item.speed,
      instructions: item.instructions,
    });
  }
  return specs.sort((a, b) => a.id.localeCompare(b.id));
}

async function fetchTtsWavViaServer(spec: StaticClipSpec): Promise<Buffer> {
  const res = await fetch(`${serverUrl}/api/tts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text: spec.spokenText ?? spec.text,
      speed: spec.speed,
      kind: spec.kind,
    }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Server TTS ${res.status} for "${spec.text}": ${body.slice(0, 200)}`);
  }
  const json = (await res.json()) as { audioBase64?: string };
  if (!json.audioBase64) {
    throw new Error(`Empty audioBase64 for "${spec.text}"`);
  }
  return Buffer.from(json.audioBase64, 'base64');
}

async function fetchTtsWavDirectPolza(spec: StaticClipSpec): Promise<Buffer> {
  const apiKey = process.env.POLZA_AI_API_KEY;
  if (!apiKey) {
    throw new Error('POLZA_AI_API_KEY is not set');
  }
  const model = staticTtsModel;
  const isGemini = model.toLowerCase().includes('gemini');
  const voice = isGemini ? 'Aoede' : (process.env.POLZA_TTS_VOICE || 'alloy');
  const body: Record<string, unknown> = {
    model,
    input: spec.spokenText ?? spec.text,
    voice,
    response_format: 'wav',
  };
  if (spec.instructions) {
    body.instructions = spec.instructions;
  } else if (isGemini) {
    body.instructions =
      spec.kind === 'word'
        ? 'Произнеси слово медленно, естественно и отчётливо.'
        : 'Прочитай фразу выразительно, ясно и дружелюбно.';
  }
  if (!isGemini) {
    body.speed = spec.speed;
  }

  const res = await fetch('https://polza.ai/api/v1/audio/speech', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Polza ${res.status} for "${spec.text}": ${errText.slice(0, 200)}`);
  }
  const json = (await res.json()) as { audio?: string };
  if (!json.audio) {
    throw new Error(`Empty Polza audio for "${spec.text}"`);
  }
  return Buffer.from(json.audio, 'base64');
}

async function normalizeToMp3(spec: StaticClipSpec, wavBuffer: Buffer, destPath: string): Promise<void> {
  const rawPath = path.join(workDir, `${spec.id}.wav`);
  const tmpMp3Path = path.join(workDir, `${spec.id}.mp3`);
  await writeFile(rawPath, wavBuffer);

  try {
    await execFileAsync('ffmpeg', [
      '-y',
      '-hide_banner',
      '-loglevel',
      'error',
      '-i',
      rawPath,
      '-af',
      'silenceremove=start_periods=1:start_duration=0:start_threshold=-48dB:start_silence=0.06,areverse,silenceremove=start_periods=1:start_duration=0:start_threshold=-48dB:start_silence=0.08,areverse,loudnorm=I=-18:TP=-2:LRA=7,apad=pad_dur=0.05',
      '-ar',
      '24000',
      '-ac',
      '1',
      '-c:a',
      'libmp3lame',
      '-b:a',
      '64k',
      tmpMp3Path,
    ]);

    const { stdout } = await execFileAsync('ffprobe', [
      '-v',
      'error',
      '-show_entries',
      'format=duration',
      '-of',
      'default=noprint_wrappers=1:nokey=1',
      tmpMp3Path,
    ]);
    const duration = Number(stdout.trim());
    const maxDuration = spec.kind === 'sentence' ? 15 : 6;
    if (!Number.isFinite(duration) || duration < 0.3 || duration > maxDuration) {
      throw new Error(
        `Suspicious clip duration for "${spec.text}": ${duration.toFixed(2)}s (max ${maxDuration}s)`
      );
    }

    await writeFile(destPath, await readFile(tmpMp3Path));
  } finally {
    await Promise.all([
      unlink(rawPath).catch(() => {}),
      unlink(tmpMp3Path).catch(() => {}),
    ]);
  }
}

async function generateWithRetry(spec: StaticClipSpec, destPath: string): Promise<void> {
  let lastErr: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const wavBuffer =
        provider === 'server'
          ? await fetchTtsWavViaServer(spec)
          : await fetchTtsWavDirectPolza(spec);
      await normalizeToMp3(spec, wavBuffer, destPath);
      return;
    } catch (err) {
      lastErr = err;
      await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
    }
  }
  throw lastErr;
}

async function writeManifest(specs: StaticClipSpec[]): Promise<void> {
  const entries = specs
    .map((s) => `  ${JSON.stringify(s.normalized)}: ${JSON.stringify(`/audio/speech/clips/${s.id}.mp3`)},`)
    .join('\n');

  const content = `// Auto-generated by scripts/generate-static-clips.ts. Do not edit manually.
export const LOCAL_PHRASE_CLIPS: Record<string, string> = {
${entries}
};
`;
  await writeFile(manifestPath, content, 'utf8');
}

const allSpecs = buildClipSpecs();
const specs = onlyPrefix ? allSpecs.filter((spec) => spec.id.startsWith(onlyPrefix)) : allSpecs;
if (onlyPrefix && specs.length === 0) {
  throw new Error(`No clips matched --only ${onlyPrefix}`);
}
console.log(
  `Static clips: ${allSpecs.length}${onlyPrefix ? `, only ${specs.length} with prefix ${onlyPrefix}` : ''}, provider: ${provider}${provider === 'polza' ? `, model: ${staticTtsModel}` : ''}`
);
await mkdir(clipsDir, { recursive: true });
await mkdir(workDir, { recursive: true });

try {
  let completed = 0;
  let skipped = 0;
  const queue = [...specs];

  const worker = async () => {
    while (queue.length > 0) {
      const spec = queue.shift();
      if (!spec) break;
      const destPath = path.join(clipsDir, `${spec.id}.mp3`);
      if (!forceRegenerate && existsSync(destPath)) {
        skipped++;
        completed++;
        continue;
      }
      await generateWithRetry(spec, destPath);
      completed++;
      const spoken = spec.spokenText && spec.spokenText !== spec.text ? ` (spoken: "${spec.spokenText}")` : '';
      console.log(`[${completed}/${specs.length}] ${spec.id}.mp3 <- "${spec.text}"${spoken}`);
    }
  };

  // Match server.ts concurrency limit of 2 TTS slots
  await Promise.all([worker(), worker()]);
  await writeManifest(allSpecs);
  console.log(`Done: ${allSpecs.length} clips in manifest (${skipped} reused, ${specs.length - skipped} generated).`);
} finally {
  await rm(workDir, { recursive: true, force: true });
}
