import { PHONEMES, SYLLABLES } from '../engine/curriculum';
import { getAiAuthHeaders } from './accountSession';
import { duckMusic, releaseMusicDuck } from './audioDirector';
import { LOCAL_PHRASE_CLIPS } from './localSpeechManifest';
import { clearSpeechCacheMemoryForTests, getCachedSpeechAudio, setCachedSpeechAudio } from './speechCache';

export type RussianSpeechKind = 'default' | 'phoneme' | 'syllable' | 'word' | 'sentence' | 'child';

let audioCtx: AudioContext | null = null;
let audioInitialized = false;
let activeUtterance: SpeechSynthesisUtterance | null = null;
let activeSourceNode: AudioBufferSourceNode | null = null;
let activeHtmlAudio: HTMLAudioElement | null = null;
let activeSequenceAudio: HTMLAudioElement | null = null;
let activeSequenceResolve: (() => void) | null = null;
let sequenceToken = 0;
let speakTimer: ReturnType<typeof setTimeout> | null = null;
let currentPlaybackSeq = 0;
let cachedVoices: SpeechSynthesisVoice[] = [];
let lastPositiveChimeAt = 0;
let lastPositiveChimeKind: 'success' | 'celebrate' | null = null;
let uiSoundsEnabled = true;
const clientAudioCache = new Map<string, ArrayBuffer>();

export type AudioInitState = 'uninitialized' | 'ready' | 'unavailable';

type SpeechListener = (text: string | null) => void;
const listeners = new Set<SpeechListener>();

type AudioInitListener = (state: AudioInitState) => void;
const initListeners = new Set<AudioInitListener>();

function notifyListeners(text: string | null): void {
  if (text) {
    duckMusic('speech');
  } else {
    releaseMusicDuck('speech');
  }
  listeners.forEach((fn) => fn(text));
}

export function setUiSoundsEnabled(enabled: boolean): void {
  uiSoundsEnabled = enabled;
}

export function areUiSoundsEnabled(): boolean {
  return uiSoundsEnabled;
}

function notifyInitListeners(state: AudioInitState): void {
  initListeners.forEach((fn) => fn(state));
}

export function subscribeSpeechStatus(listener: SpeechListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function subscribeAudioInit(listener: AudioInitListener): () => void {
  initListeners.add(listener);
  return () => {
    initListeners.delete(listener);
  };
}

export function isAudioInitialized(): boolean {
  return audioInitialized && (!audioCtx || audioCtx.state === 'running');
}

export function getAudioInitState(): AudioInitState {
  if (typeof window === 'undefined') return 'unavailable';
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx && !('speechSynthesis' in window)) return 'unavailable';
  return isAudioInitialized() ? 'ready' : 'uninitialized';
}

function refreshVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const voices = window.speechSynthesis.getVoices();
  if (voices.length > 0) {
    cachedVoices = voices;
  }
  return cachedVoices;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  refreshVoices();
  window.speechSynthesis.addEventListener?.('voiceschanged', () => {
    refreshVoices();
  });
}

function getOrCreateAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  return audioCtx;
}

/**
 * Explicit audio initialization triggered on first user interaction in any component.
 * Creates/resumes Web AudioContext with a 1-sample silent unlock buffer and warms up SpeechSynthesis.
 */
export async function initAudioOnUserGesture(): Promise<AudioInitState> {
  if (typeof window === 'undefined') return 'unavailable';

  let webAudioOk = false;
  const ctx = getOrCreateAudioContext();
  if (ctx) {
    try {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      // Play a silent 1-sample buffer inside user gesture stack (Safari / iOS / Chrome unlock)
      const buffer = ctx.createBuffer(1, 1, 22050);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start(0);

      webAudioOk = ctx.state === 'running';
    } catch {
      webAudioOk = false;
    }
  }

  let ttsOk = false;
  if ('speechSynthesis' in window) {
    try {
      refreshVoices();
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
      ttsOk = true;
    } catch {
      ttsOk = false;
    }
  }

  if (webAudioOk || ttsOk) {
    audioInitialized = true;
    notifyInitListeners('ready');
    return 'ready';
  }

  notifyInitListeners('unavailable');
  return 'unavailable';
}

/**
 * Ensures AudioContext is initialized and running before any audio operation executes.
 */
