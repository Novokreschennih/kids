import 'dotenv/config';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, readFile, rm, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { GoogleGenAI, Modality, ThinkingLevel, type LiveServerMessage } from '@google/genai';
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
import { CONCEPTS } from '../src/engine/concepts';
import {
  ADVENTURE_CHAPTERS,
  ADVENTURE_LEVELS,
  getAdventureChapterCompleteText,
  getAdventureChapterStoryText,
  getAdventureStoryIntroText,
  resolveAdventureSpeechSequence,
} from '../src/engine/adventure';
import { getLetterIntro, type LetterIntroContent } from '../src/engine/letterIntros';
import { getGladeMission } from '../src/engine/gladeMissions';
import { getLocalSpeechClipPath } from '../src/utils/speech';
import { LOCAL_PHRASE_CLIPS } from '../src/utils/localSpeechManifest';
import { PRAISE_PHRASES } from '../src/utils/praise';
import { buildPilotLessonContent, PILOT_LESSON_COUNT } from '../src/engine/primerCourse';
import { EXTRA_WORD_BANK } from '../src/engine/wordBank';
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
const defaultStyleOnly = args.includes('--default-style-only');
const serverUrlArgIdx = args.indexOf('--server');
const serverUrl =
  serverUrlArgIdx >= 0 ? args[serverUrlArgIdx + 1] : 'http://localhost:3000';
const providerArgIdx = args.indexOf('--provider');
const provider = providerArgIdx >= 0 ? args[providerArgIdx + 1] : 'server';
const modelArgIdx = args.indexOf('--model');
const requestedModel = modelArgIdx >= 0 ? args[modelArgIdx + 1] : undefined;
const onlyArgIdx = args.indexOf('--only');
const onlyPrefix = onlyArgIdx >= 0 ? args[onlyArgIdx + 1] : undefined;
const excludeFileArgIdx = args.indexOf('--exclude-ids-file');
const excludeIdsFile = excludeFileArgIdx >= 0 ? args[excludeFileArgIdx + 1] : undefined;
const excludeIds = new Set<string>();
if (excludeIdsFile) {
  for (const line of readFileSync(excludeIdsFile, 'utf8').split(/\r?\n/)) {
    const id = line.trim().replace(/\.mp3$/i, '');
    if (id) excludeIds.add(id);
  }
}
const staticTtsModel =
  requestedModel ||
  (provider === 'gemini'
    ? 'gemini-3.8-flash-lite-tts'
    : provider === 'gemini-live'
      ? 'gemini-4-live'
      : process.env.POLZA_TTS_MODEL || 'google/gemini-3.8-flash-tts');

if (provider !== 'server' && provider !== 'polza' && provider !== 'gemini' && provider !== 'gemini-live') {
  throw new Error('Usage: tsx scripts/generate-static-clips.ts [--provider server|polza|gemini|gemini-live] [--model gemini-3.8-flash-lite-tts] [--only <clip-prefix>] [--exclude-ids-file <path>] [--default-style-only] [--server http://localhost:3000] [--force]');
}

let geminiTtsClient: GoogleGenAI | null = null;
function getGeminiTtsClient(): GoogleGenAI {
  if (!geminiTtsClient) {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY is not set');
    }
    geminiTtsClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return geminiTtsClient;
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
  /** true, если клип не имел явной стилевой инструкции и должен быть переозвучен тёплым стилем. */
  defaultStyle?: boolean;
}

/** Единый тёплый голос для всех новых и переозвученных клипов. */
const WARM_VOICE_BASE =
  'Ты — добрая сказочная воспитательница для ребёнка 5 лет. Говори по-русски тепло, ласково, с улыбкой в голосе, живо и выразительно, не спеша и без лишних слов.';
const WARM_WORD_INSTRUCTIONS = `${WARM_VOICE_BASE} Произнеси слово медленно, чётко и нежно, без дополнительных слов и пояснений.`;
const WARM_SENTENCE_INSTRUCTIONS = `${WARM_VOICE_BASE} Прочитай фразу как доброе сказочное задание для ребёнка: с интересом, выразительно и дружелюбно.`;
const WARM_UI_INSTRUCTIONS = `${WARM_VOICE_BASE} Произнеси фразу радостно, игриво и восторженно, как будто весело подпрыгиваешь от радости вместе с ребёнком: с озорной улыбкой в голосе, яркой живой интонацией и лёгким смехом, не спеша и без лишних слов.`;
const WARM_PLAYFUL_PRAISE_INSTRUCTIONS = `${WARM_VOICE_BASE} Это похвала для ребёнка: скажи её восторженно, игриво и радостно, с озорной улыбкой в голосе и весёлым азартом, как будто мы вместе отмечаем маленькую победу.`;
const WARM_ENCOURAGE_INSTRUCTIONS = `${WARM_VOICE_BASE} Скажи мягко, с теплом и игривой поддержкой, как добрая сказочная воспитательница: подбодри ребёнка, улыбайся голосом, без строгости и нотаций.`;

