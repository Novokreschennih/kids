import test from 'node:test';
import assert from 'node:assert/strict';
import {
  __resetAudioDirectorForTests,
  applyMusicSettings,
  duckMusic,
  getMusicDebugState,
  initMusicOnUserGesture,
  isMusicDucked,
  MUSIC_DEFAULT_VOLUME,
  releaseMusicDuck,
  setMusicEnabled,
  setMusicScene,
  setMusicVolume,
} from './audioDirector';

type MockSource = {
  buffer: { duration: number } | null;
  loop: boolean;
  started: Array<{ when: number; offset: number | undefined }>;
  stoppedAt: number | null;
  connect: () => void;
  start: (when: number, offset?: number) => void;
  stop: (when?: number) => void;
};

function setupMockMusicBrowser() {
  __resetAudioDirectorForTests();

  const gainTargets: number[] = [];
  const sources: MockSource[] = [];
  const fetchUrls: string[] = [];
  const documentListeners = new Map<string, () => void>();
  let resumed = 0;
  let suspended = 0;

  class MockAudioContext {
    state: 'running' | 'suspended' = 'running';
    currentTime = 10;
    destination = {};

    createGain() {
      const gain = {
        value: 0,
        setTargetAtTime: (target: number) => {
          gain.value = target;
          gainTargets.push(target);
        },
        cancelScheduledValues: () => {},
      };
      return {
        gain,
        connect: () => {},
      };
    }

    createBufferSource(): MockSource {
      const source: MockSource = {
        buffer: null,
        loop: false,
        started: [],
        stoppedAt: null,
        connect: () => {},
        start: (when: number, offset?: number) => {
          source.started.push({ when, offset });
        },
        stop: (when?: number) => {
          source.stoppedAt = when ?? 0;
        },
      };
      sources.push(source);
      return source;
    }

    async decodeAudioData() {
      return { duration: 32 } as AudioBuffer;
    }

    async resume() {
      resumed += 1;
      this.state = 'running';
    }

    async suspend() {
      suspended += 1;
      this.state = 'suspended';
    }
  }

  const fakeDocument = {
    hidden: false,
    addEventListener: (type: string, listener: () => void) => {
      documentListeners.set(type, listener);
    },
    removeEventListener: (type: string) => {
      documentListeners.delete(type);
    },
  };

  (globalThis as unknown as { window: unknown }).window = {
    AudioContext: MockAudioContext,
  };
  (globalThis as unknown as { document: unknown }).document = fakeDocument;
  (globalThis as unknown as { fetch: typeof fetch }).fetch = (async (input: unknown) => {
    fetchUrls.push(String(input));
    return {
      ok: true,
      arrayBuffer: async () => new ArrayBuffer(8),
    };
  }) as unknown as typeof fetch;

  return {
    gainTargets,
    sources,
    fetchUrls,
    fakeDocument,
    getResumed: () => resumed,
    getSuspended: () => suspended,
    emitVisibilityChange: () => documentListeners.get('visibilitychange')?.(),
  };
}

test('music waits for a user gesture and starts the loop on the map', async () => {
  const mock = setupMockMusicBrowser();

  applyMusicSettings({ enabled: true, volume: 0.5 });
  setMusicScene('map');
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(mock.sources.length, 0);
  assert.equal(getMusicDebugState().hasSource, false);

  await initMusicOnUserGesture();

  assert.equal(mock.sources.length, 1);
  assert.equal(mock.sources[0].loop, true);
  assert.deepEqual(mock.sources[0].started, [{ when: 0, offset: 4 }]);
});

test('the album screen uses its own loop from the beginning', async () => {
  const mock = setupMockMusicBrowser();

  applyMusicSettings({ enabled: true, volume: 0.5 });
  setMusicScene('album');
  await initMusicOnUserGesture();

  assert.deepEqual(mock.fetchUrls, ['/audio/music/album-ambient.mp3']);
  assert.equal(mock.sources.length, 1);
  assert.equal(mock.sources[0].loop, true);
  assert.deepEqual(mock.sources[0].started, [{ when: 0, offset: 0 }]);
});

test('switching from the map to the album stops the old loop and starts the new one', async () => {
  const mock = setupMockMusicBrowser();

  applyMusicSettings({ enabled: true, volume: 0.5 });
  setMusicScene('map');
  await initMusicOnUserGesture();
  assert.equal(mock.sources.length, 1);

  setMusicScene('album');
  await new Promise((resolve) => setTimeout(resolve, 10));

  assert.deepEqual(mock.fetchUrls, [
    '/audio/music/map-ambient.mp3',
    '/audio/music/album-ambient.mp3',
  ]);
  assert.equal(mock.sources.length, 2);
  assert.equal(mock.sources[0].stoppedAt, 10.35);
  assert.deepEqual(mock.sources[1].started, [{ when: 0, offset: 0 }]);
  assert.equal(getMusicDebugState().scene, 'album');
  assert.equal(getMusicDebugState().hasSource, true);
});

test('music stays off when disabled and stops when the scene is left', async () => {
  const mock = setupMockMusicBrowser();

  applyMusicSettings({ enabled: false, volume: 0.5 });
  setMusicScene('map');
  await initMusicOnUserGesture();
  assert.equal(mock.sources.length, 0);

  applyMusicSettings({ enabled: true, volume: 0.5 });
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(mock.sources.length, 1);

  setMusicScene(null);
  assert.equal(mock.sources[0].stoppedAt, 10.35);
  assert.equal(getMusicDebugState().hasSource, false);
});

test('music ducks while speech is active and restores afterwards', async () => {
  const mock = setupMockMusicBrowser();

  applyMusicSettings({ enabled: true, volume: 0.5 });
  setMusicScene('album');
  await initMusicOnUserGesture();
  const baseTarget = mock.gainTargets.at(-1);
  assert.equal(baseTarget, 0.5);

  duckMusic('speech');
  assert.equal(isMusicDucked(), true);
  assert.equal(mock.gainTargets.at(-1), 0.1);

  releaseMusicDuck('speech');
  assert.equal(isMusicDucked(), false);
  assert.equal(mock.gainTargets.at(-1), 0.5);

  duckMusic('speech');
  duckMusic('speech');
  releaseMusicDuck('speech');
  assert.equal(isMusicDucked(), false);
});

test('music suspends while the tab is hidden and resumes when visible', async () => {
  const mock = setupMockMusicBrowser();

  applyMusicSettings({ enabled: true, volume: 0.4 });
  setMusicScene('map');
  await initMusicOnUserGesture();
  assert.equal(mock.sources.length, 1);

  mock.fakeDocument.hidden = true;
  mock.emitVisibilityChange();
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(mock.getSuspended(), 1);

  mock.fakeDocument.hidden = false;
  mock.emitVisibilityChange();
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(mock.getResumed(), 1);
  assert.equal(mock.sources.length, 1);
});

test('music volume is clamped to a safe gain range', () => {
  setupMockMusicBrowser();

  setMusicVolume(5);
  assert.equal(getMusicDebugState().volume, 1);
  setMusicVolume(-1);
  assert.equal(getMusicDebugState().volume, 0);
  setMusicVolume(Number.NaN);
  assert.equal(getMusicDebugState().volume, MUSIC_DEFAULT_VOLUME);
  setMusicEnabled(false);
});