async function ensureRunningAudioContext(): Promise<AudioContext | null> {
  if (!isAudioInitialized()) {
    await initAudioOnUserGesture();
  }
  const ctx = getOrCreateAudioContext();
  if (!ctx) return null;
  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      return null;
    }
  }
  return ctx.state === 'running' ? ctx : null;
}

/** Reset helper for deterministic unit tests */
export function __resetAudioForTests(): void {
  audioInitialized = false;
  audioCtx = null;
  activeUtterance = null;
  activeSourceNode = null;
  activeHtmlAudio = null;
  currentPlaybackSeq = 0;
  ttsCooldownUntil = 0;
  lastPositiveChimeAt = 0;
  lastPositiveChimeKind = null;
  uiSoundsEnabled = true;
  clientAudioCache.clear();
  clearSpeechCacheMemoryForTests();
  if (speakTimer) {
    clearTimeout(speakTimer);
    speakTimer = null;
  }
}

export type ChimeKind = 'success' | 'tap' | 'gentle' | 'celebrate';

/**
 * Plays an interface chime using the parent's dedicated "interface sounds"
 * preference. Speech remains controlled separately by `soundEnabled`.
 */
export function playUiChime(kind: ChimeKind): void {
  playSoftChime(kind, uiSoundsEnabled);
}

export function playSoftChime(kind: ChimeKind, enabled: boolean): void {
  if (!enabled || typeof window === 'undefined') return;

  let effectiveNotes: number[] | null = null;
  if (kind === 'success' || kind === 'celebrate') {
    const nowMs = Date.now();
    const withinWindow = nowMs - lastPositiveChimeAt < 120;
    if (withinWindow && (kind === 'success' || lastPositiveChimeKind === 'celebrate')) {
      return;
    }
    if (withinWindow && kind === 'celebrate' && lastPositiveChimeKind === 'success') {
      // Upgrade an in-flight success chime with bright top arpeggio sparkle instead of overlapping base notes
      effectiveNotes = [1046.5, 1318.51];
    }
    lastPositiveChimeAt = nowMs;
    lastPositiveChimeKind = kind;
  }

  const scheduleNotes = (ctx: AudioContext) => {
    try {
      const now = ctx.currentTime;
      const notes =
        effectiveNotes ??
        (kind === 'celebrate'
          ? [523.25, 659.25, 783.99, 1046.5]
          : kind === 'success'
            ? [523.25, 659.25, 783.99]
            : kind === 'tap'
              ? [440]
              : [349.23, 392]);
      const baseOffset = effectiveNotes ? 0.24 : 0;

      notes.forEach((freq, idx) => {
        const startAt = now + baseOffset + idx * 0.08;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, startAt);

        gain.gain.setValueAtTime(0.001, startAt);
        gain.gain.exponentialRampToValueAtTime(0.08, startAt + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.24);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startAt);
        osc.stop(startAt + 0.26);
      });
    } catch {
      // Ignore Web Audio errors
    }
  };

  if (isAudioInitialized() && audioCtx?.state === 'running') {
    scheduleNotes(audioCtx);
    return;
  }

  void ensureRunningAudioContext().then((ctx) => {
    if (ctx) {
      scheduleNotes(ctx);
    }
  });
}

export type AdventureSfxKind =
  | 'jump'
  | 'land'
  | 'bounce'
  | 'acorn'
  | 'gateOpen'
  | 'mergeStep'
  | 'finish';

/**
 * Plays distinct soft synthesized SFX for «Тропа Умки», gated by the parent's
 * separate UI sounds preference (`uiSoundsEnabled`).
 */
