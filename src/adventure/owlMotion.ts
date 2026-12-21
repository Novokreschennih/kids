import { ADVENTURE_SIM, type AdventureLevelLayout, type AdventureSimState } from '../engine/adventureSim';

export type OwlFlightMode = 'scout' | 'gate' | 'speak' | 'celebrate';

export interface OwlFlightState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  tilt: number;
  mode: OwlFlightMode;
}

export interface OwlFlightTarget {
  x: number;
  y: number;
  facing: 1 | -1;
  mode: OwlFlightMode;
}

export function createOwlFlightState(layout: AdventureLevelLayout): OwlFlightState {
  return {
    x: layout.startX + 3.0,
    y: ADVENTURE_SIM.groundTop + 3.45,
    vx: 0,
    vy: 0,
    facing: 1,
    tilt: 0,
    mode: 'scout',
  };
}

/**
 * Вычисляет независимую цель полёта совёнка Умки:
 * - На свободном беге она вылетает вперёд, разведывает тропу, задерживается у жёлудя или ворот.
 * - У закрытых ворот зависает выше таблички и поворачивается к Тише, будто задаёт ему вопрос.
 * - Во время озвучивания держит режим `speak` с мягким парением.
 * - После финиша радостно кружит над аркой.
 */
export function computeOwlTarget(
  layout: AdventureLevelLayout,
  sim: AdventureSimState,
  time: number,
  speaking: boolean,
  quiet: boolean
): OwlFlightTarget {
  const p = sim.player;
  const bob = quiet ? 0 : Math.sin(time * 2.1) * 0.32;
  const sway = quiet ? 0 : Math.sin(time * 1.15) * 0.55;

  if (sim.finished) {
    const orbitX = quiet ? 0 : Math.sin(time * 2.0) * 1.35;
    const orbitY = quiet ? 0 : Math.sin(time * 3.8) * 0.3;
    const tx = layout.finishX + orbitX;
    const ty = ADVENTURE_SIM.groundTop + 4.15 + orbitY;
    const facing: 1 | -1 = Math.abs(orbitX) > 0.15
      ? (Math.cos(time * 2.0) >= 0 ? 1 : -1)
      : (p.x <= tx ? -1 : 1);
    return { x: tx, y: ty, facing, mode: 'celebrate' };
  }

  const active = sim.activeGateIndex;
  if (active >= 0) {
    const glade = layout.glades[active];
    const gate = layout.spec.gates[active];
    const isMerge = gate?.kind === 'merge';
    // У ворот выбора зависаем повыше и чуть впереди барьера, чтобы не закрывать карточки
    // и чётко смотреться на лисёнка Тишу, когда Умка спрашивает задание.
    const tx = isMerge
      ? glade.barrierX - 2.15 + (quiet ? 0 : Math.sin(time * 1.4) * 0.35)
      : glade.barrierX - 2.05 + (quiet ? 0 : Math.sin(time * 1.3) * 0.25);
    const ty = isMerge
      ? ADVENTURE_SIM.groundTop + 4.0 + bob * 0.65
      : ADVENTURE_SIM.groundTop + 4.65 + bob * 0.55;
    const facing: 1 | -1 = p.x < tx - 0.15 ? -1 : p.x > tx + 0.15 ? 1 : -1;
    return { x: tx, y: ty, facing, mode: speaking ? 'speak' : 'gate' };
  }

  // Свободный полёт: ищем ближайшие закрытые ворота впереди, чтобы Умка прилетела туда первой.
  let nextBarrierX: number | null = null;
  for (let i = 0; i < layout.glades.length; i++) {
    if (sim.gates[i]?.status !== 'solved') {
      nextBarrierX = layout.glades[i].barrierX;
      break;
    }
  }

  const scoutLead = p.facing === 1 ? 4.85 : -3.4;
  let desiredX = p.x + scoutLead + sway;
  let desiredY = ADVENTURE_SIM.groundTop + 3.55 + bob + (quiet ? 0 : Math.cos(time * 1.35) * 0.24);

  // Если рядом впереди есть несобранный жёлудь — Умка мягко подлетает ближе к нему, подсказывая путь.
  let closestAcornDist = 4.2;
  for (const acorn of layout.acorns) {
    if (sim.acorns[acorn.id]) continue;
    const dx = acorn.x - p.x;
    if (dx > 1.2 && dx < 7.2) {
      const dist = Math.abs(dx - 3.6);
      if (dist < closestAcornDist) {
        closestAcornDist = dist;
        desiredX = acorn.x + (quiet ? 0 : Math.sin(time * 1.8) * 0.35);
        desiredY = Math.max(ADVENTURE_SIM.groundTop + 2.7, acorn.y + 1.45) + bob * 0.6;
      }
    }
  }

  // Не улетаем дальше ближайших закрытых ворот или финишной арки.
  const rightCap = nextBarrierX !== null ? nextBarrierX - 1.9 : layout.finishX + 0.4;
  const maxOnScreenAhead = p.x + 6.4;
  const minBound = Math.max(1.2, p.x - 5.2);
  const clampedX = Math.max(minBound, Math.min(desiredX, rightCap, maxOnScreenAhead));

  // Когда Умка уже ждёт впереди у ворот, она оборачивается к Тише и манит вперёд.
  const waitingAtGate = nextBarrierX !== null && Math.abs(clampedX - (nextBarrierX - 1.9)) < 0.75 && p.x < clampedX - 1.1;
  const facing: 1 | -1 = waitingAtGate
    ? -1
    : speaking
      ? (p.x <= clampedX ? -1 : 1)
      : p.facing;

  return {
    x: clampedX,
    y: Math.max(ADVENTURE_SIM.groundTop + 2.35, Math.min(6.4, desiredY)),
    facing,
    mode: speaking ? 'speak' : 'scout',
  };
}

/**
 * Плавный шаг полёта Умки без рывков и телепортаций.
 */
export function stepOwlFlight(
  state: OwlFlightState,
  target: OwlFlightTarget,
  dt: number,
  quiet: boolean
): void {
  const clampedDt = Math.max(0, Math.min(0.05, dt));
  if (clampedDt === 0) return;

  const dx = target.x - state.x;
  const dy = target.y - state.y;
  const dist = Math.hypot(dx, dy);

  const response = target.mode === 'gate' || target.mode === 'speak' ? 3.8 : 2.9;
  const maxSpeed = target.mode === 'scout' ? 8.2 : 6.2;

  let desiredVx = dx * response;
  let desiredVy = dy * response;
  const speed = Math.hypot(desiredVx, desiredVy);
  if (speed > maxSpeed && speed > 0) {
    const scale = maxSpeed / speed;
    desiredVx *= scale;
    desiredVy *= scale;
  }

  const blend = 1 - Math.exp(-clampedDt * (quiet ? 9 : 6.5));
  state.vx += (desiredVx - state.vx) * blend;
  state.vy += (desiredVy - state.vy) * blend;

  state.x += state.vx * clampedDt;
  state.y += state.vy * clampedDt;

  // Поворачиваемся по направлению движения, если далеко летим вперёд, иначе смотрим по цели.
  if (dist > 1.4 && Math.abs(state.vx) > 1.2) {
    state.facing = state.vx >= 0 ? 1 : -1;
  } else {
    state.facing = target.facing;
  }

  const targetTilt = quiet ? 0 : Math.max(-0.26, Math.min(0.26, state.vx * 0.036));
  state.tilt += (targetTilt - state.tilt) * Math.min(1, clampedDt * 8);
  state.mode = target.mode;
}
