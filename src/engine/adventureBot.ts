import { getAdventureGateRoundCorrectOption } from './adventure';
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

  while (!sim.finished && steps < maxSteps) {
    const p = sim.player;
    const input: AdventureInput = { left: false, right: false, jumpHeld: false, jumpPressed: false };
    const active = getActiveGate(layout, sim);
    let choseCard = false;

    if (active) {
      if (active.gate.kind === 'choice') {
        const correct = getAdventureGateRoundCorrectOption(active.gate, active.state.roundIndex);
        answerAdventureGate(sim, layout, sim.activeGateIndex, correct.id);
        choseCard = true;
      } else if (active.gate.kind === 'bubble' || active.gate.kind === 'dweller') {
        // Мировые ворота пилота: подходим к верному ответу и намеренно прыгаем в него.
        const correct = getAdventureGateRoundCorrectOption(active.gate, active.state.roundIndex);
        const pos = active.glade.worldPickPositions?.[correct.id];
        if (pos) {
          const brake = p.grounded ? S.groundBrake : S.airBrake;
          const stopDist = p.grounded ? (p.vx * Math.abs(p.vx)) / (2 * brake) : 0;
          const err = pos.x - (p.x + stopDist);
          if (err > 0.05) input.right = true;
          else if (err < -0.05) input.left = true;
          const near = Math.abs(pos.x - p.x) <= 0.1;
          if (
            near &&
            p.grounded &&
            Math.abs(p.vx) <= 0.6 &&
            !holdingJump
          ) {
            input.jumpPressed = true;
            holdingJump = true;
            jumpStarted = false;
          }
        }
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
        // Ветки дерева и парящие острова: запрыгиваем на следующую площадку выше.
        const halfW = S.bodyW / 2;
        const wantsPlatform = layout.platforms.some((plat) => {
          if (plat.style !== 'branch' && plat.style !== 'island') return false;
          const dy = plat.y - p.y;
          if (dy < 0.35 || dy > 1.9) return false;
          const edgeAhead = plat.x0 - (p.x + halfW);
          return edgeAhead > -0.55 && edgeAhead <= 1.25;
        });
        if ((obstacle || gap || wantsPlatform) && !nearMushroom) {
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
    answeredGates: sim.gates.filter(
      (gate, index) => layout.spec.gates[index].kind !== 'merge' && gate.status === 'solved'
    ).length,
    steps,
  };
}