export function playAdventureSfx(kind: AdventureSfxKind): void {
  if (!uiSoundsEnabled || typeof window === 'undefined') return;

  const schedule = (ctx: AudioContext) => {
    try {
      const now = ctx.currentTime;
      const playTone = (
        type: OscillatorType,
        freqStart: number,
        freqEnd: number,
        offset: number,
        duration: number,
        peakGain: number
      ) => {
        const startAt = now + offset;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freqStart, startAt);
        if (Math.abs(freqEnd - freqStart) > 1) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), startAt + duration);
        }
        gain.gain.setValueAtTime(0.001, startAt);
        gain.gain.exponentialRampToValueAtTime(peakGain, startAt + Math.min(0.02, duration * 0.25));
        gain.gain.exponentialRampToValueAtTime(0.001, startAt + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startAt);
        osc.stop(startAt + duration + 0.02);
      };

      switch (kind) {
        case 'jump':
          playTone('sine', 260, 470, 0, 0.12, 0.05);
          break;
        case 'land':
          playTone('triangle', 155, 92, 0, 0.07, 0.035);
          break;
        case 'bounce':
          playTone('sine', 210, 580, 0, 0.14, 0.085);
          playTone('sine', 580, 450, 0.12, 0.12, 0.055);
          break;
        case 'acorn':
          playTone('sine', 783.99, 783.99, 0, 0.16, 0.07);
          playTone('sine', 1046.5, 1046.5, 0.06, 0.2, 0.08);
          playTone('triangle', 1318.51, 1318.51, 0.12, 0.18, 0.045);
          break;
        case 'mergeStep':
          playTone('triangle', 523.25, 587.33, 0, 0.14, 0.075);
          break;
        case 'gateOpen':
          [392, 493.88, 587.33, 783.99].forEach((freq, idx) => {
            playTone('sine', freq, freq, idx * 0.065, 0.28, 0.07);
          });
          break;
        case 'finish':
          [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((freq, idx) => {
            playTone('sine', freq, freq, idx * 0.085, 0.34, 0.085);
          });
          break;
      }
    } catch {
      // Ignore Web Audio errors
    }
  };

  if (isAudioInitialized() && audioCtx?.state === 'running') {
    schedule(audioCtx);
    return;
  }

  void ensureRunningAudioContext().then((ctx) => {
    if (ctx) schedule(ctx);
  });
}

function cancelActiveSequence(): void {
  sequenceToken++;
  const audio = activeSequenceAudio;
  const resolve = activeSequenceResolve;
  activeSequenceAudio = null;
  activeSequenceResolve = null;
  if (audio) {
    try {
      audio.pause();
      audio.currentTime = 0;
      audio.src = '';
    } catch {
      // ignore
    }
  }
  resolve?.();
}

export function stopActiveSpeech(): void {
  const hadActive = Boolean(activeSequenceAudio || activeSourceNode || activeHtmlAudio || activeUtterance);
  cancelActiveSequence();
  releaseMusicDuck('speech');
  if (speakTimer) {
    clearTimeout(speakTimer);
    speakTimer = null;
  }
  if (activeSourceNode) {
    try {
      activeSourceNode.stop();
      activeSourceNode.disconnect();
    } catch {
      // ignore
    }
    activeSourceNode = null;
  }
  if (activeHtmlAudio) {
    try {
      activeHtmlAudio.pause();
      activeHtmlAudio.src = '';
    } catch {
      // ignore
    }
    activeHtmlAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // ignore
    }
  }
  activeUtterance = null;
  if (hadActive) {
    notifyListeners(null);
  }
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

async function playWavBuffer(wavBuffer: ArrayBuffer, playbackSeq: number): Promise<boolean> {
  if (playbackSeq !== currentPlaybackSeq) return false;

  const ctx = await ensureRunningAudioContext();
  if (ctx && typeof ctx.decodeAudioData === 'function') {
    try {
      const decoded = await ctx.decodeAudioData(wavBuffer.slice(0));
      if (playbackSeq !== currentPlaybackSeq) return false;
      const source = ctx.createBufferSource();
      source.buffer = decoded;
      source.connect(ctx.destination);
      activeSourceNode = source;
      source.onended = () => {
        if (activeSourceNode === source) {
          activeSourceNode = null;
        }
        if (playbackSeq === currentPlaybackSeq) {
          notifyListeners(null);
        }
      };
      source.start(0);
      return true;
    } catch {
      // Fall through to HTMLAudioElement playback
    }
  }

  if (typeof Audio !== 'undefined' && typeof URL !== 'undefined' && typeof Blob !== 'undefined') {
    try {
      const header = new Uint8Array(wavBuffer.slice(0, 4));
      const isWav =
        header.length >= 4 &&
        header[0] === 0x52 &&
        header[1] === 0x49 &&
        header[2] === 0x46 &&
        header[3] === 0x46;
      const blob = new Blob([wavBuffer], { type: isWav ? 'audio/wav' : 'audio/mpeg' });
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      activeHtmlAudio = audio;
      audio.onended = () => {
        URL.revokeObjectURL(url);
        if (activeHtmlAudio === audio) activeHtmlAudio = null;
        if (playbackSeq === currentPlaybackSeq) notifyListeners(null);
      };
      audio.onerror = () => {
        URL.revokeObjectURL(url);
        if (activeHtmlAudio === audio) activeHtmlAudio = null;
        if (playbackSeq === currentPlaybackSeq) notifyListeners(null);
      };
      await audio.play();
      return true;
    } catch {
      return false;
    }
  }

  return false;
}

