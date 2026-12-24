import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ADVENTURE_CHAPTERS,
  ADVENTURE_LEVELS,
  ADVENTURE_LEVEL_COUNT,
  ADVENTURE_MAX_ACORNS,
  ADVENTURE_STORY_INTRO,
  computeAdventureStars,
  getAdventureBadges,
  getAdventureGateRound,
  getAdventureGateRoundCorrectOption,
  getAdventureGateRoundCount,
  getAdventureChapterCompleteText,
  getAdventureChapterStoryText,
  getAdventureLevel,
  getAdventureStoryFullText,
  getAdventureStoryIntroText,
  getChapterForLevel,
  getCorrectOption,
  getEffectiveAdventureCompletedLevels,
  getNextPrimerLessonNumber,
  highestUnlockedAdventureLevel,
  isAdventureLevelUnlocked,
  isChapterFinalLevel,
  listAdventureMissingLetters,
  listAdventureReadingLabels,
  resolveAdventureSpeechSequence,
} from './adventure';
import { computeOwlTarget, createOwlFlightState, stepOwlFlight } from '../adventure/owlMotion';
import {
  ADVENTURE_COMPACT_VIEW_HEIGHT,
  ADVENTURE_VIEW_CENTER_Y,
  getAdventureViewMetrics,
  screenToAdventureWorld,
} from '../adventure/renderAdventure';
import { getLocalSpeechClipPath } from '../utils/speech';
import {
  ADVENTURE_SIM,
  ADVENTURE_STEP,
  answerAdventureGate,
  createAdventureLevelLayout,
  createAdventureRun,
  createAdventureSim,
  drainAdventureEvents,
  getActiveGate,
  getAdventureTrailRecipes,
  stepAdventureSim,
  tapAdventureMergePart,
  tapAdventureWorldOption,
  type AdventureInput,
  type AdventureSimState,
} from './adventureSim';
import { runAdventureBot } from './adventureBot';
import { PRAISE_PHRASES, nextPraisePhrase, resetPraiseRotationForTests } from '../utils/praise';
import {
  completeAdventureLevel,
  completePrimerLesson,
  createInitialLearnerState,
  createSeededLearnerState,
  getAdventureTotals,
  normalizeLearnerStateForToday,
  recordPracticeAttempt,
  type LearnerState,
} from './mastery';
import {
  getLetterMasteryStatus,
  getLetterMasteryTotals,
} from './letterMastery';
import { buildPilotLessonContent, extractRussianLetters, getPrimerLesson } from './primerCourse';
import { getLetterIntro } from './letterIntros';
import { getGladeMission } from './gladeMissions';
import { buildAdventureLevelWithEcho, getDueAdventureEcho } from './adventureReview';

const idle: AdventureInput = { left: false, right: false, jumpHeld: false, jumpPressed: false };
const right: AdventureInput = { left: false, right: true, jumpHeld: false, jumpPressed: false };

function stepN(
  sim: AdventureSimState,
  layout: ReturnType<typeof createAdventureLevelLayout>,
  input: AdventureInput,
  n: number
): void {
  for (let i = 0; i < n; i++) stepAdventureSim(sim, layout, input);
}

function solveGateInTest(
  sim: AdventureSimState,
  layout: ReturnType<typeof createAdventureLevelLayout>,
  gateIndex: number
): boolean {
  const gate = layout.spec.gates[gateIndex];
  if (gate.kind === 'choice') {
    let solved = false;
    let guard = 0;
    while (!solved && guard < 10) {
      guard += 1;
      const round = getAdventureGateRound(gate, sim.gates[gateIndex].roundIndex);
      const correct = round.options.find((option) => option.correct) ?? round.options[0];
      solved = answerAdventureGate(sim, layout, gateIndex, correct.id).solved;
    }
    return solved;
  }
  if (gate.kind === 'bubble' || gate.kind === 'dweller') {
    let solved = false;
    let guard = 0;
    while (!solved && guard < 10) {
      guard += 1;
      const correct = getAdventureGateRoundCorrectOption(gate, sim.gates[gateIndex].roundIndex);
      solved = tapAdventureWorldOption(sim, layout, gateIndex, correct.id).solved;
    }
    return solved;
  }
  tapAdventureMergePart(sim, layout, gateIndex, 0);
  return tapAdventureMergePart(sim, layout, gateIndex, 1).solved;
}

test('adventure content: 40 levels across 6 chapters with 3–6 gates and one correct option each', () => {
  assert.equal(ADVENTURE_LEVEL_COUNT, 40);
  assert.equal(ADVENTURE_LEVELS.length, 40);
  const targetLetters = new Set<string>();
  for (let n = 1; n <= 40; n++) {
    const level = getAdventureLevel(n);
    assert.ok(level, `level ${n} exists`);
    assert.equal(level!.levelNumber, n);
    assert.equal(level!.primerLessonNumber, n);
    const expectedChapter = n <= 8 ? 1 : n <= 15 ? 2 : n <= 22 ? 3 : n <= 29 ? 4 : n <= 36 ? 5 : 6;
    assert.equal(level!.chapter, expectedChapter, `level ${n} chapter`);
    if (level!.letter) targetLetters.add(level!.letter);
    assert.ok(level!.title.length > 3);
    assert.ok(level!.subtitle.length > 5);
    const expectedGateCount =
      n === 1
        ? 4
        : [15, 23, 29, 36, 39, 40].includes(n)
          ? 6
          : n >= 5 && level!.letter
            ? 5
            : 4;
    assert.equal(level!.gates.length, expectedGateCount, `level ${n} gate count`);
    const ids = new Set(level!.gates.map((gate) => gate.id));
    assert.equal(ids.size, level!.gates.length, 'gate ids are unique');
    for (const gate of level!.gates) {
      assert.ok(gate.prompt.length > 3);
      if (gate.kind === 'merge') {
        assert.equal(gate.parts.length, 2);
        assert.equal(gate.result.length, 2);
      } else {
        const allRounds = [gate, ...(gate.extraRounds ?? [])];
        const allOptionIds = new Set<string>();
        for (const round of allRounds) {
          assert.ok(round.options.length >= 3 && round.options.length <= 4, `gate ${gate.id} option count`);
          assert.equal(
            round.options.filter((option) => option.correct).length,
            1,
            `gate ${gate.id} round has one correct`
          );
          for (const option of round.options) {
            assert.ok(option.label.trim().length > 0);
            assert.ok(option.audioText.trim().length > 0);
            assert.ok(!allOptionIds.has(option.id), `option ${option.id} id is unique in gate`);
            allOptionIds.add(option.id);
            if ((round.optionStyle ?? gate.optionStyle) === 'picture') {
              assert.ok(option.emoji || option.iconKey, `picture option ${option.id} has emoji or icon`);
            }
          }
        }
      }
    }
  }
  assert.equal(targetLetters.size, 33, 'all 33 Russian letters covered across 40 glades');
});

test('adventure content: gates reuse the primer lesson wording', () => {
  for (let n = 1; n <= 8; n++) {
    const level = getAdventureLevel(n)!;
    const pilot = buildPilotLessonContent(n)!;
    assert.equal(level.gates[0].prompt, pilot.warmup.questionText, `level ${n} warmup prompt`);
    assert.equal(level.letter, pilot.spec.targetLetter);
  }
  const level3 = getAdventureLevel(3)!;
  const merge = level3.gates.find((gate) => gate.kind === 'merge');
  assert.ok(merge && merge.kind === 'merge');
  assert.deepEqual(merge!.parts, ['М', 'А']);
  assert.equal(merge!.result, 'МА');
  const level1 = getAdventureLevel(1)!;
  assert.equal(level1.letter, 'А');
  assert.equal(level1.gates.some((gate) => gate.kind === 'merge'), false);
});

test('adventure content: reading gates use only letters unlocked in the primer lesson', () => {
  for (let n = 1; n <= 40; n++) {
    const level = getAdventureLevel(n)!;
    assert.deepEqual(listAdventureMissingLetters(level), [], `level ${n} has no unknown letters`);
    const readingLabels = listAdventureReadingLabels(level);
    if (n >= 3) {
      assert.ok(readingLabels.length >= 3, `level ${n} has a reading gate`);
    }
    const allowed = new Set(level.spec.unlockedLetters);
    for (const label of readingLabels) {
      for (const letter of extractRussianLetters(label)) {
        assert.ok(allowed.has(letter), `level ${n}: letter ${letter} in "${label}" is unlocked`);
      }
    }
  }
  const labels3 = listAdventureReadingLabels(getAdventureLevel(3)!);
  assert.ok(labels3.includes('МАМА'));
  assert.ok(listAdventureReadingLabels(getAdventureLevel(4)!).includes('ПАПА'));
  assert.ok(listAdventureReadingLabels(getAdventureLevel(8)!).includes('ДОМ'));
});

test('adventure chain helper picks the next Primer lesson and null after all 40', () => {
  assert.equal(getNextPrimerLessonNumber([]), 1);
  assert.equal(getNextPrimerLessonNumber([1, 2]), 3);
  assert.equal(getNextPrimerLessonNumber([1, 2, 4]), 3);
  assert.equal(
    getNextPrimerLessonNumber(Array.from({ length: 39 }, (_, i) => i + 1)),
    40
  );
  assert.equal(
    getNextPrimerLessonNumber(Array.from({ length: 40 }, (_, i) => i + 1)),
    null
  );
});

test('adventure unlock sequence and stars', () => {
  assert.equal(highestUnlockedAdventureLevel([]), 1);
  assert.equal(highestUnlockedAdventureLevel([1]), 2);
  assert.equal(highestUnlockedAdventureLevel([1, 2, 3]), 4);
  assert.equal(highestUnlockedAdventureLevel([2]), 1);
  assert.equal(
    highestUnlockedAdventureLevel(Array.from({ length: 40 }, (_, i) => i + 1)),
    40
  );
  assert.equal(isAdventureLevelUnlocked([1], 2), true);
  assert.equal(isAdventureLevelUnlocked([1], 3), false);
  assert.equal(isAdventureLevelUnlocked([], 1), true);
  assert.equal(isAdventureLevelUnlocked([], 0), false);
  assert.equal(isAdventureLevelUnlocked([], 9), false);
  assert.equal(isAdventureLevelUnlocked([], 41), false);

  assert.equal(computeAdventureStars({ acorns: 2, totalAcorns: 2, mistakes: 0 }), 3);
  assert.equal(computeAdventureStars({ acorns: 1, totalAcorns: 2, mistakes: 0 }), 2);
  assert.equal(computeAdventureStars({ acorns: 2, totalAcorns: 2, mistakes: 1 }), 2);
  assert.equal(computeAdventureStars({ acorns: 0, totalAcorns: 2, mistakes: 3 }), 1);
});

