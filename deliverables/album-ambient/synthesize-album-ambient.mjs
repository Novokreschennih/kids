#!/usr/bin/env node
/**
 * Slogomir "Album" Screen Ambient Loop Synthesizer & MIDI Exporter
 * 100% Original Mathematical Synthesis (Zero External Samples, Zero AI Audio)
 *
 * Technical targets:
 * - 32,000 Hz Stereo, MP3 128 kbps CBR (exact integer 1152-sample MP3 frame alignment)
 * - -24.0 LUFS integrated (+/- 0.1 LUFS), True Peak <= -1.0 dBTP
 * - File size < 1.5 MB
 * - Mathematically seamless circular loop (no fade-in, no fade-out, no seam click)
 */

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const SAMPLE_RATE = 32000;
const MP3_FRAME_SAMPLES = 1152;
const OUT_DIR = process.argv[2] || './deliverables/album-ambient';
fs.mkdirSync(OUT_DIR, { recursive: true });

function midiToHz(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function createRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function addSampleCircular(L, R, idx, lVal, rVal, totalSamples) {
  const w = ((idx % totalSamples) + totalSamples) % totalSamples;
  L[w] += lVal;
  R[w] += rVal;
}

function smoothAttack(t, attackSec) {
  if (t >= attackSec) return 1;
  if (t <= 0) return 0;
  return 0.5 - 0.5 * Math.cos((Math.PI * t) / attackSec);
}

// 1. Warm Felt Piano (soft hammer, rolled-off highs, gentle two-string chorus)
function renderFeltPianoNote(L, R, startSec, midi, velocity, durationSec, totalSamples, rng) {
  const freq = midiToHz(midi);
  const startSample = Math.round(startSec * SAMPLE_RATE);
  const t60 = Math.max(1.4, 3.3 - (midi - 48) * 0.045);
  const tailSec = Math.min(durationSec + 1.6, t60 * 1.45);
  const len = Math.floor(tailSec * SAMPLE_RATE);
  const attackSec = 0.020 + (1 - velocity) * 0.008;

  const pan = Math.max(-0.35, Math.min(0.35, (midi - 60) * 0.016));
  const panL = Math.cos(((pan + 1) * Math.PI) / 4);
  const panR = Math.sin(((pan + 1) * Math.PI) / 4);

  const detuneRatio = 1 + (rng() - 0.5) * 0.0005;
  const f1 = freq;
  const f2 = freq * detuneRatio * 1.00035;
  const phaseOffset1 = rng() * Math.PI * 2;
  const phaseOffset2 = rng() * Math.PI * 2;

  const h2Amp = freq * 2 < 6000 ? 0.28 * (0.65 + 0.35 * velocity) : 0;
  const h3Amp = freq * 3 < 6000 ? 0.075 * (0.5 + 0.5 * velocity) : 0;
  const h4Amp = freq * 4 < 5600 ? 0.020 * velocity : 0;
  const gain = 0.16 * velocity;

  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const atk = smoothAttack(t, attackSec);
    let env;
    if (t < durationSec) {
      env = Math.exp(-t / (t60 * 0.45));
    } else {
      const relT = t - durationSec;
      env = Math.exp(-durationSec / (t60 * 0.45)) * Math.exp(-relT / 0.28);
    }
    if (env < 1e-5) break;

    const w1 = 2 * Math.PI * f1 * t + phaseOffset1;
    const w2 = 2 * Math.PI * f2 * t + phaseOffset2;

    let s = 0.62 * Math.sin(w1) + 0.38 * Math.sin(w2);
    if (h2Amp > 0) s += h2Amp * Math.exp(-t * 1.6) * Math.sin(2 * w1);
    if (h3Amp > 0) s += h3Amp * Math.exp(-t * 2.8) * Math.sin(3 * w1);
    if (h4Amp > 0) s += h4Amp * Math.exp(-t * 4.5) * Math.sin(4 * w1);

    if (t < 0.045) {
      s += 0.050 * Math.sin(2 * Math.PI * 165 * t) * Math.exp(-t / 0.011);
    }

    const out = s * atk * env * gain;
    addSampleCircular(L, R, startSample + i, out * panL, out * panR, totalSamples);
  }
}

// 2. Celesta (soft dreamy chime, strictly smooth < 5500 Hz)
function renderCelestaNote(L, R, startSec, midi, velocity, durationSec, totalSamples, rng) {
  const freq = midiToHz(midi);
  const startSample = Math.round(startSec * SAMPLE_RATE);
  const len = Math.floor(Math.min(durationSec + 1.4, 2.8) * SAMPLE_RATE);
  const attackSec = 0.011;

  const pan = Math.max(-0.45, Math.min(0.45, (midi - 72) * 0.025 + (rng() - 0.5) * 0.12));
  const panL = Math.cos(((pan + 1) * Math.PI) / 4);
  const panR = Math.sin(((pan + 1) * Math.PI) / 4);

  const ph1 = rng() * Math.PI * 2;
  const h2 = freq * 2 < 5600 ? 0.20 : 0;
  const h3 = freq * 3.98 < 5800 ? 0.035 : 0;
  const gain = 0.092 * velocity;

  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const atk = smoothAttack(t, attackSec);
    const env = Math.exp(-t / 0.85) * (t > durationSec ? Math.exp(-(t - durationSec) / 0.35) : 1);
    if (env < 1e-5) break;

    const w = 2 * Math.PI * freq * t + ph1;
    let s = 0.72 * Math.sin(w) + 0.28 * Math.sin(w + 2 * Math.PI * 0.42 * t);
    if (h2 > 0) s += h2 * Math.exp(-t * 2.4) * Math.sin(2 * w);
    if (h3 > 0) s += h3 * Math.exp(-t * 7.5) * Math.sin(3.98 * w);

    const out = s * atk * env * gain;
    addSampleCircular(L, R, startSample + i, out * panL, out * panR, totalSamples);
  }
}