function speakViaBrowserTts(text: string, rate: number, playbackSeq: number): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    setTimeout(() => {
      if (playbackSeq === currentPlaybackSeq) notifyListeners(null);
    }, 1200);
    return;
  }

  try {
    const synth = window.speechSynthesis;
    const voices = refreshVoices();
    const ruVoice =
      voices.find((v) => v.lang.toLowerCase().startsWith('ru') && v.localService) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('ru-ru')) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('ru'));

    const runSpeak = () => {
      if (playbackSeq !== currentPlaybackSeq) return;
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = ruVoice ? ruVoice.lang : 'ru-RU';
      utter.rate = rate;
      utter.pitch = 1.04;
      utter.volume = 1;
      if (ruVoice) {
        utter.voice = ruVoice;
      }

      utter.onend = () => {
        activeUtterance = null;
        if (playbackSeq === currentPlaybackSeq) {
          notifyListeners(null);
        }
      };

      utter.onerror = () => {
        activeUtterance = null;
        if (playbackSeq === currentPlaybackSeq) {
          notifyListeners(null);
        }
      };

      activeUtterance = utter;
      if (synth.paused) {
        synth.resume();
      }
      synth.speak(utter);
    };

    if (synth.speaking || synth.pending) {
      synth.cancel();
      speakTimer = setTimeout(runSpeak, 50);
    } else {
      runSpeak();
    }
  } catch {
    if (playbackSeq === currentPlaybackSeq) notifyListeners(null);
  }
}

const inFlightTts = new Map<string, Promise<ArrayBuffer | null>>();
let ttsCooldownUntil = 0;

/** Returns a bundled clip for the fixed phonics curriculum, bypassing AI TTS entirely. */
export function getLocalSpeechClipPath(text: string, kind: RussianSpeechKind): string | null {
  const normalized = text.trim().toLowerCase();

  if (kind === 'phoneme') {
    const phoneme = PHONEMES.find(
      (unit) =>
        unit.soundCue.toLowerCase() === normalized || unit.letter.toLowerCase() === normalized
    );
    return phoneme ? `/audio/speech/${phoneme.id}.wav` : (LOCAL_PHRASE_CLIPS[normalized] ?? null);
  }

  if (kind === 'syllable') {
    const syllable = SYLLABLES.find(
      (unit) =>
        unit.syllable.toLowerCase() === normalized || unit.mergeCue.toLowerCase() === normalized
    );
    if (syllable) {
      const isMergeCue = syllable.mergeCue.toLowerCase() === normalized;
      return `/audio/speech/${syllable.id}${isMergeCue ? '_merge' : ''}.wav`;
    }

    const extraWordSyllables: Record<string, string> = {
      ло: 'syl_lo',
      до: 'syl_do',
      мон: 'syl_mon',
    };
    if (extraWordSyllables[normalized]) {
      return `/audio/speech/${extraWordSyllables[normalized]}.wav`;
    }

    // One-letter tiles such as ДОМ → «М» and КОТ → «Т» reuse their phoneme clip.
    const phoneme = PHONEMES.find(
      (unit) =>
        unit.letter.toLowerCase() === normalized || unit.soundCue.toLowerCase() === normalized
    );
    return phoneme ? `/audio/speech/${phoneme.id}.wav` : (LOCAL_PHRASE_CLIPS[normalized] ?? null);
  }

  return LOCAL_PHRASE_CLIPS[normalized] ?? null;
}

function getSpeechCacheKey(trimmed: string, rate: number, kind: RussianSpeechKind): string {
  const localPath = getLocalSpeechClipPath(trimmed, kind);
  if (localPath) return `local:${localPath}`;
  return `remote:${kind}:${rate.toFixed(2)}:${trimmed.toLowerCase()}`;
}

