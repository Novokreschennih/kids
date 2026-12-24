import {
  ADVENTURE_LEVEL_COUNT,
  getAdventureGateRound,
  getAdventureGateRoundCount,
  getAdventureLevel,
  type AdventureGate,
  type AdventureLevelSpec,
  type AdventureOption,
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
  /** Фонарики-ответы висят выше зоны обычного бега; нужен намеренный прыжок. */
  bubbleRadiusX: 0.62,
  bubbleRadiusY: 0.62,
  bubbleHeight: 2.65,
  /** Домик-ответ выбирается прыжком на месте рядом с ним. */
  dwellerZoneHalf: 1.2,
  dwellerStopSpeed: 1.4,
  /** Крупные фонарики: шаг 3.4 тайла, крайний правый — в 4.0 тайла левее барьера. */
  worldPickRightOffset: 4.0,
  worldPickSpacing: 3.4,
  /** Крупные домики (в 1.5 раза больше): плотный ряд, чтобы все три помещались в кадр. */
  dwellerPickRightOffset: 3.1,
  dwellerPickSpacing: 3.7,
  barrierHeight: 4.3,
  rows: 13,
  groundTop: 2,
  gladeWidth: 17,
  stretchWidth: 10,
  finishWidth: 7.5,
  startX: 1.8,
  firstGladeX0: 4,
  mergePartOffsets: [4.4, 8.6] as [number, number],
} as const;

export interface AdventureWorldPickPosition {
  x: number;
  y: number;
}

export interface AdventureGlade {
  index: number;
  x0: number;
  x1: number;
  barrierX: number;
  mergePartX?: [number, number];
  /** Позиции мировых ответов (фонарики/домики) по id варианта. */
  worldPickPositions?: Record<string, AdventureWorldPickPosition>;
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
  /** leaf — листовой мостик/полянка, wood — деревянная доска, branch — ветка дерева, island — парящий остров. */
  style?: 'wood' | 'leaf' | 'branch' | 'island';
}

export interface AdventureTree {
  id: string;
  x: number;
  baseY: number;
  topY: number;
}