function warmDefaultInstructions(kind: ClipKind, prefix: string, text = ''): string {
  if (kind === 'word') return WARM_WORD_INSTRUCTIONS;
  const lower = text.trim().toLowerCase();
  if (/^(попробуй|не переживай|ничего страшного)/.test(lower)) {
    return WARM_ENCOURAGE_INSTRUCTIONS;
  }
  if (/^(молодец|отлично|верно|точно|ура|здорово|как здорово|супер|правильно|чудесно|как хорошо|прекрасно|классно)/.test(lower)) {
    return WARM_PLAYFUL_PRAISE_INSTRUCTIONS;
  }
  if (prefix === 'ui' || prefix.startsWith('ui_')) {
    return WARM_UI_INSTRUCTIONS;
  }
  return WARM_SENTENCE_INSTRUCTIONS;
}

const LONG_VOWEL_SOUND: Record<string, string> = {  а: 'а',
  е: 'э',
  ё: 'о',
  и: 'и',
  о: 'о',
  у: 'у',
  ы: 'ы',
  э: 'э',
  ю: 'у',
  я: 'а',
};

/** Протяжные гласные в вопросах: «ооо», «ааа», «ыыы» и т.д. должны звучать одним долгим звуком. */
function autoWarmInstructionsForText(text: string): string | null {
  const match = text.match(/([аеёиоуыэюя])\1{2,}/i);
  if (!match) return null;
  const shown = match[0];
  const sound = LONG_VOWEL_SOUND[match[1].toLowerCase()] ?? match[1].toLowerCase();
  return `${WARM_SENTENCE_INSTRUCTIONS} Звук в кавычках «${shown}» произнеси одним долгим, плавным и напевным гласным [${sound}] — тяни его примерно секунду, не разделяй на короткие отдельные «${sound}» и не называй букву.`;
}

function letterIntroSpeechInstructions(intro: LetterIntroContent): string {
  const base = WARM_SENTENCE_INSTRUCTIONS;
  if (intro.kind === 'letter') {
    if (intro.letterKind === 'vowel' && intro.soundCue) {
      return `${base} Это знакомство с буквой для ребёнка. Звук «${intro.soundCue}» произнеси как один плавный протяжный гласный звук, напевно, не называя букву.`;
    }
    if (intro.letterKind === 'consonant' && intro.soundCue) {
      return `${base} Это знакомство с буквой для ребёнка. Звук «${intro.soundCue}» произнеси как чистый звук, коротко или плавно по его характеру, без названия буквы и без лишних гласных.`;
    }
    return `${base} Это знакомство с буквой-знаком для ребёнка. Говори мягко и ясно.`;
  }
  return `${base} Это короткое вступление к поляне для ребёнка.`;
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
  'Послушай и поймай нужный слог!',
  'Выбери мир, в котором будем играть.',
];