async function fetchSpeechWavBuffer(
  trimmed: string,
  rate: number,
  kind: RussianSpeechKind
): Promise<ArrayBuffer | null> {
  const localPath = getLocalSpeechClipPath(trimmed, kind);
  const cacheKey = getSpeechCacheKey(trimmed, rate, kind);
  const cached = clientAudioCache.get(cacheKey);
  if (cached) return cached;

  // A remote API cooldown must never disable bundled curriculum audio.
  if (!localPath && Date.now() < ttsCooldownUntil) return null;

  // Reuse a previously generated phrase/name after reloads and across sessions.
  if (!localPath) {
    const persistent = await getCachedSpeechAudio(cacheKey);
    if (persistent) {
      if (clientAudioCache.size >= 150) {
        const firstKey = clientAudioCache.keys().next().value;
        if (firstKey) clientAudioCache.delete(firstKey);
      }
      clientAudioCache.set(cacheKey, persistent);
      return persistent;
    }
  }

  const existing = inFlightTts.get(cacheKey);
  if (existing) return existing;

  if (typeof fetch !== 'function') return null;

  // Runtime TTS is a licensed server feature. Signed-out users keep all
  // bundled curriculum audio and gracefully fall back to browser speech.
  const authHeaders = localPath ? {} : getAiAuthHeaders();
  if (!localPath && !authHeaders.Authorization) return null;

  const remoteSignal =
    typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
      ? AbortSignal.timeout(12_000)
      : undefined;

  const request = localPath
    ? fetch(localPath).then(async (res) => (res.ok ? res.arrayBuffer() : null))
    : fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({ text: trimmed, speed: rate, kind }),
        signal: remoteSignal,
      }).then(async (res) => {
        if (res.status === 401 || res.status === 403) {
          ttsCooldownUntil = Date.now() + 5 * 60_000;
          return null;
        }
        if (res.status === 429 || res.status === 503 || !res.ok) {
          ttsCooldownUntil = Date.now() + 30_000;
          return null;
        }
        const data = (await res.json()) as {
          audioBase64?: string | null;
          fallback?: string;
          reason?: string;
        };
        if (!data.audioBase64 || data.fallback === 'browser') {
          const isAuthOrConfigIssue =
            data.reason === 'tts_unconfigured' || data.reason === 'tts_auth_unavailable';
          ttsCooldownUntil = Date.now() + (isAuthOrConfigIssue ? 5 * 60_000 : 30_000);
          return null;
        }
        return base64ToArrayBuffer(data.audioBase64);
      });

  const promise = request
    .then((wavBuffer) => {
      if (!wavBuffer) return null;
      if (clientAudioCache.size >= 150) {
        const firstKey = clientAudioCache.keys().next().value;
        if (firstKey) clientAudioCache.delete(firstKey);
      }
      clientAudioCache.set(cacheKey, wavBuffer);
      if (!localPath) {
        void setCachedSpeechAudio(cacheKey, wavBuffer);
      }
      return wavBuffer;
    })
    .catch(() => null)
    .finally(() => {
      inFlightTts.delete(cacheKey);
    });

  inFlightTts.set(cacheKey, promise);
  return promise;
}

export function prefetchRussianSpeech(
  texts: string[],
  enabled: boolean,
  slow = true,
  kind: RussianSpeechKind = 'default'
): void {
  if (!enabled || typeof window === 'undefined' || typeof fetch !== 'function') return;
  const unique = Array.from(new Set(texts.map((t) => t.trim()).filter(Boolean)));
  const rate = slow ? 0.72 : 0.85;
  void (async () => {
    for (const trimmed of unique) {
      const cacheKey = getSpeechCacheKey(trimmed, rate, kind);
      if (!clientAudioCache.has(cacheKey) && !inFlightTts.has(cacheKey)) {
        await fetchSpeechWavBuffer(trimmed, rate, kind);
      }
    }
  })();
}