// 3. Concert Marimba (warm woody rosewood resonance)
function renderMarimbaNote(L, R, startSec, midi, velocity, totalSamples, rng) {
  const freq = midiToHz(midi);
  const startSample = Math.round(startSec * SAMPLE_RATE);
  const decaySec = Math.max(0.42, 0.95 - (midi - 55) * 0.015);
  const len = Math.floor(decaySec * 3.5 * SAMPLE_RATE);
  const attackSec = 0.012;

  const pan = Math.max(-0.4, Math.min(0.4, (midi - 62) * -0.02 + (rng() - 0.5) * 0.1));
  const panL = Math.cos(((pan + 1) * Math.PI) / 4);
  const panR = Math.sin(((pan + 1) * Math.PI) / 4);

  const ph = rng() * Math.PI * 2;
  const h4 = freq * 3.99 < 5400 ? 0.17 * velocity : 0;
  const gain = 0.135 * velocity;

  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const atk = smoothAttack(t, attackSec);
    const env = Math.exp(-t / decaySec);
    if (env < 1e-5) break;

    const w = 2 * Math.PI * freq * t + ph;
    let s = Math.sin(w);
    if (h4 > 0) s += h4 * Math.exp(-t / 0.065) * Math.sin(3.99 * w);
    if (t < 0.03) {
      s += 0.075 * Math.sin(2 * Math.PI * (freq * 1.55) * t) * Math.exp(-t / 0.008);
    }

    const out = s * atk * env * gain;
    addSampleCircular(L, R, startSample + i, out * panL, out * panR, totalSamples);
  }
}

// 4. Ultra-Soft Brushed Shaker (cozy gentle sway, band-limited 2-4 kHz)
function renderSoftShaker(L, R, startSec, velocity, totalSamples, rng) {
  const startSample = Math.round(startSec * SAMPLE_RATE);
  const len = Math.floor(0.11 * SAMPLE_RATE);
  const pan = (rng() - 0.5) * 0.25 + 0.15;
  const panL = Math.cos(((pan + 1) * Math.PI) / 4);
  const panR = Math.sin(((pan + 1) * Math.PI) / 4);

  const f0 = 2800;
  const w0 = (2 * Math.PI * f0) / SAMPLE_RATE;
  const alpha = Math.sin(w0) / (2 * 1.35);
  const b0 = alpha, b1 = 0, b2 = -alpha;
  const a0 = 1 + alpha, a1 = -2 * Math.cos(w0), a2 = 1 - alpha;

  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  const gain = 0.019 * velocity;

  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const env = smoothAttack(t, 0.020) * Math.exp(-t / 0.026);
    const x0 = rng() * 2 - 1;
    const y0 = (b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1; x1 = x0; y2 = y1; y1 = y0;

    const out = y0 * env * gain;
    addSampleCircular(L, R, startSample + i, out * panL, out * panR, totalSamples);
  }
}

// 5. Continuous Cyclic Warm Analog Pad (phase-locked periodic synthesis)
function renderWarmPad(L, R, chordProgression, barSec, totalSamples) {
  const totalSec = totalSamples / SAMPLE_RATE;
  const fadeSec = 0.90;

  const allMidiSet = new Set();
  const parsedChords = chordProgression.map((c) => {
    c.padNotes.forEach((m) => allMidiSet.add(m));
    return {
      startSec: c.bar * barSec,
      endSec: (c.bar + c.bars) * barSec,
      notes: c.padNotes,
    };
  });

  const voices = Array.from(allMidiSet).sort((a, b) => a - b);
  const quantizedFreqs = voices.map((m) => {
    const f = midiToHz(m);
    const cycles = Math.max(1, Math.round(f * totalSec));
    return cycles / totalSec;
  });

  const lfoFreq = 8 / totalSec;
  const detuneBeat = 1 / totalSec;

  for (let i = 0; i < totalSamples; i++) {
    const t = i / SAMPLE_RATE;
    const breath = 0.85 + 0.15 * Math.sin(2 * Math.PI * lfoFreq * t);
    let sumL = 0, sumR = 0;

    for (let vIdx = 0; vIdx < voices.length; vIdx++) {
      const midi = voices[vIdx];
      let sumWeight = 0;
      for (const ch of parsedChords) {
        if (!ch.notes.includes(midi)) continue;
        const len = ch.endSec - ch.startSec;
        const dt = ((t - ch.startSec) % totalSec + totalSec) % totalSec;
        let w = 0;
        const halfFade = fadeSec * 0.5;
        if (dt < len) {
          if (dt < halfFade) w = 0.5 + 0.5 * Math.sin((Math.PI * dt) / fadeSec);
          else if (len - dt < halfFade) w = 0.5 + 0.5 * Math.sin((Math.PI * (len - dt)) / fadeSec);
          else w = 1.0;
        } else if (dt >= totalSec - halfFade) {
          w = 0.5 - 0.5 * Math.sin((Math.PI * (totalSec - dt)) / fadeSec);
        } else if (dt >= len && dt < len + halfFade) {
          w = 0.5 - 0.5 * Math.sin((Math.PI * (dt - len)) / fadeSec);
        }
        sumWeight += w;
      }
      sumWeight = Math.min(1.0, sumWeight);
      if (sumWeight < 1e-4) continue;

      const f = quantizedFreqs[vIdx];
      const w = 2 * Math.PI * f * t;
      const s =
        0.58 * Math.sin(w) +
        0.26 * Math.sin(w + 2 * Math.PI * detuneBeat * t + 0.7) +
        0.13 * Math.sin(2 * w) +
        0.03 * Math.sin(3 * w);

      const pan = Math.max(-0.5, Math.min(0.5, (vIdx - voices.length / 2) * 0.08));
      const panL = Math.cos(((pan + 1) * Math.PI) / 4);
      const panR = Math.sin(((pan + 1) * Math.PI) / 4);

      const val = s * sumWeight * 0.029 * breath;
      sumL += val * panL;
      sumR += val * panR;
    }

    L[i] += sumL;
    R[i] += sumR;
  }
}

