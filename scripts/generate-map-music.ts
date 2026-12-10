/**
 * Generates the original cheerful map loop for Slogomir.
 *
 * The track is synthesized from scratch (no third-party samples or melodies),
 * so the app owns the recording. It is a bright 120 BPM children's tune in
 * C major: bouncy bass, offbeat chords, a marimba melody, soft shaker, kick and
 * woodblock. There is deliberately no sustained high-frequency sine: the old
 * ambient track had a constant 1568 Hz "air" tone that users heard as a
 * whistle, and its slow pads felt like sleep music.
 *
 * Run: npx tsx scripts/generate-map-music.ts
 */
import fs, { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import os from 'node:os';

const SAMPLE_RATE = 44_100;
const BPM = 120;
const BEATS_PER_BAR = 4;
const BARS = 16;
const BEAT_SECONDS = 60 / BPM;
const BAR_SECONDS = BEATS_PER_BAR * BEAT_SECONDS;
const LOOP_SECONDS = BARS * BAR_SECONDS;
/** One extra bar is rendered and wrapped onto the start so decays never cut. */
const TAIL_SECONDS = BAR_SECONDS;
const DURATION_SECONDS = LOOP_SECONDS + TAIL_SECONDS;
const CHANNELS = 2;
const OUT_DIR = path.resolve(process.cwd(), 'public/audio/music');
const OUT_FILE = path.join(OUT_DIR, 'map-ambient.mp3');

type ChordName = 'C' | 'G' | 'Am' | 'F';

type Chord = {
  /** Bass root as a MIDI note. */
  root: number;
  /** Chord stab voicing as MIDI notes. */
  notes: number[];
};

const CHORDS: Record<ChordName, Chord> = {
  C: { root: 48, notes: [60, 64, 67] },
  G: { root: 43, notes: [59, 62, 67] },
  Am: { root: 45, notes: [60, 64, 69] },
  F: { root: 41, notes: [60, 65, 69] },
};

/**
 * C–G–Am–F for the intro and first phrase, then a IV–V lift in the second
 * half, ending on G so the loop resolves back to C.
 */
const PROGRESSION: ChordName[] = [
  'C', 'G', 'Am', 'F',
  'C', 'G', 'Am', 'F',
  'C', 'G', 'F', 'G',
  'F', 'G', 'C', 'G',
];

type MelodyNote = {
  /** Zero-based bar. */
  bar: number;
  /** Zero-based beat inside the bar. */
  beat: number;
  midi: number;
  /** Length in beats, used only to make longer notes ring a little longer. */
  beats: number;
};

/** One-based bar/beat helper so the score below reads like sheet music. */
function m(bar: number, beat: number, midi: number, beats = 0.5): MelodyNote {
  return { bar: bar - 1, beat: beat - 1, midi, beats };
}

/**
 * Original melody. The intro states the hook on beat 3, the first phrase
 * answers it, and the second half lifts an octave before a descending
 * turnaround into the loop.
 */
const MELODY: MelodyNote[] = [
  // Intro, bars 1–4.
  m(1, 3, 76), m(1, 3.5, 79), m(1, 4, 76, 1),
  m(2, 1, 74), m(2, 1.5, 76), m(2, 2, 79, 1), m(2, 3, 76), m(2, 3.5, 74), m(2, 4, 71, 1),
  m(3, 1, 72), m(3, 1.5, 76), m(3, 2, 81, 1), m(3, 3, 79), m(3, 3.5, 76), m(3, 4, 72, 1),
  m(4, 1, 69), m(4, 1.5, 72), m(4, 2, 77, 1), m(4, 3, 76), m(4, 3.5, 74), m(4, 4, 72, 1),

  // First phrase, bars 5–8.
  m(5, 1, 76), m(5, 1.5, 79), m(5, 2, 84, 1), m(5, 3, 81), m(5, 3.5, 79), m(5, 4, 76, 1),
  m(6, 1, 74), m(6, 1.5, 79), m(6, 2, 83, 1), m(6, 3, 81), m(6, 3.5, 79), m(6, 4, 74, 1),
  m(7, 1, 72), m(7, 1.5, 76), m(7, 2, 81, 1), m(7, 3, 79), m(7, 3.5, 76), m(7, 4, 72, 1),
  m(8, 1, 69), m(8, 1.5, 72), m(8, 2, 77, 1), m(8, 3, 79), m(8, 3.5, 81), m(8, 4, 72, 1),

  // Second phrase with a higher answer, bars 9–12.
  m(9, 1, 76), m(9, 1.5, 79), m(9, 2, 84, 1), m(9, 3, 79), m(9, 3.5, 76), m(9, 4, 72, 1),
  m(10, 1, 74), m(10, 1.5, 79), m(10, 2, 83, 1), m(10, 3, 79), m(10, 3.5, 74), m(10, 4, 71, 1),
  m(11, 1, 72), m(11, 1.5, 77), m(11, 2, 81, 1), m(11, 3, 77), m(11, 3.5, 76), m(11, 4, 72, 1),
  m(12, 1, 74), m(12, 1.5, 76), m(12, 2, 79, 1), m(12, 3, 77), m(12, 3.5, 76), m(12, 4, 74, 1),

  // Lift and turnaround, bars 13–16.
  m(13, 1, 81, 1), m(13, 2, 79), m(13, 2.5, 77), m(13, 3, 76, 1), m(13, 4, 77, 1),
  m(14, 1, 79, 1), m(14, 2, 77), m(14, 2.5, 76), m(14, 3, 74, 1), m(14, 4, 71, 1),
  m(15, 1, 72), m(15, 1.5, 76), m(15, 2, 79), m(15, 2.5, 84), m(15, 3, 81, 1), m(15, 4, 79, 1),
  m(16, 1, 81), m(16, 1.5, 79), m(16, 2, 77), m(16, 2.5, 76), m(16, 3, 74), m(16, 3.5, 71), m(16, 4, 67, 1),
];

/** Deterministic white noise for the shaker, so renders are reproducible. */
const NOISE_SECONDS = 2;
const noise = new Float32Array(SAMPLE_RATE * NOISE_SECONDS);
{
  let state = 0x9e3779b9;
  for (let i = 0; i < noise.length; i += 1) {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    noise[i] = (state / 0xffffffff) * 2 - 1;
  }
}

function midiToFreq(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

/** Marimba: sine body plus short fourth/seventh partials for the mallet click. */
function marimba(freq: number, t: number, decay: number): number {
  const attack = Math.min(1, t / 0.004);
  const env = Math.exp(-t / decay);
  const body =
    Math.sin(2 * Math.PI * freq * t) +
    0.24 * Math.exp(-t / 0.055) * Math.sin(2 * Math.PI * 4 * freq * t) +
    0.07 * Math.exp(-t / 0.025) * Math.sin(2 * Math.PI * 7 * freq * t);
  return attack * env * body;
}

/** Warm plucked bass with a quiet sub-octave. */
function bass(freq: number, t: number): number {
  const attack = Math.min(1, t / 0.006);
  const env = Math.exp(-t / 0.22);
  return (
    attack *
    env *
    (Math.sin(2 * Math.PI * freq * t) +
      0.22 * Math.sin(2 * Math.PI * 2 * freq * t) +
      0.06 * Math.sin(2 * Math.PI * 3 * freq * t) +
      0.25 * Math.sin(2 * Math.PI * (freq / 2) * t))
  );
}

/** Short offbeat chord stab. */
function stab(freq: number, t: number): number {
  const attack = Math.min(1, t / 0.004);
  const env = Math.exp(-t / 0.12);
  return (
    attack *
    env *
    (Math.sin(2 * Math.PI * freq * t) +
      0.2 * Math.sin(2 * Math.PI * 2 * freq * t) +
      0.06 * Math.sin(2 * Math.PI * 3 * freq * t))
  );
}

/** Short high-passed noise burst; no sustained high tone. */
function shaker(t: number, noiseOffset: number, sampleIndex: number): number {
  const attack = Math.min(1, t / 0.002);
  const env = Math.exp(-t / 0.035);
  const index = (noiseOffset + sampleIndex) % noise.length;
  const previous = noise[(index - 1 + noise.length) % noise.length];
  return attack * env * (noise[index] - previous);
}

/** Soft woodblock click. */
function woodblock(freq: number, t: number): number {
  const attack = Math.min(1, t / 0.001);
  const env = Math.exp(-t / 0.028);
  return (
    attack *
    env *
    (Math.sin(2 * Math.PI * freq * t) +
      0.35 * Math.sin(2 * Math.PI * 1.5 * freq * t) +
      0.15 * Math.sin(2 * Math.PI * 2.4 * freq * t))
  );
}

function addVoice(
  left: Float32Array,
  right: Float32Array,
  startSeconds: number,
  durationSeconds: number,
  gain: number,
  pan: number,
  voice: (t: number, sampleIndex: number) => number
): void {
  const start = Math.round(startSeconds * SAMPLE_RATE);
  const length = Math.min(Math.round(durationSeconds * SAMPLE_RATE), left.length - start);
  if (length <= 0 || start >= left.length) return;

  const angle = ((pan + 1) * Math.PI) / 4;
  const gainLeft = Math.cos(angle) * gain;
  const gainRight = Math.sin(angle) * gain;

  for (let i = 0; i < length; i += 1) {
    const sample = voice(i / SAMPLE_RATE, i);
    left[start + i] += sample * gainLeft;
    right[start + i] += sample * gainRight;
  }
}

function addKick(
  left: Float32Array,
  right: Float32Array,
  startSeconds: number,
  gain: number
): void {
  const start = Math.round(startSeconds * SAMPLE_RATE);
  const length = Math.min(Math.round(0.22 * SAMPLE_RATE), left.length - start);
  if (length <= 0 || start >= left.length) return;

  let phase = 0;
  for (let i = 0; i < length; i += 1) {
    const t = i / SAMPLE_RATE;
    const freq = 45 + 85 * Math.exp(-t / 0.035);
    phase += (2 * Math.PI * freq) / SAMPLE_RATE;
    const attack = Math.min(1, t / 0.002);
    const sample = Math.sin(phase) * attack * Math.exp(-t / 0.12) * gain;
    left[start + i] += sample * Math.SQRT1_2;
    right[start + i] += sample * Math.SQRT1_2;
  }
}

function buildStereoBuffer(): Float32Array[] {
  const total = Math.round(DURATION_SECONDS * SAMPLE_RATE);
  const left = new Float32Array(total);
  const right = new Float32Array(total);

  let shakerEvent = 0;

  PROGRESSION.forEach((chordName, bar) => {
    const chord = CHORDS[chordName];
    const barStart = bar * BAR_SECONDS;
    const root = midiToFreq(chord.root);
    const fifth = midiToFreq(chord.root + 7);

    // Bouncy bass: root on beats 1 and 3, fifth on the "and" of 2 and 4.
    addVoice(left, right, barStart, 0.55, 0.2, 0, (t) => bass(root, t));
    addVoice(left, right, barStart + 1.5 * BEAT_SECONDS, 0.3, 0.13, 0, (t) => bass(fifth, t));
    addVoice(left, right, barStart + 2 * BEAT_SECONDS, 0.55, 0.2, 0, (t) => bass(root, t));
    addVoice(left, right, barStart + 3.5 * BEAT_SECONDS, 0.3, 0.13, 0, (t) => bass(fifth, t));

    // Offbeat chord stabs on 2 and 4, with lighter pickups between beats.
    const stabAt = (beat: number, gain: number, duration: number) => {
      chord.notes.forEach((midi, index) => {
        const pan = (index - (chord.notes.length - 1) / 2) * 0.35;
        addVoice(left, right, barStart + beat * BEAT_SECONDS, duration, gain, pan, (t) =>
          stab(midiToFreq(midi), t)
        );
      });
    };
    stabAt(1, 0.055, 0.2);
    stabAt(3, 0.055, 0.2);
    stabAt(1.75, 0.028, 0.12);
    stabAt(3.75, 0.028, 0.12);

    // Soft kick on 1 and 3.
    addKick(left, right, barStart, 0.21);
    addKick(left, right, barStart + 2 * BEAT_SECONDS, 0.18);

    // Shaker on every eighth note, accenting the offbeats.
    for (let eighth = 0; eighth < 8; eighth += 1) {
      const at = barStart + eighth * 0.5 * BEAT_SECONDS;
      const accented = eighth % 2 === 1;
      const gain = accented ? 0.022 : 0.012;
      const pan = accented ? 0.38 : -0.38;
      const noiseOffset = (shakerEvent * 7919) % noise.length;
      shakerEvent += 1;
      addVoice(left, right, at, 0.09, gain, pan, (t, i) => shaker(t, noiseOffset, i));
    }

    // The second half gets a light woodblock lift.
    if (bar >= 8) {
      addVoice(left, right, barStart + 3.5 * BEAT_SECONDS, 0.12, 0.05, 0.3, (t) =>
        woodblock(880, t)
      );
    }

    // Small pickup fill into the loop.
    if (bar === 15) {
      addVoice(left, right, barStart + 3.25 * BEAT_SECONDS, 0.1, 0.035, 0.25, (t) =>
        woodblock(1046.5, t)
      );
      addVoice(left, right, barStart + 3.5 * BEAT_SECONDS, 0.1, 0.045, 0.25, (t) =>
        woodblock(1174.66, t)
      );
      addVoice(left, right, barStart + 3.75 * BEAT_SECONDS, 0.1, 0.055, 0.25, (t) =>
        woodblock(1318.51, t)
      );
    }
  });

  // Marimba melody.
  for (const note of MELODY) {
    const at = note.bar * BAR_SECONDS + note.beat * BEAT_SECONDS;
    const decay = Math.min(0.6, 0.25 + 0.18 * note.beats);
    const pan = note.bar % 2 === 0 ? -0.08 : 0.08;
    const duration = Math.max(0.3, note.beats * BEAT_SECONDS + 0.3);
    addVoice(left, right, at, duration, 0.17, pan, (t) =>
      marimba(midiToFreq(note.midi), t, decay)
    );
  }

  return [left, right];
}

function normalize(channels: Float32Array[], target: number): number {
  let peak = 0;
  for (const channel of channels) {
    for (let i = 0; i < channel.length; i += 1) {
      peak = Math.max(peak, Math.abs(channel[i]));
    }
  }
  const gain = peak > 0 ? target / peak : 0;
  for (const channel of channels) {
    for (let i = 0; i < channel.length; i += 1) {
      channel[i] *= gain;
    }
  }
  return peak;
}

function writeWav(filePath: string, channels: Float32Array[]): void {
  const frames = channels[0].length;
  const bytesPerSample = 2;
  const dataSize = frames * CHANNELS * bytesPerSample;
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(CHANNELS, 22);
  buffer.writeUInt32LE(SAMPLE_RATE, 24);
  buffer.writeUInt32LE(SAMPLE_RATE * CHANNELS * bytesPerSample, 28);
  buffer.writeUInt16LE(CHANNELS * bytesPerSample, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  let offset = 44;
  for (let i = 0; i < frames; i += 1) {
    for (let channel = 0; channel < CHANNELS; channel += 1) {
      const value = Math.max(-1, Math.min(1, channels[channel][i]));
      buffer.writeInt16LE(Math.round(value * 32767), offset);
      offset += 2;
    }
  }

  writeFileSync(filePath, buffer);
}

const rendered = buildStereoBuffer();
const loopFrames = Math.round(LOOP_SECONDS * SAMPLE_RATE);
const tailFrames = rendered[0].length - loopFrames;

// Wrap the extra bar onto the beginning of the loop. This keeps the decay of
// the last notes continuous across the seam instead of cutting them off.
const loopChannels = rendered.map((channel) => {
  const loop = channel.slice(0, loopFrames);
  for (let i = 0; i < tailFrames; i += 1) {
    loop[i] += channel[loopFrames + i];
  }
  return loop;
});

const peakBeforeNormalize = normalize(loopChannels, 0.82);

// Verify that the wrapped tail has decayed to silence by the end of the extra bar.
let tailPeak = 0;
for (let i = Math.round((TAIL_SECONDS - 0.05) * SAMPLE_RATE); i < tailFrames; i += 1) {
  tailPeak = Math.max(tailPeak, Math.abs(rendered[0][loopFrames + i]));
}

mkdirSync(OUT_DIR, { recursive: true });
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'slogomir-map-music-'));
const wavPath = path.join(tempDir, 'map.wav');
writeWav(wavPath, loopChannels);

try {
  // Cheerful but still background-friendly: about 4 dB louder than the old
  // ambient loop, with no limiter pumping and a safe true peak.
  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-hide_banner',
      '-loglevel',
      'error',
      '-i',
      wavPath,
      '-af',
      'loudnorm=I=-20:TP=-1.5:LRA=7',
      '-ar',
      String(SAMPLE_RATE),
      '-ac',
      String(CHANNELS),
      '-c:a',
      'libmp3lame',
      '-b:a',
      '128k',
      '-write_xing',
      '1',
      OUT_FILE,
    ],
    { stdio: 'inherit' }
  );
} finally {
  rmSync(tempDir, { recursive: true, force: true });
}

console.log(`Wrote ${OUT_FILE}`);
console.log(`Loop: ${LOOP_SECONDS}s at ${BPM} BPM, ${BARS} bars, C major`);
console.log(`Peak before loudness normalization: ${peakBeforeNormalize.toFixed(3)}`);
console.log(`Wrapped-tail peak in the last 50 ms: ${tailPeak.toExponential(2)}`);
