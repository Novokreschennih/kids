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
  getAdventureLevel,
  getAdventureStoryFullText,
  getChapterForLevel,
  getCorrectOption,
  highestUnlockedAdventureLevel,
  isAdventureLevelUnlocked,
  isChapterFinalLevel,
  listAdventureMissingLetters,
  listAdventureReadingLabels,
  resolveAdventureSpeechSequence,
} from './adventure';
import { computeOwlTarget, createOwlFlightState, stepOwlFlight } from '../adventure/owlMotion';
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
  stepAdventureSim,
  tapAdventureMergePart,
  type AdventureInput,
  type AdventureSimState,
} from './adventureSim';
import { runAdventureBot } from './adventureBot';
import {
  completeAdventureLevel,
  createInitialLearnerState,
  createSeededLearnerState,
  getAdventureTotals,
  normalizeLearnerStateForToday,
  type LearnerState,
} from './mastery';
import { buildPilotLessonContent, extractRussianLetters } from './primerCourse';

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

test('adventure content: 40 levels across 6 chapters with 3–4 gates and one correct option each', () => {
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
    assert.equal(level!.gates.length, n === 1 ? 3 : 4, `level ${n} gate count`);
    const ids = new Set(level!.gates.map((gate) => gate.id));
    assert.equal(ids.size, level!.gates.length, 'gate ids are unique');
    for (const gate of level!.gates) {
      assert.ok(gate.prompt.length > 3);
      if (gate.kind === 'choice') {
        assert.ok(gate.options.length >= 3 && gate.options.length <= 4, `gate ${gate.id} option count`);
        assert.equal(gate.options.filter((option) => option.correct).length, 1, `gate ${gate.id} one correct`);
        const optionIds = new Set(gate.options.map((option) => option.id));
        assert.equal(optionIds.size, gate.options.length);
        for (const option of gate.options) {
          assert.ok(option.label.trim().length > 0);
          assert.ok(option.audioText.trim().length > 0);
          if (gate.optionStyle === 'picture') assert.ok(option.emoji, `picture option ${option.id} has emoji`);
        }
      } else {
        assert.equal(gate.kind, 'merge');
        assert.equal(gate.parts.length, 2);
        assert.equal(gate.result.length, 2);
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
  const level8 = getAdventureLevel(8)!;
  const merge = level8.gates.find((gate) => gate.kind === 'merge');
  assert.ok(merge && merge.kind === 'merge');
  assert.deepEqual(merge!.parts, ['М', 'А']);
  assert.equal(merge!.result, 'МА');
  const level1 = getAdventureLevel(1)!;
  assert.equal(level1.letter, null);
  assert.ok(level1.gates.every((gate) => gate.kind === 'choice' && gate.optionStyle === 'picture'));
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
  const labels8 = listAdventureReadingLabels(getAdventureLevel(8)!);
  assert.ok(labels8.includes('МАМА'));
  assert.ok(listAdventureReadingLabels(getAdventureLevel(4)!).includes('АУ'));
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

test('adventure layout: glades, bonus acorns, platforms, mushrooms, bridges and gentle gaps', () => {
  for (let n = 1; n <= 40; n++) {
    const layout = createAdventureLevelLayout(n);
    const gates = layout.spec.gates;
    const expectedAcorns = n === 1 ? 2 : 3;
    assert.equal(layout.glades.length, gates.length);
    assert.equal(layout.totalAcorns, expectedAcorns, `level ${n}: totalAcorns`);
    assert.equal(layout.acorns.length, expectedAcorns, `level ${n}: acorn count`);
    assert.equal(layout.platforms.length, n === 1 ? 0 : 1, `level ${n}: platform count`);
    assert.ok(layout.mushrooms.length >= 1, `level ${n}: has bouncy mushroom`);
    assert.equal(layout.bridges.length, gates.length - 1, `level ${n}: bridge cues`);
    assert.ok(layout.cols > 55);
    assert.equal(layout.rows, ADVENTURE_SIM.rows);
    const groundRow = layout.rows - layout.groundTop; // первый ряд земли
    // Под стартом, чекпоинтами и финишем есть земля.
    for (const x of [layout.startX, layout.finishX - 1, ...layout.glades.map((g) => g.x0 + 0.6)]) {
      const col = Math.floor(x);
      assert.equal(layout.tiles[groundRow][col], '#', `level ${n}: ground under x=${x}`);
    }
    // Ямки не шире двух тайлов.
    const gapRun: number[] = [];
    let run = 0;
    for (let c = 0; c < layout.cols; c++) {
      if (layout.tiles[groundRow][c] === '.') run += 1;
      else if (run > 0) {
        gapRun.push(run);
        run = 0;
      }
    }
    assert.equal(gapRun.length, gates.length - 1, `level ${n}: one gap per trail stretch`);
    assert.ok(gapRun.every((width) => width >= 1 && width <= 2), `level ${n}: gap widths ${gapRun.join(',')}`);
    // Пеньки есть со второго уровня на 1-м и 3-м пролётах (на 2-м — гриб-батут и мостик).
    const blockRow = layout.rows - (layout.groundTop + 1);
    const blocks = layout.tiles[blockRow].split('').filter((ch) => ch === '#').length;
    assert.equal(blocks, n === 1 ? 0 : 2, `level ${n}: stump count`);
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

test('adventure art & bounce: level 1 picture options include iconKey and mushrooms trigger bounce event', () => {
  const level1 = getAdventureLevel(1)!;
  const pictureOptions = level1.gates.flatMap((g) => (g.kind === 'choice' && g.optionStyle === 'picture' ? g.options : []));
  assert.ok(pictureOptions.some((opt) => Boolean(opt.iconKey)), 'at least one level 1 picture option has iconKey');

  const layout = createAdventureLevelLayout(2);
  const mush = layout.mushrooms[0];
  assert.ok(mush, 'level 2 has a mushroom');
  const sim = createAdventureSim(layout);
  // Проходим ворота 0, чтобы игрок не был заморожен при тесте гриба после них.
  sim.gates[0].status = 'solved';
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
  const layout = createAdventureLevelLayout(2);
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

  // Правильный вариант открывает ворота и снимает ограничение.
  const okRes = answerAdventureGate(sim, layout, 0, correct.id);
  assert.deepEqual(okRes, { correct: true, solved: true });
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
  const layout = createAdventureLevelLayout(1);
  const sim = createAdventureSim(layout);
  const glade0 = layout.glades[0];
  stepN(sim, layout, right, 60 * 6); // доходим до ворот и останавливаемся
  const gate = layout.spec.gates[0];
  assert.equal(gate.kind, 'choice');
  if (gate.kind !== 'choice') return;
  answerAdventureGate(sim, layout, 0, getCorrectOption(gate).id);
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

test('adventure merge gate: letters must be stepped in order, taps work too', () => {
  const layout = createAdventureLevelLayout(8);
  const sim = createAdventureSim(layout);
  const mergeGateIndex = layout.spec.gates.findIndex((gate) => gate.kind === 'merge');
  assert.equal(mergeGateIndex, 2);
  const glade = layout.glades[mergeGateIndex];
  const gate = layout.spec.gates[mergeGateIndex];
  assert.equal(gate.kind, 'merge');
  if (gate.kind !== 'merge') return;
  const parts = glade.mergePartX!;

  // Проходим предыдущие поляны по-настоящему: входим, отвечаем, идём дальше.
  for (let i = 0; i < mergeGateIndex; i++) {
    sim.player.x = layout.glades[i].x0 + 0.5;
    sim.player.y = layout.groundTop;
    sim.player.vx = 0;
    sim.player.vy = 0;
    sim.player.grounded = true;
    stepAdventureSim(sim, layout, idle);
    const g = layout.spec.gates[i];
    if (g.kind === 'choice') answerAdventureGate(sim, layout, i, getCorrectOption(g).id);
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
    const g = layout.spec.gates[i];
    if (g.kind === 'choice') answerAdventureGate(run2, layout, i, getCorrectOption(g).id);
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
    assert.equal(gate.kind, 'choice');
    if (gate.kind === 'choice') {
      const res = answerAdventureGate(fresh, layout, i, getCorrectOption(gate).id);
      assert.equal(res.solved, true);
    }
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
    const choiceGates = level.gates.filter((gate) => gate.kind === 'choice').length;
    assert.equal(result.answeredGates, choiceGates, `level ${n} answered every choice gate`);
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
      if (gate.kind === 'choice' && gate.promptAudioParts && gate.promptAudioParts.length > 0) {
        for (const part of gate.promptAudioParts) {
          const path = getLocalSpeechClipPath(part.text, part.kind);
          if (!path || !fs.existsSync(`public${path}`)) {
            missing.push(`L${level.levelNumber} prompt part (${part.kind}): ${part.text}`);
          }
        }
      } else {
        const promptSeq = resolveAdventureSpeechSequence(gate.prompt, 'prompt', (v, k) => getLocalSpeechClipPath(v, k));
        if (!promptSeq || promptSeq.length === 0) {
          missing.push(`L${level.levelNumber} prompt: ${gate.prompt}`);
        } else {
          for (const path of promptSeq) {
            if (!fs.existsSync(`public${path}`)) missing.push(`L${level.levelNumber} missing file: ${path}`);
          }
        }
      }
      if (gate.kind === 'choice') {
        for (const option of gate.options) {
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
  assert.equal(speakTarget.facing, -1, 'owl faces left toward Tisha when speaking at gate');
  const gateTarget = computeOwlTarget(layout, sim, 1.2, false, false);
  assert.equal(gateTarget.mode, 'gate');
  assert.equal(gateTarget.facing, -1);

  // После нескольких секунд полёта Умка действительно долетает до цели у ворот.
  for (let i = 0; i < 120; i++) {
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

