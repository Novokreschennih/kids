import {
  ADVENTURE_LEVEL_COUNT,
  getAdventureLevel,
  type AdventureGate,
  type AdventureLevelSpec,
} from './adventure';

/**
 * Детерминированная 2D-симуляция «Тропы Умки»: шаг 1/60, без DOM и случайности.
 * Рендер и звук только читают состояние, а тесты и автопилот играют теми же
 * шагами `stepAdventureSim`.
 */

export const ADVENTURE_STEP = 1 / 60;
/** Вертикальный обзор камеры в тайлах (используется рендером и тестами). */
export const ADVENTURE_VIEW_HEIGHT = 12.6;

export const ADVENTURE_SIM = {
  runSpeed: 5.4,
  groundAccel: 38,
  groundBrake: 34,
  airAccel: 22,
  airBrake: 6,
  gravity: -30,
  jumpSpeed: 11.2,
  jumpCutSpeed: 4.6,
  bounceSpeed: 12.6,
  maxFall: 18,
  coyote: 0.1,
  jumpBuffer: 0.12,
  bodyW: 0.72,
  bodyH: 1.02,
  fallLimit: -2.2,
  mergeZoneHalf: 0.62,
  acornRadiusX: 0.7,
  acornRadiusY: 0.78,
  mushroomRadiusX: 0.7,
  mushroomTopY: 0.78,
  barrierHeight: 4.3,
  rows: 13,
  groundTop: 2,
  gladeWidth: 13,
  stretchWidth: 10,
  finishWidth: 7.5,
  startX: 1.8,
  firstGladeX0: 4,
  mergePartOffsets: [4.4, 8.6] as [number, number],
} as const;

export interface AdventureGlade {
  index: number;
  x0: number;
  x1: number;
  barrierX: number;
  mergePartX?: [number, number];
}

export interface AdventureAcorn {
  id: string;
  x: number;
  y: number;
}

export interface AdventurePlatform {
  id: string;
  x0: number;
  x1: number;
  y: number;
}

export interface AdventureMushroom {
  id: string;
  x: number;
  /** Y основания гриба (обычно groundTop). */
  y: number;
}

export interface AdventureBridgeCue {
  id: string;
  /** Левый край ручья (колонка начала ямки). */
  gapCol: number;
  width: number;
}

export interface AdventureLevelLayout {
  spec: AdventureLevelSpec;
  levelNumber: number;
  cols: number;
  rows: number;
  tiles: string[];
  groundTop: number;
  startX: number;
  glades: AdventureGlade[];
  acorns: AdventureAcorn[];
  platforms: AdventurePlatform[];
  mushrooms: AdventureMushroom[];
  bridges: AdventureBridgeCue[];
  totalAcorns: number;
  finishX: number;
  finishStartX: number;
}

function tileRowForY(rows: number, y: number): number {
  return rows - 1 - Math.floor(y);
}

function setTile(grid: string[][], rows: number, x: number, y: number, ch: string): void {
  const col = Math.floor(x);
  const row = tileRowForY(rows, y);
  if (row >= 0 && row < rows && col >= 0 && col < grid[row].length) {
    grid[row][col] = ch;
  }
}

function removeGroundColumn(grid: string[][], rows: number, col: number): void {
  const topGroundRow = rows - ADVENTURE_SIM.groundTop;
  for (let r = topGroundRow; r < rows; r++) {
    if (grid[r] && col >= 0 && col < grid[r].length) grid[r][col] = '.';
  }
}

