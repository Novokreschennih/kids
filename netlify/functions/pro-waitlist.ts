import { getStore } from '@netlify/blobs';
import { jsonResponse } from '../lib/polza';

interface WaitlistEntry {
  email: string;
  plan: string;
  childName: string;
  createdAt: string;
  source: 'slogomir';
}

function normalizeEmail(value: unknown): string {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

export default async (req: Request): Promise<Response> => {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  let payload: Record<string, unknown>;
  try {
    payload = (await req.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, 400);
  }

  const email = normalizeEmail(payload.email);
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 240) {
    return jsonResponse({ error: 'Введите корректный email.' }, 400);
  }
  if (payload.consent !== true) {
    return jsonResponse({ error: 'Нужно согласие на получение письма.' }, 400);
  }

  const plan =
    typeof payload.plan === 'string' && payload.plan.trim()
      ? payload.plan.trim().slice(0, 40)
      : 'PRO';
  const childName =
    typeof payload.childName === 'string' ? payload.childName.trim().slice(0, 40) : '';

  try {
    const store = getStore('pro-waitlist');
    const entry: WaitlistEntry = {
      email,
      plan,
      childName,
      createdAt: new Date().toISOString(),
      source: 'slogomir',
    };
    await store.setJSON(email, entry);
    return jsonResponse({ ok: true });
  } catch (error) {
    console.error(
      'PRO waitlist error:',
      error instanceof Error ? error.message : String(error)
    );
    return jsonResponse({ error: 'Не удалось сохранить заявку. Попробуйте позже.' }, 500);
  }
};
