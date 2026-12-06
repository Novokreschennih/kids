export interface ParentInsights {
  summary: string;
  focusItems: string[];
  offlineGame: {
    title: string;
    durationMin: number;
    steps: string[];
  };
}

export interface SavedParentReport {
  childName: string;
  generatedAt: string;
  insights: ParentInsights;
}

const STORAGE_KEY = 'slogomir_parent_report_v2';
const LEGACY_PREFIX = 'slogomir_parent_report_v1';

function legacyStorageKey(childName: string): string {
  return `${LEGACY_PREFIX}:${childName.trim().toLowerCase() || 'child'}`;
}

function isInsights(value: unknown): value is ParentInsights {
  if (!value || typeof value !== 'object') return false;
  const insights = value as Partial<ParentInsights>;
  return (
    typeof insights.summary === 'string' &&
    Array.isArray(insights.focusItems) &&
    insights.focusItems.every((item) => typeof item === 'string') &&
    Boolean(insights.offlineGame) &&
    typeof insights.offlineGame?.title === 'string' &&
    typeof insights.offlineGame?.durationMin === 'number' &&
    Array.isArray(insights.offlineGame?.steps)
  );
}

export function loadParentReport(childName: string): SavedParentReport | null {
  if (typeof window === 'undefined') return null;
  const keys = [STORAGE_KEY, legacyStorageKey(childName)];
  for (const key of keys) {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as Partial<SavedParentReport>;
      if (
        typeof parsed.generatedAt === 'string' &&
        typeof parsed.childName === 'string' &&
        isInsights(parsed.insights)
      ) {
        return {
          childName: parsed.childName,
          generatedAt: parsed.generatedAt,
          insights: parsed.insights,
        };
      }
    } catch {
      // Try the next storage key.
    }
  }
  return null;
}

export function saveParentReport(
  childName: string,
  insights: ParentInsights
): SavedParentReport {
  const report: SavedParentReport = {
    childName,
    generatedAt: new Date().toISOString(),
    insights,
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(report));
      window.localStorage.removeItem(legacyStorageKey(childName));
    } catch {
      // The report is still visible in the current session.
    }
  }
  return report;
}

export function clearParentReport(childName: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(legacyStorageKey(childName));
  } catch {
    // Ignore storage errors.
  }
}
