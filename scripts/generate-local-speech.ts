/**
 * Generates the bundled WAV clips for the base phonics curriculum: isolated
 * letter sounds and syllables. The same Gemini/Aoede voice is used across the
 * app, so these clips match the rest of the lesson audio.
 *
 * Run: npx tsx scripts/generate-local-speech.ts --provider polza
 *      (POLZA_TTS_MODEL=google/gemini-3.8-flash-tts; Gemini ignores `speed`,
 *      pace is controlled by the per-clip instructions.)
 */
import 'dotenv/config';
import { execFile } from 'node:child_process';
import { mkdir, readFile, rm, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { PHONEMES, SYLLABLES } from '../src/engine/curriculum';

const execFileAsync = promisify(execFile);
const outputDir = path.resolve(process.cwd(), 'public/audio/speech');
const workDir = path.resolve(process.cwd(), '.speech-work');
const provider = process.argv.includes('--provider')
  ? process.argv[process.argv.indexOf('--provider') + 1]
  : 'espeak';

if (provider !== 'espeak' && provider !== 'polza' && provider !== 'server' && provider !== 'normalize') {
  throw new Error('Использование: tsx scripts/generate-local-speech.ts [--provider espeak|polza|server|normalize] [--only id1,id2]');
}

const onlyIndex = process.argv.indexOf('--only');
const onlyIds = onlyIndex >= 0
  ? new Set((process.argv[onlyIndex + 1] || '').split(',').map((id) => id.trim()).filter(Boolean))
  : null;

const phonemeCodes: Record<string, string> = {
  ph_a: 'a:',
  ph_o: 'o:',
  ph_u: 'u:',
  ph_y: 'y:',
  ph_i: 'i:',
  ph_m: 'm:',
  ph_n: 'n:',
  ph_l: 'l:',
  ph_r: 'r:',
  ph_s: 's:',
  ph_k: 'k',
  ph_t: 't',
  ph_p: 'p',
  ph_v: 'v:',
  // eSpeak renders isolated voiced stops as silence; use a neutral carrier only for the fallback.
  // The Polza generation path still receives the original pure soundCue without this carrier.
  ph_b: 'b@',
  ph_d: 'd@',
  ph_z: 'z:',
  ph_sh: 'S:',
  ph_g: 'g@',
  ph_e: 'je',
  ph_yo: 'jo',
  ph_zh: 'Z:',
  ph_j: 'j',
  ph_f: 'f:',
  ph_h: 'x:',
  ph_ts: 'ts',
  ph_ch: 'tS;',
  ph_sch: 'S;:',
  ph_hard_sign: '',
  ph_soft_sign: '',
  ph_e_reverse: 'E:',
  ph_yu: 'ju',
  ph_ya: 'ja',
};

const consonantCodes: Record<string, string> = {
  М: 'm',
  Н: 'n',
  Л: 'l',
  Р: 'r',
  С: 's',
  К: 'k',
  П: 'p',
  В: 'v',
  Б: 'b',
  Д: 'd',
  Ш: 'S',
};

const vowelCodes: Record<string, string> = {
  А: 'a',
  О: 'o',
  У: 'u',
  Ы: 'y',
  И: 'i',
};

const letterNames: Record<string, string> = {
  А: 'а', Б: 'бэ', В: 'вэ', Г: 'гэ', Д: 'дэ', Е: 'е', Ё: 'ё', Ж: 'жэ',
  З: 'зэ', И: 'и', Й: 'и краткое', К: 'ка', Л: 'эл', М: 'эм', Н: 'эн',
  О: 'о', П: 'пэ', Р: 'эр', С: 'эс', Т: 'тэ', У: 'у', Ф: 'эф', Х: 'ха',
  Ц: 'це', Ч: 'че', Ш: 'ша', Щ: 'ща', Ъ: 'твёрдый знак', Ы: 'ы',
  Ь: 'мягкий знак', Э: 'э', Ю: 'ю', Я: 'я',
};

const iotatedVowelIds = new Set(['ph_e', 'ph_yo', 'ph_yu', 'ph_ya']);
const noSoundLetterIds = new Set(['ph_hard_sign', 'ph_soft_sign']);
const sustainedConsonants = new Set(['М', 'Н', 'Л', 'Р', 'С', 'В', 'Ш']);
/**
 * Gemini tends to add a tiny vowel after stop consonants. These clips need an
 * explicit "no vowel" prompt; otherwise «п» turns into «по».
 */
const plosiveIds = new Set(['ph_p', 'ph_b', 'ph_t', 'ph_d', 'ph_k', 'ph_g', 'ph_ts', 'ph_ch']);
/**
 * A few syllables still drift toward the voiced counterpart. These overrides
 * keep the same Aoede voice but make the target articulation explicit.
 */
const syllablePromptOverrides: Record<string, string> = {
  syl_pa:
    'Произнеси русский слог «па»: сначала глухой взрывной согласный [п] без голоса, затем открытый гласный [а]. Не заменяй «п» на звонкий «б» и не произноси «ба».',
};

const extraWordSyllables = [
  { text: 'ло', fileName: 'syl_lo.wav', phonetic: 'lo' },
  { text: 'до', fileName: 'syl_do.wav', phonetic: 'do' },
  { text: 'мон', fileName: 'syl_mon.wav', phonetic: 'mon' },
] as const;

type SpeechKind = 'phoneme' | 'syllable';
interface Clip {
  id: string;
  fileName: string;
  espeakText: string;
  polzaText: string;
  kind: SpeechKind;
  merge: boolean;
  letter?: string;
  sampleWord?: string;
}

const clips: Clip[] = [
  ...PHONEMES.map((unit) => ({
    id: unit.id,
    fileName: `${unit.id}.wav`,
    espeakText: phonemeCodes[unit.id] ? `[[${phonemeCodes[unit.id]}]]` : unit.soundCue,
    polzaText: unit.soundCue,
    kind: 'phoneme' as const,
    merge: false,
    letter: unit.letter,
    sampleWord: unit.sampleWord,
  })),
  ...extraWordSyllables.map((unit) => ({
    id: unit.fileName.replace('.wav', ''),
    fileName: unit.fileName,
    espeakText: `[[${unit.phonetic}]]`,
    polzaText: unit.text,
    kind: 'syllable' as const,
    merge: false,
  })),
  ...SYLLABLES.flatMap((unit): Clip[] => {
    const consonant = consonantCodes[unit.consonant];
    const vowel = vowelCodes[unit.vowel];
    if (!consonant || !vowel) throw new Error(`Нет фонетического кода для ${unit.id}`);
    const stretched = sustainedConsonants.has(unit.consonant) ? `${consonant}:` : consonant;

    return [
      {
        id: unit.id,
        fileName: `${unit.id}.wav`,
        espeakText: `[[${consonant}${vowel}]]`,
        polzaText: unit.syllable.toLowerCase(),
        kind: 'syllable',
        merge: false,
      },
      {
        id: `${unit.id}_merge`,
        fileName: `${unit.id}_merge.wav`,
        espeakText: `[[${stretched}${vowel}:]], [[${consonant}${vowel}]]`,
        polzaText: unit.mergeCue,
        kind: 'syllable',
        merge: true,
      },
    ];
  }),
];

const selectedClips = onlyIds
  ? clips.filter((clip) => onlyIds.has(clip.id) || onlyIds.has(clip.fileName))
  : clips;
if (onlyIds && selectedClips.length === 0) {
  throw new Error('По фильтру --only не найдено ни одного аудиоклипа.');
}

function polzaInstructions(clip: Clip): string {
  if (noSoundLetterIds.has(clip.id)) {
    return 'Прочитай только данное короткое пояснение для дошкольника. Говори по-русски естественно, спокойно и дружелюбно, без дополнительных комментариев.';
  }
  if (iotatedVowelIds.has(clip.id)) {
    return `Это фонетическое упражнение. Произнеси только звуки «${clip.polzaText}», слышные в начале слова «${clip.sampleWord}». Не называй букву и не произноси слово целиком. Не добавляй пояснений или повторов. Длительность — не более 3 секунд.`;
  }
  if (clip.id === 'ph_r') {
    return 'Это изолированный русский раскатистый согласный для урока чтения. Произнеси только долгое «ррр»: кончик языка вибрирует, а гласного призвука быть не должно. Не произноси «ра», «ро», «ар» и не называй букву. Длительность — около 1–2 секунд.';
  }
  if (plosiveIds.has(clip.id)) {
    const letterName = clip.letter ? letterNames[clip.letter] : undefined;
    return `Это изолированный русский взрывной согласный для урока чтения. Произнеси только один очень короткий шумный взрыв звука «${clip.polzaText}», как он слышится перед гласным в слове «${clip.sampleWord}». Не добавляй ни одного гласного: не произноси «па», «по», «пу», «ба», «бо», «та», «то» и подобные слоги.${letterName ? ` Не называй букву «${letterName}».` : ''} Длительность — не более 1 секунды.`;
  }
  if (syllablePromptOverrides[clip.id]) {
    return syllablePromptOverrides[clip.id];
  }
  if (clip.kind === 'phoneme') {
    const letterName = clip.letter ? letterNames[clip.letter] : undefined;
    return `Это изолированный русский звук для урока чтения, а не слово и не название буквы. Произнеси только «${clip.polzaText}» так, как этот звук слышен в начале слова «${clip.sampleWord}», но само слово не произноси.${letterName ? ` Никогда не говори название буквы «${letterName}».` : ''} Не добавляй гласный призвук, другие звуки, пояснения или повторы. Тянущийся звук произноси плавно и непрерывно, около 1–2 секунд; взрывной — один раз и очень коротко. Говори не спеша. Голос естественный, тёплый и ясный.`;
  }
  return clip.merge
    ? 'Это упражнение слогослияния для ребёнка. Сначала плавно протяни согласный звук (около 1–2 секунд), если он тянется, и соедини его с гласным без паузы. Знак тире не озвучивай. Затем после короткой паузы один раз ясно произнеси получившийся слог целиком. Не называй буквы, не добавляй слов, пояснений и дополнительных повторов. Общая длительность — не более 6 секунд.'
    : 'Произнеси один русский слог слитно и ясно, не спеша, без паузы между согласным и гласным. Не называй отдельные буквы и не добавляй других слов, пояснений или повторов. Длительность — не более 2 секунд.';
}

async function generateWithEspeak(clip: Clip): Promise<Buffer> {
  const destination = path.join(workDir, `espeak-${clip.fileName}`);
  await execFileAsync('espeak-ng', [
    '-v',
    'ru',
    '-s',
    clip.merge ? '105' : '115',
    '-p',
    '35',
    '-a',
    '170',
    '-w',
    destination,
    clip.espeakText,
  ]);
  return readFile(destination);
}

async function generateWithPolza(clip: Clip): Promise<Buffer> {
  const apiKey = process.env.POLZA_AI_API_KEY;
  if (!apiKey) throw new Error('Для генерации через Polza задайте POLZA_AI_API_KEY в .env');

  const model = process.env.POLZA_TTS_MODEL || 'openai/gpt-4o-mini-tts';
  const isGemini = model.toLowerCase().includes('gemini');
  // Gemini TTS ignores `speed` and only supports named voices; Aoede is the
  // single voice used across all bundled clips.
  const voice = isGemini ? 'Aoede' : (process.env.POLZA_TTS_VOICE || 'alloy');
  const body: Record<string, unknown> = {
    model,
    input: clip.polzaText,
    voice,
    response_format: 'wav',
    instructions: polzaInstructions(clip),
  };
  if (!isGemini) {
    body.speed = clip.merge ? 0.72 : 0.82;
  }

  const response = await fetch('https://polza.ai/api/v1/audio/speech', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const detail = (await response.text()).slice(0, 240);
    throw new Error(`Polza ${response.status} для ${clip.fileName}: ${detail}`);
  }
  const data = (await response.json()) as { audio?: string };
  if (!data.audio) throw new Error(`Пустой аудиоответ Polza для ${clip.fileName}`);
  return Buffer.from(data.audio, 'base64');
}

async function generateWithServer(clip: Clip): Promise<Buffer> {
  const serverUrl = process.env.TTS_SERVER_URL || 'http://localhost:3000';
  const response = await fetch(`${serverUrl}/api/tts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text: clip.polzaText,
      kind: clip.kind,
      speed: clip.merge ? 0.72 : clip.kind === 'phoneme' ? 0.74 : 0.82,
    }),
  });
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 240);
    throw new Error(`Server TTS ${response.status} для ${clip.fileName}: ${detail}`);
  }
  const data = (await response.json()) as { audioBase64?: string };
  if (!data.audioBase64) throw new Error(`Пустой аудиоответ сервера для ${clip.fileName}`);
  return Buffer.from(data.audioBase64, 'base64');
}

async function normalizeAndSave(clip: Clip, audio: Buffer): Promise<void> {
  const rawPath = path.join(workDir, `raw-${clip.fileName}`);
  const trimmedPath = path.join(workDir, `trimmed-${clip.fileName}`);
  const processedPath = path.join(workDir, `processed-${clip.fileName}`);
  await writeFile(rawPath, audio);

  try {
    await execFileAsync('ffmpeg', [
      '-y',
      '-hide_banner',
      '-loglevel',
      'error',
      '-i',
      rawPath,
      '-af',
      'highpass=f=70,silenceremove=start_periods=1:start_duration=0:start_threshold=-45dB:start_silence=0.04,areverse,silenceremove=start_periods=1:start_duration=0:start_threshold=-45dB:start_silence=0.06,areverse',
      '-ar',
      '24000',
      '-ac',
      '1',
      '-c:a',
      'pcm_s16le',
      trimmedPath,
    ]);

    const { stderr: volOut } = await execFileAsync('ffmpeg', [
      '-i',
      trimmedPath,
      '-af',
      'volumedetect',
      '-f',
      'null',
      '-',
    ]);
    const meanVol = Number((volOut.match(/mean_volume:\s*([-\d.]+)/) || [])[1]);
    const maxVol = Number((volOut.match(/max_volume:\s*([-\d.]+)/) || [])[1]);
    if (!Number.isFinite(meanVol) || !Number.isFinite(maxVol) || maxVol < -32) {
      throw new Error(`Слишком тихий или пустой аудиосигнал в ${clip.fileName} (mean=${meanVol}, max=${maxVol})`);
    }
    const gainDb = Math.max(-18, Math.min(-2.0 - maxVol, -18.0 - meanVol));

    await execFileAsync('ffmpeg', [
      '-y',
      '-hide_banner',
      '-loglevel',
      'error',
      '-i',
      trimmedPath,
      '-af',
      `volume=${gainDb.toFixed(2)}dB,apad=pad_dur=0.08`,
      '-ar',
      '24000',
      '-ac',
      '1',
      '-c:a',
      'pcm_s16le',
      processedPath,
    ]);

    const { stdout } = await execFileAsync('ffprobe', [
      '-v',
      'error',
      '-show_entries',
      'format=duration',
      '-of',
      'default=noprint_wrappers=1:nokey=1',
      processedPath,
    ]);
    const duration = Number(stdout.trim());
    const maxDuration = noSoundLetterIds.has(clip.id) ? 15 : clip.kind === 'phoneme' ? 6 : clip.merge ? 12 : 4;
    if (!Number.isFinite(duration) || duration < 0.1 || duration > maxDuration) {
      throw new Error(`Подозрительная длительность ${clip.fileName}: ${duration.toFixed(2)} с (максимум ${maxDuration} с)`);
    }

    const { stderr: statsOutput } = await execFileAsync('ffmpeg', [
      '-i',
      processedPath,
      '-af',
      'astats=metadata=0:reset=0',
      '-f',
      'null',
      '-',
    ]);
    const rms = Number((statsOutput.match(/RMS level dB:\s*([-\d.]+)/) || [])[1]);
    const crest = Number((statsOutput.match(/Crest factor:\s*([-\d.]+)/) || [])[1]);
    const zcr = Number((statsOutput.match(/Zero crossings rate:\s*([-\d.]+)/) || [])[1]);
    if (
      !Number.isFinite(rms) ||
      !Number.isFinite(crest) ||
      !Number.isFinite(zcr) ||
      rms < -28 ||
      rms > -12.5 ||
      crest < 2.6 ||
      zcr < 0.01
    ) {
      throw new Error(
        `Обнаружен шум/искажение/тишина в ${clip.fileName} (RMS=${rms} dB, Crest=${crest}, ZCR=${zcr})`
      );
    }

    await writeFile(path.join(outputDir, clip.fileName), await readFile(processedPath));
  } finally {
    await Promise.all([
      unlink(rawPath).catch(() => {}),
      unlink(trimmedPath).catch(() => {}),
      unlink(processedPath).catch(() => {}),
    ]);
  }
}

await mkdir(outputDir, { recursive: true });
await mkdir(workDir, { recursive: true });

try {
  for (const [index, clip] of selectedClips.entries()) {
    let lastError: unknown;
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        const audio = provider === 'polza'
          ? await generateWithPolza(clip)
          : provider === 'server'
            ? await generateWithServer(clip)
            : provider === 'espeak'
              ? await generateWithEspeak(clip)
              : await readFile(path.join(outputDir, clip.fileName));
        await normalizeAndSave(clip, audio);
        lastError = null;
        break;
      } catch (err) {
        lastError = err;
        if (provider === 'normalize' || attempt === 3) break;
        await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
      }
    }
    if (lastError) throw lastError;
    console.log(`[${index + 1}/${selectedClips.length}] ${clip.fileName}`);
  }
} finally {
  await rm(workDir, { recursive: true, force: true });
}

console.log(`Готово: ${selectedClips.length} локальных WAV-файлов (${provider}).`);
