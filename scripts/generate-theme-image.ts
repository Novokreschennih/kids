import 'dotenv/config';
import { setDefaultResultOrder } from 'node:dns';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

setDefaultResultOrder('ipv4first');

const API_BASE = 'https://polza.ai/api/v1';
const DEFAULT_MODEL = 'google/gemini-nano-banana-2.1';

const args = process.argv.slice(2);

function arg(name: string, fallback?: string): string | undefined {
  const index = args.indexOf(`--${name}`);
  return index >= 0 ? args[index + 1] : fallback;
}

function refs(): string[] {
  const result: string[] = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--ref' && args[i + 1]) result.push(args[i + 1]);
  }
  return result;
}

const model = arg('model', DEFAULT_MODEL)!;
const ratio = arg('ratio', '16:9')!;
const resolution = arg('resolution', '2K')!;
const outputFormat = arg('format', 'png')!;
const out = arg('out');
const promptFile = arg('prompt-file');
const promptArg = arg('prompt');
const seedArg = arg('seed');

if (!out) throw new Error('Usage: --out <file> (--prompt "..." | --prompt-file <file>) [--ref <file> ...]');
if (!promptArg && !promptFile) throw new Error('Provide --prompt or --prompt-file');

const prompt = promptFile ? (await readFile(promptFile, 'utf8')).trim() : promptArg!.trim();
if (!prompt) throw new Error('Prompt is empty');

const apiKey = process.env.POLZA_AI_API_KEY;
if (!apiKey) throw new Error('POLZA_AI_API_KEY is not set');

function mimeFor(file: string): string {
  const ext = path.extname(file).toLowerCase();
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  throw new Error(`Unsupported reference image format: ${file}`);
}

async function dataUri(file: string): Promise<string> {
  const buffer = await readFile(file);
  return `data:${mimeFor(file)};base64,${buffer.toString('base64')}`;
}

async function fetchBalance(): Promise<number> {
  const response = await fetch('https://polza.ai/api/v2/balance', {
    headers: { Authorization: `Bearer ${apiKey}` },
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`Balance check failed: HTTP ${response.status}`);
  const data = (await response.json()) as { available?: string };
  const available = Number(data.available);
  if (!Number.isFinite(available)) throw new Error('Balance response has no available amount');
  return available;
}

async function request(
  pathname: string,
  init: RequestInit,
  timeoutMs = 30_000
): Promise<Record<string, unknown>> {
  const response = await fetch(`${API_BASE}${pathname}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
    signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await response.text();
  if (!response.ok) {
    throw new Error(`Polza ${response.status}: ${text.slice(0, 500)}`);
  }
  return JSON.parse(text) as Record<string, unknown>;
}

const input: Record<string, unknown> = {
  prompt,
  aspect_ratio: ratio,
  image_resolution: resolution,
  output_format: outputFormat,
};
if (seedArg) input.seed = Number(seedArg);
const referenceFiles = refs();
if (referenceFiles.length > 0) {
  input.images = await Promise.all(
    referenceFiles.map(async (file) => ({
      type: 'base64',
      data: await dataUri(file),
    }))
  );
}

const available = await fetchBalance();
console.log(`Balance available: ${available.toFixed(2)} RUB`);
if (available < 3.5) {
  throw new Error('Not enough balance for a 1K image (need at least 3.5 RUB).');
}

console.log(`Generating ${model} ${ratio} ${resolution} -> ${out}`);
console.log(`References: ${referenceFiles.length}`);

let status = await request('/media', {
  method: 'POST',
  body: JSON.stringify({ model, input, async: true }),
});

const id = String(status.id ?? '');
console.log(`Task: ${id || 'unknown'}, initial status: ${String(status.status ?? 'unknown')}`);
if (!id) throw new Error(`Unexpected response: ${JSON.stringify(status).slice(0, 500)}`);

for (let attempt = 0; attempt < 60 && status.status !== 'completed'; attempt++) {
  if (status.status === 'failed' || status.status === 'cancelled') {
    throw new Error(`Generation ${status.status}: ${JSON.stringify(status.error ?? status).slice(0, 500)}`);
  }
  await new Promise((resolve) => setTimeout(resolve, 4000));
  status = await request(`/media/${encodeURIComponent(id)}`, { method: 'GET' }, 30_000);
  process.stdout.write(`\rstatus: ${String(status.status)} (${attempt + 1})`);
}
process.stdout.write('\n');

if (status.status !== 'completed') {
  throw new Error(`Generation did not finish: ${JSON.stringify(status).slice(0, 500)}`);
}

const data = status.data as Record<string, unknown> | Array<Record<string, unknown>> | undefined;
const item = Array.isArray(data) ? data[0] : data;
const url = typeof item?.url === 'string' ? item.url : undefined;
const b64 = typeof item?.b64_json === 'string' ? item.b64_json : undefined;

await mkdir(path.dirname(out), { recursive: true });
if (url) {
  let lastError: unknown;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const image = await fetch(url, { signal: AbortSignal.timeout(180_000) });
      if (!image.ok) throw new Error(`HTTP ${image.status}`);
      await writeFile(out, Buffer.from(await image.arrayBuffer()));
      lastError = null;
      break;
    } catch (error) {
      lastError = error;
      console.log(`Download attempt ${attempt} failed: ${String(error).slice(0, 160)}`);
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  }
  if (lastError) {
    console.log(`Manual download URL: ${url}`);
    throw lastError;
  }
} else if (b64) {
  await writeFile(out, Buffer.from(b64, 'base64'));
} else {
  throw new Error(`No image URL/base64 in response: ${JSON.stringify(status).slice(0, 500)}`);
}

const usage = status.usage as Record<string, unknown> | undefined;
console.log(`Saved: ${out}`);
console.log(`Cost: ${usage?.cost_rub ?? usage?.cost ?? 'unknown'} RUB`);
if (status.warnings) console.log(`Warnings: ${JSON.stringify(status.warnings)}`);
if (status.content) console.log(`Model text: ${String(status.content).slice(0, 300)}`);
