import test from 'node:test';
import assert from 'node:assert/strict';
import {
  __resetAudioForTests,
  getAudioInitState,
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
