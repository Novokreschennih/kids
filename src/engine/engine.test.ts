import test from 'node:test';
import assert from 'node:assert/strict';
import { AUDITORY_TASKS, PHONEMES, SYLLABLES, WORDS } from './curriculum';
import {
  buildAiContextFromState,
  createInitialLearnerState,
  createSeededLearnerState,
  evaluateAsrAttempt,
  evaluateStrokeTraceCoverage,
  getDailyExerciseSeries,
  getDueSrsItems,
  getLevelReadiness,
  getParentRecommendations,
  normalizeLearnerStateForToday,
  orderItemsBySrs,
  recordPracticeAttempt,
} from './mastery';
import { getCompanionChapters, getCurrentCompanionStatus } from './gamification';

test('curriculum teaches vowels before sonorants, pure sounds, and includes 20 syllables & 10 words', () => {
  const firstFive = PHONEMES.slice(0, 5).map((p) => p.letter);
  assert.deepEqual(firstFive, ['А', 'О', 'У', 'Ы', 'И']);

  const sonorants = PHONEMES.slice(5, 9).map((p) => p.letter);
  assert.deepEqual(sonorants, ['М', 'Н', 'Л', 'Р']);

  assert.ok(PHONEMES.length >= 18);
  assert.equal(SYLLABLES.length, 20);
  assert.ok(WORDS.length >= 10);
  assert.ok(AUDITORY_TASKS.length >= 6);

  const m = PHONEMES.find((p) => p.letter === 'М');
  assert.ok(m);
  assert.equal(m.soundCue, 'ммм');
  assert.ok(!m.soundCue.includes('эм'));
  assert.ok(SYLLABLES.some((s) => s.syllable === 'МА'));
});

test('mastery recording updates scores gently without harsh punishment and unlocks first word', () => {
  const initial = createInitialLearnerState(1000);
  const afterWord = recordPracticeAttempt(initial, {
    itemId: 'w_mama',
    label: 'МАМА',
    level: 3,
    isCorrect: true,
    responseMs: 1400,
    unlockedWord: 'МАМА',
    now: 5000,
  });

  assert.equal(afterWord.unlockedWords.includes('МАМА'), true);
  assert.equal(afterWord.firstWordReadAt, 5000);
  assert.ok(afterWord.items['w_mama'].score >= 0.65);

  const afterMiss = recordPracticeAttempt(afterWord, {
    itemId: 'w_mama',
    label: 'МАМА',
    level: 3,
    isCorrect: false,
    responseMs: 2500,
    errorPattern: 'syllable_pause',
    now: 6000,
  });

  assert.equal(afterMiss.unlockedWords.includes('МАМА'), true);
  assert.equal(afterMiss.errors.syllable_pause, 1);
  assert.ok(afterMiss.items['w_mama'].score >= 0.5);
});

test('ASR evaluation never punishes low-confidence child speech', () => {
  const lowConf = evaluateAsrAttempt('Мама мыла раму', 'мама', 0.35);
  assert.equal(lowConf.status, 'low_confidence');

  const accepted = evaluateAsrAttempt('Мама мыла раму', 'мама мыла раму', 0.9);
  assert.equal(accepted.status, 'accepted');

  const gentleRetry = evaluateAsrAttempt('Мама мыла раму', 'кот спит', 0.85);
  assert.equal(gentleRetry.status, 'retry_gentle');
});

test('SRS due queue, lesson ordering, and parent recommendations surface struggling R-syllables', () => {
  const now = 10_000_000;
  const seeded = createSeededLearnerState(now);
  const due = getDueSrsItems(seeded, now);
  assert.ok(due.some((item) => item.id === 'ph_r' || item.id === 'syl_ra'));

  const orderedSyls = orderItemsBySrs(SYLLABLES, seeded, now);
  assert.equal(orderedSyls[0].id, 'syl_ra');

  const recs = getParentRecommendations(seeded);
  assert.ok(recs.some((r) => r.includes('Р')));
});

test('daily state normalization resets screen time on a new day without losing unlocked words', () => {
  const day1 = new Date('2026-11-28T10:00:00Z').getTime();
  const day2 = new Date('2026-11-29T10:00:00Z').getTime();
  const seeded = createSeededLearnerState(day1);
  seeded.minutesPracticedToday = 14;

  const sameDay = normalizeLearnerStateForToday(seeded, day1 + 3600_000);
  assert.equal(sameDay.minutesPracticedToday, 14);

  const nextDay = normalizeLearnerStateForToday(seeded, day2);
  assert.equal(nextDay.minutesPracticedToday, 0);
  assert.deepEqual(nextDay.unlockedWords, seeded.unlockedWords);
});