// 6. Subtle Paper / Vinyl Texture (2-pass circular warm noise ~ -48 dBFS)
function renderPaperVinylTexture(L, R, totalSamples, rng) {
  const rawL = new Float64Array(totalSamples);
  const rawR = new Float64Array(totalSamples);
  let brownL = 0, brownR = 0;

  for (let i = 0; i < totalSamples; i++) {
    const nL = rng() * 2 - 1;
    const nR = rng() * 2 - 1;
    brownL = brownL * 0.96 + nL * 0.08;
    brownR = brownR * 0.96 + nR * 0.08;
    rawL[i] = brownL * 0.65 + nL * 0.14;
    rawR[i] = brownR * 0.65 + nR * 0.14;
  }

  const lpAlpha = 1 - Math.exp((-2 * Math.PI * 1500) / SAMPLE_RATE);
  const hpAlpha = Math.exp((-2 * Math.PI * 140) / SAMPLE_RATE);
  let lpL = 0, lpR = 0, hpPrevInL = 0, hpPrevInR = 0, hpOutL = 0, hpOutR = 0;

  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < totalSamples; i++) {
      lpL += lpAlpha * (rawL[i] - lpL);
      lpR += lpAlpha * (rawR[i] - lpR);
      hpOutL = hpAlpha * (hpOutL + lpL - hpPrevInL);
      hpOutR = hpAlpha * (hpOutR + lpR - hpPrevInR);
      hpPrevInL = lpL;
      hpPrevInR = lpR;
      if (pass === 1) {
        L[i] += hpOutL * 0.0040;
        R[i] += hpOutR * 0.0040;
      }
    }
  }
}

// 7. Circular Stereo Room Reverb + Warm Tone Shaping (2-pass seamless!)
function applySeamlessRoomAndTone(dryL, dryR, totalSamples) {
  const wetL = new Float64Array(totalSamples);
  const wetR = new Float64Array(totalSamples);

  const combDelaysL = [907, 1087, 1277, 1451];
  const combDelaysR = [941, 1117, 1307, 1483];
  const combGains = [0.76, 0.74, 0.72, 0.70];
  const damp = 0.44;

  const combsL = combDelaysL.map((d) => ({ buf: new Float64Array(d), idx: 0, lp: 0 }));
  const combsR = combDelaysR.map((d) => ({ buf: new Float64Array(d), idx: 0, lp: 0 }));
  const apsL = [181, 257].map((d) => ({ buf: new Float64Array(d), idx: 0 }));
  const apsR = [193, 271].map((d) => ({ buf: new Float64Array(d), idx: 0 }));

  const hpA = Math.exp((-2 * Math.PI * 42) / SAMPLE_RATE);
  const lpA = 1 - Math.exp((-2 * Math.PI * 6400) / SAMPLE_RATE);
  let hpInL = 0, hpInR = 0, hpOutL = 0, hpOutR = 0;
  let lpOutL = 0, lpOutR = 0;

  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < totalSamples; i++) {
      const inL = dryL[i];
      const inR = dryR[i];
      const monoCrossL = inL * 0.8 + inR * 0.2;
      const monoCrossR = inR * 0.8 + inL * 0.2;

      let revL = 0;
      for (let c = 0; c < combsL.length; c++) {
        const cb = combsL[c];
        const y = cb.buf[cb.idx];
        cb.lp = y * (1 - damp) + cb.lp * damp;
        cb.buf[cb.idx] = monoCrossL + cb.lp * combGains[c];
        cb.idx = (cb.idx + 1) % cb.buf.length;
        revL += y;
      }
      revL *= 0.25;

      let revR = 0;
      for (let c = 0; c < combsR.length; c++) {
        const cb = combsR[c];
        const y = cb.buf[cb.idx];
        cb.lp = y * (1 - damp) + cb.lp * damp;
        cb.buf[cb.idx] = monoCrossR + cb.lp * combGains[c];
        cb.idx = (cb.idx + 1) % cb.buf.length;
        revR += y;
      }
      revR *= 0.25;

      for (let a = 0; a < apsL.length; a++) {
        const ap = apsL[a];
        const bufOut = ap.buf[ap.idx];
        const apIn = revL + bufOut * 0.48;
        ap.buf[ap.idx] = apIn;
        revL = bufOut - apIn * 0.48;
        ap.idx = (ap.idx + 1) % ap.buf.length;
      }
      for (let a = 0; a < apsR.length; a++) {
        const ap = apsR[a];
        const bufOut = ap.buf[ap.idx];
        const apIn = revR + bufOut * 0.48;
        ap.buf[ap.idx] = apIn;
        revR = bufOut - apIn * 0.48;
        ap.idx = (ap.idx + 1) % ap.buf.length;
      }

      const mixL = inL * 0.74 + revL * 0.26;
      const mixR = inR * 0.74 + revR * 0.26;

      hpOutL = hpA * (hpOutL + mixL - hpInL);
      hpOutR = hpA * (hpOutR + mixR - hpInR);
      hpInL = mixL;
      hpInR = mixR;

      lpOutL += lpA * (hpOutL - lpOutL);
      lpOutR += lpA * (hpOutR - lpOutR);

      if (pass === 1) {
        wetL[i] = lpOutL;
        wetR[i] = lpOutR;
      }
    }
  }
  return { L: wetL, R: wetR };
}