test('adventure series: letter glades repeat sound and letter recognition in extra rounds', () => {
  let pictureSoundGates = 0;
  let textSoundGates = 0;
  let letterGates = 0;
  for (let n = 2; n <= 40; n++) {
    const level = getAdventureLevel(n)!;
    if (!level.letter) continue;
    const letterGate = level.gates.find((gate) => gate.topic === 'letter');
    if (!letterGate || letterGate.kind === 'merge') {
      assert.fail(`level ${n} letter gate`);
    }
    letterGates += 1;
    assert.equal(getAdventureGateRoundCount(letterGate), 2, `level ${n} letter gate has 2 rounds`);
    const baseCorrect = letterGate.options.find((option) => option.correct)!;
    assert.equal(baseCorrect.label.toLowerCase(), level.letter.toLowerCase());
    for (let roundIndex = 0; roundIndex < getAdventureGateRoundCount(letterGate); roundIndex++) {
      const round = getAdventureGateRound(letterGate, roundIndex);
      const correct = round.options.find((option) => option.correct)!;
      assert.equal(correct.label.toLowerCase(), level.letter.toLowerCase(), `level ${n} letter round ${roundIndex}`);
      assert.equal(round.options.filter((option) => option.label === correct.label).length, 1);
      assert.equal(new Set(round.options.map((option) => option.label)).size, round.options.length);
    }
    if (level.letter === 'Ь' || level.letter === 'Ъ') continue;
    const soundGate = level.gates.find((gate) => gate.id === 'gate_sound');
    if (!soundGate || soundGate.kind === 'merge') {
      assert.fail(`level ${n} sound gate`);
    }
    assert.equal(getAdventureGateRoundCount(soundGate), 3, `level ${n} sound gate has 3 rounds`);
    if (soundGate.optionStyle === 'picture') {
      pictureSoundGates += 1;
      const correctWords = new Set<string>();
      for (let roundIndex = 0; roundIndex < 3; roundIndex++) {
        const round = getAdventureGateRound(soundGate, roundIndex);
        assert.equal(round.optionStyle, 'picture');
        const correct = round.options.find((option) => option.correct)!;
        correctWords.add(correct.audioText);
        for (const option of round.options) {
          assert.ok(option.emoji || option.iconKey, `series picture ${option.audioText} has picture`);
        }
        assert.equal(new Set(round.options.map((option) => option.audioText)).size, 3);
      }
      assert.equal(correctWords.size, 3, `level ${n} series uses three different correct words`);
    } else {
      textSoundGates += 1;
      assert.equal(soundGate.optionStyle, 'text');
      for (let roundIndex = 0; roundIndex < 3; roundIndex++) {
        const round = getAdventureGateRound(soundGate, roundIndex);
        const correct = round.options.find((option) => option.correct)!;
        assert.equal(correct.label.toLowerCase(), level.letter.toLowerCase());
        assert.equal(new Set(round.options.map((option) => option.label)).size, round.options.length);
      }
    }
  }
  assert.equal(letterGates, 33, 'every letter teaches recognition in 2 rounds');
  assert.equal(pictureSoundGates, 28, '28 letters have three picture-sound rounds');
  assert.equal(textSoundGates, 3, 'three letters repeat sound matching with letter buttons');
});

test('adventure spaced review: letter glades add a recall gate and review glades expand to six', () => {
  for (let n = 5; n <= 40; n++) {
    const level = getAdventureLevel(n)!;
    const recallGate = level.gates.find((gate) => gate.id === 'gate_recall');
    if (level.letter) {
      assert.ok(recallGate, `level ${n} has recall gate`);
      assert.ok(recallGate && recallGate.kind === 'choice', `level ${n} recall is a card gate`);
      if (recallGate && recallGate.kind === 'choice') {
        assert.ok(
          typeof recallGate.reviewSourceLevelNumber === 'number' &&
            recallGate.reviewSourceLevelNumber < n,
          `level ${n} recall uses an earlier level`
        );
        const sourceLevel = getAdventureLevel(recallGate.reviewSourceLevelNumber!)!;
        const sourceGate = sourceLevel.gates.find((gate) => gate.id === recallGate.reviewSourceGateId);
        if (!sourceGate || sourceGate.kind === 'merge') {
          assert.fail(`level ${n} recall source gate exists`);
        }
        assert.equal(recallGate.prompt, sourceGate.prompt, `level ${n} recall prompt reuses audio`);
        assert.equal(recallGate.options.length, sourceGate.options.length);
        assert.deepEqual(
          recallGate.options.map((option) => option.audioText),
          sourceGate.options.map((option) => option.audioText)
        );
        assert.equal(recallGate.options.filter((option) => option.correct).length, 1);
      }
    } else {
      assert.equal(recallGate, undefined, `level ${n} has no main recall gate`);
    }
  }
  for (const reviewLevel of [15, 23, 29, 36, 39, 40]) {
    const level = getAdventureLevel(reviewLevel)!;
    assert.equal(level.gates.length, 6, `review level ${reviewLevel} has six gates`);
    const extras = level.gates.filter((gate) => gate.id.startsWith('gate_review_extra_'));
    assert.equal(extras.length, 2, `review level ${reviewLevel} has two extra recall gates`);
    const sourceKeys = new Set<string>();
    for (const gate of extras) {
      assert.ok(gate.kind === 'choice');
      if (gate.kind === 'choice') {
        assert.ok(gate.reviewSourceLevelNumber && gate.reviewSourceGateId);
        sourceKeys.add(`${gate.reviewSourceLevelNumber}:${gate.reviewSourceGateId}`);
        assert.ok(gate.reviewSourceLevelNumber! < reviewLevel);
      }
    }
    assert.equal(sourceKeys.size, 2, `review level ${reviewLevel} recalls two different tasks`);
  }
});

test('adventure echo: mistakes return after 2 glades, then once more, and retire after two clean answers', () => {
  let state = createInitialLearnerState(1000);
  // Ошибка на поляне 5 в звуковом задании.
  state = completeAdventureLevel(
    state,
    5,
    {
      stars: 2,
      acorns: 2,
      review: {
        echoOutcomes: [],
        mistakes: [{ sourceLevelNumber: 5, sourceGateId: 'gate_sound' }],
      },
    },
    undefined,
    2000
  );
  const key = 'L5:gate_sound';
  assert.deepEqual(state.adventure.echo[key], {
    key,
    sourceLevelNumber: 5,
    sourceGateId: 'gate_sound',
    dueLevelNumber: 7,
    streak: 0,
    attempts: 0,
  });
  assert.deepEqual(getDueAdventureEcho(state.adventure.echo, 6), []);
  const dueAt7 = getDueAdventureEcho(state.adventure.echo, 7);
  assert.equal(dueAt7.length, 1);
  assert.equal(dueAt7[0].echoKey, key);

  // На поляне 7 «лесное эхо» подменяет статический слот повторения.
  const level7 = getAdventureLevel(7)!;
  const sourceGate = getAdventureLevel(5)!.gates.find((gate) => gate.id === 'gate_sound')!;
  if (sourceGate.kind === 'merge') {
    assert.fail('source sound gate should be a card gate');
  }
  const echoSpec = buildAdventureLevelWithEcho(level7, [
    { ...dueAt7[0], sourceGate },
  ]);
  const echoGate = echoSpec.gates.find(
    (gate) => gate.kind !== 'merge' && gate.reviewEchoKey === key
  );
  assert.ok(echoGate && echoGate.kind === 'choice');
  assert.equal(echoSpec.gates.length, level7.gates.length, 'echo replaces a recall slot in place');

  // Первый верный ответ: задание возвращается ещё раз через 2 поляны.
  state = completeAdventureLevel(
    state,
    7,
    {
      stars: 3,
      acorns: 3,
      review: {
        echoOutcomes: [{ echoKey: key, correctFirstTry: true }],
        mistakes: [],
      },
    },
    undefined,
    3000
  );
  assert.equal(state.adventure.echo[key].streak, 1);
  assert.equal(state.adventure.echo[key].dueLevelNumber, 9);
  assert.equal(state.adventure.echo[key].attempts, 1);
  assert.equal(getDueAdventureEcho(state.adventure.echo, 8).length, 0);
  assert.equal(getDueAdventureEcho(state.adventure.echo, 9).length, 1);

  // Ошибка на повторе сбрасывает серию и снова переносит возврат.
  state = completeAdventureLevel(
    state,
    9,
    {
      stars: 2,
      acorns: 2,
      review: {
        echoOutcomes: [{ echoKey: key, correctFirstTry: false }],
        mistakes: [],
      },
    },
    undefined,
    4000
  );
  assert.equal(state.adventure.echo[key].streak, 0);
  assert.equal(state.adventure.echo[key].dueLevelNumber, 11);

  // Два верных ответа подряд после этого — задание освоено и исчезает из эха.
  state = completeAdventureLevel(
    state,
    11,
    {
      stars: 3,
      acorns: 3,
      review: { echoOutcomes: [{ echoKey: key, correctFirstTry: true }], mistakes: [] },
    },
    undefined,
    5000
  );
  assert.equal(state.adventure.echo[key].streak, 1);
  state = completeAdventureLevel(
    state,
    13,
    {
      stars: 3,
      acorns: 3,
      review: { echoOutcomes: [{ echoKey: key, correctFirstTry: true }], mistakes: [] },
    },
    undefined,
    6000
  );
  assert.equal(state.adventure.echo[key], undefined);
});

