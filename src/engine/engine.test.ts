import test from 'node:test';
import assert from 'node:assert/strict';
import { AUDITORY_TASKS, PHONEMES, SYLLABLES, WORDS } from './curriculum';
import {
  awardStepXp,
  buildAiContextFromState,
  buildDailyWarmupQueue,
  completeLearnerLevel,
  createInitialLearnerState,
  createSeededLearnerState,
  evaluateAsrAttempt,
  evaluateStrokeTraceCoverage,
  getDailyExerciseSeries,
  getDueSrsItems,
  getLevelReadiness,
  getParentRecommendations,
  getRecommendedPhonemeIndex,
  getSyllableDotCount,
  isCurriculumLevelComplete,
  LearnerState,
  normalizeLearnerStateForToday,
  orderItemsBySrs,
  recordPracticeAttempt,
  STEP_XP,
} from './mastery';
import {
  getCompanionChapters,
  getCurrentCompanionStatus,
  getPetProgress,
  LEVEL_COMPLETION_XP,
} from './gamification';

function answerEveryItemCorrectly(state: LearnerState, levelId: number): LearnerState {
  const levelItems = Object.values(state.items).filter((item) => item.level === levelId);
  for (const item of levelItems) {
    state = recordPracticeAttempt(state, {
      itemId: item.id,
      label: item.label,
      level: item.level,
      isCorrect: true,
      responseMs: 1000,
      now: 5000,
    });
  }
  return state;
}

test('curriculum covers the full Russian alphabet and keeps the phonics teaching order', () => {
  const firstFive = PHONEMES.slice(0, 5).map((p) => p.letter);
  assert.deepEqual(firstFive, ['А', 'О', 'У', 'Ы', 'И']);

  const sonorants = PHONEMES.slice(5, 9).map((p) => p.letter);
  assert.deepEqual(sonorants, ['М', 'Н', 'Л', 'Р']);

  assert.equal(PHONEMES.length, 33);
  assert.equal(new Set(PHONEMES.map((unit) => unit.id)).size, 33);
  for (const letter of 'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ') {
    assert.ok(PHONEMES.some((unit) => unit.letter === letter), `Нет буквы ${letter}`);
  }
  assert.equal(SYLLABLES.length, 20);
  assert.ok(WORDS.length >= 10);
  assert.ok(AUDITORY_TASKS.length >= 6);

  const m = PHONEMES.find((p) => p.letter === 'М');
  assert.ok(m);
  assert.equal(m.soundCue, 'ммм');
  assert.ok(!m.soundCue.includes('эм'));
  assert.ok(SYLLABLES.some((s) => s.syllable === 'МА'));
});