function buildLayout(levelNumber: number): AdventureLevelLayout {
  const spec = getAdventureLevel(levelNumber);
  if (!spec) throw new Error(`Unknown adventure level ${levelNumber}`);
  const S = ADVENTURE_SIM;
  const rows = S.rows;
  const gateCount = spec.gates.length;

  // Поляны идут подряд, между ними — отрезки тропы с ямками и пенёчками.
  const glades: AdventureGlade[] = [];
  let cursor: number = S.firstGladeX0;
  for (let i = 0; i < gateCount; i++) {
    const x0 = cursor;
    const x1 = x0 + S.gladeWidth;
    const glade: AdventureGlade = { index: i, x0, x1, barrierX: x1 - 0.75 };
    if (spec.gates[i].kind === 'merge') {
      glade.mergePartX = [x0 + S.mergePartOffsets[0], x0 + S.mergePartOffsets[1]];
    }
    glades.push(glade);
    cursor = x1;
    if (i < gateCount - 1) cursor += S.stretchWidth;
  }
  const finishStartX = cursor; // сразу после последней поляны
  const finishX = finishStartX + 4.2;
  const cols = Math.ceil(finishStartX + S.finishWidth);
  const grid: string[][] = Array.from({ length: rows }, () => Array<string>(cols).fill('.'));

  const topGroundRow = rows - S.groundTop; // 11 при rows=13
  for (let r = topGroundRow; r < rows; r++) {
    for (let c = 0; c < cols; c++) grid[r][c] = '#';
  }

  const acorns: AdventureAcorn[] = [];
  const platforms: AdventurePlatform[] = [];
  const mushrooms: AdventureMushroom[] = [];
  const bridges: AdventureBridgeCue[] = [];

  // Отрезки тропы между полянами: ручейки с мостиками/камнями, пеньки,
  // прыгучие грибы и верхние деревянные мостики с бонусными желудями.
  for (let s = 0; s < gateCount - 1; s++) {
    const stretchStart = glades[s].x1;
    const isWideGap =
      levelNumber >= 3 && ((s + levelNumber) % 2 === 1);
    const gapWidth = isWideGap ? 2 : 1;
    const gapStartCol = stretchStart + 2;
    for (let k = 0; k < gapWidth; k++) removeGroundColumn(grid, rows, gapStartCol + k);
    bridges.push({ id: `${levelNumber}_bridge_${s}`, gapCol: gapStartCol, width: gapWidth });

    if (s === 0) {
      // Первый жёлудь висит над первым ручейком — достаётся в прыжке.
      acorns.push({
        id: `${levelNumber}_acorn_gap`,
        x: gapStartCol + gapWidth / 2,
        y: S.groundTop + 2.25,
      });
      if (levelNumber >= 2) {
        const blockCol = gapStartCol + gapWidth + 2;
        setTile(grid, rows, blockCol, S.groundTop + 0.2, '#');
        // На чётных полянах добавим озорной гриб-батут после пенька.
        if (levelNumber % 2 === 0 && blockCol + 2.4 < stretchStart + S.stretchWidth - 0.6) {
          mushrooms.push({
            id: `${levelNumber}_mush_s0`,
            x: blockCol + 2.35,
            y: S.groundTop,
          });
        }
      } else {
        // На подготовительной поляне 1 — мягкое знакомство с грибом-батутом.
        mushrooms.push({
          id: `${levelNumber}_mush_intro`,
          x: stretchStart + 6.4,
          y: S.groundTop,
        });
      }
    }

    if (s === 1) {
      if (levelNumber === 1) {
        acorns.push({
          id: `${levelNumber}_acorn_trail`,
          x: gapStartCol + gapWidth + 2.6,
          y: S.groundTop + 0.6,
        });
      } else {
        // Гриб-батут подкидывает Тишу на верхний деревянный мостик с бонусным жёлудем!
        const mushX = gapStartCol + gapWidth + 1.6;
        const platX0 = mushX + 0.95;
        const platX1 = Math.min(stretchStart + S.stretchWidth - 0.85, platX0 + 2.7);
        const platY = S.groundTop + (levelNumber % 2 === 0 ? 2.2 : 2.45);
        mushrooms.push({
          id: `${levelNumber}_mush_s1`,
          x: mushX,
          y: S.groundTop,
        });
        platforms.push({
          id: `${levelNumber}_plat_s1`,
          x0: platX0,
          x1: platX1,
          y: platY,
        });
        acorns.push({
          id: `${levelNumber}_acorn_platform`,
          x: (platX0 + platX1) / 2,
          y: platY + 0.72,
        });
      }
    }

    if (s === 2) {
      const blockCol = gapStartCol + gapWidth + 2;
      setTile(grid, rows, blockCol, S.groundTop + 0.2, '#');
      acorns.push({
        id: `${levelNumber}_acorn_block`,
        x: blockCol + 0.5,
        y: S.groundTop + 1 + 0.6,
      });
    }
  }

  // На подготовительной поляне 1 добавим ещё один весёлый гриб у финишной арки.
  if (levelNumber === 1) {
    mushrooms.push({
      id: `${levelNumber}_mush_finish`,
      x: finishStartX + 1.5,
      y: S.groundTop,
    });
  }

  if (acorns.length < 2) {
    acorns.push({
      id: `${levelNumber}_acorn_finish`,
      x: finishStartX + 2.2,
      y: S.groundTop + 0.6,
    });
  }

  return {
    spec,
    levelNumber,
    cols,
    rows,
    tiles: grid.map((row) => row.join('')),
    groundTop: S.groundTop,
    startX: S.startX,
    glades,
    acorns,
    platforms,
    mushrooms,
    bridges,
    totalAcorns: acorns.length,
    finishX,
    finishStartX,
  };
}