function writeWav24(filePath, L, R) {
  const n = L.length;
  const dataBytes = n * 2 * 3;
  const buf = Buffer.alloc(44 + dataBytes);

  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SAMPLE_RATE, 24);
  buf.writeUInt32LE(SAMPLE_RATE * 6, 28);
  buf.writeUInt16LE(6, 32);
  buf.writeUInt16LE(24, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataBytes, 40);

  let off = 44;
  for (let i = 0; i < n; i++) {
    for (const sample of [L[i], R[i]]) {
      const clamped = Math.max(-0.999999, Math.min(0.999999, sample));
      let intVal = Math.round(clamped * 8388607);
      if (intVal < 0) intVal += 16777216;
      buf[off++] = intVal & 0xff;
      buf[off++] = (intVal >> 8) & 0xff;
      buf[off++] = (intVal >> 16) & 0xff;
    }
  }
  fs.writeFileSync(filePath, buf);
}

function encodeVarLen(value) {
  const buffer = [value & 0x7f];
  let v = value >> 7;
  while (v > 0) {
    buffer.unshift((v & 0x7f) | 0x80);
    v >>= 7;
  }
  return buffer;
}

function writeMidiFile(filePath, bpm, tracks) {
  const TPQN = 480;
  const microsecPerQuarter = Math.round(60000000 / bpm);
  const chunks = [];

  const hdr = Buffer.alloc(14);
  hdr.write('MThd', 0);
  hdr.writeUInt32BE(6, 4);
  hdr.writeUInt16BE(1, 8);
  hdr.writeUInt16BE(tracks.length + 1, 10);
  hdr.writeUInt16BE(TPQN, 12);
  chunks.push(hdr);

  const tempoBytes = [
    0x00, 0xff, 0x51, 0x03,
    (microsecPerQuarter >> 16) & 0xff,
    (microsecPerQuarter >> 8) & 0xff,
    microsecPerQuarter & 0xff,
    0x00, 0xff, 0x58, 0x04, 0x04, 0x02, 0x18, 0x08,
    0x00, 0xff, 0x2f, 0x00,
  ];
  const tempoChunk = Buffer.alloc(8 + tempoBytes.length);
  tempoChunk.write('MTrk', 0);
  tempoChunk.writeUInt32BE(tempoBytes.length, 4);
  Buffer.from(tempoBytes).copy(tempoChunk, 8);
  chunks.push(tempoChunk);

  for (const tr of tracks) {
    const events = [{ tick: 0, bytes: [0xc0 | tr.channel, tr.program] }];
    for (const ev of tr.notes) {
      const startTick = Math.round(ev.startBeat * TPQN);
      const durTicks = Math.max(30, Math.round(ev.durationBeats * TPQN));
      const vel = Math.max(1, Math.min(127, Math.round(ev.velocity * 127)));
      events.push({ tick: startTick, bytes: [0x90 | tr.channel, ev.midi, vel] });
      events.push({ tick: startTick + durTicks, bytes: [0x80 | tr.channel, ev.midi, 0] });
    }
    events.sort((a, b) => a.tick - b.tick);

    const trackBytes = [];
    const nameBytes = Buffer.from(tr.name, 'utf8');
    trackBytes.push(0x00, 0xff, 0x03, nameBytes.length, ...nameBytes);

    let prevTick = 0;
    for (const e of events) {
      const delta = Math.max(0, e.tick - prevTick);
      prevTick = e.tick;
      trackBytes.push(...encodeVarLen(delta), ...e.bytes);
    }
    trackBytes.push(0x00, 0xff, 0x2f, 0x00);

    const trBuf = Buffer.alloc(8 + trackBytes.length);
    trBuf.write('MTrk', 0);
    trBuf.writeUInt32BE(trackBytes.length, 4);
    Buffer.from(trackBytes).copy(trBuf, 8);
    chunks.push(trBuf);
  }
  fs.writeFileSync(filePath, Buffer.concat(chunks));
}