test('silent signs and iotated vowels have methodically accurate audio cues', () => {
  const hardSign = PHONEMES.find((unit) => unit.id === 'ph_hard_sign');
  const softSign = PHONEMES.find((unit) => unit.id === 'ph_soft_sign');
  assert.equal(hardSign?.category, 'special');
  assert.equal(softSign?.category, 'special');
  assert.match(hardSign?.soundCue ?? '', /Сам звука не имеет/);
  assert.match(softSign?.soundCue ?? '', /Сам звука не имеет/);

  for (const [id, cue] of [
    ['ph_e', 'йэ'],
    ['ph_yo', 'йо'],
    ['ph_yu', 'йу'],
    ['ph_ya', 'йа'],
  ]) {
    const unit = PHONEMES.find((item) => item.id === id);
    assert.equal(unit?.soundCue, cue);
    assert.match(unit?.parentTip ?? '', /В начале слова/);
  }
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

test('level completion requires every answer and awards XP exactly once through all pet stages', () => {
  let state = createInitialLearnerState(1000);
  assert.equal(state.experience, 0);
  assert.equal(getPetProgress(state).stage, 0);

  const lastTask = AUDITORY_TASKS[AUDITORY_TASKS.length - 1];
  state = recordPracticeAttempt(state, {
    itemId: lastTask.id,
    label: lastTask.word,
    level: 0,
    isCorrect: true,
    responseMs: 1000,
    now: 2000,
  });
  const prematureCompletion = completeLearnerLevel(state, 0);
  assert.equal(prematureCompletion, state);
  assert.equal(prematureCompletion.experience, 0);
  assert.equal(isCurriculumLevelComplete(state, 0), false);

  state = answerEveryItemCorrectly(state, 0);
  assert.equal(isCurriculumLevelComplete(state, 0), true);
  state = completeLearnerLevel(state, 0);
  assert.equal(state.experience, LEVEL_COMPLETION_XP);
  assert.deepEqual(state.completedLevelIds, [0]);
  assert.equal(getPetProgress(state).stage, 1);
  assert.equal(getPetProgress(state).accessories[0].id, 'scarf');

  const afterRepeat = completeLearnerLevel(state, 0);
  assert.equal(afterRepeat, state);
  assert.equal(afterRepeat.experience, LEVEL_COMPLETION_XP);

  for (const levelId of [1, 2, 3, 4, 5]) {
    state = answerEveryItemCorrectly(state, levelId);
    state = completeLearnerLevel(state, levelId);
  }
  assert.equal(state.experience, 6 * LEVEL_COMPLETION_XP);
  assert.deepEqual(state.completedLevelIds, [0, 1, 2, 3, 4, 5]);
  assert.equal(getPetProgress(state).stage, 4);
  assert.equal(getPetProgress(state).nextThreshold, null);
  assert.equal(getPetProgress(state).progressPct, 100);
});

test('legacy migration recognizes fully answered levels even below the mastery threshold', () => {
  let completed = createInitialLearnerState(10_000);
  completed = answerEveryItemCorrectly(completed, 0);
  completed = answerEveryItemCorrectly(completed, 1);
  assert.equal(completed.items.ph_m.score, 0.65);
  assert.equal(getLevelReadiness(completed, 1).isReadyForNext, false);

  const legacy = JSON.parse(JSON.stringify(completed)) as Partial<LearnerState>;
  delete legacy.experience;
  delete legacy.completedLevelIds;

  const normalized = normalizeLearnerStateForToday(legacy as LearnerState, 11_000);
  assert.deepEqual(normalized.completedLevelIds, [0, 1]);
  assert.equal(normalized.experience, 2 * LEVEL_COMPLETION_XP);
  assert.equal(normalized.items.ph_m.score, 0.65);
  assert.equal(isCurriculumLevelComplete(normalized, 2), false);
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

test('non-reader progressive helpers start at Level 0, vowel А, and parse visual syllable dot counts', () => {
  const fresh = createInitialLearnerState(10_000);
  assert.equal(fresh.currentLevel, 0);
  assert.equal(getRecommendedPhonemeIndex(fresh, 10_000), 0);

  let afterA = recordPracticeAttempt(fresh, {
    itemId: 'ph_a',
    label: 'А',
    level: 1,
    isCorrect: true,
    responseMs: 1000,
    now: 11_000,
  });
  assert.equal(getRecommendedPhonemeIndex(afterA, 11_500), 0);

  afterA = recordPracticeAttempt(afterA, {
    itemId: 'ph_a',
    label: 'А',
    level: 1,
    isCorrect: true,
    responseMs: 1000,
    now: 12_000,
  });
  assert.equal(getRecommendedPhonemeIndex(afterA, 12_500), 1);

  const seeded = createSeededLearnerState(10_000_000);
  const rIndex = PHONEMES.findIndex((p) => p.id === 'ph_r');
  assert.equal(getRecommendedPhonemeIndex(seeded, 10_000_000), rIndex);

  assert.equal(getSyllableDotCount('1 слог', 'один слог'), 1);
  assert.equal(getSyllableDotCount('2 слога', 'два слога'), 2);
  assert.equal(getSyllableDotCount('3 слога', 'три слога'), 3);
  assert.equal(getSyllableDotCount('', 'два слога'), 2);
});

test('auditory tasks expand to 12 items, awardStepXp increments XP safely, and buildDailyWarmupQueue prioritizes weak SRS items', () => {
  assert.ok(AUDITORY_TASKS.length >= 12);

  const fresh = createInitialLearnerState(10_000);
  const afterStep = awardStepXp(fresh, STEP_XP);
  assert.equal(afterStep.experience, STEP_XP);
  assert.equal(awardStepXp(afterStep, 0), afterStep);

  const now = 10_000_000;
  const seeded = createSeededLearnerState(now);
  const queue = buildDailyWarmupQueue(seeded, now, 5);
  assert.equal(queue.length, 5);
  assert.equal(new Set(queue.map((q) => q.id)).size, 5);
  assert.ok(
    queue.some((q) => q.reason === 'due' && (q.id === 'ph_r' || q.id === 'syl_ra')),
    'Warmup queue should prioritize struggling due SRS items first'
  );
  assert.ok(
    queue.every((q) => q.level >= 0 && q.level <= 3),
    'Warmup queue items should map to Levels 0..3'
  );
});