test('adventure layout: glades, open trails, water gaps, leaf bridges and bonuses are consistent', () => {
  for (let n = 1; n <= 40; n++) {
    const layout = createAdventureLevelLayout(n);
    const gates = layout.spec.gates;
    const recipes = getAdventureTrailRecipes(n);
    const expectedAcorns = 3;
    assert.equal(recipes.length, gates.length - 1, `level ${n}: one recipe per trail stretch`);
    assert.equal(layout.glades.length, gates.length);
    assert.equal(layout.totalAcorns, expectedAcorns, `level ${n}: totalAcorns`);
    assert.equal(layout.acorns.length, expectedAcorns, `level ${n}: acorn count`);
    assert.ok(layout.cols > 55, `level ${n}: long enough trail`);
    assert.equal(layout.rows, ADVENTURE_SIM.rows);
    const groundRow = layout.rows - layout.groundTop; // первый ряд земли
    // Под стартом, полянами знаний и финишем есть земля.
    for (const x of [layout.startX, layout.finishX - 1, ...layout.glades.map((g) => g.x0 + 0.6)]) {
      const col = Math.floor(x);
      assert.equal(layout.tiles[groundRow][col], '#', `level ${n}: ground under x=${x}`);
    }
    // Каждая ямка совпадает с ручьём-подсказкой, а низины — с неглубоким спуском на 1 тайл.
    const rawRuns: Array<{ gapCol: number; width: number }> = [];
    let run = 0;
    let runStart = 0;
    for (let c = 0; c < layout.cols; c++) {
      if (layout.tiles[groundRow][c] === '.') {
        if (run === 0) runStart = c;
        run += 1;
      } else if (run > 0) {
        rawRuns.push({ gapCol: runStart, width: run });
        run = 0;
      }
    }
    if (run > 0) rawRuns.push({ gapCol: runStart, width: run });
    const gapRuns: Array<{ gapCol: number; width: number }> = [];
    const valleyRuns: Array<{ gapCol: number; width: number }> = [];
    for (const item of rawRuns) {
      if (layout.tiles[groundRow + 1][item.gapCol] === '.') gapRuns.push(item);
      else valleyRuns.push(item);
    }
    const bridgeCues = layout.bridges
      .map((bridge) => ({ gapCol: bridge.gapCol, width: bridge.width }))
      .sort((a, b) => a.gapCol - b.gapCol);
    assert.deepEqual(gapRuns, bridgeCues, `level ${n}: every water gap has a bridge cue`);
    assert.ok(gapRuns.every((gap) => gap.width >= 1 && gap.width <= 4), `level ${n}: gap widths`);
    for (const valley of valleyRuns) {
      assert.ok(valley.width >= 4 && valley.width <= 8, `level ${n}: valley width`);
      for (let k = 0; k < valley.width; k++) {
        assert.equal(layout.tiles[groundRow + 1][valley.gapCol + k], '#', `level ${n}: valley floor is solid`);
      }
    }
    // Листовые мостики/платформы всегда над землёй или на уровне земли.
    for (const platform of layout.platforms) {
      assert.ok(platform.x1 > platform.x0, `level ${n}: platform width`);
      assert.ok(platform.y >= layout.groundTop - 1e-6, `level ${n}: platform height`);
    }
    // У полян с мостом-слиянием заданы позиции букв.
    for (let i = 0; i < gates.length; i++) {
      const glade = layout.glades[i];
      if (gates[i].kind === 'merge') {
        assert.ok(glade.mergePartX, 'merge glade has two letter zones');
        const [z0, z1] = glade.mergePartX!;
        assert.ok(z0 > glade.x0 + 2 && z1 > z0 + 2 && z1 < glade.barrierX - 0.5);
      } else {
        assert.equal(glade.mergePartX, undefined);
      }
    }
  }
});

test('adventure trail recipes: first chapter is handcrafted, later chapters vary deterministically', () => {
  const firstChapter = new Set<string>();
  for (let n = 1; n <= 8; n++) {
    const recipes = getAdventureTrailRecipes(n);
    const stretches = getAdventureLevel(n)!.gates.length - 1;
    assert.equal(recipes.length, stretches, `level ${n} stretches`);
    for (let i = 0; i < recipes.length; i++) {
      firstChapter.add(recipes[i]);
      if (i > 0) assert.notEqual(recipes[i], recipes[i - 1], `level ${n} avoids consecutive repeats`);
    }
  }
  assert.ok(firstChapter.size >= 8, 'first chapter introduces varied trail recipes');

  for (let n = 9; n <= 40; n++) {
    const recipes = getAdventureTrailRecipes(n);
    const stretches = getAdventureLevel(n)!.gates.length - 1;
    assert.equal(recipes.length, stretches, `level ${n} stretches`);
    assert.deepEqual(recipes, getAdventureTrailRecipes(n), `level ${n} deterministic`);
    for (let i = 1; i < recipes.length; i++) {
      assert.notEqual(recipes[i], recipes[i - 1], `level ${n} avoids consecutive repeats`);
    }
  }
  assert.equal(getAdventureTrailRecipes(1).length, getAdventureLevel(1)!.gates.length - 1);
  assert.ok(getAdventureTrailRecipes(2).includes('leaf-bridge'));
  assert.ok(getAdventureTrailRecipes(2).includes('tree-climb'));
  assert.ok(getAdventureTrailRecipes(3).includes('cave-crawl'));
  assert.ok(getAdventureTrailRecipes(4).includes('floating-islands'));
  assert.ok(getAdventureTrailRecipes(5).includes('valley-descent'));
  assert.equal(getAdventureTrailRecipes(99).length, 0);
});

test('new trail places: tree branches, floating islands, cave passage and valley are built safely', () => {
  // Поляна 2: первая тропа — гриб, вторая — дерево с ветками.
  const treeLayout = createAdventureLevelLayout(2);
  assert.ok(treeLayout.trees.length >= 1, 'tree is placed');
  const branches = treeLayout.platforms.filter((plat) => plat.style === 'branch');
  assert.ok(branches.length >= 2, 'tree has walkable branches');
  assert.ok(branches[1].y > branches[0].y, 'branches step upward');
  for (const branch of branches) {
    assert.ok(branch.x1 - branch.x0 >= 2.5, 'branch is wide enough to stand on');
    assert.ok(branch.y - treeLayout.groundTop <= 2.5, 'branch is reachable by jumping');
  }

  // Поляна 4: парящие острова.
  const islandsLayout = createAdventureLevelLayout(4);
  const islands = islandsLayout.platforms.filter((plat) => plat.style === 'island');
  assert.ok(islands.length >= 3, 'three floating islands on the glade');
  assert.ok(islands.every((island) => island.y > islandsLayout.groundTop), 'islands float above ground');
  assert.ok(islands.some((island) => island.x1 - island.x0 >= 2.5), 'islands are wide enough');

  // Поляна 3: пещера с каменным сводом и свободным проходом.
  const caveLayout = createAdventureLevelLayout(3);
  assert.ok(caveLayout.caves.length >= 1, 'cave exists');
  const cave = caveLayout.caves[0];
  assert.equal(cave.roofY - cave.floorY, 2, 'cave gives two tiles of headroom');
  const caveCol = Math.floor((cave.x0 + cave.x1) / 2);
  const floorRow = caveLayout.rows - 1 - Math.floor(cave.floorY); // ряд над полом (воздух)
  const ceilingRow = caveLayout.rows - 1 - Math.floor(cave.roofY); // ряд каменного свода
  assert.equal(caveLayout.tiles[ceilingRow][caveCol], 'R', 'stone roof is solid rock');
  assert.ok(
    caveLayout.tiles[floorRow][caveCol] === '.' || caveLayout.tiles[floorRow][caveCol] === '#',
    'cave passage is open above the floor'
  );
  assert.notEqual(caveLayout.tiles[floorRow][caveCol], 'R');
  assert.ok(
    caveLayout.acorns.some((acorn) => Math.abs(acorn.x - (cave.x0 + cave.x1) / 2) < 0.1),
    'acorn waits inside the cave'
  );

  // Поляна 5: неглубокая низина-спуск с твёрдым полом на 1 тайл ниже.
  const valleyLayout = createAdventureLevelLayout(5);
  const groundRow = valleyLayout.rows - valleyLayout.groundTop;
  let valleyCols = 0;
  for (let c = 0; c < valleyLayout.cols; c++) {
    if (valleyLayout.tiles[groundRow][c] === '.' && valleyLayout.tiles[groundRow + 1][c] === '#') {
      valleyCols += 1;
    }
  }
  assert.ok(valleyCols >= 5, 'valley dips one tile below the glade level');
  assert.ok(
    valleyLayout.acorns.some(
      (acorn) => Math.abs(acorn.y - (valleyLayout.groundTop - 1 + 0.76)) < 0.01
    ),
    'acorn lies on the valley floor'
  );
});

test('adventure art & bounce: level 1 picture options include iconKey and mushrooms trigger bounce event', () => {
  const level1 = getAdventureLevel(1)!;
  const pictureOptions = level1.gates.flatMap((g) =>
    g.kind !== 'merge' && g.optionStyle === 'picture' ? g.options : []
  );
  assert.ok(pictureOptions.some((opt) => Boolean(opt.iconKey)), 'at least one level 1 picture option has iconKey');

  const layout = createAdventureLevelLayout(2);
  const mush = layout.mushrooms[0];
  assert.ok(mush, 'level 2 has a mushroom');
  const sim = createAdventureSim(layout);
  // Открываем ворота, чтобы игрок не был заморожен при тесте гриба.
  for (const gate of sim.gates) gate.status = 'solved';
  sim.player.x = mush.x;
  sim.player.y = mush.y + ADVENTURE_SIM.mushroomTopY + 0.15;
  sim.player.vy = -3.0;
  sim.player.grounded = false;
  drainAdventureEvents(sim);
  let bounced = false;
  for (let i = 0; i < 15 && !bounced; i++) {
    stepAdventureSim(sim, layout, idle);
    bounced = drainAdventureEvents(sim).some((e) => e.type === 'bounce');
  }
  assert.equal(bounced, true, 'landing on mushroom emits bounce event');
  assert.ok(sim.player.vy > ADVENTURE_SIM.jumpSpeed, 'bounce velocity exceeds normal jump');
  assert.ok((sim.mushrooms[mush.id] ?? 0) > 0, 'mushroom spring timer activates');
});

