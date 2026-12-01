import {
  createInitialLearnerState,
  LearnerState,
  normalizeLearnerStateForToday,
} from '../engine/mastery';

const STORAGE_KEY = 'slogomir_learner_state_v1';

export function loadLearnerState(): LearnerState {
  if (typeof window === 'undefined') {
    return createInitialLearnerState();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createInitialLearnerState();
    }
    const parsed = JSON.parse(raw) as LearnerState;
    if (!parsed || typeof parsed !== 'object' || !parsed.items || !parsed.settings) {
      return createInitialLearnerState();
    }
    return normalizeLearnerStateForToday(parsed);
  } catch {
    return createInitialLearnerState();
  }
}

export function saveLearnerState(state: LearnerState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}