const LAYOUT_CACHE = new Map<number, AdventureLevelLayout>();

export function createAdventureLevelLayout(levelNumber: number): AdventureLevelLayout {
  const cached = LAYOUT_CACHE.get(levelNumber);
  if (cached) return cached;
  const layout = buildLayout(levelNumber);
  LAYOUT_CACHE.set(levelNumber, layout);
  return layout;
}

export function isSolidTile(layout: AdventureLevelLayout, col: number, row: number): boolean {
  if (col < 0 || col >= layout.cols) return true;
  if (row < 0 || row >= layout.rows) return false;
  return layout.tiles[row][col] === '#';
}

/** Твёрдый ли тайл в точке мира (y — высота). */
export function isSolidAtWorld(layout: AdventureLevelLayout, x: number, y: number): boolean {
  return isSolidTile(layout, Math.floor(x), tileRowForY(layout.rows, y));
}

// ─────────────────────────── состояние ───────────────────────────

export interface AdventureInput {
  left: boolean;
  right: boolean;
  jumpHeld: boolean;
  jumpPressed: boolean;
}

export const IDLE_ADVENTURE_INPUT: AdventureInput = {
  left: false,
  right: false,
  jumpHeld: false,
  jumpPressed: false,
};

export interface AdventurePlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  grounded: boolean;
  facing: 1 | -1;
  coyote: number;
  jumpBuf: number;
  jumping: boolean;
  animT: number;
  landT: number;
}

export interface AdventureGateState {
  status: 'locked' | 'solved';
  armed: boolean;
  mergeStep: 0 | 1 | 2;
  wrongTries: number;
  shakeOptionId: string | null;
  shakeT: number;
  solvedAt: number;
  hintCooldown: number;
}

export type AdventureSimEventType =
  | 'jump'
  | 'bounce'
  | 'land'
  | 'acorn'
  | 'gateArm'
  | 'wrong'
  | 'correct'
  | 'open'
  | 'mergeStep'
  | 'mergeHint'
  | 'fall'
  | 'finish';

export interface AdventureSimEvent {
  type: AdventureSimEventType;
  gateIndex?: number;
  optionId?: string;
  step?: number;
  x?: number;
  y?: number;
}

export interface AdventureSimState {
  levelNumber: number;
  time: number;
  player: AdventurePlayerState;
  gates: AdventureGateState[];
  checkpointX: number;
  checkpointY: number;
  acorns: Record<string, boolean>;
  acornsCollected: number;
  /** Таймеры анимации сжатия-отскока для каждого гриба-батута. */
  mushrooms: Record<string, number>;
  mistakes: number;
  activeGateIndex: number;
  finished: boolean;
  finishedAt: number;
  respawns: number;
  events: AdventureSimEvent[];
  /** Растёт при изменениях, важных для интерфейса (карточки, шаги слияния, финиш). */
  uiVersion: number;
}