export interface AdventureCave {
  id: string;
  x0: number;
  x1: number;
  floorY: number;
  /** Нижний край каменного свода (потолка пещеры). */
  roofY: number;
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
  trees: AdventureTree[];
  caves: AdventureCave[];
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

export type AdventureTrailRecipeId =
  | 'meadow-stroll'
  | 'stream-jump'
  | 'double-stream'
  | 'mushroom-canopy'
  | 'stump-steps'
  | 'leaf-bridge'
  | 'tree-climb'
  | 'floating-islands'
  | 'cave-crawl'
  | 'valley-descent';

/** Первая глава — ручная раскладка, чтобы приёмы появлялись постепенно. */
const PILOT_TRAIL_RECIPES: Record<number, readonly AdventureTrailRecipeId[]> = {
  1: ['stream-jump', 'mushroom-canopy', 'stump-steps'],
  2: ['tree-climb', 'mushroom-canopy', 'leaf-bridge'],
  3: ['cave-crawl', 'double-stream', 'leaf-bridge'],
  4: ['floating-islands', 'double-stream', 'mushroom-canopy'],
  5: ['valley-descent', 'mushroom-canopy', 'stream-jump', 'cave-crawl'],
  6: ['double-stream', 'tree-climb', 'meadow-stroll', 'leaf-bridge'],
  7: ['mushroom-canopy', 'cave-crawl', 'stump-steps', 'floating-islands'],
  8: ['leaf-bridge', 'stump-steps', 'floating-islands', 'stream-jump'],
};

const CHAPTER_TRAIL_POOLS: Record<number, readonly AdventureTrailRecipeId[]> = {
  2: ['stream-jump', 'tree-climb', 'cave-crawl', 'leaf-bridge', 'stump-steps'],
  3: ['double-stream', 'floating-islands', 'leaf-bridge', 'valley-descent', 'cave-crawl', 'stream-jump'],
  4: ['mushroom-canopy', 'tree-climb', 'stump-steps', 'valley-descent', 'meadow-stroll', 'cave-crawl'],
  5: ['leaf-bridge', 'floating-islands', 'cave-crawl', 'tree-climb', 'stump-steps', 'stream-jump'],
  6: ['meadow-stroll', 'valley-descent', 'tree-climb', 'floating-islands', 'double-stream', 'cave-crawl', 'leaf-bridge'],
};

function chapterForTrail(levelNumber: number): number {
  if (levelNumber <= 8) return 1;
  if (levelNumber <= 15) return 2;
  if (levelNumber <= 22) return 3;
  if (levelNumber <= 29) return 4;
  if (levelNumber <= 36) return 5;
  return 6;
}

/** Детерминированный набор рецептов тропы для поляны. */
export function getAdventureTrailRecipes(levelNumber: number): AdventureTrailRecipeId[] {
  const spec = getAdventureLevel(levelNumber);
  if (!spec) return [];
  const stretches = Math.max(0, spec.gates.length - 1);
  const pilot = PILOT_TRAIL_RECIPES[levelNumber];
  if (pilot) return pilot.slice(0, stretches);
  const chapter = chapterForTrail(levelNumber);
  const pool = CHAPTER_TRAIL_POOLS[chapter];
  const recipes: AdventureTrailRecipeId[] = [];
  for (let s = 0; s < stretches; s++) {
    let index = (levelNumber + s * 2) % pool.length;
    if (pool[index] === recipes[recipes.length - 1]) index = (index + 1) % pool.length;
    recipes.push(pool[index]);
  }
  return recipes;
}

function trailNoise(levelNumber: number, stretchIndex: number, salt: number): number {
  let value =
    Math.imul(levelNumber + 1, 73856093) ^
    Math.imul(stretchIndex + 1, 19349663) ^
    Math.imul(salt + 1, 83492791);
  value = Math.imul(value ^ (value >>> 13), 1274126177);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
}

interface TrailGapPlan {
  gapCol: number;
  width: number;
}

interface TrailBlockPlan {
  col: number;
  height: number;
}

interface TrailPlan {
  width: number;
  gaps: TrailGapPlan[];
  blocks: TrailBlockPlan[];
  platforms: AdventurePlatform[];
  mushrooms: AdventureMushroom[];
  acorns: AdventureAcorn[];
  trees: AdventureTree[];
  caves: AdventureCave[];
  rocks: TrailBlockPlan[];
  /** Понижение земли на 1 тайл (низина): колонки от col до col + width. */
  valley?: { col: number; width: number };
}

function buildTrailPlan(
  recipe: AdventureTrailRecipeId,
  start: number,
  levelNumber: number,
  stretchIndex: number
): TrailPlan {
  const S = ADVENTURE_SIM;
  const prefix = `${levelNumber}_s${stretchIndex}`;
  const plan: TrailPlan = {
    width: 9,
    gaps: [],
    blocks: [],
    platforms: [],
    mushrooms: [],
    acorns: [],
    trees: [],
    caves: [],
    rocks: [],
  };

  if (recipe === 'meadow-stroll') {
    plan.width = 9;
    plan.acorns.push({
      id: `${prefix}_acorn_meadow`,
      x: start + 4.5,
      y: S.groundTop + 0.78,
    });
    return plan;
  }

  if (recipe === 'stream-jump') {
    plan.width = 10;
    const gapWidth = levelNumber >= 5 && trailNoise(levelNumber, stretchIndex, 1) > 0.45 ? 2 : 1;
    const gapCol = start + 2;
    plan.gaps.push({ gapCol, width: gapWidth });
    plan.acorns.push({
      id: `${prefix}_acorn_stream`,
      x: gapCol + gapWidth / 2,
      y: S.groundTop + 2.25,
    });
    return plan;
  }

  if (recipe === 'double-stream') {
    plan.width = 11;
    const gap1 = start + 2;
    const gap2 = start + 6;
    plan.gaps.push({ gapCol: gap1, width: 1 }, { gapCol: gap2, width: 1 });
    plan.acorns.push({
      id: `${prefix}_acorn_stream1`,
      x: gap1 + 0.5,
      y: S.groundTop + 2.25,
    });
    return plan;
  }

  if (recipe === 'mushroom-canopy') {
    plan.width = 10;
    const mushX = start + 2.8;
    const platX0 = mushX + 0.95;
    const platX1 = Math.min(start + plan.width - 0.7, mushX + 3.65);
    const platY = S.groundTop + (2.2 + (trailNoise(levelNumber, stretchIndex, 2) > 0.5 ? 0.25 : 0));
    plan.mushrooms.push({ id: `${prefix}_mush`, x: mushX, y: S.groundTop });
    plan.platforms.push({
      id: `${prefix}_plat`,
      x0: platX0,
      x1: platX1,
      y: platY,
      style: 'leaf',
    });
    plan.acorns.push({
      id: `${prefix}_acorn_canopy`,
      x: (platX0 + platX1) / 2,
      y: platY + 0.72,
    });
    return plan;
  }

  if (recipe === 'stump-steps') {
    plan.width = 11;
    // Лёгкая лесенка: ступенька, верхняя площадка и спуск.
    plan.blocks.push(
      { col: start + 2, height: 1 },
      { col: start + 3, height: 1 },
      { col: start + 4, height: 2 },
      { col: start + 5, height: 2 },
      { col: start + 6, height: 2 },
      { col: start + 7, height: 1 }
    );
    plan.acorns.push({
      id: `${prefix}_acorn_steps`,
      x: start + 5.5,
      y: S.groundTop + 2 + 0.75,
    });
    return plan;
  }

  if (recipe === 'tree-climb') {
    plan.width = 12;
    const branch1Y = S.groundTop + 1.25;
    const branch2Y = S.groundTop + 2.45;
    plan.trees.push({
      id: `${prefix}_tree`,
      x: start + 5.35,
      baseY: S.groundTop,
      topY: S.groundTop + 4.35,
    });
    plan.platforms.push(
      {
        id: `${prefix}_tree_branch_low`,
        x0: start + 1.55,
        x1: start + 4.85,
        y: branch1Y,
        style: 'branch',
      },
      {
        id: `${prefix}_tree_branch_high`,
        x0: start + 4.15,
        x1: start + 7.35,
        y: branch2Y,
        style: 'branch',
      }
    );
    plan.acorns.push({
      id: `${prefix}_acorn_tree`,
      x: start + 5.75,
      y: branch2Y + 0.72,
    });
    return plan;
  }

  if (recipe === 'floating-islands') {
    plan.width = 14;
    const lowY = S.groundTop + 1.15;
    const highY = S.groundTop + 2.3;
    plan.platforms.push(
      {
        id: `${prefix}_island_low_left`,
        x0: start + 1.4,
        x1: start + 4.1,
        y: lowY,
        style: 'island',
      },
      {
        id: `${prefix}_island_high`,
        x0: start + 5.0,
        x1: start + 8.4,
        y: highY,
        style: 'island',
      },
      {
        id: `${prefix}_island_low_right`,
        x0: start + 9.5,
        x1: start + 12.2,
        y: lowY,
        style: 'island',
      }
    );
    plan.acorns.push({
      id: `${prefix}_acorn_island`,
      x: start + 6.7,
      y: highY + 0.72,
    });
    return plan;
  }

  if (recipe === 'cave-crawl') {
    plan.width = 12;
    const caveX0 = start + 2;
    const caveX1 = start + 9;
    const roofBottomY = S.groundTop + 2;
    plan.caves.push({
      id: `${prefix}_cave`,
      x0: caveX0,
      x1: caveX1,
      floorY: S.groundTop,
      roofY: roofBottomY,
    });
    // Каменный свод из тайлов: один ряд по всей пещере и вспомогательная шапка по центру.
    for (let col = Math.floor(caveX0); col < Math.ceil(caveX1); col++) {
      plan.rocks.push({ col, height: 1 });
    }
    plan.rocks.push(
      { col: Math.floor((caveX0 + caveX1) / 2) - 1, height: 2 },
      { col: Math.floor((caveX0 + caveX1) / 2), height: 2 },
      { col: Math.floor((caveX0 + caveX1) / 2) + 1, height: 2 }
    );
    plan.acorns.push({
      id: `${prefix}_acorn_cave`,
      x: (caveX0 + caveX1) / 2,
      y: S.groundTop + 0.8,
    });
    return plan;
  }

  if (recipe === 'valley-descent') {
    plan.width = 11;
    plan.valley = { col: start + 3, width: 6 };
    plan.acorns.push({
      id: `${prefix}_acorn_valley`,
      x: start + 5.5,
      y: S.groundTop - 1 + 0.76,
    });
    return plan;
  }

  // leaf-bridge: широкий ручей, через который лежит односторонний лист-мост.
  const gapCol = start + 2;
  const gapWidth = levelNumber >= 5 && trailNoise(levelNumber, stretchIndex, 3) > 0.5 ? 4 : 3;
  plan.width = gapCol - start + gapWidth + 5;
  plan.gaps.push({ gapCol, width: gapWidth });
  plan.platforms.push({
    id: `${prefix}_leafbridge`,
    x0: gapCol - 0.25,
    x1: gapCol + gapWidth + 0.25,
    y: S.groundTop,
    style: 'leaf',
  });
  plan.acorns.push({
    id: `${prefix}_acorn_bridge`,
    x: gapCol + gapWidth / 2,
    y: S.groundTop + 2.25,
  });
  return plan;
}

function buildLayoutFromSpec(spec: AdventureLevelSpec): AdventureLevelLayout {
  const levelNumber = spec.levelNumber;
  const S = ADVENTURE_SIM;
  const rows = S.rows;
  const gateCount = spec.gates.length;
  const recipes = getAdventureTrailRecipes(levelNumber);

  // Поляны идут подряд, между ними — участки тропы по рецептам.
  const glades: AdventureGlade[] = [];
  const plans: TrailPlan[] = [];
  let cursor: number = S.firstGladeX0;
  for (let i = 0; i < gateCount; i++) {
    const x0 = cursor;
    const x1 = x0 + S.gladeWidth;
    const gate = spec.gates[i];
    const glade: AdventureGlade = { index: i, x0, x1, barrierX: x1 - 0.75 };
    if (gate.kind === 'merge') {
      glade.mergePartX = [x0 + S.mergePartOffsets[0], x0 + S.mergePartOffsets[1]];
    } else if (gate.kind === 'bubble' || gate.kind === 'dweller') {
      const positions: Record<string, AdventureWorldPickPosition> = {};
      const rightOffset =
        gate.kind === 'dweller' ? S.dwellerPickRightOffset : S.worldPickRightOffset;
      const spacing = gate.kind === 'dweller' ? S.dwellerPickSpacing : S.worldPickSpacing;
      const roundCount = getAdventureGateRoundCount(gate);
      for (let roundIndex = 0; roundIndex < roundCount; roundIndex++) {
        const round = getAdventureGateRound(gate, roundIndex);
        const count = round.options.length;
        round.options.forEach((option, optionIndex) => {
          // Детерминированно чередуем места ответов, чтобы правильный не был всегда слева.
          // Каждый следующий раунд сдвигает слоты, чтобы ответ не оставался на том же месте.
          const slot = (optionIndex + i + levelNumber + roundIndex) % count;
          const x = glade.barrierX - rightOffset - (count - 1 - slot) * spacing;
          positions[option.id] = {
            x,
            y: gate.kind === 'bubble' ? S.groundTop + S.bubbleHeight : S.groundTop,
          };
        });
      }
      glade.worldPickPositions = positions;
    }
    glades.push(glade);
    cursor = x1;
    if (i < gateCount - 1) {
      const recipe = recipes[i] ?? 'stream-jump';
      const plan = buildTrailPlan(recipe, cursor, levelNumber, i);
      // В полянах с добавочными воротами повторения оставляем прежние 3 жёлудя:
      // на дополнительных отрезках тропы жёлуди не появляются.
      if (plans.length >= 3) plan.acorns = [];
      plans.push(plan);
      cursor += plan.width;
    }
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
  const trees: AdventureTree[] = [];
  const caves: AdventureCave[] = [];

  for (let s = 0; s < plans.length; s++) {
    const plan = plans[s];
    plan.gaps.forEach((gap, gapIndex) => {
      for (let k = 0; k < gap.width; k++) removeGroundColumn(grid, rows, gap.gapCol + k);
      bridges.push({
        id: `${levelNumber}_bridge_${s}_${gapIndex}`,
        gapCol: gap.gapCol,
        width: gap.width,
      });
    });
    if (plan.valley) {
      const topGroundRow = rows - S.groundTop;
      for (let k = 0; k < plan.valley.width; k++) {
        const col = plan.valley.col + k;
        if (col >= 0 && col < cols && topGroundRow >= 0 && topGroundRow < rows) {
          grid[topGroundRow][col] = '.';
        }
      }
    }
    for (const block of plan.blocks) {
      for (let k = 0; k < block.height; k++) {
        setTile(grid, rows, block.col, S.groundTop + 0.2 + k, '#');
      }
    }
    for (const rock of plan.rocks) {
      // Свод пещеры лежит ровно на два тайла выше уровня земли, чтобы Тиша проходил под ним.
      for (let k = 0; k < rock.height; k++) {
        setTile(grid, rows, rock.col, S.groundTop + 2 + k, 'R');
      }
    }
    platforms.push(...plan.platforms);
    mushrooms.push(...plan.mushrooms);
    acorns.push(...plan.acorns);
    trees.push(...plan.trees);
    caves.push(...plan.caves);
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
    trees,
    caves,
    totalAcorns: acorns.length,
    finishX,
    finishStartX,
  };
}

const LAYOUT_CACHE = new Map<number, AdventureLevelLayout>();

export function createAdventureLevelLayout(levelNumber: number): AdventureLevelLayout {
  const cached = LAYOUT_CACHE.get(levelNumber);
  if (cached) return cached;
  const spec = getAdventureLevel(levelNumber);
  if (!spec) throw new Error(`Unknown adventure level ${levelNumber}`);
  const layout = buildLayoutFromSpec(spec);
  LAYOUT_CACHE.set(levelNumber, layout);
  return layout;
}

/** Собирает раскладку для изменённого spec (например, с заданиями «лесного эха»). */
export function createAdventureLevelLayoutForSpec(
  spec: AdventureLevelSpec
): AdventureLevelLayout {
  return buildLayoutFromSpec(spec);
}

export function isSolidTile(layout: AdventureLevelLayout, col: number, row: number): boolean {
  if (col < 0 || col >= layout.cols) return true;
  if (row < 0 || row >= layout.rows) return false;
  const tile = layout.tiles[row][col];
  return tile === '#' || tile === 'R';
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
  /** Текущий раунд серийных ворот (0 — первый). */
  roundIndex: number;
  /** Короткая пауза после очистки раунда, чтобы старые варианты не сработали повторно. */
  roundGrace: number;
  mergeStep: 0 | 1 | 2;
  wrongTries: number;
  shakeOptionId: string | null;
  shakeT: number;
  solvedAt: number;
  hintCooldown: number;
  /** Неверный мировой ответ, который не повторяем, пока герой не выйдет из его зоны. */
  blockedOptionId: string | null;
}

export type AdventureSimEventType =
  | 'jump'
  | 'bounce'
  | 'land'
  | 'acorn'
  | 'gateArm'
  | 'wrong'
  | 'correct'
  | 'roundClear'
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
      roundIndex: 0,
      roundGrace: 0,
      mergeStep: 0 as const,
      wrongTries: 0,
      shakeOptionId: null,
      shakeT: 0,
      solvedAt: 0,
      hintCooldown: 0,
      blockedOptionId: null,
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
    gate.roundGrace = Math.max(0, gate.roundGrace - dt);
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
  let jumpedThisStep = false;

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
    jumpedThisStep = true;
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

  // ── мировые ворота пилота: фонарики и домики жителей ──
  if (
    active >= 0 &&
    activeGateSpec &&
    (activeGateSpec.kind === 'bubble' || activeGateSpec.kind === 'dweller')
  ) {
    const gs = sim.gates[active];
    if (gs.status === 'locked' && gs.armed && gs.roundGrace <= 0) {
      const round = getAdventureGateRound(activeGateSpec, gs.roundIndex);
      const currentOptions = round.options;
      const positions = layout.glades[active].worldPickPositions;
      if (activeGateSpec.kind === 'bubble') {
        // Фонарики: засчитываем только намеренный прыжок в объект.
        // Под фонариком можно спокойно пройти: на земле центр Тиши ниже hitbox.
        let overlapOption: AdventureOption | null = null;
        let nearestDist = Infinity;
        if (!p.grounded && positions) {
          const centerY = p.y + S.bodyH * 0.5;
          for (const option of currentOptions) {
            const pos = positions[option.id];
            if (!pos) continue;
            const dx = Math.abs(p.x - pos.x);
            const dy = Math.abs(centerY - pos.y);
            if (dx <= S.bubbleRadiusX && dy <= S.bubbleRadiusY) {
              const dist = dx * dx + dy * dy;
              if (dist < nearestDist) {
                nearestDist = dist;
                overlapOption = option;
              }
            }
          }
        }
        if (overlapOption) {
          if (gs.blockedOptionId !== overlapOption.id) {
            if (overlapOption.correct) {
              solveGate(sim, layout, active, overlapOption.id);
            } else {
              registerWorldWrong(sim, active, overlapOption.id);
              gs.blockedOptionId = overlapOption.id;
            }
          }
        } else if (gs.blockedOptionId) {
          gs.blockedOptionId = null;
        }
      } else {
        // Домики: стоять рядом и намеренно прыгнуть (или тапнуть по домику).
        let zoneOption: AdventureOption | null = null;
        if (positions) {
          let nearestDx = Infinity;
          for (const option of currentOptions) {
            const pos = positions[option.id];
            if (!pos) continue;
            const dx = Math.abs(p.x - pos.x);
            if (dx <= S.dwellerZoneHalf && dx < nearestDx) {
              nearestDx = dx;
              zoneOption = option;
            }
          }
        }
        if (gs.blockedOptionId && (!zoneOption || zoneOption.id !== gs.blockedOptionId)) {
          gs.blockedOptionId = null;
        }
        if (
          zoneOption &&
          jumpedThisStep &&
          Math.abs(p.vx) <= S.dwellerStopSpeed &&
          Math.abs(p.y - layout.groundTop) <= 0.8 &&
          gs.blockedOptionId !== zoneOption.id
        ) {
          if (zoneOption.correct) {
            solveGate(sim, layout, active, zoneOption.id);
          } else {
            registerWorldWrong(sim, active, zoneOption.id);
            gs.blockedOptionId = zoneOption.id;
          }
        }
      }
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

function registerWorldWrong(sim: AdventureSimState, gateIndex: number, optionId: string): void {
  const gs = sim.gates[gateIndex];
  if (!gs || gs.status === 'solved') return;
  gs.wrongTries += 1;
  gs.shakeOptionId = optionId;
  gs.shakeT = 0.55;
  sim.mistakes += 1;
  sim.uiVersion += 1;
  emit(sim, { type: 'wrong', gateIndex, optionId });
}

function solveGate(
  sim: AdventureSimState,
  layout: AdventureLevelLayout,
  gateIndex: number,
  optionId?: string
): boolean {
  const gs = sim.gates[gateIndex];
  if (!gs || gs.status === 'solved') return false;
  const gateSpec = getGate(layout, gateIndex);
  // Серийные ворота: правильный ответ завершает только текущий раунд.
  if (gateSpec && gateSpec.kind !== 'merge' && gs.roundIndex < getAdventureGateRoundCount(gateSpec) - 1) {
    gs.roundIndex += 1;
    gs.roundGrace = 0.9;
    gs.shakeOptionId = null;
    gs.shakeT = 0;
    gs.blockedOptionId = null;
    gs.wrongTries = 0;
    sim.uiVersion += 1;
    emit(sim, { type: 'roundClear', gateIndex, optionId, step: gs.roundIndex });
    return false;
  }
  gs.status = 'solved';
  gs.solvedAt = sim.time;
  gs.shakeOptionId = null;
  gs.shakeT = 0;
  gs.blockedOptionId = null;
  if (sim.activeGateIndex === gateIndex) sim.activeGateIndex = -1;
  const glade = layout.glades[gateIndex];
  // После решения ворот чекпоинт — сразу за воротами, перед следующим отрезком тропы.
  sim.checkpointX = glade.x1 + 0.25;
  sim.checkpointY = layout.groundTop;
  sim.uiVersion += 1;
  emit(sim, { type: 'correct', gateIndex, optionId });
  emit(sim, { type: 'open', gateIndex });
  return true;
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
  const round = getAdventureGateRound(gateSpec, gs.roundIndex);
  const option = round.options.find((item) => item.id === optionId);
  if (!option) return { correct: false, solved: false };
  if (option.correct) {
    const solved = solveGate(sim, layout, gateIndex, optionId);
    return { correct: true, solved };
  }
  gs.wrongTries += 1;
  gs.shakeOptionId = optionId;
  gs.shakeT = 0.55;
  sim.mistakes += 1;
  sim.uiVersion += 1;
  emit(sim, { type: 'wrong', gateIndex, optionId });
  return { correct: false, solved: false };
}

/** Тап по фонарику или домику в мировых воротах пилота (альтернатива прыжку). */
export function tapAdventureWorldOption(
  sim: AdventureSimState,
  layout: AdventureLevelLayout,
  gateIndex: number,
  optionId: string
): AdventureGateAnswerResult {
  const gateSpec = getGate(layout, gateIndex);
  const gs = sim.gates[gateIndex];
  if (
    !gateSpec ||
    !gs ||
    (gateSpec.kind !== 'bubble' && gateSpec.kind !== 'dweller') ||
    gs.status === 'solved' ||
    sim.finished
  ) {
    return { correct: false, solved: false };
  }
  if (!gs.armed) return { correct: false, solved: false };
  const round = getAdventureGateRound(gateSpec, gs.roundIndex);
  const option = round.options.find((item) => item.id === optionId);
  if (!option) return { correct: false, solved: false };
  if (option.correct) {
    const solved = solveGate(sim, layout, gateIndex, optionId);
    return { correct: true, solved };
  }
  registerWorldWrong(sim, gateIndex, optionId);
  gs.blockedOptionId = optionId;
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