function buildVariant1() {
  const bars = 16;
  const beatSec = 0.900; // 66.6667 BPM -> 57.600 s = 1600 exact MP3 frames
  const barSec = beatSec * 4;
  const totalSec = bars * barSec;
  const totalSamples = Math.round(totalSec * SAMPLE_RATE);

  const chords = [
    { bar: 0, bars: 1, padNotes: [48, 55, 62, 64], arp: [48, 55, 59, 62, 64, 59, 62, 55] },
    { bar: 1, bars: 1, padNotes: [48, 57, 60, 64], arp: [48, 57, 60, 64, 67, 64, 60, 57] },
    { bar: 2, bars: 1, padNotes: [45, 55, 60, 62], arp: [45, 55, 60, 62, 64, 62, 60, 55] },
    { bar: 3, bars: 1, padNotes: [43, 55, 59, 64], arp: [43, 55, 59, 62, 64, 62, 59, 55] },
    { bar: 4, bars: 1, padNotes: [48, 55, 62, 64], arp: [48, 55, 60, 62, 64, 67, 64, 62] },
    { bar: 5, bars: 1, padNotes: [52, 55, 59, 62], arp: [52, 55, 59, 62, 67, 62, 59, 55] },
    { bar: 6, bars: 1, padNotes: [41, 57, 60, 67], arp: [41, 53, 57, 60, 64, 67, 64, 60] },
    { bar: 7, bars: 1, padNotes: [43, 55, 60, 62], arp: [43, 55, 60, 62, 64, 59, 62, 55] },
    { bar: 8, bars: 1, padNotes: [41, 57, 60, 64], arp: [41, 57, 60, 64, 67, 64, 60, 57] },
    { bar: 9, bars: 1, padNotes: [41, 59, 62, 64], arp: [41, 55, 59, 62, 64, 67, 64, 59] },
    { bar: 10, bars: 1, padNotes: [52, 55, 59, 62], arp: [52, 55, 59, 62, 64, 67, 64, 59] },
    { bar: 11, bars: 1, padNotes: [45, 55, 59, 60], arp: [45, 55, 59, 60, 64, 60, 59, 55] },
    { bar: 12, bars: 1, padNotes: [50, 57, 60, 64], arp: [50, 57, 60, 64, 65, 64, 60, 57] },
    { bar: 13, bars: 1, padNotes: [43, 57, 60, 64], arp: [43, 57, 60, 64, 67, 64, 60, 57] },
    { bar: 14, bars: 1, padNotes: [48, 55, 62, 64], arp: [48, 55, 59, 62, 64, 67, 64, 62] },
    { bar: 15, bars: 1, padNotes: [48, 55, 59, 62], arp: [48, 53, 55, 62, 64, 59, 62, 55] },
  ];

  const pianoNotes = [];
  const velCurve = [0.54, 0.36, 0.44, 0.38, 0.49, 0.36, 0.42, 0.35];
  const stepBeats = [0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5];

  for (const ch of chords) {
    const baseBeat = ch.bar * 4;
    for (let k = 0; k < 8; k++) {
      if ((ch.bar === 3 || ch.bar === 7 || ch.bar === 11 || ch.bar === 15) && k === 7) continue;
      pianoNotes.push({
        startBeat: baseBeat + stepBeats[k],
        durationBeats: k === 0 ? 2.2 : 1.15,
        midi: ch.arp[k],
        velocity: velCurve[k],
      });
    }
    if (ch.bar === 0) pianoNotes.push({ startBeat: baseBeat + 2.0, durationBeats: 1.8, midi: 72, velocity: 0.43 });
    if (ch.bar === 4) pianoNotes.push({ startBeat: baseBeat + 1.5, durationBeats: 2.0, midi: 74, velocity: 0.44 });
    if (ch.bar === 8) pianoNotes.push({ startBeat: baseBeat + 2.0, durationBeats: 1.8, midi: 76, velocity: 0.44 });
    if (ch.bar === 12) pianoNotes.push({ startBeat: baseBeat + 1.0, durationBeats: 2.2, midi: 72, velocity: 0.42 });
    if (ch.bar === 14) pianoNotes.push({ startBeat: baseBeat + 2.0, durationBeats: 2.4, midi: 71, velocity: 0.40 });
  }

  const celestaEvents = [
    [1, 1.5, 76, 0.46, 1.4], [1, 2.5, 79, 0.50, 1.4], [2, 0.0, 72, 0.45, 1.8],
    [3, 2.0, 74, 0.44, 1.2], [3, 3.0, 76, 0.42, 1.2],
    [5, 1.0, 79, 0.48, 1.4], [5, 2.5, 76, 0.45, 1.4], [6, 0.5, 81, 0.47, 1.6], [6, 2.5, 79, 0.44, 1.4],
    [9, 1.5, 79, 0.48, 1.4], [9, 2.5, 76, 0.45, 1.2], [10, 0.0, 74, 0.46, 1.6], [10, 2.0, 79, 0.45, 1.4],
    [11, 1.0, 76, 0.44, 1.8],
    [13, 1.5, 77, 0.46, 1.3], [13, 2.5, 76, 0.45, 1.3], [14, 0.0, 74, 0.45, 1.8],
    [15, 1.5, 76, 0.42, 1.4], [15, 2.5, 74, 0.40, 1.6],
  ];
  const celestaNotes = celestaEvents.map(([b, sub, midi, vel, dur]) => ({
    startBeat: b * 4 + sub, durationBeats: dur, midi, velocity: vel,
  }));

  const marimbaEvents = [
    [0, 1.5, 67, 0.42], [0, 3.0, 64, 0.38],
    [2, 1.5, 64, 0.42], [2, 2.5, 67, 0.44], [2, 3.5, 64, 0.38],
    [4, 1.5, 67, 0.42], [4, 3.0, 69, 0.44],
    [7, 1.0, 67, 0.44], [7, 2.0, 64, 0.40], [7, 3.0, 62, 0.38],
    [8, 1.5, 69, 0.44], [8, 3.0, 67, 0.40],
    [11, 1.5, 64, 0.40], [11, 2.5, 67, 0.44], [11, 3.5, 69, 0.38],
    [12, 1.5, 69, 0.44], [12, 3.0, 67, 0.42],
    [15, 0.5, 64, 0.38], [15, 2.0, 67, 0.40], [15, 3.5, 62, 0.36],
  ];
  const marimbaNotes = marimbaEvents.map(([b, sub, midi, vel]) => ({
    startBeat: b * 4 + sub, durationBeats: 0.7, midi, velocity: vel,
  }));

  const shakerHits = [];
  for (let b = 0; b < bars; b++) {
    for (let step = 0; step < 8; step++) {
      if (step === 0 || step === 4) continue;
      shakerHits.push({ startBeat: b * 4 + step * 0.5, velocity: step === 2 || step === 6 ? 0.34 : 0.19 });
    }
  }

  return {
    id: 'album-ambient',
    title: 'Вечерний альбом (C major)',
    key: 'C major',
    bpm: 60 / beatSec,
    beatSec,
    barSec,
    bars,
    totalSec,
    totalSamples,
    chords,
    pianoNotes,
    celestaNotes,
    marimbaNotes,
    shakerHits,
    seed: 20261209,
  };
}

