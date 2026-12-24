import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  AUDITORY_TASKS,
  LEVELS,
  PHONEMES,
  SENTENCES,
  STORIES,
  SYLLABLES,
  WORDS,
} from '../engine/curriculum';
import {
  CHILD_GREETING_TEMPLATE,
  CHILD_LEVEL_INTRO_TEMPLATES,
  CLOSED_SYLLABLES,
  CLOZE_SENTENCES,
  ODD_ONE_OUT_TASKS,
  SOUND_DOMINO_ROUNDS,
  STORY_CLAIMS,
} from '../engine/lessons';
import {
  PILOT_LETTER_IDS,
  pilotLetter,
  pilotTaskText,
  pilotTransitionText,
} from '../engine/letterPilot';
import { buildPilotLessonContent, PILOT_LESSON_COUNT } from '../engine/primerCourse';
import { PRIMER_PROMPTS } from '../engine/primerPrompts';
import { CONCEPTS } from '../engine/concepts';
import { LOCAL_PHRASE_CLIPS } from './localSpeechManifest';
import {
  clearSpeechCacheMemoryForTests,
  getCachedSpeechAudio,
  setCachedSpeechAudio,
} from './speechCache';
import {
  __resetAudioForTests,
  getAudioInitState,
  getLocalSpeechClipPath,
  initAudioOnUserGesture,
  isAudioInitialized,
  playSoftChime,
  playUiChime,
  prefetchRussianSpeech,
  setUiSoundsEnabled,
  speakRussian,
  subscribeSpeechStatus,
} from './speech';

function setupMockBrowserAudio(
  initialState: 'suspended' | 'running' = 'suspended',
  options?: { withSpeechSynthesis?: boolean; withDecode?: boolean; withAccountSession?: boolean },
) {
  const startedOscillators: Array<{ startTime: number; freq: number }> = [];
  const startedBuffers: number[] = [];
  const spokenTexts: string[] = [];
  let resumed = false;
  let silentBufferPlayed = false;

  class MockAudioContext {
    state: 'suspended' | 'running' = initialState;
    currentTime = 1.25;
    destination = {};

    async resume() {
      resumed = true;
      this.state = 'running';
    }

    createBuffer(_channels: number, length: number) {
      return { length };
    }

    createBufferSource() {
      const source = {
        buffer: null as { length?: number } | null,
        onended: null as null | (() => void),
        connect: () => {},
        disconnect: () => {},
        stop: () => {},
        start: () => {
          if (source.buffer?.length === 1) {
            silentBufferPlayed = true;
          } else {
            startedBuffers.push(Date.now());
          }
        },
      };
      return source;
    }

    async decodeAudioData(buf: ArrayBuffer) {
      if (options?.withDecode === false) {
        throw new Error('decode disabled');
      }
      return { length: buf.byteLength };
    }

    createOscillator() {
      const osc = {
        type: 'sine',
        frequency: {
          value: 440,
          setValueAtTime: (freq: number) => {
            osc.frequency.value = freq;
          },
        },
        connect: () => {},
        start: (t: number) => {
          startedOscillators.push({ startTime: t, freq: osc.frequency.value });
        },
        stop: () => {},
      };
      return osc;
    }

    createGain() {
      return {
        gain: {
          setValueAtTime: () => {},
          exponentialRampToValueAtTime: () => {},
        },
        connect: () => {},
      };
    }
  }

  class MockUtterance {
    text: string;
    lang = 'ru-RU';
    rate = 1;
    pitch = 1;
    volume = 1;
    voice: unknown = null;
    onend: (() => void) | null = null;
    onerror: (() => void) | null = null;
    constructor(text: string) {
      this.text = text;
    }
  }

  const storage = new Map<string, string>();
  if (options?.withAccountSession !== false) {
    storage.set(
      'slogomir_account_session_v1',
      JSON.stringify({ token: 'test-session-token', email: 'parent@example.com' })
    );
  }
  const localStorage = {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => {
      storage.set(key, value);
    },
    removeItem: (key: string) => {
      storage.delete(key);
    },
  };

  const win: Record<string, unknown> = {
    AudioContext: MockAudioContext,
    localStorage,
  };

  if (options?.withSpeechSynthesis) {
    win.speechSynthesis = {
      paused: false,
      speaking: false,
      pending: false,
      getVoices: () => [{ lang: 'ru-RU', name: 'Milena', localService: true }],
      resume: () => {},
      cancel: () => {},
      speak: (u: MockUtterance) => {
        spokenTexts.push(u.text);
        u.onend?.();
      },
    };
    (globalThis as unknown as { SpeechSynthesisUtterance: unknown }).SpeechSynthesisUtterance = MockUtterance;
  }

  (globalThis as unknown as { window: unknown }).window = win;

  return {
    getResumed: () => resumed,
    getSilentBufferPlayed: () => silentBufferPlayed,
    getStartedOscillators: () => startedOscillators,
    getStartedBuffers: () => startedBuffers,
    getSpokenTexts: () => spokenTexts,
  };
}

