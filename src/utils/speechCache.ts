/**
 * Persistent browser cache for synthesized speech.
 *
 * The in-memory cache in speech.ts is lost after a reload. This module keeps
 * remote TTS audio in IndexedDB so a name intro or a generated phrase is
 * downloaded once per device. If IndexedDB is unavailable (private mode, old
 * browser, tests), the small in-memory fallback keeps playback working.
 */

const DB_NAME = 'slogomir-speech-v1';
const DB_VERSION = 1;
const STORE_NAME = 'audio';
const MAX_ENTRIES = 80;

interface CachedAudioRecord {
  key: string;
  buffer: ArrayBuffer;
  updatedAt: number;
}

const memoryCache = new Map<string, ArrayBuffer>();
let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDatabase(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'key' });
          store.createIndex('updatedAt', 'updatedAt');
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  return dbPromise;
}

function rememberInMemory(key: string, buffer: ArrayBuffer): void {
  memoryCache.delete(key);
  memoryCache.set(key, buffer);
  if (memoryCache.size > MAX_ENTRIES) {
    const oldest = memoryCache.keys().next().value;
    if (oldest) memoryCache.delete(oldest);
  }
}

function pruneDatabase(db: IDBDatabase): void {
  try {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const countRequest = store.count();
    countRequest.onsuccess = () => {
      let excess = countRequest.result - MAX_ENTRIES;
      if (excess <= 0) return;
      const cursorRequest = store.index('updatedAt').openCursor();
      cursorRequest.onsuccess = () => {
        const cursor = cursorRequest.result;
        if (!cursor || excess <= 0) return;
        cursor.delete();
        excess -= 1;
        cursor.continue();
      };
    };
    tx.onerror = () => {
      // Cache pruning is best effort.
    };
  } catch {
    // Ignore cache pruning errors.
  }
}

export async function getCachedSpeechAudio(key: string): Promise<ArrayBuffer | null> {
  const memoryValue = memoryCache.get(key);
  if (memoryValue) return memoryValue;

  const db = await openDatabase();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const request = tx.objectStore(STORE_NAME).get(key);
      request.onsuccess = () => {
        const record = request.result as CachedAudioRecord | undefined;
        if (record?.buffer) {
          rememberInMemory(key, record.buffer);
          resolve(record.buffer);
          return;
        }
        resolve(null);
      };
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function setCachedSpeechAudio(key: string, buffer: ArrayBuffer): Promise<void> {
  rememberInMemory(key, buffer);

  const db = await openDatabase();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const record: CachedAudioRecord = { key, buffer, updatedAt: Date.now() };
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => {
        pruneDatabase(db);
        resolve();
      };
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

/** Test helper: clears only the in-memory layer, not the browser database. */
export function clearSpeechCacheMemoryForTests(): void {
  memoryCache.clear();
}

/** Removes all cached TTS audio, including old child-name clips. */
export async function clearSpeechCache(): Promise<void> {
  memoryCache.clear();
  if (typeof indexedDB === 'undefined') return;

  try {
    const db = await openDatabase();
    db?.close();
    dbPromise = null;
    await new Promise<void>((resolve) => {
      const request = indexedDB.deleteDatabase(DB_NAME);
      request.onsuccess = () => resolve();
      request.onerror = () => resolve();
      request.onblocked = () => resolve();
    });
  } catch {
    // Best effort: the cache is optional.
  }
}
