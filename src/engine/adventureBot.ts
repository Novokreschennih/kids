import { getCorrectOption } from './adventure';
import {
  ADVENTURE_SIM,
  ADVENTURE_STEP,
  answerAdventureGate,
  createAdventureRun,
  drainAdventureEvents,
  getActiveGate,
  isSolidAtWorld,
  stepAdventureSim,
  type AdventureInput,
  type AdventureLevelLayout,
  type AdventureSimState,
} from './adventureSim';

export interface AdventureBotResult {
  layout: AdventureLevelLayout;
  sim: AdventureSimState;
  finished: boolean;
  time: number;
  mistakes: number;
  acorns: number;
  totalAcorns: number;
  respawns: number;
  answeredGates: number;
  steps: number;
}

/**
 * Автопилот для проверки проходимости полян: идёт вправо, прыгает через ямки
 * и пеньки, в воротах знаний выбирает правильные ответы, а на мосту-слиянии
 * шагает по буквам в нужном порядке. Использует только настоящие шаги
 * симуляции и публичные действия игрока.
 */
export function runAdventureBot(levelNumber: number, maxSeconds = 120): AdventureBotResult {
  const { layout, sim } = createAdventureRun(levelNumber);
  const S = ADVENTURE_SIM;
  const maxSteps = Math.ceil(maxSeconds / ADVENTURE_STEP);
  let steps = 0;
  let holdingJump = false;
  let jumpStarted = false;
  let answeredGates = 0;

  while (!sim.finished && steps < maxSteps) {
    const p = sim.player;
    const input: AdventureInput = { left: false, right: false, jumpHeld: false, jumpPressed: false };
    const active = getActiveGate(layout, sim);
    let choseCard = false;

    if (active) {
      if (active.gate.kind === 'choice') {
        const correct = getCorrectOption(active.gate);
        const res = answerAdventureGate(sim, layout, sim.activeGateIndex, correct.id);
        if (res.solved) answeredGates += 1;
        choseCard = true;
      } else {
        const parts = active.glade.mergePartX;
        if (parts) {
          const targetX = active.state.mergeStep === 0 ? parts[0] : parts[1];
          const dx = targetX - p.x;
          if (dx > 0.08) input.right = true;
          else if (dx < -0.08) input.left = true;
        }
      }
    } else {
      input.right = true;
      if (p.grounded && !holdingJump) {
        const half = S.bodyW / 2;
        const aheadX = Math.floor(p.x + half + 0.24) + 0.5;
        const obstacle =
          isSolidAtWorld(layout, aheadX, p.y + 0.3) ||
          isSolidAtWorld(layout, aheadX, p.y + 0.85);
        const gapX = Math.floor(p.x + half + 0.55) + 0.5;
        const gap = p.y <= layout.groundTop + 0.1 && !isSolidAtWorld(layout, gapX, p.y - 0.45);
        // Не перепрыгиваем гриб-батут, если дальше на мостике есть несобранный жёлудь.
        const nearMushroom = layout.mushrooms.some(
          (mush) => mush.x > p.x - 0.2 && mush.x < p.x + 1.8 && Math.abs(p.y - mush.y) < 0.4
        );
        if ((obstacle || gap) && !nearMushroom) {
          input.jumpPressed = true;
          holdingJump = true;
          jumpStarted = false;
        }
      }
    }

    if (holdingJump) input.jumpHeld = true;
    stepAdventureSim(sim, layout, input);
    drainAdventureEvents(sim);
    steps += 1;
    if (choseCard) continue;

    if (holdingJump) {
      const q = sim.player;
      if (q.vy > 3) jumpStarted = true;
      if (jumpStarted && (q.vy <= 0.4 || q.grounded)) {
        holdingJump = false;
        jumpStarted = false;
      }
    }
  }

  return {
    layout,
    sim,
    finished: sim.finished,
    time: sim.time,
    mistakes: sim.mistakes,
    acorns: sim.acornsCollected,
    totalAcorns: layout.totalAcorns,
    respawns: sim.respawns,
    answeredGates,
    steps,
  };
}