const PRIMER_SPOKEN_OVERRIDES: Record<string, { spokenText: string; instructions?: string }> = {
  'хлопаем слоги в слове ли‑мон. сколько слогов в слове ли‑мон?': {
    spokenText: 'Хлопаем слоги в слове ли-мон. Сколько слогов в слове лимон?',
  },
  'сколько слогов в слове ли‑мон?': {
    spokenText: 'Сколько слогов в слове лимон?',
  },
  'подбери рифму к слову «дом»': {
    spokenText: 'Подбери рифму к слову «дом».',
  },
  'мама и мыло': {
    spokenText: 'Мама и мыло.',
    instructions: 'Произнеси фразу спокойно, тепло и чётко, без растягивания звуков: «Мама и мыло».',
  },
  'какое слово оканчивается на звук «т»?': {
    spokenText: 'Какое слово оканчивается на звук «т»?',
    instructions: 'Прочитай вопрос тепло и ясно. Звук «т» в кавычках произнеси как чистый короткий согласный звук, без «тэ».',
  },
  'обведи букву а и найди её среди похожих букв': {
    spokenText: 'Обведи букву «а» и найди её среди похожих букв.',
  },
  'поём гласный звук «а». какую букву мы поём «ааа»?': {
    spokenText: 'Поём гласный звук «а». Какую букву мы поём «ааа»?',
  },
  'а': {
    spokenText: 'а',
    instructions: 'Произнеси русскую гласную букву «а» ясно, тепло и певуче, без дополнительных слов.',
  },
  'а — а — а': {
    spokenText: 'А... а... а.',
    instructions: 'Спой русскую гласную «а» три раза подряд плавно и с короткими паузами. Не читай тире.',
  },
  'что начинается с буквы а и растёт полосатым и сладким?': {
    spokenText: 'Что начинается с буквы «а» и растёт полосатым и сладким?',
  },
  'найди букву а': {
    spokenText: 'Найди букву «а».',
  },
  'обведи круглую букву о и найди её': {
    spokenText: 'Обведи круглую букву «о» и найди её.',
  },
  'читаем переклички гласных а и о. где написано «оа»?': {
    spokenText: 'Читаем переклички гласных «а» и «о». Где написано «оа»?',
  },
  'где написано «оа»?': {
    spokenText: 'Где написано «оа»?',
    instructions: 'Прочитай вопрос дружелюбно по-русски. Сочетание «оа» произнеси плавно как два русских гласных звука.',
  },
  'о': {
    spokenText: 'о',
    instructions: 'Произнеси русскую гласную букву «о» ясно, тепло и певуче, без дополнительных слов.',
  },
  'ао': {
    spokenText: 'а-о',
    instructions: 'Произнеси плавно два русских гласных звука «а» и «о» слитно в одном упражнении, без английского акцента.',
  },
  'оа': {
    spokenText: 'о-а',
    instructions: 'Произнеси плавно два русских гласных звука «о» и «а» слитно в одном упражнении, без английского акцента.',
  },
  'прочитай звуковую цепочку вслух. округляй губы колечком, когда читаешь о': {
    spokenText: 'Прочитай звуковую цепочку вслух. Округляй губы колечком, когда читаешь «о».',
  },
  'а — о — ао — оа': {
    spokenText: 'А, о, а-о, о-а.',
    instructions: 'Прочитай плавно и с короткими паузами русские гласные и пары гласных: а, о, а-о, о-а. Не читай тире.',
  },
  'обведи букву у и найди её': {
    spokenText: 'Обведи букву «у» и найди её.',
  },
  'соединяем первые слова ау и уа. что кричат, когда потерялись в лесу?': {
    spokenText: 'Соединяем первые слова «ау» и «уа». Что кричат, когда потерялись в лесу?',
  },
  'ау': {
    spokenText: 'ау',
    instructions: 'Произнеси по-русски слитно и певуче «ау», как перекличку в лесу.',
  },
  'уа': {
    spokenText: 'уа',
    instructions: 'Произнеси по-русски плавно и отчётливо два гласных звука «у-а».',
  },
  'оу': {
    spokenText: 'о-у',
    instructions: 'Произнеси по-русски плавно два гласных звука «о» и «у», не как английское слово.',
  },
  'прочитай первое восклицание. протяни а и сразу перейди к у': {
    spokenText: 'Прочитай первое восклицание. Протяни «а» и сразу перейди к «у».',
  },
  'ау!': {
    spokenText: 'Ау!',
    instructions: 'Произнеси тепло и выразительно по-русски слово «Ау!», плавно переходя от «а» к «у».',
  },
  'обведи букву и и найди её': {
    spokenText: 'Обведи букву «и» и найди её.',
  },
  'сочетания с буквой и. как кричит ослик в сказке?': {
    spokenText: 'Сочетания с буквой «и». Как кричит ослик в сказке?',
  },
  'иа': {
    spokenText: 'иа',
    instructions: 'Произнеси по-русски плавно и весело «и-а», как в сказке про ослика.',
  },
  'аи': {
    spokenText: 'а-и',
    instructions: 'Произнеси плавно два русских гласных звука «а» и «и» слитно.',
  },
  'уи': {
    spokenText: 'у-и',
    instructions: 'Произнеси плавно два русских гласных звука «у» и «и» слитно.',
  },
  'ау! иа!': {
    spokenText: 'Ау! Иа!',
    instructions: 'Прочитай по-русски выразительно с паузой: «Ау! Иа!».',
  },
  'обведи букву ы и отличи её от и и ь': {
    spokenText: 'Обведи букву «ы» и отличи её от «и» и мягкого знака.',
  },
  'слушаем и читаем глубокий звук «ы». какая буква никогда не стоит в начале обычных русских слов?': {
    spokenText: 'Слушаем и читаем глубокий звук «ы». Какая буква никогда не стоит в начале обычных русских слов?',
  },
  'в каком слове слышно «ыыы»?': {
    spokenText: 'В каком слове слышно «ы-ы-ы»?',
    instructions: 'Прочитай вопрос ясно и тепло по-русски. Глубокий гласный звук «ы-ы-ы» протяни чётко и отчётливо, чтобы его невозможно было спутать с другой буквой.',
  },
  'аы': {
    spokenText: 'а-ы',
    instructions: 'Произнеси плавно два русских гласных звука «а» и «ы».',
  },
  'оы': {
    spokenText: 'о... ы',
    instructions: 'Произнеси сначала русский гласный звук «о», затем отчётливо и глубоко русский гласный звук «ы».',
  },
  'уы': {
    spokenText: 'у... ы',
    instructions: 'Произнеси сначала русский гласный звук «у», затем отчётливо и глубоко русский гласный звук «ы» (не путай с «и»).',
  },
  'а — о — у — и — ы': {
    spokenText: 'А, о, у, и, ы.',
    instructions: 'Пропой пять русских гласных подряд с небольшими паузами: а, о, у, и, ы. Не читай тире.',
  },
  'выбери букву ы': {
    spokenText: 'Выбери букву «ы».',
  },
  'обведи букву э и отличи её от о и с': {
    spokenText: 'Обведи букву «э» и отличи её от «о» и «эс».',
  },
  'сочетания с буквой э. найди букву э в этом списке': {
    spokenText: 'Сочетания с буквой «э». Найди букву «э» в этом списке.',
  },
  'найди букву э в этом списке': {
    spokenText: 'Найди букву «э» в этом списке.',
  },
  'эа': {
    spokenText: 'э-а',
    instructions: 'Произнеси плавно два русских гласных звука «э» и «а».',
  },
  'эо': {
    spokenText: 'э-о',
    instructions: 'Произнеси плавно два русских гласных звука «э» и «о».',
  },
  'эу': {
    spokenText: 'э-у',
    instructions: 'Произнеси плавно два русских гласных звука «э» и «у».',
  },
  'а — о — у — и — ы — э': {
    spokenText: 'А, о, у, и, ы, э.',
    instructions: 'Пропой шесть русских гласных подряд с небольшими паузами: а, о, у, и, ы, э. Не читай тире.',
  },
  'что отзывается в лесу или в горах на наше «ау!»?': {
    spokenText: 'Что отзывается в лесу или в горах на наше «ау»?',
  },
  'выбери букву, которая открывает слово «эхо»': {
    spokenText: 'Выбери букву, которая открывает слово «эхо».',
  },
  'обведи букву м и запомни чистый звук «ммм» (без «эм»)': {
    spokenText: 'Обведи букву «эм» и запомни чистый звук «ммм», без «эм».',
  },
  'первые слоги-слияния с буквой м. какой слог получается, если соединить «м» и «а»?': {
    spokenText: 'Первые слоги-слияния с буквой «эм». Какой слог получается, если соединить «ммм» и «а»?',
  },
  'какой слог получается, если соединить «м» и «а»?': {
    spokenText: 'Какой слог получается, если соединить «ммм» и «а»?',
  },
  'ми': {
    spokenText: 'ми',
    instructions: 'Произнеси один мягкий русский слог «ми» слитно и чётко.',
  },
  'прочитай первое настоящее предложение!. сначала прочитай «ау», а потом соедини «ма‑ма»': {
    spokenText: 'Прочитай первое настоящее предложение! Сначала прочитай «ау», а потом соедини «ма-ма».',
  },
  'ау, мама!': {
    spokenText: 'Ау, мама!',
  },
  'кого зовут в предложении «ау, мама!»?': {
    spokenText: 'Кого зовут в предложении «ау, мама»?',
  },
  'выбери слово, составленное из двух одинаковых слогов ма': {
    spokenText: 'Выбери слово, составленное из двух одинаковых слогов «ма».',
  },
};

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
      hasExplicitStyle: boolean;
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
      const explicitStyle = Boolean(instructions);
      const finalInstructions = instructions ?? autoWarmInstructionsForText(trimmed) ?? undefined;
      byNormalized.set(normalized, {
        text: trimmed,
        spokenText,
        kind,
        speed,
        prefix,
        instructions: finalInstructions,
        explicitId,
        hasExplicitStyle: explicitStyle,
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

  // Level 2 Lesson 2 reverse & closed syllables + audio hints
  for (const item of CLOSED_SYLLABLES) {
    register(item.spokenText, 'word', 0.78, 'csyl');
    register(item.hint, 'sentence', 0.88, 'csyl_h');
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

  // Short methodological concepts for child hints and the parent mini-dictionary.
  for (const concept of Object.values(CONCEPTS)) {
    register(
      concept.childText,
      'sentence',
      0.88,
      'concept',
      'Объясни коротко и тепло ребёнку 5–6 лет. Говори не спеша, без дополнительных слов.'
    );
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

  // Primer Course playable lessons (1..8): all prompts, words, vowel pairs, syllables, sentences
  const phonemeValues = new Set(
    PHONEMES.flatMap((u) => [u.letter.toLowerCase(), u.soundCue.toLowerCase()])
  );
  const syllableValues = new Set([
    ...SYLLABLES.flatMap((s) => [s.syllable.toLowerCase(), s.mergeCue.toLowerCase()]),
    'ло',
    'до',
    'мон',
  ]);
  const registerPrimer = (rawText: string, kind: ClipKind, speed: number, prefix: string) => {
    const normalized = rawText.trim().toLowerCase();
    const override = PRIMER_SPOKEN_OVERRIDES[normalized];
    register(rawText, kind, speed, prefix, override?.instructions, override?.spokenText);
  };

  for (let lessonNum = 1; lessonNum <= PILOT_LESSON_COUNT; lessonNum++) {
    const pilot = buildPilotLessonContent(lessonNum);
    if (!pilot) continue;

    registerPrimer(pilot.warmup.questionText, 'sentence', 0.88, 'pr_q');
    for (const opt of pilot.warmup.options) {
      registerPrimer(opt.audioText, 'word', 0.85, 'word');
    }

    registerPrimer(pilot.letterStep.instructionText, 'sentence', 0.88, 'pr_q');
    if (pilot.letterStep.letterChoiceMedia) {
      for (const opt of pilot.letterStep.letterChoiceMedia) {
        registerPrimer(opt.audioText, 'word', 0.85, 'word');
      }
    }

    registerPrimer(`${pilot.syllableStep.title}. ${pilot.syllableStep.quizPrompt}`, 'sentence', 0.88, 'pr_q');
    registerPrimer(pilot.syllableStep.quizPrompt, 'sentence', 0.88, 'pr_q');
    for (const card of pilot.syllableStep.cards) {
      const norm = card.spokenText.trim().toLowerCase();
      if (!phonemeValues.has(norm) && !syllableValues.has(norm)) {
        registerPrimer(card.spokenText, 'word', 0.82, 'pr_syl');
      }
    }

    registerPrimer(pilot.wordStep.title, 'sentence', 0.88, 'pr_q');
    for (const w of pilot.wordStep.displayWords) {
      registerPrimer(w.toLowerCase(), 'word', 0.85, 'word');
    }
    for (const opt of pilot.wordStep.options) {
      registerPrimer(opt.audioText, 'word', 0.85, 'word');
    }

    registerPrimer(`${pilot.sentenceStep.title}. ${pilot.sentenceStep.hint}`, 'sentence', 0.88, 'pr_q');
    registerPrimer(pilot.sentenceStep.text, 'sentence', 0.85, 'pr_s');

    registerPrimer(pilot.comprehensionStep.question, 'sentence', 0.88, 'pr_q');
    for (const opt of pilot.comprehensionStep.options) {
      registerPrimer(opt.text.toLowerCase(), 'word', 0.85, 'word');
    }

    registerPrimer(pilot.reviewStep.challengeQuestion, 'sentence', 0.88, 'pr_q');
    for (const item of pilot.reviewStep.items) {
      const norm = item.trim().toLowerCase();
      if (!phonemeValues.has(norm) && !syllableValues.has(norm)) {
        registerPrimer(item.toLowerCase(), 'word', 0.84, 'pr_syl');
      }
    }
    if (pilot.reviewStep.choiceMedia) {
      for (const opt of pilot.reviewStep.choiceMedia) {
        registerPrimer(opt.audioText, 'word', 0.85, 'word');
      }
    }

    // Раунды уроков: слова и предложения дополнительных заданий.
    for (const step of pilot.steps) {
      for (const round of step.rounds) {
        if (round.kind === 'picture-choice') {
          for (const opt of round.options) {
            registerPrimer(opt.audioText, 'word', 0.85, 'word');
          }
          if (round.context) {
            registerPrimer(round.context, 'sentence', 0.86, 'pr_s');
          }
        } else if (round.kind === 'word-picture') {
          registerPrimer(round.word.toLowerCase(), 'word', 0.85, 'word');
          for (const opt of round.options) {
            registerPrimer(opt.audioText, 'word', 0.85, 'word');
          }
        } else if (round.kind === 'sentence-read') {
          registerPrimer(round.text, 'sentence', 0.85, 'pr_s');
        } else if (round.kind === 'syllable') {
          for (const card of round.cards) {
            const norm = card.spokenText.trim().toLowerCase();
            if (!phonemeValues.has(norm) && !syllableValues.has(norm)) {
              registerPrimer(card.spokenText, 'word', 0.82, 'pr_syl');
            }
          }
        }
      }
    }
  }

  // Тематический словарь новых слов для Букваря и игровых заданий.
  for (const entry of EXTRA_WORD_BANK) {
    registerPrimer(entry.word, 'word', 0.85, 'word');
  }

  // Чередующиеся короткие похвалы для игровых экранов.
  for (const phrase of PRAISE_PHRASES) {
    register(phrase, 'sentence', 0.9, 'praise');
  }

  // Недостающие клипы для ворот «Тропы Умки» (новые буквы, слова и вопросы).
  const hasResolvableClip = (text: string, role: 'prompt' | 'option'): boolean => {
    const seq = resolveAdventureSpeechSequence(text, role, (value, kind) =>
      getLocalSpeechClipPath(value, kind)
    );
    return Boolean(seq && seq.length > 0 && seq.every((clip) => existsSync(path.resolve('public', `.${clip}`))));
  };
  const registerAdventureText = (text: string, role: 'prompt' | 'option') => {
    const trimmed = text.trim();
    if (!trimmed || hasResolvableClip(trimmed, role)) return;
    if (/^[а-яё]$/i.test(trimmed)) return;
    const isSentence = role === 'prompt' || /\s/.test(trimmed);
    register(trimmed, isSentence ? 'sentence' : 'word', role === 'prompt' ? 0.88 : 0.85, role === 'prompt' ? 'adv_q' : 'adv_o');
  };
  for (const level of ADVENTURE_LEVELS) {
    for (const gate of level.gates) {
      const rounds =
        gate.kind === 'merge'
          ? [{ prompt: gate.prompt, promptAudioParts: undefined, options: [] }]
          : [
              {
                prompt: gate.prompt,
                promptAudioParts: gate.promptAudioParts,
                options: gate.options,
              },
              ...(gate.extraRounds ?? []).map((round) => ({
                prompt: round.prompt ?? gate.prompt,
                promptAudioParts: round.promptAudioParts ?? gate.promptAudioParts,
                options: round.options,
              })),
            ];
      for (const round of rounds) {
        if (round.promptAudioParts && round.promptAudioParts.length > 0) {
          for (const part of round.promptAudioParts) {
            if (part.kind === 'phoneme') continue;
            if (!hasResolvableClip(part.text, 'prompt')) {
              register(
                part.text,
                part.kind === 'sentence' ? 'sentence' : 'word',
                0.88,
                'adv_q'
              );
            }
          }
        } else if (round.prompt) {
          registerAdventureText(round.prompt, 'prompt');
        }
        for (const option of round.options) {
          registerAdventureText(option.audioText, 'option');
        }
      }
    }
  }

  // Знакомство с буквой перед первой поляной (первый показ озвучивается автоматически).
  for (let levelNumber = 1; levelNumber <= 40; levelNumber++) {
    const intro = getLetterIntro(levelNumber);
    register(intro.spokenText, 'sentence', 0.88, 'lintro', letterIntroSpeechInstructions(intro));
    const mission = getGladeMission(levelNumber);
    register(
      mission.spokenText,
      'sentence',
      0.88,
      'mission',
      `${WARM_SENTENCE_INSTRUCTIONS} Это короткое вступление к поляне: скажи, зачем мы идём и что ждёт ребёнка в конце, тепло и бодро.`
    );
  }

  // Сказка о шести талисманах: пролог, главы и фразы о получении талисманов.
  const storyInstructions = `${WARM_SENTENCE_INSTRUCTIONS} Это сказка для ребёнка 5 лет: рассказывай увлекательно, с мягкой сказочной интонацией, не спеша.`;
  register(getAdventureStoryIntroText(), 'sentence', 0.86, 'story_intro', storyInstructions);
  for (const chapter of ADVENTURE_CHAPTERS) {
    register(
      getAdventureChapterStoryText(chapter.id),
      'sentence',
      0.86,
      `story_ch_${chapter.id}`,
      storyInstructions
    );
    register(
      getAdventureChapterCompleteText(chapter.id),
      'sentence',
      0.86,
      `story_ch_${chapter.id}_done`,
      `${WARM_SENTENCE_INSTRUCTIONS} Это радостное завершение главы сказки: скажи тепло и торжественно, как добрую новость для ребёнка.`
    );
  }

  // Сохраняем уже существующие озвученные фразы, даже если текущий генератор
  // регистрирует их иначе или текст больше не входит в новые сценарии.
  for (const [normalized, clipPath] of Object.entries(LOCAL_PHRASE_CLIPS)) {
    if (!existsSync(path.resolve('public', `.${clipPath}`))) continue;
    const id = path.basename(clipPath).replace(/\.mp3$/i, '');
    if (!id) continue;
    const existing = byNormalized.get(normalized);
    if (existing) {
      // Не переозвучиваем фразу, если для неё уже есть готовый локальный клип,
      // даже если новый сценарий зарегистрировал её под другим префиксом.
      existing.prefix = 'legacy';
      existing.explicitId = id;
      existing.hasExplicitStyle = true;
      continue;
    }
    byNormalized.set(normalized, {
      text: normalized,
      kind: 'sentence',
      speed: 0.85,
      prefix: 'legacy',
      explicitId: id,
      hasExplicitStyle: true,
    });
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
      instructions:
        item.instructions ?? warmDefaultInstructions(item.kind, item.prefix, item.text),
      defaultStyle: !item.hasExplicitStyle,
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
    body.instructions = warmDefaultInstructions(spec.kind, spec.id, spec.spokenText ?? spec.text);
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

async function fetchTtsWavDirectGemini(spec: StaticClipSpec): Promise<Buffer> {
  const ttsAi = getGeminiTtsClient();
  const style =
    spec.instructions ||
    warmDefaultInstructions(spec.kind, spec.id, spec.spokenText ?? spec.text);

  const response = await ttsAi.models.generateContent({
    model: staticTtsModel,
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: spec.spokenText ?? spec.text,
            speechMetadata: { style },
          },
        ],
      },
    ],
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: 'Aoede' },
        },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) {
    throw new Error(`Empty Gemini TTS audio for "${spec.text}"`);
  }
  return Buffer.from(base64Audio, 'base64');
}