function buildVariant2() {
  const bars = 12;
  const beatSec = 0.960; // 62.500 BPM -> 46.080 s = 1280 exact MP3 frames
  const barSec = beatSec * 4;
  const totalSec = bars * barSec;
  const totalSamples = Math.round(totalSec * SAMPLE_RATE);

  const chords = [
    { bar: 0, bars: 1, padNotes: [45, 52, 59, 60], arp: [45, 52, 59, 60, 64, 60, 59, 52] },
    { bar: 1, bars: 1, padNotes: [45, 54, 60, 64], arp: [45, 54, 60, 64, 69, 64, 60, 54] },
    { bar: 2, bars: 1, padNotes: [41, 57, 60, 64], arp: [41, 53, 57, 60, 64, 60, 57, 53] },
    { bar: 3, bars: 1, padNotes: [43, 55, 59, 64], arp: [43, 55, 59, 62, 64, 62, 59, 55] },
    { bar: 4, bars: 1, padNotes: [45, 55, 59, 60], arp: [45, 52, 55, 59, 60, 64, 60, 55] },
    { bar: 5, bars: 1, padNotes: [43, 55, 59, 62], arp: [43, 52, 55, 59, 62, 64, 62, 59] },
    { bar: 6, bars: 1, padNotes: [50, 57, 60, 64], arp: [50, 57, 60, 64, 65, 64, 60, 57] },
    { bar: 7, bars: 1, padNotes: [52, 55, 59, 62], arp: [52, 55, 59, 62, 67, 62, 59, 55] },
    { bar: 8, bars: 1, padNotes: [41, 57, 60, 67], arp: [41, 57, 60, 64, 67, 64, 60, 57] },
    { bar: 9, bars: 1, padNotes: [43, 55, 59, 64], arp: [43, 55, 59, 62, 64, 67, 64, 59] },
    { bar: 10, bars: 1, padNotes: [41, 57, 60, 64], arp: [41, 53, 57, 60, 64, 65, 64, 60] },
    { bar: 11, bars: 1, padNotes: [45, 52, 55, 62], arp: [45, 52, 55, 59, 62, 64, 59, 55] },
  ];

  const pianoNotes = [];
  const velCurve = [0.52, 0.35, 0.43, 0.37, 0.48, 0.35, 0.41, 0.34];
  const stepBeats = [0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5];

  for (const ch of chords) {
    const baseBeat = ch.bar * 4;
    for (let k = 0; k < 8; k++) {
      if ((ch.bar === 3 || ch.bar === 7 || ch.bar === 11) && k === 7) continue;
      pianoNotes.push({
        startBeat: baseBeat + stepBeats[k],
        durationBeats: k === 0 ? 2.4 : 1.25,
        midi: ch.arp[k],
        velocity: velCurve[k],
      });
    }
    if (ch.bar === 0) pianoNotes.push({ startBeat: baseBeat + 2.0, durationBeats: 1.8, midi: 72, velocity: 0.42 });
    if (ch.bar === 4) pianoNotes.push({ startBeat: baseBeat + 1.5, durationBeats: 2.0, midi: 71, velocity: 0.41 });
    if (ch.bar === 8) pianoNotes.push({ startBeat: baseBeat + 2.0, durationBeats: 1.8, midi: 74, velocity: 0.43 });
  }

  const celestaEvents = [
    [1, 1.5, 76, 0.46, 1.4], [1, 2.5, 78, 0.45, 1.3], [2, 0.5, 79, 0.48, 1.6],
    [3, 2.0, 76, 0.44, 1.4], [3, 3.0, 74, 0.42, 1.4],
    [5, 1.0, 76, 0.46, 1.5], [5, 2.5, 79, 0.48, 1.5], [6, 0.5, 77, 0.45, 1.5], [6, 2.5, 76, 0.44, 1.5],
    [9, 1.5, 79, 0.47, 1.4], [9, 2.5, 76, 0.45, 1.3], [10, 0.0, 74, 0.44, 1.6],
    [11, 1.5, 76, 0.43, 1.4], [11, 2.5, 74, 0.40, 1.6],
  ];
  const celestaNotes = celestaEvents.map(([b, sub, midi, vel, dur]) => ({
    startBeat: b * 4 + sub, durationBeats: dur, midi, velocity: vel,
  }));

  const marimbaNotes = [];
  for (let b = 0; b < bars; b++) {
    const ch = chords[b];
    const mNotes = [ch.arp[2] + 12, ch.arp[4] + 12, ch.arp[3] + 12];
    marimbaNotes.push({ startBeat: b * 4 + 1.0, durationBeats: 0.7, midi: mNotes[0], velocity: 0.44 });
    marimbaNotes.push({ startBeat: b * 4 + 2.0, durationBeats: 0.7, midi: mNotes[1], velocity: 0.40 });
    marimbaNotes.push({ startBeat: b * 4 + 3.0, durationBeats: 0.7, midi: mNotes[2], velocity: 0.42 });
    if (b % 2 === 1) {
      marimbaNotes.push({ startBeat: b * 4 + 3.5, durationBeats: 0.5, midi: ch.arp[2] + 12, velocity: 0.34 });
    }
  }

  return {
    id: 'album-ambient-v2',
    title: 'Звёздный фонарик (A minor)',
    key: 'A minor (Dorian warmth)',
    bpm: 60 / beatSec,
    beatSec,
    barSec,
    bars,
    totalSec,
    totalSamples,
    chords,
    pianoNotes,
    celestaNotes,
    marimbaNotes,
    shakerHits: [],
    seed: 20261210,
  };
}

function parseEbur128(stderr) {
  const idx = stderr.lastIndexOf('Summary:');
  const block = idx >= 0 ? stderr.slice(idx) : stderr;
  const intMatch = block.match(/I:\s*(-?\d+(?:\.\d+)?)\s*LUFS/);
  const lraMatch = block.match(/LRA:\s*(-?\d+(?:\.\d+)?)\s*LU/);
  const tpMatch = block.match(/Peak:\s*(-?\d+(?:\.\d+)?)\s*dBFS/);
  return {
    integratedLufs: intMatch ? parseFloat(intMatch[1]) : null,
    lra: lraMatch ? parseFloat(lraMatch[1]) : null,
    truePeakDbtp: tpMatch ? parseFloat(tpMatch[1]) : null,
  };
}

function encodeMp3(wavPath, mp3Path, title) {
  const enc = spawnSync('ffmpeg', [
    '-y', '-hide_banner',
    '-i', wavPath,
    '-ar', '32000',
    '-ac', '2',
    '-c:a', 'libmp3lame',
    '-b:a', '128k',
    '-minrate', '128k',
    '-maxrate', '128k',
    '-bufsize', '128k',
    '-id3v2_version', '3',
    '-metadata', `title=${title}`,
    '-metadata', 'artist=Slogomir Original',
    '-metadata', 'album=Slogomir Album Ambient',
    '-metadata', 'copyright=Original synthesis for Slogomir (Commercial Use Permitted)',
    mp3Path,
  ], { encoding: 'utf8' });
  if (enc.status !== 0) throw new Error(enc.stderr);
}

