import React, { useEffect, useMemo, useState } from 'react';
import {
  Printer,
  Trash2,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Clock,
  ShieldCheck,
  Sparkles,
  Loader2,
  Type,
  Eye,
  Volume2,
  Music,
  Palette,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { OFFLINE_ACTIVITIES, PHONEMES, SYLLABLES } from '../engine/curriculum';
import { PRIMER_LESSONS, PRIMER_STAGES } from '../engine/primerCourse';
import { CONCEPT_LIST } from '../engine/concepts';
import { CHILD_GREETING_TEMPLATE } from '../engine/lessons';
import { getAiAuthHeaders } from '../utils/accountSession';
import { playUiChime, speakRussian } from '../utils/speech';
import { useTheme } from '../theme/ThemeContext';
import {
  buildAiContextFromState,
  DailyExercisePoint,
  getAdventureTotals,
  getDailyExerciseSeries,
  getDueSrsItems,
  getErrorSummaries,
  getParentRecommendations,
  LearnerState,
  normalizeAdventureProgress,
} from '../engine/mastery';
import { ADVENTURE_LEVELS } from '../engine/adventure';
import { getLetterMasteryStatus, getLetterMasteryTotals } from '../engine/letterMastery';
import {
  loadParentReport,
  saveParentReport,
  type ParentInsights,
} from '../utils/parentReport';
import { ParentProView } from './ParentProView';

type ParentCabinetTab = 'analytics' | 'curriculum' | 'printables' | 'privacy' | 'pro';

interface ParentCabinetViewProps {
  state: LearnerState;
  hasLocalAudioClips: boolean;
  initialTab?: ParentCabinetTab;
  onUpdateChildName: (name: string) => void;
  onUpdateDailyLimit: (minutes: number) => void;
  onToggleVoiceConsent: () => void;
  onToggleQuietAnimations: () => void;
  onToggleHints: () => void;
  onToggleAutoPlayLessonIntro: () => void;
  onToggleSetting: (key: 'dyslexiaMode' | 'highContrast' | 'soundEnabled') => void;
  onToggleUiSounds: () => void;
  onToggleMusic: () => void;
  onUpdateMusicVolume: (volume: number) => void;
  onDeleteVoiceRecordings: () => void;
  onResetProgress: () => void;
  onSeedDemoProgress: () => void;
  onReturnToChild: () => void;
}

export const ParentCabinetView: React.FC<ParentCabinetViewProps> = ({
  state,
  hasLocalAudioClips,
  initialTab = 'analytics',
  onUpdateChildName,
  onUpdateDailyLimit,
  onToggleVoiceConsent,
  onToggleQuietAnimations,
  onToggleHints,
  onToggleAutoPlayLessonIntro,
  onToggleSetting,
  onToggleUiSounds,
  onToggleMusic,
  onUpdateMusicVolume,
  onDeleteVoiceRecordings,
  onResetProgress,
  onSeedDemoProgress,
  onReturnToChild,
}) => {
  const { theme, themes, openPicker } = useTheme();
  const childLabel = state.childName.trim() || 'Малыш';
  const [activeTab, setActiveTab] = useState<ParentCabinetTab>(initialTab);
  const [chartDays, setChartDays] = useState<7 | 14>(7);
  const [voiceClearedMsg, setVoiceClearedMsg] = useState(false);
  const [savedReport, setSavedReport] = useState(() => loadParentReport(state.childName));
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const aiInsights = savedReport?.insights ?? null;
  const reportGeneratedAt = savedReport?.generatedAt ?? null;

  useEffect(() => {
    setSavedReport(loadParentReport(state.childName));
    setAiError(null);
  }, [state.childName]);

  const recommendations = getParentRecommendations(state);
  const errorSummaries = getErrorSummaries(state);
  const dueSrs = getDueSrsItems(state);
  const dailySeries = useMemo(() => getDailyExerciseSeries(state, chartDays), [state, chartDays]);
  const totalExercisesInRange = dailySeries.reduce((acc, d) => acc + d.total, 0);
  const totalCorrectInRange = dailySeries.reduce((acc, d) => acc + d.correct, 0);
  const activeDaysInRange = dailySeries.filter((d) => d.total > 0).length;
  const adventureProgress = normalizeAdventureProgress(state.adventure);
  const adventureTotals = getAdventureTotals(adventureProgress);
  const adventureAcorns = adventureProgress.completedLevelNumbers.reduce(
    (sum, levelNumber) => sum + Math.min(2, adventureProgress.acornsByLevel[levelNumber] ?? 0),
    0
  );
  const letterMasteryTotals = getLetterMasteryTotals(state.letterMastery);
  const sharedLetterMastery = PHONEMES.map((unit) => ({
    letter: unit.letter,
    status: getLetterMasteryStatus(state.letterMastery?.[unit.letter]),
  }));
  const adventureEchoLabels = Array.from(
    new Set(
      Object.values(adventureProgress.echo).map((entry) => {
        const sourceLevel = ADVENTURE_LEVELS.find(
          (level) => level.levelNumber === entry.sourceLevelNumber
        );
        const sourceGate = sourceLevel?.gates.find((gate) => gate.id === entry.sourceGateId);
        const subject = sourceLevel?.letter
          ? `буква ${sourceLevel.letter}`
          : `поляна ${entry.sourceLevelNumber}`;
        const skill =
          sourceGate && sourceGate.kind !== 'merge'
            ? sourceGate.topic === 'sound'
              ? 'звук'
              : sourceGate.topic === 'letter'
                ? 'буква'
                : 'чтение'
            : 'задание';
        return `${subject} · ${skill}`;
      })
    )
  );

  const handleFetchAiInsights = async () => {
    if (aiLoading) return;
    const authHeaders = getAiAuthHeaders();
    if (!authHeaders.Authorization) {
      setAiError(
        'Войдите в аккаунт родителя с активной лицензией, чтобы получить персональный ИИ-разбор.'
      );
      return;
    }
    setAiError(null);
    setAiLoading(true);
    try {
      const context = buildAiContextFromState(state);
      const res = await fetch('/api/ai/parent-insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({ context }),
      });
      const data = (await res.json()) as { insights?: ParentInsights; error?: string };
      if (!res.ok || !data.insights) {
        setAiError(data.error || 'Не удалось получить разбор. Попробуйте позже.');
        return;
      }
      setSavedReport(saveParentReport(state.childName, data.insights));
    } catch {
      setAiError('Ошибка соединения с сервером при подготовке разбора.');
    } finally {
      setAiLoading(false);
    }
  };

  const letterItems = PHONEMES.map((p) => ({
    unit: p,
    mastery: state.items[p.id],
  }));

  const syllableItems = SYLLABLES.map((s) => ({
    unit: s,
    mastery: state.items[s.id],
  }));

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-8" data-testid="parent-cabinet-view">
      {/* Header & Tabs */}
      <div className="no-print flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="text-sm text-slate-500">
            Прозрачная диагностика · Профиль: {childLabel}
          </div>
          <h1 className="font-display text-3xl font-bold text-slate-900 mt-1">
            Родительский кабинет
          </h1>
        </div>

        <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
          <div
            className="grid w-full grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 sm:flex sm:w-auto sm:flex-wrap sm:items-center"
            role="group"
            aria-label="Разделы родительского кабинета"
          >
            <button
              type="button"
              aria-pressed={activeTab === 'analytics'}
              aria-label="Освоение и советы"
              onClick={() => setActiveTab('analytics')}
              className={`min-h-10 rounded-md px-1 py-2 text-[11px] font-semibold transition-colors cursor-pointer text-center whitespace-nowrap sm:min-h-0 sm:px-3 sm:py-1.5 sm:text-xs ${
                activeTab === 'analytics' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span className="sm:hidden">Аналитика</span>
              <span className="hidden sm:inline">Освоение и советы</span>
            </button>
            <button
              type="button"
              aria-pressed={activeTab === 'curriculum'}
              aria-label="Программа букваря (40 уроков)"
              data-testid="parent-curriculum-tab-btn"
              onClick={() => setActiveTab('curriculum')}
              className={`min-h-10 rounded-md px-1 py-2 text-[11px] font-semibold transition-colors cursor-pointer text-center whitespace-nowrap sm:min-h-0 sm:px-3 sm:py-1.5 sm:text-xs ${
                activeTab === 'curriculum' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span className="sm:hidden">Букварь (40)</span>
              <span className="hidden sm:inline">Букварь (40 уроков)</span>
            </button>
            <button
              type="button"
              aria-pressed={activeTab === 'printables'}
              aria-label="Печатные карточки"
              onClick={() => setActiveTab('printables')}
              className={`min-h-10 rounded-md px-1 py-2 text-[11px] font-semibold transition-colors cursor-pointer text-center whitespace-nowrap sm:min-h-0 sm:px-3 sm:py-1.5 sm:text-xs ${
                activeTab === 'printables' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span className="sm:hidden">Карточки</span>
              <span className="hidden sm:inline">Печатные карточки</span>
            </button>
            <button
              type="button"
              aria-pressed={activeTab === 'privacy'}
              aria-label="Время и приватность"
              onClick={() => setActiveTab('privacy')}
              className={`min-h-10 rounded-md px-1 py-2 text-[11px] font-semibold transition-colors cursor-pointer text-center whitespace-nowrap sm:min-h-0 sm:px-3 sm:py-1.5 sm:text-xs ${
                activeTab === 'privacy' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span className="sm:hidden">Приватность</span>
              <span className="hidden sm:inline">Время и приватность</span>
            </button>
            <button
              type="button"
              aria-pressed={activeTab === 'pro'}
              aria-label="PRO для родителей"
              onClick={() => setActiveTab('pro')}
              className={`col-span-2 min-h-10 rounded-md px-1 py-2 text-[11px] font-semibold transition-colors cursor-pointer text-center whitespace-nowrap sm:col-span-1 sm:min-h-0 sm:px-3 sm:py-1.5 sm:text-xs ${
                activeTab === 'pro'
                  ? 'bg-violet-600 text-white shadow-sm'
                  : 'text-violet-800 hover:bg-violet-50'
              }`}
            >
              <span className="sm:hidden">PRO</span>
              <span className="hidden sm:inline">PRO для родителей</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onReturnToChild}
            className="min-h-10 px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm font-semibold hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            В детский режим
          </button>
        </div>
      </div>

      {activeTab === 'analytics' && (
        <div className="space-y-8">
          {/* Transparent Recommendations + On-Demand AI Coach */}
          <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Рекомендации методиста по текущему прогрессу</h2>
                {reportGeneratedAt && (
                  <div className="mt-1 text-xs text-slate-500">
                    Сохранённый отчёт от{' '}
                    {new Date(reportGeneratedAt).toLocaleDateString('ru-RU', {
                      day: 'numeric',
                      month: 'long',
                    })}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={handleFetchAiInsights}
                disabled={aiLoading}
                data-testid="ai-parent-insights-btn"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-sky-300 bg-sky-50 text-sky-900 text-xs font-semibold hover:bg-sky-100 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {aiLoading ? (
                  <Loader2 className="w-3.5 h-3.5 text-sky-700 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 text-sky-700" />
                )}
                {aiLoading
                  ? 'Готовим разбор...'
                  : aiInsights
                    ? 'Обновить разбор'
                    : 'Персональный разбор (ИИ)'}
              </button>
            </div>

            <ul className="space-y-2.5">
              {recommendations.map((rec, i) => (
                <li key={i} className="flex items-start gap-3 text-sm text-slate-800">
                  <AlertCircle className="w-4 h-4 text-sky-600 mt-0.5 shrink-0" />
                  <span>{rec}</span>
                </li>
              ))}
            </ul>

            {aiError && (
              <div
                role="alert"
                data-testid="ai-parent-insights-error"
                className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950 font-medium"
              >
                {aiError}
              </div>
            )}

            {aiInsights && (
              <div
                data-testid="ai-parent-insights-result"
                className="border-t border-slate-200 pt-4 space-y-4"
              >
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-sky-800">
                    ИИ-разбор по данным {childLabel}
                  </div>
                  <p className="text-sm text-slate-800 leading-relaxed">{aiInsights.summary}</p>
                </div>

                {aiInsights.focusItems.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-xs font-semibold text-slate-700">На что обратить внимание</div>
                    <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-5">
                      {aiInsights.focusItems.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <strong className="text-slate-900">
                      Игра без экрана на сегодня: {aiInsights.offlineGame.title}
                    </strong>
                    <span className="font-mono-num text-xs text-slate-500">
                      {aiInsights.offlineGame.durationMin} мин
                    </span>
                  </div>
                  {aiInsights.offlineGame.steps.length > 0 && (
                    <ol className="space-y-1 text-xs text-slate-700 list-decimal pl-4">
                      {aiInsights.offlineGame.steps.map((step, idx) => (
                        <li key={idx}>{step}</li>
                      ))}
                    </ol>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* Приключение: Тропа Умки */}
          <section
            className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4"
            data-testid="parent-adventure-section"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-slate-900">Приключение: Тропа Умки</h2>
                <p className="text-sm text-slate-600">
                  Игровая тропа из 40 полян по курсу Букваря: чтение через «ворота знаний» в лесу.
                  Поляны открываются по порядку, за каждую можно получить до 3 звёзд.
                </p>
              </div>
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-900 whitespace-nowrap">
                Полян: {adventureTotals.completed} из {adventureTotals.totalLevels}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-700">
              <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1">
                Звёзды: {adventureTotals.stars} из {adventureTotals.maxStars}
              </span>
              <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1">
                Жёлуди: {adventureAcorns} из {adventureTotals.totalLevels * 2}
              </span>
              <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1">
                Сейчас: поляна {adventureProgress.currentLevelNumber} · {adventureProgress.completedLevelNumbers.length >= adventureTotals.totalLevels ? 'все пройдены' : 'в пути'}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {ADVENTURE_LEVELS.map((level) => {
                const isDone = adventureProgress.completedLevelNumbers.includes(level.levelNumber);
                const stars = adventureProgress.starsByLevel[level.levelNumber] ?? 0;
                return (
                  <div
                    key={level.levelNumber}
                    className={`rounded-xl border p-3 ${
                      isDone ? 'border-emerald-200 bg-emerald-50/50' : 'border-slate-200 bg-slate-50/60'
                    }`}
                  >
                    <div className="text-[11px] font-semibold text-slate-500">
                      Поляна {level.levelNumber}
                      {level.letter ? ` · буква ${level.letter}` : ' · первые звуки'}
                    </div>
                    <div className="text-sm font-bold text-slate-900">{level.title}</div>
                    <div className="mt-1 text-xs font-semibold text-amber-700">
                      {isDone ? (
                        <span aria-label={`Звёзд: ${stars} из 3`}>
                          {'★'.repeat(stars)}
                          <span className="text-slate-300">{'★'.repeat(Math.max(0, 3 - stars))}</span>
                        </span>
                      ) : (
                        <span className="text-slate-400">ещё не пройдена</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            <div
              className={`rounded-xl border px-3 py-2.5 text-xs font-semibold ${
                adventureEchoLabels.length > 0
                  ? 'border-amber-200 bg-amber-50/80 text-amber-950'
                  : 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
              }`}
              data-testid="parent-adventure-echo"
            >
              <div className="font-extrabold">
                Лесное эхо — задания, которые стоит повторить
              </div>
              {adventureEchoLabels.length > 0 ? (
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {adventureEchoLabels.map((label) => (
                    <span
                      key={label}
                      className="rounded-full border border-amber-300 bg-white/80 px-2 py-0.5 text-[11px] font-extrabold text-amber-900"
                    >
                      {label}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-0.5 text-[11px] font-semibold text-emerald-800">
                  Пока трудных заданий нет: ошибки автоматически возвращаются через 2 поляны.
                </p>
              )}
              <p className="mt-1 text-[11px] font-medium text-slate-600">
                Ошибка возвращается через 2 поляны и ещё раз через 2. После двух верных ответов подряд задание считается освоенным.
              </p>
            </div>
            <div
              className="rounded-xl border border-sky-200 bg-sky-50/70 px-3 py-2.5"
              data-testid="parent-letter-mastery"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-extrabold text-sky-950">
                  Общая карта букв · Карта, Букварь и Приключение
                </div>
                <div className="text-[11px] font-bold text-sky-800">
                  Освоено {letterMasteryTotals.mastered} · в работе{' '}
                  {letterMasteryTotals.practiced + letterMasteryTotals.learning} · новых{' '}
                  {letterMasteryTotals.new}
                </div>
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                {sharedLetterMastery.map(({ letter, status }) => (
                  <span
                    key={letter}
                    title={
                      status === 'mastered'
                        ? 'Освоена'
                        : status === 'practiced'
                          ? 'Закрепляется'
                          : status === 'learning'
                            ? 'Знакомимся'
                            : 'Ещё впереди'
                    }
                    className={`inline-flex h-7 min-w-7 items-center justify-center rounded-lg border px-1.5 font-display text-xs font-black ${
                      status === 'mastered'
                        ? 'border-emerald-400 bg-emerald-500 text-white'
                        : status === 'practiced'
                          ? 'border-sky-300 bg-sky-100 text-sky-900'
                          : status === 'learning'
                            ? 'border-amber-300 bg-amber-100 text-amber-900'
                            : 'border-slate-200 bg-slate-50 text-slate-400'
                    }`}
                  >
                    {letter}
                  </span>
                ))}
              </div>
              <p className="mt-1.5 text-[11px] font-medium text-slate-600">
                Статус общий для всех режимов: урок Букваря, поляна Приключения и задания Карты обновляют одну карту букв.
              </p>
            </div>
            <p className="text-xs text-slate-500">
              Правила звёзд: 1 — пройти поляну, +1 — собрать все жёлуди, +1 — ответить без ошибок в воротах знаний.
              Ошибки не наказываются: ребёнок слышит подсказку и пробует снова.
            </p>
          </section>

          {/* Daily Exercises Recharts Visualization */}
          <section
            className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5"
            data-testid="daily-progress-chart-section"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-slate-900">
                  Выполненные упражнения по дням
                </h2>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-mono-num">
                  <span>Всего за {chartDays} дн.: {totalExercisesInRange}</span>
                  <span aria-hidden="true">·</span>
                  <span>Успешно: {totalCorrectInRange}</span>
                  <span aria-hidden="true">·</span>
                  <span>Активных дней: {activeDaysInRange}</span>
                </div>
              </div>

              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setChartDays(7)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    chartDays === 7 ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  7 дней
                </button>
                <button
                  type="button"
                  onClick={() => setChartDays(14)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    chartDays === 14 ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  14 дней
                </button>
              </div>
            </div>

            {totalExercisesInRange === 0 ? (
              <div className="rounded-xl bg-slate-50 border border-slate-200 px-5 py-10 text-center space-y-2">
                <p className="text-sm font-semibold text-slate-800">
                  За последние {chartDays} дней выполненных упражнений пока нет
                </p>
                <p className="text-xs text-slate-500">
                  После первых заданий в мини-уроке здесь появится динамика активности по дням.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-5 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-2">
                    <span className="w-3 h-3 rounded-xs bg-sky-600 inline-block" aria-hidden="true" />
                    Всего выполнено
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <span className="w-3 h-3 rounded-xs bg-emerald-600 inline-block" aria-hidden="true" />
                    Верно с первой попытки
                  </span>
                </div>

                <div className="w-full h-64 min-w-0" data-testid="daily-exercises-chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={dailySeries}
                      margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
                      barGap={4}
                    >
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                      <XAxis
                        dataKey={chartDays === 7 ? 'weekday' : 'shortDate'}
                        tick={{ fill: '#64748b', fontSize: 12 }}
                        axisLine={{ stroke: '#e2e8f0' }}
                        tickLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fill: '#64748b', fontSize: 12 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: '#f8fafc' }}
                        content={({ active, payload }) => {
                          if (!active || !payload || payload.length === 0) return null;
                          const point = payload[0].payload as DailyExercisePoint;
                          return (
                            <div className="bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 shadow-sm text-xs space-y-1">
                              <div className="font-bold text-slate-900">
                                {point.weekday} · {point.shortDate}
                              </div>
                              <div className="text-slate-700 font-mono-num">
                                Всего выполнено: <strong>{point.total}</strong>
                              </div>
                              <div className="text-emerald-700 font-mono-num">
                                Верно с 1-й попытки: <strong>{point.correct}</strong>
                              </div>
                              {point.needsPractice > 0 && (
                                <div className="text-amber-700 font-mono-num">
                                  На повторение: <strong>{point.needsPractice}</strong>
                                </div>
                              )}
                            </div>
                          );
                        }}
                      />
                      <Bar
                        dataKey="total"
                        name="Всего выполнено"
                        fill="#0284c7"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={28}
                      />
                      <Bar
                        dataKey="correct"
                        name="Верно"
                        fill="#059669"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={28}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </section>

          {/* Mastery Matrices */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
              <div className="flex items-baseline justify-between">
                <h2 className="text-lg font-bold text-slate-900">Освоение звуков и букв</h2>
                <span className="text-xs text-slate-500">Порядок введения: первые буквы → остальные по частоте</span>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                {letterItems.map(({ unit, mastery }) => {
                  const pct = Math.round((mastery?.score ?? 0) * 100);
                  const isWeak = mastery && mastery.attempts > 0 && mastery.score < 0.65;
                  return (
                    <div
                      key={unit.id}
                      className={`rounded-xl p-3 ${
                        isWeak ? 'bg-amber-50 border border-amber-300' : 'bg-slate-50'
                      }`}
                    >
                      <div className="flex items-baseline justify-between">
                        <span className="text-xl font-extrabold text-slate-900">{unit.letter}</span>
                        <span className="font-mono-num text-xs font-semibold text-slate-600">{pct}%</span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-1">
                        {mastery?.attempts ? `Попыток: ${mastery.attempts}` : 'Ещё не изучен'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
              <div className="flex items-baseline justify-between">
                <h2 className="text-lg font-bold text-slate-900">Слоги-слияния и SRS</h2>
                <span className="text-xs text-slate-500">Повторение: {dueSrs.length} в очереди</span>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                {syllableItems.map(({ unit, mastery }) => {
                  const pct = Math.round((mastery?.score ?? 0) * 100);
                  const isWeak = mastery && mastery.attempts > 0 && mastery.score < 0.65;
                  return (
                    <div
                      key={unit.id}
                      className={`rounded-xl p-3 ${
                        isWeak ? 'bg-amber-50 border border-amber-300' : 'bg-slate-50'
                      }`}
                    >
                      <div className="flex items-baseline justify-between">
                        <span className="text-lg font-extrabold text-slate-900">{unit.syllable}</span>
                        <span className="font-mono-num text-xs font-semibold text-slate-600">{pct}%</span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-1">
                        {mastery?.avgResponseMs
                          ? `${(mastery.avgResponseMs / 1000).toFixed(1)} с`
                          : 'Впереди'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Error Bank & Offline Ideas */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
              <h2 className="text-lg font-bold text-slate-900">Банк типичных трудностей</h2>
              {errorSummaries.length === 0 ? (
                <p className="text-sm text-slate-600">
                  Зафиксированных трудностей пока нет. Приложение бережно отслеживает путаницу звуков и паузы при слиянии слогов.
                </p>
              ) : (
                <div className="divide-y divide-slate-200">
                  {errorSummaries.map((err) => (
                    <div key={err.pattern} className="py-3 first:pt-0 last:pb-0 space-y-1">
                      <div className="flex items-center justify-between text-sm font-semibold text-slate-900">
                        <span>{err.label}</span>
                        <span className="font-mono-num text-xs text-amber-800">{err.count} раз(а)</span>
                      </div>
                      <p className="text-xs text-slate-600">{err.advice}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
              <h2 className="text-lg font-bold text-slate-900">Чем заняться офлайн (без экрана)</h2>
              <div className="divide-y divide-slate-200">
                {OFFLINE_ACTIVITIES.map((act) => (
                  <div key={act.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                    <div className="flex items-center justify-between text-sm">
                      <strong className="text-slate-900">{act.title}</strong>
                      <span className="text-xs text-slate-500">{act.age}</span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{act.description}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}

      {activeTab === 'printables' && (
        <div className="space-y-6">
          <div className="no-print bg-white border border-slate-200 rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-slate-900">Карточки букв и слогов для вырезания</h2>
              <p className="text-sm text-slate-600">
                Гласные выделены красным, согласные — синим. На обратной стороне напоминайте ребёнку только звук.
              </p>
            </div>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white font-semibold text-sm hover:bg-slate-800 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Распечатать лист
            </button>
          </div>

          <div className="print-sheet bg-white border border-slate-200 rounded-2xl p-6 space-y-6">
            <div>
              <h3 className="text-sm font-bold text-slate-700 mb-3">Звуковые карточки (1–{PHONEMES.length})</h3>
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-3">
                {PHONEMES.map((p) => (
                  <div
                    key={p.id}
                    className="border-2 border-dashed border-slate-300 rounded-xl p-4 text-center space-y-1"
                  >
                    <div
                      className={`text-4xl font-extrabold ${
                        p.category === 'vowel' ? 'text-red-600' : 'text-sky-700'
                      }`}
                    >
                      {p.letter}
                    </div>
                    <div className="text-xs text-slate-500">звук «{p.soundCue}»</div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold text-slate-700 mb-3">Карточки слогов-слияний</h3>
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-3">
                {SYLLABLES.map((s) => (
                  <div
                    key={s.id}
                    className="border-2 border-dashed border-slate-300 rounded-xl p-4 text-center"
                  >
                    <div className="text-3xl font-extrabold text-slate-900">{s.syllable}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'curriculum' && (
        <div className="space-y-6" data-testid="parent-curriculum-view">
          <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-2">
            <h2 className="text-lg font-bold text-slate-900">
              Методическая программа «Читаем с нуля» — 40 уроков и 33 буквы
            </h2>
            <p className="text-sm text-slate-600">
              Последовательность введения звуков и букв без побуквенных названий («ммм», а не «эм»).
              Все 40 уроков открыты для ребёнка в детском режиме («Букварь»): от подготовки и первых
              гласных до мягкого и твёрдого знаков и итогового чтения. Каждое слово строится только
              из уже пройденных букв.
            </p>
          </section>

          <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Мини-словарь: как объяснить ребёнку
              </h2>
              <p className="text-sm text-slate-600">
                Короткие формулировки для взрослых и детей. Ребёнку достаточно одной фразы —
                кнопкой озвучивается именно детский вариант.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {CONCEPT_LIST.map((concept) => (
                <div
                  key={concept.id}
                  data-testid={`parent-concept-${concept.id}`}
                  className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-extrabold text-slate-900">{concept.title}</h3>
                    <button
                      type="button"
                      onClick={() =>
                        speakRussian(concept.childText, state.settings.soundEnabled, 0.88, 'sentence')
                      }
                      aria-label={`Послушать объяснение: ${concept.title}`}
                      className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-xl border border-sky-200 bg-sky-50 px-2 text-sky-700 hover:bg-sky-100 cursor-pointer"
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="text-sm text-slate-700">{concept.parentText}</p>
                  <p className="text-xs font-semibold text-sky-800">
                    Ребёнку: «{concept.childText}»
                  </p>
                </div>
              ))}
            </div>
          </section>

          {PRIMER_STAGES.map((stage) => {
            const stageLessons = PRIMER_LESSONS.filter((l) => l.stageId === stage.id);
            return (
              <section
                key={stage.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wide text-sky-700">
                      Этап {stage.order} из 7
                    </span>
                    <h3 className="text-base font-bold text-slate-900">{stage.title}</h3>
                    <p className="text-xs text-slate-600">{stage.description}</p>
                  </div>
                  <span className="text-xs font-semibold text-slate-500">
                    Уроки {stageLessons[0]?.lessonNumber}–{stageLessons[stageLessons.length - 1]?.lessonNumber}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {stageLessons.map((lesson) => {
                    const isDone = state.primerCourse.completedLessonNumbers.includes(lesson.lessonNumber);
                    return (
                      <div
                        key={lesson.lessonNumber}
                        className={`rounded-xl border p-4 space-y-2 ${
                          isDone ? 'border-emerald-300 bg-emerald-50/40' : 'border-slate-200 bg-slate-50/50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-500">
                            Урок {lesson.lessonNumber}
                            {lesson.isPilotPlayable ? ' · открыт ребёнку' : ' · план'}
                          </span>
                          <div className="flex items-center gap-2">
                            {lesson.targetLetter && (
                              <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md border border-rose-200 bg-rose-50 px-1.5 text-xs font-extrabold text-rose-700">
                                {lesson.targetLetter}
                              </span>
                            )}
                            <span className="text-[11px] font-semibold text-slate-500">
                              {lesson.unlockedLetters.length}/33 букв
                            </span>
                          </div>
                        </div>
                        <div className="font-bold text-sm text-slate-900">{lesson.title}</div>
                        <p className="text-xs text-slate-600">{lesson.goal}</p>
                        <div className="text-[11px] text-slate-700 space-y-1 pt-1 border-t border-slate-200/70">
                          {lesson.syllables.length > 0 && (
                            <div>
                              <strong>Слоги:</strong> {lesson.syllables.join(', ')}
                            </div>
                          )}
                          {lesson.words.length > 0 && (
                            <div>
                              <strong>Слова:</strong> {lesson.words.join(', ')}
                            </div>
                          )}
                          {lesson.sentences.length > 0 && (
                            <div>
                              <strong>Фразы:</strong> {lesson.sentences.join(' ')}
                            </div>
                          )}
                          <div className="text-emerald-800">
                            <strong>Критерий усвоения:</strong> {lesson.verificationCheck}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {activeTab === 'pro' && (
        <ParentProView
          childName={childLabel}
          reportGeneratedAt={reportGeneratedAt}
          onOpenAnalytics={() => setActiveTab('analytics')}
          onOpenPrintables={() => setActiveTab('printables')}
        />
      )}

      {activeTab === 'privacy' && (
        <>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Screen time limit */}
          <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
            <div className="flex items-center gap-2.5">
              <Clock className="w-5 h-5 text-sky-600" />
              <h2 className="text-lg font-bold text-slate-900">Ограничение экранного времени</h2>
            </div>
            <div className="space-y-3">
              <div className="flex items-center justify-between text-sm">
                <label htmlFor="daily-limit-slider" className="font-semibold text-slate-800">
                  Дневной лимит занятий:
                </label>
                <span className="font-mono-num font-bold text-slate-900">
                  {state.settings.dailyLimitMinutes} мин/день
                </span>
              </div>
              <input
                id="daily-limit-slider"
                type="range"
                min={5}
                max={30}
                step={5}
                value={state.settings.dailyLimitMinutes}
                onChange={(e) => onUpdateDailyLimit(Number(e.target.value))}
                className="w-full accent-sky-600 cursor-pointer"
              />
              <p className="text-xs text-slate-500">
                Рекомендуем 5–15 минут в день. Когда время подойдёт к концу, Умка мягко предложит перерыв без штрафов.
              </p>
            </div>

            <div className="border-t border-slate-200 pt-4 space-y-2">
              <label htmlFor="child-name-input" className="block text-sm font-semibold text-slate-800">
                Имя ребёнка (необязательно):
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  id="child-name-input"
                  type="text"
                  maxLength={24}
                  value={state.childName}
                  onChange={(e) => onUpdateChildName(e.target.value)}
                  placeholder="Например, Миша"
                  className="w-full sm:w-64 px-3.5 py-2 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-sky-600"
                />
                <button
                  type="button"
                  onClick={() =>
                    speakRussian(
                      CHILD_GREETING_TEMPLATE,
                      state.settings.soundEnabled,
                      0.9,
                      'sentence'
                    )
                  }
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-extrabold text-sky-800 hover:bg-sky-100 cursor-pointer"
                >
                  <Volume2 className="h-4 w-4" />
                  Послушать приветствие
                </button>
              </div>
              <p className="text-xs text-slate-500">
                Имя необязательно. Оно хранится только на этом устройстве и используется для
                подписи в кабинете; в озвучку и AI-запросы не передаётся.
              </p>
            </div>

            <div className="border-t border-slate-200 pt-4 space-y-2" data-testid="theme-setting">
              <div className="flex items-center gap-2">
                <Palette className="h-4 w-4 text-violet-700" />
                <h3 className="text-sm font-semibold text-slate-800">Мир приложения</h3>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-xl bg-violet-50 px-3 py-2 text-sm font-bold text-violet-900">
                  {theme.label}
                </span>
                <button
                  type="button"
                  onClick={openPicker}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-violet-200 bg-white px-3 py-2 text-xs font-extrabold text-violet-800 hover:bg-violet-50 cursor-pointer"
                >
                  <Palette className="h-4 w-4" />
                  Сменить мир
                </button>
              </div>
              <p className="text-xs text-slate-500">
                {themes.length > 1
                  ? 'Мир меняет только оформление: фоны и картинки станций. Уроки, прогресс и голос Умки остаются прежними.'
                  : 'Пока доступен один мир. Новые миры появятся позже — их можно добавить без изменения уроков.'}
              </p>
            </div>
          </section>

          {/* Privacy & Voice Recordings */}
          <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-5 h-5 text-emerald-700" />
              <h2 className="text-lg font-bold text-slate-900">Приватность и записи голоса (COPPA / GDPR-K)</h2>
            </div>

            <p className="text-sm text-slate-600">
              Весь прогресс хранится локально на этом устройстве. Записи голоса не отправляются на внешние серверы и могут быть удалены одной кнопкой.
            </p>

            <label className="flex items-start gap-3 text-sm text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={state.settings.localVoiceConsent}
                onChange={onToggleVoiceConsent}
                className="mt-1 w-4 h-4 accent-sky-600"
              />
              <span>Разрешить локальное прослушивание чтения вслух в текущем браузере</span>
            </label>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  onDeleteVoiceRecordings();
                  setVoiceClearedMsg(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-red-300 bg-red-50 text-red-900 text-sm font-semibold hover:bg-red-100 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                Удалить записи голоса
              </button>
              <span className="text-xs text-slate-500">
                {hasLocalAudioClips ? 'Есть временная запись в памяти' : 'Записей голоса нет'}
              </span>
            </div>

            {voiceClearedMsg && (
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="w-4 h-4" />
                Все временные голосовые фрагменты очищены.
              </div>
            )}

            <div className="border-t border-slate-200 pt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onResetProgress}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Начать с чистого листа
              </button>
              <button
                type="button"
                onClick={onSeedDemoProgress}
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
              >
                Восстановить учебный пример
              </button>
            </div>
          </section>
        </div>

        <section className="mt-6 bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-5 h-5 text-violet-600" />
            <h2 className="text-lg font-bold text-slate-900">Анимация и подсказки</h2>
          </div>
          <p className="text-sm text-slate-600">
            Фон и Умка могут двигаться спокойнее, а подсказки — показывать, куда нажать или что
            перетащить. Это не влияет на прогресс и звук.
          </p>
          <label className="flex items-start gap-3 text-sm text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={state.settings.quietAnimations}
              onChange={onToggleQuietAnimations}
              className="mt-1 w-4 h-4 accent-violet-600"
            />
            <span>
              <strong className="font-bold">Тихая анимация</strong>
              <span className="block text-xs text-slate-500">
                Меньше движения фона и Умки. Полезно, если ребёнок легко отвлекается.
              </span>
            </span>
          </label>
          <label className="flex items-start gap-3 text-sm text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={state.settings.showHints}
              onChange={onToggleHints}
              className="mt-1 w-4 h-4 accent-violet-600"
            />
            <span>
              <strong className="font-bold">Подсказки с Умкой</strong>
              <span className="block text-xs text-slate-500">
                Крыло Умки показывает движение в новых заданиях. Можно отключить.
              </span>
            </span>
          </label>
          <label className="flex items-start gap-3 text-sm text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={state.settings.autoPlayLessonIntro}
              onChange={onToggleAutoPlayLessonIntro}
              className="mt-1 w-4 h-4 accent-violet-600"
            />
            <span>
              <strong className="font-bold">Озвучивать новое задание автоматически</strong>
              <span className="block text-xs text-slate-500">
                При появлении нового шага или задания инструкция звучит один раз. Повторить можно
                кнопкой; озвучка слов-ответов и образцов остаётся по кнопке.
              </span>
            </span>
          </label>
        </section>

        <section
          className="mt-6 bg-white border border-slate-200 rounded-2xl p-6 space-y-4"
          data-testid="parent-reading-sound-settings"
        >
          <div className="flex items-center gap-2.5">
            <Type className="w-5 h-5 text-sky-600" />
            <h2 className="text-lg font-bold text-slate-900">Чтение и звук для ребёнка</h2>
          </div>
          <p className="text-sm text-slate-600">
            Эти настройки скрыты от ребёнка, чтобы не отвлекать его во время занятий на карте и в уроках.
          </p>
          <label className="flex items-start gap-3 text-sm text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={state.settings.dyslexiaMode}
              onChange={() => onToggleSetting('dyslexiaMode')}
              className="mt-1 w-4 h-4 accent-sky-600"
            />
            <span>
              <strong className="inline-flex items-center gap-1.5 font-bold">
                <Type className="w-4 h-4 text-sky-600" />
                Лёгкое чтение
              </strong>
              <span className="block text-xs text-slate-500">
                Крупнее шрифт и увеличенный межбуквенный интервал во всех детских заданиях.
              </span>
            </span>
          </label>
          <label className="flex items-start gap-3 text-sm text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={state.settings.highContrast}
              onChange={() => onToggleSetting('highContrast')}
              className="mt-1 w-4 h-4 accent-sky-600"
            />
            <span>
              <strong className="inline-flex items-center gap-1.5 font-bold">
                <Eye className="w-4 h-4 text-sky-600" />
                Высокий контраст
              </strong>
              <span className="block text-xs text-slate-500">
                Более чёткие границы карточек и контрастный текст.
              </span>
            </span>
          </label>
          <label className="flex items-start gap-3 text-sm text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={state.settings.soundEnabled}
              onChange={() => onToggleSetting('soundEnabled')}
              className="mt-1 w-4 h-4 accent-sky-600"
            />
            <span>
              <strong className="inline-flex items-center gap-1.5 font-bold">
                <Volume2 className="w-4 h-4 text-sky-600" />
                Озвучка в уроках
              </strong>
              <span className="block text-xs text-slate-500">
                Включает голосовые подсказки, похвалу Умки и озвучку букв, слогов и слов. Не
                отключает звуки интерфейса.
              </span>
            </span>
          </label>
          <label className="flex items-start gap-3 text-sm text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={state.settings.uiSoundsEnabled}
              onChange={onToggleUiSounds}
              className="mt-1 w-4 h-4 accent-sky-600"
            />
            <span>
              <strong className="inline-flex items-center gap-1.5 font-bold">
                <Sparkles className="w-4 h-4 text-sky-600" />
                Звуки интерфейса
              </strong>
              <span className="block text-xs text-slate-500">
                Мягкие сигналы при выборе ответа, завершении шага и открытии урока. Не зависят от
                озвучки заданий.
              </span>
            </span>
          </label>
          <div className="border-t border-slate-200 pt-4 space-y-3">
            <label className="flex items-start gap-3 text-sm text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={state.settings.musicEnabled}
                onChange={onToggleMusic}
                className="mt-1 w-4 h-4 accent-sky-600"
              />
              <span>
                <strong className="inline-flex items-center gap-1.5 font-bold">
                  <Music className="w-4 h-4 text-sky-600" />
                  Фоновая музыка
                </strong>
                <span className="block text-xs text-slate-500">
                  Весёлая мелодия на карте и спокойная — в альбоме. В уроках, букваре и заданиях
                  на слух музыки нет. По умолчанию выключена.
                </span>
              </span>
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <label htmlFor="music-volume-slider" className="text-sm font-semibold text-slate-800">
                Громкость музыки: {Math.round(state.settings.musicVolume * 100)}%
              </label>
              <input
                id="music-volume-slider"
                type="range"
                min={0}
                max={100}
                step={5}
                value={Math.round(state.settings.musicVolume * 100)}
                disabled={!state.settings.musicEnabled}
                onChange={(e) => onUpdateMusicVolume(Number(e.target.value) / 100)}
                className="w-full sm:w-56 accent-sky-600 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
              />
              <button
                type="button"
                onClick={() => playUiChime('success')}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-extrabold text-sky-800 hover:bg-sky-100 cursor-pointer"
              >
                <Volume2 className="h-4 w-4" />
                Проверить звук
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Музыка плавно приглушается, когда говорит Умка, и останавливается, если свернуть
              вкладку.
            </p>
          </div>
        </section>
        </>
      )}
    </div>
  );
};