test('initAudioOnUserGesture unlocks suspended AudioContext and updates init state', async () => {
  __resetAudioForTests();
  const mock = setupMockBrowserAudio('suspended');

  assert.equal(isAudioInitialized(), false);
  assert.equal(getAudioInitState(), 'uninitialized');

  const result = await initAudioOnUserGesture();
  assert.equal(result, 'ready');
  assert.equal(isAudioInitialized(), true);
  assert.equal(mock.getSilentBufferPlayed(), true);
  assert.equal(mock.getResumed(), true);
});

test('playSoftChime checks isAudioInitialized, resumes suspended AudioContext, and respects disabled flag', async () => {
  __resetAudioForTests();
  const mock = setupMockBrowserAudio('suspended');

  playSoftChime('success', false);
  assert.equal(mock.getStartedOscillators().length, 0);

  playSoftChime('success', true);
  await new Promise((r) => setTimeout(r, 20));

  assert.equal(isAudioInitialized(), true);
  assert.equal(mock.getResumed(), true);
  assert.equal(mock.getStartedOscillators().length, 3);

  // Rapid duplicate 'success' within coalescing window should be ignored
  playSoftChime('success', true);
  assert.equal(mock.getStartedOscillators().length, 3);

  // Upgrading to 'celebrate' adds sparkle top notes without repeating base notes
  playSoftChime('celebrate', true);
  assert.equal(mock.getStartedOscillators().length, 5);
});

test('interface chimes use the separate UI sounds preference', async () => {
  __resetAudioForTests();
  const mock = setupMockBrowserAudio('running');

  setUiSoundsEnabled(false);
  playUiChime('tap');
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(mock.getStartedOscillators().length, 0);

  setUiSoundsEnabled(true);
  playUiChime('tap');
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(mock.getStartedOscillators().length, 1);
});

test('speech cache keeps audio in memory when IndexedDB is unavailable', async () => {
  clearSpeechCacheMemoryForTests();
  const buffer = new TextEncoder().encode('RIFFcachedwav').buffer;
  await setCachedSpeechAudio('remote:child:0.90:привет', buffer);
  const cached = await getCachedSpeechAudio('remote:child:0.90:привет');
  assert.ok(cached);
  assert.equal(cached.byteLength, buffer.byteLength);
});