export interface AdventureGateAnswerResult {
  correct: boolean;
  solved: boolean;
}

export function createAdventureSim(layout: AdventureLevelLayout): AdventureSimState {
  return {
    levelNumber: layout.levelNumber,
    time: 0,
    player: {
      x: layout.startX,
      y: layout.groundTop,
      vx: 0,
      vy: 0,
      grounded: true,
      facing: 1,
      coyote: 0,
      jumpBuf: 0,
      jumping: false,
      animT: 0,
      landT: 0,
    },
    gates: layout.spec.gates.map(() => ({
      status: 'locked' as const,
      armed: false,
      mergeStep: 0 as const,
      wrongTries: 0,
      shakeOptionId: null,
      shakeT: 0,
      solvedAt: 0,
      hintCooldown: 0,
    })),
    checkpointX: layout.startX,
    checkpointY: layout.groundTop,
    acorns: {},
    acornsCollected: 0,
    mushrooms: {},
    mistakes: 0,
    activeGateIndex: -1,
    finished: false,
    finishedAt: 0,
    respawns: 0,
    events: [],
    uiVersion: 0,
  };
}

export function drainAdventureEvents(sim: AdventureSimState): AdventureSimEvent[] {
  const events = sim.events;
  sim.events = [];
  return events;
}

function emit(sim: AdventureSimState, event: AdventureSimEvent): void {
  sim.events.push(event);
}

function approach(value: number, target: number, delta: number): number {
  if (value < target) return Math.min(value + delta, target);
  return Math.max(value - delta, target);
}

function getGate(layout: AdventureLevelLayout, gateIndex: number): AdventureGate | null {
  return layout.spec.gates[gateIndex] ?? null;
}

// ─────────────────────────── шаг симуляции ───────────────────────────