for (const spec of [buildVariant1(), buildVariant2()]) {
  console.log(`\n=== Rendering ${spec.id}: ${spec.title} ===`);
  const rng = createRng(spec.seed);
  const dryL = new Float64Array(spec.totalSamples);
  const dryR = new Float64Array(spec.totalSamples);

  renderWarmPad(dryL, dryR, spec.chords, spec.barSec, spec.totalSamples);
  renderPaperVinylTexture(dryL, dryR, spec.totalSamples, rng);

  for (const n of spec.pianoNotes) {
    const rawT = n.startBeat * spec.beatSec + (rng() - 0.5) * 0.012;
    const t = n.startBeat === 0 ? Math.max(0.002, rawT) : rawT;
    renderFeltPianoNote(
      dryL, dryR, t, n.midi, n.velocity * (0.94 + rng() * 0.12),
      n.durationBeats * spec.beatSec, spec.totalSamples, rng
    );
  }
  for (const n of spec.celestaNotes) {
    const rawT = n.startBeat * spec.beatSec + (rng() - 0.5) * 0.008;
    const t = n.startBeat === 0 ? Math.max(0.002, rawT) : rawT;
    renderCelestaNote(
      dryL, dryR, t, n.midi, n.velocity * (0.95 + rng() * 0.10),
      n.durationBeats * spec.beatSec, spec.totalSamples, rng
    );
  }
  for (const n of spec.marimbaNotes) {
    const rawT = n.startBeat * spec.beatSec + (rng() - 0.5) * 0.009;
    const t = n.startBeat === 0 ? Math.max(0.002, rawT) : rawT;
    renderMarimbaNote(
      dryL, dryR, t, n.midi, n.velocity * (0.94 + rng() * 0.12),
      spec.totalSamples, rng
    );
  }
  for (const h of spec.shakerHits) {
    renderSoftShaker(
      dryL, dryR, h.startBeat * spec.beatSec + (rng() - 0.5) * 0.010,
      h.velocity * (0.90 + rng() * 0.20), spec.totalSamples, rng
    );
  }

  const { L, R } = applySeamlessRoomAndTone(dryL, dryR, spec.totalSamples);

  // Pass 1: measure raw WAV LUFS -> normalize to -23.6 dB (compensating MP3 encoding loss), then verify final MP3 & adjust if needed
  const tmpWav = path.join('/tmp', `${spec.id}.tmp.wav`);
  const mp3Path = path.join(OUT_DIR, `${spec.id}.mp3`);
  writeWav24(tmpWav, L, R);

  const rawEbur = parseEbur128(spawnSync('ffmpeg', [
    '-hide_banner', '-i', tmpWav, '-af', 'ebur128=peak=true', '-f', 'null', '-',
  ], { encoding: 'utf8' }).stderr);

  let totalGainDb = -23.6 - rawEbur.integratedLufs;
  let totalGainLin = Math.pow(10, totalGainDb / 20);
  for (let i = 0; i < spec.totalSamples; i++) { L[i] *= totalGainLin; R[i] *= totalGainLin; }
  writeWav24(tmpWav, L, R);
  encodeMp3(tmpWav, mp3Path, spec.title);

  let mp3Metrics = parseEbur128(spawnSync('ffmpeg', [
    '-hide_banner', '-i', mp3Path, '-af', 'ebur128=peak=true', '-f', 'null', '-',
  ], { encoding: 'utf8' }).stderr);

  // Fine-tune uniform scalar gain so final MP3 hits exact -24.0 LUFS
  if (Math.abs(mp3Metrics.integratedLufs - (-24.0)) > 0.05) {
    const fineDb = -24.0 - mp3Metrics.integratedLufs;
    const fineLin = Math.pow(10, fineDb / 20);
    for (let i = 0; i < spec.totalSamples; i++) { L[i] *= fineLin; R[i] *= fineLin; }
    writeWav24(tmpWav, L, R);
    encodeMp3(tmpWav, mp3Path, spec.title);
    mp3Metrics = parseEbur128(spawnSync('ffmpeg', [
      '-hide_banner', '-i', mp3Path, '-af', 'ebur128=peak=true', '-f', 'null', '-',
    ], { encoding: 'utf8' }).stderr);
  }
  fs.unlinkSync(tmpWav);

  // Measure derivative kink at WAV seam: |(L[1]-L[0]) - (L[0]-L[N-1])|
  const d1 = L[0] - L[spec.totalSamples - 1];
  const d2 = L[1] - L[0];
  const kinkL = Math.abs(d2 - d1);
  const kinkR = Math.abs((R[1] - R[0]) - (R[0] - R[spec.totalSamples - 1]));
  console.log(`WAV seam kink (2nd diff): L=${kinkL.toExponential(3)}, R=${kinkR.toExponential(3)}`);

  const mp3SizeBytes = fs.statSync(mp3Path).size;
  const probeData = JSON.parse(spawnSync('ffprobe', [
    '-v', 'error', '-show_format', '-show_streams', '-of', 'json', mp3Path,
  ], { encoding: 'utf8' }).stdout);
  console.log(`MP3 (${(mp3SizeBytes / 1024).toFixed(1)} KB):`, mp3Metrics);

  // Verify 5 repetitions in a row from final MP3
  const loop5Wav = path.join('/tmp', `${spec.id}-5x.wav`);
  const loopRes = spawnSync('ffmpeg', [
    '-y', '-hide_banner', '-stream_loop', '4', '-i', mp3Path,
    '-f', 'wav', '-c:a', 'pcm_s16le', loop5Wav,
  ], { encoding: 'utf8' });
  if (loopRes.status !== 0) throw new Error(loopRes.stderr);

  const loop5Metrics = parseEbur128(spawnSync('ffmpeg', [
    '-hide_banner', '-i', loop5Wav, '-af', 'ebur128=peak=true', '-f', 'null', '-',
  ], { encoding: 'utf8' }).stderr);
  console.log('5x Loop MP3 metrics:', loop5Metrics);

  const wavBuf = fs.readFileSync(loop5Wav);
  const total5Samples = (wavBuf.length - 44) / 4;
  const seams = [];
  for (let rep = 1; rep <= 4; rep++) {
    const seamIdx = rep * spec.totalSamples;
    const wN = 320; // 10 ms
    let rB = 0, rA = 0;
    for (let k = -wN; k < 0; k++) {
      const s = wavBuf.readInt16LE(44 + (seamIdx + k) * 4) / 32768;
      rB += s * s;
    }
    for (let k = 0; k < wN; k++) {
      const s = wavBuf.readInt16LE(44 + (seamIdx + k) * 4) / 32768;
      rA += s * s;
    }
    const sm1 = wavBuf.readInt16LE(44 + (seamIdx - 1) * 4) / 32768;
    const s0 = wavBuf.readInt16LE(44 + seamIdx * 4) / 32768;
    const s1 = wavBuf.readInt16LE(44 + (seamIdx + 1) * 4) / 32768;
    const rmsBefore = 20 * Math.log10(Math.sqrt(rB / wN) + 1e-12);
    const rmsAfter = 20 * Math.log10(Math.sqrt(rA / wN) + 1e-12);
    const step = Math.abs(s0 - sm1);
    const kink = Math.abs((s1 - s0) - (s0 - sm1));
    seams.push({ rep, timeSec: seamIdx / SAMPLE_RATE, rmsBefore, rmsAfter, step, kink });
    console.log(`  Seam #${rep} @ ${(seamIdx / SAMPLE_RATE).toFixed(3)}s: RMS ${rmsBefore.toFixed(1)} -> ${rmsAfter.toFixed(1)} dBFS, step=${step.toFixed(5)}, kink=${kink.toFixed(5)}`);
  }

  // Render high-res waveform PNGs (1x stereo + 5x loop overview)
  spawnSync('ffmpeg', [
    '-y', '-hide_banner', '-i', mp3Path,
    '-filter_complex', 'showwavespic=s=1600x420:colors=#7A9EAF|#D97757:split_channels=1',
    '-frames:v', '1', path.join(OUT_DIR, `${spec.id}-waveform.png`),
  ], { encoding: 'utf8' });

  spawnSync('ffmpeg', [
    '-y', '-hide_banner', '-i', loop5Wav,
    '-filter_complex', 'showwavespic=s=1600x360:colors=#7A9EAF|#A8C686',
    '-frames:v', '1', path.join(OUT_DIR, `${spec.id}-5x-waveform.png`),
  ], { encoding: 'utf8' });

  fs.unlinkSync(loop5Wav);

  // Export MIDI source
  writeMidiFile(path.join(OUT_DIR, `${spec.id}.mid`), spec.bpm, [
    { name: 'Felt Piano', channel: 0, program: 0, notes: spec.pianoNotes },
    { name: 'Celesta', channel: 1, program: 8, notes: spec.celestaNotes },
    { name: 'Marimba', channel: 2, program: 12, notes: spec.marimbaNotes },
    {
      name: 'Warm Pad',
      channel: 3,
      program: 89,
      notes: spec.chords.flatMap((c) =>
        c.padNotes.map((m) => ({
          startBeat: c.bar * 4,
          durationBeats: c.bars * 4,
          midi: m,
          velocity: 0.40,
        }))
      ),
    },
  ]);

  // Envelope + seam zoom data for crisp SVG artifact
  const buckets = 360;
  const bucketSize = Math.floor(spec.totalSamples / buckets);
  const envelope = [];
  for (let b = 0; b < buckets; b++) {
    let minV = 1, maxV = -1, rmsSum = 0;
    const base = b * bucketSize;
    for (let j = 0; j < bucketSize; j++) {
      const v = 0.5 * (L[base + j] + R[base + j]);
      if (v < minV) minV = v;
      if (v > maxV) maxV = v;
      rmsSum += v * v;
    }
    envelope.push({
      t: Number(((b + 0.5) * bucketSize / SAMPLE_RATE).toFixed(3)),
      min: Number(minV.toFixed(5)),
      max: Number(maxV.toFixed(5)),
      rms: Number(Math.sqrt(rmsSum / bucketSize).toFixed(5)),
    });
  }

  // Seam zoom +/- 5ms (320 samples) around loop junction
  const seamSamples = [];
  for (let k = -160; k <= 160; k++) {
    const idx = ((k % spec.totalSamples) + spec.totalSamples) % spec.totalSamples;
    seamSamples.push({ k, v: Number((0.5 * (L[idx] + R[idx])).toFixed(6)) });
  }

  fs.writeFileSync(path.join(OUT_DIR, `${spec.id}-metrics.json`), JSON.stringify({
    id: spec.id,
    title: spec.title,
    key: spec.key,
    bpm: Number(spec.bpm.toFixed(4)),
    bars: spec.bars,
    durationSec: spec.totalSec,
    sampleRate: SAMPLE_RATE,
    channels: 2,
    bitrateKbps: 128,
    totalSamples: spec.totalSamples,
    mp3Frames: spec.totalSamples / MP3_FRAME_SAMPLES,
    mp3SizeBytes,
    mp3Metrics,
    loop5Metrics,
    seams,
    kinkL,
    kinkR,
    probeStream: {
      sample_rate: probeData.streams[0].sample_rate,
      channels: probeData.streams[0].channels,
      bit_rate: probeData.streams[0].bit_rate,
      duration: probeData.format.duration,
    },
    envelope,
    seamSamples,
  }, null, 2));
}
console.log('\nALL VARIANTS BUILT SUCCESSFULLY!');