test('adventure physics: run speed, full jump height and short tap', () => {
  const layout = createAdventureLevelLayout(1);
  const sim = createAdventureSim(layout);
  // Разгон до максимальной скорости (до входа в первую поляну знаний).
  stepN(sim, layout, right, 10);
  assert.ok(Math.abs(sim.player.vx - ADVENTURE_SIM.runSpeed) < 0.01);
  assert.ok(sim.player.x > layout.startX + 0.5);
  stepN(sim, layout, idle, 30);
  assert.ok(Math.abs(sim.player.vx) < 0.01);
  assert.equal(sim.activeGateIndex, -1, 'physics checks happen before the first gate');

  // Полный прыжок с удержанием.
  const startY = sim.player.y;
  let maxY = startY;
  stepAdventureSim(sim, layout, { ...idle, jumpPressed: true, jumpHeld: true });
  for (let i = 0; i < 80; i++) {
    stepAdventureSim(sim, layout, { ...idle, jumpHeld: true });
    maxY = Math.max(maxY, sim.player.y);
  }
  const fullRise = maxY - startY;
  assert.ok(fullRise > 1.95 && fullRise < 2.2, `full jump rise ${fullRise.toFixed(3)}`);
  assert.ok(sim.player.grounded, 'lands back on the ground');

  // Короткий тап — ниже.
  let tapMax = sim.player.y;
  stepAdventureSim(sim, layout, { ...idle, jumpPressed: true, jumpHeld: true });
  for (let i = 0; i < 60; i++) {
    stepAdventureSim(sim, layout, idle);
    tapMax = Math.max(tapMax, sim.player.y);
  }
  assert.ok(tapMax - startY < 1.2 && tapMax - startY > 0.3, `short tap rise ${(tapMax - startY).toFixed(3)}`);
});

test('adventure gates: barrier blocks the path and choice answers work with retries', () => {
  const layout = createAdventureLevelLayout(4);
  const sim = createAdventureSim(layout);
  const glade0 = layout.glades[0];
  // Бежим вправо без ответов: герой упирается в ворота знаний и не может их обойти.
  stepN(sim, layout, right, 60 * 12);
  assert.equal(sim.activeGateIndex, 0);
  assert.equal(sim.gates[0].armed, true);
  assert.ok(sim.player.x <= glade0.barrierX - ADVENTURE_SIM.bodyW / 2 + 1e-6);
  assert.equal(sim.gates[0].status, 'locked');
  assert.equal(sim.mistakes, 0);
  // Прыжок не помогает перепрыгнуть ворота.
  stepN(sim, layout, { ...idle, right: true, jumpPressed: true, jumpHeld: true }, 80);
  assert.ok(sim.player.x <= glade0.barrierX - ADVENTURE_SIM.bodyW / 2 + 1e-6);

  const gate = layout.spec.gates[0];
  assert.equal(gate.kind, 'choice');
  if (gate.kind !== 'choice') return;
  const correct = getCorrectOption(gate);
  const wrong = gate.options.find((option) => !option.correct)!;

  // Ответ до входа в поляну не принимается.
  const fresh = createAdventureSim(layout);
  assert.deepEqual(answerAdventureGate(fresh, layout, 0, correct.id), { correct: false, solved: false });

  // Неверный вариант: мягкая ошибка, ворота закрыты, попытку можно повторить.
  drainAdventureEvents(sim);
  const wrongRes = answerAdventureGate(sim, layout, 0, wrong.id);
  assert.deepEqual(wrongRes, { correct: false, solved: false });
  assert.equal(sim.mistakes, 1);
  assert.equal(sim.gates[0].wrongTries, 1);
  assert.equal(sim.gates[0].status, 'locked');
  assert.equal(sim.gates[0].shakeOptionId, wrong.id);
  assert.ok(drainAdventureEvents(sim).some((event) => event.type === 'wrong'));

  // Правильный вариант завершает первый раунд серии, а последний — открывает ворота.
  const okRes = answerAdventureGate(sim, layout, 0, correct.id);
  assert.deepEqual(okRes, { correct: true, solved: false });
  assert.equal(sim.gates[0].roundIndex, 1);
  assert.equal(sim.gates[0].status, 'locked');
  assert.ok(drainAdventureEvents(sim).some((event) => event.type === 'roundClear' && event.gateIndex === 0));

  const rounds = getAdventureGateRoundCount(gate);
  assert.ok(rounds >= 2, 'sound gate is a multi-round series');
  let solved = false;
  for (let roundIndex = 1; roundIndex < rounds; roundIndex++) {
    const round = getAdventureGateRound(gate, roundIndex);
    const roundCorrect = round.options.find((option) => option.correct)!;
    const res = answerAdventureGate(sim, layout, 0, roundCorrect.id);
    assert.equal(res.correct, true);
    solved = res.solved;
    if (roundIndex < rounds - 1) {
      assert.equal(solved, false, `round ${roundIndex + 1} only advances the series`);
    } else {
      assert.equal(solved, true, 'final round opens the gate');
    }
  }
  assert.equal(solved, true);
  assert.equal(sim.gates[0].status, 'solved');
  assert.equal(sim.gates[0].shakeOptionId, null);
  const events = drainAdventureEvents(sim);
  assert.ok(events.some((event) => event.type === 'correct' && event.gateIndex === 0));
  assert.ok(events.some((event) => event.type === 'open' && event.gateIndex === 0));

  // После открытия герой спокойно идёт дальше.
  const xAfterSolve = sim.player.x;
  stepN(sim, layout, right, 90);
  assert.ok(sim.player.x > xAfterSolve + 2, 'hero moves past the opened gate');
});

test('adventure fall: gentle respawn at the checkpoint without mistakes', () => {
  const layout = createAdventureLevelLayout(6);
  const sim = createAdventureSim(layout);
  const glade0 = layout.glades[0];
  stepN(sim, layout, right, 60 * 6); // доходим до ворот и останавливаемся
  const gate = layout.spec.gates[0];
  assert.equal(gate.kind, 'choice');
  if (gate.kind !== 'choice') return;
  solveGateInTest(sim, layout, 0);
  drainAdventureEvents(sim);
  // Ставим героя перед первой ямкой и бежим вправо без прыжка.
  sim.player.x = glade0.x1 + 1.5;
  sim.player.y = layout.groundTop;
  sim.player.vx = 0;
  sim.player.vy = 0;
  sim.player.grounded = true;
  let fell = false;
  for (let i = 0; i < 60 * 6 && !fell; i++) {
    stepAdventureSim(sim, layout, right);
    fell = drainAdventureEvents(sim).some((event) => event.type === 'fall');
  }
  assert.equal(fell, true);
  assert.equal(sim.respawns, 1);
  assert.equal(sim.mistakes, 0);
  assert.ok(Math.abs(sim.player.x - (glade0.x1 + 0.25)) < 0.01, 'respawn just past the opened gate');
  assert.ok(Math.abs(sim.player.y - layout.groundTop) < 0.01);
});

test('adventure pilot: glades 1–3 use bubble and dweller world gates with safe answer slots', () => {
  const patterns: Record<number, readonly ('bubble' | 'dweller' | 'merge' | 'choice')[]> = {
    1: ['bubble', 'dweller', 'bubble', 'choice'],
    2: ['bubble', 'dweller', 'bubble', 'dweller'],
    3: ['bubble', 'dweller', 'merge', 'dweller'],
  };
  for (let n = 1; n <= 3; n++) {
    const level = getAdventureLevel(n)!;
    assert.deepEqual(
      level.gates.map((gate) => gate.kind),
      patterns[n],
      `level ${n} pilot gate kinds`
    );
    const layout = createAdventureLevelLayout(n);
    for (let i = 0; i < level.gates.length; i++) {
      const gate = level.gates[i];
      if (gate.kind !== 'bubble' && gate.kind !== 'dweller') continue;
      const glade = layout.glades[i];
      const positions = glade.worldPickPositions;
      assert.ok(positions, `level ${n} gate ${i} has world positions`);
      const xs = gate.options.map((option) => positions![option.id].x).sort((a, b) => a - b);
      assert.equal(xs.length, 3, `level ${n} gate ${i} has three answer slots`);
      assert.ok(xs[0] > glade.x0 + 1 && xs[2] < glade.barrierX - 0.5, `level ${n} gate ${i} slots inside glade`);
      for (let k = 1; k < xs.length; k++) {
        assert.ok(xs[k] - xs[k - 1] >= 2.0, `level ${n} gate ${i} slots are spaced apart`);
      }
      for (const option of gate.options) {
        const slotPos: { x: number; y: number } | undefined = positions?.[option.id];
        if (!slotPos) assert.fail(`option ${option.id} has no slot`);
        assert.equal(
          slotPos.y,
          gate.kind === 'bubble'
            ? ADVENTURE_SIM.groundTop + ADVENTURE_SIM.bubbleHeight
            : ADVENTURE_SIM.groundTop
        );
      }
    }
  }
  for (let n = 4; n <= ADVENTURE_LEVEL_COUNT; n++) {
    const level = getAdventureLevel(n)!;
    assert.ok(
      level.gates.every((gate) => gate.kind !== 'bubble' && gate.kind !== 'dweller'),
      `level ${n} keeps classic gates`
    );
  }
});