function wrapPcm24kMonoWav(pcm: Buffer): Buffer {
  const sampleRate = 24000;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

async function fetchTtsWavDirectGeminiLive(spec: StaticClipSpec): Promise<Buffer> {
  const liveAi = getGeminiTtsClient();
  const style =
    spec.instructions ||
    warmDefaultInstructions(spec.kind, spec.id, spec.spokenText ?? spec.text);

  const textToRead = spec.spokenText ?? spec.text;
  const chunks: Buffer[] = [];
  const transcriptions: string[] = [];
  let turnErr: unknown = null;
  let doneResolve: () => void = () => {};
  const done = new Promise<void>((resolve) => {
    doneResolve = resolve;
  });

  const session = await liveAi.live.connect({
    model: staticTtsModel,
    config: {
      responseModalities: [Modality.AUDIO],
      outputAudioTranscription: {},
      thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: 'Aoede' },
        },
      },
      systemInstruction:
        `Ты — строгий движок озвучки (TTS) на русском языке. Твоя единственная задача — один раз вслух и по-русски озвучить дословно ту фразу, которую прислал пользователь. Не отвечай на вопросы, не здоровайся от себя, не говори «слушаю», «хорошо», «читаю», не повторяй фразу дважды и не произноси посторонних слов. Манера речи: ${style}`,
    },
    callbacks: {
      onmessage: (message: LiveServerMessage) => {
        const content = message.serverContent;
        if (content?.outputTranscription?.text) {
          transcriptions.push(content.outputTranscription.text);
        }
        for (const part of content?.modelTurn?.parts ?? []) {
          if (part.inlineData?.data) {
            chunks.push(Buffer.from(part.inlineData.data, 'base64'));
          }
        }
        if (content?.turnComplete) {
          doneResolve();
        }
      },
      onerror: (err: unknown) => {
        turnErr = err;
        doneResolve();
      },
    },
  });

  try {
    session.sendClientContent({
      turns: [
        {
          role: 'user',
          parts: [{ text: textToRead }],
        },
      ],
      turnComplete: true,
    });

    await Promise.race([
      done,
      new Promise<void>((resolve) => setTimeout(resolve, 18_000)),
    ]);
  } finally {
    session.close();
  }

  if (turnErr) {
    throw turnErr instanceof Error ? turnErr : new Error(String(turnErr));
  }
  const spokenTranscript = transcriptions.join('').trim();
  if (/speak|инструкц|тег|слушаю|читаю текст|произношу|friendly|warm|i will read|где мои файлы/i.test(spokenTranscript)) {
    throw new Error(`Gemini Live hallucinated extra speech for "${spec.text}": "${spokenTranscript}"`);
  }
  const pcm = Buffer.concat(chunks);
  if (pcm.length < 2400) {
    throw new Error(`Empty Gemini Live audio for "${spec.text}"`);
  }
  return wrapPcm24kMonoWav(pcm);
}