export function stepAdventureSim(
  sim: AdventureSimState,
  layout: AdventureLevelLayout,
  input: AdventureInput = IDLE_ADVENTURE_INPUT,
  dt: number = ADVENTURE_STEP
): void {
  const p = sim.player;
  const S = ADVENTURE_SIM;
  p.animT += dt;

  if (sim.finished) {
    p.vx = approach(p.vx, 0, S.groundBrake * dt);
    return;
  }

  sim.time += dt;
  p.landT = Math.max(0, p.landT - dt);
  for (const key of Object.keys(sim.mushrooms)) {
    const next = sim.mushrooms[key] - dt;
    if (next <= 0) delete sim.mushrooms[key];
    else sim.mushrooms[key] = next;
  }
  for (const gate of sim.gates) {
    gate.shakeT = Math.max(0, gate.shakeT - dt);
    if (gate.shakeT <= 0) gate.shakeOptionId = null;
    gate.hintCooldown = Math.max(0, gate.hintCooldown - dt);
  }

  // Активная поляна знаний: первая нерешённая, в которую вошёл герой.
  let activeBefore = -1;
  for (let i = 0; i < sim.gates.length; i++) {
    if (sim.gates[i].status === 'locked') {
      if (p.x >= layout.glades[i].x0 + 0.35) activeBefore = i;
      break;
    }
  }
  let active = sim.activeGateIndex;
  if (activeBefore !== -1) {
    const gate = sim.gates[activeBefore];
    const glade = layout.glades[activeBefore];
    if (!gate.armed) {
      gate.armed = true;
      emit(sim, { type: 'gateArm', gateIndex: activeBefore });
      sim.uiVersion += 1;
      // Чекпоинт — начало поляны знаний: если упасть в ямку, вернёмся сюда.
      sim.checkpointX = glade.x0 + 0.6;
      sim.checkpointY = layout.groundTop;
    }
    active = activeBefore;
  } else {
    active = -1;
  }
  sim.activeGateIndex = active;

  const activeGateSpec: AdventureGate | null = active >= 0 ? getGate(layout, active) : null;
  const frozen =
    activeGateSpec !== null &&
    activeGateSpec.kind === 'choice' &&
    sim.gates[active]?.status === 'locked';

  // ── физика героя ──
  p.coyote = Math.max(0, p.coyote - dt);
  p.jumpBuf = Math.max(0, p.jumpBuf - dt);

  const ixRaw = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const ix = frozen ? 0 : ixRaw;
  if (!frozen && input.jumpPressed) p.jumpBuf = S.jumpBuffer;

  if (ix !== 0) {
    p.facing = ix > 0 ? 1 : -1;
    const accel = p.grounded ? S.groundAccel : S.airAccel;
    p.vx = approach(p.vx, ix * S.runSpeed, accel * dt);
  } else {
    const brake = p.grounded ? S.groundBrake : S.airBrake;
    p.vx = approach(p.vx, 0, brake * dt);
  }

  if (p.jumpBuf > 0 && (p.grounded || p.coyote > 0)) {
    p.vy = S.jumpSpeed;
    p.grounded = false;
    p.coyote = 0;
    p.jumpBuf = 0;
    p.jumping = true;
    emit(sim, { type: 'jump', x: p.x, y: p.y });
  }
  if (p.jumping && !input.jumpHeld && p.vy > S.jumpCutSpeed) p.vy = S.jumpCutSpeed;
  if (p.vy <= 0) p.jumping = false;
  p.vy = Math.max(p.vy + S.gravity * dt, -S.maxFall);

  // ── перемещение по тайлам ──
  const half = S.bodyW / 2;
  const wasGrounded = p.grounded;
  const prevVy = p.vy;

  // X
  if (p.vx !== 0) {
    let nx = p.x + p.vx * dt;
    const yLo = p.y + 0.02;
    const yHi = p.y + S.bodyH - 0.02;
    const rLo = tileRowForY(layout.rows, yHi);
    const rHi = tileRowForY(layout.rows, yLo);
    if (p.vx > 0) {
      const col = Math.floor(nx + half - 1e-4);
      for (let r = rLo; r <= rHi; r++) {
        if (isSolidTile(layout, col, r)) {
          nx = col - half;
          p.vx = 0;
          break;
        }
      }
    } else {
      const col = Math.floor(nx - half + 1e-4);
      for (let r = rLo; r <= rHi; r++) {
        if (isSolidTile(layout, col, r)) {
          nx = col + 1 + half;
          p.vx = 0;
          break;
        }
      }
    }
    p.x = nx;
  }

  // X: ворота знаний не пускают дальше, пока задание не решено.
  for (let i = 0; i < sim.gates.length; i++) {
    if (sim.gates[i].status !== 'locked') continue;
    const barrierX = layout.glades[i].barrierX;
    if (p.x > barrierX - half && p.y < layout.groundTop + S.barrierHeight) {
      p.x = barrierX - half;
      if (p.vx > 0) p.vx = 0;
    }
  }

  // Y
  const prevY = p.y;
  p.grounded = false;
  let ny = p.y + p.vy * dt;
  const c0 = Math.floor(p.x - half + 1e-4);
  const c1 = Math.floor(p.x + half - 1e-4);
  if (p.vy <= 0) {
    const r = tileRowForY(layout.rows, ny);
    for (let c = c0; c <= c1; c++) {
      if (isSolidTile(layout, c, r)) {
        const top = layout.rows - r;
        if (ny < top) {
          ny = top;
          p.vy = 0;
          p.grounded = true;
        }
        break;
      }
    }
    // Односторонние деревянные мостики: можно запрыгнуть снизу и встать сверху.
    if (!p.grounded) {
      for (const plat of layout.platforms) {
        if (p.x + half > plat.x0 && p.x - half < plat.x1) {
          if (prevY >= plat.y - 0.14 && ny <= plat.y) {
            ny = plat.y;
            p.vy = 0;
            p.grounded = true;
            break;
          }
        }
      }
    }
  } else {
    const r = tileRowForY(layout.rows, ny + S.bodyH - 1e-4);
    for (let c = c0; c <= c1; c++) {
      if (isSolidTile(layout, c, r)) {
        ny = Math.min(ny, layout.rows - 1 - r - S.bodyH);
        p.vy = 0;
        p.jumping = false;
        break;
      }
    }
  }
  p.y = ny;

  // Грибы-батуты: мягко подбрасывают вверх, когда Тиша наступает на шляпку.
  if (!frozen && p.vy <= 0.6) {
    for (const mush of layout.mushrooms) {
      if (
        Math.abs(p.x - mush.x) <= S.mushroomRadiusX &&
        p.y >= mush.y - 0.12 &&
        p.y <= mush.y + S.mushroomTopY &&
        (sim.mushrooms[mush.id] ?? 0) <= 0.18
      ) {
        p.y = mush.y + S.mushroomTopY * 0.7;
        p.vy = S.bounceSpeed;
        p.grounded = false;
        p.coyote = 0;
        p.jumpBuf = 0;
        p.jumping = false;
        sim.mushrooms[mush.id] = 0.42;
        emit(sim, { type: 'bounce', x: mush.x, y: mush.y + S.mushroomTopY });
        break;
      }
    }
  }

  if (p.grounded) {
    p.coyote = S.coyote;
    if (!wasGrounded) {
      p.landT = 0.16;
      if (prevVy < -4) emit(sim, { type: 'land', x: p.x, y: p.y });
    }
  }

  // ── жёлуди ──
  for (const acorn of layout.acorns) {
    if (sim.acorns[acorn.id]) continue;
    if (
      Math.abs(p.x - acorn.x) <= S.acornRadiusX &&
      Math.abs(p.y + S.bodyH * 0.5 - acorn.y) <= S.acornRadiusY
    ) {
      sim.acorns[acorn.id] = true;
      sim.acornsCollected += 1;
      sim.uiVersion += 1;
      emit(sim, { type: 'acorn', x: acorn.x, y: acorn.y });
    }
  }

  // ── слияние букв (мост-слог) ──
  if (active >= 0 && activeGateSpec && activeGateSpec.kind === 'merge') {
    const gs = sim.gates[active];
    const parts = layout.glades[active].mergePartX;
    if (gs.status === 'locked' && parts && p.grounded) {
      const [z0, z1] = parts;
      if (Math.abs(p.x - z0) <= S.mergeZoneHalf && gs.mergeStep === 0) {
        gs.mergeStep = 1;
        sim.uiVersion += 1;
        emit(sim, { type: 'mergeStep', gateIndex: active, step: 1 });
      } else if (Math.abs(p.x - z1) <= S.mergeZoneHalf) {
        if (gs.mergeStep === 1) {
          gs.mergeStep = 2;
          solveGate(sim, layout, active);
        } else if (gs.hintCooldown <= 0) {
          gs.hintCooldown = 1.8;
          emit(sim, { type: 'mergeHint', gateIndex: active });
        }
      }
    }
  }

  // ── падение в ямку: мягкий возврат на чекпоинт ──
  if (p.y < S.fallLimit) {
    p.x = sim.checkpointX;
    p.y = sim.checkpointY;
    p.vx = 0;
    p.vy = 0;
    p.grounded = false;
    p.jumping = false;
    p.coyote = 0;
    p.jumpBuf = 0;
    sim.respawns += 1;
    sim.uiVersion += 1;
    emit(sim, { type: 'fall', x: p.x, y: p.y });
    return;
  }

  // ── финиш ──
  if (p.x >= layout.finishX && sim.gates.every((gate) => gate.status === 'solved')) {
    sim.finished = true;
    sim.finishedAt = sim.time;
    sim.uiVersion += 1;
    emit(sim, { type: 'finish', x: p.x, y: p.y });
  }
}

