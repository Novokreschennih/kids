import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PHONEMES, SYLLABLES, WORDS } from '../engine/curriculum';
import {
  __resetAudioForTests,
  getAudioInitState,
  getLocalSpeechClipPath,
  initAudioOnUserGesture,
  isAudioInitialized,
  playSoftChime,
  prefetchRussianSpeech,
  speakRussian,
  subscribeSpeechStatus,
} from './speech';

function setupMockBrowserAudio(
  initialState: 'suspended' | 'running' = 'suspended',
  options?: { withSpeechSynthesis?: boolean; withDecode?: boolean },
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

  const win: Record<string, unknown> = {
    AudioContext: MockAudioContext,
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
    speakRussian('мама', true);
    await new Promise((r) => setTimeout(r, 30));

    assert.equal(isAudioInitialized(), true);
    assert.equal(seen[0], 'мама');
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
    speakRussian('лимон', true);
    await new Promise((r) => setTimeout(r, 30));

    assert.deepEqual(mock.getSpokenTexts(), ['лимон']);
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
  assert.equal(getLocalSpeechClipPath('мама', 'word'), null);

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

test('remote TTS receives speech kind and precise playback speed', async () => {
  __resetAudioForTests();
  setupMockBrowserAudio('running', { withSpeechSynthesis: true, withDecode: true });
  let requestBody: { text?: string; speed?: number; kind?: string } = {};
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    requestBody = JSON.parse(String(init?.body));
    return {
      ok: true,
      json: async () => ({ audioBase64: btoa('RIFFmockwav'), mimeType: 'audio/wav' }),
    };
  }) as unknown as typeof fetch;

  try {
    speakRussian('мама', true, 0.85, 'word');
    await new Promise((r) => setTimeout(r, 30));
    assert.deepEqual(requestBody, { text: 'мама', speed: 0.85, kind: 'word' });
  } finally {
    globalThis.fetch = originalFetch;
  }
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
    prefetchRussianSpeech(['дом', 'дом', 'кот'], true, false);
    await new Promise((r) => setTimeout(r, 40));
    assert.equal(fetchCalls, 2);

    // Subsequent speakRussian for cached word must not trigger another fetch
    speakRussian('дом', true, 0.85);
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(fetchCalls, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
