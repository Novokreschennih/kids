import { getAdventureGateRound, type AdventureGate, type AdventureLevelSpec, type AdventureOption, type AdventureWorldPickGate } from '../engine/adventure';
import { ILLUSTRATION_IMAGE_MAP } from '../utils/illustrationMap';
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
/** Нижняя граница кадра в мировых координатах: чуть ниже земли (groundTop = 2). */
const ADVENTURE_VIEW_BOTTOM_Y = -0.2;
/** На горизонтальном телефоне уменьшаем обзор, чтобы лиса, буквы и ворота были крупнее. */
export const ADVENTURE_COMPACT_VIEW_HEIGHT = 8.8;
export const ADVENTURE_COMPACT_MAX_HEIGHT = 520;

export interface AdventureViewMetrics {
  scale: number;
  viewW: number;
  w: number;
  h: number;
  /** Мировой Y, который проецируется в вертикальный центр canvas. */
  centerY: number;
}

export function getAdventureViewMetrics(width: number, height: number): AdventureViewMetrics {
  const viewHeight =
    height > 0 && height <= ADVENTURE_COMPACT_MAX_HEIGHT
      ? ADVENTURE_COMPACT_VIEW_HEIGHT
      : ADVENTURE_VIEW_HEIGHT;
  const scale = height / viewHeight;
  return {
    scale,
    viewW: width / scale,
    w: width,
    h: height,
    centerY: viewHeight / 2 + ADVENTURE_VIEW_BOTTOM_Y,
  };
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
  const { scale, w, h, centerY } = metrics;
  return {
    x: camX + (screenX - w / 2) / scale,
    y: centerY - (screenY - h / 2) / scale,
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
  rock: string;
  rockDark: string;
  rockLight: string;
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
    grassTop: '#a8e17e', grassLight: '#c8f19c', grassSide: '#74bf63', soil: '#c08e5f', soilDark: '#9c6e4a', soilLine: '#a97c55', rock: '#9aa5ad', rockDark: '#707c88', rockLight: '#c3ccd1',
    water: '#7fd4f0', waterLight: '#c4f0ff', wood: '#c8965c', woodDark: '#8f6238', accent: '#ffd166',
  },
  forest: {
    skyTop: '#78c4f2', skyMid: '#b9e6f6', skyBottom: '#e7f7db', sun: '#fff0a6', cloud: '#f7fdff',
    hillFar: '#aad99b', hillNear: '#80c588', treeFar: '#5fa877', treeNear: '#408a64', treeTrunk: '#7a5c45',
    grassTop: '#90d377', grassLight: '#b6ea98', grassSide: '#5eb35f', soil: '#aa7f58', soilDark: '#845f43', soilLine: '#946b4c', rock: '#9aa5ad', rockDark: '#707c88', rockLight: '#c3ccd1',
    water: '#6fc9e6', waterLight: '#b9e9f7', wood: '#b98852', woodDark: '#835a33', accent: '#ffd166',
  },
  glade: {
    skyTop: '#9ddaff', skyMid: '#e3f4ff', skyBottom: '#fff6e0', sun: '#ffe07a', cloud: '#ffffff',
    hillFar: '#d2e9a6', hillNear: '#abd994', treeFar: '#86ca7e', treeNear: '#60ae6a', treeTrunk: '#8f6c4d',
    grassTop: '#b3e27c', grassLight: '#d5f3a2', grassSide: '#7cc25f', soil: '#c79466', soilDark: '#a0714c', soilLine: '#af7f59', rock: '#9aa5ad', rockDark: '#707c88', rockLight: '#c3ccd1',
    water: '#82d8ee', waterLight: '#c8f1fb', wood: '#cf9d62', woodDark: '#966639', accent: '#ffcf5c',
  },
  stream: {
    skyTop: '#84d1f0', skyMid: '#c6eef5', skyBottom: '#e9f9ec', sun: '#ffe98f', cloud: '#ffffff',
    hillFar: '#a6dcc7', hillNear: '#7fc9af', treeFar: '#5fae9b', treeNear: '#438f86', treeTrunk: '#7f6650',
    grassTop: '#95d887', grassLight: '#bcecab', grassSide: '#61b670', soil: '#ae8a64', soilDark: '#88694b', soilLine: '#98775a', rock: '#9aa5ad', rockDark: '#707c88', rockLight: '#c3ccd1',
    water: '#5fc6e8', waterLight: '#b4eafc', wood: '#bd8d57', woodDark: '#886036', accent: '#ffd166',
  },
  hill: {
    skyTop: '#a4c6ff', skyMid: '#d8e3ff', skyBottom: '#ffe9d3', sun: '#ffd98a', cloud: '#fffaf5',
    hillFar: '#c7c5f0', hillNear: '#a2abdf', treeFar: '#7e9dc9', treeNear: '#5e80b1', treeTrunk: '#776a7e',
    grassTop: '#a9da8e', grassLight: '#cbeeaf', grassSide: '#78bb73', soil: '#b78e6c', soilDark: '#8f6c55', soilLine: '#9f7a60', rock: '#9aa5ad', rockDark: '#707c88', rockLight: '#c3ccd1',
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

const ILLUSTRATION_IMAGE_CACHE = new Map<string, HTMLImageElement>();

function getIllustrationImage(key: AdventureOption['iconKey']): HTMLImageElement | null {
  if (!key) return null;
  const src = ILLUSTRATION_IMAGE_MAP[key];
  if (!src || typeof Image === 'undefined') return null;
  let image = ILLUSTRATION_IMAGE_CACHE.get(src);
  if (!image) {
    image = new Image();
    image.decoding = 'async';
    image.src = src;
    ILLUSTRATION_IMAGE_CACHE.set(src, image);
  }
  return image.complete && image.naturalWidth > 0 ? image : null;
}

function drawRoundImage(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  cx: number,
  cy: number,
  radius: number
): void {
  const ratio = Math.max((radius * 2) / image.naturalWidth, (radius * 2) / image.naturalHeight);
  const dw = image.naturalWidth * ratio;
  const dh = image.naturalHeight * ratio;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(image, cx - dw / 2, cy - dh / 2, dw, dh);
  ctx.restore();
}

function drawOptionFace(
  ctx: CanvasRenderingContext2D,
  option: AdventureOption,
  picture: boolean,
  cx: number,
  cy: number,
  radius: number
): void {
  ctx.save();
  if (picture) {
    const image = getIllustrationImage(option.iconKey);
    if (image) {
      drawRoundImage(ctx, image, cx, cy, radius);
    } else {
      ctx.fillStyle = '#fff9ed';
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4a3721';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `${Math.round(radius * 1.25)}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
      ctx.fillText(option.emoji ?? '❔', cx, cy + radius * 0.06);
    }
  } else {
    ctx.fillStyle = '#fff9ed';
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
    const len = option.label.length;
    const fontScale = len <= 1 ? 1.55 : len === 2 ? 1.12 : len === 3 ? 0.86 : 0.7;
    ctx.fillStyle = '#45321f';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${Math.round(radius * fontScale)}px ${FONT_STACK}`;
    ctx.fillText(option.label, cx, cy + radius * 0.05);
  }
  ctx.restore();
}

function drawOptionLabel(
  ctx: CanvasRenderingContext2D,
  label: string,
  cx: number,
  cy: number,
  scale: number,
  size = 1
): void {
  ctx.save();
  ctx.font = `900 ${Math.round(0.26 * scale * size)}px ${FONT_STACK}`;
  const textW = ctx.measureText(label).width;
  const pw = Math.max(0.94 * scale * size, textW + 0.38 * scale * size);
  const ph = 0.36 * scale * size;
  roundRectPath(ctx, cx - pw / 2, cy - ph / 2, pw, ph, ph / 2);
  ctx.fillStyle = 'rgba(255,250,240,0.97)';
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, 0.045 * scale * size);
  ctx.strokeStyle = '#d7b98a';
  ctx.stroke();
  ctx.fillStyle = '#4f3b28';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, cx, cy + 0.015 * scale * size);
  ctx.restore();
}

interface Screen {
  m: AdventureViewMetrics;
  camX: number;
  sx: (x: number) => number;
  sy: (y: number) => number;
  groundScreenY: number;
}

function makeScreen(m: AdventureViewMetrics, camX: number, groundTop: number): Screen {
  const sx = (x: number) => (x - camX) * m.scale + m.w / 2;
  const sy = (y: number) => m.h / 2 - (y - m.centerY) * m.scale;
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

  // Мягкое солнце и тёплые лучи
  const sunX = w * 0.82 - (s.camX * 0.03 * s.m.scale) % (w * 0.4);
  const sunY = h * 0.17;
  const sunR = h * 0.08;
  const glow = ctx.createRadialGradient(sunX, sunY, sunR * 0.4, sunX, sunY, sunR * 3.4);
  glow.addColorStop(0, 'rgba(255,240,175,0.62)');
  glow.addColorStop(0.5, 'rgba(255,245,205,0.18)');
  glow.addColorStop(1, 'rgba(255,236,160,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - sunR * 3.5, sunY - sunR * 3.5, sunR * 7, sunR * 7);

  if (!quiet) {
    ctx.save();
    ctx.translate(sunX, sunY);
    ctx.rotate(time * 0.04);
    const rayGrad = ctx.createRadialGradient(0, 0, sunR * 0.6, 0, 0, sunR * 4.2);
    rayGrad.addColorStop(0, 'rgba(255, 248, 210, 0.2)');
    rayGrad.addColorStop(1, 'rgba(255, 248, 210, 0)');
    ctx.fillStyle = rayGrad;
    for (let i = 0; i < 6; i++) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-sunR * 0.36, sunR * 4.2);
      ctx.lineTo(sunR * 0.36, sunR * 4.2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  ellipse(ctx, sunX, sunY, sunR, sunR, pal.sun);
  ellipse(ctx, sunX - sunR * 0.22, sunY - sunR * 0.22, sunR * 0.55, sunR * 0.45, 'rgba(255,255,240,0.45)');

  // Пышные облака с тёплой подсветкой (лёгкий параллакс)
  const drift = quiet ? 0 : time * 0.22;
  for (let i = 0; i < 6; i++) {
    const wx = i * 9.5 + hash(i * 3.1) * 4 - drift;
    const px = ((wx - s.camX * 0.14) * s.m.scale) % (w + 280);
    const x = px < -140 ? px + w + 280 : px;
    const y = h * (0.11 + hash(i * 5.7) * 0.2);
    const k = s.m.scale * (0.7 + hash(i * 2.3) * 0.45);
    // лёгкая нижняя тень
    ctx.fillStyle = 'rgba(220,235,245,0.65)';
    ctx.beginPath();
    ctx.arc(x + 0.08 * k, y + 0.16 * k, 0.52 * k, 0, Math.PI * 2);
    ctx.arc(x + 0.62 * k, y + 0.22 * k, 0.48 * k, 0, Math.PI * 2);
    ctx.arc(x + 1.15 * k, y + 0.14 * k, 0.42 * k, 0, Math.PI * 2);
    ctx.fill();
    // пушистая белая верхушка
    ctx.fillStyle = 'rgba(255,253,248,0.92)';
    ctx.beginPath();
    ctx.arc(x, y, 0.54 * k, 0, Math.PI * 2);
    ctx.arc(x + 0.56 * k, y - 0.18 * k, 0.45 * k, 0, Math.PI * 2);
    ctx.arc(x + 1.12 * k, y + 0.02 * k, 0.46 * k, 0, Math.PI * 2);
    ctx.arc(x + 0.55 * k, y + 0.16 * k, 0.48 * k, 0, Math.PI * 2);
    ctx.fill();
  }

  // Летящие золотистые пылинки/одуванчики для сказочной атмосферы
  if (!quiet) {
    for (let i = 0; i < 14; i++) {
      const base = ((i * 53 + hash(i * 9.3) * 140 - s.camX * 0.3 * s.m.scale + time * (8 + (i % 5) * 3)) % (w + 60));
      const x = base < -30 ? base + w + 60 : base;
      const y = h * (0.18 + hash(i * 4.7) * 0.55) + Math.sin(time * (1.2 + (i % 3) * 0.4) + i) * 10;
      const r = 1.6 + (i % 3) * 0.85;
      ctx.globalAlpha = 0.28 + 0.24 * Math.sin(time * 2 + i * 1.7);
      ellipse(ctx, x, y, r, r, '#fff9d6');
    }
    ctx.globalAlpha = 1;
  }
}

function drawHills(ctx: CanvasRenderingContext2D, s: Screen, pal: Palette, theme: string): void {
  const { scale } = s.m;
  const horizon = s.groundScreenY + scale * 0.42;
  const cf = s.camX;
  // Дальние холмы
  for (let i = -3; i < 16; i++) {
    const center = (i * 6.5 - cf * 0.16) * scale + s.m.w / 2;
    if (center < -6 * scale || center > s.m.w + 6 * scale) continue;
    const rx = (4.6 + hash(i * 1.7) * 1.8) * scale;
    const ry = (2.35 + hash(i * 3.9) * 1.5) * scale;
    ellipse(ctx, center, horizon, rx, ry, pal.hillFar);
    ellipse(ctx, center - rx * 0.18, horizon - ry * 0.45, rx * 0.58, ry * 0.42, 'rgba(255,255,245,0.16)');
  }

  // Сказочный дальний ориентир (домики / башенка замка / мельница)
  const landmarkX = (22 - cf * 0.2) * scale + s.m.w / 2;
  if (landmarkX > -5 * scale && landmarkX < s.m.w + 5 * scale) {
    const baseY = horizon - 1.55 * scale;
    ctx.save();
    ctx.globalAlpha = 0.52;
    if (theme === 'glade' || theme === 'hill') {
      // Далёкая башенка сказочного замка
      ctx.fillStyle = pal.treeFar;
      roundRectPath(ctx, landmarkX - 0.55 * scale, baseY - 1.7 * scale, 1.1 * scale, 2.1 * scale, 0.12 * scale);
      ctx.fill();
      ctx.fillStyle = '#c88378';
      ctx.beginPath();
      ctx.moveTo(landmarkX - 0.72 * scale, baseY - 1.65 * scale);
      ctx.lineTo(landmarkX, baseY - 2.85 * scale);
      ctx.lineTo(landmarkX + 0.72 * scale, baseY - 1.65 * scale);
      ctx.closePath();
      ctx.fill();
      ellipse(ctx, landmarkX, baseY - 0.9 * scale, 0.15 * scale, 0.22 * scale, '#fff3c4');
    } else {
      // Уютный лесной домик на холме
      ctx.fillStyle = '#d9c6a3';
      roundRectPath(ctx, landmarkX - 0.72 * scale, baseY - 0.8 * scale, 1.44 * scale, 1.1 * scale, 0.1 * scale);
      ctx.fill();
      ctx.fillStyle = '#be7b5e';
      ctx.beginPath();
      ctx.moveTo(landmarkX - 0.9 * scale, baseY - 0.75 * scale);
      ctx.lineTo(landmarkX, baseY - 1.58 * scale);
      ctx.lineTo(landmarkX + 0.9 * scale, baseY - 0.75 * scale);
      ctx.closePath();
      ctx.fill();
      ellipse(ctx, landmarkX, baseY - 0.35 * scale, 0.16 * scale, 0.18 * scale, '#ffe9a6');
    }
    ctx.restore();
  }

  // Ближние холмы
  for (let i = -3; i < 18; i++) {
    const center = (i * 5.2 - cf * 0.3 + 2.3) * scale + s.m.w / 2;
    if (center < -5 * scale || center > s.m.w + 5 * scale) continue;
    const rx = (3.6 + hash(i * 2.9 + 7) * 1.5) * scale;
    const ry = (1.6 + hash(i * 4.3 + 2) * 1.1) * scale;
    ellipse(ctx, center, horizon, rx, ry, pal.hillNear);
    ellipse(ctx, center - rx * 0.14, horizon - ry * 0.42, rx * 0.52, ry * 0.35, 'rgba(255,255,235,0.14)');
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
    if (kind < 0.58) {
      // лиственное дерево: пышная многослойная крона с солнечным бликом
      const cy = horizon - trunkH - 0.45 * size * scale;
      const r = 0.96 * size * scale;
      // кора-риски на стволе
      ctx.fillStyle = 'rgba(255,245,225,0.22)';
      roundRectPath(ctx, parallaxX - 0.08 * size * scale, horizon - trunkH * 0.85, 0.07 * size * scale, trunkH * 0.72, 0.04 * scale);
      ctx.fill();
      ellipse(ctx, parallaxX, cy, r, r * 0.9, pal.treeFar);
      ellipse(ctx, parallaxX - r * 0.62, cy + r * 0.28, r * 0.7, r * 0.66, pal.treeFar);
      ellipse(ctx, parallaxX + r * 0.62, cy + r * 0.24, r * 0.72, r * 0.68, pal.treeNear);
      ellipse(ctx, parallaxX + r * 0.08, cy - r * 0.12, r * 0.7, r * 0.64, pal.treeNear);
      ellipse(ctx, parallaxX - r * 0.26, cy - r * 0.34, r * 0.38, r * 0.28, 'rgba(255,252,220,0.24)');
      // маленькие ягодки или цветочки в кроне
      if (kind < 0.22) {
        ellipse(ctx, parallaxX + r * 0.28, cy + r * 0.1, 0.07 * scale, 0.07 * scale, '#ff9fb8');
        ellipse(ctx, parallaxX - r * 0.32, cy + r * 0.2, 0.065 * scale, 0.065 * scale, '#ffe082');
      }
    } else {
      // пушистая сказочная ёлочка с мягкими округлыми ветвями
      const cx = parallaxX;
      const baseY = horizon - trunkH * 0.72;
      for (let tier = 0; tier < 3; tier++) {
        const tw = (1.06 - tier * 0.22) * size * scale;
        const th = 1.24 * size * scale;
        const topY = baseY - th * (tier * 0.66 + 0.94);
        ctx.beginPath();
        ctx.moveTo(cx, topY);
        ctx.quadraticCurveTo(cx + tw * 0.55, topY + th * 0.52, cx + tw, topY + th * 0.92);
        ctx.quadraticCurveTo(cx + tw * 0.45, topY + th * 1.08, cx, topY + th * 0.96);
        ctx.quadraticCurveTo(cx - tw * 0.45, topY + th * 1.08, cx - tw, topY + th * 0.92);
        ctx.quadraticCurveTo(cx - tw * 0.55, topY + th * 0.52, cx, topY);
        ctx.closePath();
        ctx.fillStyle = tier % 2 === 0 ? pal.treeNear : pal.treeFar;
        ctx.fill();
        // мягкий солнечный блик справа-сверху
        ctx.beginPath();
        ctx.moveTo(cx, topY + th * 0.05);
        ctx.quadraticCurveTo(cx + tw * 0.36, topY + th * 0.45, cx + tw * 0.56, topY + th * 0.72);
        ctx.quadraticCurveTo(cx + tw * 0.16, topY + th * 0.62, cx, topY + th * 0.42);
        ctx.closePath();
        ctx.fillStyle = 'rgba(255,252,225,0.16)';
        ctx.fill();
      }
    }
  }
}

function drawCaves(
  ctx: CanvasRenderingContext2D,
  s: Screen,
  layout: AdventureLevelLayout,
  pal: Palette,
  time: number,
  quiet: boolean
): void {
  const { scale } = s.m;
  for (const cave of layout.caves) {
    const x0 = s.sx(cave.x0);
    const x1 = s.sx(cave.x1);
    if (x1 < -scale || x0 > s.m.w + scale) continue;
    const topY = s.sy(cave.roofY);
    const floorY = s.sy(cave.floorY);
    const wPx = x1 - x0;
    const hPx = floorY - topY;
    const corner = Math.min(0.5 * scale, wPx * 0.18, hPx * 0.34);

    ctx.save();
    // Тёмный проём пещеры с мягким переходом от свода к полу
    ctx.beginPath();
    ctx.moveTo(x0, floorY);
    ctx.lineTo(x0, topY + corner);
    ctx.quadraticCurveTo(x0, topY, x0 + corner, topY);
    ctx.lineTo(x1 - corner, topY);
    ctx.quadraticCurveTo(x1, topY, x1, topY + corner);
    ctx.lineTo(x1, floorY);
    ctx.closePath();
    const shade = ctx.createLinearGradient(0, topY, 0, floorY);
    shade.addColorStop(0, 'rgba(36, 44, 52, 0.97)');
    shade.addColorStop(0.55, 'rgba(54, 64, 66, 0.95)');
    shade.addColorStop(1, 'rgba(82, 90, 72, 0.9)');
    ctx.fillStyle = shade;
    ctx.fill();
    ctx.clip();

    // Дальняя каменная стена: мягкие дуги и прожилки
    ctx.strokeStyle = 'rgba(180, 195, 190, 0.12)';
    ctx.lineWidth = Math.max(1.5, 0.055 * scale);
    for (let i = 0; i < 4; i++) {
      const bx = x0 + wPx * (0.16 + i * 0.22);
      ctx.beginPath();
      ctx.moveTo(bx, floorY);
      ctx.quadraticCurveTo(bx + 0.25 * scale, topY + hPx * 0.45, bx - 0.12 * scale, topY + 0.14 * scale);
      ctx.stroke();
    }

    // Сталактиты под сводом
    ctx.fillStyle = pal.rockDark;
    for (let i = 0; i < 7; i++) {
      const sx = x0 + wPx * ((i + 0.5) / 7) + Math.sin(i * 2.4) * 0.12 * scale;
      const len = (0.16 + hash(i * 3.7 + cave.x0) * 0.28) * scale;
      ctx.beginPath();
      ctx.moveTo(sx - 0.09 * scale, topY);
      ctx.lineTo(sx, topY + len);
      ctx.lineTo(sx + 0.09 * scale, topY);
      ctx.closePath();
      ctx.fill();
    }

    // Тёплые светящиеся грибочки у входа и в глубине
    const glows: Array<[number, string]> = [
      [0.18, '#ffd98a'],
      [0.84, '#a8ecff'],
      [0.52, '#ffcf8a'],
    ];
    for (let i = 0; i < glows.length; i++) {
      const [t, color] = glows[i];
      const gx = x0 + wPx * t;
      const gy = floorY - (0.14 + (i % 2) * 0.06) * scale;
      const pulse = quiet ? 0 : Math.sin(time * 2.2 + i * 1.7) * 0.035 * scale;
      const halo = ctx.createRadialGradient(gx, gy, 0, gx, gy, 0.42 * scale + pulse);
      halo.addColorStop(0, i === 1 ? 'rgba(150, 230, 255, 0.42)' : 'rgba(255, 220, 150, 0.4)');
      halo.addColorStop(1, 'rgba(255, 220, 150, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(gx - 0.5 * scale, gy - 0.5 * scale, scale, scale);
      ctx.fillStyle = pal.rockDark;
      ctx.fillRect(gx - 0.025 * scale, gy, 0.05 * scale, 0.12 * scale);
      ellipse(ctx, gx, gy - 0.02 * scale + pulse * 0.2, 0.11 * scale, 0.065 * scale, color);
    }

    // Светлячки медленно парят под сводом
    if (!quiet) {
      for (let i = 0; i < 4; i++) {
        const fx = x0 + wPx * (0.2 + i * 0.2) + Math.sin(time * 0.9 + i * 1.9) * 0.18 * scale;
        const fy = topY + hPx * (0.34 + (i % 2) * 0.25) + Math.cos(time * 1.1 + i) * 0.08 * scale;
        ctx.globalAlpha = 0.55 + 0.3 * Math.sin(time * 2.4 + i);
        ellipse(ctx, fx, fy, 0.04 * scale, 0.04 * scale, '#fff2b0');
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    // Каменные бока арки (декоративные, за персонажем)
    for (const side of [0, 1]) {
      const cx = side === 0 ? x0 : x1;
      const dir = side === 0 ? -1 : 1;
      for (let i = 0; i < 4; i++) {
        const by = floorY - (0.22 + i * 0.48) * scale;
        if (by < topY) break;
        const rx = (0.34 - i * 0.025) * scale;
        ellipse(ctx, cx + dir * 0.12 * scale, by, rx, 0.28 * scale, pal.rock);
        ellipse(ctx, cx + dir * 0.06 * scale, by - 0.06 * scale, rx * 0.5, 0.14 * scale, pal.rockLight);
        ellipse(ctx, cx + dir * 0.24 * scale, by + 0.14 * scale, rx * 0.45, 0.1 * scale, pal.rockDark);
      }
    }
  }
}

function drawTrees(
  ctx: CanvasRenderingContext2D,
  s: Screen,
  layout: AdventureLevelLayout,
  pal: Palette,
  time: number,
  quiet: boolean
): void {
  const { scale } = s.m;
  for (const tree of layout.trees) {
    const x = s.sx(tree.x);
    if (x < -4 * scale || x > s.m.w + 4 * scale) continue;
    const baseY = s.sy(tree.baseY);
    const topY = s.sy(tree.topY);
    const height = baseY - topY;
    const sway = quiet ? 0 : Math.sin(time * 1.2 + tree.x) * 0.025 * scale;

    // Тень у корней
    ellipse(ctx, x, baseY + 0.04 * scale, 1.05 * scale, 0.2 * scale, 'rgba(25, 45, 20, 0.2)');

    // Корни, расходящиеся по земле
    ctx.fillStyle = pal.treeTrunk;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x + dir * 0.22 * scale, baseY - 0.5 * scale);
      ctx.quadraticCurveTo(x + dir * 0.62 * scale, baseY - 0.16 * scale, x + dir * 1.05 * scale, baseY + 0.02 * scale);
      ctx.lineTo(x + dir * 0.72 * scale, baseY + 0.04 * scale);
      ctx.quadraticCurveTo(x + dir * 0.42 * scale, baseY - 0.08 * scale, x + dir * 0.2 * scale, baseY - 0.18 * scale);
      ctx.closePath();
      ctx.fill();
    }

    // Могучий ствол с лёгким наклоном
    ctx.beginPath();
    ctx.moveTo(x - 0.5 * scale, baseY);
    ctx.quadraticCurveTo(x - 0.3 * scale, baseY - height * 0.45, x - 0.2 * scale + sway, topY);
    ctx.lineTo(x + 0.2 * scale + sway, topY);
    ctx.quadraticCurveTo(x + 0.33 * scale, baseY - height * 0.45, x + 0.52 * scale, baseY);
    ctx.closePath();
    ctx.fillStyle = pal.treeTrunk;
    ctx.fill();
    ctx.lineWidth = Math.max(1.5, 0.05 * scale);
    ctx.strokeStyle = pal.woodDark;
    ctx.stroke();

    // Солнечный блик слева и кора
    ctx.fillStyle = 'rgba(255, 242, 212, 0.2)';
    ctx.beginPath();
    ctx.moveTo(x - 0.34 * scale, baseY - 0.18 * scale);
    ctx.quadraticCurveTo(x - 0.22 * scale, baseY - height * 0.45, x - 0.13 * scale + sway, topY + 0.28 * scale);
    ctx.lineTo(x - 0.04 * scale + sway, topY + 0.28 * scale);
    ctx.quadraticCurveTo(x - 0.12 * scale, baseY - height * 0.45, x - 0.2 * scale, baseY - 0.18 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(70, 42, 24, 0.35)';
    ctx.lineWidth = Math.max(1, 0.03 * scale);
    for (let i = 0; i < 5; i++) {
      const t = (i + 0.8) / 6;
      const bx = x + (i % 2 === 0 ? -0.1 : 0.14) * scale;
      const by = baseY - height * t;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(bx + 0.06 * scale, by - 0.16 * scale, bx - 0.02 * scale, by - 0.32 * scale);
      ctx.stroke();
    }
    // Дупла-глазки
    ellipse(ctx, x + 0.08 * scale, baseY - height * 0.34, 0.15 * scale, 0.19 * scale, pal.woodDark);
    ellipse(ctx, x + 0.06 * scale, baseY - height * 0.33, 0.08 * scale, 0.11 * scale, 'rgba(43, 32, 22, 0.75)');

    // Пышная крона из округлых шапок
    const crownY = topY - 0.15 * scale + sway * 0.5;
    const blobs: Array<[number, number, number, string]> = [
      [-0.62, 0.34, 0.78, pal.treeFar],
      [0.66, 0.38, 0.82, pal.treeFar],
      [-0.05, 0.02, 0.96, pal.treeNear],
      [0.32, -0.34, 0.74, pal.treeNear],
      [-0.5, -0.2, 0.66, pal.treeFar],
    ];
    for (const [dx, dy, r, color] of blobs) {
      ellipse(ctx, x + dx * scale, crownY + dy * scale, r * scale, r * 0.82 * scale, color);
    }
    ellipse(ctx, x - 0.26 * scale, crownY - 0.26 * scale, 0.42 * scale, 0.28 * scale, 'rgba(255, 252, 220, 0.26)');
    // Ягодки и солнечные точки в листве
    ellipse(ctx, x - 0.55 * scale, crownY + 0.28 * scale, 0.075 * scale, 0.075 * scale, '#ff9fb8');
    ellipse(ctx, x + 0.82 * scale, crownY + 0.2 * scale, 0.065 * scale, 0.065 * scale, '#ffd166');
    ellipse(ctx, x + 0.12 * scale, crownY - 0.48 * scale, 0.06 * scale, 0.06 * scale, '#ff9fb8');
    ellipse(ctx, x - 0.22 * scale, crownY + 0.52 * scale, 0.06 * scale, 0.06 * scale, '#fff3b0');
  }
}

function drawGround(ctx: CanvasRenderingContext2D, s: Screen, layout: AdventureLevelLayout, pal: Palette, time: number): void {
  const { scale, viewW, w } = s.m;
  const rows = layout.rows;
  const groundTopRow = rows - layout.groundTop; // 11
  const c0 = Math.max(0, Math.floor(s.camX - viewW / 2) - 1);
  const c1 = Math.min(layout.cols - 1, Math.ceil(s.camX + viewW / 2) + 1);

  // Подложка под верхним слоем земли: в низинах и пещерах над ней остаётся небо/свод.
  for (let c = c0; c <= c1; c++) {
    let firstGroundRow = -1;
    for (let r = 0; r < rows; r++) {
      if (layout.tiles[r][c] === '#') {
        firstGroundRow = r;
        break;
      }
    }
    if (firstGroundRow < 0) continue;
    const topWorld = rows - firstGroundRow;
    ctx.fillStyle = pal.soilDark;
    ctx.fillRect(s.sx(c) - 0.5, s.sy(topWorld), scale + 1, s.sy(0) - s.sy(topWorld) + 1);
  }

  // Ручей в ямках: плавные берега, галька, лилии и блики воды
  for (const bridge of layout.bridges) {
    const leftX = s.sx(bridge.gapCol);
    const rightX = s.sx(bridge.gapCol + bridge.width);
    if (rightX < -scale || leftX > w + scale) continue;
    const widthPx = rightX - leftX;
    const waterTopWorld = 1.05;
    const wave = Math.sin(time * 2.8 + bridge.gapCol * 1.1) * 0.07;

    // песчаное/галечное ложе под водой
    ctx.fillStyle = pal.water;
    ctx.fillRect(leftX - 0.12 * scale, s.sy(layout.groundTop), widthPx + 0.24 * scale, s.sy(0) - s.sy(layout.groundTop));
    ctx.fillStyle = pal.waterLight;
    ctx.beginPath();
    ctx.moveTo(leftX - 0.1 * scale, s.sy(waterTopWorld + wave));
    ctx.quadraticCurveTo(leftX + widthPx * 0.5, s.sy(waterTopWorld + 0.18 - wave), rightX + 0.1 * scale, s.sy(waterTopWorld + wave));
    ctx.lineTo(rightX + 0.1 * scale, s.sy(waterTopWorld - 0.28));
    ctx.lineTo(leftX - 0.1 * scale, s.sy(waterTopWorld - 0.28));
    ctx.closePath();
    ctx.fill();

    // нежная пена и капельки у поверхности
    for (let k = 0; k < bridge.width + 1; k++) {
      const bx = leftX + ((k + 0.35) / (bridge.width + 1)) * widthPx;
      const by = s.sy(waterTopWorld - 0.08 + Math.sin(time * 3 + k + bridge.gapCol) * 0.05);
      ctx.fillStyle = 'rgba(255,255,255,0.68)';
      roundRectPath(ctx, bx - 0.14 * scale, by - 0.03 * scale, 0.28 * scale, 0.07 * scale, 0.04 * scale);
      ctx.fill();
    }

    // кувшинка с цветочком
    const padX = leftX + widthPx * 0.5;
    const padY = s.sy(waterTopWorld - 0.02 + Math.sin(time * 2.2 + bridge.gapCol) * 0.04);
    ellipse(ctx, padX, padY, 0.2 * scale, 0.06 * scale, '#5fa862');
    ellipse(ctx, padX + 0.06 * scale, padY - 0.04 * scale, 0.06 * scale, 0.05 * scale, '#ffccd5');

    // гладкие камушки по берегам
    for (const sideX of [leftX - 0.08 * scale, rightX + 0.08 * scale]) {
      ellipse(ctx, sideX, s.sy(layout.groundTop - 0.28), 0.16 * scale, 0.11 * scale, '#b8b2a6');
      ellipse(ctx, sideX + 0.02 * scale, s.sy(layout.groundTop - 0.52), 0.12 * scale, 0.08 * scale, '#9e978b');
    }
  }

  // Тайлы земли, каменных сводов и пеньков
  for (let r = 0; r < rows; r++) {
    for (let c = c0; c <= c1; c++) {
      const tile = layout.tiles[r][c];
      if (tile !== '#' && tile !== 'R') continue;
      const topWorld = rows - r;
      const bottomWorld = topWorld - 1;
      if (tile === 'R') {
        // Каменный тайл пещеры: прохладный серый камень с гранями и мхом сверху.
        fillWorld(ctx, s, c, bottomWorld, 1, 1, pal.rock);
        fillWorld(ctx, s, c, bottomWorld, 1, 0.16, pal.rockDark);
        fillWorld(ctx, s, c + 0.84, bottomWorld, 0.16, 1, 'rgba(48, 58, 66, 0.22)');
        const h = hash(c * 17.3 + r * 9.1);
        if (h > 0.28) {
          ellipse(
            ctx,
            s.sx(c) + (0.24 + h * 0.45) * scale,
            s.sy(topWorld - 0.42),
            (0.16 + h * 0.14) * scale,
            (0.09 + h * 0.08) * scale,
            pal.rockLight
          );
        }
        if (h < 0.45) {
          ellipse(
            ctx,
            s.sx(c) + (0.22 + h * 0.5) * scale,
            s.sy(topWorld - 0.68),
            (0.12 + (1 - h) * 0.08) * scale,
            (0.07 + (1 - h) * 0.05) * scale,
            'rgba(65, 76, 84, 0.4)'
          );
        }
        const aboveRock = r === 0 || (layout.tiles[r - 1][c] !== '#' && layout.tiles[r - 1][c] !== 'R');
        if (aboveRock) {
          fillWorld(ctx, s, c, topWorld - 0.09, 1, 0.09, pal.rockLight);
          if (hash(c * 5.7) > 0.35) {
            const px = s.sx(c);
            const py = s.sy(topWorld);
            ctx.fillStyle = pal.grassSide;
            roundRectPath(ctx, px, py - 0.03 * scale, scale, 0.17 * scale, 0.08 * scale);
            ctx.fill();
            ellipse(ctx, px + 0.22 * scale, py - 0.06 * scale, 0.12 * scale, 0.075 * scale, pal.grassTop);
            ellipse(ctx, px + 0.76 * scale, py - 0.05 * scale, 0.11 * scale, 0.07 * scale, pal.grassTop);
          }
        }
        continue;
      }
      fillWorld(ctx, s, c, bottomWorld, 1, 1, pal.soil);
      // лёгкая вариация и прожилки
      const h1 = hash(c * 13.1 + r * 7.7);
      if (h1 > 0.5) fillWorld(ctx, s, c + 0.12 + h1 * 0.3, bottomWorld + 0.2 + h1 * 0.35, 0.28, 0.1, pal.soilLine);
      if (h1 < 0.35) fillWorld(ctx, s, c + 0.5, bottomWorld + 0.55, 0.2, 0.08, pal.soilDark);
      const aboveEmpty =
        r === 0 || (layout.tiles[r - 1][c] !== '#' && layout.tiles[r - 1][c] !== 'R');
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

function drawBranchPlatform(
  ctx: CanvasRenderingContext2D,
  s: Screen,
  plat: AdventureLevelLayout['platforms'][number],
  pal: Palette,
  time: number,
  quiet: boolean
): void {
  const { scale } = s.m;
  const x0 = s.sx(plat.x0);
  const x1 = s.sx(plat.x1);
  const wPx = x1 - x0;
  const topY = s.sy(plat.y);
  const midX = (x0 + x1) / 2;
  const sway = quiet ? 0 : Math.sin(time * 1.6 + plat.x0 * 0.7) * 0.025 * scale;

  // Мягкая тень под веткой
  ctx.fillStyle = 'rgba(35, 45, 25, 0.12)';
  roundRectPath(ctx, x0 + 0.12 * scale, topY + 0.25 * scale, wPx - 0.24 * scale, 0.26 * scale, 0.12 * scale);
  ctx.fill();

  // Толстая изогнутая ветка дерева
  ctx.lineCap = 'round';
  ctx.strokeStyle = pal.woodDark;
  ctx.lineWidth = Math.max(4, 0.3 * scale);
  ctx.beginPath();
  ctx.moveTo(x0 + 0.05 * scale, topY + 0.16 * scale);
  ctx.quadraticCurveTo(midX, topY + 0.08 * scale + sway, x1 - 0.05 * scale, topY + 0.14 * scale);
  ctx.stroke();

  ctx.strokeStyle = pal.wood;
  ctx.lineWidth = Math.max(3, 0.2 * scale);
  ctx.beginPath();
  ctx.moveTo(x0 + 0.12 * scale, topY + 0.12 * scale);
  ctx.quadraticCurveTo(midX, topY + 0.04 * scale + sway, x1 - 0.12 * scale, topY + 0.1 * scale);
  ctx.stroke();

  // Светлая полоска сверху, чтобы край ветки читался как платформа
  ctx.strokeStyle = 'rgba(255, 240, 205, 0.38)';
  ctx.lineWidth = Math.max(1.5, 0.055 * scale);
  ctx.beginPath();
  ctx.moveTo(x0 + 0.25 * scale, topY + 0.02 * scale);
  ctx.quadraticCurveTo(midX, topY - 0.05 * scale + sway, x1 - 0.25 * scale, topY + 0.01 * scale);
  ctx.stroke();

  // Кора: короткие штрихи
  ctx.strokeStyle = 'rgba(70, 42, 22, 0.32)';
  ctx.lineWidth = Math.max(1, 0.03 * scale);
  const marks = Math.max(2, Math.round(wPx / (1.3 * scale)));
  for (let i = 1; i < marks; i++) {
    const t = i / marks;
    const mx = x0 + wPx * t;
    const my = topY + 0.12 * scale + Math.sin(t * Math.PI) * -0.03 * scale;
    ctx.beginPath();
    ctx.moveTo(mx, my - 0.03 * scale);
    ctx.lineTo(mx + 0.03 * scale, my + 0.09 * scale);
    ctx.stroke();
  }

  // Листочки на концах ветки и маленький побег
  const leafSpots: Array<[number, number, number, boolean]> = [
    [x0 + 0.12 * scale, topY - 0.02 * scale, 0.9, false],
    [x1 - 0.12 * scale, topY - 0.02 * scale, 0.9, true],
    [midX + (x1 - midX) * 0.45, topY - 0.08 * scale, 0.65, true],
  ];
  for (const [lx, ly, k, right] of leafSpots) {
    const wob = quiet ? 0 : Math.sin(time * 2.1 + lx) * 0.015 * scale;
    ellipse(ctx, lx - 0.1 * k * scale, ly + wob, 0.17 * k * scale, 0.09 * k * scale, pal.grassSide, right ? -0.5 : 0.5);
    ellipse(ctx, lx + 0.06 * k * scale, ly - 0.03 * scale + wob, 0.2 * k * scale, 0.1 * k * scale, pal.grassTop, right ? -0.35 : 0.35);
  }
}

function drawIslandPlatform(
  ctx: CanvasRenderingContext2D,
  s: Screen,
  plat: AdventureLevelLayout['platforms'][number],
  pal: Palette,
  time: number,
  quiet: boolean
): void {
  const { scale } = s.m;
  const x0 = s.sx(plat.x0);
  const x1 = s.sx(plat.x1);
  const wPx = x1 - x0;
  const topY = s.sy(plat.y);
  const midX = (x0 + x1) / 2;
  const bob = quiet ? 0 : Math.sin(time * 1.4 + plat.x0 * 0.8) * 0.04 * scale;
  const depth = Math.min(1.15 * scale, Math.max(0.62 * scale, wPx * 0.22));

  // Лёгкая тень-облачко под островом
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  ellipse(ctx, midX, topY + depth + bob + 0.18 * scale, wPx * 0.32, 0.13 * scale, 'rgba(255,255,255,0.28)');

  // Каменное/земляное тело острова сужается книзу
  ctx.beginPath();
  ctx.moveTo(x0 + 0.05 * scale, topY + bob);
  ctx.lineTo(x1 - 0.05 * scale, topY + bob);
  ctx.quadraticCurveTo(x1 - wPx * 0.14, topY + depth * 0.72 + bob, midX + wPx * 0.06, topY + depth * 0.92 + bob);
  ctx.quadraticCurveTo(midX - wPx * 0.04, topY + depth * 1.12 + bob, midX - wPx * 0.12, topY + depth * 0.88 + bob);
  ctx.quadraticCurveTo(x0 + wPx * 0.12, topY + depth * 0.7 + bob, x0 + 0.05 * scale, topY + bob);
  ctx.closePath();
  ctx.fillStyle = pal.soil;
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, 0.055 * scale);
  ctx.strokeStyle = pal.soilDark;
  ctx.stroke();

  // Слои почвы и камешки
  ctx.save();
  ctx.clip();
  ctx.fillStyle = pal.soilDark;
  ctx.fillRect(x0, topY + bob + 0.34 * scale, wPx, 0.15 * scale);
  ctx.fillStyle = 'rgba(255, 245, 220, 0.12)';
  ctx.fillRect(x0, topY + bob + 0.06 * scale, wPx, 0.16 * scale);
  const pebbles = Math.max(3, Math.round(wPx / (0.6 * scale)));
  for (let i = 0; i < pebbles; i++) {
    const px = x0 + wPx * (0.12 + ((i * 37) % 76) / 100);
    const py = topY + bob + depth * (0.36 + ((i * 53) % 30) / 100);
    ellipse(ctx, px, py, 0.095 * scale, 0.065 * scale, pal.rockLight);
  }
  ctx.restore();

  // Травяная шапка сверху
  ctx.beginPath();
  ctx.moveTo(x0, topY + bob + 0.02 * scale);
  ctx.quadraticCurveTo(midX, topY + bob - 0.12 * scale, x1, topY + bob + 0.02 * scale);
  ctx.quadraticCurveTo(midX, topY + bob + 0.34 * scale, x0, topY + bob + 0.02 * scale);
  ctx.closePath();
  ctx.fillStyle = pal.grassTop;
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, 0.05 * scale);
  ctx.strokeStyle = pal.grassSide;
  ctx.stroke();
  ctx.fillStyle = pal.grassSide;
  ctx.fillRect(x0 + 0.12 * scale, topY + bob + 0.12 * scale, wPx - 0.24 * scale, 0.12 * scale);

  // Травинки и цветочек на острове
  const tufts = Math.max(2, Math.round(wPx / (1.15 * scale)));
  for (let i = 0; i < tufts; i++) {
    const tx = x0 + wPx * ((i + 0.55) / tufts);
    const ty = topY + bob - 0.01 * scale;
    ctx.strokeStyle = pal.grassLight;
    ctx.lineWidth = Math.max(1, 0.04 * scale);
    ctx.lineCap = 'round';
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.quadraticCurveTo(tx + k * 0.07 * scale, ty - 0.15 * scale, tx + k * 0.12 * scale, ty - 0.22 * scale);
      ctx.stroke();
    }
  }
  ellipse(ctx, midX - wPx * 0.2, topY + bob - 0.1 * scale, 0.065 * scale, 0.065 * scale, '#ff9fb8');
  ellipse(ctx, midX + wPx * 0.22, topY + bob - 0.09 * scale, 0.055 * scale, 0.055 * scale, '#ffd166');

  // Корни-лианы снизу и парящие камешки
  ctx.strokeStyle = pal.treeNear;
  ctx.lineWidth = Math.max(1.2, 0.04 * scale);
  for (const rootT of [0.3, 0.58, 0.72]) {
    const rx = x0 + wPx * rootT;
    const len = depth * (0.45 + ((rootT * 100) % 25) / 100);
    ctx.beginPath();
    ctx.moveTo(rx, topY + depth * 0.42 + bob);
    ctx.quadraticCurveTo(rx + 0.1 * scale, topY + depth * 0.5 + len * 0.5 + bob, rx - 0.03 * scale, topY + depth * 0.45 + len + bob);
    ctx.stroke();
  }
  ellipse(ctx, x0 - 0.16 * scale, topY + depth * 0.6 + bob, 0.12 * scale, 0.08 * scale, pal.rock);
  ellipse(ctx, x1 + 0.14 * scale, topY + depth * 0.85 + bob, 0.09 * scale, 0.065 * scale, pal.rockLight);
}

function drawPlatform(
  ctx: CanvasRenderingContext2D,
  s: Screen,
  plat: AdventureLevelLayout['platforms'][number],
  pal: Palette,
  time = 0,
  quiet = false
): void {
  const { scale } = s.m;
  const x0 = s.sx(plat.x0);
  const x1 = s.sx(plat.x1);
  if (x1 < -scale || x0 > s.m.w + scale) return;
  const wPx = x1 - x0;
  const topY = s.sy(plat.y);
  const groundY = s.sy(ADVENTURE_SIM.groundTop);

  if (plat.style === 'branch') {
    drawBranchPlatform(ctx, s, plat, pal, time, quiet);
    return;
  }
  if (plat.style === 'island') {
    drawIslandPlatform(ctx, s, plat, pal, time, quiet);
    return;
  }

  if (plat.style === 'leaf') {
    const midX = (x0 + x1) / 2;
    const leafTop = topY + 0.04 * scale;
    // Тень под листом
    ctx.fillStyle = 'rgba(35, 65, 30, 0.16)';
    roundRectPath(ctx, x0 + 0.12 * scale, topY + 0.16 * scale, wPx - 0.24 * scale, 0.34 * scale, 0.16 * scale);
    ctx.fill();
    // Лист-мост с мягкими кончиками
    ctx.beginPath();
    ctx.moveTo(x0, leafTop + 0.04 * scale);
    ctx.quadraticCurveTo(midX, leafTop - 0.08 * scale, x1, leafTop + 0.04 * scale);
    ctx.quadraticCurveTo(midX, leafTop + 0.42 * scale, x0, leafTop + 0.04 * scale);
    ctx.closePath();
    ctx.fillStyle = '#82c97b';
    ctx.fill();
    ctx.lineWidth = Math.max(1.5, 0.055 * scale);
    ctx.strokeStyle = '#4f9658';
    ctx.stroke();
    // Светлая прожилка сверху
    ctx.strokeStyle = 'rgba(232, 250, 205, 0.75)';
    ctx.lineWidth = Math.max(1.2, 0.045 * scale);
    ctx.beginPath();
    ctx.moveTo(x0 + 0.18 * scale, leafTop + 0.05 * scale);
    ctx.quadraticCurveTo(midX, leafTop - 0.03 * scale, x1 - 0.18 * scale, leafTop + 0.05 * scale);
    ctx.stroke();
    // Центральная и боковые жилки
    ctx.strokeStyle = 'rgba(63, 128, 72, 0.65)';
    ctx.lineWidth = Math.max(1, 0.03 * scale);
    ctx.beginPath();
    ctx.moveTo(x0 + 0.24 * scale, leafTop + 0.16 * scale);
    ctx.quadraticCurveTo(midX, leafTop + 0.22 * scale, x1 - 0.24 * scale, leafTop + 0.16 * scale);
    ctx.stroke();
    const veinCount = Math.max(2, Math.round(wPx / (1.1 * scale)));
    for (let i = 1; i < veinCount; i++) {
      const t = i / veinCount;
      const vx = x0 + wPx * t;
      const vy = leafTop + 0.12 * scale + Math.sin(t * Math.PI) * 0.06 * scale;
      ctx.beginPath();
      ctx.moveTo(vx, vy);
      ctx.lineTo(vx + 0.16 * scale, vy + 0.18 * scale);
      ctx.stroke();
    }
    return;
  }

  // Тонкие деревянные опоры, уходящие в землю, чтобы мостик выглядел прочно
  ctx.fillStyle = pal.woodDark;
  for (const px of [x0 + 0.22 * scale, x1 - 0.36 * scale]) {
    roundRectPath(ctx, px, topY + 0.25 * scale, 0.14 * scale, groundY - topY - 0.2 * scale, 0.05 * scale);
    ctx.fill();
  }
  // Тень под мостиком
  ctx.fillStyle = 'rgba(40, 28, 12, 0.16)';
  roundRectPath(ctx, x0 + 0.06 * scale, topY + 0.1 * scale, wPx, 0.36 * scale, 0.16 * scale);
  ctx.fill();
  // Доска
  roundRectPath(ctx, x0, topY, wPx, 0.34 * scale, 0.15 * scale);
  ctx.fillStyle = pal.wood;
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, 0.06 * scale);
  ctx.strokeStyle = pal.woodDark;
  ctx.stroke();
  // Мягкий мох и травинки сверху
  roundRectPath(ctx, x0 + 0.06 * scale, topY - 0.06 * scale, wPx - 0.12 * scale, 0.14 * scale, 0.07 * scale);
  ctx.fillStyle = pal.grassTop;
  ctx.fill();
  // Деления дощечек
  ctx.fillStyle = 'rgba(90,56,28,0.22)';
  for (let i = 1; i < 4; i++) {
    ctx.fillRect(x0 + (wPx * i) / 4, topY + 0.08 * scale, 0.04 * scale, 0.2 * scale);
  }
}

function drawMushroom(
  ctx: CanvasRenderingContext2D,
  s: Screen,
  mush: AdventureLevelLayout['mushrooms'][number],
  bounceT: number,
  time: number,
  quiet: boolean
): void {
  const { scale } = s.m;
  const cx = s.sx(mush.x);
  if (cx < -2 * scale || cx > s.m.w + 2 * scale) return;
  const groundY = s.sy(mush.y);
  const spring = bounceT > 0 ? Math.sin(bounceT * 26) * bounceT * 0.65 : quiet ? 0 : Math.sin(time * 2.5 + mush.x) * 0.025;
  const sx = 1 - spring * 0.45;
  const sy = 1 + spring * 0.55;

  // Лёгкая тень
  ellipse(ctx, cx, groundY + 0.02 * scale, 0.48 * scale, 0.12 * scale, 'rgba(20,40,20,0.2)');

  ctx.save();
  ctx.translate(cx, groundY);
  ctx.scale(sx, sy);

  // Крепкая ножка
  roundRectPath(ctx, -0.22 * scale, -0.58 * scale, 0.44 * scale, 0.62 * scale, 0.14 * scale);
  ctx.fillStyle = '#fff5e0';
  ctx.fill();
  ctx.strokeStyle = '#d7be98';
  ctx.lineWidth = Math.max(1.5, 0.05 * scale);
  ctx.stroke();

  // Шляпка-батут (тёплый кораллово-красный мухоморчик из сказки)
  ctx.beginPath();
  ctx.moveTo(-0.62 * scale, -0.46 * scale);
  ctx.quadraticCurveTo(-0.6 * scale, -1.16 * scale, 0, -1.18 * scale);
  ctx.quadraticCurveTo(0.6 * scale, -1.16 * scale, 0.62 * scale, -0.46 * scale);
  ctx.quadraticCurveTo(0, -0.34 * scale, -0.62 * scale, -0.46 * scale);
  ctx.closePath();
  ctx.fillStyle = bounceT > 0 ? '#ff6f59' : '#e85d52';
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, 0.055 * scale);
  ctx.strokeStyle = '#a83830';
  ctx.stroke();

  // Горошины на шляпке
  ellipse(ctx, -0.28 * scale, -0.78 * scale, 0.11 * scale, 0.09 * scale, '#fff9ee', -0.3);
  ellipse(ctx, 0.06 * scale, -0.92 * scale, 0.12 * scale, 0.09 * scale, '#fff9ee', 0.1);
  ellipse(ctx, 0.32 * scale, -0.7 * scale, 0.095 * scale, 0.08 * scale, '#fff9ee', 0.3);
  ellipse(ctx, -0.02 * scale, -0.6 * scale, 0.075 * scale, 0.06 * scale, '#fff9ee');
  ctx.restore();

  // Мягкая стрелочка-подсказка вверх над грибом-батутом.
  const cueLift = quiet ? 0 : Math.sin(time * 4.2 + mush.x) * 0.1 * scale;
  const cueY = groundY - 1.48 * scale + cueLift;
  ctx.save();
  ctx.globalAlpha = bounceT > 0 ? 0.95 : 0.72;
  ctx.strokeStyle = bounceT > 0 ? '#ffd166' : '#fff8e1';
  ctx.lineWidth = Math.max(2, 0.065 * scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 0.16 * scale, cueY + 0.08 * scale);
  ctx.lineTo(cx, cueY - 0.08 * scale);
  ctx.lineTo(cx + 0.16 * scale, cueY + 0.08 * scale);
  ctx.stroke();
  ctx.restore();
}

function drawAcorn(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, time: number, phase: number, collected: boolean, quiet = false): void {
  if (collected) return;
  const bob = quiet ? 0 : Math.sin(time * 3 + phase) * 0.08 * scale;
  const cy = y + bob;
  // свечение
  const glow = ctx.createRadialGradient(x, cy, 0.05 * scale, x, cy, 0.68 * scale);
  glow.addColorStop(0, 'rgba(255,224,120,0.58)');
  glow.addColorStop(1, 'rgba(255,224,120,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 0.72 * scale, cy - 0.72 * scale, 1.44 * scale, 1.44 * scale);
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

function drawWorldBubbleOptions(
  ctx: CanvasRenderingContext2D,
  s: Screen,
  sim: AdventureSimState,
  gateIndex: number,
  glade: AdventureGlade,
  gate: AdventureWorldPickGate,
  time: number,
  quiet: boolean
): void {
  const gs = sim.gates[gateIndex];
  const positions = glade.worldPickPositions;
  if (!gs || gs.status === 'solved' || !positions) return;
  const { scale } = s.m;
  const active = sim.activeGateIndex === gateIndex && gs.armed;
  const round = getAdventureGateRound(gate, gs.roundIndex);
  for (const option of round.options) {
    const pos = positions[option.id];
    if (!pos) continue;
    const baseX = s.sx(pos.x);
    if (baseX < -3.5 * scale || baseX > s.m.w + 3.5 * scale) continue;
    const baseY = s.sy(pos.y);
    const wrong = gs.shakeT > 0 && gs.shakeOptionId === option.id;
    const shakeK = wrong ? gs.shakeT / 0.55 : 0;
    const shakeX = wrong ? Math.sin((0.55 - gs.shakeT) * 58) * 0.15 * scale * shakeK : 0;
    const bob = quiet ? 0 : Math.sin(time * 2.2 + pos.x * 1.3) * 0.07 * scale;
    const cx = baseX + shakeX;
    const cy = baseY + bob;
    const rOuter = 1.1 * scale;
    const rInner = 0.86 * scale;

    // Мягкий световой след на траве под активным фонариком: сюда нужно прыгнуть.
    if (active) {
      const groundY = s.sy(ADVENTURE_SIM.groundTop);
      const alpha = quiet ? 0.26 : 0.22 + Math.sin(time * 3.2 + pos.x) * 0.06;
      ellipse(ctx, baseX, groundY - 0.03 * scale, 0.72 * scale, 0.17 * scale, `rgba(255,224,130,${alpha.toFixed(3)})`);
    }

    const glow = ctx.createRadialGradient(cx, cy, rInner * 0.65, cx, cy, rOuter * 1.65);
    glow.addColorStop(0, active ? 'rgba(255,224,130,0.62)' : 'rgba(255,224,130,0.34)');
    glow.addColorStop(1, 'rgba(255,224,130,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - rOuter * 1.7, cy - rOuter * 1.7, rOuter * 3.4, rOuter * 3.4);

    // Листики-подвесы снизу медальона.
    ctx.save();
    ctx.translate(cx, cy + rOuter * 0.84);
    ctx.rotate(-0.24);
    ellipse(ctx, -0.2 * scale, 0.06 * scale, 0.28 * scale, 0.13 * scale, '#7cc47f', -0.35);
    ctx.restore();
    ctx.save();
    ctx.translate(cx, cy + rOuter * 0.84);
    ctx.rotate(0.24);
    ellipse(ctx, 0.2 * scale, 0.06 * scale, 0.28 * scale, 0.13 * scale, '#93d78c', 0.35);
    ctx.restore();

    // Медальон-фонарик.
    ctx.save();
    ctx.shadowColor = 'rgba(55, 35, 10, 0.28)';
    ctx.shadowBlur = 16 * (scale / 60);
    ctx.shadowOffsetY = 6 * (scale / 60);
    ellipse(ctx, cx, cy, rOuter, rOuter, wrong ? '#ffefe4' : '#fff8e7');
    ctx.restore();
    ellipse(ctx, cx, cy, rOuter, rOuter, wrong ? '#ffefe4' : '#fff8e7');
    ctx.lineWidth = Math.max(2.5, 0.14 * scale);
    ctx.strokeStyle = wrong ? '#e07a5f' : active ? '#f0b23c' : '#c99a5b';
    ctx.beginPath();
    ctx.arc(cx, cy, rOuter, 0, Math.PI * 2);
    ctx.stroke();

    drawOptionFace(ctx, option, round.optionStyle === 'picture', cx, cy, rInner);

    ctx.lineWidth = Math.max(1.5, 0.055 * scale);
    ctx.strokeStyle = 'rgba(201,154,91,0.85)';
    ctx.beginPath();
    ctx.arc(cx, cy, rInner, 0, Math.PI * 2);
    ctx.stroke();

    if (round.optionStyle === 'picture') {
      drawOptionLabel(ctx, option.label, cx, cy + rOuter + 0.34 * scale, scale);
    }

    if (active && !quiet) {
      const pulse = 0.5 + Math.sin(time * 4 + pos.x) * 0.5;
      ctx.strokeStyle = `rgba(255,201,77,${(0.22 + pulse * 0.34).toFixed(3)})`;
      ctx.lineWidth = Math.max(2, 0.07 * scale);
      ctx.beginPath();
      ctx.arc(cx, cy, rOuter + (0.13 + 0.05 * pulse) * scale, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawWorldDwellerHouses(
  ctx: CanvasRenderingContext2D,
  s: Screen,
  sim: AdventureSimState,
  gateIndex: number,
  glade: AdventureGlade,
  gate: AdventureWorldPickGate,
  time: number,
  quiet: boolean
): void {
  const gs = sim.gates[gateIndex];
  const positions = glade.worldPickPositions;
  if (!gs || !positions) return;
  const { scale } = s.m;
  const solved = gs.status === 'solved';
  const active = sim.activeGateIndex === gateIndex && gs.armed && !solved;
  const groundY = s.sy(ADVENTURE_SIM.groundTop);
  const round = getAdventureGateRound(gate, gs.roundIndex);
  for (const option of round.options) {
    const pos = positions[option.id];
    if (!pos) continue;
    const baseX = s.sx(pos.x);
    if (baseX < -6 * scale || baseX > s.m.w + 6 * scale) continue;
    const wrong = gs.shakeT > 0 && gs.shakeOptionId === option.id;
    const shakeK = wrong ? gs.shakeT / 0.55 : 0;
    const shakeX = wrong ? Math.sin((0.55 - gs.shakeT) * 55) * 0.19 * scale * shakeK : 0;
    const cx = baseX + shakeX;

    // Домики в 1.5 раза крупнее прошлой версии.
    const wallW = 2.85 * scale;
    const wallH = 2.4 * scale;
    const roofH = 1.425 * scale;
    const wallTop = groundY - wallH;

    // Тень на земле.
    ellipse(ctx, baseX, groundY + 0.02 * scale, wallW * 0.56, 0.25 * scale, 'rgba(20,40,20,0.18)');

    // Труба за крышей.
    ctx.fillStyle = '#b6774c';
    roundRectPath(ctx, cx + wallW * 0.24, wallTop - roofH * 0.9, 0.39 * scale, roofH * 0.62, 0.09 * scale);
    ctx.fill();
    ctx.fillStyle = '#d49a6a';
    roundRectPath(ctx, cx + wallW * 0.22, wallTop - roofH * 0.94, 0.45 * scale, 0.16 * scale, 0.06 * scale);
    ctx.fill();

    // Стена домика.
    ctx.save();
    ctx.shadowColor = 'rgba(40, 25, 10, 0.22)';
    ctx.shadowBlur = 18 * (scale / 60);
    ctx.shadowOffsetY = 6 * (scale / 60);
    roundRectPath(ctx, cx - wallW / 2, wallTop, wallW, wallH, 0.24 * scale);
    ctx.fillStyle = '#fff0d2';
    ctx.fill();
    ctx.restore();
    ctx.lineWidth = Math.max(3, 0.105 * scale);
    ctx.strokeStyle = '#c79862';
    roundRectPath(ctx, cx - wallW / 2, wallTop, wallW, wallH, 0.24 * scale);
    ctx.stroke();

    // Деревянные балки по краям стены.
    ctx.strokeStyle = 'rgba(159,111,67,0.5)';
    ctx.lineWidth = Math.max(2, 0.075 * scale);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + side * wallW * 0.37, wallTop + 0.22 * scale);
      ctx.lineTo(cx + side * wallW * 0.37, groundY - 0.21 * scale);
      ctx.stroke();
    }

    // Сказочная крыша с мягким коньком.
    ctx.beginPath();
    ctx.moveTo(cx - wallW * 0.64, wallTop + 0.1 * scale);
    ctx.quadraticCurveTo(cx, wallTop - roofH * 1.18, cx + wallW * 0.64, wallTop + 0.1 * scale);
    ctx.closePath();
    ctx.fillStyle = wrong ? '#e08366' : '#dd7f59';
    ctx.fill();
    ctx.lineWidth = Math.max(3, 0.105 * scale);
    ctx.strokeStyle = '#a54f35';
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,240,210,0.32)';
    ctx.lineWidth = Math.max(2, 0.068 * scale);
    ctx.beginPath();
    ctx.moveTo(cx - wallW * 0.33, wallTop - roofH * 0.12);
    ctx.quadraticCurveTo(cx, wallTop - roofH * 0.62, cx + wallW * 0.33, wallTop - roofH * 0.12);
    ctx.stroke();

    if (solved) {
      // Домик после разгадки: большое окошко с зелёной галочкой.
      const faceY = wallTop + wallH * 0.42;
      const r = 0.69 * scale;
      ellipse(ctx, cx, faceY, r + 0.12 * scale, r + 0.12 * scale, '#fff8e7');
      ctx.lineWidth = Math.max(3, 0.105 * scale);
      ctx.strokeStyle = '#7bbf7f';
      ctx.beginPath();
      ctx.arc(cx, faceY, r + 0.12 * scale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#3f9a58';
      ctx.lineWidth = Math.max(3.5, 0.15 * scale);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.5, faceY);
      ctx.lineTo(cx - r * 0.12, faceY + r * 0.38);
      ctx.lineTo(cx + r * 0.55, faceY - r * 0.36);
      ctx.stroke();
    } else {
      const faceY = wallTop + wallH * 0.4;
      const r = 0.78 * scale;
      ellipse(ctx, cx, faceY, r + 0.11 * scale, r + 0.11 * scale, '#fff8e7');
      ctx.lineWidth = Math.max(3, 0.15 * scale);
      ctx.strokeStyle = wrong ? '#e07a5f' : active ? '#f0b23c' : '#c99a5b';
      ctx.beginPath();
      ctx.arc(cx, faceY, r + 0.11 * scale, 0, Math.PI * 2);
      ctx.stroke();
      drawOptionFace(ctx, option, round.optionStyle === 'picture', cx, faceY, r);
      if (round.optionStyle === 'picture') {
        drawOptionLabel(ctx, option.label, cx, groundY - 0.27 * scale, scale, 1.25);
      }
    }

    // Травинки и цветочек у основания.
    ctx.strokeStyle = '#6cba70';
    ctx.lineWidth = Math.max(1.8, 0.068 * scale);
    ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + side * wallW * 0.48, groundY);
      ctx.quadraticCurveTo(
        cx + side * wallW * 0.55,
        groundY - 0.3 * scale,
        cx + side * wallW * 0.62 + (quiet ? 0 : Math.sin(time * 2 + pos.x + side) * 0.045 * scale),
        groundY - 0.42 * scale
      );
      ctx.stroke();
    }
    if (!solved) {
      ellipse(ctx, cx - wallW * 0.44, groundY - 0.135 * scale, 0.135 * scale, 0.135 * scale, '#ffd166');
      ellipse(ctx, cx - wallW * 0.44, groundY - 0.135 * scale, 0.06 * scale, 0.06 * scale, '#fff8e1');
    }

    // Подсказка у домика, к которому подошёл игрок: остановись и прыгни.
    if (!solved && active && Math.abs(sim.player.x - pos.x) <= 1.9) {
      const bob = quiet ? 0 : Math.sin(time * 5) * 0.12 * scale;
      const cueY = wallTop - roofH * 0.62 - 0.5 * scale + bob;
      ellipse(ctx, cx, cueY, 0.36 * scale, 0.36 * scale, '#fff3cf');
      ctx.lineWidth = Math.max(3, 0.105 * scale);
      ctx.strokeStyle = '#f0b23c';
      ctx.beginPath();
      ctx.arc(cx, cueY, 0.36 * scale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#c07a19';
      ctx.lineWidth = Math.max(3.5, 0.135 * scale);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 0.15 * scale, cueY + 0.06 * scale);
      ctx.lineTo(cx, cueY - 0.12 * scale);
      ctx.lineTo(cx + 0.15 * scale, cueY + 0.06 * scale);
      ctx.stroke();
    }
  }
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
    // Открытые ворота: два столбика с лозами и сияющая арка, повторяющая свод
    const archGrad = ctx.createLinearGradient(cx, groundY - 3.25 * scale, cx, groundY);
    archGrad.addColorStop(0, 'rgba(255,240,170,0.44)');
    archGrad.addColorStop(1, 'rgba(255,240,170,0)');
    ctx.fillStyle = archGrad;
    ctx.beginPath();
    ctx.moveTo(cx - 1.05 * scale, groundY);
    ctx.lineTo(cx - 1.05 * scale, groundY - 2.85 * scale);
    ctx.quadraticCurveTo(cx, groundY - 3.45 * scale, cx + 1.05 * scale, groundY - 2.85 * scale);
    ctx.lineTo(cx + 1.05 * scale, groundY);
    ctx.closePath();
    ctx.fill();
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
    // мягкая стрелка-указатель «путь открыт»
    if (!quiet) {
      const nudge = Math.sin(time * 4.2) * 0.09 * scale;
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(2, 0.055 * scale);
      ctx.strokeStyle = '#fff9e6';
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.moveTo(cx - 0.16 * scale + nudge, groundY - 1.8 * scale);
      ctx.lineTo(cx + 0.24 * scale + nudge, groundY - 1.52 * scale);
      ctx.lineTo(cx - 0.16 * scale + nudge, groundY - 1.24 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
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

export interface OwlRenderState {
  x: number;
  y: number;
  facing: 1 | -1;
  vx?: number;
  tilt?: number;
  speaking?: boolean;
  mode?: 'scout' | 'gate' | 'speak' | 'celebrate';
}

function drawOwl(
  ctx: CanvasRenderingContext2D,
  s: Screen,
  layout: AdventureLevelLayout,
  sim: AdventureSimState,
  time: number,
  quiet: boolean,
  owl?: OwlRenderState
): void {
  const { scale } = s.m;
  const p = sim.player;
  const active = sim.activeGateIndex;
  const speaking = owl?.speaking === true;
  const mode = owl?.mode ?? (active >= 0 ? (speaking ? 'speak' : 'gate') : sim.finished ? 'celebrate' : 'scout');

  let wx: number;
  let wy: number;
  let flip: 1 | -1;
  if (owl) {
    wx = owl.x;
    wy = owl.y;
    flip = owl.facing;
  } else if (active >= 0) {
    const glade = layout.glades[active];
    wx = glade.barrierX - 2.05;
    wy = ADVENTURE_SIM.groundTop + 4.4;
    flip = p.x <= wx ? -1 : 1;
  } else {
    flip = p.facing;
    wx = p.x + (p.facing === 1 ? 4.2 : -2.6);
    wy = p.y + 3.45;
  }

  // Не даём Умке улететь за край экрана.
  const edgeMargin = 1.45 * scale;
  let x = s.sx(wx);
  if (x < edgeMargin) x = edgeMargin;
  if (x > s.m.w - edgeMargin) x = s.m.w - edgeMargin;
  const bobAmp = speaking ? 0.1 : mode === 'celebrate' ? 0.2 : 0.16;
  const y = s.sy(wy) + (quiet ? 0 : Math.sin(time * (mode === 'celebrate' ? 4.2 : 2.3)) * bobAmp * scale);

  // Лёгкий следящий шлейф из 2 золотистых перышек-искр при быстром перелёте.
  const vx = owl?.vx ?? 0;
  if (!quiet && Math.abs(vx) > 2.2) {
    const dir = vx >= 0 ? -1 : 1;
    for (let i = 1; i <= 2; i++) {
      ctx.save();
      ctx.globalAlpha = 0.42 - i * 0.14;
      ellipse(
        ctx,
        x + dir * (0.65 + i * 0.42) * scale,
        y + (0.06 + Math.sin(time * 7 + i * 2) * 0.12) * scale,
        (0.11 - i * 0.025) * scale,
        (0.06 - i * 0.01) * scale,
        '#fff5cf'
      );
      ctx.restore();
    }
  }

  ctx.save();
  ctx.translate(x, y);

  // Тёплое золотистое свечение, когда Умка произносит задание или ждёт у ворот.
  if (speaking || mode === 'gate' || mode === 'speak') {
    const pulse = quiet ? 1 : 0.92 + Math.sin(time * 6.5) * 0.08;
    const haloRadius = (speaking ? 1.18 : 0.92) * scale * pulse;
    const halo = ctx.createRadialGradient(0, 0, 0.2 * scale, 0, 0, haloRadius);
    if (speaking) {
      halo.addColorStop(0, 'rgba(255, 224, 122, 0.56)');
      halo.addColorStop(0.55, 'rgba(255, 200, 82, 0.22)');
      halo.addColorStop(1, 'rgba(255, 200, 82, 0)');
    } else {
      halo.addColorStop(0, 'rgba(255, 240, 190, 0.28)');
      halo.addColorStop(1, 'rgba(255, 240, 190, 0)');
    }
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, haloRadius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Лёгкий наклон по полёту.
  if (!quiet && owl?.tilt) {
    ctx.rotate(owl.tilt);
  }
  ctx.scale(flip * scale, scale);

  // крылья
  const flapSpeed = mode === 'celebrate' ? 12 : Math.abs(vx) > 2.2 ? 11.5 : speaking ? 8.2 : 9;
  const flapAmp = quiet ? 0.1 : Math.abs(vx) > 2.2 ? 0.55 : mode === 'celebrate' ? 0.6 : 0.38;
  const flap = Math.sin(time * flapSpeed) * flapAmp;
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
  // глаза (чуть смотрят вперёд, в сторону собеседника)
  for (const side of [-1, 1]) {
    ellipse(ctx, side * 0.17, -0.1, 0.16, 0.17, OWL.eyeWhite);
    ellipse(ctx, side * 0.17 + 0.045, -0.1, 0.075, 0.085, OWL.pupil);
    ellipse(ctx, side * 0.17 + 0.07, -0.13, 0.026, 0.03, '#ffffff');
  }
  // клюв: плавно открывается и закрывается, когда Умка говорит
  const talkOpen = speaking ? (quiet ? 0.55 : 0.2 + Math.abs(Math.sin(time * 15)) * 0.8) : 0;
  if (talkOpen > 0.05) {
    // тёмная полость рта
    ctx.beginPath();
    ctx.moveTo(-0.06, 0.05);
    ctx.lineTo(0.06, 0.05);
    ctx.lineTo(0, 0.12 + talkOpen * 0.12);
    ctx.closePath();
    ctx.fillStyle = '#5a2b17';
    ctx.fill();
    // верхняя часть клюва
    ctx.beginPath();
    ctx.moveTo(-0.075, 0.04);
    ctx.lineTo(0.075, 0.04);
    ctx.lineTo(0, -0.02 - talkOpen * 0.05);
    ctx.closePath();
    ctx.fillStyle = OWL.beak;
    ctx.fill();
    // нижняя часть клюва
    ctx.beginPath();
    ctx.moveTo(-0.06, 0.1 + talkOpen * 0.06);
    ctx.lineTo(0.06, 0.1 + talkOpen * 0.06);
    ctx.lineTo(0, 0.2 + talkOpen * 0.09);
    ctx.closePath();
    ctx.fillStyle = '#e59a32';
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(-0.07, 0.04);
    ctx.lineTo(0.07, 0.04);
    ctx.lineTo(0, 0.18);
    ctx.closePath();
    ctx.fillStyle = OWL.beak;
    ctx.fill();
  }

  // Тёплые янтарно-золотые звуковые дуги от клюва Умки в сторону Тиши, когда она озвучивает задание.
  if (speaking) {
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const wavePhase = quiet ? 0.5 : (time * 3.1 + i * 0.33) % 1;
      const radius = 0.58 + wavePhase * 0.62;
      const alpha = quiet ? 0.85 - i * 0.2 : Math.sin(wavePhase * Math.PI) * 0.96;
      ctx.strokeStyle = `rgba(245, 158, 11, ${alpha.toFixed(3)})`;
      ctx.lineWidth = Math.max(0.055, 0.088 - wavePhase * 0.03);
      ctx.beginPath();
      ctx.arc(0.18, 0.08, radius, -0.52, 0.52);
      ctx.stroke();
    }
  }

  // лапки
  for (const side of [-1, 1]) {
    ellipse(ctx, side * 0.14, 0.46, 0.08, 0.06, OWL.beak);
  }
  ctx.restore();

  // Маленький значок речи у Умки (вне flip, чтобы не отзеркаливался).
  if (speaking) {
    const badgeX = x + flip * 0.62 * scale;
    const badgeY = y - 0.56 * scale;
    ctx.save();
    ctx.fillStyle = '#fffdf3';
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = Math.max(1.5, 0.06 * scale);
    ctx.beginPath();
    ctx.arc(badgeX, badgeY, 0.23 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // 3 живые полоски громкости
    const bars = [-0.075, 0, 0.075];
    bars.forEach((bx, idx) => {
      const barH = quiet
        ? (idx === 1 ? 0.12 : 0.075)
        : 0.055 + Math.abs(Math.sin(time * 10 + idx * 1.4)) * 0.095;
      ctx.fillStyle = '#d97706';
      roundRectPath(
        ctx,
        badgeX + (bx - 0.02) * scale,
        badgeY - barH * scale,
        0.04 * scale,
        barH * 2 * scale,
        0.02 * scale
      );
      ctx.fill();
    });
    ctx.restore();
  }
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

function drawForegroundGrass(ctx: CanvasRenderingContext2D, s: Screen, pal: Palette, time: number, quiet: boolean): void {
  const { scale, w, h } = s.m;
  const spacing = 1.9;
  const parallaxCam = s.camX * 1.18;
  const first = Math.floor((parallaxCam - s.m.viewW * 0.75) / spacing);
  const last = Math.ceil((parallaxCam + s.m.viewW * 0.75) / spacing);
  for (let i = first; i <= last; i++) {
    const x = (i * spacing - parallaxCam) * scale + w / 2;
    if (x < -scale || x > w + scale) continue;
    const sway = quiet ? 0 : Math.sin(time * 2.1 + i * 1.3) * 0.05 * scale;
    const bladeH = (0.38 + hash(i * 6.7) * 0.32) * scale;
    ctx.strokeStyle = i % 2 === 0 ? pal.grassSide : pal.treeNear;
    ctx.globalAlpha = 0.38;
    ctx.lineWidth = Math.max(2, 0.09 * scale);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, h + 4);
    ctx.quadraticCurveTo(x + sway, h - bladeH * 0.6, x + sway * 1.5 - 0.08 * scale, h - bladeH);
    ctx.stroke();
    if (hash(i * 3.1) > 0.72) {
      ellipse(ctx, x + sway * 1.2, h - bladeH * 0.9, 0.09 * scale, 0.09 * scale, i % 3 === 0 ? '#ffd166' : '#fff5e1');
    }
  }
  ctx.globalAlpha = 1;
}

export interface AdventureParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface AdventureRenderOptions {
  width: number;
  height: number;
  /** Если true — меньше анимаций (настройка «спокойные анимации»). */
  quiet?: boolean;
  /** Лёгкие игровые частицы (пыль, искры, листья, звёздочки). */
  particles?: readonly AdventureParticle[];
  /** Независимое состояние полёта и речи совёнка Умки. */
  owl?: OwlRenderState;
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
  drawHills(ctx, s, pal, spec.theme);
  drawMidTrees(ctx, s, pal);
  drawCaves(ctx, s, layout, pal, time, quiet);
  drawGateColumns(ctx, s, layout, time, quiet);
  drawGround(ctx, s, layout, pal, time);
  drawTrees(ctx, s, layout, pal, time, quiet);
  drawSigns(ctx, s, layout, time, quiet);

  // Верхние деревянные мостики, ветки деревьев и парящие острова
  for (const plat of layout.platforms) {
    drawPlatform(ctx, s, plat, pal, time, quiet);
  }

  // Прыгучие грибы-батуты
  for (const mush of layout.mushrooms) {
    drawMushroom(ctx, s, mush, sim.mushrooms[mush.id] ?? 0, time, quiet);
  }

  // Жёлуди
  for (const acorn of layout.acorns) {
    const x = s.sx(acorn.x);
    if (x < -m.scale || x > m.w + m.scale) continue;
    drawAcorn(ctx, x, s.sy(acorn.y), m.scale, time, acorn.x, !!sim.acorns[acorn.id], quiet);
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
      drawVineGate(ctx, s, glade, sim.gates[i], time, quiet);
    } else if (gate.kind === 'bubble') {
      if (gx > -10 * m.scale && gx < m.w + 10 * m.scale) {
        drawWorldBubbleOptions(ctx, s, sim, i, glade, gate, time, quiet);
      }
      if (gx > -6 * m.scale && gx < m.w + 6 * m.scale) {
        drawVineGate(ctx, s, glade, sim.gates[i], time, quiet);
      }
    } else if (gate.kind === 'dweller') {
      if (gx > -10 * m.scale && gx < m.w + 10 * m.scale) {
        drawWorldDwellerHouses(ctx, s, sim, i, glade, gate, time, quiet);
      }
      if (gx > -6 * m.scale && gx < m.w + 6 * m.scale) {
        drawVineGate(ctx, s, glade, sim.gates[i], time, quiet);
      }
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
  drawOwl(ctx, s, layout, sim, time, quiet, opts.owl);

  // Частицы (пыль, искры жёлудя, звёздочки батута, конфетти ворот)
  if (opts.particles && opts.particles.length > 0) {
    for (const pt of opts.particles) {
      const alpha = Math.max(0, Math.min(1, pt.life / pt.maxLife));
      ctx.globalAlpha = alpha;
      ellipse(ctx, s.sx(pt.x), s.sy(pt.y), pt.size * m.scale * (0.6 + 0.4 * alpha), pt.size * m.scale * (0.6 + 0.4 * alpha), pt.color);
    }
    ctx.globalAlpha = 1;
  }

  // Травинки на переднем плане для объёма
  drawForegroundGrass(ctx, s, pal, time, quiet);

  // Лёгкая виньетка по краям, чтобы середина читалась
  const edge = ctx.createRadialGradient(m.w / 2, m.h / 2, m.h * 0.45, m.w / 2, m.h / 2, m.w * 0.72);
  edge.addColorStop(0, 'rgba(0,0,0,0)');
  edge.addColorStop(1, 'rgba(20,40,30,0.14)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, m.w, m.h);
}