test('stroke trace coverage rejects single stray taps and accepts tracing along letter strokes', () => {
  const mUnit = PHONEMES.find((p) => p.letter === 'М');
  assert.ok(mUnit);

  assert.equal(evaluateStrokeTraceCoverage(mUnit.strokes, [[10, 10], [12, 12]]), false);

  const traced: Array<[number, number]> = [
    [44, 168],
    [44, 100],
    [44, 34],
    [72, 74],
    [100, 114],
    [128, 74],
    [156, 34],
    [156, 100],
    [156, 168],
  ];
  assert.equal(evaluateStrokeTraceCoverage(mUnit.strokes, traced), true);
});

test('level readiness reflects real attempts across levels 0, 4, and 5', () => {
  const fresh = createInitialLearnerState(1000);
  assert.equal(getLevelReadiness(fresh, 0).progressPct, 0);
  assert.equal(getLevelReadiness(fresh, 4).progressPct, 0);
  assert.equal(getLevelReadiness(fresh, 5).progressPct, 0);

  const afterHearing = recordPracticeAttempt(fresh, {
    itemId: 'aud_1',
    label: 'мыло',
    level: 0,
    isCorrect: true,
    responseMs: 1200,
    now: 2000,
  });
  assert.ok(getLevelReadiness(afterHearing, 0).progressPct > 0);
});

test('companion chapters unlock purely through words read without streak penalties', () => {
  const state = createSeededLearnerState(10_000);
  const chapters = getCompanionChapters(state);
  assert.equal(chapters[0].unlocked, true);
  assert.equal(chapters[1].unlocked, true);

  const status = getCurrentCompanionStatus(state);
  assert.equal(status.activeChapter.chapterNumber, 2);
  assert.equal(status.shouldSuggestBreak, false);
});

test('dailyActivity records completed exercises by day and feeds getDailyExerciseSeries', () => {
  const day1 = new Date('2026-11-28T12:00:00').getTime();
  const day2 = new Date('2026-11-29T12:00:00').getTime();

  let state = createInitialLearnerState(day1);
  state = recordPracticeAttempt(state, {
    itemId: 'ph_a',
    label: 'А',
    level: 1,
    isCorrect: true,
    responseMs: 900,
    now: day1,
  });
  state = recordPracticeAttempt(state, {
    itemId: 'ph_r',
    label: 'Р',
    level: 1,
    isCorrect: false,
    responseMs: 1800,
    errorPattern: 'r_articulation',
    now: day2,
  });

  const series = getDailyExerciseSeries(state, 7, day2);
  assert.equal(series.length, 7);
  assert.equal(series[5].total, 1);
  assert.equal(series[5].correct, 1);
  assert.equal(series[6].total, 1);
  assert.equal(series[6].correct, 0);
  assert.equal(series[6].needsPractice, 1);

  // Seeded state produces populated 7-day activity without empty zero-only chart
  const seeded = createSeededLearnerState(day2);
  const seededSeries = getDailyExerciseSeries(seeded, 7, day2);
  const totalSeeded = seededSeries.reduce((acc, p) => acc + p.total, 0);
  assert.ok(totalSeeded >= 60);
});

test('buildAiContextFromState extracts mastered letters, struggling items, and 7-day exercise summary', () => {
  const now = new Date('2026-11-29T12:00:00').getTime();
  const seeded = createSeededLearnerState(now);
  const ctx = buildAiContextFromState(seeded, now);

  assert.equal(ctx.childName, 'Миша');
  assert.ok(ctx.masteredLetters.includes('А'));
  assert.ok(ctx.masteredLetters.includes('М'));
  assert.ok(ctx.strugglingItems.includes('Р'));
  assert.ok(ctx.strugglingItems.includes('РА'));
  assert.deepEqual(ctx.unlockedWords, ['МАМА', 'МЫЛО']);
  assert.ok(ctx.recent7DaysExercises >= 60);
  assert.ok(ctx.errorPatterns.length >= 1);
});