/** Plays a sequence of bundled local clips, waiting for each one to finish. */
export async function playLocalSpeechSequence(
  paths: string[],
  enabled = true
): Promise<void> {
  if (!enabled || typeof Audio === 'undefined') return;
  stopActiveSpeech();
  const token = ++sequenceToken;
  const duckReason = `sequence:${token}`;
  if (paths.length > 0) {
    duckMusic(duckReason);
    notifyListeners('sequence');
  }
  try {
    for (const path of paths) {
      if (token !== sequenceToken) return;
      await new Promise<void>((resolve) => {
        const audio = new Audio(path);
        activeSequenceAudio = audio;
        activeSequenceResolve = resolve;
        const done = () => {
          if (activeSequenceAudio === audio) activeSequenceAudio = null;
          if (activeSequenceResolve === resolve) activeSequenceResolve = null;
          resolve();
        };
        audio.onended = done;
        audio.onerror = done;
        audio.play().catch(done);
      });
    }
  } finally {
    releaseMusicDuck(duckReason);
    if (token === sequenceToken) {
      notifyListeners(null);
    }
  }
}

export function speakRussian(
  text: string,
  enabled: boolean,
  rate = 0.85,
  kind: RussianSpeechKind = 'default'
): void {
  if (!enabled || typeof window === 'undefined') return;

  const trimmed = text.trim();
  if (!trimmed) return;

  // Explicit audio initialization check on interaction before playing speech
  if (!isAudioInitialized()) {
    void initAudioOnUserGesture();
  }

  stopActiveSpeech();
  const playbackSeq = ++currentPlaybackSeq;
  notifyListeners(trimmed);

  const normalizedRate = Math.max(0.5, Math.min(1.2, rate));
  const cacheKey = getSpeechCacheKey(trimmed, normalizedRate, kind);
  const cached = clientAudioCache.get(cacheKey);
  if (cached) {
    void playWavBuffer(cached, playbackSeq).then((played) => {
      if (!played && playbackSeq === currentPlaybackSeq) {
        speakViaBrowserTts(trimmed, rate, playbackSeq);
      }
    });
    return;
  }

  // Bundled phonics clips bypass AI; other text uses Polza via /api/tts with browser fallback.
  if (typeof fetch === 'function') {
    void fetchSpeechWavBuffer(trimmed, normalizedRate, kind).then(async (wavBuffer) => {
      if (!wavBuffer) {
        if (playbackSeq === currentPlaybackSeq) {
          speakViaBrowserTts(trimmed, rate, playbackSeq);
        }
        return;
      }
      const played = await playWavBuffer(wavBuffer, playbackSeq);
      if (!played && playbackSeq === currentPlaybackSeq) {
        speakViaBrowserTts(trimmed, rate, playbackSeq);
      }
    });
  } else {
    speakViaBrowserTts(trimmed, rate, playbackSeq);
  }
}

export interface SpeechRecognitionHandle {
  stop: () => void;
  supported: boolean;
}

export function startRussianRecognition(callbacks: {
  onResult: (transcript: string, confidence: number) => void;
  onError: (reason: string) => void;
  onEnd: () => void;
}): SpeechRecognitionHandle {
  if (typeof window === 'undefined') {
    return { stop: () => {}, supported: false };
  }

  const Win = window as unknown as {
    SpeechRecognition?: new () => {
      lang: string;
      interimResults: boolean;
      maxAlternatives: number;
      onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string; confidence: number }>> }) => void) | null;
      onerror: ((e: { error: string }) => void) | null;
      onend: (() => void) | null;
      start: () => void;
      stop: () => void;
    };
    webkitSpeechRecognition?: new () => {
      lang: string;
      interimResults: boolean;
      maxAlternatives: number;
      onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string; confidence: number }>> }) => void) | null;
      onerror: ((e: { error: string }) => void) | null;
      onend: (() => void) | null;
      start: () => void;
      stop: () => void;
    };
  };

  const Rec = Win.SpeechRecognition || Win.webkitSpeechRecognition;
  if (!Rec) {
    return { stop: () => {}, supported: false };
  }

  try {
    const recognition = new Rec();
    recognition.lang = 'ru-RU';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      const first = event.results?.[0]?.[0];
      if (first) {
        callbacks.onResult(first.transcript ?? '', first.confidence ?? 0.6);
      } else {
        callbacks.onResult('', 0.2);
      }
    };

    recognition.onerror = (event) => {
      callbacks.onError(event.error || 'audio-capture');
    };

    recognition.onend = () => {
      callbacks.onEnd();
    };

    recognition.start();
    return {
      stop: () => {
        try {
          recognition.stop();
        } catch {
          // ignore
        }
      },
      supported: true,
    };
  } catch {
    return { stop: () => {}, supported: false };
  }
}