test('adventure world bubbles: walking under them never triggers; deliberate jump solves or retries gently', () => {
  const layout = createAdventureLevelLayout(2);
  const sim = createAdventureSim(layout);
  const gate0 = layout.spec.gates[0];
  assert.equal(gate0.kind, 'bubble');
  if (gate0.kind !== 'bubble') return;
  const glade0 = layout.glades[0];
  const positions = glade0.worldPickPositions!;
  const correct = getCorrectOption(gate0);
  const wrong = gate0.options.find((option) => !option.correct)!;

  // Бежим вправо под всеми тремя фонариками до барьера, не прыгая.
  stepN(sim, layout, right, 60 * 8);
  assert.equal(sim.activeGateIndex, 0);
  assert.equal(sim.gates[0].armed, true);
  assert.ok(sim.player.x <= glade0.barrierX - ADVENTURE_SIM.bodyW / 2 + 1e-6);
  assert.ok(
    sim.player.x > Math.max(...gate0.options.map((option) => positions[option.id].x)),
    'hero walked under the whole lantern row'
  );
  assert.equal(sim.gates[0].status, 'locked');
  assert.equal(sim.mistakes, 0);
  assert.equal(sim.gates[0].blockedOptionId, null);

  // Даже стоя ровно под фонариком без прыжка ничего не срабатывает.
  for (const option of gate0.options) {
    sim.player.x = positions[option.id].x;
    sim.player.y = layout.groundTop;
    sim.player.vx = 0;
    sim.player.vy = 0;
    sim.player.grounded = true;
    stepN(sim, layout, idle, 30);
    assert.equal(sim.gates[0].status, 'locked');
    assert.equal(sim.mistakes, 0);
  }

  // Намеренный прыжок в неверный фонарик — ровно одна мягкая ошибка и повтор возможен.
  sim.player.x = positions[wrong.id].x;
  sim.player.y = layout.groundTop;
  sim.player.vx = 0;
  sim.player.vy = 0;
  sim.player.grounded = true;
  drainAdventureEvents(sim);
  stepAdventureSim(sim, layout, { ...idle, jumpPressed: true, jumpHeld: true });
  let sawWrong = false;
  for (let i = 0; i < 90; i++) {
    stepAdventureSim(sim, layout, { ...idle, jumpHeld: true });
    if (drainAdventureEvents(sim).some((event) => event.type === 'wrong' && event.optionId === wrong.id)) {
      sawWrong = true;
    }
  }
  assert.equal(sawWrong, true, 'wrong jump emits gentle wrong event');
  assert.equal(sim.mistakes, 1, 'one jump into a wrong bubble counts once');
  assert.equal(sim.gates[0].status, 'locked');
  assert.equal(sim.gates[0].blockedOptionId, null, 'blocked option clears after leaving the bubble');

  // Намеренный прыжок в верный фонарик проходит все раунды серии и открывает ворота.
  const totalRounds = getAdventureGateRoundCount(gate0);
  assert.ok(totalRounds >= 2, 'bubble gate is a series');
  for (let roundIndex = 0; roundIndex < totalRounds; roundIndex++) {
    const roundCorrect = getAdventureGateRoundCorrectOption(gate0, roundIndex);
    sim.player.x = positions[roundCorrect.id].x;
    sim.player.y = layout.groundTop;
    sim.player.vx = 0;
    sim.player.vy = 0;
    sim.player.grounded = true;
    stepN(sim, layout, idle, 70); // ждём, пока закончится пауза после прошлого раунда
    drainAdventureEvents(sim);
    stepAdventureSim(sim, layout, { ...idle, jumpPressed: true, jumpHeld: true });
    let roundDone = false;
    for (let i = 0; i < 90 && !roundDone; i++) {
      stepAdventureSim(sim, layout, { ...idle, jumpHeld: true });
      if (roundIndex < totalRounds - 1) {
        roundDone = sim.gates[0].roundIndex === roundIndex + 1;
      } else {
        roundDone = String(sim.gates[0].status) === 'solved';
      }
    }
    assert.equal(roundDone, true, `bubble round ${roundIndex + 1} accepted`);
    if (roundIndex === totalRounds - 1) {
      assert.ok(
        drainAdventureEvents(sim).some(
          (event) => event.type === 'correct' && event.gateIndex === 0 && event.optionId === roundCorrect.id
        )
      );
    }
  }
});

test('adventure world dwellers: running past houses is safe; jump at a house chooses it; tap fallback works', () => {
  const layout = createAdventureLevelLayout(2);
  const sim = createAdventureSim(layout);
  const gate0 = layout.spec.gates[0];
  assert.equal(gate0.kind, 'bubble');
  if (gate0.kind !== 'bubble') return;
  // Проходим первую поляну тапом, чтобы дойти до домиков второй поляны.
  sim.player.x = layout.glades[0].x0 + 0.5;
  sim.player.y = layout.groundTop;
  sim.player.vx = 0;
  sim.player.vy = 0;
  sim.player.grounded = true;
  stepAdventureSim(sim, layout, idle);
  assert.equal(sim.activeGateIndex, 0);
  const gate0Solved = solveGateInTest(sim, layout, 0);
  assert.equal(gate0Solved, true);

  const gate1 = layout.spec.gates[1];
  assert.equal(gate1.kind, 'dweller');
  if (gate1.kind !== 'dweller') return;
  const glade1 = layout.glades[1];
  const positions = glade1.worldPickPositions!;
  const correct = getCorrectOption(gate1);
  const wrong = gate1.options.find((option) => !option.correct)!;

  // Входим во вторую поляну и просто пробегаем мимо домиков до барьера.
  sim.player.x = glade1.x0 + 0.5;
  sim.player.y = layout.groundTop;
  sim.player.vx = 0;
  sim.player.vy = 0;
  sim.player.grounded = true;
  stepAdventureSim(sim, layout, idle);
  assert.equal(sim.activeGateIndex, 1);
  assert.equal(sim.gates[1].armed, true);
  stepN(sim, layout, right, 60 * 4);
  assert.equal(sim.gates[1].status, 'locked');
  assert.equal(sim.mistakes, 0, 'running past houses does not choose them');

  // Останавливаемся у неверного домика и прыгаем — мягкая ошибка ровно один раз.
  const prepareJumpAt = (x: number) => {
    sim.player.x = x;
    sim.player.y = layout.groundTop;
    sim.player.vx = 0;
    sim.player.vy = 0;
    sim.player.grounded = true;
  };
  prepareJumpAt(positions[wrong.id].x);
  stepAdventureSim(sim, layout, { ...idle, jumpPressed: true, jumpHeld: true });
  assert.equal(sim.mistakes, 1);
  assert.equal(sim.gates[1].status, 'locked');
  assert.equal(sim.gates[1].blockedOptionId, wrong.id);
  stepN(sim, layout, idle, 60); // приземлились, но из зоны не вышли
  assert.equal(sim.gates[1].blockedOptionId, wrong.id);
  stepAdventureSim(sim, layout, { ...idle, jumpPressed: true, jumpHeld: true });
  assert.equal(sim.mistakes, 1, 'repeated jump at the blocked house does not spam mistakes');
  stepN(sim, layout, idle, 60);

  // Идём к верному домику и прыгаем — задание решено.
  prepareJumpAt(positions[correct.id].x);
  stepAdventureSim(sim, layout, idle);
  assert.equal(sim.gates[1].blockedOptionId, null, 'leaving the wrong house clears the block');
  stepAdventureSim(sim, layout, { ...idle, jumpPressed: true, jumpHeld: true });
  const dwellerRounds = getAdventureGateRoundCount(gate1);
  assert.equal(sim.gates[1].roundIndex, 1, 'first dweller round cleared');
  assert.equal(sim.gates[1].status, 'locked');
  for (let roundIndex = 1; roundIndex < dwellerRounds; roundIndex++) {
    const roundCorrect = getAdventureGateRoundCorrectOption(gate1, roundIndex);
    stepN(sim, layout, idle, 70);
    prepareJumpAt(positions[roundCorrect.id].x);
    stepAdventureSim(sim, layout, idle);
    stepAdventureSim(sim, layout, { ...idle, jumpPressed: true, jumpHeld: true });
    stepN(sim, layout, idle, 10);
  }
  assert.equal(sim.gates[1].status, 'solved');
  assert.ok(
    drainAdventureEvents(sim).some(
      (event) => event.type === 'correct' && event.gateIndex === 1
    )
  );

  // Тап-фолбэк: до входа в поляну не срабатывает, после — выбирает вариант.
  const tapLayout = createAdventureLevelLayout(1);
  const tapSim = createAdventureSim(tapLayout);
  const tapGate = tapLayout.spec.gates[0];
  assert.equal(tapGate.kind, 'bubble');
  if (tapGate.kind !== 'bubble') return;
  const tapCorrect = getCorrectOption(tapGate);
  const tapWrong = tapGate.options.find((option) => !option.correct)!;
  assert.deepEqual(tapAdventureWorldOption(tapSim, tapLayout, 0, tapCorrect.id), {
    correct: false,
    solved: false,
  });
  tapSim.player.x = tapLayout.glades[0].x0 + 0.5;
  tapSim.player.y = tapLayout.groundTop;
  tapSim.player.grounded = true;
  stepAdventureSim(tapSim, tapLayout, idle);
  assert.equal(tapSim.activeGateIndex, 0);
  assert.deepEqual(tapAdventureWorldOption(tapSim, tapLayout, 0, tapWrong.id), {
    correct: false,
    solved: false,
  });
  assert.equal(tapSim.mistakes, 1);
  const tapSolved = solveGateInTest(tapSim, tapLayout, 0);
  assert.equal(tapSolved, true);
  assert.equal(tapSim.gates[0].status, 'solved');
  assert.ok(
    drainAdventureEvents(tapSim).some(
      (event) => event.type === 'correct' && event.gateIndex === 0
    )
  );
});

