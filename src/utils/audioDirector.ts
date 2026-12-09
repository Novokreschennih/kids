/**
 * Central music director.
 *
 * Music is deliberately a separate audio bus from speech and interface
 * chimes: it only plays on calm screens (map and album), fades out while
 * speech is active, pauses when the tab is hidden and never starts before a
 * real user gesture. The track is an original synthesized loop, so there are
 * no third-party music licensing obligations.
 */

export type MusicScene = 'map' | 'album';

export const MUSIC_DEFAULT_VOLUME = 0.4;

const MUSIC_URL = '/audio/music/map-ambient.mp3';
/** Skip the crossfaded intro on first start so music becomes audible quickly. */
const MUSIC_START_OFFSET_SECONDS = 4;
const MUSIC_DUCK_FACTOR = 0.2;
const FADE_TIME_CONSTANT = 0.08;
const STOP_FADE_SECONDS = 0.35;

let context: AudioContext | null = null;
let musicGain: GainNode | null = null;
let musicBuffer: AudioBuffer | null = null;
let musicSource: AudioBufferSourceNode | null = null;
let loadPromise: Promise<AudioBuffer | null> | null = null;
let userActivated = false;
let pageHidden = typeof document !== 'undefined' ? document.hidden === true : false;
let currentScene: MusicScene | null = null;
let musicEnabled = false;
let musicVolume = MUSIC_DEFAULT_VOLUME;
const duckReasons = new Set<string>();
let visibilityListenerAttached = false;

export function clampMusicVolume(value: number): number {
  if (!Number.isFinite(value)) return MUSIC_DEFAULT_VOLUME;
  return Math.min(1, Math.max(0, value));
}

function isDucked(): boolean {
  return duckReasons.size > 0;
}

function targetGain(): number {
  if (!musicEnabled || currentScene === null) return 0;
  const base = clampMusicVolume(musicVolume);
  return isDucked() ? base * MUSIC_DUCK_FACTOR : base;
}

function shouldPlay(): boolean {
  return userActivated && musicEnabled && currentScene !== null && !pageHidden;
}

function getOrCreateContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;

  if (!context) {
    try {
      context = new Ctx();
      musicGain = context.createGain();
      musicGain.gain.value = 0;
      musicGain.connect(context.destination);
    } catch {
      context = null;
      musicGain = null;
      return null;
    }
  }

  if (!visibilityListenerAttached && typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange);
    visibilityListenerAttached = true;
  }

  return context;
}

function applyGain(): void {
  if (!context || !musicGain) return;
  const now = context.currentTime;
  try {
    musicGain.gain.cancelScheduledValues(now);
    musicGain.gain.setTargetAtTime(targetGain(), now, FADE_TIME_CONSTANT);
  } catch {
    // Older Web Audio implementations may not support scheduling; fall back
    // to an immediate change rather than losing music entirely.
    try {
      musicGain.gain.value = targetGain();
    } catch {
      // Ignore.
    }
  }
}

function handleVisibilityChange(): void {
  if (typeof document === 'undefined') return;
  pageHidden = document.hidden === true;
  if (!context) return;

  if (pageHidden) {
    if (context.state === 'running') {
      void context.suspend().catch(() => undefined);
    }
    return;
  }

  if (!shouldPlay()) return;
  void context
    .resume()
    .then(() => ensureMusicSource())
    .catch(() => undefined);
}

async function loadMusicBuffer(ctx: AudioContext): Promise<AudioBuffer | null> {
  if (musicBuffer) return musicBuffer;
  if (loadPromise) return loadPromise;

  loadPromise = fetch(MUSIC_URL)
    .then((res) => (res.ok ? res.arrayBuffer() : null))
    .then((raw) => (raw ? ctx.decodeAudioData(raw) : null))
    .then((buffer) => {
      if (buffer) musicBuffer = buffer;
      return buffer;
    })
    .catch(() => null)
    .finally(() => {
      loadPromise = null;
    });

  return loadPromise;
}

