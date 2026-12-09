/**
 * Generates the original ambient loop used on the map and album screens.
 *
 * The track is synthesized from scratch (no third-party samples), so the app
 * owns the recording. It is intentionally quiet, slow and lyric-free: the
 * music must never compete with speech or phonics tasks.
 *
 * Run: npx tsx scripts/generate-ambient-music.ts
 */
import fs, { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import os from 'node:os';

const SAMPLE_RATE = 32_000;
const LOOP_SECONDS = 32;
const CROSSFADE_SECONDS = 4;
/** Four extra seconds are rendered so the loop can be crossfaded without a seam. */
const DURATION_SECONDS = LOOP_SECONDS + CROSSFADE_SECONDS;
const CHANNELS = 2;
const OUT_DIR = path.resolve(process.cwd(), 'public/audio/music');
const OUT_FILE = path.join(OUT_DIR, 'map-ambient.mp3');

type Chord = {
  start: number;
  end: number;
  notes: number[];
  /** Relative weight of each note in the pad. */
  weights: number[];
};

const C_MAJOR = [130.81, 164.81, 196.0, 246.94, 293.66];
const A_MINOR = [110.0, 130.81, 164.81, 196.0, 246.94];
const F_MAJOR = [87.31, 110.0, 130.81, 164.81, 220.0];
const G_MAJOR = [98.0, 123.47, 146.83, 164.81, 196.0];

const CHORDS: Chord[] = [
  { start: 0, end: 8, notes: C_MAJOR, weights: [1, 0.8, 0.7, 0.5, 0.35] },
  { start: 8, end: 16, notes: A_MINOR, weights: [1, 0.8, 0.7, 0.5, 0.35] },
  { start: 16, end: 24, notes: F_MAJOR, weights: [1, 0.8, 0.7, 0.5, 0.35] },
  // G releases to silence by 32s; the extra C section then fades in and is
  // crossfaded with the opening C so the loop has no click at the seam.
  { start: 24, end: 32, notes: G_MAJOR, weights: [1, 0.8, 0.7, 0.5, 0.35] },
  { start: 32, end: 36, notes: C_MAJOR, weights: [1, 0.8, 0.7, 0.5, 0.35] },
];

/** Soft attack/release envelope. */
function envelope(t: number, start: number, end: number, attack: number, release: number): number {
  if (t < start || t >= end) return 0;
  const fadeIn = attack <= 0 ? 1 : Math.min(1, (t - start) / attack);
  const fadeOut = release <= 0 ? 1 : Math.min(1, (end - t) / release);
  return Math.min(fadeIn, fadeOut);
}

/** Warm additive pad voice with a slow vibrato whose period divides 32s. */
function padWave(freq: number, t: number): number {
  const vibrato = 1 + 0.0018 * Math.sin(2 * Math.PI * 0.0625 * t);
  const f = freq * vibrato;
  return (
    Math.sin(2 * Math.PI * f * t) +
    0.22 * Math.sin(2 * Math.PI * 2 * f * t + 0.7) +
    0.07 * Math.sin(2 * Math.PI * 3 * f * t + 1.3)
  );
}

/** Sparse, very soft bell notes. They decay long before the loop point. */
const BELLS = [
  { at: 2.2, freq: 659.25, side: -0.25 },
  { at: 10.4, freq: 1046.5, side: 0.25 },
  { at: 18.1, freq: 880.0, side: -0.2 },
  { at: 26.2, freq: 783.99, side: 0.2 },
];

function bellWave(freq: number, elapsed: number): number {
  const decay = Math.exp(-elapsed / 0.95);
  const attack = Math.min(1, elapsed / 0.012);
  return (
    Math.sin(2 * Math.PI * freq * elapsed) +
    0.35 * Math.sin(2 * Math.PI * 2 * freq * elapsed + 0.4)
  ) * decay * attack;
}

function buildStereoBuffer(): Float32Array[] {
  const total = SAMPLE_RATE * DURATION_SECONDS;
  const left = new Float32Array(total);
  const right = new Float32Array(total);

  for (let i = 0; i < total; i += 1) {
    const t = i / SAMPLE_RATE;
    let l = 0;
    let r = 0;

    for (const chord of CHORDS) {
      // The first chord is already at full level at t=0; the last one is fully
      // released at t=32, so wrapping the buffer is click-free.
      const attack = chord.start === 0 ? 0 : 2.2;
      const release = chord.end === DURATION_SECONDS ? 4 : 2.6;
      const chordEnv = envelope(t, chord.start, chord.end, attack, release);
      if (chordEnv <= 0) continue;

      chord.notes.forEach((freq, index) => {
        const weight = chord.weights[index];
        const gain = 0.085 * weight * chordEnv;
        const pad = padWave(freq, t) * gain;
        l += pad;
        r += pad * 0.94;
      });

      // Low root drone, one octave below the chord root.
      const drone = Math.sin(2 * Math.PI * (chord.notes[0] / 2) * t) * 0.055 * weightRoot(chord) * chordEnv;
      l += drone;
      r += drone;
    }

    // Very quiet high air, periodic over the 32s loop.
    const shimmer = Math.sin(2 * Math.PI * 1568 * t) * (0.011 + 0.004 * Math.sin(2 * Math.PI * 0.125 * t));
    l += shimmer;
    r += shimmer;

    for (const bell of BELLS) {
      const elapsed = t - bell.at;
      if (elapsed < 0 || elapsed > 8) continue;
      const pan = bell.side;
      const sample = bellWave(bell.freq, elapsed) * 0.065;
      l += sample * (1 - Math.max(0, pan));
      r += sample * (1 + Math.min(0, pan));
    }

    left[i] = l;
    right[i] = r;
  }

  return [left, right];
}

function weightRoot(chord: Chord): number {
  return chord.notes[0] === 130.81 || chord.notes[0] === 110.0 ? 1 : 0.85;
}

function normalize(channels: Float32Array[]): void {
  let peak = 0;
  for (const channel of channels) {
    for (let i = 0; i < channel.length; i += 1) {
      peak = Math.max(peak, Math.abs(channel[i]));
    }
  }
  const target = 0.82;
  const gain = peak > 0 ? target / peak : 0;
  for (const channel of channels) {
    for (let i = 0; i < channel.length; i += 1) {
      channel[i] *= gain;
    }
  }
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

const channels = buildStereoBuffer();
normalize(channels);

const loopFrames = LOOP_SECONDS * SAMPLE_RATE;
const mainChannels = channels.map((channel) => channel.subarray(0, loopFrames));
const tailChannels = channels.map((channel) => channel.subarray(loopFrames));

mkdirSync(OUT_DIR, { recursive: true });
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'slogomir-map-ambient-'));
const mainWav = path.join(tempDir, 'main.wav');
const tailWav = path.join(tempDir, 'tail.wav');
writeWav(mainWav, mainChannels);
writeWav(tailWav, tailChannels);

try {
  // Start the loop with the tail of the track (which continues its final C
  // chord) and crossfade it into the opening bars. The last rendered sample
  // and the first rendered sample then become adjacent in the original
  // timeline, so the MP3 loops without a click.
  const loopFilter = `[0:a][1:a]acrossfade=d=${CROSSFADE_SECONDS}:c1=tri:c2=tri,loudnorm=I=-24:TP=-3:LRA=7[out]`;

  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-hide_banner',
      '-loglevel',
      'error',
      '-i',
      tailWav,
      '-i',
      mainWav,
      '-filter_complex',
      loopFilter,
      '-map',
      '[out]',
      '-ar',
      String(SAMPLE_RATE),
      '-ac',
      String(CHANNELS),
      '-c:a',
      'libmp3lame',
      '-b:a',
      '96k',
      OUT_FILE,
    ],
    { stdio: 'inherit' }
  );
} finally {
  rmSync(tempDir, { recursive: true, force: true });
}

console.log(`Wrote ${OUT_FILE}`);