test('adventure merge gate: letters must be stepped in order, taps work too', () => {
  const layout = createAdventureLevelLayout(3);
  const sim = createAdventureSim(layout);
  const mergeGateIndex = layout.spec.gates.findIndex((gate) => gate.kind === 'merge');
  assert.equal(mergeGateIndex, 2);
  const glade = layout.glades[mergeGateIndex];
  const gate = layout.spec.gates[mergeGateIndex];
  assert.equal(gate.kind, 'merge');
  if (gate.kind !== 'merge') return;
  assert.deepEqual(gate.parts, ['М', 'А']);
  assert.equal(gate.result, 'МА');
  const parts = glade.mergePartX!;

  // Проходим предыдущие поляны по-настоящему: входим, отвечаем, идём дальше.
  for (let i = 0; i < mergeGateIndex; i++) {
    sim.player.x = layout.glades[i].x0 + 0.5;
    sim.player.y = layout.groundTop;
    sim.player.vx = 0;
    sim.player.vy = 0;
    sim.player.grounded = true;
    stepAdventureSim(sim, layout, idle);
    solveGateInTest(sim, layout, i);
  }
  // Входим в поляну слияния без прямого вызова answer: шагаем по буквам.
  sim.player.x = glade.x0 + 0.5;
  sim.player.y = layout.groundTop;
  sim.player.vx = 0;
  sim.player.vy = 0;
  sim.player.grounded = true;
  stepAdventureSim(sim, layout, idle);
  assert.equal(sim.activeGateIndex, mergeGateIndex);
  assert.equal(sim.gates[mergeGateIndex].armed, true);

  // Тап по второй букве раньше первой не решает задание и не штрафует.
  const early = tapAdventureMergePart(sim, layout, mergeGateIndex, 1);
  assert.deepEqual(early, { correct: false, solved: false });
  assert.equal(sim.gates[mergeGateIndex].status, 'locked');
  assert.equal(sim.mistakes, 0);

  // Шагаем на первую букву.
  sim.player.x = parts[0];
  sim.player.y = layout.groundTop;
  sim.player.vx = 0;
  sim.player.vy = 0;
  sim.player.grounded = true;
  stepAdventureSim(sim, layout, idle);
  assert.equal(sim.gates[mergeGateIndex].mergeStep, 1);

  // Вторая буква собирает слог и открывает ворота.
  sim.player.x = parts[1];
  sim.player.y = layout.groundTop;
  sim.player.vx = 0;
  sim.player.vy = 0;
  sim.player.grounded = true;
  stepAdventureSim(sim, layout, idle);
  assert.equal(sim.gates[mergeGateIndex].mergeStep, 2);
  assert.equal(sim.gates[mergeGateIndex].status, 'solved');
  assert.equal(sim.activeGateIndex, -1);
  // Ворота чтения дальше: проверяем, что тап-слияние тоже работает на свежем состоянии.
  const run2 = createAdventureSim(layout);
  for (let i = 0; i < mergeGateIndex; i++) {
    run2.player.x = layout.glades[i].x0 + 0.5;
    run2.player.y = layout.groundTop;
    run2.player.vx = 0;
    run2.player.vy = 0;
    run2.player.grounded = true;
    stepAdventureSim(run2, layout, idle);
    solveGateInTest(run2, layout, i);
  }
  run2.player.x = glade.x0 + 0.5;
  run2.player.y = layout.groundTop;
  run2.player.vx = 0;
  run2.player.vy = 0;
  run2.player.grounded = true;
  stepAdventureSim(run2, layout, idle);
  assert.equal(run2.activeGateIndex, mergeGateIndex);
  assert.deepEqual(tapAdventureMergePart(run2, layout, mergeGateIndex, 0), { correct: false, solved: false });
  assert.equal(run2.gates[mergeGateIndex].mergeStep, 1);
  assert.deepEqual(tapAdventureMergePart(run2, layout, mergeGateIndex, 1), { correct: true, solved: true });
  assert.equal(run2.gates[mergeGateIndex].status, 'solved');
});

test('adventure finish: finish line completes only after every gate is solved', () => {
  const layout = createAdventureLevelLayout(2);
  const sim = createAdventureSim(layout);
  // Телепорт к финишу до решения ворот не завершает уровень.
  sim.player.x = layout.finishX - 0.5;
  sim.player.y = layout.groundTop;
  sim.player.grounded = true;
  stepAdventureSim(sim, layout, right);
  assert.equal(sim.finished, false, 'cannot finish with locked gates');
  // Проходим все ворота, входя в каждую поляну.
  const fresh = createAdventureSim(layout);
  for (let i = 0; i < layout.spec.gates.length; i++) {
    fresh.player.x = layout.glades[i].x0 + 0.5;
    fresh.player.y = layout.groundTop;
    fresh.player.vx = 0;
    fresh.player.vy = 0;
    fresh.player.grounded = true;
    stepAdventureSim(fresh, layout, idle);
    const gate = layout.spec.gates[i];
    assert.equal(fresh.activeGateIndex, i);
    const solved = solveGateInTest(fresh, layout, i);
    assert.equal(solved, true, `gate ${gate.id} solved`);
    drainAdventureEvents(fresh);
  }
  assert.ok(fresh.gates.every((gate) => gate.status === 'solved'));
  fresh.player.x = layout.finishX - 0.6;
  fresh.player.y = layout.groundTop;
  fresh.player.vx = 0;
  fresh.player.vy = 0;
  fresh.player.grounded = true;
  let finishEvent = false;
  for (let i = 0; i < 60 && !fresh.finished; i++) {
    stepAdventureSim(fresh, layout, right);
    if (drainAdventureEvents(fresh).some((event) => event.type === 'finish')) finishEvent = true;
  }
  assert.equal(fresh.finished, true);
  assert.equal(finishEvent, true);
  assert.ok(fresh.finishedAt > 0);
});

test('adventure bot: completes all 40 glades without mistakes and collects all acorns', () => {
  for (let n = 1; n <= 40; n++) {
    const result = runAdventureBot(n);
    const level = getAdventureLevel(n)!;
    assert.equal(result.finished, true, `level ${n} finished`);
    assert.equal(result.mistakes, 0, `level ${n} no mistakes`);
    assert.equal(result.respawns, 0, `level ${n} no falls`);
    const answerableGates = level.gates.filter((gate) => gate.kind !== 'merge').length;
    assert.equal(result.answeredGates, answerableGates, `level ${n} answered every answerable gate`);
    assert.ok(result.sim.gates.every((gate) => gate.status === 'solved'), `level ${n} solved every gate`);
    assert.equal(result.acorns, result.totalAcorns, `level ${n} collected both acorns`);
    assert.ok(result.time > 8 && result.time < 90, `level ${n} time ${result.time.toFixed(1)}s`);
    assert.equal(
      computeAdventureStars({ acorns: result.acorns, totalAcorns: result.totalAcorns, mistakes: result.mistakes }),
      3
    );
    // Детерминированность: повторный запуск даёт тот же результат.
    const again = runAdventureBot(n);
    assert.equal(again.time, result.time);
    assert.equal(again.steps, result.steps);
  }
});

test('shared letter mastery: one map for Map, Primer and Adventure with old-save migration', () => {
  const initial = createInitialLearnerState(1000);
  assert.equal(Object.keys(initial.letterMastery).length, 33, 'all 33 letters are tracked');
  assert.equal(getLetterMasteryTotals(initial.letterMastery).new, 33);
  assert.equal(getLetterMasteryStatus(initial.letterMastery['М']), 'new');

  // Урок Букваря отмечает букву М.
  const afterLesson = completePrimerLesson(initial, 3, undefined, 2000);
  assert.equal(afterLesson.letterMastery['М'].primerLessonCompleted, true);
  assert.equal(afterLesson.letterMastery['М'].exposures, 1);
  assert.equal(getLetterMasteryStatus(afterLesson.letterMastery['М']), 'practiced');

  // Поляна Приключения с той же буквой доводит до освоения.
  const afterGlade = completeAdventureLevel(
    afterLesson,
    3,
    { stars: 2, acorns: 2 },
    undefined,
    3000
  );
  assert.equal(afterGlade.letterMastery['М'].adventureLevelCompleted, true);
  assert.equal(afterGlade.letterMastery['М'].adventureBestStars, 2);
  assert.equal(afterGlade.letterMastery['М'].exposures, 2);
  assert.equal(getLetterMasteryStatus(afterGlade.letterMastery['М']), 'mastered');
  assert.equal(getLetterMasteryTotals(afterGlade.letterMastery).mastered, 1);

  // Ошибка в задании на букву из Карты/Букваря добавляет её в «лесное эхо».
  const wrong = recordPracticeAttempt(initial, {
    itemId: 'ph_m',
    label: 'М',
    level: 1,
    isCorrect: false,
    responseMs: 1200,
    now: 4000,
  });
  assert.equal(wrong.letterMastery['М'].exposures, 1);
  assert.equal(wrong.letterMastery['М'].echoPending, true);
  assert.equal(getLetterMasteryStatus(wrong.letterMastery['М']), 'learning');
  const echoKey = 'L3:gate_letter';
  assert.ok(wrong.adventure.echo[echoKey], 'mistake creates a forest echo item for letter M');
  assert.equal(wrong.adventure.echo[echoKey].sourceLevelNumber, 3);

  const correct = recordPracticeAttempt(wrong, {
    itemId: 'ph_m',
    label: 'М',
    level: 1,
    isCorrect: true,
    responseMs: 900,
    now: 5000,
  });
  assert.equal(correct.letterMastery['М'].exposures, 2);
  assert.equal(getLetterMasteryStatus(correct.letterMastery['М']), 'practiced');
  assert.ok(correct.adventure.echo[echoKey], 'echo remains until resolved in Adventure');

  // Ошибка на слове внутри урока Букваря тоже возвращает тему через «лесное эхо».
  const primerWordWrong = recordPracticeAttempt(initial, {
    itemId: 'primer_l4_word_read',
    label: 'ПАПА',
    level: 3,
    isCorrect: false,
    responseMs: 1400,
    now: 4500,
  });
  assert.equal(primerWordWrong.letterMastery['П'].exposures, 1);
  assert.equal(primerWordWrong.letterMastery['П'].echoPending, true);
  assert.ok(Object.keys(primerWordWrong.adventure.echo).some((key) => key.startsWith('L4:gate_')));

  // Старое сохранение без letterMastery восстанавливает общую карту из прогресса.
  const legacy = {
    ...afterGlade,
    letterMastery: undefined as unknown as LearnerState['letterMastery'],
  };
  const normalized = normalizeLearnerStateForToday(legacy, 6000);
  assert.equal(Object.keys(normalized.letterMastery).length, 33);
  assert.equal(normalized.letterMastery['М'].primerLessonCompleted, true);
  assert.equal(normalized.letterMastery['М'].adventureLevelCompleted, true);
  assert.equal(getLetterMasteryStatus(normalized.letterMastery['М']), 'mastered');
  const seededTotals = getLetterMasteryTotals(createSeededLearnerState(7000).letterMastery);
  assert.ok(seededTotals.learning + seededTotals.practiced + seededTotals.mastered > 0);
});

