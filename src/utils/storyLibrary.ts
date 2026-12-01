import type { StoryUnit } from '../engine/curriculum';

export type SavedAiStory = StoryUnit & { isAiGenerated: true };

const STORAGE_KEY = 'slogomir_ai_stories_v1';
const MAX_STORIES = 20;

function isSavedStory(value: unknown): value is SavedAiStory {
  if (!value || typeof value !== 'object') return false;
  const story = value as Partial<SavedAiStory>;
  return (
    typeof story.id === 'string' &&
    typeof story.title === 'string' &&
    Array.isArray(story.sentences) &&
    story.sentences.length > 0 &&
    story.sentences.every((sentence) => typeof sentence === 'string') &&
    typeof story.comprehensionQuestion === 'string' &&
    Array.isArray(story.options) &&
    story.options.length > 0 &&
    story.options.every(
      (option) =>
        option &&
        typeof option.id === 'string' &&
        typeof option.text === 'string' &&
        typeof option.isCorrect === 'boolean'
    )
  );
}

export function loadAiStories(): SavedAiStory[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter(isSavedStory).slice(-MAX_STORIES) : [];
  } catch {
    return [];
  }
}

export function saveAiStory(story: StoryUnit): SavedAiStory[] {
  if (typeof window === 'undefined') return [];
  const saved: SavedAiStory = { ...story, isAiGenerated: true };
  const existing = loadAiStories().filter((item) => item.id !== saved.id);
  const next = [...existing, saved].slice(-MAX_STORIES);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Keep the current story in component state even if storage is unavailable.
  }
  return next;
}

export function clearAiStories(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
}
