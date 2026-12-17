import type { AdventureGate, AdventureLevelSpec } from '../engine/adventure';
import {
  ADVENTURE_SIM,
  ADVENTURE_VIEW_HEIGHT,
  type AdventureGlade,
  type AdventureLevelLayout,
  type AdventureSimState,
} from '../engine/adventureSim';

/**
 * Canvas 2D-рендер «Тропы Умки»: рисует только видимую часть поляны.
 * Координаты мира — в тайлах (1 тайл = 1 единица), y направлена вверх.
 */

export const ADVENTURE_VIEW_CENTER_Y = 6.1;

export interface AdventureViewMetrics {
  scale: number;
  viewW: number;
  w: number;
  h: number;
}

export function getAdventureViewMetrics(width: number, height: number): AdventureViewMetrics {
  const scale = height / ADVENTURE_VIEW_HEIGHT;
  return { scale, viewW: width / scale, w: width, h: height };
}

export function clampAdventureCameraX(layout: AdventureLevelLayout, camX: number, viewW: number): number {
  const half = viewW / 2;
  if (layout.cols <= viewW) return layout.cols / 2;
  return Math.min(layout.cols - half, Math.max(half, camX));
}

export function screenToAdventureWorld(
  metrics: AdventureViewMetrics,
  camX: number,
  screenX: number,
  screenY: number
): { x: number; y: number } {
  const { scale, w, h } = metrics;
  return {
    x: camX + (screenX - w / 2) / scale,
    y: ADVENTURE_VIEW_CENTER_Y - (screenY - h / 2) / scale,
  };
}

interface Palette {
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  sun: string;
  cloud: string;
  hillFar: string;
  hillNear: string;
  treeFar: string;
  treeNear: string;
  treeTrunk: string;
  grassTop: string;
  grassLight: string;
  grassSide: string;
  soil: string;
  soilDark: string;
  soilLine: string;
  water: string;
  waterLight: string;
  wood: string;
  woodDark: string;
  accent: string;
}

const PALETTES: Record<string, Palette> = {
  meadow: {
    skyTop: '#8ed6ff', skyMid: '#cdeeff', skyBottom: '#f5fbe6', sun: '#ffe58a', cloud: '#ffffff',
    hillFar: '#c3e8ad', hillNear: '#9bd98e', treeFar: '#7cc481', treeNear: '#5aaa6b', treeTrunk: '#8a6a4f',
    grassTop: '#a8e17e', grassLight: '#c8f19c', grassSide: '#74bf63', soil: '#c08e5f', soilDark: '#9c6e4a', soilLine: '#a97c55',
    water: '#7fd4f0', waterLight: '#c4f0ff', wood: '#c8965c', woodDark: '#8f6238', accent: '#ffd166',
  },
  forest: {
    skyTop: '#78c4f2', skyMid: '#b9e6f6', skyBottom: '#e7f7db', sun: '#fff0a6', cloud: '#f7fdff',
    hillFar: '#aad99b', hillNear: '#80c588', treeFar: '#5fa877', treeNear: '#408a64', treeTrunk: '#7a5c45',
    grassTop: '#90d377', grassLight: '#b6ea98', grassSide: '#5eb35f', soil: '#aa7f58', soilDark: '#845f43', soilLine: '#946b4c',
    water: '#6fc9e6', waterLight: '#b9e9f7', wood: '#b98852', woodDark: '#835a33', accent: '#ffd166',
  },
  glade: {
    skyTop: '#9ddaff', skyMid: '#e3f4ff', skyBottom: '#fff6e0', sun: '#ffe07a', cloud: '#ffffff',
    hillFar: '#d2e9a6', hillNear: '#abd994', treeFar: '#86ca7e', treeNear: '#60ae6a', treeTrunk: '#8f6c4d',
    grassTop: '#b3e27c', grassLight: '#d5f3a2', grassSide: '#7cc25f', soil: '#c79466', soilDark: '#a0714c', soilLine: '#af7f59',
    water: '#82d8ee', waterLight: '#c8f1fb', wood: '#cf9d62', woodDark: '#966639', accent: '#ffcf5c',
  },
  stream: {
    skyTop: '#84d1f0', skyMid: '#c6eef5', skyBottom: '#e9f9ec', sun: '#ffe98f', cloud: '#ffffff',
    hillFar: '#a6dcc7', hillNear: '#7fc9af', treeFar: '#5fae9b', treeNear: '#438f86', treeTrunk: '#7f6650',
    grassTop: '#95d887', grassLight: '#bcecab', grassSide: '#61b670', soil: '#ae8a64', soilDark: '#88694b', soilLine: '#98775a',
    water: '#5fc6e8', waterLight: '#b4eafc', wood: '#bd8d57', woodDark: '#886036', accent: '#ffd166',
  },
  hill: {
    skyTop: '#a4c6ff', skyMid: '#d8e3ff', skyBottom: '#ffe9d3', sun: '#ffd98a', cloud: '#fffaf5',
    hillFar: '#c7c5f0', hillNear: '#a2abdf', treeFar: '#7e9dc9', treeNear: '#5e80b1', treeTrunk: '#776a7e',
    grassTop: '#a9da8e', grassLight: '#cbeeaf', grassSide: '#78bb73', soil: '#b78e6c', soilDark: '#8f6c55', soilLine: '#9f7a60',
    water: '#7fb9ec', waterLight: '#c6e2fb', wood: '#b98a62', woodDark: '#845c3f', accent: '#ffcf6b',
  },
};

const FOX = {
  fur: '#f28c38',
  furDark: '#d9742a',
  cream: '#fff3e2',
  earInner: '#ffc9a3',
  nose: '#3a2a22',
  scarf: '#3fae9f',
  scarfDark: '#2f8d81',
  eye: '#2c2320',
};

const OWL = {
  body: '#e9d8bd',
  wing: '#cdb694',
  belly: '#fbf3e2',
  eyeWhite: '#ffffff',
  pupil: '#33291f',
  beak: '#f2a23c',
  outline: '#b89f7c',
};

const FONT_STACK = '"Nunito", "Trebuchet MS", "Segoe UI", Arial, sans-serif';