test('adventure unlocks also honor completed Primer lessons', () => {
  const effective = getEffectiveAdventureCompletedLevels([1, 2], [2, 3, 4]);
  assert.deepEqual(effective, [1, 2, 3, 4]);
  assert.equal(isAdventureLevelUnlocked(effective, 5), true);
  assert.equal(isAdventureLevelUnlocked(effective, 6), false);
});

test('adventure progress: defaults, normalization of old saves and idempotent rewards', () => {
  const initial = createInitialLearnerState(1000);
  assert.deepEqual(initial.adventure.completedLevelNumbers, []);
  assert.equal(initial.adventure.currentLevelNumber, 1);
  assert.equal(initial.adventure.tutorialSeen, false);

  // Старое сохранение без поля adventure не ломает нормализацию.
  const legacy = { ...createInitialLearnerState(1000) } as Partial<LearnerState>;
  delete legacy.adventure;
  const normalized = normalizeLearnerStateForToday(legacy as LearnerState, 1000);
  assert.deepEqual(normalized.adventure.completedLevelNumbers, []);
  assert.deepEqual(normalized.adventure.echo, {});
  assert.equal(normalized.adventure.currentLevelNumber, 1);
  assert.equal(normalized.experience, legacy.experience);

  // Испорченные данные чистятся.
  const corrupt = {
    ...createInitialLearnerState(1000),
    adventure: {
      courseVersion: 1,
      completedLevelNumbers: [2, 99, 2, 'x' as unknown as number, 1],
      starsByLevel: { 1: 99, 2: -5 } as Record<number, number>,
      acornsByLevel: { 1: 50, 2: 1 } as Record<number, number>,
      currentLevelNumber: 99,
      tutorialSeen: 'yes' as unknown as boolean,
      echo: {
        bad: { key: 'bad', sourceLevelNumber: 999, sourceGateId: 'gate_sound', dueLevelNumber: 1 },
      } as unknown as Record<string, never>,
    },
  };
  const fixed = normalizeLearnerStateForToday(corrupt, 1000);
  assert.deepEqual(fixed.adventure.completedLevelNumbers, [1, 2]);
  assert.equal(fixed.adventure.starsByLevel[1], 3);
  assert.equal(fixed.adventure.starsByLevel[2], 1);
  assert.equal(fixed.adventure.acornsByLevel[1], ADVENTURE_MAX_ACORNS);
  assert.equal(fixed.adventure.acornsByLevel[2], 1);
  assert.equal(fixed.adventure.currentLevelNumber, 3);
  assert.equal(fixed.adventure.tutorialSeen, false);
  assert.deepEqual(fixed.adventure.echo, {});

  // Завершение поляны: опыт один раз, звёзды и жёлуди — лучшие.
  const start = createInitialLearnerState(1000);
  const first = completeAdventureLevel(start, 1, { stars: 2, acorns: 1 }, undefined, 2000);
  assert.deepEqual(first.adventure.completedLevelNumbers, [1]);
  assert.equal(first.adventure.currentLevelNumber, 2);
  assert.equal(first.adventure.starsByLevel[1], 2);
  assert.equal(first.adventure.acornsByLevel[1], 1);
  assert.equal(first.experience - start.experience, 15);
  assert.equal(first.totalSessionsCompleted, start.totalSessionsCompleted + 1);

  const better = completeAdventureLevel(first, 1, { stars: 3, acorns: 2 }, undefined, 3000);
  assert.equal(better.adventure.starsByLevel[1], 3);
  assert.equal(better.adventure.acornsByLevel[1], 2);
  assert.equal(better.experience, first.experience, 'no double XP for replay');

  const worse = completeAdventureLevel(better, 1, { stars: 1, acorns: 0 }, undefined, 4000);
  assert.equal(worse.adventure.starsByLevel[1], 3);
  assert.equal(worse.adventure.acornsByLevel[1], 2);
  assert.equal(worse.experience, better.experience);

  const invalid = completeAdventureLevel(better, 99, { stars: 3, acorns: 2 });
  assert.equal(invalid, better);

  // Полное прохождение всех 40 полян.
  let all = createInitialLearnerState(1000);
  for (let n = 1; n <= 40; n++) {
    all = completeAdventureLevel(all, n, { stars: 3, acorns: 2 }, undefined, 5000 + n);
  }
  assert.equal(all.adventure.completedLevelNumbers.length, 40);
  assert.equal(all.adventure.currentLevelNumber, 40);
  const totals = getAdventureTotals(all.adventure);
  assert.deepEqual(totals, { completed: 40, totalLevels: 40, stars: 120, maxStars: 120 });
  assert.equal(all.experience - createInitialLearnerState(1000).experience, 15 * 40);

  // Демо-профиль и сидированное состояние получают adventure через инициализацию.
  const seeded = createSeededLearnerState(1000);
  assert.equal(seeded.adventure.currentLevelNumber, 1);
  // Прогресс букваря не затронут завершением поляны.
  const withPrimer = { ...start, primerCourse: { ...start.primerCourse, completedLessonNumbers: [1, 2], currentLessonNumber: 3 } };
  const after = completeAdventureLevel(withPrimer, 1, { stars: 3, acorns: 2 });
  assert.deepEqual(after.primerCourse.completedLessonNumbers, [1, 2]);
  assert.equal(after.primerCourse.currentLessonNumber, 3);
});

test('adventure audio: every prompt, option and feedback phrase across all 40 glades resolves to bundled clips', () => {
  const missing: string[] = [];
  for (const level of ADVENTURE_LEVELS) {
    for (const gate of level.gates) {
      const rounds =
        gate.kind === 'merge'
          ? [{ prompt: gate.prompt, promptAudioParts: undefined, options: [] }]
          : [gate, ...(gate.extraRounds ?? [])].map((round) => ({
              prompt: round.prompt ?? gate.prompt,
              promptAudioParts: round.promptAudioParts ?? gate.promptAudioParts,
              options: round.options,
            }));
      for (const round of rounds) {
        if (round.promptAudioParts && round.promptAudioParts.length > 0) {
          for (const part of round.promptAudioParts) {
            const path = getLocalSpeechClipPath(part.text, part.kind);
            if (!path || !fs.existsSync(`public${path}`)) {
              missing.push(`L${level.levelNumber} prompt part (${part.kind}): ${part.text}`);
            }
          }
        } else if (round.prompt) {
          const promptSeq = resolveAdventureSpeechSequence(round.prompt, 'prompt', (v, k) =>
            getLocalSpeechClipPath(v, k)
          );
          if (!promptSeq || promptSeq.length === 0) {
            missing.push(`L${level.levelNumber} prompt: ${round.prompt}`);
          } else {
            for (const path of promptSeq) {
              if (!fs.existsSync(`public${path}`)) missing.push(`L${level.levelNumber} missing file: ${path}`);
            }
          }
        }
        for (const option of round.options) {
          const optSeq = resolveAdventureSpeechSequence(option.audioText, 'option', (v, k) =>
            getLocalSpeechClipPath(v, k)
          );
          if (!optSeq || optSeq.length === 0) {
            missing.push(`L${level.levelNumber} opt: ${option.audioText}`);
          } else {
            for (const path of optSeq) {
              if (!fs.existsSync(`public${path}`)) missing.push(`L${level.levelNumber} missing file: ${path}`);
            }
          }
        }
      }
    }
  }
  for (const fb of ['Попробуй ещё раз.', 'Молодец!']) {
    const path = getLocalSpeechClipPath(fb, 'sentence');
    if (!path || !fs.existsSync(`public${path}`)) missing.push(`feedback: ${fb}`);
  }
  assert.deepEqual(missing, [], `missing local adventure audio: ${missing.join(', ')}`);
});

test('letter intros: every glade has a child-friendly intro, and all 33 letters are covered', () => {
  const letters = new Set<string>();
  for (let levelNumber = 1; levelNumber <= 40; levelNumber++) {
    const intro = getLetterIntro(levelNumber);
    assert.equal(intro.levelNumber, levelNumber);
    assert.ok(intro.title.trim().length > 2, `level ${levelNumber} intro title`);
    assert.ok(intro.soundHint.trim().length > 10, `level ${levelNumber} sound hint`);
    assert.ok(intro.fact.trim().length > 10, `level ${levelNumber} fact`);
    assert.ok(intro.spokenText.trim().length > 20, `level ${levelNumber} spoken intro`);
    assert.doesNotMatch(
      intro.spokenText,
      /Например,\s*«/i,
      `level ${levelNumber} intro voice must not end with awkward «Например, слово»`
    );
    const introClip = getLocalSpeechClipPath(intro.spokenText, 'sentence');
    assert.ok(introClip, `level ${levelNumber} intro clip resolves`);
    assert.ok(introClip && fs.existsSync(`public${introClip}`), `level ${levelNumber} intro clip exists`);
    const lesson = getPrimerLesson(levelNumber)!;
    if (lesson.targetLetter) {
      assert.equal(intro.kind, 'letter');
      assert.equal(intro.letter, lesson.targetLetter);
      assert.ok(intro.letterKind, `level ${levelNumber} letter kind`);
      assert.ok(intro.exampleWord, `level ${levelNumber} example word`);
      if (intro.letterKind === 'sign') {
        assert.equal(intro.soundCue, null);
      } else {
        assert.ok(intro.soundCue, `level ${levelNumber} sound cue`);
      }
      letters.add(lesson.targetLetter);
    } else if (levelNumber === 1) {
      assert.fail('level 1 intro should be letter А now');
    } else {
      assert.equal(intro.kind, 'review');
      assert.ok(intro.reviewLetters.length > 0, `review level ${levelNumber} shows letters`);
    }
  }
  assert.equal(letters.size, 33, 'all 33 letters have intro cards');
});

