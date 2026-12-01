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

const STORAGE_PREFIX = 'slogomir_parent_report_v1';

function storageKey(childName: string): string {
  return `${STORAGE_PREFIX}:${childName.trim().toLowerCase() || 'child'}`;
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
  try {
    const raw = window.localStorage.getItem(storageKey(childName));
    if (!raw) return null;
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
    // Ignore malformed or unavailable storage.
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
      window.localStorage.setItem(storageKey(childName), JSON.stringify(report));
    } catch {
      // The report is still visible in the current session.
    }
  }
  return report;
}

export function clearParentReport(childName: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(storageKey(childName));
  } catch {
    // Ignore storage errors.
  }
}