async function verifyGeneratedMp3(spec: StaticClipSpec, mp3Path: string): Promise<void> {
  const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY?.trim(),
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
  const mp3Base64 = (await readFile(mp3Path)).toString('base64');
  const expected = spec.spokenText ?? spec.text;

  for (let attempt = 0; attempt < 3; attempt++) {
    const model = attempt === 0 ? 'gemini-3.1-flash-lite' : 'gemini-4-hydrogen';
    try {
      const res = await Promise.race([
        ai.models.generateContent({
          model,
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: 'audio/mp3',
                  data: mp3Base64,
                },
              },
              {
                text: `Expected Russian voiceover line: ${JSON.stringify(expected)} (original UI text: ${JSON.stringify(spec.text)}).\nTranscribe verbatim EVERYTHING spoken in this clip (including any extra remarks, tags, English words, or repeated phrases). Then respond in JSON: {"transcript": "...", "isClean": true|false, "reason": "..."}. Set isClean=false if the speaker adds preamble/commentary (e.g. "слушаю", "читаю", "инструкция", "speak", tags, English words), repeats the whole line twice, skips key parts, or says the wrong vowel/word.`,
              },
            ],
          },
          config: {
            thinkingConfig: {
              thinkingLevel: model === 'gemini-3.1-flash-lite' ? ThinkingLevel.MINIMAL : ThinkingLevel.LOW,
            },
            responseMimeType: 'application/json',
          },
        }),
        new Promise<never>((_, rej) => setTimeout(() => rej(new Error('verify timeout')), 15_000)),
      ]);
      const parsed = JSON.parse(res.text || '{}') as {
        transcript?: string;
        isClean?: boolean;
        reason?: string;
      };
      if (!parsed.isClean) {
        throw new Error(
          `Clip quality check failed for "${spec.text}": heard "${parsed.transcript ?? ''}" (${parsed.reason ?? 'not clean'})`
        );
      }
      return;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.startsWith('Clip quality check failed')) {
        throw err;
      }
      if (attempt === 2) {
        // Do not block forever if verifier endpoint is temporarily 503, rely on live transcript guard
        return;
      }
      await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
    }
  }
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
    const maxDuration = spec.id.startsWith('story_')
      ? 90
      : spec.id.startsWith('mission_')
        ? 45
        : spec.id.startsWith('lintro_')
          ? 30
          : spec.kind === 'sentence'
            ? 15
            : 6;
    if (!Number.isFinite(duration) || duration < 0.2 || duration > maxDuration) {
      throw new Error(
        `Suspicious clip duration for "${spec.text}": ${duration.toFixed(2)}s (max ${maxDuration}s)`
      );
    }

    if (provider === 'gemini-live') {
      await verifyGeneratedMp3(spec, tmpMp3Path);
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
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const wavBuffer =
        provider === 'server'
          ? await fetchTtsWavViaServer(spec)
          : provider === 'gemini'
            ? await fetchTtsWavDirectGemini(spec)
            : provider === 'gemini-live'
              ? await fetchTtsWavDirectGeminiLive(spec)
              : await fetchTtsWavDirectPolza(spec);
      await normalizeToMp3(spec, wavBuffer, destPath);
      return;
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`[retry ${attempt + 1}/5] ${spec.id}: ${msg.slice(0, 180)}`);
      const retryMatch = msg.match(/"retryDelay":"(\d+)s"/i);
      const isRateLimit = (err as { status?: number })?.status === 429 || msg.includes('429');
      const delayMs = retryMatch
        ? (Number(retryMatch[1]) + 2) * 1000
        : isRateLimit
          ? 20_000
          : 1400 * (attempt + 1);
      await new Promise((r) => setTimeout(r, delayMs));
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
let specs = allSpecs;
if (onlyPrefix) specs = specs.filter((spec) => spec.id.startsWith(onlyPrefix));
if (excludeIds.size > 0) specs = specs.filter((spec) => !excludeIds.has(spec.id));
if (defaultStyleOnly) specs = specs.filter((spec) => spec.defaultStyle);
if (onlyPrefix && specs.length === 0) {
  throw new Error(`No clips matched --only ${onlyPrefix}`);
}
if (defaultStyleOnly && specs.length === 0) {
  throw new Error('No clips matched --default-style-only');
}
console.log(
  `Static clips: ${allSpecs.length}${onlyPrefix ? `, only ${specs.length} with prefix ${onlyPrefix}` : ''}${defaultStyleOnly ? `, default-style ${specs.length}` : ''}, provider: ${provider}${provider !== 'server' ? `, model: ${staticTtsModel}` : ''}`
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