function solveGate(sim: AdventureSimState, layout: AdventureLevelLayout, gateIndex: number): void {
  const gs = sim.gates[gateIndex];
  if (!gs || gs.status === 'solved') return;
  gs.status = 'solved';
  gs.solvedAt = sim.time;
  gs.shakeOptionId = null;
  gs.shakeT = 0;
  if (sim.activeGateIndex === gateIndex) sim.activeGateIndex = -1;
  const glade = layout.glades[gateIndex];
  // После решения ворот чекпоинт — сразу за воротами, перед следующим отрезком тропы.
  sim.checkpointX = glade.x1 + 0.25;
  sim.checkpointY = layout.groundTop;
  sim.uiVersion += 1;
  emit(sim, { type: 'correct', gateIndex });
  emit(sim, { type: 'open', gateIndex });
}

// ─────────────────────────── ответы ребёнка ───────────────────────────

/** Выбор варианта в воротах (клик/тап по карточке или подтверждение с клавиатуры). */
export function answerAdventureGate(
  sim: AdventureSimState,
  layout: AdventureLevelLayout,
  gateIndex: number,
  optionId: string
): AdventureGateAnswerResult {
  const gateSpec = getGate(layout, gateIndex);
  const gs = sim.gates[gateIndex];
  if (!gateSpec || !gs || gateSpec.kind !== 'choice' || gs.status === 'solved' || sim.finished) {
    return { correct: false, solved: false };
  }
  if (!gs.armed) return { correct: false, solved: false };
  const option = gateSpec.options.find((item) => item.id === optionId);
  if (!option) return { correct: false, solved: false };
  if (option.correct) {
    solveGate(sim, layout, gateIndex);
    return { correct: true, solved: true };
  }
  gs.wrongTries += 1;
  gs.shakeOptionId = optionId;
  gs.shakeT = 0.55;
  sim.mistakes += 1;
  sim.uiVersion += 1;
  emit(sim, { type: 'wrong', gateIndex, optionId });
  return { correct: false, solved: false };
}