async function ensureMusicSource(): Promise<void> {
  if (!shouldPlay()) return;
  const ctx = getOrCreateContext();
  if (!ctx) return;

  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      return;
    }
  }
  if (!shouldPlay()) return;

  const buffer = await loadMusicBuffer(ctx);
  if (!buffer || !shouldPlay() || musicSource) return;

  try {
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.onended = () => {
      if (musicSource === source) musicSource = null;
    };
    if (musicGain) source.connect(musicGain);
    applyGain();
    source.start(0, buffer.duration > MUSIC_START_OFFSET_SECONDS ? MUSIC_START_OFFSET_SECONDS : 0);
    musicSource = source;
  } catch {
    musicSource = null;
  }
}

function stopMusicSource(): void {
  const source = musicSource;
  musicSource = null;
  if (!source) {
    applyGain();
    return;
  }

  const ctx = context;
  if (ctx) {
    try {
      const now = ctx.currentTime;
      musicGain?.gain.cancelScheduledValues(now);
      musicGain?.gain.setTargetAtTime(0, now, 0.06);
      source.stop(now + STOP_FADE_SECONDS);
      return;
    } catch {
      // Fall through to an immediate stop.
    }
  }

  try {
    source.stop();
  } catch {
    // Ignore.
  }
  applyGain();
}

export function setMusicEnabled(enabled: boolean): void {
  if (musicEnabled === enabled) return;
  musicEnabled = enabled;
  if (!enabled) {
    stopMusicSource();
  } else {
    applyGain();
    void ensureMusicSource();
  }
}

export function setMusicVolume(volume: number): void {
  const next = clampMusicVolume(volume);
  if (musicVolume === next) return;
  musicVolume = next;
  applyGain();
}

export function setMusicScene(scene: MusicScene | null): void {
  if (currentScene === scene) return;
  currentScene = scene;
  if (!scene) {
    stopMusicSource();
  } else {
    void ensureMusicSource();
  }
}

export function applyMusicSettings(settings: { enabled: boolean; volume: number }): void {
  setMusicVolume(settings.volume);
  setMusicEnabled(settings.enabled);
}

/** Must be called from a real user gesture to satisfy browser autoplay rules. */
export async function initMusicOnUserGesture(): Promise<void> {
  userActivated = true;
  const ctx = getOrCreateContext();
  if (!ctx) return;

  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      return;
    }
  }
  await ensureMusicSource();
}

/**
 * Lowers music while speech, TTS or a bundled clip sequence is playing.
 * Reasons are reference-counted so overlapping speech cannot unmute music
 * before the last phrase finishes.
 */
export function duckMusic(reason: string): void {
  if (duckReasons.has(reason)) return;
  duckReasons.add(reason);
  applyGain();
}

export function releaseMusicDuck(reason: string): void {
  if (!duckReasons.delete(reason)) return;
  applyGain();
}

export function isMusicDucked(): boolean {
  return isDucked();
}

export function getMusicDebugState(): {
  enabled: boolean;
  volume: number;
  scene: MusicScene | null;
  hasSource: boolean;
  ducked: boolean;
  hidden: boolean;
} {
  return {
    enabled: musicEnabled,
    volume: musicVolume,
    scene: currentScene,
    hasSource: musicSource !== null,
    ducked: isDucked(),
    hidden: pageHidden,
  };
}

/** Reset helper for deterministic unit tests. */
export function __resetAudioDirectorForTests(): void {
  try {
    musicSource?.stop();
  } catch {
    // Ignore.
  }
  if (typeof document !== 'undefined' && visibilityListenerAttached) {
    document.removeEventListener('visibilitychange', handleVisibilityChange);
  }
  visibilityListenerAttached = false;
  context = null;
  musicGain = null;
  musicBuffer = null;
  musicSource = null;
  loadPromise = null;
  userActivated = false;
  pageHidden = false;
  currentScene = null;
  musicEnabled = false;
  musicVolume = MUSIC_DEFAULT_VOLUME;
  duckReasons.clear();
}