interface Screen {
  m: AdventureViewMetrics;
  camX: number;
  sx: (x: number) => number;
  sy: (y: number) => number;
  groundScreenY: number;
}

function makeScreen(m: AdventureViewMetrics, camX: number, groundTop: number): Screen {
  const sx = (x: number) => (x - camX) * m.scale + m.w / 2;
  const sy = (y: number) => m.h / 2 - (y - ADVENTURE_VIEW_CENTER_Y) * m.scale;
  return { m, camX, sx, sy, groundScreenY: sy(groundTop) };
}

function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** Экранный прямоугольник по мировым координатам (x, yBottom, ширина, высота в тайлах). */
function fillWorld(
  ctx: CanvasRenderingContext2D,
  s: Screen,
  x: number,
  yBottom: number,
  wTiles: number,
  hTiles: number,
  color: string
): void {
  const left = s.sx(x);
  const top = s.sy(yBottom + hTiles);
  ctx.fillStyle = color;
  ctx.fillRect(left, top, wTiles * s.m.scale + 0.5, hTiles * s.m.scale + 0.5);
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function ellipse(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  fill: string,
  rotation = 0
): void {
  ctx.beginPath();
  ctx.ellipse(cx, cy, Math.max(0.001, rx), Math.max(0.001, ry), rotation, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawSky(ctx: CanvasRenderingContext2D, s: Screen, pal: Palette, time: number, quiet: boolean): void {
  const { w, h } = s.m;
  const grad = ctx.createLinearGradient(0, 0, 0, s.groundScreenY + 10);
  grad.addColorStop(0, pal.skyTop);
  grad.addColorStop(0.55, pal.skyMid);
  grad.addColorStop(1, pal.skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Солнце
  const sunX = w * 0.82 - (s.camX * 0.03 * s.m.scale) % (w * 0.4);
  const sunY = h * 0.17;
  const sunR = h * 0.085;
  const glow = ctx.createRadialGradient(sunX, sunY, sunR * 0.4, sunX, sunY, sunR * 3.1);
  glow.addColorStop(0, 'rgba(255,236,160,0.55)');
  glow.addColorStop(1, 'rgba(255,236,160,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - sunR * 3.2, sunY - sunR * 3.2, sunR * 6.4, sunR * 6.4);
  ellipse(ctx, sunX, sunY, sunR, sunR, pal.sun);

  // Облака (лёгкий параллакс)
  const drift = quiet ? 0 : time * 0.22;
  for (let i = 0; i < 6; i++) {
    const wx = i * 9.5 + hash(i * 3.1) * 4 - drift;
    const px = ((wx - s.camX * 0.14) * s.m.scale) % (w + 260);
    const x = px < -130 ? px + w + 260 : px;
    const y = h * (0.1 + hash(i * 5.7) * 0.22);
    const k = s.m.scale * (0.7 + hash(i * 2.3) * 0.5);
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.beginPath();
    ctx.arc(x, y, 0.55 * k, 0, Math.PI * 2);
    ctx.arc(x + 0.6 * k, y - 0.18 * k, 0.42 * k, 0, Math.PI * 2);
    ctx.arc(x + 1.15 * k, y + 0.04 * k, 0.48 * k, 0, Math.PI * 2);
    ctx.arc(x + 0.55 * k, y + 0.22 * k, 0.5 * k, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHills(ctx: CanvasRenderingContext2D, s: Screen, pal: Palette): void {
  const { scale } = s.m;
  const horizon = s.groundScreenY + scale * 0.4;
  const cf = s.camX;
  // Дальние холмы
  for (let i = -3; i < 16; i++) {
    const center = (i * 6.5 - cf * 0.16) * scale + s.m.w / 2;
    if (center < -6 * scale || center > s.m.w + 6 * scale) continue;
    const rx = (4.6 + hash(i * 1.7) * 1.8) * scale;
    const ry = (2.2 + hash(i * 3.9) * 1.5) * scale;
    ellipse(ctx, center, horizon, rx, ry, pal.hillFar);
  }
  // Ближние холмы
  for (let i = -3; i < 18; i++) {
    const center = (i * 5.2 - cf * 0.3 + 2.3) * scale + s.m.w / 2;
    if (center < -5 * scale || center > s.m.w + 5 * scale) continue;
    const rx = (3.6 + hash(i * 2.9 + 7) * 1.5) * scale;
    const ry = (1.5 + hash(i * 4.3 + 2) * 1.1) * scale;
    ellipse(ctx, center, horizon, rx, ry, pal.hillNear);
  }
}

function drawMidTrees(ctx: CanvasRenderingContext2D, s: Screen, pal: Palette): void {
  const { scale } = s.m;
  const horizon = s.groundScreenY;
  const cf = s.camX * 0.58;
  const first = Math.floor((cf - s.m.viewW) / 4.6) - 1;
  const last = Math.ceil((cf + s.m.viewW) / 4.6) + 1;
  for (let i = first; i <= last; i++) {
    const worldX = i * 4.6 + hash(i * 2.1) * 2.2;
    const parallaxX = worldX * scale + s.m.w / 2 - s.camX * 0.42 * scale;
    if (parallaxX < -2.5 * scale || parallaxX > s.m.w + 2.5 * scale) continue;
    const size = 0.75 + hash(i * 5.3) * 0.45;
    const kind = hash(i * 7.9);
    const trunkH = (1.4 + kind * 0.5) * size * scale;
    // ствол
    ctx.fillStyle = pal.treeTrunk;
    roundRectPath(ctx, parallaxX - 0.13 * size * scale, horizon - trunkH, 0.26 * size * scale, trunkH + scale * 0.2, 0.08 * scale);
    ctx.fill();
    if (kind < 0.55) {
      // лиственное дерево: три круга кроны
      const cy = horizon - trunkH - 0.45 * size * scale;
      const r = 0.95 * size * scale;
      ellipse(ctx, parallaxX, cy, r, r * 0.92, pal.treeFar);
      ellipse(ctx, parallaxX - r * 0.62, cy + r * 0.28, r * 0.7, r * 0.66, pal.treeFar);
      ellipse(ctx, parallaxX + r * 0.62, cy + r * 0.24, r * 0.72, r * 0.68, pal.treeNear);
      ellipse(ctx, parallaxX + r * 0.1, cy - r * 0.1, r * 0.68, r * 0.62, pal.treeNear);
      ellipse(ctx, parallaxX - r * 0.22, cy - r * 0.34, r * 0.34, r * 0.28, 'rgba(255,255,255,0.16)');
    } else {
      // ёлочка: три треугольника
      const cx = parallaxX;
      const baseY = horizon - trunkH * 0.72;
      for (let tier = 0; tier < 3; tier++) {
        const tw = (1.0 - tier * 0.22) * size * scale;
        const th = 1.15 * size * scale;
        const topY = baseY - th * (tier + 0.78);
        ctx.beginPath();
        ctx.moveTo(cx, topY);
        ctx.lineTo(cx + tw, topY + th);
        ctx.lineTo(cx - tw, topY + th);
        ctx.closePath();
        ctx.fillStyle = tier % 2 === 0 ? pal.treeNear : pal.treeFar;
        ctx.fill();
      }
    }
  }
}

function drawGround(ctx: CanvasRenderingContext2D, s: Screen, layout: AdventureLevelLayout, pal: Palette, time: number): void {
  const { scale, viewW, w } = s.m;
  const rows = layout.rows;
  const groundTopRow = rows - layout.groundTop; // 11
  const c0 = Math.max(0, Math.floor(s.camX - viewW / 2) - 1);
  const c1 = Math.min(layout.cols - 1, Math.ceil(s.camX + viewW / 2) + 1);

  // Тёмная подложка под землёй, чтобы не было просветов
  ctx.fillStyle = pal.soilDark;
  ctx.fillRect(0, s.sy(layout.groundTop), w, s.sy(0) - s.sy(layout.groundTop));

  // Ручей в ямках
  for (let c = c0; c <= c1; c++) {
    if (layout.tiles[groundTopRow][c] !== '.') continue;
    const x = c;
    const topWater = 0.9;
    const wave = Math.sin(time * 3 + c * 1.3) * 0.06;
    // глубина ямки: светлая вода и гребешок волны
    fillWorld(ctx, s, x, 0, 1, layout.groundTop, pal.water);
    fillWorld(ctx, s, x, layout.groundTop - 1.25, 1, 1.3, 'rgba(120,190,225,0.45)');
    fillWorld(ctx, s, x, topWater + wave, 1, 0.22, pal.waterLight);
    // блик
    if (hash(c * 3.7) > 0.45) {
      const bx = s.sx(x + 0.25 + hash(c) * 0.4);
      const by = s.sy(topWater - 0.12 + Math.sin(time * 2.4 + c) * 0.05);
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fillRect(bx, by, 0.22 * scale, 0.06 * scale);
    }
  }

  // Тайлы земли и пеньки
  for (let r = 0; r < rows; r++) {
    for (let c = c0; c <= c1; c++) {
      if (layout.tiles[r][c] !== '#') continue;
      const topWorld = rows - r;
      const bottomWorld = topWorld - 1;
      fillWorld(ctx, s, c, bottomWorld, 1, 1, pal.soil);
      // лёгкая вариация и прожилки
      const h1 = hash(c * 13.1 + r * 7.7);
      if (h1 > 0.5) fillWorld(ctx, s, c + 0.12 + h1 * 0.3, bottomWorld + 0.2 + h1 * 0.35, 0.28, 0.1, pal.soilLine);
      if (h1 < 0.35) fillWorld(ctx, s, c + 0.5, bottomWorld + 0.55, 0.2, 0.08, pal.soilDark);
      const aboveEmpty = r === 0 || layout.tiles[r - 1][c] !== '#';
      if (aboveEmpty) {
        // травяная шапка
        fillWorld(ctx, s, c, topWorld - 0.3, 1, 0.3, pal.grassSide);
        fillWorld(ctx, s, c, topWorld - 0.14, 1, 0.14, pal.grassTop);
        // округлый выступ травы
        const px = s.sx(c);
        const py = s.sy(topWorld);
        ctx.fillStyle = pal.grassTop;
        roundRectPath(ctx, px - 0.05 * scale, py - 0.05 * scale, scale + 0.1 * scale, 0.36 * scale, 0.16 * scale);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(px + 0.08 * scale, py + 0.02 * scale, 0.5 * scale, 0.06 * scale);
        // травинки
        if (hash(c * 4.9 + r) > 0.55) {
          const gx = px + (0.2 + hash(c * 9.1) * 0.6) * scale;
          ctx.strokeStyle = pal.grassLight;
          ctx.lineWidth = Math.max(1, scale * 0.06);
          ctx.lineCap = 'round';
          for (let k = -1; k <= 1; k++) {
            ctx.beginPath();
            ctx.moveTo(gx, py);
            ctx.quadraticCurveTo(gx + k * 0.09 * scale, py - 0.18 * scale, gx + k * 0.16 * scale, py - 0.26 * scale);
            ctx.stroke();
          }
        }
        // цветочек
        const fl = hash(c * 6.3 + r * 2.1);
        if (fl > 0.84 && r === groundTopRow) {
          const fx = px + 0.3 * scale + fl * 0.3 * scale;
          const fy = py - 0.22 * scale;
          ellipse(ctx, fx, fy, 0.07 * scale, 0.07 * scale, fl > 0.92 ? '#ffd166' : '#ff9fb8');
          ellipse(ctx, fx, fy, 0.03 * scale, 0.03 * scale, '#fff8e1');
        }
      }
      // тонкая линия между блоками
      ctx.fillStyle = 'rgba(0,0,0,0.06)';
      ctx.fillRect(s.sx(c), s.sy(topWorld - 1), 0.025 * scale, scale);
    }
  }
}

function drawAcorn(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, time: number, phase: number, collected: boolean): void {
  if (collected) return;
  const bob = Math.sin(time * 3 + phase) * 0.08;
  const cy = y + bob;
  // свечение
  const glow = ctx.createRadialGradient(x, cy, 0.05 * scale, x, cy, 0.62 * scale);
  glow.addColorStop(0, 'rgba(255,224,120,0.5)');
  glow.addColorStop(1, 'rgba(255,224,120,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 0.7 * scale, cy - 0.7 * scale, 1.4 * scale, 1.4 * scale);
  // орешек
  ellipse(ctx, x, cy - 0.06 * scale, 0.24 * scale, 0.28 * scale, '#f0b24a');
  ellipse(ctx, x - 0.07 * scale, cy - 0.02 * scale, 0.07 * scale, 0.12 * scale, '#ffd98a');
  // шапочка
  roundRectPath(ctx, x - 0.27 * scale, cy - 0.34 * scale, 0.54 * scale, 0.2 * scale, 0.09 * scale);
  ctx.fillStyle = '#a8703c';
  ctx.fill();
  roundRectPath(ctx, x - 0.08 * scale, cy - 0.46 * scale, 0.16 * scale, 0.16 * scale, 0.06 * scale);
  ctx.fill();
}

function drawMergeGate(
  ctx: CanvasRenderingContext2D,
  s: Screen,
  sim: AdventureSimState,
  gateIndex: number,
  glade: AdventureGlade,
  gate: Extract<AdventureGate, { kind: 'merge' }>,
  time: number,
  quiet: boolean
): void {
  const { scale } = s.m;
  const gs = sim.gates[gateIndex];
  const parts = glade.mergePartX;
  if (!parts) return;
  const solved = gs.status === 'solved';
  const mergeStep = gs.mergeStep;

  const drawCard = (
    zoneX: number,
    letter: string,
    state: 'idle' | 'done' | 'next' | 'dim'
  ): void => {
    const cx = s.sx(zoneX);
    const groundY = s.sy(ADVENTURE_SIM.groundTop);
    const cardW = 1.45 * scale;
    const cardH = 1.45 * scale;
    const bob = !quiet && state === 'next' ? Math.sin(time * 5) * 0.07 * scale : 0;
    const cy = groundY - 2.35 * scale + bob;
    // столбик-подставка
    ctx.fillStyle = '#8d6238';
    roundRectPath(ctx, cx - 0.09 * scale, cy + cardH / 2 - 0.1 * scale, 0.18 * scale, groundY - (cy + cardH / 2) + 0.1 * scale, 0.06 * scale);
    ctx.fill();
    // ореол для следующей буквы
    if (state === 'next' || state === 'done') {
      const glowR = (state === 'next' ? 1.3 + Math.sin(time * 5) * 0.1 : 1.05) * scale;
      const glow = ctx.createRadialGradient(cx, cy, 0.2 * scale, cx, cy, glowR);
      glow.addColorStop(0, state === 'next' ? 'rgba(255,214,102,0.55)' : 'rgba(140,230,150,0.45)');
      glow.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(cx - glowR, cy - glowR, glowR * 2, glowR * 2);
    }
    // карточка
    ctx.save();
    ctx.shadowColor = 'rgba(60,40,20,0.25)';
    ctx.shadowBlur = 10 * (scale / 60);
    ctx.shadowOffsetY = 4 * (scale / 60);
    roundRectPath(ctx, cx - cardW / 2, cy - cardH / 2, cardW, cardH, 0.32 * scale);
    ctx.fillStyle = state === 'done' ? '#bff0b5' : state === 'next' ? '#fff3cf' : '#fffaf0';
    ctx.fill();
    ctx.restore();
    ctx.lineWidth = Math.max(2, 0.1 * scale);
    ctx.strokeStyle = state === 'done' ? '#57b567' : state === 'next' ? '#f0b23c' : '#d7b98a';
    roundRectPath(ctx, cx - cardW / 2, cy - cardH / 2, cardW, cardH, 0.32 * scale);
    ctx.stroke();
    // буква
    ctx.fillStyle = state === 'done' ? '#2f7a44' : '#3f3323';
    ctx.font = `900 ${Math.round(0.95 * scale)}px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(letter, cx, cy + 0.05 * scale);
    if (state === 'done') {
      ctx.fillStyle = '#2f7a44';
      ctx.beginPath();
      ctx.arc(cx + cardW / 2 - 0.16 * scale, cy - cardH / 2 + 0.16 * scale, 0.22 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(2, 0.07 * scale);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx + cardW / 2 - 0.27 * scale, cy - cardH / 2 + 0.16 * scale);
      ctx.lineTo(cx + cardW / 2 - 0.18 * scale, cy - cardH / 2 + 0.25 * scale);
      ctx.lineTo(cx + cardW / 2 - 0.04 * scale, cy - cardH / 2 + 0.07 * scale);
      ctx.stroke();
    }
  };

  if (solved) {
    const midX = (parts[0] + parts[1]) / 2;
    const cx = s.sx(midX);
    const groundY = s.sy(ADVENTURE_SIM.groundTop);
    const sinceSolved = time - gs.solvedAt;
    if (sinceSolved >= 0 && sinceSolved < 1.8 && !quiet) {
      // салют из искр над собранным слогом
      for (let k = 0; k < 10; k++) {
        const angle = (k / 10) * Math.PI * 2 + 0.4;
        const dist = (0.7 + sinceSolved * 2.2) * scale;
        const px = cx + Math.cos(angle) * dist;
        const py = groundY - 2.5 * scale + Math.sin(angle) * dist - sinceSolved * 0.6 * scale;
        ctx.globalAlpha = Math.max(0, 1 - sinceSolved / 1.8);
        ellipse(ctx, px, py, 0.11 * scale, 0.11 * scale, k % 2 ? '#ffd166' : '#7fd67a');
        ctx.globalAlpha = 1;
      }
    }
    // Карточка с готовым слогом
    const cardW = 2.5 * scale;
    const cardH = 1.6 * scale;
    const cy = groundY - 2.65 * scale + (quiet ? 0 : Math.sin(time * 2.4) * 0.05 * scale);
    ctx.fillStyle = '#8d6238';
    roundRectPath(ctx, cx - 0.11 * scale, cy + cardH / 2 - 0.1 * scale, 0.22 * scale, groundY - (cy + cardH / 2) + 0.1 * scale, 0.07 * scale);
    ctx.fill();
    const glow = ctx.createRadialGradient(cx, cy, 0.3 * scale, cx, cy, 2.1 * scale);
    glow.addColorStop(0, 'rgba(255,224,130,0.55)');
    glow.addColorStop(1, 'rgba(255,224,130,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - 2.2 * scale, cy - 2.2 * scale, 4.4 * scale, 4.4 * scale);
    roundRectPath(ctx, cx - cardW / 2, cy - cardH / 2, cardW, cardH, 0.36 * scale);
    ctx.fillStyle = '#fff6d8';
    ctx.fill();
    ctx.lineWidth = Math.max(2, 0.11 * scale);
    ctx.strokeStyle = '#f0b23c';
    ctx.stroke();
    ctx.fillStyle = '#7a4b17';
    ctx.font = `900 ${Math.round(1.05 * scale)}px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(gate.result, cx, cy + 0.05 * scale);
    return;
  }

  const states: Array<'idle' | 'done' | 'next' | 'dim'> = ['idle', 'idle'];
  if (mergeStep === 0) states[0] = 'next';
  else {
    states[0] = 'done';
    states[1] = 'next';
  }
  drawCard(parts[0], gate.parts[0], states[0]);
  drawCard(parts[1], gate.parts[1], states[1]);
}

function drawVineGate(
  ctx: CanvasRenderingContext2D,
  s: Screen,
  glade: AdventureGlade,
  gateState: AdventureSimState['gates'][number],
  time: number,
  quiet: boolean
): void {
  const { scale } = s.m;
  const groundY = s.sy(ADVENTURE_SIM.groundTop);
  const cx = s.sx(glade.barrierX);
  const solved = gateState.status === 'solved';

  if (solved) {
    // Открытые ворота: два столбика с лозами и сияющая арка
    const archGrad = ctx.createLinearGradient(cx, groundY - 3.2 * scale, cx, groundY);
    archGrad.addColorStop(0, 'rgba(255,240,170,0.5)');
    archGrad.addColorStop(1, 'rgba(255,240,170,0)');
    ctx.fillStyle = archGrad;
    ctx.fillRect(cx - 0.95 * scale, groundY - 3.3 * scale, 1.9 * scale, 3.3 * scale);
    for (const side of [-1, 1]) {
      const px = cx + side * 1.05 * scale;
      ctx.fillStyle = '#a8734a';
      roundRectPath(ctx, px - 0.14 * scale, groundY - 2.7 * scale, 0.28 * scale, 2.75 * scale, 0.1 * scale);
      ctx.fill();
      // лоза на столбике
      ctx.strokeStyle = '#62b36b';
      ctx.lineWidth = Math.max(2, 0.09 * scale);
      ctx.beginPath();
      ctx.moveTo(px - side * 0.12 * scale, groundY - 0.2 * scale);
      ctx.quadraticCurveTo(px + side * 0.45 * scale, groundY - 1.2 * scale, px - side * 0.2 * scale, groundY - 2.5 * scale);
      ctx.stroke();
      ellipse(ctx, px + side * 0.22 * scale, groundY - 2.55 * scale, 0.22 * scale, 0.13 * scale, '#7fd67a', side * 0.5);
      ellipse(ctx, px - side * 0.18 * scale, groundY - 1.55 * scale, 0.2 * scale, 0.12 * scale, '#9fe28a', -side * 0.5);
    }
    // верхняя перекладина-веточка
    ctx.strokeStyle = '#8d6238';
    ctx.lineWidth = Math.max(3, 0.18 * scale);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 1.25 * scale, groundY - 2.85 * scale);
    ctx.quadraticCurveTo(cx, groundY - 3.5 * scale, cx + 1.25 * scale, groundY - 2.85 * scale);
    ctx.stroke();
    // стрелка-указатель «путь открыт»
    if (!quiet) {
      const bob = Math.sin(time * 4) * 0.08 * scale;
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.moveTo(cx + 0.38 * scale, groundY - 1.85 * scale + bob);
      ctx.lineTo(cx + 0.78 * scale, groundY - 1.55 * scale + bob);
      ctx.lineTo(cx + 0.38 * scale, groundY - 1.25 * scale + bob);
      ctx.closePath();
      ctx.fill();
    }
    return;
  }

  // Закрытые ворота знаний: живая изгородь с замком-бутоном
  const pulse = gateState.armed && !quiet ? Math.sin(time * 4) * 0.05 : 0;
  const k = 1 + pulse;
  const bushR = 0.78 * scale * k;
  const centers: Array<[number, number, string]> = [
    [0, 0.55, '#5aab63'],
    [-0.52, 0.95, '#63b96c'],
    [0.52, 0.95, '#4f9f5c'],
    [0, 1.5, '#5eb568'],
    [-0.5, 1.9, '#57aa63'],
    [0.5, 1.9, '#68bd6e'],
    [0, 2.45, '#5fb269'],
  ];
  for (const [ox, oy, color] of centers) {
    ellipse(ctx, cx + ox * scale, groundY - oy * scale, bushR, bushR * 0.95, color);
  }
  // листочки и ягодки
  for (let i = 0; i < 9; i++) {
    const lx = cx + (hash(i * 3.3 + glade.index) - 0.5) * 1.55 * scale;
    const ly = groundY - (0.45 + hash(i * 5.1 + 2) * 2.5) * scale;
    ellipse(ctx, lx, ly, 0.2 * scale, 0.11 * scale, i % 3 === 0 ? '#8fe08a' : '#3f8f56', (hash(i) - 0.5) * 1.6);
  }
  // табличка с замочком
  const signY = groundY - 1.55 * scale;
  roundRectPath(ctx, cx - 0.62 * scale, signY - 0.56 * scale, 1.24 * scale, 1.12 * scale, 0.3 * scale);
  ctx.fillStyle = '#fff7e6';
  ctx.fill();
  ctx.lineWidth = Math.max(2, 0.09 * scale);
  ctx.strokeStyle = '#d7a85c';
  ctx.stroke();
  // замочек
  ctx.strokeStyle = '#b9822f';
  ctx.lineWidth = Math.max(3, 0.12 * scale);
  ctx.beginPath();
  ctx.arc(cx, signY - 0.12 * scale, 0.2 * scale, Math.PI, 0);
  ctx.stroke();
  roundRectPath(ctx, cx - 0.3 * scale, signY - 0.14 * scale, 0.6 * scale, 0.48 * scale, 0.12 * scale);
  ctx.fillStyle = '#ffc94d';
  ctx.fill();
  ellipse(ctx, cx, signY + 0.06 * scale, 0.06 * scale, 0.08 * scale, '#8a5a13');
}

function drawFinishArch(ctx: CanvasRenderingContext2D, s: Screen, finishX: number, time: number, quiet: boolean): void {
  const { scale } = s.m;
  const cx = s.sx(finishX);
  const groundY = s.sy(ADVENTURE_SIM.groundTop);
  // столбы
  for (const side of [-1, 1]) {
    const px = cx + side * 1.3 * scale;
    ctx.fillStyle = '#a8734a';
    roundRectPath(ctx, px - 0.16 * scale, groundY - 3.5 * scale, 0.32 * scale, 3.55 * scale, 0.1 * scale);
    ctx.fill();
    ctx.fillStyle = '#c58e5c';
    roundRectPath(ctx, px - 0.16 * scale, groundY - 3.5 * scale, 0.12 * scale, 3.55 * scale, 0.08 * scale);
    ctx.fill();
  }
  // арка
  ctx.strokeStyle = '#b47c4c';
  ctx.lineWidth = Math.max(4, 0.3 * scale);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 1.35 * scale, groundY - 3.4 * scale);
  ctx.quadraticCurveTo(cx, groundY - 4.3 * scale, cx + 1.35 * scale, groundY - 3.4 * scale);
  ctx.stroke();
  // флажки-гирлянда
  for (let i = 0; i < 7; i++) {
    const t = (i + 0.5) / 7;
    const fx = cx - 1.3 * scale + t * 2.6 * scale;
    const fy = groundY - 3.45 * scale - Math.sin(t * Math.PI) * 0.55 * scale;
    ctx.fillStyle = ['#ff8fa3', '#ffd166', '#7fd3f0', '#9fe28a'][i % 4];
    ctx.beginPath();
    ctx.moveTo(fx - 0.16 * scale, fy);
    ctx.lineTo(fx + 0.16 * scale, fy);
    ctx.lineTo(fx, fy + 0.36 * scale);
    ctx.closePath();
    ctx.fill();
  }
  // табличка «Финиш»
  const cardW = 2.15 * scale;
  const cardH = 0.95 * scale;
  const sy = groundY - 4.55 * scale + (quiet ? 0 : Math.sin(time * 2.2) * 0.05 * scale);
  roundRectPath(ctx, cx - cardW / 2, sy - cardH / 2, cardW, cardH, 0.3 * scale);
  ctx.fillStyle = '#fff6dc';
  ctx.fill();
  ctx.lineWidth = Math.max(2, 0.1 * scale);
  ctx.strokeStyle = '#f0b23c';
  ctx.stroke();
  ctx.fillStyle = '#7a4b17';
  ctx.font = `900 ${Math.round(0.56 * scale)}px ${FONT_STACK}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Финиш', cx, sy + 0.04 * scale);
  // звёздочка на арке
  ellipse(ctx, cx, groundY - 3.95 * scale, 0.28 * scale, 0.28 * scale, '#ffd166');
}

function drawFox(ctx: CanvasRenderingContext2D, s: Screen, sim: AdventureSimState, time: number): void {
  const { scale } = s.m;
  const p = sim.player;
  const px = s.sx(p.x);
  const py = s.sy(p.y);
  if (p.y < -1.2) return; // упал в ямку — уже не видно
  const running = p.grounded && Math.abs(p.vx) > 0.45;
  const stride = running ? Math.sin(p.animT * 15) : 0;
  const bob = running ? Math.abs(Math.sin(p.animT * 15)) * 0.045 : Math.sin(time * 2.2) * 0.02;
  const squash = p.grounded && p.landT > 0 ? 1 - Math.min(0.2, p.landT * 1.4) : 1;
  const blink = Math.sin(time * 1.9 + 1.3) > 0.985;

  // тень на земле
  const groundY = s.sy(ADVENTURE_SIM.groundTop);
  if (p.y > 1.6) {
    const shadowScale = Math.max(0.45, 1 - (p.y - ADVENTURE_SIM.groundTop) * 0.16);
    ctx.globalAlpha = 0.22 * Math.min(1, shadowScale + 0.2);
    ellipse(ctx, px, groundY + 0.06 * scale, 0.52 * scale * shadowScale, 0.15 * scale * shadowScale, '#1d2a1c');
    ctx.globalAlpha = 1;
  }

  ctx.save();
  ctx.translate(px, py);
  ctx.scale(p.facing * scale, scale);
  if (!p.grounded) {
    // лёгкий наклон в прыжке
    ctx.rotate(Math.max(-0.12, Math.min(0.12, -p.vy * 0.012)));
  }
  const air = !p.grounded;
  const bodyLift = bob;
  ctx.scale(1, squash);

  // хвост (позади тела, слева при взгляде вправо)
  const wag = Math.sin(time * 5 + p.animT * 2) * 0.18 + (air ? 0.35 : 0);
  ctx.save();
  ctx.translate(-0.26, -0.5 + bodyLift * 0.4);
  ctx.rotate(-0.42 - wag);
  ellipse(ctx, -0.34, 0.02, 0.42, 0.22, FOX.fur);
  ellipse(ctx, -0.62, -0.02, 0.2, 0.17, FOX.cream);
  ctx.restore();

  // задние лапки
  const legY = -0.12;
  const leftLegX = -0.14 + (running ? stride * 0.13 : air ? -0.08 : 0);
  const rightLegX = 0.16 - (running ? stride * 0.13 : air ? 0.1 : 0);
  const legLift = air ? 0.06 : 0;
  roundRectPath(ctx, leftLegX - 0.09, legY - 0.02, 0.2, 0.28 - legLift, 0.08);
  ctx.fillStyle = FOX.furDark;
  ctx.fill();
  roundRectPath(ctx, rightLegX - 0.09, legY - 0.02, 0.2, 0.28 - legLift, 0.08);
  ctx.fill();

  // туловище
  const bodyY = -0.72 + bodyLift + (air ? -0.03 : 0);
  roundRectPath(ctx, -0.36, bodyY, 0.74, 0.56, 0.26);
  ctx.fillStyle = FOX.fur;
  ctx.fill();
  // животик
  ellipse(ctx, 0.12, bodyY + 0.32, 0.25, 0.2, FOX.cream);
  // шарфик
  roundRectPath(ctx, -0.18, bodyY - 0.02, 0.52, 0.15, 0.075);
  ctx.fillStyle = FOX.scarf;
  ctx.fill();
  ctx.save();
  ctx.translate(-0.16, bodyY + 0.08);
  ctx.rotate(0.55 + (air ? 0.5 : Math.sin(time * 7 + p.animT * 4) * 0.14 + stride * 0.18));
  roundRectPath(ctx, -0.38, -0.06, 0.4, 0.13, 0.06);
  ctx.fillStyle = FOX.scarfDark;
  ctx.fill();
  ctx.restore();

  // голова
  const headX = 0.16;
  const headY = -1.14 + bodyLift + (air ? -0.02 : 0);
  const headR = 0.33;
  // ушки
  for (const [ex, tilt] of [
    [-0.2, -0.32],
    [0.14, 0.2],
  ] as Array<[number, number]>) {
    ctx.save();
    ctx.translate(headX + ex, headY - headR * 0.72);
    ctx.rotate(tilt + (air ? 0.12 : Math.sin(time * 3) * 0.03));
    ctx.beginPath();
    ctx.moveTo(-0.16, 0.05);
    ctx.lineTo(0.02, -0.38);
    ctx.lineTo(0.18, 0.05);
    ctx.closePath();
    ctx.fillStyle = FOX.fur;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-0.08, 0.02);
    ctx.lineTo(0.02, -0.24);
    ctx.lineTo(0.11, 0.02);
    ctx.closePath();
    ctx.fillStyle = FOX.earInner;
    ctx.fill();
    ctx.restore();
  }
  // мордочка
  ellipse(ctx, headX, headY, headR, headR * 0.94, FOX.fur);
  // щёчки и мордочка (белые)
  ellipse(ctx, headX + 0.13, headY + 0.12, 0.22, 0.17, FOX.cream);
  ellipse(ctx, headX - 0.16, headY + 0.14, 0.15, 0.13, FOX.cream);
  // носик
  ellipse(ctx, headX + 0.31, headY + 0.08, 0.065, 0.055, FOX.nose);
  // глазик
  if (blink) {
    ctx.strokeStyle = FOX.eye;
    ctx.lineWidth = 0.045;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(headX + 0.04, headY - 0.04);
    ctx.lineTo(headX + 0.16, headY - 0.04);
    ctx.stroke();
  } else {
    ellipse(ctx, headX + 0.1, headY - 0.04, 0.07, 0.085, FOX.eye);
    ellipse(ctx, headX + 0.125, headY - 0.075, 0.028, 0.03, '#ffffff');
  }
  // румянец
  ellipse(ctx, headX - 0.06, headY + 0.1, 0.07, 0.045, 'rgba(255,150,130,0.5)');
  ctx.restore();
}

function drawOwl(ctx: CanvasRenderingContext2D, s: Screen, layout: AdventureLevelLayout, sim: AdventureSimState, time: number): void {
  const { scale } = s.m;
  const p = sim.player;
  const active = sim.activeGateIndex;
  let wx: number;
  let wy: number;
  let flip: 1 | -1;
  if (active >= 0) {
    const glade = layout.glades[active];
    wx = glade.barrierX - 2.3;
    wy = ADVENTURE_SIM.groundTop + 4.0;
    flip = 1;
  } else {
    flip = p.facing;
    wx = p.x + (p.facing === 1 ? -1.9 : 1.9);
    wy = p.y + 2.75;
  }
  // Не даём Умке улететь за край экрана, когда Тиша у левой границы.
  const edgeMargin = 1.45 * scale;
  let x = s.sx(wx);
  if (x < edgeMargin) x = edgeMargin;
  if (x > s.m.w - edgeMargin) x = s.m.w - edgeMargin;
  const y = s.sy(wy) + Math.sin(time * 2.3) * 0.16 * scale;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flip * scale, scale);
  // крылья
  const flap = Math.sin(time * 9) * 0.45;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * 0.34, -0.05);
    ctx.rotate(side * (0.35 + flap));
    ellipse(ctx, side * 0.22, 0.05, 0.34, 0.17, OWL.wing);
    ctx.restore();
  }
  // тельце
  ellipse(ctx, 0, 0, 0.42, 0.46, OWL.body);
  ellipse(ctx, 0, 0.12, 0.28, 0.3, OWL.belly);
  // ушки-пёрышки
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 0.16, -0.38);
    ctx.lineTo(side * 0.34, -0.58);
    ctx.lineTo(side * 0.36, -0.28);
    ctx.closePath();
    ctx.fillStyle = OWL.wing;
    ctx.fill();
  }
  // глаза
  for (const side of [-1, 1]) {
    ellipse(ctx, side * 0.17, -0.1, 0.16, 0.17, OWL.eyeWhite);
    ellipse(ctx, side * 0.17 + 0.03, -0.1, 0.075, 0.085, OWL.pupil);
    ellipse(ctx, side * 0.17 + 0.055, -0.13, 0.026, 0.03, '#ffffff');
  }
  // клюв
  ctx.beginPath();
  ctx.moveTo(-0.07, 0.04);
  ctx.lineTo(0.07, 0.04);
  ctx.lineTo(0, 0.18);
  ctx.closePath();
  ctx.fillStyle = OWL.beak;
  ctx.fill();
  // лапки
  for (const side of [-1, 1]) {
    ellipse(ctx, side * 0.14, 0.46, 0.08, 0.06, OWL.beak);
  }
  ctx.restore();
}

function drawSigns(ctx: CanvasRenderingContext2D, s: Screen, layout: AdventureLevelLayout, time: number, quiet: boolean): void {
  const { scale } = s.m;
  // Небольшие указатели у входа на каждую поляну
  for (let i = 0; i < layout.glades.length; i++) {
    const glade = layout.glades[i];
    const x = s.sx(glade.x0 + 1.15);
    if (x < -3 * scale || x > s.m.w + 3 * scale) continue;
    const groundY = s.sy(ADVENTURE_SIM.groundTop);
    ctx.fillStyle = '#9a6e45';
    roundRectPath(ctx, x - 0.07 * scale, groundY - 1.15 * scale, 0.14 * scale, 1.2 * scale, 0.05 * scale);
    ctx.fill();
    roundRectPath(ctx, x - 0.43 * scale, groundY - 1.7 * scale, 0.86 * scale, 0.66 * scale, 0.2 * scale);
    ctx.fillStyle = '#f6dfae';
    ctx.fill();
    ctx.lineWidth = Math.max(2, 0.07 * scale);
    ctx.strokeStyle = '#c59155';
    ctx.stroke();
    ctx.fillStyle = '#7a4b17';
    ctx.font = `900 ${Math.round(0.42 * scale)}px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(i + 1), x, groundY - 1.36 * scale);
    // кустик у таблички
    const bushX = s.sx(glade.x0 + 0.45);
    const sway = quiet ? 0 : Math.sin(time * 1.8 + i) * 0.02 * scale;
    ellipse(ctx, bushX + sway, groundY - 0.22 * scale, 0.34 * scale, 0.26 * scale, '#74c17a');
    ellipse(ctx, bushX + 0.24 * scale + sway, groundY - 0.18 * scale, 0.26 * scale, 0.2 * scale, '#8bd48a');
    ellipse(ctx, bushX - 0.22 * scale - sway, groundY - 0.16 * scale, 0.22 * scale, 0.18 * scale, '#64b36c');
  }
}

function drawGateColumns(ctx: CanvasRenderingContext2D, s: Screen, layout: AdventureLevelLayout, time: number, quiet: boolean): void {
  // Декоративные цветы на полянах (за героем)
  const { scale } = s.m;
  for (let i = 0; i < layout.glades.length; i++) {
    const glade = layout.glades[i];
    for (let k = 0; k < 5; k++) {
      const wx = glade.x0 + 1.7 + hash(i * 7.3 + k * 2.9) * (ADVENTURE_SIM.gladeWidth - 3);
      const x = s.sx(wx);
      if (x < -scale || x > s.m.w + scale) continue;
      const groundY = s.sy(ADVENTURE_SIM.groundTop);
      const stemH = (0.28 + hash(k + i) * 0.18) * scale;
      ctx.strokeStyle = '#5fae63';
      ctx.lineWidth = Math.max(1.5, 0.05 * scale);
      ctx.beginPath();
      ctx.moveTo(x, groundY);
      ctx.lineTo(x + (quiet ? 0 : Math.sin(time * 2 + k + i) * 0.03 * scale), groundY - stemH);
      ctx.stroke();
      const colors = ['#ff9fb8', '#ffd166', '#ffffff', '#b79cff'];
      ellipse(ctx, x, groundY - stemH, 0.11 * scale, 0.11 * scale, colors[(k + i) % colors.length]);
      ellipse(ctx, x, groundY - stemH, 0.045 * scale, 0.045 * scale, '#fff3c4');
    }
  }
}

export interface AdventureRenderOptions {
  width: number;
  height: number;
  /** Если true — меньше анимаций (настройка «спокойные анимации»). */
  quiet?: boolean;
}

export function renderAdventureScene(
  ctx: CanvasRenderingContext2D,
  layout: AdventureLevelLayout,
  sim: AdventureSimState,
  camX: number,
  time: number,
  opts: AdventureRenderOptions
): void {
  const m = getAdventureViewMetrics(opts.width, opts.height);
  const quiet = opts.quiet === true;
  const clampedCam = clampAdventureCameraX(layout, camX, m.viewW);
  const s = makeScreen(m, clampedCam, layout.groundTop);
  const spec: AdventureLevelSpec = layout.spec;
  const pal = PALETTES[spec.theme] ?? PALETTES.meadow;

  drawSky(ctx, s, pal, time, quiet);
  drawHills(ctx, s, pal);
  drawMidTrees(ctx, s, pal);
  drawGateColumns(ctx, s, layout, time, quiet);
  drawGround(ctx, s, layout, pal, time);
  drawSigns(ctx, s, layout, time, quiet);

  // Жёлуди
  for (const acorn of layout.acorns) {
    const x = s.sx(acorn.x);
    if (x < -m.scale || x > m.w + m.scale) continue;
    drawAcorn(ctx, x, s.sy(acorn.y), m.scale, time, acorn.x, !!sim.acorns[acorn.id]);
  }

  // Ворота знаний и мост-слияние
  for (let i = 0; i < spec.gates.length; i++) {
    const gate = spec.gates[i];
    const glade = layout.glades[i];
    const gx = s.sx(glade.barrierX);
    if (gate.kind === 'merge') {
      if (gx > -8 * m.scale && gx < m.w + 8 * m.scale) {
        drawMergeGate(ctx, s, sim, i, glade, gate, time, quiet);
      }
      // за мостом-слиянием тоже стоят маленькие открытые ворота
      drawVineGate(ctx, s, glade, sim.gates[i], time, quiet);
    } else if (gx > -6 * m.scale && gx < m.w + 6 * m.scale) {
      drawVineGate(ctx, s, glade, sim.gates[i], time, quiet);
    }
  }

  // Финишная арка
  const fx = s.sx(layout.finishX);
  if (fx > -6 * m.scale && fx < m.w + 6 * m.scale) {
    drawFinishArch(ctx, s, layout.finishX, time, quiet);
  }

  // Герой и Умка
  drawFox(ctx, s, sim, time);
  drawOwl(ctx, s, layout, sim, time);

  // Лёгкая виньетка по краям, чтобы середина читалась
  const edge = ctx.createRadialGradient(m.w / 2, m.h / 2, m.h * 0.45, m.w / 2, m.h / 2, m.w * 0.72);
  edge.addColorStop(0, 'rgba(0,0,0,0)');
  edge.addColorStop(1, 'rgba(20,40,30,0.16)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, m.w, m.h);
}