/** Тап по букве на мосту-слиянии (альтернатива шагам героя по платформам). */
export function tapAdventureMergePart(
  sim: AdventureSimState,
  layout: AdventureLevelLayout,
  gateIndex: number,
  partIndex: 0 | 1
): AdventureGateAnswerResult {
  const gateSpec = getGate(layout, gateIndex);
  const gs = sim.gates[gateIndex];
  if (!gateSpec || !gs || gateSpec.kind !== 'merge' || gs.status === 'solved' || sim.finished) {
    return { correct: false, solved: false };
  }
  if (!gs.armed) return { correct: false, solved: false };
  if (partIndex === 0) {
    if (gs.mergeStep === 0) {
      gs.mergeStep = 1;
      sim.uiVersion += 1;
      emit(sim, { type: 'mergeStep', gateIndex, step: 1 });
    }
    return { correct: false, solved: false };
  }
  if (gs.mergeStep === 1) {
    gs.mergeStep = 2;
    solveGate(sim, layout, gateIndex);
    return { correct: true, solved: true };
  }
  if (gs.hintCooldown <= 0) {
    gs.hintCooldown = 1.8;
    emit(sim, { type: 'mergeHint', gateIndex });
  }
  return { correct: false, solved: false };
}

export function getActiveGate(
  layout: AdventureLevelLayout,
  sim: AdventureSimState
): { gate: AdventureGate; state: AdventureGateState; glade: AdventureGlade } | null {
  const index = sim.activeGateIndex;
  if (index < 0) return null;
  const gate = layout.spec.gates[index];
  const state = sim.gates[index];
  const glade = layout.glades[index];
  if (!gate || !state || !glade) return null;
  return { gate, state, glade };
}

export function createAdventureRun(
  levelNumber: number
): { layout: AdventureLevelLayout; sim: AdventureSimState } {
  const layout = createAdventureLevelLayout(levelNumber);
  return { layout, sim: createAdventureSim(layout) };
}

export const ADVENTURE_MAX_LEVEL = ADVENTURE_LEVEL_COUNT;