test('glade missions: every glade says why we go and what waits at the end, with a local clip', () => {
  for (let levelNumber = 1; levelNumber <= 40; levelNumber++) {
    const mission = getGladeMission(levelNumber);
    assert.ok(mission.mission.trim().length > 15, `level ${levelNumber} mission`);
    assert.ok(mission.reward.trim().length > 15, `level ${levelNumber} reward`);
    assert.ok(mission.storyBeat.trim().length > 15, `level ${levelNumber} story beat`);
    assert.ok(mission.spokenText.includes('Зачем идём'), `level ${levelNumber} spoken mission`);
    assert.ok(!/[\p{Extended_Pictographic}]/u.test(mission.spokenText), `level ${levelNumber} spoken mission has no emoji`);
    const path = getLocalSpeechClipPath(mission.spokenText, 'sentence');
    assert.ok(path, `level ${levelNumber} mission clip resolves`);
    assert.ok(path && fs.existsSync(`public${path}`), `level ${levelNumber} mission clip exists`);
  }
});

test('adventure story about talismans has bundled local clips for intro, chapters and rewards', () => {
  const texts = [
    getAdventureStoryIntroText(),
    ...ADVENTURE_CHAPTERS.flatMap((chapter) => [
      getAdventureChapterStoryText(chapter.id),
      getAdventureChapterCompleteText(chapter.id),
    ]),
  ];
  for (const text of texts) {
    const path = getLocalSpeechClipPath(text, 'sentence');
    assert.ok(path, `story clip resolves for "${text.slice(0, 40)}…"`);
    assert.ok(path && fs.existsSync(`public${path}`), `story clip exists for "${text.slice(0, 40)}…"`);
  }
});

test('praise rotation: playful phrases cycle without repeats and have bundled clips', () => {
  resetPraiseRotationForTests();
  const heard: string[] = [];
  for (let i = 0; i < PRAISE_PHRASES.length; i++) {
    const phrase = nextPraisePhrase();
    if (i > 0) assert.notEqual(phrase, heard[i - 1], 'praise does not repeat consecutively');
    heard.push(phrase);
  }
  assert.deepEqual([...heard].sort(), [...PRAISE_PHRASES].sort(), 'all praise phrases are used');
  assert.equal(nextPraisePhrase(), PRAISE_PHRASES[0], 'rotation wraps to the start');
  for (const phrase of PRAISE_PHRASES) {
    const path = getLocalSpeechClipPath(phrase, 'sentence');
    assert.ok(path, `local praise clip resolves for "${phrase}"`);
    assert.ok(path && fs.existsSync(`public${path}`), `local praise clip exists for "${phrase}"`);
  }
});

test('adventure badges: unlock thresholds and capped counters', () => {
  const none = getAdventureBadges({ completedLevelNumbers: [], acornsByLevel: {} });
  assert.equal(none.length, 4);
  assert.ok(none.every((b) => !b.unlocked && b.current === 0));

  const mid = getAdventureBadges({
    completedLevelNumbers: [1, 2, 3, 4],
    acornsByLevel: { 1: 2, 2: 3, 3: 3, 4: 3 },
  });
  const byId = Object.fromEntries(mid.map((b) => [b.id, b]));
  assert.equal(byId.first_glade.unlocked, true);
  assert.equal(byId.forest_explorer.unlocked, true);
  assert.equal(byId.acorn_collector.unlocked, true);
  assert.equal(byId.acorn_collector.current, 10, 'capped at target 10');
  assert.equal(byId.trail_hero.unlocked, false);
  assert.equal(byId.trail_hero.current, 4);

  const chapters1to5 = getAdventureBadges({
    completedLevelNumbers: Array.from({ length: 36 }, (_, i) => i + 1),
    acornsByLevel: Object.fromEntries(Array.from({ length: 36 }, (_, i) => [i + 1, i === 0 ? 2 : 3])),
  });
  const heroMid = Object.fromEntries(chapters1to5.map((b) => [b.id, b])).trail_hero;
  assert.equal(heroMid.unlocked, false);
  assert.ok(heroMid.description.includes('40 полян'), `grammatical description: ${heroMid.description}`);

  const all = getAdventureBadges({
    completedLevelNumbers: Array.from({ length: 40 }, (_, i) => i + 1),
    acornsByLevel: Object.fromEntries(Array.from({ length: 40 }, (_, i) => [i + 1, i === 0 ? 2 : 3])),
  });
  assert.ok(all.every((b) => b.unlocked));
});

test('adventure story: all 6 chapters define missions, rewards, full tales, and exact final glades', () => {
  assert.equal(ADVENTURE_CHAPTERS.length, 6);
  assert.ok(ADVENTURE_STORY_INTRO.paragraphs.length >= 2);
  assert.ok(ADVENTURE_STORY_INTRO.spokenText.length > 60);
  const fullText = getAdventureStoryFullText();
  const finals = new Set([8, 15, 22, 29, 36, 40]);
  for (const ch of ADVENTURE_CHAPTERS) {
    assert.ok(ch.storyGoal.trim().length > 10, `chapter ${ch.id} storyGoal`);
    assert.ok(ch.storyRewardTitle.trim().length > 3, `chapter ${ch.id} storyRewardTitle`);
    assert.ok(ch.storyRewardEmoji.trim().length > 0, `chapter ${ch.id} storyRewardEmoji`);
    assert.ok(ch.storyParagraph.trim().length > 40, `chapter ${ch.id} storyParagraph`);
    assert.ok(ch.storyCompleteText.trim().length > 12, `chapter ${ch.id} storyCompleteText`);
    assert.ok(fullText.includes(ch.storyRewardTitle), `full text includes ${ch.storyRewardTitle}`);
  }
  for (let level = 1; level <= ADVENTURE_LEVEL_COUNT; level++) {
    const ch = getChapterForLevel(level);
    assert.ok(ch.levelNumbers.includes(level), `level ${level} belongs to chapter ${ch.id}`);
    assert.equal(isChapterFinalLevel(level), finals.has(level), `final flag for level ${level}`);
  }
});

test('owlMotion: Umka scouts ahead independently, glides smoothly, faces Tisha when speaking, and celebrates at finish', () => {
  const layout = createAdventureLevelLayout(2);
  const sim = createAdventureSim(layout);
  const owl = createOwlFlightState(layout);

  // Старт: Умка впереди Тиши, а не приклеена за его спиной.
  assert.ok(owl.x > sim.player.x + 2, `owl starts ahead (${owl.x} vs ${sim.player.x})`);
  const scoutTarget = computeOwlTarget(layout, sim, 0.5, false, false);
  assert.equal(scoutTarget.mode, 'scout');
  assert.ok(scoutTarget.x > sim.player.x + 2.5, 'scout target leads ahead of Tisha');
  assert.ok(scoutTarget.x <= layout.glades[0].barrierX - 1.8, 'scout target does not fly past closed gate');

  // Плавный шаг без телепортации.
  const prevX = owl.x;
  stepOwlFlight(owl, scoutTarget, 1 / 60, false);
  assert.ok(Math.abs(owl.x - prevX) < 0.25, 'owl moves smoothly per frame');

  // Доходим до закрытых ворот 1: Умка зависает у ворот и смотрит на Тишу, когда говорит.
  stepN(sim, layout, right, 60 * 12);
  assert.equal(sim.activeGateIndex, 0);
  const speakTarget = computeOwlTarget(layout, sim, 1.2, true, false);
  assert.equal(speakTarget.mode, 'speak');
  const expectedFacing = sim.player.x < speakTarget.x - 0.15 ? -1 : 1;
  assert.equal(speakTarget.facing, expectedFacing, 'owl faces Tisha when speaking at gate');
  const gateTarget = computeOwlTarget(layout, sim, 1.2, false, false);
  assert.equal(gateTarget.mode, 'gate');
  assert.equal(gateTarget.facing, expectedFacing);

  // После нескольких секунд полёта Умка действительно долетает до цели у ворот.
  for (let i = 0; i < 240; i++) {
    stepOwlFlight(owl, speakTarget, 1 / 60, false);
  }
  assert.ok(Math.abs(owl.x - speakTarget.x) < 0.35, 'owl settles near gate target');
  assert.equal(owl.mode, 'speak');

  // На финише Умка кружит над аркой в режиме celebrate.
  sim.finished = true;
  const finishTarget = computeOwlTarget(layout, sim, 2.0, false, false);
  assert.equal(finishTarget.mode, 'celebrate');
  assert.ok(Math.abs(finishTarget.x - layout.finishX) <= 1.5, 'owl celebrates near finish arch');
});


test('adventure view metrics: landscape phones zoom in while keeping the ground line visible', () => {
  const desktop = getAdventureViewMetrics(1280, 720);
  assert.ok(Math.abs(desktop.scale - 720 / 12.6) < 1e-6);
  assert.ok(Math.abs(desktop.centerY - ADVENTURE_VIEW_CENTER_Y) < 1e-6);

  for (const [width, height] of [
    [844, 390],
    [844, 320],
    [667, 375],
    [568, 320],
  ] as const) {
    const phone = getAdventureViewMetrics(width, height);
    assert.ok(Math.abs(phone.scale - height / ADVENTURE_COMPACT_VIEW_HEIGHT) < 1e-6);
    const unzoomedScale = height / 12.6;
    assert.ok(phone.scale > unzoomedScale * 1.35, `${width}x${height} should zoom in`);
    assert.ok(phone.viewW >= 14, `${width}x${height} keeps enough horizontal view (${phone.viewW})`);
    const bottomWorldY = phone.centerY - phone.h / 2 / phone.scale;
    assert.ok(Math.abs(bottomWorldY - -0.2) < 1e-6, 'ground/bottom world edge stays anchored');
    const bottomPoint = screenToAdventureWorld(phone, 10, width / 2, height);
    assert.ok(Math.abs(bottomPoint.y - -0.2) < 1e-6, 'tap mapping uses the same center');
  }

  // На широком экране с большой высотой остаётся обзор 12.6, без лишнего приближения.
  const tablet = getAdventureViewMetrics(1024, 600);
  assert.ok(Math.abs(tablet.scale - 600 / 12.6) < 1e-6);
});