test('speakRussian reuses a persisted phrase without another network request', async () => {
  __resetAudioForTests();
  setupMockBrowserAudio('running', { withSpeechSynthesis: true, withDecode: true });
  const text = 'Привет, Алиса!';
  const buffer = new TextEncoder().encode('RIFFpersisted').buffer;
  await setCachedSpeechAudio(`remote:child:0.90:${text.toLowerCase()}`, buffer);

  let fetchCalls = 0;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () => {
    fetchCalls += 1;
    throw new Error('network should not be used');
  }) as unknown as typeof fetch;

  try {
    speakRussian(text, true, 0.9, 'child');
    await new Promise((r) => setTimeout(r, 30));
    assert.equal(fetchCalls, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('speakRussian plays server WAV audio when /api/tts succeeds and initializes audio context', async () => {
  __resetAudioForTests();
  const mock = setupMockBrowserAudio('suspended', { withSpeechSynthesis: true, withDecode: true });

  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () => ({
    ok: true,
    json: async () => ({ audioBase64: btoa('RIFFmockwav'), mimeType: 'audio/wav' }),
  })) as unknown as typeof fetch;

  const seen: Array<string | null> = [];
  const unsub = subscribeSpeechStatus((txt) => seen.push(txt));

  try {
    speakRussian('Привет, Алиса! Почитаем сказку!', true);
    await new Promise((r) => setTimeout(r, 30));

    assert.equal(isAudioInitialized(), true);
    assert.equal(seen[0], 'Привет, Алиса! Почитаем сказку!');
    assert.equal(mock.getStartedBuffers().length, 1);
    assert.equal(mock.getSpokenTexts().length, 0);
  } finally {
    globalThis.fetch = originalFetch;
    unsub();
  }
});

test('speakRussian cleanly falls back to browser Russian speechSynthesis when /api/tts is unavailable', async () => {
  __resetAudioForTests();
  const mock = setupMockBrowserAudio('running', { withSpeechSynthesis: true });

  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () => ({
    ok: false,
    status: 503,
    json: async () => ({ error: 'No API key' }),
  })) as unknown as typeof fetch;

  try {
    speakRussian('Ёжик нашёл вкусное яблоко.', true);
    await new Promise((r) => setTimeout(r, 30));

    assert.deepEqual(mock.getSpokenTexts(), ['Ёжик нашёл вкусное яблоко.']);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('fixed phonemes and syllables resolve to bundled audio paths', () => {
  assert.equal(getLocalSpeechClipPath('ммм', 'phoneme'), '/audio/speech/ph_m.wav');
  assert.equal(getLocalSpeechClipPath('Р', 'phoneme'), '/audio/speech/ph_r.wav');
  assert.equal(getLocalSpeechClipPath('ма', 'syllable'), '/audio/speech/syl_ma.wav');
  assert.equal(getLocalSpeechClipPath('ло', 'syllable'), '/audio/speech/syl_lo.wav');
  assert.equal(getLocalSpeechClipPath('мон', 'syllable'), '/audio/speech/syl_mon.wav');
  assert.equal(getLocalSpeechClipPath('м', 'syllable'), '/audio/speech/ph_m.wav');
  assert.equal(
    getLocalSpeechClipPath('мммааа — ма', 'syllable'),
    '/audio/speech/syl_ma_merge.wav'
  );
  assert.ok(getLocalSpeechClipPath('мама', 'word')?.startsWith('/audio/speech/clips/'));
  assert.ok(getLocalSpeechClipPath('Молодец! Верно!', 'sentence')?.startsWith('/audio/speech/clips/'));
  assert.equal(getLocalSpeechClipPath('Ёжик нашёл вкусное яблоко.', 'sentence'), null);

  for (const word of WORDS) {
    for (const syllable of word.syllables) {
      assert.ok(
        getLocalSpeechClipPath(syllable, 'syllable'),
        `Для слога ${syllable} из слова ${word.word} должен быть локальный клип`
      );
    }
  }
});

test('all resolved phonics clips are present in the application bundle', () => {
  const clipPaths = new Set<string>();
  for (const unit of PHONEMES) {
    clipPaths.add(getLocalSpeechClipPath(unit.soundCue, 'phoneme')!);
  }
  for (const unit of SYLLABLES) {
    const consonant = PHONEMES.find((p) => p.letter === unit.consonant);
    const vowel = PHONEMES.find((p) => p.letter === unit.vowel);
    assert.ok(consonant, `Для слога ${unit.syllable} должен существовать согласный звук ${unit.consonant}`);
    assert.ok(vowel, `Для слога ${unit.syllable} должен существовать гласный звук ${unit.vowel}`);
    const consonantPath = getLocalSpeechClipPath(consonant.soundCue, 'phoneme');
    const vowelPath = getLocalSpeechClipPath(vowel.soundCue, 'phoneme');
    assert.ok(consonantPath, `Нет клипа для согласного ${unit.consonant}`);
    assert.ok(vowelPath, `Нет клипа для гласного ${unit.vowel}`);
    clipPaths.add(consonantPath);
    clipPaths.add(vowelPath);
    clipPaths.add(getLocalSpeechClipPath(unit.syllable, 'syllable')!);
    clipPaths.add(getLocalSpeechClipPath(unit.mergeCue, 'syllable')!);
  }
  for (const word of WORDS) {
    for (const syllable of word.syllables) {
      clipPaths.add(getLocalSpeechClipPath(syllable, 'syllable')!);
    }
  }

  assert.equal(clipPaths.size, 76);
  for (const clipPath of clipPaths) {
    const filePath = fileURLToPath(new URL(`../../public${clipPath}`, import.meta.url));
    assert.ok(existsSync(filePath), `Отсутствует локальный аудиофайл ${filePath}`);
  }
});

test('speakRussian plays bundled phoneme audio without calling AI TTS', async () => {
  __resetAudioForTests();
  const mock = setupMockBrowserAudio('running', { withSpeechSynthesis: true, withDecode: true });
  const requestedUrls: string[] = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    requestedUrls.push(String(input));
    const bytes = new TextEncoder().encode('RIFFlocalwav');
    return {
      ok: true,
      arrayBuffer: async () => bytes.buffer,
    };
  }) as unknown as typeof fetch;

  try {
    speakRussian('ммм', true, 0.72, 'phoneme');
    await new Promise((r) => setTimeout(r, 30));

    assert.deepEqual(requestedUrls, ['/audio/speech/ph_m.wav']);
    assert.equal(mock.getStartedBuffers().length, 1);
    assert.equal(mock.getSpokenTexts().length, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('speakRussian plays bundled syllable task audio without calling AI TTS', async () => {
  __resetAudioForTests();
  const mock = setupMockBrowserAudio('running', { withSpeechSynthesis: true, withDecode: true });
  const requestedUrls: string[] = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    requestedUrls.push(String(input));
    const bytes = new TextEncoder().encode('RIFFlocalmp3');
    return {
      ok: true,
      arrayBuffer: async () => bytes.buffer,
    };
  }) as unknown as typeof fetch;

  const syllable = SYLLABLES[0];
  const prompt = `Соедини «${syllable.consonant}» и «${syllable.vowel}»`;
  const expectedPath = getLocalSpeechClipPath(prompt, 'sentence');
  assert.ok(expectedPath, `Missing merge prompt clip: ${prompt}`);

  try {
    speakRussian(prompt, true, 0.85, 'sentence');
    await new Promise((r) => setTimeout(r, 30));

    assert.deepEqual(requestedUrls, [expectedPath]);
    assert.equal(mock.getStartedBuffers().length, 1);
    assert.equal(mock.getSpokenTexts().length, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('remote TTS receives speech kind and precise playback speed', async () => {
  __resetAudioForTests();
  setupMockBrowserAudio('running', { withSpeechSynthesis: true, withDecode: true });
  let requestBody: { text?: string; speed?: number; kind?: string } = {};
  let requestHeaders: Record<string, string> = {};
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    requestBody = JSON.parse(String(init?.body));
    requestHeaders = (init?.headers || {}) as Record<string, string>;
    return {
      ok: true,
      json: async () => ({ audioBase64: btoa('RIFFmockwav'), mimeType: 'audio/wav' }),
    };
  }) as unknown as typeof fetch;

  try {
    speakRussian('Ёжик нашёл вкусное яблоко.', true, 0.85, 'sentence');
    await new Promise((r) => setTimeout(r, 30));
    assert.deepEqual(requestBody, {
      text: 'Ёжик нашёл вкусное яблоко.',
      speed: 0.85,
      kind: 'sentence',
    });
    assert.equal(requestHeaders.Authorization, 'Bearer test-session-token');
    assert.match(requestHeaders['X-Device-Id'], /^[A-Za-z0-9._:-]{8,128}$/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('all repeated curriculum prompts, words, sentences, stories, and UI feedback are bundled on disk', () => {
  for (const task of AUDITORY_TASKS) {
    assert.ok(getLocalSpeechClipPath(task.promptAudio, 'sentence'), `Missing prompt clip: ${task.promptAudio}`);
    for (const opt of task.options) {
      assert.ok(getLocalSpeechClipPath(opt.audioText, 'word'), `Missing option clip: ${opt.audioText}`);
    }
  }
  for (const unit of PHONEMES) {
    assert.ok(
      getLocalSpeechClipPath(unit.sampleWord.toLowerCase(), 'word'),
      `Missing sampleWord clip: ${unit.sampleWord}`
    );
  }
  for (const syllable of SYLLABLES) {
    const prompt = `Соедини «${syllable.consonant}» и «${syllable.vowel}»`;
    assert.ok(
      getLocalSpeechClipPath(prompt, 'sentence'),
      `Missing merge prompt clip: ${prompt}`
    );
  }
  for (const word of WORDS) {
    assert.ok(getLocalSpeechClipPath(word.word.toLowerCase(), 'word'), `Missing word clip: ${word.word}`);
  }
  for (const sent of SENTENCES) {
    assert.ok(getLocalSpeechClipPath(sent.text, 'sentence'), `Missing sentence clip: ${sent.text}`);
    for (const w of sent.words) {
      assert.ok(getLocalSpeechClipPath(w, 'word'), `Missing sentence word clip: ${w}`);
    }
  }
  for (const story of STORIES) {
    assert.ok(getLocalSpeechClipPath(story.sentences.join(' '), 'sentence'));
    for (const line of story.sentences) {
      assert.ok(getLocalSpeechClipPath(line, 'sentence'), `Missing story line clip: ${line}`);
    }
    assert.ok(getLocalSpeechClipPath(story.comprehensionQuestion, 'sentence'));
    for (const opt of story.options) {
      assert.ok(getLocalSpeechClipPath(opt.text, 'sentence'));
    }
  }
  for (const lvl of LEVELS) {
    assert.ok(getLocalSpeechClipPath(`Уровень ${lvl.id}. ${lvl.title}. ${lvl.goal}`, 'sentence'));
  }
  assert.ok(
    getLocalSpeechClipPath('Разминка дня. Слушай задание.', 'sentence'),
    'Missing warmup intro clip'
  );
  assert.ok(
    getLocalSpeechClipPath(CHILD_GREETING_TEMPLATE, 'sentence'),
    'Missing fixed child greeting clip'
  );
  for (const template of Object.values(CHILD_LEVEL_INTRO_TEMPLATES)) {
    assert.ok(
      getLocalSpeechClipPath(template, 'sentence'),
      `Missing fixed level intro template clip: ${template}`
    );
  }
  for (const prompt of Object.values(PRIMER_PROMPTS)) {
    assert.ok(
      getLocalSpeechClipPath(prompt, 'sentence'),
      `Missing primer instruction clip: ${prompt}`
    );
  }
  for (const odd of ODD_ONE_OUT_TASKS) {
    assert.ok(getLocalSpeechClipPath(odd.promptAudio, 'sentence'), `Missing odd prompt: ${odd.promptAudio}`);
    for (const opt of odd.options) {
      assert.ok(getLocalSpeechClipPath(opt.audioText, 'word'), `Missing odd opt: ${opt.audioText}`);
    }
  }
  for (const round of SOUND_DOMINO_ROUNDS) {
    assert.ok(getLocalSpeechClipPath(round.promptAudio, 'sentence'), `Missing domino prompt: ${round.promptAudio}`);
    for (const opt of round.options) {
      assert.ok(getLocalSpeechClipPath(opt.audioText, 'word'), `Missing domino opt: ${opt.audioText}`);
    }
  }
  for (const item of CLOSED_SYLLABLES) {
    assert.ok(getLocalSpeechClipPath(item.spokenText, 'word'), `Missing closed syllable clip: ${item.spokenText}`);
    for (const part of item.parts) {
      const partPath =
        getLocalSpeechClipPath(part.toLowerCase(), 'syllable') ??
        getLocalSpeechClipPath(part.toLowerCase(), 'phoneme');
      assert.ok(partPath, `Missing closed syllable part clip: ${part}`);
    }
  }
  for (const cloze of CLOZE_SENTENCES) {
    assert.ok(getLocalSpeechClipPath(cloze.fullText, 'sentence'), `Missing cloze clip: ${cloze.fullText}`);
    for (const opt of cloze.options) {
      assert.ok(getLocalSpeechClipPath(opt, 'word'), `Missing cloze option clip: ${opt}`);
    }
  }
  for (const claim of STORY_CLAIMS) {
    assert.ok(getLocalSpeechClipPath(claim.statement, 'sentence'), `Missing claim clip: ${claim.statement}`);
  }
  for (const clipPath of Object.values(LOCAL_PHRASE_CLIPS)) {
    const filePath = fileURLToPath(new URL(`../../public${clipPath}`, import.meta.url));
    assert.ok(existsSync(filePath), `Missing bundled MP3 clip: ${filePath}`);
  }
});

test('letter intro clip names are content-versioned by their spoken text', () => {
  // Клипы вступлений кэшируются браузером и service worker по URL. Если текст
  // меняется, имя файла тоже должно измениться, иначе старое аудио останется
  // у пользователей с прежним кэшем.
  for (const [text, clipPath] of Object.entries(LOCAL_PHRASE_CLIPS)) {
    if (!clipPath.includes('/clips/lintro_')) continue;
    const expected = `lintro_${createHash('sha1').update(text.trim().toLowerCase()).digest('hex').slice(0, 10)}.mp3`;
    assert.ok(
      clipPath.endsWith(`/${expected}`),
      `Letter intro clip URL must match its text hash: expected ${expected}, got ${clipPath}`
    );
  }
});

test('every child-facing concept explanation has a bundled clip on disk', () => {
  for (const concept of Object.values(CONCEPTS)) {
    const clipPath = getLocalSpeechClipPath(concept.childText, 'sentence');
    assert.ok(clipPath, `Missing concept clip for "${concept.id}": ${concept.childText}`);
    const filePath = fileURLToPath(new URL(`../../public${clipPath}`, import.meta.url));
    assert.ok(existsSync(filePath), `Missing concept clip file for ${concept.id}: ${filePath}`);
  }
});

test('all pilot task and transition clips are present', () => {  for (const [letterIndex, letterId] of PILOT_LETTER_IDS.entries()) {
    const unit = pilotLetter(letterId);
    assert.ok(unit, `Missing pilot letter ${letterId}`);

    for (const stage of [1, 2, 3] as const) {
      const text = pilotTaskText(unit, stage);
      const clipPath = getLocalSpeechClipPath(text, 'sentence');
      assert.ok(clipPath, `Missing pilot clip for "${text}"`);
      const filePath = fileURLToPath(new URL(`../../public${clipPath}`, import.meta.url));
      assert.ok(existsSync(filePath), `Missing pilot clip file: ${filePath}`);
    }

    const transition = pilotTransitionText(unit, letterIndex);
    const transitionPath = getLocalSpeechClipPath(transition, 'sentence');
    assert.ok(transitionPath, `Missing pilot transition clip for "${transition}"`);
    const transitionFile = fileURLToPath(new URL(`../../public${transitionPath}`, import.meta.url));
    assert.ok(existsSync(transitionFile), `Missing pilot transition file: ${transitionFile}`);
  }
});

test('all playable primer course lessons (1-40) and extra UI prompts resolve to bundled clips on disk', () => {
  const assertClipExists = (text: string, kind: 'phoneme' | 'syllable' | 'word' | 'sentence', ctx: string) => {
    const clipPath = getLocalSpeechClipPath(text, kind);
    assert.ok(clipPath, `Missing local clip for ${ctx} (${kind}): "${text}"`);
    const filePath = fileURLToPath(new URL(`../../public${clipPath}`, import.meta.url));
    assert.ok(existsSync(filePath), `Missing audio file on disk for ${ctx}: ${filePath}`);
  };

  for (let lessonNum = 1; lessonNum <= PILOT_LESSON_COUNT; lessonNum++) {
    const pilot = buildPilotLessonContent(lessonNum);
    assert.ok(pilot, `Expected pilot lesson ${lessonNum}`);

    assertClipExists(pilot.warmup.questionText, 'sentence', `L${lessonNum}.warmup.questionText`);
    for (const opt of pilot.warmup.options) {
      assertClipExists(opt.audioText, 'word', `L${lessonNum}.warmup.${opt.id}`);
    }

    assertClipExists(pilot.letterStep.instructionText, 'sentence', `L${lessonNum}.letterStep.instruction`);
    if (pilot.targetPhoneme) {
      assertClipExists(pilot.targetPhoneme.soundCue, 'phoneme', `L${lessonNum}.targetPhoneme`);
    }
    if (pilot.letterStep.letterChoiceMedia) {
      for (const opt of pilot.letterStep.letterChoiceMedia) {
        assertClipExists(opt.audioText, 'word', `L${lessonNum}.letterStep.${opt.id}`);
      }
    }

    assertClipExists(
      `${pilot.syllableStep.title}. ${pilot.syllableStep.quizPrompt}`,
      'sentence',
      `L${lessonNum}.syllableStep.spoken`
    );
    assertClipExists(pilot.syllableStep.quizPrompt, 'sentence', `L${lessonNum}.syllableStep.quizPrompt`);
    for (const card of pilot.syllableStep.cards) {
      assertClipExists(card.spokenText, 'syllable', `L${lessonNum}.syllableStep.card.${card.label}`);
    }

    assertClipExists(pilot.wordStep.title, 'sentence', `L${lessonNum}.wordStep.title`);
    for (const w of pilot.wordStep.displayWords) {
      assertClipExists(w.toLowerCase(), 'word', `L${lessonNum}.wordStep.display.${w}`);
    }
    for (const opt of pilot.wordStep.options) {
      assertClipExists(opt.audioText, 'word', `L${lessonNum}.wordStep.${opt.id}`);
    }

    assertClipExists(
      `${pilot.sentenceStep.title}. ${pilot.sentenceStep.hint}`,
      'sentence',
      `L${lessonNum}.sentenceStep.spoken`
    );
    assertClipExists(pilot.sentenceStep.text, 'sentence', `L${lessonNum}.sentenceStep.text`);

    assertClipExists(pilot.comprehensionStep.question, 'sentence', `L${lessonNum}.comp.question`);
    for (const opt of pilot.comprehensionStep.options) {
      assertClipExists(opt.text.toLowerCase(), 'word', `L${lessonNum}.comp.${opt.id}`);
    }

    assertClipExists(pilot.reviewStep.challengeQuestion, 'sentence', `L${lessonNum}.review.challenge`);
    for (const item of pilot.reviewStep.items) {
      assertClipExists(item.toLowerCase(), 'syllable', `L${lessonNum}.review.item.${item}`);
    }
    if (pilot.reviewStep.choiceMedia) {
      for (const opt of pilot.reviewStep.choiceMedia) {
        assertClipExists(opt.audioText, 'word', `L${lessonNum}.review.${opt.id}`);
      }
    }

    // Раунды уроков: все озвучиваемые слова, карточки и предложения должны быть локальными.
    for (const step of pilot.steps) {
      for (const round of step.rounds) {
        if (round.kind === 'picture-choice') {
          for (const opt of round.options) {
            assertClipExists(opt.audioText, 'word', `L${lessonNum}.${step.id}.${round.id}.${opt.id}`);
          }
          if (round.context) {
            assertClipExists(round.context, 'sentence', `L${lessonNum}.${step.id}.${round.id}.context`);
          }
        } else if (round.kind === 'word-picture') {
          assertClipExists(round.word.toLowerCase(), 'word', `L${lessonNum}.${step.id}.${round.id}.word`);
          for (const opt of round.options) {
            assertClipExists(opt.audioText, 'word', `L${lessonNum}.${step.id}.${round.id}.${opt.id}`);
          }
        } else if (round.kind === 'sentence-read') {
          assertClipExists(round.text, 'sentence', `L${lessonNum}.${step.id}.${round.id}.text`);
        } else if (round.kind === 'syllable') {
          for (const card of round.cards) {
            assertClipExists(card.spokenText, 'syllable', `L${lessonNum}.${step.id}.${round.id}.${card.label}`);
          }
        }
        if (round.spokenText) {
          assertClipExists(round.spokenText, 'sentence', `L${lessonNum}.${step.id}.${round.id}.prompt`);
        }
      }
    }
  }

  for (const closed of CLOSED_SYLLABLES) {
    assertClipExists(closed.hint, 'sentence', `closed.hint.${closed.id}`);
  }
  assertClipExists('Послушай и поймай нужный слог!', 'sentence', 'catch-syllable-prompt');
  assertClipExists('Выбери мир, в котором будем играть.', 'sentence', 'theme-picker-prompt');
});

test('prefetchRussianSpeech warms cache and deduplicates concurrent requests', async () => {
  __resetAudioForTests();
  setupMockBrowserAudio('running', { withSpeechSynthesis: true, withDecode: true });

  let fetchCalls = 0;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () => {
    fetchCalls += 1;
    await new Promise((r) => setTimeout(r, 15));
    return {
      ok: true,
      json: async () => ({ audioBase64: btoa('RIFFmockwav'), mimeType: 'audio/wav' }),
    };
  }) as unknown as typeof fetch;

  try {
    prefetchRussianSpeech(['собака спит', 'собака спит', 'птичка поёт'], true, false);
    await new Promise((r) => setTimeout(r, 40));
    assert.equal(fetchCalls, 2);

    // Subsequent speakRussian for cached dynamic phrase must not trigger another fetch
    speakRussian('собака спит', true, 0.85);
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(fetchCalls, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('speakRussian keeps remote TTS off for signed-out users and uses browser speech', async () => {
  __resetAudioForTests();
  const mock = setupMockBrowserAudio('running', {
    withSpeechSynthesis: true,
    withAccountSession: false,
  });

  let fetchCalls = 0;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () => {
    fetchCalls += 1;
    throw new Error('licensed endpoint should not be called');
  }) as unknown as typeof fetch;

  try {
    speakRussian('Незнакомое предложение без входа.', true);
    await new Promise((r) => setTimeout(r, 30));

    assert.equal(fetchCalls, 0);
    assert.deepEqual(mock.getSpokenTexts(), ['Незнакомое предложение без входа.']);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('speakRussian backs off and uses browser fallback when /api/tts returns 401 or browser-fallback payload', async () => {
  __resetAudioForTests();
  const mock = setupMockBrowserAudio('running', { withSpeechSynthesis: true });

  let fetchCalls = 0;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () => {
    fetchCalls += 1;
    return {
      ok: false,
      status: 401,
      json: async () => ({ error: 'Unauthorized' }),
    };
  }) as unknown as typeof fetch;

  try {
    speakRussian('Незнакомое предложение один.', true);
    await new Promise((r) => setTimeout(r, 30));
    speakRussian('Незнакомое предложение два.', true);
    await new Promise((r) => setTimeout(r, 30));

    assert.equal(fetchCalls, 1);
    assert.deepEqual(mock.getSpokenTexts(), [
      'Незнакомое предложение один.',
      'Незнакомое предложение два.',
    ]);
  } finally {
    globalThis.fetch = originalFetch;
  }

  __resetAudioForTests();
  const mock2 = setupMockBrowserAudio('running', { withSpeechSynthesis: true });
  let fallbackFetchCalls = 0;
  globalThis.fetch = (async () => {
    fallbackFetchCalls += 1;
    return {
      ok: true,
      status: 200,
      json: async () => ({
        audioBase64: null,
        fallback: 'browser',
        reason: 'tts_auth_unavailable',
      }),
    };
  }) as unknown as typeof fetch;

  try {
    speakRussian('Незнакомое предложение три.', true);
    await new Promise((r) => setTimeout(r, 30));
    speakRussian('Незнакомое предложение четыре.', true);
    await new Promise((r) => setTimeout(r, 30));

    assert.equal(fallbackFetchCalls, 1);
    assert.deepEqual(mock2.getSpokenTexts(), [
      'Незнакомое предложение три.',
      'Незнакомое предложение четыре.',
    ]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Polza API key helpers reject placeholders and temporarily cool down invalidated keys', async () => {
  const {
    getPolzaApiKey,
    isConfiguredPolzaApiKey,
    isPolzaKeyTemporarilyInvalid,
    markPolzaKeyInvalid,
  } = await import('../../netlify/lib/polza');

  const prevKey = process.env.POLZA_AI_API_KEY;
  try {
    process.env.POLZA_AI_API_KEY = '';
    assert.equal(isConfiguredPolzaApiKey(), false);

    process.env.POLZA_AI_API_KEY = 'MY_POLZA_AI_API_KEY';
    assert.equal(isConfiguredPolzaApiKey(), false);
    assert.throws(() => getPolzaApiKey());

    process.env.POLZA_AI_API_KEY = 'test-invalid-polza-key';
    assert.equal(isConfiguredPolzaApiKey(), true);
    assert.equal(isPolzaKeyTemporarilyInvalid(), false);
    assert.equal(getPolzaApiKey(), 'test-invalid-polza-key');

    markPolzaKeyInvalid();
    assert.equal(isPolzaKeyTemporarilyInvalid(), true);
    assert.throws(() => getPolzaApiKey());

    // Changing the key clears the temporary invalidation immediately
    process.env.POLZA_AI_API_KEY = 'test-fresh-polza-key';
    assert.equal(isPolzaKeyTemporarilyInvalid(), false);
    assert.equal(getPolzaApiKey(), 'test-fresh-polza-key');
  } finally {
    if (prevKey === undefined) {
      delete process.env.POLZA_AI_API_KEY;
    } else {
      process.env.POLZA_AI_API_KEY = prevKey;
    }
  }
});

test('AI text provider accepts Gemini fallback when Polza is missing or invalidated and converts schemas cleanly', async () => {
  const {
    hasConfiguredAiTextProvider,
    isConfiguredGeminiApiKey,
    markPolzaKeyInvalid,
    toGeminiSchema,
  } = await import('../../netlify/lib/polza');
  const { Type } = await import('@google/genai');

  const prevPolza = process.env.POLZA_AI_API_KEY;
  const prevGemini = process.env.GEMINI_API_KEY;
  try {
    process.env.POLZA_AI_API_KEY = '';
    process.env.GEMINI_API_KEY = 'MY_GEMINI_API_KEY';
    assert.equal(isConfiguredGeminiApiKey(), false);
    assert.equal(hasConfiguredAiTextProvider(), false);

    process.env.GEMINI_API_KEY = 'test-gemini-key';
    assert.equal(isConfiguredGeminiApiKey(), true);
    assert.equal(hasConfiguredAiTextProvider(), true);

    process.env.POLZA_AI_API_KEY = 'bad-polza-key';
    markPolzaKeyInvalid();
    assert.equal(hasConfiguredAiTextProvider(), true);

    const schema = toGeminiSchema({
      type: 'object',
      additionalProperties: false,
      properties: {
        summary: { type: 'string', description: 'Short summary' },
        items: { type: 'array', items: { type: 'string' } },
      },
      required: ['summary', 'items'],
    });
    assert.equal(schema.type, Type.OBJECT);
    assert.equal(schema.properties?.summary?.type, Type.STRING);
    assert.equal(schema.properties?.items?.type, Type.ARRAY);
    assert.equal(schema.properties?.items?.items?.type, Type.STRING);
    assert.deepEqual(schema.required, ['summary', 'items']);
  } finally {
    if (prevPolza === undefined) delete process.env.POLZA_AI_API_KEY;
    else process.env.POLZA_AI_API_KEY = prevPolza;
    if (prevGemini === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevGemini;
  }
});


