import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import { AUDITORY_TASKS, PHONEMES, SENTENCES, STORIES, SYLLABLES, WORDS } from './curriculum';
import {
  buildLessonIntroText,
  buildLetterDetectiveRound,
  buildMissingSyllablePuzzle,
  buildStorySequencePuzzle,
  CLOSED_SYLLABLES,
  CLOZE_SENTENCES,
  getLetterDetectivePhonemes,
  getLevel0TasksForLesson,
  getLevel2AudioCatchChoices,
  getScrambledSentenceWords,
  isSentenceWordOrderCorrect,
  isStorySequenceCorrect,
  LEVEL_LESSONS,
  ODD_ONE_OUT_TASKS,
  SOUND_DOMINO_ROUNDS,
  STORY_CLAIMS,
  LessonNumber,
} from './lessons';
import {
  buildPilotLessonContent,
  canAdvancePrimerStep,
  canSelectPrimerStepTab,
  findUndecodableLetters,
  getPrimerLesson,
  highestUnlockedPilotLesson,
  isLetterStepComplete,
  isTextDecodable,
  PRIMER_LETTER_SEQUENCE,
  PRIMER_LESSONS,
  PRIMER_STAGES,
} from './primerCourse';
import { generateParentGateChallenge, verifyParentGateAnswer } from './parentGate';
import { PRIMER_PROMPTS } from './primerPrompts';
import { EXTRA_WORD_BANK } from './wordBank';
import { ILLUSTRATION_IMAGE_MAP } from '../utils/illustrationMap';
import { getLocalSpeechClipPath } from '../utils/speech';
import {
  awardStepXp,
  buildAiContextFromState,
  buildDailyWarmupQueue,
  completeLearnerLevel,
  completePrimerLesson,
  createInitialLearnerState,
  createSeededLearnerState,
  evaluateAsrAttempt,
  evaluateStrokeTraceCoverage,
  evaluateStrokeTraceFromStrokes,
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
  PRIMER_LESSON_COMPLETION_XP,
  recordPracticeAttempt,
  STEP_XP,
  updatePrimerStep,
} from './mastery';
import {
  formatFireflies,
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

test('stroke trace requires every stroke and enough painted path', () => {
  const aUnit = PHONEMES.find((p) => p.letter === 'А');
  const mUnit = PHONEMES.find((p) => p.letter === 'М');
  assert.ok(aUnit);
  assert.ok(mUnit);

  const aWithoutCrossbar: Array<Array<[number, number]>> = [
    [
      [100, 30],
      [75, 100],
      [50, 170],
    ],
    [
      [100, 30],
      [125, 100],
      [150, 170],
    ],
  ];
  const aComplete: Array<Array<[number, number]>> = [
    ...aWithoutCrossbar,
    [
      [68, 122],
      [100, 122],
      [132, 122],
    ],
  ];

  assert.equal(evaluateStrokeTraceFromStrokes(aUnit.strokes, aWithoutCrossbar).complete, false);
  assert.equal(evaluateStrokeTraceFromStrokes(aUnit.strokes, aComplete).complete, true);

  const halfM: Array<Array<[number, number]>> = [
    [
      [44, 168],
      [44, 100],
      [44, 34],
    ],
  ];
  assert.equal(evaluateStrokeTraceFromStrokes(mUnit.strokes, halfM).complete, false);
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

test('auditory picture tasks offer four distinct options with one correct answer', () => {
  const pictureKinds = new Set(['first_sound', 'last_sound', 'rhyme']);
  for (const task of AUDITORY_TASKS) {
    if (pictureKinds.has(task.kind)) {
      assert.equal(task.options.length, 4, `${task.id} should offer four picture options`);
      assert.equal(
        new Set(task.options.map((opt) => opt.id)).size,
        4,
        `${task.id} should have unique option ids`
      );
      assert.equal(
        task.options.filter((opt) => opt.isCorrect).length,
        1,
        `${task.id} should have exactly one correct option`
      );
    }
    if (task.kind === 'syllable_count') {
      assert.equal(task.options.length, 3, `${task.id} should keep three count options`);
    }
  }
});

test('every level 0-5 defines 3 distinct progressive lessons with consistent datasets', () => {
  assert.equal(AUDITORY_TASKS.length, 15);
  assert.equal(WORDS.length, 12);
  assert.ok(SENTENCES.length >= 8);
  assert.ok(STORIES.length >= 5);

  const ids = new Set<string>();
  for (let levelId = 0; levelId <= 5; levelId++) {
    const lessons = LEVEL_LESSONS[levelId];
    assert.ok(lessons, `Missing lessons for level ${levelId}`);
    assert.equal(lessons.length, 3);
    assert.deepEqual(
      lessons.map((l) => l.lessonNumber),
      [1, 2, 3]
    );
    for (const def of lessons) {
      assert.equal(def.levelId, levelId);
      assert.ok(def.title.trim().length > 0);
      assert.ok(def.subtitle.trim().length > 0);
      assert.equal(ids.has(def.id), false, `Duplicate lesson id: ${def.id}`);
      ids.add(def.id);
    }
  }

  assert.equal(ODD_ONE_OUT_TASKS.length, 4);
  for (const odd of ODD_ONE_OUT_TASKS) {
    assert.equal(odd.options.filter((o) => o.isOdd).length, 1);
  }

  assert.equal(SOUND_DOMINO_ROUNDS.length, 8);
  for (const round of SOUND_DOMINO_ROUNDS) {
    assert.equal(round.options.filter((o) => o.isCorrect).length, 1);
  }

  assert.equal(CLOSED_SYLLABLES.length, 8);
  assert.equal(CLOZE_SENTENCES.length, 6);
  for (const cloze of CLOZE_SENTENCES) {
    assert.ok(cloze.options.includes(cloze.missingWord));
  }

  assert.equal(STORY_CLAIMS.length, 6);
  for (const claim of STORY_CLAIMS) {
    assert.ok(STORIES.some((s) => s.id === claim.storyId), `Unknown storyId ${claim.storyId}`);
  }
});

test('level 0, 1, 2, 3, 4, and 5 lesson helpers produce valid deterministic puzzles', () => {
  const l0_1 = getLevel0TasksForLesson(1);
  const l0_2 = getLevel0TasksForLesson(2);
  const l0_3 = getLevel0TasksForLesson(3);
  assert.ok(l0_1.auditoryTasks.length >= 6);
  assert.equal(l0_1.oddOneOutTasks.length, 0);
  assert.ok(l0_1.auditoryTasks.every((t) => t.kind === 'first_sound' || t.kind === 'last_sound'));
  assert.equal(l0_2.auditoryTasks.length, 2);
  assert.ok(l0_2.auditoryTasks.every((t) => t.kind === 'rhyme'));
  assert.equal(l0_2.oddOneOutTasks.length, 4);
  assert.equal(l0_2.auditoryTasks.length + l0_2.oddOneOutTasks.length, 6);
  assert.ok(l0_3.auditoryTasks.length >= 3);
  assert.ok(l0_3.auditoryTasks.every((t) => t.kind === 'syllable_count'));

  const detectivePhonemes = getLetterDetectivePhonemes();
  assert.equal(detectivePhonemes.length, 8);
  for (const ph of detectivePhonemes) {
    const round = buildLetterDetectiveRound(ph, 0);
    assert.equal(round.tiles.length, 6);
    assert.equal(round.targetCount, 2);
    const targetTiles = round.tiles.filter((t) => t.isTarget);
    assert.equal(targetTiles.length, 2);
    assert.ok(targetTiles.every((t) => t.letter === ph.letter));
    assert.ok(round.tiles.filter((t) => !t.isTarget).every((t) => t.letter !== ph.letter));
  }

  for (const target of SYLLABLES.slice(0, 6)) {
    const choices = getLevel2AudioCatchChoices(target);
    assert.equal(choices.length, 4);
    assert.equal(new Set(choices.map((c) => c.id)).size, 4);
    assert.ok(choices.some((c) => c.id === target.id));
  }

  for (let i = 0; i < WORDS.length; i++) {
    const puzzle = buildMissingSyllablePuzzle(WORDS[i], WORDS, i);
    assert.equal(puzzle.displayParts.filter((p) => p === null).length, 1);
    assert.equal(puzzle.choices.length, 3);
    assert.equal(new Set(puzzle.choices).size, 3);
    assert.ok(puzzle.choices.includes(puzzle.missingPart));
  }

  for (const sent of SENTENCES) {
    const scrambled = getScrambledSentenceWords(sent);
    assert.equal(scrambled.length, sent.words.length);
    if (sent.words.length > 1) {
      assert.equal(isSentenceWordOrderCorrect(sent, scrambled), false);
    }
    const originalTokens = sent.words.map((word, idx) => ({ id: `${sent.id}_${idx}`, word }));
    assert.equal(isSentenceWordOrderCorrect(sent, originalTokens), true);
  }

  for (const story of STORIES) {
    const puzzle = buildStorySequencePuzzle(story);
    assert.equal(puzzle.length, story.sentences.length);
    assert.equal(isStorySequenceCorrect(story, puzzle), false);
    const solved = [...puzzle].sort((a, b) => a.correctIndex - b.correctIndex);
    assert.equal(isStorySequenceCorrect(story, solved), true);
  }
});

test('formatFireflies formats Russian singular, paucal, and plural forms accurately', () => {
  assert.equal(formatFireflies(0), '0 светлячков');
  assert.equal(formatFireflies(1), '1 светлячок');
  assert.equal(formatFireflies(2), '2 светлячка');
  assert.equal(formatFireflies(4), '4 светлячка');
  assert.equal(formatFireflies(5), '5 светлячков');
  assert.equal(formatFireflies(11), '11 светлячков');
  assert.equal(formatFireflies(14), '14 светлячков');
  assert.equal(formatFireflies(21), '21 светлячок');
  assert.equal(formatFireflies(50), '50 светлячков');
});

test('child-facing lesson intros stay warm without using a child name', () => {
  const intro = buildLessonIntroText(1);
  assert.ok(!intro.startsWith('Уровень 1.'));
  assert.ok(intro.toLowerCase().includes('букв'));

  const fallback = buildLessonIntroText(2);
  assert.ok(fallback.toLowerCase().includes('слог'));
  assert.ok(!fallback.includes('Дружок'));
});

test('theme choice defaults to empty and survives state normalization', () => {
  const initial = createInitialLearnerState(1_000);
  assert.equal(initial.settings.themeId, '');

  const normalized = normalizeLearnerStateForToday(
    {
      ...initial,
      settings: { ...initial.settings, themeId: 'heroes' },
    },
    1_000
  );
  assert.equal(normalized.settings.themeId, 'heroes');
});

test('audio settings default safely and normalize legacy or out-of-range values', () => {
  const initial = createInitialLearnerState(1_000);
  assert.equal(initial.settings.uiSoundsEnabled, true);
  assert.equal(initial.settings.musicEnabled, false);
  assert.equal(initial.settings.musicVolume, 0.4);

  const legacySettings = { ...initial.settings } as Record<string, unknown>;
  delete legacySettings.uiSoundsEnabled;
  delete legacySettings.musicEnabled;
  delete legacySettings.musicVolume;
  const legacy = normalizeLearnerStateForToday(
    { ...initial, settings: legacySettings as unknown as typeof initial.settings },
    1_000
  );
  assert.equal(legacy.settings.uiSoundsEnabled, true);
  assert.equal(legacy.settings.musicEnabled, false);
  assert.equal(legacy.settings.musicVolume, 0.4);

  const legacyMuted = normalizeLearnerStateForToday(
    {
      ...initial,
      settings: { ...legacySettings, soundEnabled: false } as unknown as typeof initial.settings,
    },
    1_000
  );
  assert.equal(legacyMuted.settings.uiSoundsEnabled, false);

  const clamped = normalizeLearnerStateForToday(
    {
      ...initial,
      settings: {
        ...initial.settings,
        uiSoundsEnabled: false,
        musicEnabled: true,
        musicVolume: 5,
      },
    },
    1_000
  );
  assert.equal(clamped.settings.uiSoundsEnabled, false);
  assert.equal(clamped.settings.musicEnabled, true);
  assert.equal(clamped.settings.musicVolume, 1);

  const negative = normalizeLearnerStateForToday(
    { ...initial, settings: { ...initial.settings, musicVolume: -2 } },
    1_000
  );
  assert.equal(negative.settings.musicVolume, 0);
});

test('primer course defines 40 sequential lessons across 7 stages and all 33 letters in methodological order', () => {
  assert.equal(PRIMER_STAGES.length, 7);
  assert.equal(PRIMER_LESSONS.length, 40);

  const expectedSequence = [
    'А', 'М', 'П', 'Б', 'Д', 'Е', 'О',
    'У', 'И', 'Т', 'Н', 'К', 'С',
    'В', 'Ы', 'Л', 'Р', 'Я', 'Э', 'Г',
    'З', 'Ш', 'Ж', 'Ф', 'Х',
    'Ё', 'Й', 'Ч', 'Щ', 'Ц', 'Ю', 'Ь', 'Ъ',
  ];
  assert.deepEqual([...PRIMER_LETTER_SEQUENCE], expectedSequence);

  const introducedLetters = PRIMER_LESSONS.map((l) => l.targetLetter).filter(
    (l): l is string => l !== null
  );
  // Первые два урока посвящены букве А: знакомство и закрепление.
  assert.deepEqual(introducedLetters.slice(0, 2), ['А', 'А']);
  assert.deepEqual(Array.from(new Set(introducedLetters)), expectedSequence);

  for (let i = 0; i < PRIMER_LESSONS.length; i++) {
    const lesson = PRIMER_LESSONS[i];
    assert.equal(lesson.lessonNumber, i + 1);
    assert.ok(lesson.title.trim().length > 0);
    assert.ok(lesson.goal.trim().length > 0);
    assert.ok(lesson.verificationCheck.trim().length > 0);
    assert.equal(lesson.isPilotPlayable, true);

    if (lesson.targetLetter) {
      assert.ok(lesson.phonemeId, `Missing phonemeId for ${lesson.targetLetter}`);
      assert.ok(
        PHONEMES.some((p) => p.id === lesson.phonemeId && p.letter === lesson.targetLetter),
        `Invalid phoneme mapping for ${lesson.targetLetter}`
      );
    }

    if (i > 0) {
      const prevUnlocked = PRIMER_LESSONS[i - 1].unlockedLetters;
      assert.ok(lesson.unlockedLetters.length >= prevUnlocked.length);
      for (const ch of prevUnlocked) {
        assert.ok(lesson.unlockedLetters.includes(ch));
      }
    }
  }

  assert.equal(getPrimerLesson(40)?.unlockedLetters.length, 33);
  const arbitraryLesson: LessonNumber = 40;
  assert.equal(arbitraryLesson, 40);
});

test('every syllable, word, and sentence across all 40 primer lessons is 100% decodable from unlocked letters', () => {
  for (const lesson of PRIMER_LESSONS) {
    const checkItems = (kind: string, items: string[]) => {
      for (const item of items) {
        const missing = findUndecodableLetters(item, lesson.unlockedLetters);
        assert.deepEqual(
          missing,
          [],
          `Lesson ${lesson.lessonNumber} (${lesson.title}) ${kind} "${item}" uses undecodable letters [${missing.join(', ')}]`
        );
        assert.equal(isTextDecodable(item, lesson.unlockedLetters), true);
      }
    };

    checkItems('syllable', lesson.syllables);
    checkItems('word', lesson.words);
    checkItems('sentence', lesson.sentences);
  }
});

test('primer lessons 1-40 expose complete interactive steps with valid PRIMER_PROMPTS and decodable reading text', () => {
  for (let n = 1; n <= 40; n++) {
    const pilot = buildPilotLessonContent(n);
    assert.ok(pilot, `Expected pilot content for lesson ${n}`);
    assert.equal(pilot.lessonNumber, n);
    assert.ok(pilot.warmup.promptId in PRIMER_PROMPTS);
    assert.ok(pilot.letterStep.promptId in PRIMER_PROMPTS);
    assert.ok(pilot.letterStep.findPromptId in PRIMER_PROMPTS);
    assert.ok(pilot.syllableStep.promptId in PRIMER_PROMPTS);
    assert.ok(pilot.wordStep.promptId in PRIMER_PROMPTS);
    assert.ok(pilot.sentenceStep.promptId in PRIMER_PROMPTS);
    assert.ok(pilot.comprehensionStep.promptId in PRIMER_PROMPTS);
    assert.ok(pilot.reviewStep.promptId in PRIMER_PROMPTS);

    assert.equal(pilot.warmup.options.filter((o) => o.isCorrect).length, 1);
    assert.equal(pilot.wordStep.options.filter((o) => o.isCorrect).length, 1);
    assert.equal(pilot.comprehensionStep.options.filter((o) => o.isCorrect).length, 1);
    assert.ok(pilot.syllableStep.quizChoices.includes(pilot.syllableStep.correctChoice));
    assert.equal(new Set(pilot.syllableStep.quizChoices).size, pilot.syllableStep.quizChoices.length);
    assert.ok(pilot.reviewStep.choices.includes(pilot.reviewStep.correctChoice));
    assert.ok(pilot.letterStep.letterChoices.includes(pilot.letterStep.correctChoice));
    assert.equal(new Set(pilot.letterStep.letterChoices).size, pilot.letterStep.letterChoices.length);

    const correctWordOption = pilot.wordStep.options.find((o) => o.isCorrect);
    assert.ok(correctWordOption, `Pilot lesson ${n} needs one correct picture option`);
    if (pilot.targetPhoneme) {
      assert.ok(
        correctWordOption.label.toUpperCase().includes(pilot.targetPhoneme.letter),
        `Pilot lesson ${n} correct picture "${correctWordOption.label}" must contain ${pilot.targetPhoneme.letter}`
      );
    }

    if (n >= 2) {
      if (pilot.spec.targetLetter) {
        assert.ok(pilot.targetPhoneme, `Pilot lesson ${n} should link a PhonemeUnit`);
      }
      for (const word of pilot.wordStep.displayWords) {
        assert.deepEqual(
          findUndecodableLetters(word, pilot.spec.unlockedLetters),
          [],
          `Pilot lesson ${n} word "${word}" must be decodable`
        );
      }
      assert.deepEqual(
        findUndecodableLetters(pilot.sentenceStep.text, pilot.spec.unlockedLetters),
        [],
        `Pilot lesson ${n} sentence "${pilot.sentenceStep.text}" must be decodable`
      );
    }
  }

  assert.equal(buildPilotLessonContent(41), null);
});

test('word bank: every extra word has a watercolor card and local voice-over, and lessons use them widely', () => {
  assert.ok(EXTRA_WORD_BANK.length >= 40);
  assert.equal(new Set(EXTRA_WORD_BANK.map((entry) => entry.word)).size, EXTRA_WORD_BANK.length);
  for (const entry of EXTRA_WORD_BANK) {
    assert.ok(entry.label && entry.emoji, `word bank visual metadata for ${entry.word}`);
    assert.ok(entry.illustrationKey, `illustration key for ${entry.word}`);
    const imagePath = ILLUSTRATION_IMAGE_MAP[entry.illustrationKey];
    assert.ok(imagePath, `image map entry for ${entry.word}`);
    const imageFile = path.join(process.cwd(), imagePath!.replace(/^\//, ''));
    assert.ok(fs.existsSync(imageFile), `image file for ${entry.word}: ${imageFile}`);
    const clipPath = getLocalSpeechClipPath(entry.word, 'word');
    assert.ok(clipPath, `local speech clip for ${entry.word}`);
    assert.ok(fs.existsSync(path.join(process.cwd(), 'public', clipPath!.replace(/^\//, ''))), `clip file for ${entry.word}`);
  }
  assert.equal(ILLUSTRATION_IMAGE_MAP.forest, '/src/assets/images/word_card_forest.jpg');
  assert.ok(fs.existsSync(path.join(process.cwd(), 'src/assets/images/word_card_forest.jpg')));

  const bankWords = new Set(EXTRA_WORD_BANK.map((entry) => entry.word.toUpperCase()));
  const usedBankWords = new Set<string>();
  for (let n = 9; n <= 40; n++) {
    const pilot = buildPilotLessonContent(n)!;
    const optionLabels = [
      ...pilot.warmup.options.map((option) => option.label),
      ...pilot.wordStep.options.map((option) => option.label),
      ...pilot.comprehensionStep.options.map((option) => option.text),
      ...pilot.reviewStep.choices,
    ];
    for (const label of optionLabels) {
      const upper = label.toUpperCase();
      if (bankWords.has(upper)) usedBankWords.add(upper);
    }
  }
  assert.ok(
    usedBankWords.size >= 30,
    `generated lessons should use at least 30 different bank words, got ${usedBankWords.size}`
  );
});

test('lesson 1 starts with letter А and has no unreadable reading tasks; lesson 4 uses introduced letters', () => {
  const lesson1 = buildPilotLessonContent(1);
  assert.ok(lesson1);
  assert.equal(lesson1.spec.targetLetter, 'А');
  assert.equal(lesson1.spec.unlockedLetters.join(''), 'А');
  assert.match(lesson1.warmup.questionText.toLowerCase(), /ааа/);
  assert.deepEqual(
    lesson1.steps.map((step) => step.id),
    ['sound', 'letter', 'syllables', 'review']
  );
  assert.ok(
    lesson1.steps.every((step) => step.rounds.length >= 2),
    'Lesson 1 has several rounds in every step'
  );
  assert.ok(
    lesson1.steps.every((step) =>
      step.rounds.every((round) => round.kind !== 'sentence-read' && round.kind !== 'word-picture')
    ),
    'Lesson 1 does not ask to read words or sentences'
  );

  const lesson2 = buildPilotLessonContent(2);
  assert.ok(lesson2);
  assert.equal(lesson2.spec.targetLetter, 'А');
  assert.equal(lesson2.steps.some((step) => step.id === 'reading'), false);

  const lesson3 = buildPilotLessonContent(3);
  assert.ok(lesson3);
  assert.equal(lesson3.steps.some((step) => step.id === 'reading'), true);
  const readingStep = lesson3.steps.find((step) => step.id === 'reading')!;
  for (const round of readingStep.rounds) {
    assert.equal(round.kind, 'sentence-read');
    if (round.kind === 'sentence-read') {
      assert.deepEqual(findUndecodableLetters(round.text, lesson3.spec.unlockedLetters), []);
    }
  }

  const lesson4 = buildPilotLessonContent(4);
  assert.ok(lesson4);
  assert.match(lesson4.wordStep.title.toLowerCase(), /папа/);
  assert.ok(
    lesson4.letterStep.letterChoices.every((letter) =>
      lesson4.spec.unlockedLetters.includes(letter)
    ),
    `Lesson 4 distractors must use introduced letters, got ${lesson4.letterStep.letterChoices.join(', ')}`
  );
});

test('all primer steps have varied multi-round tasks and reading text stays decodable', () => {
  for (let n = 1; n <= 40; n++) {
    const pilot = buildPilotLessonContent(n)!;
    assert.ok(pilot.steps.length >= 4, `lesson ${n} steps`);
    assert.equal(new Set(pilot.steps.map((step) => step.id)).size, pilot.steps.length);
    for (const step of pilot.steps) {
      const reviewLesson = [15, 23, 29, 36, 39, 40].includes(n);
      const minRounds =
        n <= 2
          ? 2
          : step.id === 'reading' || (reviewLesson && step.id === 'sound')
            ? 1
            : 2;
      assert.ok(step.rounds.length >= minRounds, `lesson ${n} ${step.id} rounds`);
      for (const round of step.rounds) {
        if (round.kind === 'word-picture') {
          assert.deepEqual(
            findUndecodableLetters(round.word, pilot.spec.unlockedLetters),
            [],
            `lesson ${n} word round "${round.word}" must be decodable`
          );
        }
        if (round.kind === 'sentence-read') {
          assert.deepEqual(
            findUndecodableLetters(round.text, pilot.spec.unlockedLetters),
            [],
            `lesson ${n} sentence "${round.text}" must be decodable`
          );
        }
        if (round.kind === 'picture-choice') {
          assert.equal(round.options.filter((option) => option.isCorrect).length, 1);
        }
        if (round.kind === 'word-picture') {
          assert.equal(round.options.filter((option) => option.isCorrect).length, 1);
        }
        if (round.kind === 'letter-find') {
          assert.ok(round.choices.includes(round.correctChoice));
          assert.equal(new Set(round.choices).size, round.choices.length);
        }
        if (round.kind === 'syllable') {
          if (round.variant === 'read') {
            assert.ok(round.cards.length >= 2, `lesson ${n} read round has cards`);
            assert.equal(round.choices.length, 0);
          } else {
            assert.ok(round.choices.includes(round.correctChoice));
            assert.equal(new Set(round.choices).size, round.choices.length);
          }
        }
      }
    }
  }
  for (let n = 3; n <= 40; n++) {
    const pilot = buildPilotLessonContent(n)!;
    const ids = pilot.steps.map((step) => step.id);
    assert.deepEqual(
      ids,
      ['sound', 'letter', 'syllables', 'reading', 'words', 'meaning', 'review'],
      `lesson ${n}: reading explanation comes before word matching`
    );
    const readingStep = pilot.steps.find((step) => step.id === 'reading')!;
    assert.equal(readingStep.rounds.length, 1, `lesson ${n}: focused reading round`);
    const readingRound = readingStep.rounds[0];
    assert.equal(readingRound.kind, 'sentence-read');
    if (readingRound.kind === 'sentence-read') {
      assert.ok(readingRound.text.length > 0);
      assert.ok(readingRound.hint.length > 0);
    }
    const wordsStep = pilot.steps.find((step) => step.id === 'words')!;
    assert.equal(wordsStep.rounds.length, 3, `lesson ${n} has 3 word rounds`);
  }
});

test('letter step alternates three find and three trace rounds with matching prompts and fresh choice sets', () => {
  for (let n = 1; n <= 40; n++) {
    const pilot = buildPilotLessonContent(n)!;
    const letterStep = pilot.steps.find((step) => step.id === 'letter')!;
    assert.ok(letterStep, `lesson ${n} letter step`);
    if (pilot.spec.targetLetter) {
      assert.deepEqual(
        letterStep.rounds.map((round) => round.kind),
        [
          'letter-find',
          'letter-trace',
          'letter-find',
          'letter-trace',
          'letter-find',
          'letter-trace',
        ],
        `lesson ${n}: three find + three trace rounds alternating`
      );
      const findRounds = letterStep.rounds.filter((round) => round.kind === 'letter-find');
      const traceRounds = letterStep.rounds.filter((round) => round.kind === 'letter-trace');
      assert.equal(findRounds.length, 3);
      assert.equal(traceRounds.length, 3);
      assert.equal(
        new Set(findRounds.map((round) => round.choices.join(''))).size,
        3,
        `lesson ${n}: each find round has a fresh set of letters`
      );
      for (const round of findRounds) {
        assert.equal(round.promptId, 'findLetter');
        assert.equal(round.promptText, `Найди букву ${pilot.spec.targetLetter}`);
        assert.equal(round.spokenText, undefined);
        assert.equal(round.choices.length, 3);
        assert.equal(new Set(round.choices).size, 3);
        assert.ok(round.choices.includes(pilot.spec.targetLetter!));
      }
      for (const round of traceRounds) {
        assert.equal(round.promptId, 'traceLetter');
        assert.equal(round.promptText, `Обведи букву ${pilot.spec.targetLetter}`);
        assert.equal(round.spokenText, undefined);
        assert.equal(round.phoneme.letter, pilot.spec.targetLetter);
      }
    } else {
      assert.equal(letterStep.rounds.length, 3, `review lesson ${n}: three find rounds`);
      assert.ok(letterStep.rounds.every((round) => round.kind === 'letter-find'));
      for (const round of letterStep.rounds) {
        assert.equal(round.promptId, 'findLetter');
        assert.equal(round.spokenText, undefined);
        assert.equal(round.choices.length, 3);
        assert.equal(new Set(round.choices).size, 3);
        assert.ok(round.choices.includes(round.correctChoice));
      }
    }

    const reviewStep = pilot.steps.find((step) => step.id === 'review')!;
    for (const round of reviewStep.rounds) {
      if (round.kind === 'letter-find') {
        assert.doesNotMatch(
          (round.spokenText ?? '').toLowerCase(),
          /обведи/,
          `lesson ${n} review find round must not mention tracing`
        );
      }
    }
  }
});

test('syllable step gives two different merges (МА and АМ for lesson М) and a read-aloud round', () => {
  for (let n = 1; n <= 40; n++) {
    const pilot = buildPilotLessonContent(n)!;
    const syllableStep = pilot.steps.find((step) => step.id === 'syllables')!;
    assert.ok(syllableStep, `lesson ${n} has syllable step`);
    if (n <= 2) {
      assert.equal(syllableStep.rounds.length, 2);
      assert.equal(syllableStep.rounds[0].kind, 'syllable');
      assert.equal(syllableStep.rounds[1].kind, 'syllable');
      assert.equal((syllableStep.rounds[0] as any).variant, 'merge');
      assert.equal((syllableStep.rounds[1] as any).variant, 'read');
      continue;
    }
    assert.equal(syllableStep.rounds.length, 3, `lesson ${n}: three syllable rounds`);
    const [first, second, read] = syllableStep.rounds;
    assert.ok(first.kind === 'syllable' && second.kind === 'syllable' && read.kind === 'syllable');
    if (first.kind !== 'syllable' || second.kind !== 'syllable' || read.kind !== 'syllable') continue;
    assert.equal(first.variant, 'merge');
    assert.equal(second.variant, 'merge');
    assert.equal(read.variant, 'read');
    assert.notEqual(first.correctChoice, second.correctChoice, `lesson ${n}: merge targets differ`);
    for (const round of [first, second]) {
      assert.ok(round.parts, `lesson ${n} merge round has parts`);
      assert.equal(round.parts!.join(''), round.correctChoice, `lesson ${n} parts form target`);
      assert.equal(round.choices.length, 3);
      assert.equal(new Set(round.choices).size, 3);
      assert.ok(round.choices.includes(round.correctChoice));
    }
    assert.ok(read.cards.length >= 2);
    assert.ok(read.cards.every((card) => Boolean(card.spokenText)));
    assert.equal(new Set(read.cards.map((card) => card.label)).size, read.cards.length);
  }

  const lessonM = buildPilotLessonContent(3)!;
  const syllableM = lessonM.steps.find((step) => step.id === 'syllables')!;
  const [first, second, read] = syllableM.rounds;
  assert.ok(first.kind === 'syllable' && second.kind === 'syllable' && read.kind === 'syllable');
  if (first.kind === 'syllable' && second.kind === 'syllable' && read.kind === 'syllable') {
    assert.deepEqual(first.parts, ['М', 'А']);
    assert.equal(first.correctChoice, 'МА');
    assert.deepEqual(second.parts, ['А', 'М']);
    assert.equal(second.correctChoice, 'АМ');
    assert.ok(second.choices.includes('АМ'));
    assert.deepEqual(read.cards.map((card) => card.label), ['МА', 'АМ']);
  }
});

test('primerCourse state backfills safely for legacy states and completes lessons idempotently', () => {
  const fresh = createInitialLearnerState(10_000);
  assert.equal(fresh.primerCourse.courseVersion, 3);
  assert.equal(fresh.primerCourse.currentLessonNumber, 1);
  assert.deepEqual(fresh.primerCourse.completedLessonNumbers, []);

  const legacy = JSON.parse(JSON.stringify(fresh)) as Partial<LearnerState>;
  delete legacy.primerCourse;
  const migrated = normalizeLearnerStateForToday(legacy as LearnerState, 20_000);
  assert.equal(migrated.primerCourse.currentLessonNumber, 1);
  assert.deepEqual(migrated.primerCourse.completedLessonNumbers, []);

  // Старое сохранение с пройденными уроками 1–8 (подготовка + А,О,У,И,Ы,Э,М)
  // переносит знакомые буквы в новый порядок: подготовка, А, М → дальше П.
  const legacyCourse = normalizeLearnerStateForToday(
    {
      ...fresh,
      primerCourse: {
        courseVersion: 1,
        currentLessonNumber: 8,
        completedLessonNumbers: [1, 2, 3, 4, 5, 6, 7, 8],
        currentStepIndex: 3,
      },
    },
    25_000
  );
  assert.equal(legacyCourse.primerCourse.courseVersion, 3);
  assert.deepEqual(legacyCourse.primerCourse.completedLessonNumbers, [1, 2, 3]);
  assert.equal(legacyCourse.primerCourse.currentLessonNumber, 4);
  assert.equal(legacyCourse.primerCourse.currentStepIndex, 0);

  // Версия 2 → 3: если ребёнок прошёл только старую подготовку, открываем новый урок А.
  const prepOnly = normalizeLearnerStateForToday(
    {
      ...fresh,
      primerCourse: {
        courseVersion: 2,
        currentLessonNumber: 2,
        completedLessonNumbers: [1],
        currentStepIndex: 2,
      },
    },
    25_500
  );
  assert.equal(prepOnly.primerCourse.courseVersion, 3);
  assert.deepEqual(prepOnly.primerCourse.completedLessonNumbers, []);
  assert.equal(prepOnly.primerCourse.currentLessonNumber, 1);

  // Если старый урок «А» уже был пройден, новые уроки 1–2 не тормозят прогресс.
  const alreadyA = normalizeLearnerStateForToday(
    {
      ...fresh,
      primerCourse: {
        courseVersion: 2,
        currentLessonNumber: 4,
        completedLessonNumbers: [1, 2, 3],
        currentStepIndex: 1,
      },
    },
    25_600
  );
  assert.equal(alreadyA.primerCourse.courseVersion, 3);
  assert.deepEqual(alreadyA.primerCourse.completedLessonNumbers, [1, 2, 3]);
  assert.equal(alreadyA.primerCourse.currentLessonNumber, 4);
  assert.equal(alreadyA.primerCourse.currentStepIndex, 0);

  const afterLesson1 = completePrimerLesson(migrated, 1);
  assert.equal(afterLesson1.primerCourse.currentLessonNumber, 2);
  assert.deepEqual(afterLesson1.primerCourse.completedLessonNumbers, [1]);
  assert.equal(afterLesson1.experience, PRIMER_LESSON_COMPLETION_XP);
  assert.equal(afterLesson1.totalSessionsCompleted, 1);

  const afterRepeat = completePrimerLesson(afterLesson1, 1);
  assert.equal(afterRepeat.experience, PRIMER_LESSON_COMPLETION_XP);
  assert.equal(afterRepeat.totalSessionsCompleted, 1);
});

test('primer step-gating helpers and Lesson 1 rounds enforce pre-reader progression', () => {
  assert.equal(canAdvancePrimerStep(false), false);
  assert.equal(canAdvancePrimerStep(true), true);
  assert.equal(canSelectPrimerStepTab(0, 0), true);
  assert.equal(canSelectPrimerStepTab(1, 0), false);
  assert.equal(canSelectPrimerStepTab(2, 2), true);
  assert.equal(canSelectPrimerStepTab(-1, 3), false);

  const lesson1 = buildPilotLessonContent(1);
  assert.ok(lesson1);
  const soundStep = lesson1.steps.find((step) => step.id === 'sound')!;
  assert.equal(soundStep.rounds.length, 3);
  for (const round of soundStep.rounds) {
    assert.equal(round.kind, 'picture-choice');
    if (round.kind === 'picture-choice') {
      assert.equal(round.options.filter((o) => o.isCorrect).length, 1);
    }
  }
  const reviewStep = lesson1.steps.find((step) => step.id === 'review')!;
  assert.equal(reviewStep.rounds.length, 3);
  assert.ok(reviewStep.rounds.some((round) => round.kind === 'picture-choice'));
  assert.ok(reviewStep.rounds.some((round) => round.kind === 'letter-find'));
});

test('letter step needs both tracing and recognition; prep lesson only needs recognition', () => {
  assert.equal(
    isLetterStepComplete({ hasTargetLetter: true, traced: false, found: true }),
    false
  );
  assert.equal(
    isLetterStepComplete({ hasTargetLetter: true, traced: true, found: false }),
    false
  );
  assert.equal(
    isLetterStepComplete({ hasTargetLetter: true, traced: true, found: true }),
    true
  );
  assert.equal(
    isLetterStepComplete({ hasTargetLetter: false, traced: false, found: true }),
    true
  );
});

test('pilot lessons unlock strictly in order and completed lessons stay open', () => {
  assert.equal(highestUnlockedPilotLesson([]), 1);
  assert.equal(highestUnlockedPilotLesson([1]), 2);
  assert.equal(highestUnlockedPilotLesson([1, 2, 3]), 4);
  assert.equal(highestUnlockedPilotLesson([2]), 1);
  assert.equal(highestUnlockedPilotLesson([1, 2, 3, 4, 5, 6, 7, 8]), 9);
  assert.equal(highestUnlockedPilotLesson([1, 2, 3, 4, 5, 6, 7, 8, 9]), 10);
  const all40 = Array.from({ length: 40 }, (_, index) => index + 1);
  assert.equal(highestUnlockedPilotLesson(all40), 40);
});

test('primer step persistence only touches the current lesson and valid steps', () => {
  const fresh = createInitialLearnerState(10_000);
  const at4 = updatePrimerStep(fresh, 1, 4);
  assert.equal(at4.primerCourse.currentLessonNumber, 1);
  assert.equal(at4.primerCourse.currentStepIndex, 4);

  const otherLesson = updatePrimerStep(at4, 2, 5);
  assert.equal(otherLesson, at4);

  const invalidStep = updatePrimerStep(at4, 1, 99);
  assert.equal(invalidStep, at4);

  const unchanged = updatePrimerStep(at4, 1, 4);
  assert.equal(unchanged, at4);

  const afterLesson1 = completePrimerLesson(at4, 1);
  assert.equal(afterLesson1.primerCourse.currentLessonNumber, 2);
  assert.equal(afterLesson1.primerCourse.currentStepIndex, 0);
});

test('parent gate generates varied challenges and validates integer answers strictly', () => {
  const c1 = generateParentGateChallenge(0.05);
  const c2 = generateParentGateChallenge(0.75);
  assert.notEqual(c1.prompt, c2.prompt);
  assert.equal(c1.expected, c1.op === '+' ? c1.left + c1.right : c1.left * c1.right);
  assert.equal(c2.expected, c2.op === '+' ? c2.left + c2.right : c2.left * c2.right);

  assert.equal(verifyParentGateAnswer(c1, String(c1.expected)), true);
  assert.equal(verifyParentGateAnswer(c1, `  ${c1.expected} `), true);
  assert.equal(verifyParentGateAnswer(c1, ''), false);
  assert.equal(verifyParentGateAnswer(c1, String(c1.expected + 1)), false);
  assert.equal(verifyParentGateAnswer(c1, `${c1.expected}.5`), false);
});

