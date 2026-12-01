import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  X, 
  Maximize2, 
  Minimize2, 
  Volume2, 
  VolumeX, 
  Play, 
  Square, 
  Mountain, 
  Gauge, 
  Timer, 
  MapPin, 
  Flame, 
  Footprints,
  Sparkles,
  Eye,
  EyeOff,
  Tv,
  Clock,
  Music,
  Camera,
  Ghost,
  Trophy,
  ChevronDown,
  Users,
  UserPlus,
  Check
} from 'lucide-react';
import type { TreadmillMetrics, UserProfile, WorkoutGoal } from '../types/treadmill';
import type { WorkoutRecord } from '../types/database';
import { formatDuration, formatPace, calculateStepsForDistance } from '../services/calculations';
import { audioCoach } from '../services/audioCoach';
import { scenicAudioEngine } from '../services/scenicAudioEngine';
import {
  ACHIEVEMENT_CATALOG,
  getUnlockedAchievementIds,
  saveUnlockedAchievementId,
  syncProfileAchievements,
  playSteamAchievementChime,
  playTrainWhistleTone,
  getFoodsBurned,
  OMIYAGE_CATALOG,
  saveUnlockedOmiyageId,
  getUnlockedOmiyageIds,
  syncProfileOmiyage,
  type AchievementItem
} from '../services/scenicAchievements';
import { ScenicAchievementToast } from './ScenicAchievementToast';
import { ScenicGoshuinModal } from './ScenicGoshuinModal';
import { WorkoutPostcardModal } from './WorkoutPostcardModal';
import { ScenicCheckpointPolaroidModal } from './ScenicCheckpointPolaroidModal';
import {
  SCENIC_CHECKPOINTS,
  getCheckpointsByStage,
  getCheckpointsForTargetKm,
  getNextCheckpoint,
  loadUnlockedCheckpoints,
  recordCheckpointUnlock,
  formatSplitPace,
  type CheckpointSplitRecord,
  type ScenicCheckpoint,
  type UnlockedCheckpointHistoryItem,
} from '../services/scenicCheckpoints';

// Ticket 3.3: Elevation Segments along the Scenic Route
export interface ElevationSegment {
  atDistanceM: number;
  incline: number;
  name: string;
  icon: string;
}

export const TERRAIN_PROFILE: ElevationSegment[] = [
  { atDistanceM: 800, incline: 2, name: 'สะพานข้ามคลองเลียบหาด', icon: '🌉' },
  { atDistanceM: 1800, incline: 4, name: 'ทางขึ้นเนินหมู่บ้านคามาคุระ', icon: '🏡' },
  { atDistanceM: 2700, incline: 6, name: 'ทางขึ้นเนินศาลเจ้าป่าไผ่เกียวโต', icon: '⛩️' },
  { atDistanceM: 4000, incline: 4, name: 'เนินหินทางข้ามสะพานเกียวโต', icon: '🪵' },
  { atDistanceM: 5200, incline: 7, name: 'เนินทุ่งดอกไม้บิเอะฮอกไกโด', icon: '🌸' },
  { atDistanceM: 6500, incline: 5, name: 'เนินหิมะขุนเขาฮอกไกโด', icon: '🏔️' },
  { atDistanceM: 7800, incline: 3, name: 'สะพานลอยข้ามแยกโตเกียวเรโทร', icon: '🏙️' },
];

export type ScenicTheme = 'sakura' | 'countryside' | 'sunset' | 'night';
export type ScenicWeather = 'clear' | 'rain' | 'mist' | 'autumn';
export type CompanionType = 'shiba' | 'cat' | 'bunny' | 'none';

export type StageId = 'kamakura' | 'kyoto' | 'hokkaido' | 'tokyo';

export interface StageConfig {
  id: StageId;
  name: string;
  nameEn: string;
  rangeKm: string;
  accent: string;
  tag: string;
  description: string;
  stampSrc: string;
}

export const SCENIC_STAGES: Record<StageId, StageConfig> = {
  kamakura: {
    id: 'kamakura',
    name: 'คามาคุระ & ชายฝั่งโชนัน',
    nameEn: 'Kamakura Coastal',
    rangeKm: '0.0 - 2.5 km',
    accent: '#3B664E',
    tag: '🌊 เลียบหาด & ภูเขาไฟฟูจิ',
    description: 'เส้นทางเลียบหาด รับลมทะเลสดชื่น ชมวิวฟูจิซังและรถไฟโบราณ Enoden',
    stampSrc: '/assets/scenic/stamp-kamakura-coastal.png?v=20261115j',
  },
  kyoto: {
    id: 'kyoto',
    name: 'เกียวโต อาราชิยามะ',
    nameEn: 'Kyoto Arashiyama',
    rangeKm: '2.5 - 5.0 km',
    accent: '#B85737',
    tag: '⛩️ ป่าไผ่ & ใบไม้เปลี่ยนสี',
    description: 'ข้ามสู่เมืองเก่า ร่มรื่นด้วยป่าไผ่ ซุ้มประตูศาลเจ้า และภูติทานูกิ',
    stampSrc: '/assets/scenic/stamp-kyoto-arashiyama.png?v=20261115j',
  },
  hokkaido: {
    id: 'hokkaido',
    name: 'ฮอกไกโด บิเอะ',
    nameEn: 'Hokkaido Biei',
    rangeKm: '5.0 - 7.5 km',
    accent: '#6E5296',
    tag: '🌸 ทุ่งลาเวนเดอร์ & ขุนเขาหิมะ',
    description: 'เนินเขาดอกไม้หลากสีสดชื่น เทือกเขาหิมะไกลสุดตา และฟาร์มโคนม',
    stampSrc: '/assets/scenic/stamp-hokkaido-biei.png?v=20261115j',
  },
  tokyo: {
    id: 'tokyo',
    name: 'มหานครโตเกียว เรโทร',
    nameEn: 'Neo-Tokyo Twilight',
    rangeKm: '7.5 - 10.0+ km',
    accent: '#D97706',
    tag: '🏙️ โตเกียวทาวเวอร์ & ราเมนยาไต',
    description: 'แสงไฟนีออนอบอุ่นยามค่ำคืน ตู้กดน้ำสว่างไสว กลิ่นราเมนฉลองเข้าเส้นชัย',
    stampSrc: '/assets/scenic/stamp-tokyo-shinjuku.png?v=20261115j',
  },
};

interface StageRoadPalette {
  embankment: Record<'night' | 'sunset' | 'day', string>;
  surface: Record<'night' | 'sunset' | 'day', string>;
  curb: Record<'night' | 'sunset' | 'day', string>;
}

const STAGE_ROAD_PALETTES: Record<StageId, StageRoadPalette> = {
  kamakura: {
    embankment: { night: '#132128', sunset: '#643828', day: '#3D5A47' },
    surface: { night: '#293740', sunset: '#CE9674', day: '#EDE3D2' },
    curb: { night: '#3F4C54', sunset: '#9E6E52', day: '#C7B191' },
  },
  kyoto: {
    embankment: { night: '#142119', sunset: '#553D2A', day: '#37533B' },
    surface: { night: '#272B2E', sunset: '#C39278', day: '#E3DCD0' },
    curb: { night: '#39423B', sunset: '#8A6C52', day: '#B8B3A6' },
  },
  hokkaido: {
    embankment: { night: '#151F24', sunset: '#5A4038', day: '#3B5F44' },
    surface: { night: '#1F2735', sunset: '#5E464D', day: '#4E5866' },
    curb: { night: '#303B4C', sunset: '#826B6E', day: '#9CA3AF' },
  },
  tokyo: {
    embankment: { night: '#13111E', sunset: '#3A2438', day: '#2C283B' },
    surface: { night: '#1B1B29', sunset: '#45374A', day: '#3A394A' },
    curb: { night: '#2F3246', sunset: '#66566E', day: '#6B7280' },
  },
};

const getRoadToneKey = (theme: ScenicTheme): 'night' | 'sunset' | 'day' =>
  theme === 'night' ? 'night' : theme === 'sunset' ? 'sunset' : 'day';

export const getStageForDistance = (distanceMeters: number): StageId => {
  if (distanceMeters >= 7500) return 'tokyo';
  if (distanceMeters >= 5000) return 'hokkaido';
  if (distanceMeters >= 2500) return 'kyoto';
  return 'kamakura';
};

/**
 * Automatically determine the scenic theme according to the real-world local time:
 * - 06:00 - 10:59: Sakura Morning (ซากุระ ยามเช้าสดชื่น)
 * - 11:00 - 16:59: Cozy Countryside (ชนบทอบอุ่น ยามกลางวัน)
 * - 17:00 - 18:59: Sunset Beach (เลียบหาด ตะวันตกดิน แดดสีทอง เช่นเวลา 18.00 น.)
 * - 19:00 - 05:59: Starry Night (คืนดาวพราว ยามค่ำคืน)
 */
export const getThemeForCurrentTime = (date: Date = new Date()): ScenicTheme => {
  const hour = date.getHours();
  // 17:00 - 18:59 (5 PM - 6:59 PM): Sunset / Golden hour (18.00 น. โชว์ตะวันตกดิน)
  if (hour >= 17 && hour < 19) {
    return 'sunset';
  }
  // 19:00 - 05:59 (7 PM - 5:59 AM): Night / Starry sky
  if (hour >= 19 || hour < 6) {
    return 'night';
  }
  // 06:00 - 10:59 (6 AM - 10:59 AM): Sakura Morning
  if (hour >= 6 && hour < 11) {
    return 'sakura';
  }
  // 11:00 - 16:59 (11 AM - 4:59 PM): Cozy Countryside / Afternoon
  return 'countryside';
};

export const getTimePeriodLabel = (date: Date = new Date()): string => {
  const hour = date.getHours();
  if (hour >= 17 && hour < 19) return 'ตะวันตกดิน (17:00-19:00)';
  if (hour >= 19 || hour < 6) return 'ค่ำคืนดาวพราว';
  if (hour >= 6 && hour < 11) return 'เช้าสดชื่น (ซากุระ)';
  return 'กลางวันอบอุ่น (ชนบท)';
};

// Safe roundRect polyfill for older iPadOS / Safari versions
if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (
    this: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    radii: number | number[] = 0
  ) {
    const r = typeof radii === 'number' ? radii : Array.isArray(radii) ? (radii[0] || 0) : 0;
    const radius = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    this.moveTo(x + radius, y);
    this.arcTo(x + w, y, x + w, y + h, radius);
    this.arcTo(x + w, y + h, x, y + h, radius);
    this.arcTo(x, y + h, x, y, radius);
    this.arcTo(x, y, x + w, y, radius);
    this.closePath();
    return this;
  };
}

type TopPopoverId = 'profile' | 'stage' | 'scene' | 'sound';

const THEME_OPTIONS: { id: ScenicTheme; emoji: string; label: string; timeRange: string; title: string }[] = [
  { id: 'sakura', emoji: '🌸', label: 'ซากุระ', timeRange: '06:00-11:00', title: 'หุบเขาซากุระ (เช้าตรู่ 06:00 - 11:00)' },
  { id: 'countryside', emoji: '☕', label: 'ชนบท', timeRange: '11:00-17:00', title: 'ทุ่งหญ้าชนบท (กลางวัน 11:00 - 17:00)' },
  { id: 'sunset', emoji: '🌅', label: 'ตะวันตกดิน', timeRange: '17:00-19:00', title: 'เลียบหาดอัสดง (ตะวันตกดิน 17:00 - 19:00)' },
  { id: 'night', emoji: '🌙', label: 'คืนดาว', timeRange: '19:00-06:00', title: 'คืนดาวพราว (ค่ำคืน 19:00 - 06:00)' },
];

const WEATHER_OPTIONS: { id: ScenicWeather; emoji: string; label: string; activeClass: string; title: string }[] = [
  { id: 'clear', emoji: '☀️', label: 'แจ่มใส', activeClass: 'bg-[#52796F] text-white border-[#52796F]', title: 'อากาศแจ่มใส (ตามธีมหลัก)' },
  { id: 'rain', emoji: '🌧️', label: 'ฝนปรอย', activeClass: 'bg-[#4A7A96] text-white border-[#4A7A96]', title: 'ฝนตกปรอยๆ บรรยากาศอบอุ่น (Cozy Drizzle)' },
  { id: 'mist', emoji: '🌫️', label: 'หมอก', activeClass: 'bg-[#6B7F8C] text-white border-[#6B7F8C]', title: 'หมอกยามเช้าลอยเรี่ยเขา (Morning Mist)' },
  { id: 'autumn', emoji: '🍂', label: 'ใบไม้ร่วง', activeClass: 'bg-[#C46849] text-white border-[#C46849]', title: 'ลมใบไม้ร่วงสีทอง (Autumn Breeze)' },
];

const COMPANION_OPTIONS: { id: CompanionType; emoji: string; label: string; activeClass: string; title: string }[] = [
  { id: 'shiba', emoji: '🐕', label: 'ชิบะ', activeClass: 'bg-[#C46849] text-white border-[#C46849]', title: 'น้องหมาชิบะ' },
  { id: 'cat', emoji: '🐈', label: 'แมวส้ม', activeClass: 'bg-[#C46849] text-white border-[#C46849]', title: 'น้องแมวส้ม' },
  { id: 'bunny', emoji: '🐰', label: 'กระต่าย', activeClass: 'bg-[#C46849] text-white border-[#C46849]', title: 'น้องกระต่าย' },
  { id: 'none', emoji: '🏃', label: 'วิ่งเดี่ยว', activeClass: 'bg-[#52796F] text-white border-[#52796F]', title: 'วิ่งเดี่ยว' },
];

const CITY_ROUTE_STOPS: { id: StageId; label: string; emoji: string; startKm: number; endKm: number }[] = [
  { id: 'kamakura', label: 'คามาคุระ', emoji: '🌊', startKm: 0, endKm: 2.5 },
  { id: 'kyoto', label: 'เกียวโต', emoji: '⛩️', startKm: 2.5, endKm: 5.0 },
  { id: 'hokkaido', label: 'ฮอกไกโด', emoji: '🌸', startKm: 5.0, endKm: 7.5 },
  { id: 'tokyo', label: 'โตเกียว', emoji: '🏙️', startKm: 7.5, endKm: 10.0 },
];

const getSpriteGridCell = (index: number, cols: number, totalCells: number) => {
  const safeIdx = ((index % totalCells) + totalCells) % totalCells;
  return {
    col: safeIdx % cols,
    row: Math.floor(safeIdx / cols),
  };
};

// Curated 15 clean sakura tree cells from the 4x4 sheet (excluding [2, 2] which has a cropped grass mound)
const SAKURA_TREE_CELLS: ReadonlyArray<readonly [number, number]> = [
  [0, 0], [1, 0], [2, 0], [3, 0],
  [0, 1], [1, 1], [2, 1], [3, 1],
  [0, 2], [1, 2], [3, 2],
  [0, 3], [1, 3], [2, 3], [3, 3],
];

interface ScenicBannerItem {
  id: string;
  kind: 'stage' | 'omiyage' | 'checkpoint' | 'milestone' | 'info';
  priority: number;
  title: string;
  subtitle?: string;
  kicker?: string;
  accent?: string;
  stampSrc?: string;
  imageSrc?: string;
  checkpointId?: string;
  emoji?: string;
  durationMs: number;
}

type RunnerMovementState = 'idle' | 'walk' | 'run';

interface RunnerSpriteSet {
  runnerFemaleIdle: HTMLImageElement | null;
  runnerFemaleWalk: HTMLImageElement | null;
  runnerFemaleRun: HTMLImageElement | null;
  runnerMaleIdle: HTMLImageElement | null;
  runnerMaleWalk: HTMLImageElement | null;
  runnerMaleRun: HTMLImageElement | null;
}

const RUNNER_WALK_THRESHOLD_KMH = 5.5;
const RUNNER_IDLE_CYCLE = [0, 0, 0, 1, 1, 2, 2, 1, 1, 0, 0, 0, 0, 0, 3, 0] as const;
const PET_IDLE_CYCLE = [4, 5, 4, 6, 4, 5, 4, 7] as const;

const getRunnerMovementState = (speedKmh: number): RunnerMovementState => {
  if (speedKmh <= 0.15) return 'idle';
  if (speedKmh < RUNNER_WALK_THRESHOLD_KMH) return 'walk';
  return 'run';
};

/** Resolve the character sprite sheet and column frame for the active gender and gait. */
const resolveRunnerSpriteFrame = (
  assets: RunnerSpriteSet,
  gender: UserProfile['gender'] | undefined,
  movement: RunnerMovementState,
  phase: number,
  idleTimeSec = 0
): { sprite: HTMLImageElement | null; col: number } => {
  const isMale = gender === 'male';
  const idleImg = isMale ? (assets.runnerMaleIdle ?? assets.runnerFemaleIdle) : assets.runnerFemaleIdle;
  const walkImg = isMale ? (assets.runnerMaleWalk ?? assets.runnerFemaleWalk) : assets.runnerFemaleWalk;
  const runImg = isMale ? (assets.runnerMaleRun ?? assets.runnerFemaleRun) : assets.runnerFemaleRun;

  if (movement === 'idle') {
    const idleIdx = Math.floor(Math.max(0, idleTimeSec) * 5.5) % RUNNER_IDLE_CYCLE.length;
    return { sprite: idleImg, col: RUNNER_IDLE_CYCLE[idleIdx] };
  }
  const stepFrame = Math.floor(phase / (Math.PI / 2)) % 4;
  if (movement === 'walk') {
    return { sprite: walkImg ?? runImg, col: stepFrame };
  }
  return { sprite: runImg, col: stepFrame };
};

/**
 * Phase 14: Draw a Japanese Roadside Marathon Aid Station Booth & Nobori Banner Flag
 * anchored onto the inclined promenade at the checkpoint's world distance.
 */
function drawCheckpointAidStationOnRoad(
  ctx: CanvasRenderingContext2D,
  cp: ScenicCheckpoint,
  cpX: number,
  roadY: number,
  inclineAngle: number,
  windTime: number,
  theme: ScenicTheme,
  isNearbyRunner: boolean,
  drawGlowFn: (x: number, y: number, r: number, alpha: number) => void
) {
  ctx.save();
  ctx.translate(cpX, roadY);
  ctx.rotate(-inclineAngle);

  // Soft ground contact shadow
  ctx.fillStyle = 'rgba(28, 22, 18, 0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 34, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Warm ambient paper lantern glow at dusk/night or when runner arrives
  if (theme === 'night' || theme === 'sunset' || isNearbyRunner) {
    const glowAlpha = theme === 'night' ? 0.52 : isNearbyRunner ? 0.36 : 0.24;
    drawGlowFn(-16, -42, 46, glowAlpha);
  }

  // 1. Tall Japanese Nobori Banner Flag on right verge (rises clearly above cockpit dock)
  const poleX = 34;
  const poleH = 118;
  const wave = Math.sin(windTime * 4.2 + cp.globalIndex) * 2.2;

  ctx.strokeStyle = '#5D4037';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(poleX, 1);
  ctx.lineTo(poleX, -poleH);
  ctx.stroke();

  // Top horizontal crossbar
  ctx.beginPath();
  ctx.moveTo(poleX, -poleH + 3);
  ctx.lineTo(poleX - 34, -poleH + 3);
  ctx.stroke();

  // Flowing Nobori Banner Cloth tinted in stage accent
  ctx.save();
  ctx.fillStyle = cp.stageAccent;
  ctx.strokeStyle = '#FAF7F2';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(poleX - 2, -poleH + 4);
  ctx.lineTo(poleX - 34, -poleH + 4);
  ctx.quadraticCurveTo(poleX - 35 + wave, -poleH + 40, poleX - 33 + wave * 0.7, -poleH + 74);
  ctx.lineTo(poleX - 2, -poleH + 74);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cream emblem & km pill inside Nobori flag
  ctx.fillStyle = '#FAF7F2';
  ctx.beginPath();
  ctx.roundRect(poleX - 31 + wave * 0.25, -poleH + 10, 27, 40, 5);
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '13px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText(cp.icon, poleX - 17.5 + wave * 0.25, -poleH + 22);

  ctx.fillStyle = '#2C2621';
  ctx.font = 'bold 9px ui-monospace, monospace';
  ctx.fillText(`${cp.km.toFixed(1)}k`, poleX - 17.5 + wave * 0.25, -poleH + 39);

  ctx.fillStyle = '#FAF7F2';
  ctx.font = 'bold 9px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText('休憩所', poleX - 17.5 + wave * 0.45, -poleH + 63);
  ctx.restore();

  // 2. Cedar Aid Station Table + Cream Runner + Noren Curtain Valance
  ctx.fillStyle = '#6E4F3A';
  ctx.fillRect(-26, -24, 5, 24);
  ctx.fillRect(10, -24, 5, 24);

  // Table top & white cloth
  ctx.fillStyle = '#FAF7F2';
  ctx.strokeStyle = '#5D4037';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(-29, -29, 47, 10, 3);
  ctx.fill();
  ctx.stroke();

  // Stage-accent Noren Valance Panels
  ctx.fillStyle = cp.stageAccent;
  ctx.fillRect(-27, -23, 43, 8);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-12, -23);
  ctx.lineTo(-12, -15);
  ctx.moveTo(2, -23);
  ctx.lineTo(2, -15);
  ctx.stroke();

  // Tiny hydration paper cups on the counter
  for (let c = 0; c < 3; c++) {
    const cupX = -20 + c * 9;
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = cp.stageAccent;
    ctx.lineWidth = 1;
    ctx.fillRect(cupX, -35, 5.5, 6);
    ctx.strokeRect(cupX, -35, 5.5, 6);
  }

  // Lantern pole on left edge of table
  ctx.strokeStyle = '#4A3525';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-25, -29);
  ctx.lineTo(-25, -52);
  ctx.lineTo(-18, -52);
  ctx.stroke();

  ctx.fillStyle = '#FFECB3';
  ctx.strokeStyle = '#C44536';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(-18, -46, 5, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 3. Hovering Washi Aid-Treat Medallion (cleanly left of Nobori flag with zero overlap)
  const bob = Math.sin(windTime * 3.4 + cp.globalIndex) * 2.8;
  const orbX = -20;
  const orbY = -74 + bob;
  ctx.save();
  ctx.fillStyle = isNearbyRunner ? '#FFF8E7' : 'rgba(252, 248, 240, 0.94)';
  ctx.strokeStyle = isNearbyRunner ? '#D4AF37' : cp.stageAccent;
  ctx.lineWidth = isNearbyRunner ? 2.2 : 1.6;
  ctx.beginPath();
  ctx.arc(orbX, orbY, 14.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.font = '15px ui-sans-serif, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(cp.aidStationTreat.emoji, orbX, orbY + 0.5);
  ctx.restore();

  ctx.restore();
}

/**
 * Phase 14: Draw a Traditional Japanese Wooden Approach Signpost (道標) in the clear horizon space
 * whenever the runner is within 120m of the next checkpoint.
 */
function drawCheckpointApproachSignpost(
  ctx: CanvasRenderingContext2D,
  cp: ScenicCheckpoint,
  metersRemaining: number,
  width: number,
  height: number,
  roadRightY: number,
  windTime: number,
  theme: ScenicTheme
) {
  if (metersRemaining < 1 || metersRemaining > 120) return;

  const alpha = Math.min(1, (124 - metersRemaining) / 14);
  if (alpha <= 0.04) return;

  const isImminent = metersRemaining <= 25;
  const cardW = Math.min(238, Math.max(194, width * 0.25));
  const cardH = 72;
  const cardX = Math.max(12, width - cardW - 18);
  const cardY = Math.max(226, Math.min(roadRightY - 134, height * 0.47));
  const pulse = isImminent ? 0.5 + 0.5 * Math.sin(windTime * 7) : 0;

  ctx.save();
  ctx.globalAlpha = alpha;

  // Slender cedar post descending cleanly down toward the roadside shoulder
  const postX = cardX + cardW * 0.72;
  ctx.fillStyle = '#5D4037';
  ctx.fillRect(postX - 3, cardY + cardH - 2, 6, Math.max(18, roadRightY - (cardY + cardH)));

  // Soft shadow behind board
  ctx.fillStyle = theme === 'night' ? 'rgba(10, 12, 22, 0.42)' : 'rgba(35, 28, 20, 0.2)';
  ctx.beginPath();
  ctx.roundRect(cardX + 3, cardY + 4, cardW, cardH, 12);
  ctx.fill();

  // Sloped Japanese Cedar Roof Cap (屋根)
  ctx.fillStyle = '#5D4037';
  ctx.strokeStyle = '#3E2723';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(cardX - 5, cardY + 5);
  ctx.lineTo(cardX + cardW * 0.5, cardY - 8);
  ctx.lineTo(cardX + cardW + 5, cardY + 5);
  ctx.lineTo(cardX + cardW + 2, cardY + 9);
  ctx.lineTo(cardX - 2, cardY + 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Warm Washi Signboard Body
  ctx.fillStyle = 'rgba(252, 248, 240, 0.96)';
  ctx.strokeStyle = isImminent
    ? `rgba(217, 119, 6, ${0.75 + pulse * 0.25})`
    : cp.stageAccent;
  ctx.lineWidth = isImminent ? 2.2 : 1.6;
  ctx.beginPath();
  ctx.roundRect(cardX, cardY + 4, cardW, cardH - 4, 11);
  ctx.fill();
  ctx.stroke();

  // Stage-colored left ribbon accent
  ctx.fillStyle = cp.stageAccent;
  ctx.beginPath();
  ctx.roundRect(cardX + 5, cardY + 10, 4.5, cardH - 18, 2.25);
  ctx.fill();

  // Top Header Row: Distance Countdown Pill + Target Km
  const badgeX = cardX + 14;
  const badgeY = cardY + 11;
  ctx.fillStyle = isImminent ? '#B3392B' : '#2D523E';
  ctx.beginPath();
  ctx.roundRect(badgeX, badgeY, 96, 17, 8.5);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 9.5px ui-monospace, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`➔ อีก ${Math.round(metersRemaining)} m`, badgeX + 7, badgeY + 9);

  ctx.fillStyle = '#7A6E65';
  ctx.font = 'bold 9.5px ui-monospace, monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`${cp.km.toFixed(1)} km`, cardX + cardW - 10, badgeY + 9);

  // Checkpoint Label
  ctx.fillStyle = '#2C2621';
  ctx.font = 'bold 11.5px ui-sans-serif, system-ui, sans-serif';
  ctx.textAlign = 'left';
  const maxTextW = cardW - 24;
  let titleStr = `${cp.icon} ${cp.label}`;
  while (ctx.measureText(titleStr).width > maxTextW && titleStr.length > 8) {
    titleStr = `${titleStr.slice(0, -2)}…`;
  }
  ctx.fillText(titleStr, cardX + 14, cardY + 37);

  // Aid Treat Teaser
  ctx.fillStyle = '#9A5B13';
  ctx.font = '600 10px ui-sans-serif, system-ui, sans-serif';
  let treatStr = `${cp.aidStationTreat.emoji} พักรับ: ${cp.aidStationTreat.name}`;
  while (ctx.measureText(treatStr).width > maxTextW && treatStr.length > 8) {
    treatStr = `${treatStr.slice(0, -2)}…`;
  }
  ctx.fillText(treatStr, cardX + 14, cardY + 51);

  // Smooth bottom approach fill track (120m -> 0m)
  const trackX = cardX + 14;
  const trackY = cardY + cardH - 10;
  const trackW = cardW - 24;
  const fillRatio = Math.max(0.05, Math.min(1, (120 - metersRemaining) / 120));

  ctx.fillStyle = '#EAE3D9';
  ctx.beginPath();
  ctx.roundRect(trackX, trackY, trackW, 3.5, 2);
  ctx.fill();

  ctx.fillStyle = isImminent ? '#D97706' : cp.stageAccent;
  ctx.beginPath();
  ctx.roundRect(trackX, trackY, trackW * fillRatio, 3.5, 2);
  ctx.fill();

  ctx.restore();
}

type ScenicEncounterKind = 'deer' | 'lantern' | 'tanuki' | 'cow' | 'tokyoCat';

interface NearbyPetEncounter {
  key: string;
  kind: ScenicEncounterKind;
  x: number;
}

const COMPANION_REACTION_BUBBLES: Record<Exclude<CompanionType, 'none'>, Record<ScenicEncounterKind, string>> = {
  shiba: {
    deer: '🐕 บ๊อก! กวาง!',
    lantern: '🐾 แมวกวัก!',
    tanuki: '🐕 ฟุดฟิด~!',
    cow: '🐾 มอว์~!',
    tokyoCat: '🐕 เหมียว~!',
  },
  cat: {
    deer: '🐈 เมี๊ยว~?',
    lantern: '✨ เพื่อนแมว!',
    tanuki: '🐾 เมี๊ยว~!',
    cow: '🐈 ตัวใหญ่จัง!',
    tokyoCat: '💛 เมี๊ยวๆ!',
  },
  bunny: {
    deer: '🐰 หูกระดิก!',
    lantern: '🌸 น่ารัก!',
    tanuki: '✨ จิ๊ดๆ!',
    cow: '🐰 ฟุดฟิด~',
    tokyoCat: '🐾 เมี๊ยว~',
  },
};

/** Resolve companion pet sprite sheet cell: row 0 cols 0-3 run, cols 4-7 animated idle, row 1 cols 0-3 calm walk. */
const resolveCompanionSpriteCell = (
  assets: { petShiba: HTMLImageElement | null; petCat: HTMLImageElement | null; petBunny: HTMLImageElement | null },
  companion: CompanionType,
  movement: RunnerMovementState,
  phase: number,
  idleTimeSec = 0
): { sprite: HTMLImageElement | null; col: number; row: number } => {
  if (companion === 'none') {
    return { sprite: null, col: 0, row: 0 };
  }
  const spriteMap: Record<Exclude<CompanionType, 'none'>, HTMLImageElement | null> = {
    shiba: assets.petShiba,
    cat: assets.petCat,
    bunny: assets.petBunny,
  };
  const sprite = spriteMap[companion];
  if (movement === 'idle') {
    const idleIdx = Math.floor(Math.max(0, idleTimeSec) * 4.0) % PET_IDLE_CYCLE.length;
    return { sprite, col: PET_IDLE_CYCLE[idleIdx], row: 0 };
  }
  const stepFrame = Math.floor(phase / (Math.PI / 2)) % 4;
  return { sprite, col: stepFrame, row: movement === 'walk' ? 1 : 0 };
};

/** Pick the closest upcoming or beside roadside encounter for the companion pet to greet. */
const pickCloserPetEncounter = (
  current: NearbyPetEncounter | null,
  candidateKey: string,
  kind: ScenicEncounterKind,
  candidateX: number,
  runnerX: number
): NearbyPetEncounter | null => {
  const relX = candidateX - runnerX;
  if (relX < -25 || relX > 125) return current;
  if (!current || Math.abs(relX) < Math.abs(current.x - runnerX)) {
    return { key: candidateKey, kind, x: candidateX };
  }
  return current;
};

interface ScenicJourneyModalProps {
  isOpen: boolean;
  onClose: () => void;
  metrics: TreadmillMetrics;
  activeProfile: UserProfile;
  profiles?: UserProfile[];
  onSelectProfile?: (id: string) => void;
  onOpenProfileManager?: () => void;
  goal?: WorkoutGoal;
  onSetSpeed: (speed: number) => void;
  onSetIncline: (incline: number) => void;
  onStart: (speed?: number) => void;
  onStop: () => void;
  onOpenGiantHud?: () => void;
  deviceName?: string;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  rotSpeed: number;
  alpha: number;
  color: string;
  type?: 'default' | 'rain' | 'autumn';
}

interface RainRipple {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
  active: boolean;
}

interface MicroFxParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  kind: 'dust' | 'splash' | 'breath';
  active: boolean;
}

const THEME_LAYER_FILTERS = {
  landmark: {
    night: 'brightness(0.68) saturate(0.85) hue-rotate(-10deg)',
    sunset: 'brightness(0.95) saturate(1.15) hue-rotate(-8deg)',
  },
  mountain: {
    night: 'brightness(0.65) saturate(0.85) hue-rotate(-10deg)',
    sunset: 'brightness(0.92) saturate(1.15) hue-rotate(-8deg)',
  },
  hills: {
    night: 'brightness(0.58) saturate(0.85) hue-rotate(-5deg)',
    sunset: 'brightness(0.92) saturate(1.12) hue-rotate(-5deg)',
  },
  train: {
    night: 'brightness(0.68) saturate(0.9)',
    sunset: 'brightness(0.95) saturate(1.15) hue-rotate(-6deg)',
  },
  cloud: {
    night: 'brightness(0.42) saturate(0.75) hue-rotate(-12deg)',
    sunset: 'brightness(0.95) sepia(0.3) saturate(1.4) hue-rotate(-16deg)',
  },
} as const;

const TOKYO_NEON_SIGNS: readonly [number, number, number, number, 'pink' | 'cyan' | 'vending'][] = [
  [0.028, 0.806, 20, 7, 'cyan'],
  [0.064, 0.725, 8, 18, 'pink'],
  [0.190, 0.875, 16, 22, 'vending'],
  [0.226, 0.785, 22, 10, 'pink'],
  [0.250, 0.785, 14, 10, 'cyan'],
  [0.264, 0.745, 7, 16, 'pink'],
  [0.365, 0.892, 16, 22, 'vending'],
  [0.528, 0.806, 20, 7, 'cyan'],
  [0.564, 0.725, 8, 18, 'pink'],
  [0.690, 0.875, 16, 22, 'vending'],
  [0.726, 0.785, 22, 10, 'pink'],
  [0.750, 0.785, 14, 10, 'cyan'],
  [0.764, 0.745, 7, 16, 'pink'],
  [0.865, 0.892, 16, 22, 'vending'],
];

const TOKYO_LIT_WINDOWS: readonly [number, number, number, number][] = [
  [0.042, 0.422, 7, 4],
  [0.130, 0.566, 12, 7],
  [0.165, 0.656, 12, 8],
  [0.340, 0.665, 16, 8],
  [0.478, 0.665, 12, 8],
  [0.565, 0.390, 8, 4],
  [0.630, 0.566, 12, 7],
  [0.665, 0.656, 12, 8],
  [0.840, 0.665, 16, 8],
  [0.978, 0.665, 12, 8],
];

const getThemeLayerFilter = (
  theme: ScenicTheme,
  layer: keyof typeof THEME_LAYER_FILTERS
): string | null => {
  if (theme === 'night') return THEME_LAYER_FILTERS[layer].night;
  if (theme === 'sunset') return THEME_LAYER_FILTERS[layer].sunset;
  return null;
};

const spawnMicroFx = (
  pool: MicroFxParticle[],
  kind: MicroFxParticle['kind'],
  x: number,
  y: number,
  vx: number,
  vy: number,
  size: number,
  maxLife: number
) => {
  const slot = pool.find((p) => !p.active);
  if (!slot) return;
  slot.kind = kind;
  slot.x = x;
  slot.y = y;
  slot.vx = vx;
  slot.vy = vy;
  slot.size = size;
  slot.life = 0;
  slot.maxLife = maxLife;
  slot.active = true;
};

export const ScenicJourneyModal: React.FC<ScenicJourneyModalProps> = ({
  isOpen,
  onClose,
  metrics,
  activeProfile,
  profiles = [],
  onSelectProfile,
  onOpenProfileManager,
  goal,
  onSetSpeed,
  onSetIncline,
  onStart,
  onStop,
  onOpenGiantHud,
  deviceName,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // User Settings & Real-World Time Theme
  // Default: isAutoTheme = true (syncs with real-world time e.g. 18:00 shows sunset)
  // If user clicks a specific theme, isAutoTheme becomes false without forcing
  const [isAutoTheme, setIsAutoTheme] = useState(true);
  const [manualTheme, setManualTheme] = useState<ScenicTheme>(() => getThemeForCurrentTime(new Date()));
  const [currentTime, setCurrentTime] = useState<Date>(() => new Date());

  // Active theme dynamically computed
  const theme: ScenicTheme = isAutoTheme ? getThemeForCurrentTime(currentTime) : manualTheme;

  const [companion, setCompanion] = useState<CompanionType>('shiba');
  const [weather, setWeather] = useState<ScenicWeather>(() => {
    try {
      const saved = localStorage.getItem('scenic_journey_weather');
      if (saved === 'clear' || saved === 'rain' || saved === 'mist' || saved === 'autumn') {
        return saved as ScenicWeather;
      }
    } catch {}
    return 'clear';
  });
  const [zenMode, setZenMode] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Phase 3: Flow State Ambient Soundscape & Unified Top Popover State
  const [ambientSoundEnabled, setAmbientSoundEnabled] = useState(() => scenicAudioEngine.getIsEnabled());
  const [ambientVolume, setAmbientVolume] = useState(() => scenicAudioEngine.getVolume());
  const [ambientDucked, setAmbientDucked] = useState(() => scenicAudioEngine.getIsDucked());
  const [activeTopMenu, setActiveTopMenu] = useState<TopPopoverId | null>(null);

  // Ticket 2.1: 30fps Battery Saver / Low Power Throttle Mode
  const [targetFps, setTargetFps] = useState<30 | 60>(() => {
    try {
      const saved = localStorage.getItem('scenic_target_fps');
      return saved === '30' ? 30 : 60;
    } catch {
      return 60;
    }
  });
  const targetFpsRef = useRef<30 | 60>(targetFps);
  useEffect(() => {
    targetFpsRef.current = targetFps;
    try {
      localStorage.setItem('scenic_target_fps', targetFps.toString());
    } catch {}
  }, [targetFps]);

  const handleToggleFps = () => {
    setTargetFps((prev) => (prev === 60 ? 30 : 60));
  };

  const handleToggleAudioDucking = () => {
    const nextDucked = scenicAudioEngine.toggleDucked();
    setAmbientDucked(nextDucked);
  };

  // Phase 3: Start/Stop Flow State Audio Engine when Modal Opens/Closes
  useEffect(() => {
    if (isOpen) {
      scenicAudioEngine.start(theme, weather);
    } else {
      scenicAudioEngine.stop();
    }
    return () => {
      scenicAudioEngine.stop();
    };
  }, [isOpen]);

  // Phase 3: Crossfade Soundscape smoothly when theme or weather changes
  useEffect(() => {
    if (isOpen) {
      scenicAudioEngine.updateState(theme, weather);
    }
  }, [theme, weather, isOpen]);

  const handleToggleAmbient = () => {
    const nextState = scenicAudioEngine.toggleEnabled();
    setAmbientSoundEnabled(nextState);
  };

  const handleSetAmbientVolume = (vol: number) => {
    scenicAudioEngine.setVolume(vol);
    setAmbientVolume(vol);
    if (!ambientSoundEnabled && vol > 0) {
      scenicAudioEngine.setEnabled(true);
      setAmbientSoundEnabled(true);
    }
  };

  // Phase 4: Ghost Pacer State & Postcard Capture
  const [pacerEnabled, setPacerEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('scenic_pacer_enabled') === 'true';
    } catch {
      return false;
    }
  });
  const [pacerSpeed, setPacerSpeed] = useState<number>(() => {
    try {
      const s = localStorage.getItem('scenic_pacer_speed');
      return s ? parseFloat(s) : 6.0;
    } catch {
      return 6.0;
    }
  });
  const [pacerDeltaDisplay, setPacerDeltaDisplay] = useState<number>(0);
  const [isCapturingPostcard, setIsCapturingPostcard] = useState<boolean>(false);
  const [showShutterFlash, setShowShutterFlash] = useState<boolean>(false);

  // Phase 1: Steam-Style Achievement Engine State & Queue (Profile Isolated)
  const [achievementQueue, setAchievementQueue] = useState<AchievementItem[]>([]);
  const unlockedInSessionRef = useRef<Set<string>>(new Set());
  const [unlockedCount, setUnlockedCount] = useState<number>(() => getUnlockedAchievementIds(activeProfile.id).length);
  const [bannerQueue, setBannerQueue] = useState<ScenicBannerItem[]>([]);
  const prevProfileIdRef = useRef<string>(activeProfile.id);

  // Enqueue top-center banner with strict priority (stage=1, omiyage=2, milestone=3, info=4) so alerts never overlap
  const enqueueBanner = useCallback((item: ScenicBannerItem) => {
    setBannerQueue((prev) => {
      if (item.kind === 'info') {
        const rest = prev.filter((b, idx) => idx === 0 || b.kind !== 'info');
        if (rest[0]?.kind === 'info') {
          return [item, ...rest.slice(1)];
        }
        return [...rest, item].sort((a, b) => a.priority - b.priority).slice(0, 6);
      }
      if (prev.some((b) => b.id === item.id || (b.kind === item.kind && b.title === item.title))) {
        return prev;
      }
      return [...prev, item].sort((a, b) => a.priority - b.priority).slice(0, 6);
    });
  }, []);

  const dismissBanner = useCallback((id: string) => {
    setBannerQueue((prev) => prev.filter((b) => b.id !== id));
  }, []);

  // Prevent underlying dashboard page from scrolling behind the fullscreen modal
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  // Sync profile achievements & omiyage whenever activeProfile changes or modal opens
  useEffect(() => {
    let isCancelled = false;
    const isProfileChanged = prevProfileIdRef.current !== activeProfile.id;
    if (isProfileChanged) {
      prevProfileIdRef.current = activeProfile.id;
      unlockedInSessionRef.current.clear();
      droppedOmiyageEncountersRef.current.clear();
      setAchievementQueue([]);
    }

    setUnlockedCount(getUnlockedAchievementIds(activeProfile.id).length);
    setUnlockedCheckpointsHistory(loadUnlockedCheckpoints(activeProfile.id));
    if (isProfileChanged) {
      passedCheckpointsSessionRef.current.clear();
      setSessionCheckpointSplits({});
    }
    syncProfileAchievements(activeProfile.id).then((ids) => {
      if (!isCancelled) {
        setUnlockedCount(ids.length);
      }
    }).catch(() => {});
    syncProfileOmiyage(activeProfile.id).catch(() => {});

    return () => {
      isCancelled = true;
    };
  }, [activeProfile.id, isOpen]);
  const maxSpeedReachedRef = useRef<number>(0);
  const hasCapturedPostcardRef = useRef<boolean>(false);
  const [showGoshuinModal, setShowGoshuinModal] = useState<boolean>(false);

  // Phase 13: Interactive Checkpoint Polaroid Card & Split Tracking State
  const [selectedCheckpointModal, setSelectedCheckpointModal] = useState<ScenicCheckpoint | null>(null);
  const [sessionCheckpointSplits, setSessionCheckpointSplits] = useState<Record<string, CheckpointSplitRecord>>({});
  const [unlockedCheckpointsHistory, setUnlockedCheckpointsHistory] = useState<Record<string, UnlockedCheckpointHistoryItem>>(() =>
    loadUnlockedCheckpoints(activeProfile.id)
  );
  const passedCheckpointsSessionRef = useRef<Set<string>>(new Set());
  const prevCheckpointTrackRef = useRef<{
    distM: number;
    splitAnchorDistM: number;
    splitAnchorSec: number;
  }>({
    distM: metrics.distanceMeters || 0,
    splitAnchorDistM: 0,
    splitAnchorSec: 0,
  });

  // Postcard Preview & Save Modal State (Unified with Animated WorkoutPostcardModal)
  const [livePostcardRecord, setLivePostcardRecord] = useState<WorkoutRecord | null>(null);

  // Phase 2 & 5: Roadside Encounters Tracking Refs
  const encounteredDeerRef = useRef<boolean>(false);
  const encounteredLanternRef = useRef<boolean>(false);
  const encounteredTrainRef = useRef<boolean>(false);
  const encounteredTanukiRef = useRef<boolean>(false);
  const encounteredCowRef = useRef<boolean>(false);
  const encounteredMailboxCatRef = useRef<boolean>(false);

  // Ticket 3.2: Roadside Mystery Omiyage Drop tracking
  const droppedOmiyageEncountersRef = useRef<Set<string>>(new Set());
  const triggerOmiyageDrop = useCallback((encounterId: string, region: 'kamakura' | 'kyoto' | 'hokkaido' | 'tokyo') => {
    if (droppedOmiyageEncountersRef.current.has(encounterId)) return;
    droppedOmiyageEncountersRef.current.add(encounterId);

    const regionItems = OMIYAGE_CATALOG.filter((item) => item.region === region);
    if (regionItems.length === 0) return;

    const unlocked = new Set(getUnlockedOmiyageIds(activeProfile.id));
    const unobtained = regionItems.filter((i) => !unlocked.has(i.id));
    const candidate = unobtained.length > 0
      ? unobtained[Math.floor(Math.random() * unobtained.length)]
      : regionItems[Math.floor(Math.random() * regionItems.length)];

    saveUnlockedOmiyageId(activeProfile.id, candidate.id);
    enqueueBanner({
      id: `omiyage_${candidate.id}_${encounterId}`,
      kind: 'omiyage',
      priority: 2,
      kicker: `ของที่ระลึกประจำถิ่น (${candidate.regionName})`,
      title: `${candidate.emoji} ${candidate.name}`,
      subtitle: 'เก็บเข้าตู้สะสม Goshuincho แล้ว!',
      durationMs: 4500,
    });
    if (ambientAudioCtxRef.current) {
      playSteamAchievementChime(ambientAudioCtxRef.current);
    }
  }, [activeProfile.id, enqueueBanner]);

  // Ticket 3.3: Auto-Incline Terrain Profile & Safety Warning Protocol
  const [autoInclineEnabled, setAutoInclineEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('scenic_auto_incline_enabled') === 'true';
    } catch {
      return false;
    }
  });

  const [inclineWarning, setInclineWarning] = useState<{
    segment: ElevationSegment;
    countdown: number;
  } | null>(null);

  const warnedSegmentDistRef = useRef<number>(-1);
  const cancelledSegmentDistRef = useRef<number>(-1);

  const handleToggleAutoIncline = () => {
    setAutoInclineEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('scenic_auto_incline_enabled', next.toString());
      } catch {}
      return next;
    });
  };

  const handleCancelAutoIncline = () => {
    if (inclineWarning) {
      cancelledSegmentDistRef.current = inclineWarning.segment.atDistanceM;
      setInclineWarning(null);
      enqueueBanner({
        id: `info_incline_cancel_${inclineWarning.segment.atDistanceM}`,
        kind: 'info',
        priority: 4,
        emoji: '✕',
        title: `ยกเลิกการปรับความชัน ${inclineWarning.segment.name}`,
        durationMs: 2800,
      });
    }
  };

  const handleAcceptAutoInclineImmediately = () => {
    if (inclineWarning) {
      const seg = inclineWarning.segment;
      onSetIncline(seg.incline);
      setTargetIncline(seg.incline);
      cancelledSegmentDistRef.current = seg.atDistanceM;
      setInclineWarning(null);
      enqueueBanner({
        id: `info_incline_apply_${seg.atDistanceM}`,
        kind: 'info',
        priority: 4,
        emoji: '⛰️',
        title: `ปรับความชันเป็นระดับ ${seg.incline} ตามภูมิประเทศ: ${seg.name}`,
        durationMs: 3200,
      });
    }
  };

  // Incline Warning Countdown Timer Effect
  useEffect(() => {
    if (!inclineWarning) return;
    if (inclineWarning.countdown <= 0) {
      const seg = inclineWarning.segment;
      onSetIncline(seg.incline);
      setTargetIncline(seg.incline);
      cancelledSegmentDistRef.current = seg.atDistanceM;
      setInclineWarning(null);
      enqueueBanner({
        id: `info_incline_apply_${seg.atDistanceM}`,
        kind: 'info',
        priority: 4,
        emoji: '⛰️',
        title: `ปรับความชันเป็นระดับ ${seg.incline} ตามภูมิประเทศ: ${seg.name}`,
        durationMs: 3200,
      });
      return;
    }

    const timer = setTimeout(() => {
      setInclineWarning((prev) => prev ? { ...prev, countdown: prev.countdown - 1 } : null);
    }, 1000);

    return () => clearTimeout(timer);
  }, [inclineWarning, onSetIncline, enqueueBanner]);

  // Unified auto-dismiss timer for top-center banner queue (pauses automatically while inclineWarning is open)
  const activeBanner = inclineWarning ? null : (bannerQueue[0] ?? null);
  const activeBannerId = activeBanner?.id ?? null;
  const activeBannerDurationMs = activeBanner?.durationMs ?? 0;

  useEffect(() => {
    if (!activeBannerId || activeBannerDurationMs <= 0) return;
    const timer = setTimeout(() => {
      dismissBanner(activeBannerId);
    }, activeBannerDurationMs);
    return () => clearTimeout(timer);
  }, [activeBannerId, activeBannerDurationMs, dismissBanner]);

  // Check upcoming terrain elevation segments
  useEffect(() => {
    if (!autoInclineEnabled || metrics.speedKmh <= 0.1) return;
    const curDist = metrics.distanceMeters;

    for (let i = 0; i < TERRAIN_PROFILE.length; i++) {
      const seg = TERRAIN_PROFILE[i];
      if (curDist >= seg.atDistanceM - 35 && curDist < seg.atDistanceM) {
        if (warnedSegmentDistRef.current !== seg.atDistanceM && cancelledSegmentDistRef.current !== seg.atDistanceM) {
          warnedSegmentDistRef.current = seg.atDistanceM;
          setInclineWarning({ segment: seg, countdown: 5 });
          if (ambientAudioCtxRef.current) {
            playSteamAchievementChime(ambientAudioCtxRef.current);
          }
          break;
        }
      }
    }
  }, [metrics.distanceMeters, autoInclineEnabled, metrics.speedKmh]);

  // Stage Tracking & Celebratory Announcement (Kamakura -> Kyoto -> Hokkaido -> Tokyo)
  const lastAcknowledgedStageRef = useRef<StageId>(getStageForDistance(metrics.distanceMeters || 0));

  // Stage Testing & Simulation Controls
  const [simulatedSpeed, setSimulatedSpeed] = useState<number>(0);
  const [previewStageId, setPreviewStageId] = useState<StageId | null>(null);
  const [previewDistance, setPreviewDistance] = useState<number | null>(null);
  const [demoDistanceMeters, setDemoDistanceMeters] = useState<number | null>(null);

  const simulatedSpeedRef = useRef(simulatedSpeed);
  const previewStageIdRef = useRef(previewStageId);
  const previewDistanceRef = useRef(previewDistance);

  useEffect(() => {
    simulatedSpeedRef.current = simulatedSpeed;
  }, [simulatedSpeed]);

  useEffect(() => {
    previewStageIdRef.current = previewStageId;
  }, [previewStageId]);

  useEffect(() => {
    previewDistanceRef.current = previewDistance;
  }, [previewDistance]);

  const handleJumpToStage = (stageId: StageId) => {
    const stageDistances: Record<StageId, number> = {
      kamakura: 150,
      kyoto: 2650,
      hokkaido: 5200,
      tokyo: 7700,
    };
    const dist = stageDistances[stageId];
    setPreviewStageId(stageId);
    setPreviewDistance(dist);
    setDemoDistanceMeters(dist);
    lastAcknowledgedStageRef.current = stageId;
    prevCheckpointTrackRef.current = {
      distM: dist,
      splitAnchorDistM: dist,
      splitAnchorSec: metrics.elapsedSeconds,
    };
    const stageCfg = SCENIC_STAGES[stageId];
    enqueueBanner({
      id: `stage_${stageCfg.id}_${Date.now()}`,
      kind: 'stage',
      priority: 1,
      kicker: `🎉 ข้ามเขตสู่เมืองใหม่ • ${stageCfg.rangeKm}`,
      title: stageCfg.name,
      subtitle: stageCfg.description,
      accent: stageCfg.accent,
      stampSrc: stageCfg.stampSrc,
      durationMs: 6000,
    });
    if (soundEnabled) {
      playSteamAchievementChime(ambientAudioCtxRef.current);
    }
  };

  const handleResetToRealTreadmill = () => {
    setPreviewStageId(null);
    setPreviewDistance(metrics.distanceMeters);
    setSimulatedSpeed(0);
    setDemoDistanceMeters(null);
    lastAcknowledgedStageRef.current = getStageForDistance(metrics.distanceMeters);
    prevCheckpointTrackRef.current = {
      distM: metrics.distanceMeters,
      splitAnchorDistM: metrics.distanceMeters,
      splitAnchorSec: metrics.elapsedSeconds,
    };
  };

  const handlePreviewApproachCheckpoint = (cp: ScenicCheckpoint) => {
    if (metrics.distanceMeters > 10) return;
    const approachDist = Math.max(0, cp.distanceMeters - 45);
    setPreviewStageId(cp.stageId);
    setPreviewDistance(approachDist);
    setDemoDistanceMeters(approachDist);
    if (simulatedSpeed <= 0) {
      setSimulatedSpeed(4.0);
    }
    lastAcknowledgedStageRef.current = cp.stageId;
    prevCheckpointTrackRef.current = {
      distM: approachDist,
      splitAnchorDistM: approachDist,
      splitAnchorSec: metrics.elapsedSeconds,
    };
  };

  const handleDismissAchievement = useCallback((id: string) => {
    setAchievementQueue((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pacerEnabledRef = useRef(pacerEnabled);
  const pacerSpeedRef = useRef(pacerSpeed);

  // Refs to preserve continuous rendering without resetting the canvas engine
  const metricsRef = useRef(metrics);
  const themeRef = useRef(theme);
  const companionRef = useRef(companion);
  const weatherRef = useRef(weather);
  const soundEnabledRef = useRef(soundEnabled);
  const runnerGenderRef = useRef<UserProfile['gender']>(activeProfile.gender);

  // Synchronize refs safely in effect
  useEffect(() => {
    metricsRef.current = metrics;
    themeRef.current = theme;
    companionRef.current = companion;
    weatherRef.current = weather;
    soundEnabledRef.current = soundEnabled;
    pacerEnabledRef.current = pacerEnabled;
    pacerSpeedRef.current = pacerSpeed;
    runnerGenderRef.current = activeProfile.gender;
  });

  const handleTogglePacer = () => {
    const next = !pacerEnabled;
    setPacerEnabled(next);
    if (next) {
      // Start Ghost Pacer neck-and-neck from runner's current distance
      animStateRef.current.pacerDistance = animStateRef.current.smoothDistance;
    } else {
      animStateRef.current.pacerDistance = 0;
    }
    setPacerDeltaDisplay(0);
    try {
      localStorage.setItem('scenic_pacer_enabled', next.toString());
    } catch {}
  };

  const handleAdjustPacerSpeed = (delta: number) => {
    const next = Math.max(2.0, Math.min(18.0, Math.round((pacerSpeed + delta) * 10) / 10));
    setPacerSpeed(next);
    try {
      localStorage.setItem('scenic_pacer_speed', next.toString());
    } catch {}
  };

  const handleCapturePostcard = () => {
    if (isCapturingPostcard) return;

    setIsCapturingPostcard(true);
    hasCapturedPostcardRef.current = true;
    setShowShutterFlash(true);
    setTimeout(() => setShowShutterFlash(false), 320);

    const isDemoPreview = simulatedSpeed > 0 || previewStageId !== null;
    const distanceMeters =
      metrics.distanceMeters <= 0 && isDemoPreview && demoDistanceMeters !== null
        ? demoDistanceMeters
        : metrics.distanceMeters;
    const avgSpeedKmh =
      metrics.elapsedSeconds > 0 && metrics.distanceMeters > 0
        ? (metrics.distanceMeters / 1000) / (metrics.elapsedSeconds / 3600)
        : metrics.speedKmh > 0.1
          ? metrics.speedKmh
          : simulatedSpeed > 0.1
            ? simulatedSpeed
            : targetSpeed;

    setLivePostcardRecord({
      id: String(Date.now()),
      user_id: activeProfile.id,
      user_name: activeProfile.name,
      user_avatar: activeProfile.avatar,
      user_gender: activeProfile.gender || 'female',
      user_weight_kg: activeProfile.weightKg,
      user_height_cm: activeProfile.heightCm,
      duration_seconds: metrics.elapsedSeconds,
      distance_meters: distanceMeters,
      calories_burned: metrics.caloriesBurned,
      fat_grams_burned: metrics.fatGramsBurned,
      estimated_steps: metrics.estimatedSteps > 0
        ? Math.round(metrics.estimatedSteps)
        : Math.round(calculateStepsForDistance(distanceMeters, avgSpeedKmh, metrics.inclineLevel, activeProfile.heightCm, activeProfile.gender)),
      avg_speed_kmh: avgSpeedKmh,
      max_speed_kmh: Math.max(maxSpeedReachedRef.current, avgSpeedKmh),
      avg_incline: metrics.inclineLevel,
      max_incline: metrics.inclineLevel,
      elevation_gain_meters: metrics.elevationGainMeters,
      program_name: 'วิ่งชมวิวญี่ปุ่น (Scenic Journey)',
      created_at: new Date().toISOString(),
    });
    setIsCapturingPostcard(false);
  };

  const handleSelectWeather = (w: ScenicWeather) => {
    setWeather(w);
    try {
      localStorage.setItem('scenic_journey_weather', w);
    } catch {}
  };

  // Persistent Canvas Animation State (Never restarts or jumps when metrics/theme update)
  const animStateRef = useRef<{
    groundScroll: number;
    midScroll: number;
    farScroll: number;
    cadencePhase: number;
    lastFootstepPhase: number;
    companionPhase: number;
    windTime: number;
    smoothDistance: number;
    smoothSpeed: number;
    smoothIncline: number;
    lastBreathTime: number;
    lastTime: number;
    celebrationTimer: number;
    lastWeather: ScenicWeather;
    activeStageId: StageId;
    prevStageId: StageId;
    stageBlend: number;
    pacerDistance: number;
    pacerCadencePhase: number;
    trainX: number;
    trainActive: boolean;
    trainCooldown: number;
    trainWhistlePlayed: boolean;
    petOffsetX: number;
    petBubbleText: string | null;
    petBubbleTimer: number;
    lastGreetedEncounterKey: string | null;
    lastCompanion: CompanionType;
    lastRenderTime: number;
    particles: Particle[];
    ripples: RainRipple[];
    microFx: MicroFxParticle[];
  }>({
    groundScroll: 0,
    midScroll: 0,
    farScroll: 0,
    cadencePhase: 0,
    lastFootstepPhase: 0,
    companionPhase: 0,
    windTime: 0,
    smoothDistance: metrics.distanceMeters || 0,
    smoothSpeed: metrics.speedKmh || 0,
    smoothIncline: metrics.inclineLevel || 0,
    lastBreathTime: 0,
    lastTime: 0,
    lastRenderTime: 0,
    celebrationTimer: 0,
    lastWeather: 'clear',
    activeStageId: getStageForDistance(metrics.distanceMeters || 0),
    prevStageId: getStageForDistance(metrics.distanceMeters || 0),
    stageBlend: 1,
    pacerDistance: 0,
    pacerCadencePhase: 0,
    trainX: -500,
    trainActive: false,
    trainCooldown: 12,
    trainWhistlePlayed: false,
    petOffsetX: -44,
    petBubbleText: null,
    petBubbleTimer: 0,
    lastGreetedEncounterKey: null,
    lastCompanion: companion,
    particles: [],
    ripples: Array.from({ length: 24 }, () => ({
      x: 0,
      y: 0,
      r: 0,
      maxR: 0,
      alpha: 0,
      active: false,
    })),
    microFx: Array.from({ length: 30 }, () => ({
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 0,
      life: 0,
      maxLife: 0.4,
      kind: 'dust' as const,
      active: false,
    })),
  });

  // Update clock every 10 seconds to auto-transition time periods smoothly
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 10000);
    return () => clearInterval(timer);
  }, []);

  const handleSelectTheme = (selectedTheme: ScenicTheme) => {
    setIsAutoTheme(false);
    setManualTheme(selectedTheme);
  };

  const handleEnableAutoTheme = () => {
    setIsAutoTheme(true);
  };

  // Pixel Art Image Assets Preloader
  const [, setAssetsLoaded] = useState(false);
  const assetsRef = useRef<RunnerSpriteSet & {
    bgCloud: HTMLImageElement | null;
    bgFuji: HTMLImageElement | null;
    bgMountains: HTMLImageElement | null;
    bgHills: HTMLImageElement | null;
    bgSunSunset: HTMLImageElement | null;
    bgMoonCrescent: HTMLImageElement | null;
    landmarkCafe: HTMLImageElement | null;
    landmarkSakuraTree: HTMLImageElement | null;
    landmarkTorii: HTMLImageElement | null;
    landmarkWindmill: HTMLImageElement | null;
    propMilestone: HTMLImageElement | null;
    petShiba: HTMLImageElement | null;
    petCat: HTMLImageElement | null;
    petBunny: HTMLImageElement | null;
    encounterDeer: HTMLImageElement | null;
    encounterLantern: HTMLImageElement | null;
    encounterTrain: HTMLImageElement | null;
    encounterUmbrella: HTMLImageElement | null;
    // Stage 2: Kyoto Arashiyama
    bgKyotoBamboo: HTMLImageElement | null;
    bgKyotoPagoda: HTMLImageElement | null;
    landmarkKyotoGate: HTMLImageElement | null;
    encounterTanuki: HTMLImageElement | null;
    // Stage 3: Hokkaido Biei
    bgHokkaidoSnow: HTMLImageElement | null;
    bgHokkaidoLavender: HTMLImageElement | null;
    bgHokkaidoYotei: HTMLImageElement | null;
    landmarkHokkaidoBarn: HTMLImageElement | null;
    encounterHokkaidoCow: HTMLImageElement | null;
    // Stage 4: Neo-Tokyo Twilight
    bgTokyoTower: HTMLImageElement | null;
    bgTokyoSkyline: HTMLImageElement | null;
    landmarkTokyoYatai: HTMLImageElement | null;
    encounterTokyoCat: HTMLImageElement | null;
  }>({
    runnerFemaleIdle: null,
    runnerFemaleWalk: null,
    runnerFemaleRun: null,
    runnerMaleIdle: null,
    runnerMaleWalk: null,
    runnerMaleRun: null,
    bgCloud: null,
    bgFuji: null,
    bgMountains: null,
    bgHills: null,
    bgSunSunset: null,
    bgMoonCrescent: null,
    landmarkCafe: null,
    landmarkSakuraTree: null,
    landmarkTorii: null,
    landmarkWindmill: null,
    propMilestone: null,
    petShiba: null,
    petCat: null,
    petBunny: null,
    encounterDeer: null,
    encounterLantern: null,
    encounterTrain: null,
    encounterUmbrella: null,
    bgKyotoBamboo: null,
    bgKyotoPagoda: null,
    landmarkKyotoGate: null,
    encounterTanuki: null,
    bgHokkaidoSnow: null,
    bgHokkaidoLavender: null,
    bgHokkaidoYotei: null,
    landmarkHokkaidoBarn: null,
    encounterHokkaidoCow: null,
    bgTokyoTower: null,
    bgTokyoSkyline: null,
    landmarkTokyoYatai: null,
    encounterTokyoCat: null,
  });

  useEffect(() => {
    const loadImg = (src: string): Promise<HTMLImageElement | null> => {
      return new Promise((resolve) => {
        const img = new Image();
        img.src = src;
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
      });
    };

    const loadAllAssets = async () => {
      try {
        const [
          runnerFemaleIdle,
          runnerFemaleWalk,
          runnerFemaleRun,
          runnerMaleIdle,
          runnerMaleWalk,
          runnerMaleRun,
          bgCloud,
          bgFuji,
          bgMountains,
          bgHills,
          bgSunSunset,
          bgMoonCrescent,
          landmarkCafe,
          landmarkSakuraTree,
          landmarkTorii,
          landmarkWindmill,
          propMilestone,
          petShiba,
          petCat,
          petBunny,
          encounterDeer,
          encounterLantern,
          encounterTrain,
          encounterUmbrella,
          bgKyotoBamboo,
          bgKyotoPagoda,
          landmarkKyotoGate,
          encounterTanuki,
          bgHokkaidoSnow,
          bgHokkaidoLavender,
          bgHokkaidoYotei,
          landmarkHokkaidoBarn,
          encounterHokkaidoCow,
          bgTokyoTower,
          bgTokyoSkyline,
          landmarkTokyoYatai,
          encounterTokyoCat,
        ] = await Promise.all([
          loadImg('/assets/scenic/runner-female-idle.png?v=20261115g'),
          loadImg('/assets/scenic/runner-female-walk.png?v=20261115b'),
          loadImg('/assets/scenic/runner-female-run.png?v=20261115b'),
          loadImg('/assets/scenic/runner-male-idle.png?v=20261115g'),
          loadImg('/assets/scenic/runner-male-walk.png?v=20261115b'),
          loadImg('/assets/scenic/runner-male-run.png?v=20261115g'),
          loadImg('/assets/scenic/bg-cloud.png?v=20261115i'),
          loadImg('/assets/scenic/bg-mountain-fuji.png'),
          loadImg('/assets/scenic/bg-mountains-distant.png'),
          loadImg('/assets/scenic/bg-hills-green.png'),
          loadImg('/assets/scenic/bg-sun-sunset.png'),
          loadImg('/assets/scenic/bg-moon-crescent.png'),
          loadImg('/assets/scenic/landmark-cafe-kiosk.png'),
          loadImg('/assets/scenic/landmark-sakura-tree.png'),
          loadImg('/assets/scenic/landmark-torii-gate.png'),
          loadImg('/assets/scenic/landmark-windmill.png'),
          loadImg('/assets/scenic/prop-milestone-post.png'),
          loadImg('/assets/scenic/pet-shiba-run.png?v=20261115g'),
          loadImg('/assets/scenic/pet-cat-run.png?v=20261115g'),
          loadImg('/assets/scenic/pet-bunny-hop.png?v=20261115g'),
          loadImg('/assets/scenic/encounter-deer.png?v=20261115f'),
          loadImg('/assets/scenic/encounter-lantern.png?v=20261115h'),
          loadImg('/assets/scenic/encounter-train.png?v=20261115h'),
          loadImg('/assets/scenic/encounter-umbrella.png?v=20261115i'),
          loadImg('/assets/scenic/bg-hills-kyoto-bamboo.png?v=20261115a'),
          loadImg('/assets/scenic/bg-landmark-kyoto-pagoda.png?v=20261115a'),
          loadImg('/assets/scenic/landmark-kyoto-shrine-gate.png?v=20261115a'),
          loadImg('/assets/scenic/encounter-tanuki-spirit.png?v=20261115f'),
          loadImg('/assets/scenic/bg-mountains-hokkaido-snow.png?v=20261115a'),
          loadImg('/assets/scenic/bg-hills-hokkaido-lavender.png?v=20261115a'),
          loadImg('/assets/scenic/bg-landmark-hokkaido-yotei.png?v=20261115e'),
          loadImg('/assets/scenic/landmark-hokkaido-barn-windmill.png?v=20261115h'),
          loadImg('/assets/scenic/encounter-hokkaido-cow.png?v=20261115f'),
          loadImg('/assets/scenic/bg-landmark-tokyo-tower.png?v=20261115a'),
          loadImg('/assets/scenic/bg-skyline-tokyo-retro.png?v=20261115a'),
          loadImg('/assets/scenic/landmark-tokyo-yatai-ramen.png?v=20261115a'),
          loadImg('/assets/scenic/encounter-tokyo-mailbox-cat.png?v=20261115f'),
        ]);

        assetsRef.current = {
          runnerFemaleIdle,
          runnerFemaleWalk,
          runnerFemaleRun,
          runnerMaleIdle,
          runnerMaleWalk,
          runnerMaleRun,
          bgCloud,
          bgFuji,
          bgMountains,
          bgHills,
          bgSunSunset,
          bgMoonCrescent,
          landmarkCafe,
          landmarkSakuraTree,
          landmarkTorii,
          landmarkWindmill,
          propMilestone,
          petShiba,
          petCat,
          petBunny,
          encounterDeer,
          encounterLantern,
          encounterTrain,
          encounterUmbrella,
          bgKyotoBamboo,
          bgKyotoPagoda,
          landmarkKyotoGate,
          encounterTanuki,
          bgHokkaidoSnow,
          bgHokkaidoLavender,
          bgHokkaidoYotei,
          landmarkHokkaidoBarn,
          encounterHokkaidoCow,
          bgTokyoTower,
          bgTokyoSkyline,
          landmarkTokyoYatai,
          encounterTokyoCat,
        };
        setAssetsLoaded(true);
      } catch (err) {
        console.warn('Failed to load some scenic assets:', err);
      }
    };

    loadAllAssets();
  }, []);

  // Target values for local quick controls
  const defaultStartSpeed = activeProfile?.defaultStartSpeed ?? 3.0;
  const [targetSpeed, setTargetSpeed] = useState<number>(() => metrics.speedKmh > 0 ? metrics.speedKmh : defaultStartSpeed);
  const [targetIncline, setTargetIncline] = useState<number>(metrics.inclineLevel);
  const lastActionTimeRef = useRef<number>(0);

  // Milestone tracking ref
  const lastMilestoneKmRef = useRef<number>(0);

  // Ambient Web Audio synth generator for calming footsteps/breeze
  const ambientAudioCtxRef = useRef<AudioContext | null>(null);

  const resetScenicSession = () => {
    const state = animStateRef.current;
    state.smoothDistance = 0;
    state.smoothSpeed = 0;
    state.smoothIncline = 0;
    state.cadencePhase = 0;
    state.companionPhase = 0;
    state.lastFootstepPhase = 0;
    state.lastBreathTime = 0;
    state.pacerDistance = 0;
    state.pacerCadencePhase = 0;
    state.celebrationTimer = 0;
    state.activeStageId = 'kamakura';
    state.prevStageId = 'kamakura';
    state.stageBlend = 1;
    state.petOffsetX = -44;
    state.petBubbleText = null;
    state.petBubbleTimer = 0;
    state.lastGreetedEncounterKey = null;
    state.microFx.forEach((p) => {
      p.active = false;
    });
    lastMilestoneKmRef.current = 0;
    lastAcknowledgedStageRef.current = 'kamakura';
    warnedSegmentDistRef.current = -1;
    cancelledSegmentDistRef.current = -1;
    maxSpeedReachedRef.current = 0;
    hasCapturedPostcardRef.current = false;
    encounteredDeerRef.current = false;
    encounteredLanternRef.current = false;
    encounteredTrainRef.current = false;
    encounteredTanukiRef.current = false;
    encounteredCowRef.current = false;
    encounteredMailboxCatRef.current = false;
    droppedOmiyageEncountersRef.current.clear();
    unlockedInSessionRef.current.clear();
    setPacerDeltaDisplay(0);
    setInclineWarning(null);
    setBannerQueue([]);
  };

  const prevIsOpenRef = useRef<boolean>(isOpen);
  const prevMetricsSnapshotRef = useRef<{ distance: number; elapsed: number }>({
    distance: metrics.distanceMeters,
    elapsed: metrics.elapsedSeconds,
  });

  // Reset demo/preview state on close and sync session progress on open
  useEffect(() => {
    const wasOpen = prevIsOpenRef.current;
    prevIsOpenRef.current = isOpen;

    if (!isOpen) {
      if (wasOpen) {
        setSimulatedSpeed(0);
        setPreviewStageId(null);
        setPreviewDistance(null);
        setDemoDistanceMeters(null);
        setActiveTopMenu(null);
        setZenMode(false);
        setBannerQueue([]);
      }
      return;
    }

    if (!wasOpen) {
      if (metrics.distanceMeters < 5 && metrics.elapsedSeconds <= 1) {
        resetScenicSession();
      } else {
        const syncedStageId = getStageForDistance(metrics.distanceMeters);
        animStateRef.current.activeStageId = syncedStageId;
        animStateRef.current.prevStageId = syncedStageId;
        animStateRef.current.stageBlend = 1;
        animStateRef.current.smoothSpeed = metricsRef.current.speedKmh || 0;
        animStateRef.current.smoothIncline = metricsRef.current.inclineLevel || 0;
        animStateRef.current.lastBreathTime = 0;
        animStateRef.current.petOffsetX = -44;
        animStateRef.current.petBubbleText = null;
        animStateRef.current.petBubbleTimer = 0;
        animStateRef.current.lastGreetedEncounterKey = null;
        previewDistanceRef.current = metrics.distanceMeters;
        if (pacerEnabled && animStateRef.current.pacerDistance === 0) {
          animStateRef.current.pacerDistance = metrics.distanceMeters;
          setPacerDeltaDisplay(0);
        }
        lastAcknowledgedStageRef.current = getStageForDistance(metrics.distanceMeters);
        lastMilestoneKmRef.current = Math.floor((metrics.distanceMeters / 1000) * 2) / 2;
      }
    }
  }, [isOpen, metrics.distanceMeters, metrics.elapsedSeconds, pacerEnabled]);

  // Reset Ghost Pacer, milestones, and encounters when a new treadmill session starts from zero
  useEffect(() => {
    const prev = prevMetricsSnapshotRef.current;
    const isResetToZero = metrics.distanceMeters < 5 && metrics.elapsedSeconds <= 1;
    const hadPreviousProgress =
      prev.distance >= 10 ||
      prev.elapsed >= 5 ||
      lastMilestoneKmRef.current > 0 ||
      (simulatedSpeed === 0 && previewStageId === null && animStateRef.current.pacerDistance > 5);

    if (isResetToZero && hadPreviousProgress) {
      resetScenicSession();
    }

    prevMetricsSnapshotRef.current = {
      distance: metrics.distanceMeters,
      elapsed: metrics.elapsedSeconds,
    };
  }, [metrics.distanceMeters, metrics.elapsedSeconds, simulatedSpeed, previewStageId]);

  const isBeltStoppedRef = useRef<boolean>(metrics.speedKmh <= 0.1);
  useEffect(() => {
    isBeltStoppedRef.current = metrics.speedKmh <= 0.1;
  }, [metrics.speedKmh]);

  // When active profile changes and treadmill is stopped, sync target speed to their personal default
  useEffect(() => {
    if (isBeltStoppedRef.current) {
      setTargetSpeed(activeProfile?.defaultStartSpeed ?? 3.0);
    }
  }, [activeProfile.id, activeProfile?.defaultStartSpeed]);

  // Sync targetSpeed and targetIncline when treadmill metrics update
  useEffect(() => {
    if (Date.now() - lastActionTimeRef.current > 2500 && metrics.speedKmh > 0.5) {
      setTargetSpeed(metrics.speedKmh);
    }
  }, [metrics.speedKmh]);

  useEffect(() => {
    if (Date.now() - lastActionTimeRef.current > 2500) {
      setTargetIncline(metrics.inclineLevel);
    }
  }, [metrics.inclineLevel]);

  // Cheerful Arpeggio Chime Fanfare on milestone reached (C5 -> E5 -> G5 -> C6)
  const playCelebrationFanfare = () => {
    if (!soundEnabled) return;
    try {
      if (!ambientAudioCtxRef.current) {
        const AudioClass = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioClass) ambientAudioCtxRef.current = new AudioClass();
      }
      const ctx = ambientAudioCtxRef.current;
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
      if (!ctx) return;

      const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
      const startTime = ctx.currentTime;
      notes.forEach((freq, idx) => {
        const noteStart = startTime + idx * 0.11;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, noteStart);
        gain.gain.setValueAtTime(0.05, noteStart);
        gain.gain.exponentialRampToValueAtTime(0.001, noteStart + 0.3);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(noteStart);
        osc.stop(noteStart + 0.3);
      });
    } catch {
      // Audio context may fail if user hasn't interacted with document
    }
  };

  // Milestone banner check (every 500m / 0.5km — skip exact checkpoint & stage distances to avoid double popups)
  useEffect(() => {
    const currentKm = metrics.distanceMeters / 1000;
    const reachedHalfKm = Math.floor(currentKm * 2) / 2;
    if (reachedHalfKm > 0 && reachedHalfKm > lastMilestoneKmRef.current) {
      lastMilestoneKmRef.current = reachedHalfKm;
      const skipAtExactCheckpointOrStage = new Set([2, 2.5, 4, 5, 6.5, 7.5, 9]);
      if (skipAtExactCheckpointOrStage.has(reachedHalfKm)) {
        return;
      }
      
      const landmarks: Record<string, string> = {
        '0.5': '☕ ผ่านซุ้มชากาแฟอุ่นริมทาง (0.5 km)',
        '1': '🌸 ข้ามสะพานไม้ธารน้ำซากุระ (1.0 km)',
        '1.5': '🏡 ผ่านหมู่บ้านชนบทอันเงียบสงบ (1.5 km)',
        '2': '🌾 ทุ่งดอกไม้บานสะพรั่ง (2.0 km)',
        '2.5': '⛩️ ข้ามสู่ดินแดนเก่าแก่: เกียวโต อาราชิยามะ (2.5 km)',
        '3': '🎋 ป่าไผ่เขียวขจีและซุ้มประตูศาลเจ้า (3.0 km)',
        '3.5': '🍃 กลิ่นอายบ้านไม้โบราณมาจิยะ (3.5 km)',
        '4': '🦌 สวนกวางและตะเกียงหินโบราณ (4.0 km)',
        '4.5': '🍵 ซุ้มชาเขียวมัทฉะเกียวโต (4.5 km)',
        '5': '🌸 ข้ามสู่แดนสวรรค์: ฮอกไกโด ทุ่งดอกไม้บิเอะ (5.0 km)',
        '5.5': '🌾 ทุ่งลาเวนเดอร์สีม่วงทอดยาว (5.5 km)',
        '6': '🐄 โรงนาโบราณและฟาร์มโคนมฮอกไกโด (6.0 km)',
        '6.5': '🏔️ วิวเทือกเขาหิมะไดเซ็ตสึซัง (6.5 km)',
        '7': '🌻 เนินเขาดอกทานตะวันสีทอง (7.0 km)',
        '7.5': '🏙️ ข้ามสู่มหานครนีออน: โตเกียวเรโทรยามราตรี (7.5 km)',
        '8': '🏮 ร้านราเมนรถเข็นยาไตส่งควันหอม (8.0 km)',
        '8.5': '🗼 แสงไฟอบอุ่นโตเกียวทาวเวอร์ (8.5 km)',
        '9': '🎶 บรรยากาศ Lo-Fi Citypop คืนที่งดงาม (9.0 km)',
        '9.5': '🐈‍⬛ ตู้ไปรษณีย์แดงเรโทรชินจูกุ (9.5 km)',
        '10': '🏆 พิชิต 10.0 KM มหานครโตเกียวสมบูรณ์แบบ!'
      };

      const landmarkMsg = landmarks[String(reachedHalfKm)] || `🚩 ถึงหลักกิโลเมตรที่ ${reachedHalfKm.toFixed(1)} km!`;
      enqueueBanner({
        id: `milestone_${reachedHalfKm}`,
        kind: 'milestone',
        priority: 3,
        emoji: '🎉',
        kicker: `พิชิตหลักกิโลเมตร ${reachedHalfKm.toFixed(1)} km`,
        title: landmarkMsg,
        durationMs: 4800,
      });

      // Trigger Joyful Pet Hop and floating celebration hearts in canvas
      animStateRef.current.celebrationTimer = 4.0;
      if (soundEnabled) {
        playCelebrationFanfare();
      }
    }
  }, [metrics.distanceMeters, soundEnabled, enqueueBanner]);

  // Phase 1: Real-time Steam-Style Achievement Unlock Engine
  useEffect(() => {
    if (!isOpen) return;

    if (metrics.speedKmh > maxSpeedReachedRef.current) {
      maxSpeedReachedRef.current = metrics.speedKmh;
    }

    const sessionState = {
      pacerDeltaMeters: pacerDeltaDisplay,
      pacerEnabled: pacerEnabled,
      weather: weather,
      isZenMode: zenMode,
      hasCapturedPostcard: hasCapturedPostcardRef.current,
      maxSpeedKmh: maxSpeedReachedRef.current,
      encounteredDeer: encounteredDeerRef.current,
      encounteredLantern: encounteredLanternRef.current,
      encounteredTrain: encounteredTrainRef.current,
      encounteredTanuki: encounteredTanukiRef.current,
      encounteredCow: encounteredCowRef.current,
      encounteredMailboxCat: encounteredMailboxCatRef.current,
    };

    // Stage Transition Check (Kamakura -> Kyoto -> Hokkaido -> Tokyo)
    const currentStageId = getStageForDistance(metrics.distanceMeters);
    if (currentStageId !== lastAcknowledgedStageRef.current) {
      lastAcknowledgedStageRef.current = currentStageId;
      const stageCfg = SCENIC_STAGES[currentStageId];
      enqueueBanner({
        id: `stage_${stageCfg.id}_${Math.round(metrics.distanceMeters)}`,
        kind: 'stage',
        priority: 1,
        kicker: `🎉 ข้ามเขตสู่เมืองใหม่ • ${stageCfg.rangeKm}`,
        title: stageCfg.name,
        subtitle: stageCfg.description,
        accent: stageCfg.accent,
        stampSrc: stageCfg.stampSrc,
        durationMs: 6000,
      });
      if (soundEnabled) {
        playSteamAchievementChime(ambientAudioCtxRef.current);
      }
      try {
        audioCoach.speak(`เข้าสู่เส้นทาง ${stageCfg.name}`);
      } catch {}
    }

    const newlyUnlocked: AchievementItem[] = [];
    const persistentUnlocked = new Set(getUnlockedAchievementIds(activeProfile.id));

    for (const ach of ACHIEVEMENT_CATALOG) {
      if (persistentUnlocked.has(ach.id) || unlockedInSessionRef.current.has(ach.id)) continue;

      try {
        if (ach.checkUnlock(metrics, sessionState)) {
          unlockedInSessionRef.current.add(ach.id);
          saveUnlockedAchievementId(ach.id, activeProfile.id);
          newlyUnlocked.push(ach);
        }
      } catch (err) {
        console.error('Error checking achievement:', ach.id, err);
      }
    }

    if (newlyUnlocked.length > 0) {
      setAchievementQueue((prev) => [...prev, ...newlyUnlocked]);
      setUnlockedCount(getUnlockedAchievementIds(activeProfile.id).length);

      // Trigger signature Steam double bell chime!
      if (soundEnabled) {
        playSteamAchievementChime(ambientAudioCtxRef.current);
      }
    }
  }, [
    metrics,
    pacerDeltaDisplay,
    pacerEnabled,
    weather,
    zenMode,
    isOpen,
    soundEnabled,
    activeProfile.id,
    enqueueBanner
  ]);

  // Phase 13: Automatic Checkpoint Pass Detection, Split Timing & Polaroid Celebration Banner
  useEffect(() => {
    if (!isOpen) return;

    const isDemoOrPreviewActive = simulatedSpeed > 0 || previewStageId !== null;
    const currentDistM =
      metrics.distanceMeters <= 0 && isDemoOrPreviewActive && demoDistanceMeters !== null
        ? demoDistanceMeters
        : metrics.distanceMeters;
    const effectiveSpeed = metrics.speedKmh > 0.1 ? metrics.speedKmh : simulatedSpeed;

    // Reset session split records cleanly when a brand-new run starts from 0m
    if (
      metrics.distanceMeters < 10 &&
      metrics.elapsedSeconds <= 2 &&
      simulatedSpeed === 0 &&
      demoDistanceMeters === null
    ) {
      if (passedCheckpointsSessionRef.current.size > 0 || prevCheckpointTrackRef.current.distM > 150) {
        passedCheckpointsSessionRef.current.clear();
        setSessionCheckpointSplits({});
        prevCheckpointTrackRef.current = {
          distM: 0,
          splitAnchorDistM: 0,
          splitAnchorSec: 0,
        };
      }
      return;
    }

    const tracker = prevCheckpointTrackRef.current;
    const prevDistM = tracker.distM;

    if (currentDistM > prevDistM && currentDistM - prevDistM < 250) {
      const newlyPassedSplits: Record<string, CheckpointSplitRecord> = {};
      const nowIso = new Date().toISOString();

      for (const cp of SCENIC_CHECKPOINTS) {
        if (
          prevDistM < cp.distanceMeters &&
          currentDistM >= cp.distanceMeters &&
          !passedCheckpointsSessionRef.current.has(cp.id)
        ) {
          passedCheckpointsSessionRef.current.add(cp.id);

          const reachedSec =
            metrics.elapsedSeconds > 0
              ? metrics.elapsedSeconds
              : tracker.splitAnchorSec +
                Math.round(
                  ((cp.distanceMeters - tracker.splitAnchorDistM) /
                    1000 /
                    Math.max(3.0, effectiveSpeed)) *
                    3600
                );
          const splitDistM = Math.max(50, cp.distanceMeters - tracker.splitAnchorDistM);
          const splitDurationSec = Math.max(1, reachedSec - tracker.splitAnchorSec);
          const splitPaceSecPerKm = Math.round(splitDurationSec / (splitDistM / 1000));

          tracker.splitAnchorDistM = cp.distanceMeters;
          tracker.splitAnchorSec = reachedSec;

          newlyPassedSplits[cp.id] = {
            checkpointId: cp.id,
            reachedAtSeconds: reachedSec,
            splitDurationSeconds: splitDurationSec,
            splitPaceSecondsPerKm: splitPaceSecPerKm,
            speedAtPassKmh: effectiveSpeed,
            unlockedAtIso: nowIso,
          };

          // Persist to profile history when actual treadmill run reaches checkpoint
          if (metrics.distanceMeters >= cp.distanceMeters) {
            const updatedHistory = recordCheckpointUnlock(
              activeProfile.id,
              cp.id,
              splitPaceSecPerKm
            );
            setUnlockedCheckpointsHistory(updatedHistory);
          }

          enqueueBanner({
            id: `checkpoint_${cp.id}_${Math.round(cp.distanceMeters)}`,
            kind: 'checkpoint',
            priority: 2,
            checkpointId: cp.id,
            imageSrc: cp.imageSrc,
            emoji: cp.icon,
            kicker: `📍 เช็คพอยต์ ${cp.globalIndex}/12 • ${cp.km.toFixed(1)} km`,
            title: cp.label,
            subtitle: `⚡ เพซช่วงนี้ ${formatSplitPace(splitPaceSecPerKm)}/km • ${cp.aidStationTreat.emoji} ได้รับ ${cp.aidStationTreat.name}`,
            accent: cp.stageAccent,
            durationMs: 5600,
          });

          animStateRef.current.celebrationTimer = 3.2;
          if (soundEnabled) {
            playSteamAchievementChime(ambientAudioCtxRef.current);
          }
        }
      }

      if (Object.keys(newlyPassedSplits).length > 0) {
        setSessionCheckpointSplits((prev) => ({ ...prev, ...newlyPassedSplits }));
      }
    }

    tracker.distM = currentDistM;
  }, [
    isOpen,
    metrics.distanceMeters,
    metrics.elapsedSeconds,
    metrics.speedKmh,
    simulatedSpeed,
    previewStageId,
    demoDistanceMeters,
    activeProfile.id,
    soundEnabled,
    enqueueBanner,
  ]);

  // Soft footstep sound synthesis synchronized with runner cadence
  const playFootstepTone = () => {
    if (!soundEnabled) return;
    try {
      if (!ambientAudioCtxRef.current) {
        const AudioClass = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioClass) ambientAudioCtxRef.current = new AudioClass();
      }
      const ctx = ambientAudioCtxRef.current;
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
      if (!ctx) return;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      // Low thud like soft footstep on treadmill deck
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(140, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(45, ctx.currentTime + 0.06);

      gain.gain.setValueAtTime(0.04, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.06);
    } catch {
      // Audio context may fail if no user gesture yet
    }
  };

  // Canvas Animation Engine
  useEffect(() => {
    if (!isOpen) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    animStateRef.current.lastTime = performance.now();

    const getParticleColor = (curTheme: string, curWeather: ScenicWeather, stageId: StageId = 'kamakura') => {
      if (curWeather === 'autumn') {
        const autumnColors = ['#D32F2F', '#E64A19', '#F57C00', '#FFA000', '#C2185B', '#8D6E63'];
        return autumnColors[Math.floor(Math.random() * autumnColors.length)];
      }
      if (curWeather === 'rain') {
        if (stageId === 'tokyo' && Math.random() < 0.35) {
          return Math.random() > 0.5 ? 'rgba(56, 189, 248, 0.72)' : 'rgba(244, 114, 182, 0.68)';
        }
        return curTheme === 'night' ? 'rgba(165, 205, 240, 0.65)' : 'rgba(140, 195, 235, 0.7)';
      }
      if (curWeather === 'mist') {
        return 'rgba(255, 255, 255, 0.25)';
      }
      if (curTheme === 'night') {
        if (stageId === 'tokyo') {
          return Math.random() > 0.5 ? 'rgba(253, 224, 71, 0.8)' : 'rgba(103, 232, 249, 0.75)';
        }
        return 'rgba(255, 245, 157, 0.85)'; // Firefly glow
      }
      if (stageId === 'kyoto' && (curTheme !== 'sakura' || Math.random() < 0.55)) {
        const bambooGreens = ['rgba(101, 163, 13, 0.72)', 'rgba(132, 204, 22, 0.68)', 'rgba(77, 124, 15, 0.72)'];
        return bambooGreens[Math.floor(Math.random() * bambooGreens.length)];
      }
      if (stageId === 'hokkaido') {
        const lavenderTones = ['rgba(167, 139, 250, 0.75)', 'rgba(196, 181, 253, 0.78)', 'rgba(167, 243, 208, 0.65)'];
        return lavenderTones[Math.floor(Math.random() * lavenderTones.length)];
      }
      if (curTheme === 'countryside') return Math.random() > 0.5 ? 'rgba(235, 179, 90, 0.7)' : 'rgba(168, 204, 168, 0.7)';
      if (curTheme === 'sunset') return 'rgba(255, 214, 165, 0.75)';
      return 'rgba(255, 183, 197, 0.7)'; // Sakura pink
    };

    const createParticle = (
      width: number,
      height: number,
      curTheme: string,
      curWeather: ScenicWeather,
      stageId: StageId = 'kamakura'
    ): Particle => {
      if (curWeather === 'rain') {
        return {
          x: Math.random() * (width + 150),
          y: Math.random() * height,
          vx: -(2.5 + Math.random() * 2.5),
          vy: 14 + Math.random() * 8,
          size: 14 + Math.random() * 12,
          rotation: 0,
          rotSpeed: 0,
          alpha: 0.35 + Math.random() * 0.45,
          color: getParticleColor(curTheme, curWeather, stageId),
          type: 'rain',
        };
      }
      if (curWeather === 'autumn') {
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          vx: -(1.8 + Math.random() * 2.8),
          vy: 0.8 + Math.random() * 1.5,
          size: 6 + Math.random() * 6,
          rotation: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.08,
          alpha: 0.6 + Math.random() * 0.4,
          color: getParticleColor(curTheme, curWeather, stageId),
          type: 'autumn',
        };
      }
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        vx: -(1.5 + Math.random() * 2.5),
        vy: 0.4 + Math.random() * 1.2,
        size: curTheme === 'night' ? 2 + Math.random() * 2.5 : 5 + Math.random() * 7,
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.06,
        alpha: 0.3 + Math.random() * 0.7,
        color: getParticleColor(curTheme, curWeather, stageId),
        type: 'default',
      };
    };

    const handleResize = () => {
      const container = containerRef.current;
      if (!container || !canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = container.clientWidth;
      const height = container.clientHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Re-seed particles to screen boundaries if empty
      const state = animStateRef.current;
      const curTheme = themeRef.current;
      const curWeather = weatherRef.current;
      const seedStage = getStageForDistance(previewDistanceRef.current ?? state.smoothDistance);
      const maxParticles = curWeather === 'rain' ? 85 : curWeather === 'autumn' ? 55 : (curTheme === 'night' ? 70 : 45);
      if (state.particles.length === 0) {
        for (let i = 0; i < maxParticles; i++) {
          state.particles.push(createParticle(width, height, curTheme, curWeather, seedStage));
        }
      }
    };

    handleResize();
    window.addEventListener('resize', handleResize);

    // Ticket 2.3: Responsive layout tracking for iPad Split View & dynamic resizing
    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
      resizeObserver = new ResizeObserver(() => {
        handleResize();
      });
      resizeObserver.observe(containerRef.current);
    }

    /**
     * Smart Sprite Drawer:
     * If image is a 256x256 PixelLab sprite sheet grid (e.g. 8x8, 4x4, 2x2),
     * automatically slices out exactly 1 single sprite cell!
     * If the user later uploads a true single-sprite image, draws whole image.
     */
    const drawSprite = (
      image: HTMLImageElement | HTMLCanvasElement,
      defaultCols: number,
      defaultRows: number,
      cellCol: number,
      cellRow: number,
      dx: number,
      dy: number,
      dw: number,
      dh: number
    ) => {
      const iw = 'naturalWidth' in image ? image.naturalWidth : image.width;
      const ih = 'naturalHeight' in image ? image.naturalHeight : image.height;
      const isSheet = iw >= 200;
      const cols = isSheet ? defaultCols : 1;
      const rows = isSheet ? defaultRows : 1;
      const sw = iw / cols;
      const sh = ih / rows;
      const sx = (cellCol % cols) * sw;
      const sy = (cellRow % rows) * sh;
      ctx.drawImage(image, sx, sy, sw, sh, dx, dy, dw, dh);
    };

    const IDLE_ENCOUNTER_CYCLE = [0, 0, 1, 0, 2, 0, 3, 1] as const;

    interface AnimalEncounterConfig {
      stageId: StageId;
      image: HTMLImageElement | null;
      distOffset: number;
      boundsMargin: number;
      petPrefix: string;
      petKind: ScenicEncounterKind;
      encounterRef: { current: boolean };
      w: number;
      h: number;
      yOffset: number;
      shadowRx: number;
      shadowRy: number;
      shadowColor: string;
      bubbleW: number;
      bubbleBorder: string;
      bubbleTextColor: string;
      bubbleText: string;
    }

    /**
     * Render a 4x2 animated roadside animal encounter (Row 0 = Idle, Row 1 = Greeting)
     * with anchored shadows and proximity speech bubble.
     */
    const renderAnimalEncounter = (
      cfg: AnimalEncounterConfig,
      stageId: StageId,
      distanceMeters: number,
      canvasWidth: number,
      roadLeftY: number,
      roadRightY: number,
      inclineAngle: number,
      windTime: number,
      runnerX: number,
      currentTarget: NearbyPetEncounter | null
    ): NearbyPetEncounter | null => {
      if (!cfg.image || stageId !== cfg.stageId) return currentTarget;
      const encounterDist = Math.floor(distanceMeters / 1000) * 1000 + cfg.distOffset;
      const encounterRel = encounterDist - distanceMeters;
      const ex = canvasWidth * 0.45 + encounterRel * 1.5;
      if (ex < -cfg.boundsMargin || ex > canvasWidth + cfg.boundsMargin) return currentTarget;

      const updatedTarget = pickCloserPetEncounter(
        currentTarget,
        `${cfg.petPrefix}_${encounterDist}`,
        cfg.petKind,
        ex,
        runnerX
      );
      const t = (ex - (-20)) / (canvasWidth + 40);
      const roadY = roadLeftY + (roadRightY - roadLeftY) * t;
      const baseY = roadY + cfg.yOffset;
      const isNear = Math.abs(ex - runnerX) < 120;
      if (isNear) {
        cfg.encounterRef.current = true;
        triggerOmiyageDrop(`${cfg.petPrefix}_${encounterDist}`, cfg.stageId);
      }

      const spriteRow = isNear ? 1 : 0;
      const spriteCol = isNear
        ? Math.floor(windTime * 5.2) % 4
        : IDLE_ENCOUNTER_CYCLE[Math.floor(windTime * 2.6) % IDLE_ENCOUNTER_CYCLE.length];

      ctx.save();
      ctx.translate(ex, baseY);
      ctx.rotate(-inclineAngle);

      ctx.fillStyle = cfg.shadowColor;
      ctx.beginPath();
      ctx.ellipse(0, 2, cfg.shadowRx, cfg.shadowRy, 0, 0, Math.PI * 2);
      ctx.fill();

      drawSprite(cfg.image, 4, 2, spriteCol, spriteRow, -cfg.w / 2, -cfg.h, cfg.w, cfg.h);

      if (isNear && ex > 60 && ex < canvasWidth - 60) {
        ctx.save();
        const bubbleY = -cfg.h - 24;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
        ctx.strokeStyle = cfg.bubbleBorder;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(-cfg.bubbleW / 2, bubbleY, cfg.bubbleW, 22, 8);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = cfg.bubbleTextColor;
        ctx.font = 'bold 10px ui-sans-serif, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(cfg.bubbleText, 0, bubbleY + 11);
        ctx.restore();
      }
      ctx.restore();
      return updatedTarget;
    };

    // Pre-baked offscreen textures & filter cache (avoids per-frame ctx.filter / gradient alloc)
    const createGlowCanvas = (centerRgba: string, midRgba: string): HTMLCanvasElement => {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 64;
      const gctx = c.getContext('2d');
      if (gctx) {
        const grad = gctx.createRadialGradient(32, 32, 2, 32, 32, 32);
        grad.addColorStop(0, centerRgba);
        grad.addColorStop(0.45, midRgba);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        gctx.fillStyle = grad;
        gctx.fillRect(0, 0, 64, 64);
      }
      return c;
    };

    const warmGlowCanvas = createGlowCanvas('rgba(255, 224, 130, 0.9)', 'rgba(255, 175, 72, 0.36)');
    const cyanGlowCanvas = createGlowCanvas('rgba(110, 232, 255, 0.85)', 'rgba(70, 195, 255, 0.28)');

    const drawGlow = (
      gx: number,
      gy: number,
      radius: number,
      alpha: number,
      texture: HTMLCanvasElement = warmGlowCanvas
    ) => {
      if (alpha <= 0.01) return;
      ctx.save();
      ctx.globalAlpha = Math.min(1, alpha);
      ctx.drawImage(texture, gx - radius, gy - radius, radius * 2, radius * 2);
      ctx.restore();
    };

    /** Draw coastal Shonan seagulls gliding slowly across the Kamakura daytime/sunset sky. */
    const drawCoastalSeagulls = (
      canvasWidth: number,
      canvasHeight: number,
      windTime: number,
      farScroll: number,
      theme: ScenicTheme,
      layerAlpha: number
    ) => {
      if (theme === 'night' || layerAlpha <= 0.01) return;
      ctx.save();
      ctx.globalAlpha = layerAlpha;
      ctx.strokeStyle = theme === 'sunset' ? 'rgba(255, 228, 204, 0.85)' : 'rgba(255, 255, 255, 0.88)';
      ctx.lineCap = 'round';
      const gullSpan = canvasWidth + 240;
      for (let i = 0; i < 4; i++) {
        const speedMult = 16 + (i % 2) * 5;
        const rawX = i * 260 + windTime * speedMult - farScroll * 0.28;
        const gx = ((rawX % gullSpan) + gullSpan) % gullSpan - 120;
        const gy = canvasHeight * (0.14 + (i % 3) * 0.055) + Math.sin(windTime * 1.1 + i * 2.1) * 6;
        const wingSpan = 9 + (i % 2) * 3;
        const flap = Math.sin(windTime * 4.4 + i * 1.6) * (3.6 + (i % 2));
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(gx - wingSpan, gy + flap);
        ctx.quadraticCurveTo(gx - wingSpan * 0.45, gy - Math.abs(flap) * 0.65 - 2, gx, gy);
        ctx.quadraticCurveTo(gx + wingSpan * 0.45, gy - Math.abs(flap) * 0.65 - 2, gx + wingSpan, gy + flap);
        ctx.stroke();
      }
      ctx.restore();
    };

    /** Render stage-specific embankment, road surface texture, curb, and roadside trims. */
    const drawStageRoadLayer = (
      stageId: StageId,
      layerAlpha: number,
      canvasWidth: number,
      canvasHeight: number,
      roadLeftY: number,
      roadRightY: number,
      inclineAngle: number,
      groundScroll: number,
      windTime: number,
      theme: ScenicTheme,
      curWeather: ScenicWeather
    ) => {
      if (layerAlpha <= 0.01) return;
      const toneKey = getRoadToneKey(theme);
      const palette = STAGE_ROAD_PALETTES[stageId];
      const roadSpan = canvasWidth + 40;
      const roadSlopeDY = roadRightY - roadLeftY;
      const roadYAt = (x: number) => roadLeftY + roadSlopeDY * ((x - (-20)) / roadSpan);
      const slopeUnitY = Math.tan(inclineAngle);

      ctx.save();
      ctx.globalAlpha = layerAlpha;

      // 1. Embankment & grass base
      ctx.fillStyle = palette.embankment[toneKey];
      ctx.beginPath();
      ctx.moveTo(-20, roadLeftY - 6);
      ctx.lineTo(canvasWidth + 20, roadRightY - 6);
      ctx.lineTo(canvasWidth + 20, canvasHeight + 20);
      ctx.lineTo(-20, canvasHeight + 20);
      ctx.closePath();
      ctx.fill();

      // 2. Paved surface polygon (clipped for stage textures)
      const traceRoadSurface = () => {
        ctx.beginPath();
        ctx.moveTo(-20, roadLeftY);
        ctx.lineTo(canvasWidth + 20, roadRightY);
        ctx.lineTo(canvasWidth + 20, roadRightY + 45);
        ctx.lineTo(-20, roadLeftY + 45);
        ctx.closePath();
      };

      ctx.fillStyle = palette.surface[toneKey];
      traceRoadSurface();
      ctx.fill();

      // 3. Stage road textures (clipped cleanly inside road surface)
      ctx.save();
      traceRoadSurface();
      ctx.clip();

      if (stageId === 'kamakura') {
        const step = 34;
        const offset = groundScroll % step;
        ctx.strokeStyle = theme === 'night' ? 'rgba(12, 20, 26, 0.34)' : 'rgba(115, 82, 54, 0.22)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let x = -step - offset; x < canvasWidth + step; x += step) {
          const yTop = roadYAt(x);
          ctx.moveTo(x, yTop);
          ctx.lineTo(x - 14, yTop + 45);
        }
        ctx.stroke();

        // Subtle longitudinal coastal grain highlight
        ctx.strokeStyle = theme === 'night' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 252, 245, 0.32)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-20, roadLeftY + 14);
        ctx.lineTo(canvasWidth + 20, roadRightY + 14);
        ctx.moveTo(-20, roadLeftY + 31);
        ctx.lineTo(canvasWidth + 20, roadRightY + 31);
        ctx.stroke();
      } else if (stageId === 'kyoto') {
        const step = 62;
        const offset = groundScroll % step;
        ctx.strokeStyle = theme === 'night' ? 'rgba(12, 16, 14, 0.42)' : 'rgba(105, 96, 82, 0.26)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        // Middle stone seam
        ctx.moveTo(-20, roadLeftY + 22);
        ctx.lineTo(canvasWidth + 20, roadRightY + 22);
        for (let idx = -1; idx < Math.ceil(canvasWidth / step) + 2; idx++) {
          const x = idx * step - offset;
          const yTop = roadYAt(x);
          ctx.moveTo(x, yTop);
          ctx.lineTo(x - 6, yTop + 22);
          const xBot = x + step * 0.5;
          const yMid = roadYAt(xBot) + 22;
          ctx.moveTo(xBot, yMid);
          ctx.lineTo(xBot - 6, yMid + 23);
        }
        ctx.stroke();

        // Delicate moss flecks along top paver joints
        ctx.fillStyle = theme === 'night' ? 'rgba(42, 74, 48, 0.35)' : 'rgba(78, 114, 68, 0.28)';
        for (let idx = -1; idx < Math.ceil(canvasWidth / step) + 2; idx += 2) {
          const mx = idx * step - offset + 4;
          const my = roadYAt(mx) + 20;
          ctx.fillRect(mx, my, 9, 3);
        }
      } else {
        // Hokkaido & Tokyo: clean road lane dashes
        ctx.strokeStyle = stageId === 'tokyo'
          ? (theme === 'night' ? 'rgba(226, 232, 240, 0.55)' : 'rgba(248, 250, 252, 0.7)')
          : (theme === 'night' ? 'rgba(255, 255, 255, 0.32)' : 'rgba(255, 250, 232, 0.68)');
        ctx.lineWidth = 3.5;
        ctx.setLineDash(stageId === 'hokkaido' ? [22, 22] : [20, 24]);
        ctx.lineDashOffset = -groundScroll;
        ctx.beginPath();
        ctx.moveTo(-20, roadLeftY + 22);
        ctx.lineTo(canvasWidth + 20, roadRightY + 22);
        ctx.stroke();
        ctx.setLineDash([]);

        if (stageId === 'tokyo') {
          // Shibuya / Shinjuku Pedestrian Zebra Crosswalks
          const crossStep = 540;
          const crossOff = groundScroll % crossStep;
          ctx.fillStyle = theme === 'night' ? 'rgba(241, 245, 249, 0.52)' : 'rgba(255, 255, 255, 0.72)';
          for (let x = -crossStep - crossOff; x < canvasWidth + crossStep; x += crossStep) {
            for (let b = 0; b < 4; b++) {
              const bx = x + b * 20;
              const by = roadYAt(bx);
              ctx.beginPath();
              ctx.moveTo(bx, by + 6);
              ctx.lineTo(bx + 12, by + 6 - slopeUnitY * 12);
              ctx.lineTo(bx + 2, by + 39 - slopeUnitY * 12);
              ctx.lineTo(bx - 10, by + 39);
              ctx.closePath();
              ctx.fill();
            }
          }

          // Wet Asphalt Neon Reflections (in rain, night, or sunset)
          if (curWeather === 'rain' || theme === 'night' || theme === 'sunset') {
            const reflStep = 145;
            const reflOff = groundScroll % reflStep;
            const neonColors = ['rgba(56, 189, 248, 0.34)', 'rgba(244, 114, 182, 0.32)', 'rgba(251, 191, 36, 0.28)'];
            const ribCount = curWeather === 'rain' ? 3 : 1;
            let colorIdx = Math.floor(groundScroll / reflStep);
            for (let x = -reflStep - reflOff; x < canvasWidth + reflStep; x += reflStep) {
              ctx.fillStyle = neonColors[((colorIdx % 3) + 3) % 3];
              colorIdx++;
              for (let r = 0; r < ribCount; r++) {
                const shimmer = Math.sin(windTime * 4 + colorIdx + r * 1.4) * 5;
                const rx = x + r * 9 + shimmer;
                const ry = roadYAt(rx) + 12 + r * 10;
                const rw = curWeather === 'rain' ? 36 - r * 5 : 44;
                ctx.beginPath();
                ctx.ellipse(rx, ry, rw * 0.5, curWeather === 'rain' ? 2.2 : 3.2, -inclineAngle, 0, Math.PI * 2);
                ctx.fill();
              }
            }
          }
        }
      }
      ctx.restore(); // End road clip

      // 4. Road edge curb cap
      ctx.strokeStyle = palette.curb[toneKey];
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-20, roadLeftY);
      ctx.lineTo(canvasWidth + 20, roadRightY);
      ctx.stroke();

      // 5. Stage roadside curb & foreground verge props
      if (stageId === 'kamakura') {
        // Low coastal driftwood rope bollards along top curb
        const postStep = 220;
        const postOff = groundScroll % postStep;
        ctx.strokeStyle = theme === 'night' ? '#4F5D66' : '#B59B78';
        ctx.fillStyle = theme === 'night' ? '#36434D' : '#8E7354';
        ctx.lineWidth = 1.4;
        for (let x = -postStep - postOff; x < canvasWidth + postStep; x += postStep) {
          const py = roadYAt(x);
          const nextX = x + postStep;
          const nextPy = roadYAt(nextX);
          ctx.beginPath();
          ctx.moveTo(x, py - 7);
          ctx.quadraticCurveTo((x + nextX) * 0.5, (py + nextPy) * 0.5 - 1, nextX, nextPy - 7);
          ctx.stroke();
          ctx.fillRect(x - 2, py - 9, 4, 9);
        }
      } else if (stageId === 'kyoto') {
        // Low miniature granite garden lanterns along mossy verge
        const lanternStep = 360;
        const lanternOff = groundScroll % lanternStep;
        const stoneCol = theme === 'night' ? '#4B524E' : '#9E978B';
        const mossCol = theme === 'night' ? '#243C29' : '#557A46';
        for (let x = -lanternStep - lanternOff; x < canvasWidth + lanternStep; x += lanternStep) {
          const ly = roadYAt(x);
          ctx.fillStyle = stoneCol;
          ctx.fillRect(x - 3, ly - 10, 6, 10);
          ctx.fillRect(x - 5, ly - 13, 10, 3);
          ctx.fillStyle = mossCol;
          ctx.fillRect(x - 6, ly - 2, 12, 2);
          if (theme === 'night' || theme === 'sunset') {
            ctx.fillStyle = '#FDE68A';
            ctx.fillRect(x - 1.5, ly - 8, 3, 3);
            drawGlow(x, ly - 7, 22, (theme === 'night' ? 0.35 : 0.16) * layerAlpha);
            ctx.globalAlpha = layerAlpha;
          }
        }
      } else if (stageId === 'hokkaido') {
        // Swaying Furano / Biei lavender clusters along upper verge and foreground embankment
        const drawLavenderTuft = (lx: number, ly: number, phaseSeed: number, tall: boolean) => {
          const sway = Math.sin(windTime * 2.6 + phaseSeed) * 2.2;
          const stemCol = theme === 'night' ? '#2B4236' : '#5B8059';
          const bloomDk = theme === 'night' ? '#4C3B78' : '#7C3AED';
          const bloomLt = theme === 'night' ? '#6D56A3' : '#A78BFA';
          const hScale = tall ? 1.25 : 0.9;
          ctx.strokeStyle = stemCol;
          ctx.lineWidth = 1.3;
          for (let s = -1; s <= 1; s++) {
            const sx = lx + s * 4;
            const tx = sx + sway + s * 1.4;
            const ty = ly - (9 + (s === 0 ? 3 : 0)) * hScale;
            ctx.beginPath();
            ctx.moveTo(sx, ly);
            ctx.lineTo(tx, ty);
            ctx.stroke();
            ctx.fillStyle = s === 0 ? bloomLt : bloomDk;
            ctx.beginPath();
            ctx.ellipse(tx, ty - 2, 2.2 * hScale, 3.8 * hScale, 0.12 * s, 0, Math.PI * 2);
            ctx.fill();
          }
        };
        const lavStep = 48;
        const lavOff = groundScroll % lavStep;
        const baseLavIdx = Math.floor(groundScroll / lavStep);
        for (let idx = -1; idx < Math.ceil(canvasWidth / lavStep) + 2; idx++) {
          const worldIdx = baseLavIdx + idx;
          const bx = idx * lavStep - lavOff;
          const by = roadYAt(bx);
          drawLavenderTuft(bx, by - 1, worldIdx * 0.9, false);
          drawLavenderTuft(bx + 18, by + 56, worldIdx * 1.3 + 2, true);
        }
      } else if (stageId === 'tokyo' && (theme === 'night' || curWeather === 'rain')) {
        // Reflective roadside cat's-eye studs along asphalt edge
        const studStep = 160;
        const studOff = groundScroll % studStep;
        let idx = Math.floor(groundScroll / studStep);
        for (let x = -studStep - studOff; x < canvasWidth + studStep; x += studStep) {
          const sy = roadYAt(x) + 1;
          ctx.fillStyle = idx % 2 === 0 ? '#38BDF8' : '#FBBF24';
          ctx.fillRect(x - 2, sy - 1.5, 4, 2.5);
          idx++;
        }
      }

      ctx.restore();
    };

    const tintedAssetCache = new Map<string, HTMLCanvasElement>();
    const getTintedAsset = (
      image: HTMLImageElement,
      filterStr: string | null
    ): HTMLImageElement | HTMLCanvasElement => {
      if (!filterStr || !image.complete || image.naturalWidth <= 0) return image;
      const key = `${image.src}|${filterStr}`;
      const cached = tintedAssetCache.get(key);
      if (cached) return cached;

      const off = document.createElement('canvas');
      off.width = image.naturalWidth;
      off.height = image.naturalHeight;
      const octx = off.getContext('2d');
      if (!octx) return image;
      octx.imageSmoothingEnabled = false;
      octx.filter = filterStr;
      octx.drawImage(image, 0, 0);
      tintedAssetCache.set(key, off);
      return off;
    };

    let cachedSkyKey = '';
    let cachedSkyGrad: CanvasGradient | null = null;

    // ==========================================
    // MAIN RENDER LOOP (60 FPS / 30 FPS Battery Saver)
    // ==========================================
    const render = (currentTime: number) => {
      const state = animStateRef.current;
      const targetFps = targetFpsRef.current;

      // Ticket 2.1: Throttle rendering when in 30 FPS Battery Saver mode
      if (targetFps === 30) {
        const frameInterval = 32; // ~30 fps threshold (33.3ms)
        if (state.lastRenderTime && currentTime - state.lastRenderTime < frameInterval) {
          animationFrameId = requestAnimationFrame(render);
          return;
        }
      }
      state.lastRenderTime = currentTime;

      const metrics = metricsRef.current;
      const theme = themeRef.current;
      const companion = companionRef.current;
      const soundEnabled = soundEnabledRef.current;

      const dt = Math.min((currentTime - state.lastTime) / 1000, 0.1);
      state.lastTime = currentTime;
      state.windTime += dt;
      const windTime = state.windTime;

      // Milestone celebration timer countdown
      if (state.celebrationTimer > 0) {
        state.celebrationTimer = Math.max(0, state.celebrationTimer - dt);
      }
      const isCelebrating = state.celebrationTimer > 0;
      const width = canvas.width / (Math.min(window.devicePixelRatio || 1, 2));
      const height = canvas.height / (Math.min(window.devicePixelRatio || 1, 2));
      const curWeather = weatherRef.current;

      // Re-seed particles if weather mode switched
      if (state.lastWeather !== curWeather) {
        state.lastWeather = curWeather;
        state.particles = [];
        const seedStage = getStageForDistance(previewDistanceRef.current ?? state.smoothDistance);
        const maxParticles = curWeather === 'rain' ? 85 : curWeather === 'autumn' ? 55 : (theme === 'night' ? 70 : 45);
        for (let i = 0; i < maxParticles; i++) {
          state.particles.push(createParticle(width, height, theme, curWeather, seedStage));
        }
      }

      const assets = assetsRef.current;
      ctx.imageSmoothingEnabled = false;

      // Speed & incline physics damping for organic acceleration and deck tilt transitions
      const simSpeed = simulatedSpeedRef.current;
      const rawSpeed = simSpeed > 0 ? simSpeed : metrics.speedKmh;
      const speedLerp = 1 - Math.exp(-Math.max(0, dt) * 6.5);
      state.smoothSpeed += (rawSpeed - state.smoothSpeed) * speedLerp;
      if (rawSpeed <= 0.1 && state.smoothSpeed < 0.08) {
        state.smoothSpeed = 0;
      }
      const speed = state.smoothSpeed;
      const isMoving = speed > 0.15;

      const targetIncline = Math.min(20, Math.max(0, metrics.inclineLevel));
      const inclineLerp = 1 - Math.exp(-Math.max(0, dt) * 4.5);
      state.smoothIncline += (targetIncline - state.smoothIncline) * inclineLerp;
      if (Math.abs(targetIncline - state.smoothIncline) < 0.02) {
        state.smoothIncline = targetIncline;
      }

      // 1. Continuous Distance Tracking (Never freezes or teleports landmarks)
      if (previewDistanceRef.current !== null) {
        state.smoothDistance = previewDistanceRef.current;
        previewDistanceRef.current = null;
      } else if (isMoving) {
        state.smoothDistance += (speed / 3.6) * dt;
      }

      if (simSpeed === 0 && previewStageIdRef.current === null) {
        if (metrics.distanceMeters > 0) {
          const distDiff = metrics.distanceMeters - state.smoothDistance;
          if (Math.abs(distDiff) > 25) {
            state.smoothDistance = metrics.distanceMeters;
          } else {
            state.smoothDistance += distDiff * Math.min(1.0, dt * 2.5);
          }
        } else if (rawSpeed <= 0.15 && metrics.elapsedSeconds <= 1) {
          state.smoothDistance = 0;
        }
      }
      const currentDistanceMeters = state.smoothDistance;

      // Phase 4: Virtual Ghost Pacer Distance & Cadence
      const pacerEnabled = pacerEnabledRef.current;
      const pacerSpeed = pacerSpeedRef.current;
      if (pacerEnabled && (isMoving || speed > 0.1)) {
        state.pacerDistance += (pacerSpeed / 3.6) * dt;
        const pacerCadence = Math.max(1.2, Math.min(4.0, 1.3 + (pacerSpeed / 10) * 1.8));
        state.pacerCadencePhase += dt * pacerCadence * Math.PI * 2;
        if (state.pacerCadencePhase > 20000 * Math.PI) state.pacerCadencePhase %= 2 * Math.PI;
      }
      const pacerDeltaMeters = state.smoothDistance - state.pacerDistance;

      if (Math.floor(windTime * 4) !== Math.floor((windTime - dt) * 4)) {
        setPacerDeltaDisplay(pacerDeltaMeters);
        if (simSpeed > 0 || previewStageIdRef.current !== null) {
          setDemoDistanceMeters(Math.round(state.smoothDistance));
        }
      }

      // 2. Continuous Parallax Scrolling (Zero seams, zero hitching)
      const roadSpeed = isMoving ? speed * 22 : 0;
      state.groundScroll += roadSpeed * dt;
      if (state.groundScroll > 44000) state.groundScroll %= 44;
      const groundScroll = state.groundScroll;

      const hillSpeed = isMoving ? speed * 8.5 + 2.0 : 2.0;
      state.midScroll += hillSpeed * dt;
      if (state.midScroll > 960000) state.midScroll %= 960;
      const midScroll = state.midScroll;

      const mountainSpeed = isMoving ? speed * 2.6 + 0.8 : 0.8;
      state.farScroll += mountainSpeed * dt;
      if (state.farScroll > 1000000) state.farScroll %= 1000;
      const farScroll = state.farScroll;

      // Incline slope calculation (smoothed 0 to 20 level -> 0° to 10° slope)
      const inclineAngle = (Math.min(20, state.smoothIncline) / 20) * (10 * Math.PI / 180);

      // Cadence calculation: steps per second
      const stepRate = isMoving ? Math.min(4.0, 1.3 + (speed / 10) * 1.8) : 0;
      let footstruckThisFrame = false;
      if (isMoving) {
        state.cadencePhase += dt * stepRate * Math.PI * 2;
        state.companionPhase += dt * (stepRate * 1.15) * Math.PI * 2;
        if (state.cadencePhase > 20000 * Math.PI) {
          state.cadencePhase %= 2 * Math.PI;
          state.lastFootstepPhase = Math.floor(state.cadencePhase / Math.PI);
        }
        if (state.companionPhase > 20000 * Math.PI) state.companionPhase %= 2 * Math.PI;

        // Trigger footstep sound & micro dust/splash particles at bottom of stride
        const currentHalf = Math.floor(state.cadencePhase / Math.PI);
        if (currentHalf < state.lastFootstepPhase) {
          state.lastFootstepPhase = currentHalf;
        } else if (currentHalf > state.lastFootstepPhase) {
          state.lastFootstepPhase = currentHalf;
          footstruckThisFrame = true;
          if (soundEnabled) {
            playFootstepTone();
          }
        }
      }
      const cadencePhase = state.cadencePhase;
      const companionPhase = state.companionPhase;

      ctx.clearRect(0, 0, width, height);

      // ------------------------------------------
      // 1. SKY GRADIENT (Cached per theme + viewport height)
      // ------------------------------------------
      const skyKey = `${theme}|${Math.round(height)}`;
      if (!cachedSkyGrad || cachedSkyKey !== skyKey) {
        cachedSkyKey = skyKey;
        const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
        if (theme === 'sakura') {
          skyGrad.addColorStop(0, '#E1ECF4'); // Soft powder blue
          skyGrad.addColorStop(0.5, '#F7EDF0'); // Pale petal pink
          skyGrad.addColorStop(1, '#FAF7F2'); // Warm oat horizon
        } else if (theme === 'countryside') {
          skyGrad.addColorStop(0, '#D4EBF8'); // Crisp morning sky
          skyGrad.addColorStop(0.6, '#F8F6EB'); // Sunny cream
          skyGrad.addColorStop(1, '#EFE8D8'); // Gentle hill base
        } else if (theme === 'sunset') {
          skyGrad.addColorStop(0, '#4A334B'); // Plum dusk
          skyGrad.addColorStop(0.35, '#C46849'); // Terracotta warm glow
          skyGrad.addColorStop(0.7, '#E9A668'); // Golden apricot
          skyGrad.addColorStop(1, '#F7E7CD'); // Warm sand
        } else {
          // Night
          skyGrad.addColorStop(0, '#0F1A24'); // Midnight indigo
          skyGrad.addColorStop(0.5, '#1B2C3B'); // Soft navy
          skyGrad.addColorStop(1, '#27384A'); // Atmospheric horizon
        }
        cachedSkyGrad = skyGrad;
      }
      ctx.fillStyle = cachedSkyGrad;
      ctx.fillRect(0, 0, width, height);

      // Soft overcast atmosphere glaze during rainy weather
      if (curWeather === 'rain' && theme !== 'night') {
        ctx.fillStyle = theme === 'sunset' ? 'rgba(54, 48, 66, 0.14)' : 'rgba(42, 64, 88, 0.16)';
        ctx.fillRect(0, 0, width, height);
      }

      // ------------------------------------------
      // 2. CELESTIAL BODY (Sun / Moon / Stars)
      // ------------------------------------------
      if (theme === 'night') {
        // Multi-tier Twinkling Stars & Cross-Sparkle Stars (Phase 2)
        for (let i = 0; i < 50; i++) {
          const starX = ((i * 73 + 29) % 1000) * (width / 1000);
          const starY = ((i * 47 + 13) % 400) * ((height * 0.48) / 400);
          const twinkleFreq = 1.4 + (i % 5) * 0.7;
          const starAlpha = 0.25 + 0.65 * Math.abs(Math.sin(windTime * twinkleFreq + i * 1.7));
          
          ctx.fillStyle = `rgba(255, 255, 255, ${starAlpha})`;
          ctx.beginPath();
          ctx.arc(starX, starY, (i % 4 === 0 ? 1.8 : 1.1), 0, Math.PI * 2);
          ctx.fill();

          // Special 4-point diamond sparkles for brightest stars
          if (i % 7 === 0 && starAlpha > 0.6) {
            ctx.save();
            ctx.strokeStyle = `rgba(215, 235, 255, ${starAlpha * 0.75})`;
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(starX - 4, starY); ctx.lineTo(starX + 4, starY);
            ctx.moveTo(starX, starY - 4); ctx.lineTo(starX, starY + 4);
            ctx.stroke();
            ctx.restore();
          }
        }

        // Occasional serene shooting star arcing across upper night sky
        const meteorPeriod = 11.5;
        const meteorT = windTime % meteorPeriod;
        if (meteorT < 0.72 && curWeather !== 'rain') {
          const meteorCycle = Math.floor(windTime / meteorPeriod);
          const prog = meteorT / 0.72;
          const ease = 1 - (1 - prog) * (1 - prog);
          const startX = width * (0.28 + ((meteorCycle * 0.37) % 0.48));
          const startY = height * (0.06 + ((meteorCycle * 0.19) % 0.14));
          const mx = startX + ease * 135;
          const my = startY + ease * 58;
          const tailLen = 46 * Math.sin(prog * Math.PI);
          const mAlpha = Math.sin(prog * Math.PI) * 0.92;
          const mGrad = ctx.createLinearGradient(mx - tailLen, my - tailLen * 0.43, mx, my);
          mGrad.addColorStop(0, 'rgba(180, 225, 255, 0)');
          mGrad.addColorStop(1, `rgba(255, 252, 236, ${mAlpha})`);
          ctx.save();
          ctx.strokeStyle = mGrad;
          ctx.lineWidth = 1.6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(mx - tailLen, my - tailLen * 0.43);
          ctx.lineTo(mx, my);
          ctx.stroke();
          ctx.fillStyle = `rgba(255, 255, 255, ${mAlpha})`;
          ctx.beginPath();
          ctx.arc(mx, my, 1.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        // Glowing Crescent Moon with Gentle Starlight Twinkle
        const moonX = width * 0.82;
        const moonY = height * 0.18;
        const moonTwinkle = 0.5 + 0.5 * Math.sin(windTime * 1.6);
        ctx.fillStyle = 'rgba(255, 248, 200, 0.15)';
        ctx.beginPath();
        ctx.arc(moonX, moonY, 44 + moonTwinkle * 4, 0, Math.PI * 2);
        ctx.fill();

        if (assets.bgMoonCrescent) {
          // PixelLab 8x8 sheet: (0,0) plain crescent & (1,0) sparkled crescent share identical body pixels
          drawSprite(assets.bgMoonCrescent, 8, 8, 0, 0, moonX - 28, moonY - 28, 56, 56);
          ctx.save();
          ctx.globalAlpha = 0.25 + 0.75 * moonTwinkle;
          drawSprite(assets.bgMoonCrescent, 8, 8, 1, 0, moonX - 28, moonY - 28, 56, 56);
          ctx.restore();
        } else {
          ctx.fillStyle = '#FFF8D6';
          ctx.beginPath();
          ctx.arc(moonX, moonY, 30, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#14212E';
          ctx.beginPath();
          ctx.arc(moonX - 10, moonY - 6, 26, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (theme === 'sunset') {
        // Large Golden Setting Sun behind Warm Clouds
        const sunX = width * 0.72;
        const sunY = height * 0.40;
        const sunGlowRadius = 90 + Math.sin(windTime * 1.3) * 6;
        const sunGlow = ctx.createRadialGradient(sunX, sunY, 15, sunX, sunY, sunGlowRadius);
        sunGlow.addColorStop(0, 'rgba(255, 220, 150, 0.9)');
        sunGlow.addColorStop(0.5, 'rgba(235, 120, 75, 0.35)');
        sunGlow.addColorStop(1, 'rgba(235, 120, 75, 0)');
        ctx.fillStyle = sunGlow;
        ctx.beginPath();
        ctx.arc(sunX, sunY, sunGlowRadius, 0, Math.PI * 2);
        ctx.fill();

        if (assets.bgSunSunset) {
          // Cell (2, 1) renders the setting amber sun tucked behind warm terracotta clouds
          const sunSize = 112;
          drawSprite(assets.bgSunSunset, 4, 4, 2, 1, sunX - sunSize / 2, sunY - sunSize / 2, sunSize, sunSize);
        } else {
          ctx.fillStyle = '#FFF2D6';
          ctx.beginPath();
          ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Gentle Warm Morning Sun with Soft Halo
        const sunX = width * 0.78;
        const sunY = height * 0.18;
        const sunGlow = ctx.createRadialGradient(sunX, sunY, 15, sunX, sunY, 70);
        sunGlow.addColorStop(0, 'rgba(255, 245, 220, 0.8)');
        sunGlow.addColorStop(0.6, 'rgba(255, 230, 180, 0.25)');
        sunGlow.addColorStop(1, 'rgba(255, 230, 180, 0)');
        ctx.fillStyle = sunGlow;
        ctx.beginPath();
        ctx.arc(sunX, sunY, 70, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FFFDF7';
        ctx.beginPath();
        ctx.arc(sunX, sunY, 26, 0, Math.PI * 2);
        ctx.fill();
      }

      // ------------------------------------------
      // 3. CLOUDS (Parallax Layer Far)
      // ------------------------------------------
      ctx.fillStyle = theme === 'night' 
        ? 'rgba(40, 58, 77, 0.4)' 
        : theme === 'sunset' 
        ? 'rgba(255, 200, 170, 0.45)' 
        : 'rgba(255, 255, 255, 0.75)';

      const drawCloud = (cx: number, cy: number, scale: number) => {
        ctx.beginPath();
        ctx.arc(cx, cy, 22 * scale, 0, Math.PI * 2);
        ctx.arc(cx + 25 * scale, cy - 10 * scale, 30 * scale, 0, Math.PI * 2);
        ctx.arc(cx + 60 * scale, cy - 5 * scale, 24 * scale, 0, Math.PI * 2);
        ctx.arc(cx + 85 * scale, cy + 2 * scale, 18 * scale, 0, Math.PI * 2);
        ctx.fill();
      };

      for (let i = 0; i < 4; i++) {
        const cloudX = ((i * 340 - farScroll * 1.5) % (width + 300) + width + 300) % (width + 300) - 150;
        const cloudY = height * (0.07 + (i % 2) * 0.1);
        const cloudScale = 0.85 + (i % 3) * 0.25;

        if (assets.bgCloud) {
          const cw = 110 * cloudScale;
          const ch = 110 * cloudScale;
          const cloudImg = getTintedAsset(assets.bgCloud, getThemeLayerFilter(theme, 'cloud'));
          ctx.save();
          if (theme === 'night') ctx.globalAlpha = 0.68;
          else if (theme === 'sunset') ctx.globalAlpha = 0.88;
          // 2x2 pixel-art cloud sheet: cycle across 4 distinct shapes
          drawSprite(cloudImg, 2, 2, i % 2, Math.floor(i / 2) % 2, cloudX, cloudY, cw, ch);
          ctx.restore();
        } else {
          drawCloud(cloudX, cloudY, cloudScale);
        }
      }

      // ------------------------------------------
      // 4. DISTANT MOUNTAINS & SACRED MOUNT FUJI / SKY LANDMARK (Seamless Stage Crossfade)
      // ------------------------------------------
      const curStageId = getStageForDistance(currentDistanceMeters);
      if (curStageId !== state.activeStageId) {
        state.prevStageId = state.activeStageId;
        state.activeStageId = curStageId;
        state.stageBlend = 0;
        for (let i = 0; i < state.particles.length; i++) {
          state.particles[i].color = getParticleColor(theme, curWeather, curStageId);
        }
      } else if (state.stageBlend < 1) {
        state.stageBlend = Math.min(1, state.stageBlend + dt / 1.8);
      }
      const rawBlend = state.stageBlend;
      const stageMix = rawBlend * rawBlend * (3 - 2 * rawBlend);
      const isCrossfadingStage = rawBlend < 1 && state.prevStageId !== state.activeStageId;

      // Kamakura Coastal Seagulls in Upper Sky (crossfades smoothly at stage boundaries)
      const gullAlpha = isCrossfadingStage
        ? (state.activeStageId === 'kamakura' ? stageMix : state.prevStageId === 'kamakura' ? 1 - stageMix : 0)
        : (curStageId === 'kamakura' ? 1 : 0);
      drawCoastalSeagulls(width, height, windTime, farScroll, theme, gullAlpha);

      const mountainY = height * 0.58;

      const getFarMountainBaseColor = (stId: StageId) =>
        stId === 'tokyo'
          ? (theme === 'night' ? '#141829' : '#312B45')
          : stId === 'kyoto'
          ? (theme === 'night' ? '#181A22' : '#73574A')
          : stId === 'hokkaido'
          ? (theme === 'night' ? '#151D2A' : '#9EB5C7')
          : (theme === 'night' ? '#162232' : theme === 'sunset' ? '#6E3E40' : theme === 'sakura' ? '#C2C8DE' : '#B4C9BC');

      // Atmospheric distant mountain base fill (with smooth stage blend)
      ctx.fillStyle = getFarMountainBaseColor(isCrossfadingStage ? state.prevStageId : curStageId);
      ctx.fillRect(-50, mountainY, width + 100, height - mountainY);
      if (isCrossfadingStage) {
        ctx.save();
        ctx.globalAlpha = stageMix;
        ctx.fillStyle = getFarMountainBaseColor(state.activeStageId);
        ctx.fillRect(-50, mountainY, width + 100, height - mountainY);
        ctx.restore();
      }

      // A. Distant Sky Landmark (Fuji / Kyoto Pagoda / Tokyo Tower)
      const skyLandmarkX = ((width * 0.42 - farScroll * 0.4) % (width + 500) + width + 500) % (width + 500) - 150;
      const skyLandmarkBaseY = height * 0.68;

      const drawSkyLandmarkForStage = (stId: StageId, layerAlpha: number) => {
        if (layerAlpha <= 0.01) return;
        if (stId === 'kamakura' && assets.bgFuji) {
          const fujiDrawW = 460;
          const fujiDrawH = 460;
          const fujiDrawX = skyLandmarkX - fujiDrawW / 2;
          const fujiDrawY = skyLandmarkBaseY - fujiDrawH * 0.92;

          ctx.save();
          ctx.globalAlpha = layerAlpha;
          ctx.drawImage(
            getTintedAsset(assets.bgFuji, getThemeLayerFilter(theme, 'landmark')),
            fujiDrawX,
            fujiDrawY,
            fujiDrawW,
            fujiDrawH
          );

          // Diamond Shimmer on Mount Fuji's Snowy Summit
          const shimmerT = (windTime * 1.2) % 7.0;
          if (shimmerT < 1.0) {
            const sProgress = shimmerT / 1.0;
            const sAlpha = Math.sin(sProgress * Math.PI) * (theme === 'night' ? 0.7 : 0.95) * layerAlpha;
            const sX = fujiDrawX + fujiDrawW * 0.48;
            const sY = fujiDrawY + fujiDrawH * 0.22;
            ctx.save();
            ctx.globalAlpha = 1;
            ctx.fillStyle = theme === 'night' ? `rgba(200, 230, 255, ${sAlpha})` : `rgba(255, 255, 255, ${sAlpha})`;
            ctx.beginPath();
            ctx.arc(sX, sY, 2.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = theme === 'night' ? `rgba(200, 230, 255, ${sAlpha * 0.8})` : `rgba(255, 255, 255, ${sAlpha * 0.8})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(sX - 7, sY); ctx.lineTo(sX + 7, sY);
            ctx.moveTo(sX, sY - 7); ctx.lineTo(sX, sY + 7);
            ctx.stroke();
            ctx.restore();
          }
          ctx.restore();
        } else if (stId === 'kyoto' && assets.bgKyotoPagoda) {
          const pagodaW = 340;
          const pagodaH = 354;
          const pagodaX = skyLandmarkX - pagodaW / 2;
          const pagodaY = skyLandmarkBaseY - pagodaH * 0.88;
          ctx.save();
          ctx.globalAlpha = layerAlpha;
          ctx.drawImage(
            getTintedAsset(assets.bgKyotoPagoda, getThemeLayerFilter(theme, 'landmark')),
            pagodaX,
            pagodaY,
            pagodaW,
            pagodaH
          );
          if (theme === 'night' || theme === 'sunset') {
            const pFlicker = 0.88 + 0.12 * Math.sin(windTime * 4.2);
            const pAlpha = (theme === 'night' ? 0.42 : 0.20) * pFlicker * layerAlpha;
            drawGlow(pagodaX + pagodaW * 0.47, pagodaY + pagodaH * 0.505, 36, pAlpha);
            drawGlow(pagodaX + pagodaW * 0.48, pagodaY + pagodaH * 0.835, 42, pAlpha);
            drawGlow(pagodaX + pagodaW * 0.21, pagodaY + pagodaH * 0.88, 22, pAlpha * 0.8);
            drawGlow(pagodaX + pagodaW * 0.72, pagodaY + pagodaH * 0.88, 22, pAlpha * 0.8);
          }
          ctx.restore();
        } else if (stId === 'hokkaido' && assets.bgHokkaidoYotei) {
          const yoteiW = 500;
          const yoteiH = 500;
          const yoteiX = skyLandmarkX - yoteiW / 2;
          const yoteiY = skyLandmarkBaseY - yoteiH * 0.90;
          ctx.save();
          ctx.globalAlpha = layerAlpha;
          ctx.drawImage(
            getTintedAsset(assets.bgHokkaidoYotei, getThemeLayerFilter(theme, 'landmark')),
            yoteiX,
            yoteiY,
            yoteiW,
            yoteiH
          );
          ctx.restore();
        } else if (stId === 'tokyo' && assets.bgTokyoTower) {
          const towerW = 210;
          const towerH = 415;
          const towerX = skyLandmarkX - towerW / 2;
          const towerY = skyLandmarkBaseY - towerH * 0.95;
          const towerFilter = theme === 'night'
            ? null
            : theme === 'sunset'
            ? 'brightness(0.92) saturate(1.06)'
            : 'brightness(0.80) saturate(0.72) contrast(0.96)';

          ctx.save();
          ctx.globalAlpha = layerAlpha;
          if (theme === 'night' || theme === 'sunset') {
            const deckPulse = 0.90 + 0.10 * Math.sin(windTime * 2.4);
            const mainHalo = ctx.createRadialGradient(
              towerX + towerW * 0.5,
              towerY + towerH * 0.52,
              8,
              towerX + towerW * 0.5,
              towerY + towerH * 0.52,
              115
            );
            mainHalo.addColorStop(0, `rgba(255, 168, 68, ${(theme === 'night' ? 0.34 : 0.18) * deckPulse})`);
            mainHalo.addColorStop(1, 'rgba(255, 120, 30, 0)');
            ctx.fillStyle = mainHalo;
            ctx.beginPath();
            ctx.arc(towerX + towerW * 0.5, towerY + towerH * 0.52, 115, 0, Math.PI * 2);
            ctx.fill();

            drawGlow(towerX + towerW * 0.5, towerY + towerH * 0.22, 68, (theme === 'night' ? 0.36 : 0.16) * deckPulse);
          }

          ctx.drawImage(getTintedAsset(assets.bgTokyoTower, towerFilter), towerX, towerY, towerW, towerH);

          // Signature blinking red aviation warning beacon on needle spire tip at sunset/night
          if (theme === 'night' || theme === 'sunset') {
            const beaconPulse = Math.max(0, Math.sin(windTime * 3.1));
            if (beaconPulse > 0.08) {
              const bx = towerX + towerW * 0.50;
              const by = towerY + towerH * 0.025;
              const bGrad = ctx.createRadialGradient(bx, by, 0, bx, by, 12);
              bGrad.addColorStop(0, `rgba(255, 70, 70, ${0.95 * beaconPulse})`);
              bGrad.addColorStop(0.45, `rgba(255, 40, 40, ${0.42 * beaconPulse})`);
              bGrad.addColorStop(1, 'rgba(255, 30, 30, 0)');
              ctx.fillStyle = bGrad;
              ctx.beginPath();
              ctx.arc(bx, by, 12, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          ctx.restore();
        }
      };

      if (isCrossfadingStage) {
        drawSkyLandmarkForStage(state.prevStageId, 1 - stageMix);
        drawSkyLandmarkForStage(state.activeStageId, stageMix);
      } else {
        drawSkyLandmarkForStage(curStageId, 1);
      }

      // B. Distant Mountain Ridge Layer (Seamless 1536x384 parallax strip in front of Fuji)
      const mDrawW = 1000;
      const mDrawH = 250;
      const startX = -((farScroll * 0.6) % mDrawW);

      const drawMountainRidgeForStage = (stId: StageId, layerAlpha: number) => {
        if (layerAlpha <= 0.01) return;
        const mImg = stId === 'hokkaido'
          ? (assets.bgHokkaidoSnow || assets.bgMountains)
          : assets.bgMountains;
        if (!mImg) return;
        ctx.save();
        ctx.globalAlpha = layerAlpha;
        const tintedMImg = getTintedAsset(mImg, getThemeLayerFilter(theme, 'mountain'));
        // Overlap by 1px to guarantee zero seam gap
        for (let mx = startX - mDrawW; mx < width + mDrawW; mx += mDrawW - 1) {
          ctx.drawImage(tintedMImg, mx, mountainY - 145, mDrawW, mDrawH);
        }
        ctx.restore();
      };

      if (isCrossfadingStage) {
        drawMountainRidgeForStage(state.prevStageId, 1 - stageMix);
        drawMountainRidgeForStage(state.activeStageId, stageMix);
      } else {
        drawMountainRidgeForStage(curStageId, 1);
      }

      // Phase 2: Rolling Mountain Mist Wave (when weather === 'mist' or crossing scenic stage borders)
      const transitionMistBoost = isCrossfadingStage ? Math.sin(stageMix * Math.PI) * 0.22 : 0;
      if (curWeather === 'mist' || transitionMistBoost > 0.01) {
        ctx.save();
        const mistOpacity = (curWeather === 'mist' ? (theme === 'night' ? 0.16 : 0.25) : 0) + transitionMistBoost;
        const mistGrad = ctx.createLinearGradient(0, mountainY - 50, 0, mountainY + 70);
        mistGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
        mistGrad.addColorStop(0.5, theme === 'night' ? `rgba(180, 205, 230, ${mistOpacity})` : `rgba(255, 255, 255, ${mistOpacity})`);
        mistGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = mistGrad;
        ctx.beginPath();
        ctx.moveTo(-50, mountainY + 80);
        for (let mx = -50; mx <= width + 50; mx += 35) {
          const my = mountainY - 20 + Math.sin((mx + windTime * 22) * 0.006) * 16;
          ctx.lineTo(mx, my);
        }
        ctx.lineTo(width + 50, mountainY + 80);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // ------------------------------------------
      // 5. MID-GROUND ROLLING GREEN HILLS & MEADOW
      // ------------------------------------------
      const midHillY = height * 0.67;

      const getMeadowBaseColor = (stId: StageId) =>
        stId === 'tokyo'
          ? (theme === 'night' ? '#181524' : '#2A2438')
          : stId === 'kyoto'
          ? (theme === 'night' ? '#1A1816' : '#5A4634')
          : stId === 'hokkaido'
          ? (theme === 'night' ? '#1B221E' : '#4E6847')
          : (theme === 'night' ? '#172720' : theme === 'sunset' ? '#6B4031' : theme === 'sakura' ? '#648858' : '#5D7E54');

      // Solid meadow base fill down to road (smoothly blended across stage transitions)
      ctx.fillStyle = getMeadowBaseColor(isCrossfadingStage ? state.prevStageId : curStageId);
      ctx.fillRect(-50, midHillY, width + 100, height - midHillY);
      if (isCrossfadingStage) {
        ctx.save();
        ctx.globalAlpha = stageMix;
        ctx.fillStyle = getMeadowBaseColor(state.activeStageId);
        ctx.fillRect(-50, midHillY, width + 100, height - midHillY);
        ctx.restore();
      }

      const hDrawW = 960;
      const hDrawH = 240;
      const startHX = -((midScroll * 1.0) % hDrawW);

      const drawMidHillsForStage = (stId: StageId, layerAlpha: number) => {
        if (layerAlpha <= 0.01) return;
        const midImg = stId === 'tokyo'
          ? (assets.bgTokyoSkyline || assets.bgHills)
          : stId === 'kyoto'
          ? (assets.bgKyotoBamboo || assets.bgHills)
          : stId === 'hokkaido'
          ? (assets.bgHokkaidoLavender || assets.bgHills)
          : assets.bgHills;

        ctx.save();
        ctx.globalAlpha = layerAlpha;
        if (midImg) {
          const tintedMidImg = getTintedAsset(midImg, getThemeLayerFilter(theme, 'hills'));
          const showTokyoGlow = stId === 'tokyo' && (theme === 'night' || theme === 'sunset');
          const skylineY = midHillY - 108;
          // Overlap by 1px to guarantee zero seam gap
          for (let hx = startHX - hDrawW; hx < width + hDrawW; hx += hDrawW - 1) {
            ctx.drawImage(tintedMidImg, hx, skylineY, hDrawW, hDrawH);

            // Vibrant nocturnal Izakaya neon sign pulse, vending glows, and cozy apartment window shimmer
            if (showTokyoGlow && hx + hDrawW > -60 && hx < width + 60) {
              const nightMult = theme === 'night' ? 1 : 0.45;
              for (const [rx, ry, sw, sh, kind] of TOKYO_NEON_SIGNS) {
                const sx = hx + hDrawW * rx;
                const sy = skylineY + hDrawH * ry;
                if (sx < -40 || sx > width + 40) continue;
                const pulse = 0.78 + 0.22 * Math.sin(windTime * 2.4 + rx * 23);
                ctx.fillStyle = kind === 'pink'
                  ? `rgba(255, 118, 232, ${0.24 * pulse * nightMult})`
                  : kind === 'cyan'
                  ? `rgba(88, 240, 255, ${0.24 * pulse * nightMult})`
                  : `rgba(170, 235, 255, ${0.22 * pulse * nightMult})`;
                ctx.beginPath();
                ctx.ellipse(sx, sy, sw * 0.75, sh * 0.75, 0, 0, Math.PI * 2);
                ctx.fill();
              }
              for (const [wx, wy, ww, wh] of TOKYO_LIT_WINDOWS) {
                const winX = hx + hDrawW * wx;
                const winY = skylineY + hDrawH * wy;
                if (winX < -30 || winX > width + 30) continue;
                const shimmer = 0.65 + 0.35 * Math.sin(windTime * 1.1 + wx * 37 + wy * 19);
                ctx.fillStyle = `rgba(255, 214, 128, ${0.22 * shimmer * nightMult})`;
                ctx.fillRect(winX - ww / 2, winY - wh / 2, ww, wh);
              }
            }
          }
        } else {
          ctx.fillStyle = getMeadowBaseColor(stId);
          ctx.beginPath();
          ctx.moveTo(-50, height);
          for (let x = -50; x <= width + 100; x += 30) {
            const hWave = Math.sin((x + midScroll * 0.65) * 0.005) * 32
                        + Math.cos((x + midScroll * 0.65) * 0.012) * 14;
            ctx.lineTo(x, midHillY - 18 + hWave);
          }
          ctx.lineTo(width + 100, height);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      };

      if (isCrossfadingStage) {
        drawMidHillsForStage(state.prevStageId, 1 - stageMix);
        drawMidHillsForStage(state.activeStageId, stageMix);
      } else {
        drawMidHillsForStage(curStageId, 1);
      }

      // Phase 2: Low Meadow Ground Mist (when weather === 'mist')
      if (curWeather === 'mist') {
        ctx.save();
        const meadowMistGrad = ctx.createLinearGradient(0, midHillY - 30, 0, midHillY + 65);
        meadowMistGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
        meadowMistGrad.addColorStop(0.5, theme === 'night' ? 'rgba(175, 200, 225, 0.14)' : 'rgba(255, 255, 255, 0.22)');
        meadowMistGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = meadowMistGrad;
        ctx.beginPath();
        ctx.moveTo(-50, midHillY + 70);
        for (let mx = -50; mx <= width + 50; mx += 35) {
          const my = midHillY - 10 + Math.cos((mx + windTime * 35) * 0.008) * 14;
          ctx.lineTo(mx, my);
        }
        ctx.lineTo(width + 50, midHillY + 70);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // ==========================================
      // PHASE 2 ENCOUNTER: RETRO ENODEN TRAIN & COASTAL RAILWAY TRACK (Kamakura Only)
      // ==========================================
      const trainW = 195;
      const trainH = 80;
      const trainBaseY = midHillY - trainH + 12;
      const railY = trainBaseY + trainH - 1;
      const wireY = trainBaseY + trainH * 0.015;

      const kamakuraRailAlpha =
        curStageId === 'kamakura'
          ? 1
          : isCrossfadingStage && state.prevStageId === 'kamakura'
          ? 1 - stageMix
          : 0;

      // 1. Persistent Kamakura Enoden Railway Embankment, Sleepers, Steel Rails & Catenary Poles
      if (kamakuraRailAlpha > 0.01) {
        ctx.save();
        ctx.globalAlpha = kamakuraRailAlpha;

        const poleStep = 220;
        const poleOff = ((midScroll % poleStep) + poleStep) % poleStep;
        const poleColor = theme === 'night' ? '#2A3340' : theme === 'sunset' ? '#4A3B34' : '#4E5964';
        const wireMainColor = theme === 'night' ? 'rgba(148, 168, 196, 0.34)' : 'rgba(42, 52, 65, 0.38)';
        const wireSubColor = theme === 'night' ? 'rgba(148, 168, 196, 0.18)' : 'rgba(42, 52, 65, 0.20)';

        // Catenary support masts along the track
        ctx.fillStyle = poleColor;
        ctx.strokeStyle = poleColor;
        for (let px = -poleOff; px <= width + poleStep; px += poleStep) {
          // Vertical mast from embankment up above messenger wire
          ctx.fillRect(px - 1.5, wireY - 9, 3, railY - wireY + 13);
          // Horizontal cantilever arm & diagonal brace
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(px, wireY - 7);
          ctx.lineTo(px + 14, wireY - 5);
          ctx.moveTo(px, wireY + 2);
          ctx.lineTo(px + 11, wireY);
          ctx.stroke();
          // Ceramic insulator
          ctx.fillStyle = theme === 'night' ? '#64748B' : '#CBD5E1';
          ctx.fillRect(px + 9, wireY - 6.5, 2.5, 2.5);
          ctx.fillStyle = poleColor;
        }

        // Upper catenary messenger cable (gentle sag between poles) & vertical dropper hangers
        ctx.strokeStyle = wireSubColor;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, wireY - 5);
        ctx.lineTo(width, wireY - 5);
        const dropperStep = 44;
        const dropperOff = ((midScroll % dropperStep) + dropperStep) % dropperStep;
        for (let dx = -dropperOff; dx <= width + dropperStep; dx += dropperStep) {
          ctx.moveTo(dx, wireY - 5);
          ctx.lineTo(dx, wireY);
        }
        ctx.stroke();

        // Lower pantograph contact wire
        ctx.strokeStyle = wireMainColor;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(0, wireY);
        ctx.lineTo(width, wireY);
        ctx.stroke();

        // Gravel ballast embankment bed underneath track
        const ballastGrad = ctx.createLinearGradient(0, railY - 1, 0, railY + 8);
        if (theme === 'night') {
          ballastGrad.addColorStop(0, '#272E38');
          ballastGrad.addColorStop(0.6, '#1B2028');
          ballastGrad.addColorStop(1, 'rgba(15, 20, 26, 0)');
        } else if (theme === 'sunset') {
          ballastGrad.addColorStop(0, '#6E5549');
          ballastGrad.addColorStop(0.65, '#4E3B32');
          ballastGrad.addColorStop(1, 'rgba(62, 45, 36, 0)');
        } else {
          ballastGrad.addColorStop(0, '#7B746B');
          ballastGrad.addColorStop(0.65, '#59534B');
          ballastGrad.addColorStop(1, 'rgba(65, 60, 52, 0)');
        }
        ctx.fillStyle = ballastGrad;
        ctx.fillRect(0, railY, width, 8);

        // Wooden crossties / sleepers scrolling with midScroll
        const tieStep = 9;
        const tieOff = ((midScroll % tieStep) + tieStep) % tieStep;
        ctx.fillStyle = theme === 'night' ? '#1A1614' : '#4A3525';
        for (let tx = -tieOff; tx <= width + tieStep; tx += tieStep) {
          ctx.fillRect(tx, railY + 0.5, 4.5, 3.2);
        }
        // Subtle sunlit top edge on wooden ties
        ctx.fillStyle = theme === 'night' ? 'rgba(90, 80, 70, 0.25)' : 'rgba(168, 132, 98, 0.45)';
        for (let tx = -tieOff; tx <= width + tieStep; tx += tieStep) {
          ctx.fillRect(tx, railY + 0.5, 4.5, 0.9);
        }

        // Dark steel rail web
        ctx.fillStyle = theme === 'night' ? '#1E242B' : '#2C333A';
        ctx.fillRect(0, railY - 1.2, width, 2.2);

        // Polished metallic rail head (top surface where train wheels roll)
        ctx.fillStyle =
          theme === 'night'
            ? 'rgba(148, 163, 184, 0.65)'
            : theme === 'sunset'
            ? 'rgba(253, 210, 168, 0.85)'
            : 'rgba(226, 232, 240, 0.88)';
        ctx.fillRect(0, railY - 1.4, width, 1.0);

        ctx.restore();
      }

      if (curStageId !== 'kamakura') {
        if (state.trainActive) {
          state.trainActive = false;
          state.trainWhistlePlayed = false;
        }
      } else {
        state.trainCooldown -= dt;
        if (state.trainCooldown <= 0 && !state.trainActive) {
          state.trainActive = true;
          state.trainX = -380;
          state.trainWhistlePlayed = false;
        }
      }

      if (curStageId === 'kamakura' && state.trainActive) {
        const trainSpeed = 135 + (isMoving ? speed * 10 : 25);
        state.trainX += trainSpeed * dt;

        // Play authentic Japanese train whistle when it enters screen
        if (!state.trainWhistlePlayed && state.trainX > width * 0.08) {
          state.trainWhistlePlayed = true;
          encounteredTrainRef.current = true;
          triggerOmiyageDrop('train_' + Math.floor(currentDistanceMeters / 1200), 'kamakura');
          if (soundEnabled) {
            playTrainWhistleTone(ambientAudioCtxRef.current);
          }
        }

        if (assets.encounterTrain && state.trainX >= -400 && state.trainX <= width + 400) {
          // Subtle "gatan-goton" rail-joint micro-suspension rhythm while keeping wheels planted on rail
          const jointPhase = ((state.trainX * 0.075) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
          const jointBounce =
            (jointPhase < 0.55
              ? Math.sin((jointPhase / 0.55) * Math.PI)
              : jointPhase > 0.85 && jointPhase < 1.4
              ? Math.sin(((jointPhase - 0.85) / 0.55) * Math.PI) * 0.7
              : 0) * 0.7;
          const trainY = trainBaseY - jointBounce;

          ctx.save();

          // Dark under-chassis shadow cast onto the sleepers & ballast directly under the train
          ctx.fillStyle = theme === 'night' ? 'rgba(5, 8, 12, 0.72)' : 'rgba(20, 18, 15, 0.52)';
          ctx.beginPath();
          ctx.roundRect(state.trainX + 8, railY - 1, trainW - 16, 4.5, 2);
          ctx.fill();

          if (theme === 'night' || theme === 'sunset') {
            drawGlow(state.trainX + trainW * 0.5, trainY + trainH * 0.52, 74, theme === 'night' ? 0.35 : 0.2);
          }
          ctx.drawImage(
            getTintedAsset(assets.encounterTrain, getThemeLayerFilter(theme, 'train')),
            state.trainX,
            trainY,
            trainW,
            trainH
          );

          // Spinning wheel hub glints & rail-wheel contact highlights at the 4 bogie wheel centers
          const wheelNorms = [0.174, 0.298, 0.700, 0.824] as const;
          const wheelAngle = state.trainX * 0.22;
          const wheelCenterY = trainY + trainH - 4.2;
          for (const wn of wheelNorms) {
            const wx = state.trainX + trainW * wn;
            // Rotating spoke glint inside wheel rim
            const gx = wx + Math.cos(wheelAngle) * 1.8;
            const gy = wheelCenterY + Math.sin(wheelAngle) * 1.8;
            ctx.fillStyle = theme === 'night' ? 'rgba(180, 195, 210, 0.45)' : 'rgba(235, 240, 245, 0.65)';
            ctx.beginPath();
            ctx.arc(gx, gy, 1.1, 0, Math.PI * 2);
            ctx.fill();

            // Bright steel-on-steel contact point on rail head
            ctx.fillStyle = 'rgba(255, 250, 220, 0.75)';
            ctx.fillRect(wx - 2, railY - 1.4, 4, 1.1);
          }

          // Cozy warm lighting inside individual glass panes only (normalized to 583x240 train panes)
          const paneAlpha = theme === 'night' ? 0.56 : theme === 'sunset' ? 0.36 : 0.16;
          ctx.fillStyle = `rgba(255, 224, 130, ${paneAlpha})`;
          const winY = trainY + trainH * 0.454;
          const winH = trainH * 0.162;
          const trainPaneSpans: readonly [number, number][] = [
            [0.036, 0.016], // rear driver cab window
            [0.094, 0.019], // rear door slit
            [0.156, 0.074], // window 1
            [0.271, 0.051], // sliding door 1 glass
            [0.370, 0.070], // middle window 2
            [0.460, 0.081], // middle window 3
            [0.559, 0.070], // middle window 4
            [0.678, 0.051], // sliding door 2 glass
            [0.772, 0.062], // window 5
            [0.887, 0.019], // front door slit
            [0.947, 0.014], // front cab window
          ];
          for (const [rx, rw] of trainPaneSpans) {
            ctx.beginPath();
            ctx.roundRect(state.trainX + trainW * rx, winY, trainW * rw, winH, 1.2);
            ctx.fill();
          }

          if (theme === 'night' || theme === 'sunset') {
            // Subtle ruby tail marker on rear cab
            const lightY = trainY + trainH * 0.746;
            const tailX = state.trainX + trainW * 0.050;
            ctx.fillStyle = `rgba(255, 70, 70, ${theme === 'night' ? 0.85 : 0.55})`;
            ctx.beginPath();
            ctx.arc(tailX, lightY, 1.8, 0, Math.PI * 2);
            ctx.fill();

            // Smooth tapered linear-gradient headlight beam from front lamp at right nose
            const headX = state.trainX + trainW * 0.955;
            const beamLen = 108;
            const beamAlpha = theme === 'night' ? 0.34 : 0.18;
            const coneGrad = ctx.createLinearGradient(headX, lightY, headX + beamLen, lightY);
            coneGrad.addColorStop(0, `rgba(255, 242, 180, ${beamAlpha})`);
            coneGrad.addColorStop(0.45, `rgba(255, 232, 152, ${beamAlpha * 0.42})`);
            coneGrad.addColorStop(1, 'rgba(255, 232, 152, 0)');
            ctx.fillStyle = coneGrad;
            ctx.beginPath();
            ctx.moveTo(headX, lightY - 2);
            ctx.lineTo(headX + beamLen, lightY - 14);
            ctx.lineTo(headX + beamLen, lightY + 18);
            ctx.lineTo(headX, lightY + 2);
            ctx.closePath();
            ctx.fill();

            // Crisp warm headlamp lens bulb & halo
            ctx.fillStyle = 'rgba(255, 250, 224, 0.92)';
            ctx.beginPath();
            ctx.arc(headX, lightY, 2.1, 0, Math.PI * 2);
            ctx.fill();
            drawGlow(headX, lightY, 22, theme === 'night' ? 0.58 : 0.30);
          }

          // Crisp electric blue-white arc spark intermittently off the pantograph contact shoe
          const sparkBucket = Math.floor(windTime * 7.5);
          const sparkPhase = (windTime * 7.5) % 1;
          const sparkRand = Math.abs(Math.sin(sparkBucket * 12.9898 + 4.1414) * 43758.5453) % 1;
          const sparkChance = curWeather === 'rain' ? 0.28 : (theme === 'night' || theme === 'sunset') ? 0.17 : 0.09;
          if (sparkRand < sparkChance && sparkPhase < 0.38) {
            const sparkX = state.trainX + trainW * 0.249;
            const sparkY = wireY;
            const sparkFade = 1 - sparkPhase / 0.38;
            const arcGrad = ctx.createRadialGradient(sparkX, sparkY, 0, sparkX, sparkY, 13 * sparkFade + 2);
            arcGrad.addColorStop(0, `rgba(245, 252, 255, ${0.95 * sparkFade})`);
            arcGrad.addColorStop(0.35, `rgba(120, 220, 255, ${0.75 * sparkFade})`);
            arcGrad.addColorStop(1, 'rgba(80, 180, 255, 0)');
            ctx.fillStyle = arcGrad;
            ctx.beginPath();
            ctx.arc(sparkX, sparkY, 14, 0, Math.PI * 2);
            ctx.fill();

            // Two tiny forked electric arcs dancing on the wire
            ctx.strokeStyle = `rgba(225, 248, 255, ${0.9 * sparkFade})`;
            ctx.lineWidth = 1.2;
            const jx = ((sparkBucket % 3) - 1) * 4;
            ctx.beginPath();
            ctx.moveTo(sparkX - 4, sparkY);
            ctx.lineTo(sparkX + jx * 0.4, sparkY - 3);
            ctx.lineTo(sparkX + 5 + jx, sparkY + 1);
            ctx.moveTo(sparkX, sparkY);
            ctx.lineTo(sparkX - 3 + jx * 0.5, sparkY + 4);
            ctx.stroke();
          }
          ctx.restore();
        }

        if (state.trainX > width + 450) {
          state.trainActive = false;
          // Cooldown 60 to 90 seconds until the next train passes by
          state.trainCooldown = 60 + Math.random() * 30;
        }
      }

      // Windmill or Cozy House in Countryside rural stages (Kamakura & Hokkaido)
      if (theme === 'countryside' && (curStageId === 'kamakura' || curStageId === 'hokkaido')) {
        const millSpan = width + 600;
        const millRawX = width * 0.35 - midScroll;
        const millX = ((millRawX % millSpan) + millSpan) % millSpan - 100;
        const millY = midHillY - 40;
        if (assets.landmarkWindmill) {
          const millIdx = -Math.floor(millRawX / millSpan);
          const { col: millCol, row: millRow } = getSpriteGridCell(millIdx, 4, 16);
          drawSprite(assets.landmarkWindmill, 4, 4, millCol, millRow, millX - 45, millY - 45, 90, 90);
        } else {
          // Tower
          ctx.fillStyle = '#FAF7F2';
          ctx.beginPath();
          ctx.moveTo(millX - 14, millY + 36);
          ctx.lineTo(millX - 8, millY);
          ctx.lineTo(millX + 8, millY);
          ctx.lineTo(millX + 14, millY + 36);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#B67A28';
          ctx.beginPath();
          ctx.arc(millX, millY, 9, Math.PI, 0);
          ctx.fill();
          // Turning Blades
          ctx.save();
          ctx.translate(millX, millY);
          ctx.rotate(windTime * 0.8);
          ctx.strokeStyle = '#6E5646';
          ctx.lineWidth = 2.5;
          for (let b = 0; b < 4; b++) {
            ctx.rotate(Math.PI / 2);
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(28, 0);
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      // Sakura trees for sakura theme (cycles across 15 curated cherry blossom trees on wrap)
      if (theme === 'sakura') {
        if (assets.landmarkSakuraTree) {
          const treeSpan = width + 400;
          for (let i = 0; i < 4; i++) {
            const treeRawX = i * 340 - midScroll;
            const treeX = ((treeRawX % treeSpan) + treeSpan) % treeSpan - 80;
            const treeY = midHillY - 60;
            const wrapCycle = -Math.floor(treeRawX / treeSpan);
            const cellIdx = ((i + wrapCycle * 4) % SAKURA_TREE_CELLS.length + SAKURA_TREE_CELLS.length) % SAKURA_TREE_CELLS.length;
            const [treeCol, treeRow] = SAKURA_TREE_CELLS[cellIdx];
            drawSprite(assets.landmarkSakuraTree, 4, 4, treeCol, treeRow, treeX - 45, treeY, 90, 90);
          }
        } else {
          const drawTree = (tx: number, ty: number) => {
            ctx.fillStyle = '#6E5646';
            ctx.fillRect(tx - 3, ty, 6, 22);
            ctx.fillStyle = '#F4B6C2';
            ctx.beginPath();
            ctx.arc(tx, ty - 6, 18, 0, Math.PI * 2);
            ctx.arc(tx - 10, ty - 2, 12, 0, Math.PI * 2);
            ctx.arc(tx + 10, ty - 2, 14, 0, Math.PI * 2);
            ctx.fill();
          };
          for (let i = 0; i < 7; i++) {
            const treeX = ((i * 240 - midScroll) % (width + 300) + width + 300) % (width + 300) - 50;
            const treeY = midHillY + Math.sin((treeX + midScroll) * 0.008) * 35 - 18;
            drawTree(treeX, treeY);
          }
        }
      }

      // ------------------------------------------
      // 6. ROAD / TRAIL WITH DYNAMIC INCLINE TILT (Stage-Specific Surfaces & Roadside Trim)
      // ------------------------------------------
      // Road starts at roadBaseY on left, tilts up to (roadBaseY - slopeHeight) on right
      const roadBaseY = height * 0.84;
      const inclineRise = Math.tan(inclineAngle) * width;
      const roadLeftY = roadBaseY + inclineRise * 0.35;
      const roadRightY = roadBaseY - inclineRise * 0.65;

      if (isCrossfadingStage) {
        drawStageRoadLayer(
          state.prevStageId,
          1,
          width,
          height,
          roadLeftY,
          roadRightY,
          inclineAngle,
          groundScroll,
          windTime,
          theme,
          curWeather
        );
        drawStageRoadLayer(
          state.activeStageId,
          stageMix,
          width,
          height,
          roadLeftY,
          roadRightY,
          inclineAngle,
          groundScroll,
          windTime,
          theme,
          curWeather
        );
      } else {
        drawStageRoadLayer(
          curStageId,
          1,
          width,
          height,
          roadLeftY,
          roadRightY,
          inclineAngle,
          groundScroll,
          windTime,
          theme,
          curWeather
        );
      }

      // Phase 2: Animated Water Puddle Ripples on Road (in Rain Weather - Zero GC Object Pool)
      if (curWeather === 'rain') {
        ctx.save();
        for (let i = 0; i < state.ripples.length; i++) {
          const r = state.ripples[i];
          if (!r.active) continue;
          r.r += 0.75;
          r.alpha -= 0.035;
          if (r.alpha <= 0) {
            r.active = false;
            continue;
          }
          ctx.strokeStyle = theme === 'night' 
            ? `rgba(180, 215, 245, ${r.alpha * 0.45})` 
            : `rgba(215, 235, 255, ${r.alpha * 0.6})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.ellipse(r.x, r.y, r.r, r.r * 0.35, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Milestone Distance Posts along the trail (Smooth continuous 60 FPS gliding)
      const markerIntervalM = 250; // every 250m
      const baseMarker = Math.floor(currentDistanceMeters / markerIntervalM) * markerIntervalM;

      for (let m = -1; m <= 3; m++) {
        const markerDist = baseMarker + m * markerIntervalM;
        if (markerDist < 0) continue;
        const relativeDist = markerDist - currentDistanceMeters;
        // Map relative distance to screen X
        const markerX = width * 0.45 + relativeDist * 1.5;
        if (markerX >= -60 && markerX <= width + 60) {
          // Calculate Y on inclined road
          const t = (markerX - (-20)) / (width + 40);
          const markerY = roadLeftY + (roadRightY - roadLeftY) * t;

          if (assets.propMilestone) {
            // High-res pixel art wooden milestone signpost (256x256, base at Y=226)
            const postW = 56;
            const postH = 56;
            const postX = markerX - postW / 2;
            const postY = markerY - postH * (226 / 256);
            ctx.drawImage(assets.propMilestone, postX, postY, postW, postH);

            // Carved text on wooden board (placard center is around Y=115 in 256x256 space)
            const placardCenterY = postY + postH * (110 / 256);
            ctx.fillStyle = '#4E2C17';
            ctx.font = 'bold 9px ui-monospace, monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const distLabel = markerDist >= 1000 ? `${(markerDist / 1000).toFixed(1)}k` : `${markerDist}m`;
            ctx.fillText(distLabel, markerX + 1, placardCenterY);
          } else {
            // Cute wooden milestone signpost fallback
            ctx.fillStyle = '#8D6E63';
            ctx.fillRect(markerX - 3, markerY - 36, 6, 36);
            ctx.fillStyle = '#FFF8E1';
            ctx.strokeStyle = '#5D4037';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.roundRect(markerX - 22, markerY - 48, 44, 18, 4);
            ctx.fill();
            ctx.stroke();

            // Distance Badge Pill
            ctx.fillStyle = '#3E2723';
            ctx.font = 'bold 10px ui-monospace, monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const distLabel = markerDist >= 1000 ? `${(markerDist / 1000).toFixed(1)}k` : `${markerDist}m`;
            ctx.fillText(`🚩 ${distLabel}`, markerX, markerY - 39);

            // Painted Road Slope Chevron if Incline > 0
            if (metrics.inclineLevel > 0) {
              ctx.save();
              ctx.fillStyle = theme === 'night' ? 'rgba(255, 255, 255, 0.28)' : 'rgba(82, 121, 111, 0.45)';
              ctx.font = 'bold 9px ui-monospace, monospace';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'top';
              ctx.fillText(`▲ +${metrics.inclineLevel}`, markerX, markerY + 4);
              ctx.restore();
            }
          }
        }
      }

      // Cozy Roadside Cafe Kiosk (every 1 km from 500m — unlocks all 16 unique shop designs)
      if (assets.landmarkCafe) {
        const baseCafeSlot = Math.floor(currentDistanceMeters / 1000);
        for (let slot = baseCafeSlot - 1; slot <= baseCafeSlot + 1; slot++) {
          const cafeDist = slot * 1000 + 500;
          if (cafeDist < 500) continue;
          const cafeRel = cafeDist - currentDistanceMeters;
          const cafeX = width * 0.45 + cafeRel * 1.5;
          if (cafeX >= -100 && cafeX <= width + 100) {
            const t = (cafeX - (-20)) / (width + 40);
            const cafeY = roadLeftY + (roadRightY - roadLeftY) * t;
            if (theme === 'night' || theme === 'sunset') {
              const lanternFlicker = 0.94 + 0.06 * Math.sin(windTime * 4 + slot);
              drawGlow(cafeX, cafeY - 40, 52, (theme === 'night' ? 0.45 : 0.24) * lanternFlicker);
            }
            const { col, row } = getSpriteGridCell(slot, 4, 16);
            drawSprite(assets.landmarkCafe, 4, 4, col, row, cafeX - 45, cafeY - 82, 90, 90);
          }
        }
      }

      // Traditional Red Torii Gate (every 2 km from 1000m — unlocks all 16 gate designs)
      if (assets.landmarkTorii && theme === 'sakura') {
        const baseToriiSlot = Math.floor(currentDistanceMeters / 2000);
        for (let slot = baseToriiSlot - 1; slot <= baseToriiSlot + 1; slot++) {
          const toriiDist = slot * 2000 + 1000;
          if (toriiDist < 1000) continue;
          const toriiRel = toriiDist - currentDistanceMeters;
          const toriiX = width * 0.45 + toriiRel * 1.5;
          if (toriiX >= -100 && toriiX <= width + 100) {
            const t = (toriiX - (-20)) / (width + 40);
            const toriiY = roadLeftY + (roadRightY - roadLeftY) * t;
            const { col, row } = getSpriteGridCell(slot, 4, 16);
            drawSprite(assets.landmarkTorii, 4, 4, col, row, toriiX - 45, toriiY - 90, 90, 90);
          }
        }
      }

      // Stage 2 (Kyoto): Ancient Shrine Gate with Lanterns (at 2800m, 3500m, 4200m...)
      if (assets.landmarkKyotoGate && curStageId === 'kyoto') {
        const gateDist = Math.floor(currentDistanceMeters / 700) * 700 + 350;
        const gateRel = gateDist - currentDistanceMeters;
        const gateX = width * 0.45 + gateRel * 1.5;
        if (gateX >= -110 && gateX <= width + 110) {
          const t = (gateX - (-20)) / (width + 40);
          const gateY = roadLeftY + (roadRightY - roadLeftY) * t;
          const gateSize = 92;
          if (theme === 'night' || theme === 'sunset') {
            const lanternAlpha = (theme === 'night' ? 0.44 : 0.24) * (0.92 + 0.08 * Math.sin(windTime * 5.2));
            drawGlow(gateX - gateSize * 0.085, gateY - gateSize * 0.64, 28, lanternAlpha);
            drawGlow(gateX + gateSize * 0.18, gateY - gateSize * 0.62, 36, lanternAlpha);
          }
          ctx.drawImage(assets.landmarkKyotoGate, gateX - gateSize / 2, gateY - gateSize + 4, gateSize, gateSize);
        }
      }

      // Stage 3 (Hokkaido): Rustic Dairy Barn & Spinning Windmill (at 5400m, 6200m, 7000m...)
      if (assets.landmarkHokkaidoBarn && curStageId === 'hokkaido') {
        const barnDist = Math.floor(currentDistanceMeters / 800) * 800 + 400;
        const barnRel = barnDist - currentDistanceMeters;
        const barnX = width * 0.45 + barnRel * 1.5;
        if (barnX >= -120 && barnX <= width + 120) {
          const t = (barnX - (-20)) / (width + 40);
          const barnY = roadLeftY + (roadRightY - roadLeftY) * t;
          const barnSize = 104;
          const barnLeft = barnX - barnSize / 2;
          const barnTop = barnY - barnSize + 8;

          // Cell (0,0): Clean barn structure
          drawSprite(assets.landmarkHokkaidoBarn, 2, 1, 0, 0, barnLeft, barnTop, barnSize, barnSize);

          // Warm amber farmhouse windows & open doorway glow at dusk/night
          if (theme === 'night' || theme === 'sunset') {
            const winPulse = 0.92 + 0.08 * Math.sin(windTime * 3.1 + barnDist);
            const winAlpha = (theme === 'night' ? 0.62 : 0.34) * winPulse;
            ctx.save();
            ctx.fillStyle = `rgba(255, 206, 108, ${winAlpha})`;
            const barnWindows: readonly [number, number, number, number][] = [
              [0.313, 0.453, 0.058, 0.059], // loft hay window
              [0.203, 0.668, 0.047, 0.047], // left flower window
              [0.324, 0.660, 0.059, 0.176], // open barn doorway
              [0.578, 0.668, 0.043, 0.047], // right flower window
              [0.707, 0.371, 0.039, 0.043], // windmill tower lookout
            ];
            for (const [rx, ry, rw, rh] of barnWindows) {
              ctx.beginPath();
              ctx.roundRect(barnLeft + barnSize * rx, barnTop + barnSize * ry, barnSize * rw, barnSize * rh, 1.5);
              ctx.fill();
            }
            ctx.restore();
            drawGlow(barnLeft + barnSize * 0.35, barnTop + barnSize * 0.74, 42, (theme === 'night' ? 0.38 : 0.2) * winPulse);
            drawGlow(barnLeft + barnSize * 0.34, barnTop + barnSize * 0.48, 22, (theme === 'night' ? 0.28 : 0.14) * winPulse);
          }

          // Cell (1,0): Smooth 60fps spinning windmill blades pivoted around exact tower hub (181, 70)
          const hubX = barnLeft + barnSize * (181 / 256);
          const hubY = barnTop + barnSize * (70 / 256);
          const rotorAngle = windTime * 1.15 + currentDistanceMeters * 0.02 + Math.sin(windTime * 0.45) * 0.25;
          ctx.save();
          ctx.translate(hubX, hubY);
          ctx.rotate(rotorAngle);
          drawSprite(assets.landmarkHokkaidoBarn, 2, 1, 1, 0, -barnSize / 2, -barnSize / 2, barnSize, barnSize);
          ctx.restore();
        }
      }

      // Stage 4 (Tokyo): Yatai Ramen Food Cart & Vending Machine (at 7800m, 8600m, 9400m...)
      if (assets.landmarkTokyoYatai && curStageId === 'tokyo') {
        const yataiDist = Math.floor(currentDistanceMeters / 800) * 800 + 450;
        const yataiRel = yataiDist - currentDistanceMeters;
        const yataiX = width * 0.45 + yataiRel * 1.5;
        if (yataiX >= -120 && yataiX <= width + 120) {
          const t = (yataiX - (-20)) / (width + 40);
          const yataiY = roadLeftY + (roadRightY - roadLeftY) * t;
          const yataiSize = 98;
          if (theme === 'night' || theme === 'sunset') {
            const yataiAlpha = (theme === 'night' ? 0.56 : 0.28) * (0.93 + 0.07 * Math.sin(windTime * 4.5));
            // Warm glowing ramen red paper chochin lantern + cool retro vending showcase light
            drawGlow(yataiX + 4, yataiY - 52, 48, yataiAlpha);
            ctx.save();
            const vGrad = ctx.createRadialGradient(yataiX + 26, yataiY - 38, 3, yataiX + 26, yataiY - 38, 34);
            vGrad.addColorStop(0, `rgba(170, 236, 255, ${theme === 'night' ? 0.34 : 0.16})`);
            vGrad.addColorStop(1, 'rgba(130, 215, 255, 0)');
            ctx.fillStyle = vGrad;
            ctx.beginPath();
            ctx.arc(yataiX + 26, yataiY - 38, 34, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
          ctx.drawImage(assets.landmarkTokyoYatai, yataiX - yataiSize / 2, yataiY - yataiSize + 6, yataiSize, yataiSize);

          // Warm aroma steam rising from ramen pot
          const steamPhase = windTime * 2.6;
          for (let s = 0; s < 3; s++) {
            const sProg = ((steamPhase + s * 0.7) % 2.0) / 2.0;
            const sY = yataiY - yataiSize * 0.65 - sProg * 22;
            const sX = yataiX - 16 + Math.sin(sProg * Math.PI * 2) * 4;
            const sAlpha = Math.sin(sProg * Math.PI) * 0.5;
            ctx.save();
            ctx.fillStyle = `rgba(255, 235, 210, ${sAlpha})`;
            ctx.beginPath();
            ctx.arc(sX, sY, 3 + sProg * 3, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
      }

      // Fixed screen horizontal position (runner runs in place like a treadmill!)
      const runnerX = width * 0.40;
      let nearbyPetTarget: NearbyPetEncounter | null = null;

      // ==========================================
      // PHASE 2: ROADSIDE RANDOM ENCOUNTERS (Guests Along the Path)
      // ==========================================
      // A. Nara Bowing Sika Deer (Stage 1: Kamakura at 700m, 1700m)
      nearbyPetTarget = renderAnimalEncounter(
        {
          stageId: 'kamakura',
          image: assets.encounterDeer,
          distOffset: 700,
          boundsMargin: 120,
          petPrefix: 'deer',
          petKind: 'deer',
          encounterRef: encounteredDeerRef,
          w: 86,
          h: 86,
          yOffset: -3, // Hooves grounded cleanly on grass verge
          shadowRx: 22,
          shadowRy: 6,
          shadowColor: 'rgba(30, 45, 30, 0.22)',
          bubbleW: 92,
          bubbleBorder: '#D4AF37',
          bubbleTextColor: '#443830',
          bubbleText: '🦌 ยินดีต้อนรับ!',
        },
        curStageId,
        currentDistanceMeters,
        width,
        roadLeftY,
        roadRightY,
        inclineAngle,
        windTime,
        runnerX,
        nearbyPetTarget
      );

      // B. Lucky Shrine Stone Lantern with Calico Cat (Stage 1: Kamakura at 300m, 1300m, 2300m)
      if (assets.encounterLantern && curStageId === 'kamakura') {
        const lanternDist = Math.floor(currentDistanceMeters / 1000) * 1000 + 300;
        const lanternRel = lanternDist - currentDistanceMeters;
        const lanternX = width * 0.45 + lanternRel * 1.5;
        if (lanternX >= -80 && lanternX <= width + 80) {
          nearbyPetTarget = pickCloserPetEncounter(nearbyPetTarget, `lantern_${lanternDist}`, 'lantern', lanternX, runnerX);
          const t = (lanternX - (-20)) / (width + 40);
          const roadY = roadLeftY + (roadRightY - roadLeftY) * t;
          const lanternW = 56;
          const lanternH = 105;

          const distToRunner = Math.abs(lanternX - runnerX);
          const isNear = distToRunner < 110;
          if (isNear) {
            encounteredLanternRef.current = true;
            triggerOmiyageDrop('lantern_' + lanternDist, 'kamakura');
          }

          ctx.save();
          ctx.translate(lanternX, roadY);
          ctx.rotate(-inclineAngle);

          // Soft drop shadow
          ctx.fillStyle = 'rgba(30, 40, 30, 0.24)';
          ctx.beginPath();
          ctx.ellipse(0, 2, 21, 5.5, 0, 0, Math.PI * 2);
          ctx.fill();

          // 4x2 Calico Cat + Mossy Stone Lantern animation:
          // Row 0 = Calm nap/ear twitch/sleepy peek; Row 1 = Maneki-neko lucky paw wave & happy ^ ^ smile
          const lanternRow = isNear ? 1 : 0;
          const lanternPattern = isNear ? [0, 1, 2, 1, 2, 3, 2, 1] : [0, 0, 1, 0, 2, 0, 3, 0];
          const lanternHz = isNear ? 6.0 : 2.2;
          const lanternCol = lanternPattern[Math.floor((windTime * lanternHz) % lanternPattern.length)];
          drawSprite(assets.encounterLantern, 4, 2, lanternCol, lanternRow, -lanternW / 2, -lanternH, lanternW, lanternH);

          if (theme === 'night' || theme === 'sunset') {
            const flicker = 0.88 + 0.12 * Math.sin(windTime * 6.8 + lanternDist) * Math.cos(windTime * 2.3);
            const slitAlpha = (theme === 'night' ? 0.56 : 0.28) * flicker;
            const slitTop = -lanternH * 0.662;
            const slitH = lanternH * 0.082;

            // Warm candlelight filling both shoji paper chamber slits inside the lantern
            ctx.fillStyle = `rgba(255, 205, 96, ${slitAlpha})`;
            ctx.beginPath();
            ctx.roundRect(-lanternW * 0.16, slitTop, lanternW * 0.08, slitH, 1.5);
            ctx.roundRect(lanternW * 0.06, slitTop, lanternW * 0.075, slitH, 1.5);
            ctx.fill();

            // Subtle dancing candle core inside shoji slits
            const flameSway = Math.sin(windTime * 9.5 + lanternDist) * 0.9;
            ctx.fillStyle = `rgba(255, 245, 196, ${Math.min(1, slitAlpha + 0.25)})`;
            ctx.beginPath();
            ctx.ellipse(-lanternW * 0.12 + flameSway * 0.4, slitTop + slitH * 0.56, 1.4, 2.6, 0, 0, Math.PI * 2);
            ctx.ellipse(lanternW * 0.095 + flameSway * 0.4, slitTop + slitH * 0.56, 1.3, 2.4, 0, 0, Math.PI * 2);
            ctx.fill();

            drawGlow(0, -lanternH * 0.62, 52, (theme === 'night' ? 0.62 : 0.3) * flicker);
          }

          // Floating lucky cheer bubble + rising sparkles near waving paw
          if (isNear && lanternX > 50 && lanternX < width - 50) {
            ctx.save();
            const sparkFloat = (windTime * 1.4) % 1;
            ctx.globalAlpha = Math.sin(sparkFloat * Math.PI) * 0.9;
            ctx.fillStyle = '#FFE082';
            ctx.font = 'bold 11px ui-sans-serif, system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(Math.floor(windTime * 2) % 2 === 0 ? '✨' : '♪', -lanternW * 0.28, -lanternH * 0.88 - sparkFloat * 14);
            ctx.restore();

            ctx.save();
            const bubbleY = -lanternH - 24;
            ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
            ctx.strokeStyle = '#E3B873';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.roundRect(-42, bubbleY, 84, 22, 8);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = '#B67A28';
            ctx.font = 'bold 10px ui-sans-serif, system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('🐾 แมวนำโชค!', 0, bubbleY + 11);
            ctx.restore();
          }
          ctx.restore();
        }
      }

      // C. Japanese Nodategasa Tea Bench (Every 1000m at +900m offset, excluding urban Tokyo)
      if (assets.encounterUmbrella && curStageId !== 'tokyo') {
        const umbrellaDist = Math.floor(currentDistanceMeters / 1000) * 1000 + 900;
        const umbrellaRel = umbrellaDist - currentDistanceMeters;
        const umbrellaX = width * 0.45 + umbrellaRel * 1.5;
        if (umbrellaX >= -90 && umbrellaX <= width + 90) {
          const t = (umbrellaX - (-20)) / (width + 40);
          const roadY = roadLeftY + (roadRightY - roadLeftY) * t;
          const umbrellaW = 82;
          const umbrellaH = 90;

          ctx.save();
          ctx.translate(umbrellaX, roadY);
          ctx.rotate(-inclineAngle);

          // Drop shadow
          ctx.fillStyle = 'rgba(35, 30, 25, 0.22)';
          ctx.beginPath();
          ctx.ellipse(0, 2, 28, 6, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.drawImage(assets.encounterUmbrella, -umbrellaW / 2, -umbrellaH, umbrellaW, umbrellaH);

          // Animated Rising Matcha Green Tea Steam from cup on bench (centered at +20px)
          const steamPhase = windTime * 2.5;
          ctx.lineWidth = 1.2;
          ctx.lineCap = 'round';
          for (let s = 0; s < 3; s++) {
            const steamProgress = ((steamPhase + s * 0.8) % 2.5) / 2.5;
            const sY = -umbrellaH * 0.34 - steamProgress * 15;
            const sX = 20 + Math.sin(steamProgress * Math.PI * 2 + s) * 2.5;
            const sAlpha = Math.sin(steamProgress * Math.PI) * 0.58;
            ctx.strokeStyle = `rgba(255, 255, 255, ${sAlpha})`;
            ctx.beginPath();
            ctx.moveTo(sX, sY);
            ctx.quadraticCurveTo(sX + 2, sY - 4, sX, sY - 8);
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      // D-F. Stage 2-4 Animated Encounters: Kyoto Tanuki, Hokkaido Dairy Calf, Neo-Tokyo Mailbox Cat
      const stageAnimalEncounters: AnimalEncounterConfig[] = [
        {
          stageId: 'kyoto',
          image: assets.encounterTanuki,
          distOffset: 650,
          boundsMargin: 100,
          petPrefix: 'tanuki',
          petKind: 'tanuki',
          encounterRef: encounteredTanukiRef,
          w: 78,
          h: 78,
          yOffset: 1,
          shadowRx: 22,
          shadowRy: 5,
          shadowColor: 'rgba(30, 35, 25, 0.22)',
          bubbleW: 96,
          bubbleBorder: '#B85737',
          bubbleTextColor: '#6E2C17',
          bubbleText: '🍃 โชคดีมีชัย!',
        },
        {
          stageId: 'hokkaido',
          image: assets.encounterHokkaidoCow,
          distOffset: 500,
          boundsMargin: 110,
          petPrefix: 'cow',
          petKind: 'cow',
          encounterRef: encounteredCowRef,
          w: 84,
          h: 84,
          yOffset: 1,
          shadowRx: 26,
          shadowRy: 6,
          shadowColor: 'rgba(30, 40, 30, 0.22)',
          bubbleW: 92,
          bubbleBorder: '#6E5296',
          bubbleTextColor: '#3E2A5C',
          bubbleText: '🐮 สู้ๆ มอ~!',
        },
        {
          stageId: 'tokyo',
          image: assets.encounterTokyoCat,
          distOffset: 600,
          boundsMargin: 100,
          petPrefix: 'cat',
          petKind: 'tokyoCat',
          encounterRef: encounteredMailboxCatRef,
          w: 84,
          h: 84,
          yOffset: 1,
          shadowRx: 24,
          shadowRy: 5,
          shadowColor: 'rgba(20, 15, 30, 0.25)',
          bubbleW: 96,
          bubbleBorder: '#D97706',
          bubbleTextColor: '#78350F',
          bubbleText: '🐈‍⬛ แชมเปี้ยน!',
        },
      ];
      for (const cfg of stageAnimalEncounters) {
        nearbyPetTarget = renderAnimalEncounter(
          cfg,
          curStageId,
          currentDistanceMeters,
          width,
          roadLeftY,
          roadRightY,
          inclineAngle,
          windTime,
          runnerX,
          nearbyPetTarget
        );
      }

      // Phase 14: Roadside Marathon Aid Stations & Nobori Checkpoint Flags
      let nearbyAidCheckpoint: ScenicCheckpoint | null = null;
      for (const cp of SCENIC_CHECKPOINTS) {
        const relDist = cp.distanceMeters - currentDistanceMeters;
        const cpX = width * 0.45 + relDist * 1.5;
        if (cpX >= -140 && cpX <= width + 140) {
          const t = (cpX - (-20)) / (width + 40);
          const cpRoadY = roadLeftY + (roadRightY - roadLeftY) * t;
          const isNearBooth = Math.abs(cpX - runnerX) < 82;
          drawCheckpointAidStationOnRoad(
            ctx,
            cp,
            cpX,
            cpRoadY,
            inclineAngle,
            windTime,
            theme,
            isNearBooth,
            drawGlow
          );
          if (relDist <= 15 && relDist >= -42) {
            nearbyAidCheckpoint = cp;
          }
        }
      }

      // ------------------------------------------
      // 7. RUNNER CHARACTER & COMPANION
      // ------------------------------------------
      // Interpolate runner's foot level on the inclined road
      const runnerRoadY = roadLeftY + (roadRightY - roadLeftY) * ((runnerX - (-20)) / (width + 40));

      const movementState = getRunnerMovementState(speed);
      const isWalking = movementState === 'walk';
      const runnerGender = runnerGenderRef.current;

      // Calculate vertical bounce & forward lean scaled to gait (walk vs sprint)
      const bounceHeight = isMoving
        ? isWalking
          ? Math.min(3.5, 1.2 + speed * 0.4)
          : Math.min(10, 4 + speed * 0.7)
        : 0;
      const verticalBounce = isMoving ? Math.abs(Math.sin(cadencePhase)) * bounceHeight : 0;
      const forwardLean = isMoving
        ? isWalking
          ? Math.min(0.06, speed * 0.012)
          : Math.min(0.24, 0.05 + speed * 0.015)
        : 0;

      // Draw Soft Drop Shadow under runner on the road
      ctx.save();
      ctx.translate(runnerX, runnerRoadY);
      ctx.rotate(-inclineAngle);
      ctx.fillStyle = 'rgba(40, 30, 20, 0.22)';
      ctx.beginPath();
      ctx.ellipse(0, 4, isMoving ? 22 : 18, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Ticket 3.1: Incline Trekking Mode Detection (Steep Incline + Walking Cadence)
      const isTrekking = isMoving && metrics.inclineLevel >= 6 && speed < 5.8;
      const trekLean = isTrekking ? 0.12 : 0;

      // ==========================================
      // DRAW RUNNER (Gender & Gait-aware Pixel Art Sprite or Vector Fallback)
      // ==========================================
      const runnerSpriteW = 86;
      const runnerSpriteH = 86;
      // In 64x64 cell, feet rest at y=60 (60/64). Offset dy grounds feet exactly on road!
      const runnerGroundDy = -runnerSpriteH * (60 / 64);
      const { sprite: activeRunnerSprite, col: activeRunnerCol } = resolveRunnerSpriteFrame(
        assets,
        runnerGender,
        movementState,
        cadencePhase,
        windTime
      );

      if (activeRunnerSprite) {
        ctx.save();
        ctx.translate(runnerX, runnerRoadY - verticalBounce);
        ctx.rotate(-inclineAngle + forwardLean + trekLean);
        // Row 0 contains 4 frames aligned at bottomY=60 across Idle/Walk/Run
        drawSprite(activeRunnerSprite, 4, 4, activeRunnerCol, 0, -runnerSpriteW / 2, runnerGroundDy, runnerSpriteW, runnerSpriteH);

        // If in Incline Trekking mode, render trail daypack and trekking pole
        if (isTrekking) {
          // 1. Trail Hiking Daypack (Warm Terracotta / Cedar)
          ctx.save();
          ctx.fillStyle = '#B85737';
          ctx.strokeStyle = '#2C2621';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.roundRect(-24, runnerGroundDy + 22, 12, 22, 4);
          ctx.fill();
          ctx.stroke();
          // Backpack buckle
          ctx.fillStyle = '#D4AF37';
          ctx.beginPath();
          ctx.arc(-18, runnerGroundDy + 32, 1.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // 2. Trekking Pole in Hand swinging with cadence
          ctx.save();
          const poleAngle = Math.sin(cadencePhase) * 0.35 + 0.12;
          ctx.translate(6, runnerGroundDy + 36);
          ctx.rotate(poleAngle);
          // Pole aluminum shaft
          ctx.strokeStyle = '#2C2621';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(0, -10);
          ctx.lineTo(2, 40);
          ctx.stroke();
          // Cork grip handle
          ctx.strokeStyle = '#D4AF37';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(0, -10);
          ctx.lineTo(0, -1);
          ctx.stroke();
          // Snow/mud basket ring
          ctx.fillStyle = '#7A6E65';
          ctx.beginPath();
          ctx.arc(2, 34, 3, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        ctx.restore();

        // 3. Cute Floating Trekking Mode Pill above runner's head
        if (isTrekking) {
          ctx.save();
          ctx.translate(runnerX, runnerRoadY - verticalBounce - runnerSpriteH - 4);
          ctx.fillStyle = 'rgba(184, 87, 55, 0.92)';
          ctx.strokeStyle = '#FAF7F2';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.roundRect(-52, -18, 104, 20, 8);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FFFFFF';
          ctx.font = 'bold 9px ui-sans-serif, system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('🥾 เดินไต่เขา (Incline Trek)', 0, -8);
          ctx.restore();
        }
      } else {
        // Procedural vector runner fallback
        ctx.save();
        ctx.translate(runnerX, runnerRoadY - verticalBounce);
        ctx.rotate(-inclineAngle + forwardLean);

        const legSwing = isMoving ? Math.sin(cadencePhase) * (0.45 + Math.min(0.4, speed * 0.04)) : 0;
        const armSwing = -legSwing; // arms swing opposite to legs

        // Runner Color Palette (Cozy Sage & Oat)
        const skinColor = '#FAD4C0';
        const hairColor = '#3D2F28';
        const topColor = '#52796F';
        const shortsColor = '#FAF7F2';
        const shoeColor = '#C46849';

        // Far Leg (Behind)
        ctx.save();
        ctx.translate(-4, -30);
        ctx.rotate(-legSwing * 0.9);
        ctx.fillStyle = '#405B54';
        ctx.fillRect(-3, 0, 6, 18);
        ctx.translate(0, 18);
        ctx.rotate(isMoving ? Math.max(0, legSwing * 1.2) : 0);
        ctx.fillRect(-2.5, 0, 5, 16);
        ctx.fillStyle = '#9C4E36';
        ctx.beginPath();
        ctx.roundRect(-3, 14, 14, 6, 2);
        ctx.fill();
        ctx.restore();

        // Far Arm (Behind)
        ctx.save();
        ctx.translate(-2, -58);
        ctx.rotate(-armSwing * 0.8);
        ctx.strokeStyle = skinColor;
        ctx.lineWidth = 4.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-6, 14);
        ctx.lineTo(isMoving ? 8 : -2, 22);
        ctx.stroke();
        ctx.restore();

        // Torso & Shorts
        ctx.fillStyle = shortsColor;
        ctx.beginPath();
        ctx.roundRect(-7, -35, 14, 12, 3);
        ctx.fill();

        // Sporty Top
        ctx.fillStyle = topColor;
        ctx.beginPath();
        ctx.roundRect(-8, -58, 16, 25, 4);
        ctx.fill();

        // Near Leg (Front)
        ctx.save();
        ctx.translate(4, -30);
        ctx.rotate(legSwing);
        ctx.fillStyle = skinColor;
        ctx.fillRect(-3, 0, 6, 18);
        ctx.translate(0, 18);
        ctx.rotate(isMoving ? Math.max(0, -legSwing * 1.2) : 0);
        ctx.fillRect(-2.5, 0, 5, 16);
        ctx.fillStyle = shoeColor;
        ctx.beginPath();
        ctx.roundRect(-3, 14, 15, 6, 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(-3, 18, 15, 2);
        ctx.restore();

        // Head & Face
        ctx.fillStyle = skinColor;
        ctx.fillRect(-3, -64, 6, 7);
        ctx.beginPath();
        ctx.arc(0, -74, 11, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#3D2F28';
        ctx.beginPath();
        ctx.arc(4, -75, 1.8, 0, Math.PI * 2);
        ctx.fill();

        // Hair & Ponytail (skip ponytail for male fallback profile)
        ctx.fillStyle = hairColor;
        ctx.beginPath();
        ctx.arc(0, -77, 12, Math.PI * 0.8, Math.PI * 2.2);
        ctx.fill();

        if (runnerGender !== 'male') {
          const hairBounce = isMoving ? Math.sin(cadencePhase - 0.7) * 0.35 : Math.sin(windTime * 3) * 0.1;
          ctx.save();
          ctx.translate(-10, -78);
          ctx.rotate(-0.4 + hairBounce);
          ctx.beginPath();
          ctx.ellipse(-10, 4, 14, 5, -0.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#C46849';
          ctx.beginPath();
          ctx.arc(0, 0, 3, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Near Arm
        ctx.save();
        ctx.translate(2, -56);
        ctx.rotate(armSwing * 0.9);
        ctx.strokeStyle = skinColor;
        ctx.lineWidth = 4.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(isMoving ? 10 : 3, 14);
        ctx.lineTo(isMoving ? 18 : 6, 8);
        ctx.stroke();
        ctx.restore();

        ctx.restore();
      }

      // ==========================================
      // DRAW COMPANION ANIMAL (Shiba / Cat / Bunny)
      // ==========================================
      if (state.lastCompanion !== companion) {
        state.lastCompanion = companion;
        state.petBubbleTimer = 0;
        state.petBubbleText = null;
        state.lastGreetedEncounterKey = null;
      }

      if (companion !== 'none') {
        const activeGreeting = !isCelebrating ? nearbyPetTarget : null;
        const targetPetOffsetX = activeGreeting
          ? Math.max(12, Math.min(34, (activeGreeting.x - runnerX) * 0.42))
          : isMoving
            ? -44 + Math.sin(windTime * 1.4) * 2.5
            : -36;

        // Smoothly dart ahead to greet roadside guests or ease into heel/sit distance
        const offsetLerp = 1 - Math.exp(-Math.max(0, dt) * (activeGreeting ? 4.5 : 3.2));
        state.petOffsetX += (targetPetOffsetX - state.petOffsetX) * offsetLerp;
        const petOffsetX = state.petOffsetX;

        if (activeGreeting && state.lastGreetedEncounterKey !== activeGreeting.key) {
          state.lastGreetedEncounterKey = activeGreeting.key;
          state.petBubbleText = COMPANION_REACTION_BUBBLES[companion][activeGreeting.kind];
          state.petBubbleTimer = 2.8;
        } else if (state.petBubbleTimer > 0) {
          state.petBubbleTimer = Math.max(0, state.petBubbleTimer - dt);
          if (state.petBubbleTimer === 0) {
            state.petBubbleText = null;
          }
        }

        const isPetTrotting = isMoving || Math.abs(targetPetOffsetX - petOffsetX) > 2.5;
        const petGait: RunnerMovementState = isMoving ? movementState : isPetTrotting ? 'walk' : 'idle';
        const effectivePetPhase = isMoving ? companionPhase : companionPhase + windTime * 7;

        const petRoadY = roadLeftY + (roadRightY - roadLeftY) * (((runnerX + petOffsetX) - (-20)) / (width + 40));
        const petBaseBounce = isMoving
          ? Math.abs(Math.sin(companionPhase)) * (bounceHeight * 0.8)
          : petGait === 'idle'
            ? 0
            : Math.sin(windTime * 2.5) * 1.1;
        const petGreetHop = state.petBubbleTimer > 0 && !isCelebrating
          ? Math.abs(Math.sin(windTime * 7.5)) * 5.5
          : 0;
        const petBounce = petBaseBounce + petGreetHop;
        // Joyful pet hop bounce when reaching milestone
        const petJoyBounce = isCelebrating ? Math.abs(Math.sin((4.0 - state.celebrationTimer) * 7)) * 14 : 0;

        // Pet Drop Shadow
        ctx.save();
        ctx.translate(runnerX + petOffsetX, petRoadY);
        ctx.rotate(-inclineAngle);
        ctx.fillStyle = 'rgba(40, 30, 20, 0.2)';
        ctx.beginPath();
        ctx.ellipse(0, 3, 14, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.translate(runnerX + petOffsetX, petRoadY - petBounce - petJoyBounce);
        ctx.rotate(-inclineAngle + (isMoving ? forwardLean * 0.7 : 0));

        // Pet sprite size (scaled to cute companion size ~44x44)
        const petDrawSize = 44;
        const petGroundDy = -petDrawSize * (27 / 32); // Feet on ground
        const petCell = resolveCompanionSpriteCell(assets, companion, petGait, effectivePetPhase, windTime);

        if (petCell.sprite) {
          // Unified 8x8 sheet layout: row 0 cols 0-3 run/hop, col 4 calm idle, row 1 cols 0-3 walk/trot
          drawSprite(
            petCell.sprite,
            8,
            8,
            petCell.col,
            petCell.row,
            -petDrawSize / 2,
            petGroundDy,
            petDrawSize,
            petDrawSize
          );
        } else if (companion === 'shiba') {
          // SHIBA INU (Golden-tan, curled tail, pointy ears - fallback)
          const shibaGold = '#DE8C3B';
          const shibaWhite = '#FFFBF2';

          // Body
          ctx.fillStyle = shibaGold;
          ctx.beginPath();
          ctx.ellipse(0, -14, 14, 9, 0, 0, Math.PI * 2);
          ctx.fill();
          // White chest
          ctx.fillStyle = shibaWhite;
          ctx.beginPath();
          ctx.ellipse(6, -12, 7, 6, 0, 0, Math.PI * 2);
          ctx.fill();

          // Legs
          const petLegSwing = isMoving ? Math.sin(companionPhase) * 0.5 : 0;
          ctx.fillStyle = shibaGold;
          ctx.fillRect(-8 + petLegSwing * 6, -8, 3.5, 10);
          ctx.fillRect(6 - petLegSwing * 6, -8, 3.5, 10);

          // Head
          ctx.fillStyle = shibaGold;
          ctx.beginPath();
          ctx.arc(12, -22, 8, 0, Math.PI * 2);
          ctx.fill();
          // White muzzle
          ctx.fillStyle = shibaWhite;
          ctx.beginPath();
          ctx.arc(15, -20, 4.5, 0, Math.PI * 2);
          ctx.fill();
          // Black nose
          ctx.fillStyle = '#2C2621';
          ctx.beginPath();
          ctx.arc(17.5, -20.5, 1.4, 0, Math.PI * 2);
          ctx.fill();
          // Eye
          ctx.beginPath();
          ctx.arc(13, -23, 1.3, 0, Math.PI * 2);
          ctx.fill();
          // Pointy Ears
          ctx.fillStyle = shibaGold;
          ctx.beginPath();
          ctx.moveTo(9, -28);
          ctx.lineTo(12, -36);
          ctx.lineTo(15, -28);
          ctx.fill();

          // Curled Tail Wagging!
          const tailWag = Math.sin(isMoving ? companionPhase * 1.5 : windTime * 6) * 0.4;
          ctx.save();
          ctx.translate(-13, -18);
          ctx.rotate(tailWag);
          ctx.strokeStyle = shibaGold;
          ctx.lineWidth = 4;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(0, 0, 7, Math.PI * 0.5, Math.PI * 1.7);
          ctx.stroke();
          ctx.restore();

        } else if (companion === 'cat') {
          // GINGER CAT (Striped cat with tail held high)
          const catOrange = '#E8904A';
          ctx.fillStyle = catOrange;
          ctx.beginPath();
          ctx.ellipse(0, -12, 12, 7.5, 0, 0, Math.PI * 2);
          ctx.fill();

          // Paws
          const petLegSwing = isMoving ? Math.sin(companionPhase) * 0.4 : 0;
          ctx.fillStyle = '#FAF7F2';
          ctx.fillRect(-6 + petLegSwing * 5, -6, 3, 8);
          ctx.fillRect(5 - petLegSwing * 5, -6, 3, 8);

          // Head
          ctx.fillStyle = catOrange;
          ctx.beginPath();
          ctx.arc(10, -18, 6.5, 0, Math.PI * 2);
          ctx.fill();
          // Triangular Ears
          ctx.beginPath();
          ctx.moveTo(8, -23);
          ctx.lineTo(10, -29);
          ctx.lineTo(12, -23);
          ctx.fill();
          // Eye & Nose
          ctx.fillStyle = '#2C2621';
          ctx.beginPath();
          ctx.arc(12, -19, 1.2, 0, Math.PI * 2);
          ctx.fill();

          // Graceful Tail S-curve
          ctx.save();
          ctx.translate(-11, -14);
          ctx.rotate(Math.sin(windTime * 4) * 0.25);
          ctx.strokeStyle = catOrange;
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(-8, -12, -2, -18);
          ctx.stroke();
          ctx.restore();

        } else if (companion === 'bunny') {
          // CUTE BUNNY (Soft white, hopping)
          ctx.fillStyle = '#FFFDF9';
          ctx.beginPath();
          ctx.ellipse(0, -10, 10, 8, 0, 0, Math.PI * 2);
          ctx.fill();

          // Head
          ctx.beginPath();
          ctx.arc(8, -16, 6, 0, Math.PI * 2);
          ctx.fill();

          // Long Pink Ears
          ctx.fillStyle = '#FFDDE4';
          ctx.beginPath();
          ctx.ellipse(6, -26, 2.5, 7, -0.15, 0, Math.PI * 2);
          ctx.fill();

          // Eye
          ctx.fillStyle = '#D9534F';
          ctx.beginPath();
          ctx.arc(9.5, -17, 1.2, 0, Math.PI * 2);
          ctx.fill();

          // Cotton Tail
          ctx.fillStyle = '#FFFDF9';
          ctx.beginPath();
          ctx.arc(-9, -12, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }

        // Floating celebration hearts & sparkles above pet when milestone reached
        if (isCelebrating) {
          const cProgress = (4.0 - state.celebrationTimer) / 4.0;
          for (let hi = 0; hi < 3; hi++) {
            const hLife = ((cProgress * 2.5 + hi * 0.33) % 1.0);
            const hAlpha = Math.sin(hLife * Math.PI);
            const hY = petGroundDy - (hLife * 32) - 6;
            const hX = Math.sin(cProgress * 8 + hi * 2) * 10;
            ctx.save();
            ctx.globalAlpha = Math.max(0, Math.min(1, hAlpha));
            ctx.font = '12px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(hi % 2 === 0 ? '💖' : '✨', hX, hY);
            ctx.restore();
          }
        }

        // Brief greeting speech bubble when companion meets a roadside encounter
        if (!isCelebrating && state.petBubbleText && state.petBubbleTimer > 0) {
          const bAlpha = Math.min(1, (2.8 - state.petBubbleTimer) * 5, state.petBubbleTimer * 2);
          if (bAlpha > 0.02) {
            ctx.save();
            ctx.globalAlpha = bAlpha;
            ctx.font = 'bold 10px ui-sans-serif, system-ui, sans-serif';
            const textW = ctx.measureText(state.petBubbleText).width;
            const boxW = Math.max(46, textW + 14);
            const boxH = 20;
            const boxX = -boxW / 2;
            const boxY = petGroundDy - 24;

            ctx.fillStyle = 'rgba(255, 253, 247, 0.95)';
            ctx.strokeStyle = '#D9B675';
            ctx.lineWidth = 1.25;
            ctx.beginPath();
            ctx.roundRect(boxX, boxY, boxW, boxH, 8);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = 'rgba(255, 253, 247, 0.95)';
            ctx.beginPath();
            ctx.moveTo(-4, boxY + boxH - 1);
            ctx.lineTo(4, boxY + boxH - 1);
            ctx.lineTo(0, boxY + boxH + 4);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = '#5C4328';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(state.petBubbleText, 0, boxY + boxH / 2 + 0.5);
            ctx.restore();
          }
        }

        ctx.restore();
      }

      // ==========================================
      // FOOTSTEP DUST / RAIN SPLASH & BREATH MICRO-VFX
      // ==========================================
      if (footstruckThisFrame && isMoving) {
        if (curWeather === 'rain') {
          for (let i = 0; i < 3; i++) {
            spawnMicroFx(
              state.microFx,
              'splash',
              runnerX - 2 + (Math.random() - 0.5) * 10,
              runnerRoadY + 1,
              -20 - speed * 3 + (Math.random() - 0.5) * 32,
              -(48 + Math.random() * 44),
              1.5 + Math.random() * 1.1,
              0.34
            );
          }
        } else {
          for (let i = 0; i < 2; i++) {
            spawnMicroFx(
              state.microFx,
              'dust',
              runnerX - 6 + (Math.random() - 0.5) * 8,
              runnerRoadY + 1,
              -(18 + speed * 4.5 + Math.random() * 14),
              -(8 + Math.random() * 12),
              2.5 + Math.random() * 2.0,
              0.42
            );
          }
        }
        if (companion !== 'none') {
          const petPuffX = runnerX + state.petOffsetX - 2;
          const petPuffY = roadLeftY + (roadRightY - roadLeftY) * ((petPuffX - (-20)) / (width + 40)) + 1;
          spawnMicroFx(
            state.microFx,
            curWeather === 'rain' ? 'splash' : 'dust',
            petPuffX,
            petPuffY,
            -(14 + speed * 3.5),
            curWeather === 'rain' ? -42 : -9,
            curWeather === 'rain' ? 1.4 : 2.1,
            0.34
          );
        }
      }

      const showBreathVapor = isMoving && (theme === 'night' || curWeather === 'mist' || curStageId === 'hokkaido');
      if (showBreathVapor && windTime - state.lastBreathTime >= 1.15) {
        state.lastBreathTime = windTime;
        for (let b = 0; b < 2; b++) {
          spawnMicroFx(
            state.microFx,
            'breath',
            runnerX + 8 + b * 4,
            runnerRoadY - 60 - verticalBounce - b * 2,
            -(14 + speed * 1.6 + Math.random() * 8),
            -(12 + Math.random() * 7),
            3.0 + b * 1.1,
            0.85
          );
        }
      }

      // Render active micro-VFX pool in-place
      const roadSlopeTan = Math.tan(inclineAngle);
      ctx.save();
      for (let i = 0; i < state.microFx.length; i++) {
        const fx = state.microFx[i];
        if (!fx.active) continue;
        fx.life += dt;
        if (fx.life >= fx.maxLife) {
          fx.active = false;
          continue;
        }
        const dx = fx.vx * dt;
        fx.x += dx;
        fx.y += fx.vy * dt + (fx.kind === 'dust' ? -dx * roadSlopeTan : 0);
        if (fx.kind === 'splash') {
          fx.vy += 210 * dt;
        } else {
          fx.size += dt * (fx.kind === 'breath' ? 5.2 : 3.4);
        }

        const fxAlpha = Math.sin((fx.life / fx.maxLife) * Math.PI);
        if (fxAlpha <= 0.02) continue;

        if (fx.kind === 'splash') {
          ctx.fillStyle = `rgba(210, 238, 255, ${fxAlpha * 0.85})`;
        } else if (fx.kind === 'breath') {
          ctx.fillStyle = `rgba(235, 246, 255, ${fxAlpha * 0.42})`;
        } else if (curStageId === 'hokkaido') {
          ctx.fillStyle = `rgba(240, 244, 248, ${fxAlpha * 0.48})`;
        } else if (theme === 'night') {
          ctx.fillStyle = `rgba(175, 195, 215, ${fxAlpha * 0.36})`;
        } else if (theme === 'sunset') {
          ctx.fillStyle = `rgba(242, 200, 158, ${fxAlpha * 0.44})`;
        } else {
          ctx.fillStyle = `rgba(226, 206, 178, ${fxAlpha * 0.45})`;
        }

        ctx.beginPath();
        ctx.arc(fx.x, fx.y, fx.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // ==========================================
      // PHASE 4: GHOST PACER RUNNER (Ethereal Virtual Companion)
      // ==========================================
      if (pacerEnabled && state.pacerDistance > 0) {
        // Delta > 0: user is ahead, Ghost is behind
        // Delta < 0: Ghost is ahead of user
        // 1 meter = 4.5 pixels on screen relative to runner
        const rawGhostX = runnerX - (pacerDeltaMeters * 4.5);
        // Clamp ghost so it stays visible on screen with badge
        const ghostX = Math.max(width * 0.08, Math.min(width * 0.88, rawGhostX));
        const ghostRoadY = roadLeftY + (roadRightY - roadLeftY) * ((ghostX - (-20)) / (width + 40));
        const pacerMovement = getRunnerMovementState(Math.max(0.2, pacerSpeed));
        const ghostBounce = Math.abs(Math.sin(state.pacerCadencePhase)) * (pacerMovement === 'walk' ? 3 : 6);
        const ghostForwardLean = pacerMovement === 'walk'
          ? Math.min(0.06, pacerSpeed * 0.012)
          : Math.min(0.20, 0.04 + pacerSpeed * 0.012);

        // Ghost Drop Shadow
        ctx.save();
        ctx.translate(ghostX, ghostRoadY);
        ctx.rotate(-inclineAngle);
        ctx.fillStyle = 'rgba(40, 70, 90, 0.18)';
        ctx.beginPath();
        ctx.ellipse(0, 4, 18, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Pre-baked cyan aura glow + cached offscreen hue-tinted Ghost Pacer sprite
        drawGlow(ghostX, ghostRoadY - ghostBounce - 34, 40, 0.34, cyanGlowCanvas);
        ctx.save();
        ctx.globalAlpha = 0.46;
        ctx.translate(ghostX, ghostRoadY - ghostBounce);
        ctx.rotate(-inclineAngle + ghostForwardLean);

        const { sprite: ghostSprite, col: ghostFrame } = resolveRunnerSpriteFrame(
          assets,
          runnerGender,
          pacerMovement,
          state.pacerCadencePhase
        );
        if (ghostSprite) {
          const tintedGhost = getTintedAsset(ghostSprite, 'hue-rotate(185deg) brightness(1.35)');
          drawSprite(tintedGhost, 4, 4, ghostFrame, 0, -runnerSpriteW / 2, runnerGroundDy, runnerSpriteW, runnerSpriteH);
        }
        ctx.restore();

        // Ghost Pacer Floating Badge
        ctx.save();
        const isLeading = pacerDeltaMeters >= 0;
        ctx.fillStyle = isLeading ? 'rgba(82, 121, 111, 0.88)' : 'rgba(196, 104, 73, 0.88)';
        const ghostBadgeW = 82;
        const ghostBadgeH = 20;
        const ghostBadgeY = ghostRoadY - 102;
        ctx.beginPath();
        ctx.roundRect(ghostX - ghostBadgeW / 2, ghostBadgeY, ghostBadgeW, ghostBadgeH, 10);
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 9px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const gapStr = Math.abs(pacerDeltaMeters) < 1 
          ? 'ตีคู่' 
          : isLeading 
          ? `+${Math.round(pacerDeltaMeters)}m` 
          : `-${Math.round(Math.abs(pacerDeltaMeters))}m`;
        ctx.fillText(`👻 ${pacerSpeed.toFixed(1)}k ${gapStr}`, ghostX, ghostBadgeY + ghostBadgeH / 2);
        ctx.restore();
      }

      // ==========================================
      // KINETIC SPEED WIND STREAKS (Phase 2)
      // Activated dynamically when speed >= 8.0 km/h
      // ==========================================
      if (speed >= 8.0) {
        const streakCount = speed >= 11.0 ? 12 : 7;
        const streakSpeed = 420 + (speed - 8.0) * 130;
        ctx.save();
        for (let si = 0; si < streakCount; si++) {
          const streakPhase = ((windTime * (streakSpeed * 0.002) + si * 0.37) % 1.0);
          const streakX = width * 1.05 - streakPhase * (width * 1.25);
          const streakY = runnerRoadY - 125 + ((si * 43) % 150);
          const streakLen = 45 + (speed * 4) + (si % 3) * 25;
          const streakAlpha = (Math.sin(streakPhase * Math.PI) * 0.5) * Math.min(1.0, (speed - 7.5) / 2.0);

          if (streakAlpha > 0.05) {
            const grad = ctx.createLinearGradient(streakX, streakY, streakX + streakLen, streakY);
            const streakColor = theme === 'night' 
              ? `rgba(180, 220, 255, ${streakAlpha})` 
              : `rgba(255, 255, 255, ${streakAlpha})`;
            grad.addColorStop(0, streakColor);
            grad.addColorStop(0.3, streakColor);
            grad.addColorStop(1, 'rgba(255, 255, 255, 0)');

            ctx.strokeStyle = grad;
            ctx.lineWidth = (si % 4 === 0) ? 2.0 : 1.2;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(streakX, streakY);
            ctx.lineTo(streakX + streakLen, streakY);
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      // ------------------------------------------
      // 8. FOREGROUND PARTICLES (Sakura / Autumn / Rain / Mist / Fireflies)
      // ------------------------------------------
      state.particles.forEach((p) => {
        // Particle drift speeds scale with running speed
        const particleSpeedMult = isMoving ? 1 + speed * 0.15 : 1;
        p.x += p.vx * particleSpeedMult;
        p.y += p.vy;
        p.rotation += p.rotSpeed;

        // Wrap around screen with active weather / theme / stage color
        if (p.type === 'rain') {
          if (p.y > height + 25 || p.x < -30) {
            p.y = -20;
            p.x = Math.random() * (width + 120);
            p.color = getParticleColor(theme, curWeather, curStageId);
          }
        } else {
          if (p.x < -20) {
            p.x = width + 20;
            p.color = getParticleColor(theme, curWeather, curStageId);
          }
          if (p.y > height + 20) {
            p.y = -20;
            p.color = getParticleColor(theme, curWeather, curStageId);
          }
        }

        ctx.save();

        if (p.type === 'rain') {
          // Fast Angled Rain Drop Streak
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 1.2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + p.vx * 1.5, p.y + p.vy * 1.5);
          ctx.stroke();

          // Spawn puddle ripple on pavement using pre-allocated object pool (Zero GC allocation)
          const currentRoadY = roadLeftY + (roadRightY - roadLeftY) * ((p.x - (-20)) / (width + 40));
          if (p.y >= currentRoadY && p.y <= currentRoadY + 32 && Math.random() < 0.25) {
            const freeRipple = state.ripples.find((r) => !r.active);
            if (freeRipple) {
              freeRipple.x = p.x;
              freeRipple.y = p.y;
              freeRipple.r = 1.5;
              freeRipple.maxR = 9 + Math.random() * 6;
              freeRipple.alpha = 0.8;
              freeRipple.active = true;
            }
          }
        } else if (p.type === 'autumn') {
          // Vibrant Autumn Maple Leaf (Momiji)
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI * 2);
          ctx.fill();
          // Stem
          ctx.strokeStyle = '#5D4037';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(-p.size * 0.75, p.size * 0.35);
          ctx.stroke();
        } else if (curWeather === 'mist') {
          // Soft Floating Mist Particle
          ctx.translate(p.x, p.y);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 1.2, 0, Math.PI * 2);
          ctx.fill();
        } else if (theme === 'night') {
          // Bioluminescent Forest Fireflies (nature stages) or Neon Dusk Bokeh (Tokyo)
          const hoverY = Math.sin(windTime * 2.6 + p.x * 0.04) * 3;
          ctx.translate(p.x, p.y + hoverY);
          const pulse = 0.42 + 0.58 * Math.sin(windTime * 3.8 + p.x * 0.07);
          const coreAlpha = p.alpha * pulse;
          const haloRgb = curStageId === 'tokyo'
            ? (Math.floor(p.size * 10) % 2 === 0 ? '255, 130, 235' : '110, 238, 255')
            : '226, 255, 128';
          const coreRgb = curStageId === 'tokyo' ? '255, 245, 255' : '255, 252, 200';
          ctx.fillStyle = `rgba(${haloRgb}, ${coreAlpha * 0.22})`;
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 3.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = `rgba(${haloRgb}, ${coreAlpha * 0.48})`;
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 1.7, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = `rgba(${coreRgb}, ${coreAlpha})`;
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.72, 0, Math.PI * 2);
          ctx.fill();
        } else if (curStageId === 'kyoto' && (p.color.includes('163') || p.color.includes('204') || p.color.includes('124'))) {
          // Kyoto Slender Sasa Bamboo Leaf
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size * 1.25, p.size * 0.28, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(54, 83, 20, 0.45)';
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(-p.size * 1.1, 0);
          ctx.lineTo(p.size * 1.1, 0);
          ctx.stroke();
        } else {
          // Petal / Lavender Blossom Shape
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size, p.size * 0.45, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      });

      // Phase 14: Floating Aid Station Treat Pickup Toast over Runner
      if (nearbyAidCheckpoint) {
        const rel = nearbyAidCheckpoint.distanceMeters - currentDistanceMeters;
        const fadeOut = rel < -25 ? Math.max(0, (rel + 42) / 17) : 1;
        if (fadeOut > 0.04) {
          ctx.save();
          ctx.globalAlpha = fadeOut;
          const label = `+ ${nearbyAidCheckpoint.aidStationTreat.emoji} ${nearbyAidCheckpoint.aidStationTreat.name}`;
          ctx.font = 'bold 11px ui-sans-serif, system-ui, sans-serif';
          const pillW = Math.min(240, Math.max(128, ctx.measureText(label).width + 24));
          const pillH = 24;
          const floatOffset = Math.sin(windTime * 6) * 2.5;
          const pillY = runnerRoadY - verticalBounce - 122 + floatOffset;

          ctx.fillStyle = 'rgba(255, 251, 240, 0.96)';
          ctx.strokeStyle = '#D4AF37';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.roundRect(runnerX - pillW / 2, pillY, pillW, pillH, 12);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#9A5B13';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, runnerX, pillY + pillH / 2 + 0.5);
          ctx.restore();
        }
      }

      // Phase 14: Wooden 100m Advance Approach Signpost on Horizon
      const upcomingCpForSign = getNextCheckpoint(currentDistanceMeters, 10.5);
      if (upcomingCpForSign && upcomingCpForSign.metersRemaining >= 1 && upcomingCpForSign.metersRemaining <= 120) {
        drawCheckpointApproachSignpost(
          ctx,
          upcomingCpForSign.checkpoint,
          upcomingCpForSign.metersRemaining,
          width,
          height,
          roadRightY,
          windTime,
          theme
        );
      }

      // Continue animation loop
      animationFrameId = requestAnimationFrame(render);
    };

    animationFrameId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animationFrameId);
      tintedAssetCache.clear();
      window.removeEventListener('resize', handleResize);
      resizeObserver?.disconnect();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  // Treadmill Controls Handlers
  const handleAdjustSpeed = (delta: number) => {
    lastActionTimeRef.current = Date.now();
    if (soundEnabled) audioCoach.playButtonTapSound();
    const base = targetSpeed > 0.5 ? targetSpeed : (metrics.speedKmh > 0.5 ? metrics.speedKmh : 3.0);
    const newSpeed = Math.min(16.0, Math.max(1.0, Math.round((base + delta) * 10) / 10));
    setTargetSpeed(newSpeed);
    onSetSpeed(newSpeed);
  };

  const handleDirectSpeed = (spd: number) => {
    lastActionTimeRef.current = Date.now();
    if (soundEnabled) audioCoach.playButtonTapSound();
    setTargetSpeed(spd);
    onSetSpeed(spd);
  };

  const handleAdjustIncline = (delta: number) => {
    lastActionTimeRef.current = Date.now();
    if (soundEnabled) audioCoach.playButtonTapSound();
    const newIncline = Math.min(20, Math.max(0, Math.round(targetIncline + delta)));
    setTargetIncline(newIncline);
    onSetIncline(newIncline);
  };

  const handleDirectIncline = (inc: number) => {
    lastActionTimeRef.current = Date.now();
    if (soundEnabled) audioCoach.playButtonTapSound();
    const clamped = Math.min(20, Math.max(0, Math.round(inc)));
    setTargetIncline(clamped);
    onSetIncline(clamped);
  };

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const toggleTopMenu = (menu: TopPopoverId) => {
    setActiveTopMenu((prev) => (prev === menu ? null : menu));
  };

  const handleToggleZenMode = () => {
    if (soundEnabled) audioCoach.playButtonTapSound();
    setActiveTopMenu(null);
    setZenMode((prev) => !prev);
  };

  const handleSelectScenicProfile = (profile: UserProfile) => {
    if (soundEnabled) audioCoach.playButtonTapSound();
    setActiveTopMenu(null);
    if (profile.id === activeProfile.id || !onSelectProfile) return;

    onSelectProfile(profile.id);
    if (metrics.speedKmh <= 0.1) {
      setTargetSpeed(profile.defaultStartSpeed ?? 3.0);
    }

    enqueueBanner({
      id: `info_profile_${profile.id}`,
      kind: 'info',
      priority: 4,
      emoji: profile.avatar || '🏃',
      title: `สลับคนวิ่งเป็น ${profile.name} (${profile.weightKg}kg)`,
      durationMs: 3000,
    });
  };

  const handleOpenProfileManagerFromScenic = () => {
    if (soundEnabled) audioCoach.playButtonTapSound();
    setActiveTopMenu(null);
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
    onOpenProfileManager?.();
  };

  const runnerProfiles = profiles.length > 0 ? profiles : [activeProfile];
  const favoriteSpeeds =
    activeProfile?.favoriteSpeeds && activeProfile.favoriteSpeeds.length > 0
      ? activeProfile.favoriteSpeeds
      : [3.0, 4.5, 6.0, 8.0];
  const favoriteInclines =
    activeProfile?.favoriteInclines && activeProfile.favoriteInclines.length > 0
      ? activeProfile.favoriteInclines
      : [0, 2, 4, 6];
  const isActiveSessionMidRun = metrics.distanceMeters >= 30 || metrics.elapsedSeconds >= 15;
  const activeThemeOpt = THEME_OPTIONS.find((t) => t.id === theme) || THEME_OPTIONS[0];
  const activeWeatherOpt = WEATHER_OPTIONS.find((w) => w.id === weather) || WEATHER_OPTIONS[0];
  const activeCompanionOpt = COMPANION_OPTIONS.find((c) => c.id === companion) || COMPANION_OPTIONS[0];

  const isRunning = metrics.speedKmh > 0.1;
  const effectiveSpeedKmh = metrics.speedKmh > 0.1 ? metrics.speedKmh : simulatedSpeed;
  const isDemoOrPreview = simulatedSpeed > 0 || previewStageId !== null;
  const displayDistanceMeters = (metrics.distanceMeters <= 0 && isDemoOrPreview && demoDistanceMeters !== null)
    ? demoDistanceMeters
    : metrics.distanceMeters;
  const isDemoSpeedActive = metrics.speedKmh <= 0.1 && simulatedSpeed > 0;
  const isDemoDistActive = metrics.distanceMeters <= 0 && isDemoOrPreview && demoDistanceMeters !== null;
  const distanceKm = (displayDistanceMeters / 1000).toFixed(2);
  const displayEstimatedSteps = isDemoDistActive
    ? Math.round(
        calculateStepsForDistance(
          displayDistanceMeters,
          effectiveSpeedKmh || 4.0,
          metrics.inclineLevel,
          activeProfile.heightCm,
          activeProfile.gender
        )
      )
    : Math.round(metrics.estimatedSteps);
  const durationStr = formatDuration(metrics.elapsedSeconds);
  const caloriesStr = Math.round(metrics.caloriesBurned).toString();
  const paceStr = formatPace(effectiveSpeedKmh);
  const currentTimeStr = currentTime.toLocaleTimeString('th-TH', { 
    hour: '2-digit', 
    minute: '2-digit', 
    hour12: false 
  });

  // Target distance from Goal or default 5.0 km (Phase 1)
  const targetKm = (goal?.type === 'distance' && goal.target > 0)
    ? goal.target
    : (goal?.type === 'time' && goal.target > 0)
    ? Math.max(1, Math.round((goal.target / 60) * (effectiveSpeedKmh > 0 ? effectiveSpeedKmh : 5.0) * 10) / 10)
    : 5.0;

  const currentKm = displayDistanceMeters / 1000;
  const currentScenicStageId = previewStageId ?? getStageForDistance(displayDistanceMeters);
  const routeTrackMaxKm = Math.max(
    targetKm,
    currentScenicStageId === 'tokyo' || currentKm > 7.5
      ? 10.0
      : currentScenicStageId === 'hokkaido' || currentKm > 5.0
        ? 7.5
        : targetKm
  );
  const progressPercent = Math.min(100, Math.max(0, (currentKm / routeTrackMaxKm) * 100));
  const remainingKm = Math.max(0, targetKm - currentKm);
  const remainingKmStr = remainingKm > 0 ? remainingKm.toFixed(2) : '0.00';
  const targetKmLabel = goal?.title || `เป้าหมาย ${targetKm.toFixed(1)} km`;
  const nextClimb = TERRAIN_PROFILE.find((seg) => seg.atDistanceM > displayDistanceMeters) || null;
  const metersToNextClimb = nextClimb
    ? Math.max(0, Math.round(nextClimb.atDistanceM - displayDistanceMeters))
    : null;
  const nextCheckpointInfo = getNextCheckpoint(displayDistanceMeters, Math.max(routeTrackMaxKm, 10));

  // Companion emoji helper
  const companionEmoji = companion === 'shiba' ? '🐕' : companion === 'cat' ? '🐱' : companion === 'bunny' ? '🐰' : null;

  // Phase 12 & 13: 12 Authentic Checkpoints aligned with the 4 Scenic Cities (3 per city) + Finish Flag
  const activeStageCheckpoints = getCheckpointsForTargetKm(routeTrackMaxKm);
  const landmarkPins = [
    ...activeStageCheckpoints.map((cp) => ({
      id: cp.id,
      km: cp.km,
      label: cp.label,
      icon: cp.icon,
      stageAccent: cp.stageAccent,
      treatEmoji: cp.aidStationTreat.emoji,
      treatName: cp.aidStationTreat.name,
      microStory: cp.microStory,
      checkpoint: cp as ScenicCheckpoint | null,
    })),
    {
      id: 'cp_finish_flag',
      km: routeTrackMaxKm,
      label: 'เส้นชัยเป้าหมาย',
      icon: '🏁',
      stageAccent: '#3B664E',
      treatEmoji: '🏆',
      treatName: 'เหรียญรางวัลผู้พิชิต',
      microStory: 'เข้าสู่เส้นชัยเป้าหมายของการวิ่งวันนี้!',
      checkpoint: (activeStageCheckpoints[activeStageCheckpoints.length - 1] ?? SCENIC_CHECKPOINTS[0]) as ScenicCheckpoint | null,
    },
  ].filter((p, idx, arr) => p.km <= routeTrackMaxKm && (idx === arr.length - 1 || p.km < routeTrackMaxKm));

  return (
    <div 
      ref={containerRef}
      className="fixed inset-0 z-50 bg-[#FAF7F2] text-[#2C2621] flex flex-col overflow-hidden select-none"
    >
      {/* FULLSCREEN CANVAS VIEW */}
      <canvas 
        ref={canvasRef} 
        className="absolute inset-0 w-full h-full block"
      />

      {/* SHUTTER FLASH OVERLAY (Scenic Postcard) */}
      {showShutterFlash && (
        <div className="absolute inset-0 bg-white pointer-events-none z-50 animate-out fade-out duration-300" />
      )}

      {/* SHARED CLICK-AWAY BACKDROP FOR TOP BAR POPOVERS */}
      {activeTopMenu && (
        <div
          className="fixed inset-0 z-[25]"
          onClick={() => setActiveTopMenu(null)}
        />
      )}

      {/* TOP FLOATING CONTROL BAR (Responsive for iPad Split View & Mobile) */}
      <div className={`relative shrink-0 ${activeTopMenu ? 'z-30' : 'z-20'} px-2 py-2 sm:px-4 sm:py-2.5 flex flex-wrap items-center justify-between gap-2 transition-all duration-300 ${
        zenMode ? 'opacity-0 -translate-y-4 pointer-events-none' : 'opacity-100 translate-y-0'
      }`}>
        {/* Left: Active Runner Switcher, Stage Picker & Consolidated Scene Settings */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Active Runner / Login Switcher Pill & Popover (Phase 2) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => toggleTopMenu('profile')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-2xl border backdrop-blur-md shadow-cozy-sm text-xs font-bold cursor-pointer transition-all hover:scale-102 active:scale-98 ${
                activeTopMenu === 'profile'
                  ? 'bg-[#3B664E] text-white border-[#3B664E]'
                  : 'bg-white/95 text-[#2C2621] border-[#CDE0D3] hover:border-[#52796F]'
              }`}
              title={`กำลังวิ่งในชื่อ: ${activeProfile.name} (${activeProfile.weightKg}kg) • แตะเพื่อสลับคนวิ่งหรือจัดการโปรไฟล์`}
            >
              <span className="text-sm leading-none">{activeProfile.avatar || '🏃‍♀️'}</span>
              <span className="font-black truncate max-w-[85px] sm:max-w-[130px]">{activeProfile.name}</span>
              <span className={`font-mono text-[10px] px-1.5 py-0.5 rounded-full hidden sm:inline ${
                activeTopMenu === 'profile' ? 'bg-white/20 text-white' : 'bg-[#EAF2EC] text-[#3B664E]'
              }`}>
                {activeProfile.weightKg}kg
              </span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-150 ${activeTopMenu === 'profile' ? 'rotate-180' : ''}`} />
            </button>

            {activeTopMenu === 'profile' && (
              <div className="absolute left-0 top-full mt-2 w-72 sm:w-80 p-3.5 rounded-3xl bg-white/95 backdrop-blur-xl border border-[#EDE6DC] shadow-cozy-lg z-50 animate-in fade-in zoom-in-95 duration-150 space-y-3 text-[#2C2621]">
                <div className="flex items-center justify-between pb-2 border-b border-[#F0EAE1]">
                  <div className="flex items-center gap-1.5 text-xs font-black text-[#3B664E]">
                    <Users className="w-3.5 h-3.5 text-[#52796F]" />
                    <span>ผู้ใช้งาน / สลับคนวิ่ง ({runnerProfiles.length})</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTopMenu(null)}
                    className="text-[#8C827A] hover:text-[#2C2621] text-xs font-bold cursor-pointer px-1"
                  >
                    ✕
                  </button>
                </div>

                {isActiveSessionMidRun && (
                  <div className="p-2.5 rounded-2xl bg-[#FEF9E7] border border-[#F9E79F] text-[10px] leading-relaxed text-[#7D6608] font-medium">
                    ⚠️ กำลังวิ่งอยู่แล้ว ({distanceKm} km) — หากสลับคนวิ่งตอนนี้ รอบนี้จะถูกบันทึกในชื่อคนใหม่ และปรับน้ำหนักคำนวณแคลอรี่ต่อจากนี้
                  </div>
                )}

                <div className="space-y-1.5 max-h-60 overflow-y-auto pr-0.5">
                  {runnerProfiles.map((p) => {
                    const isSelected = p.id === activeProfile.id;
                    const pStart = p.defaultStartSpeed ?? 3.0;
                    const pFavs = p.favoriteSpeeds && p.favoriteSpeeds.length > 0 ? p.favoriteSpeeds : [3.0, 4.5, 6.0, 8.0];
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleSelectScenicProfile(p)}
                        className={`w-full p-2.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                          isSelected
                            ? 'bg-[#EAF2EC]/80 border-[#52796F] ring-1 ring-[#52796F] shadow-cozy-sm'
                            : 'bg-[#FAF7F2]/80 border-[#EDE6DC] hover:bg-white hover:border-[#CDE0D3]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-lg shrink-0 border ${
                            isSelected ? 'bg-white border-[#52796F]' : 'bg-white border-[#EDE6DC]'
                          }`}>
                            {p.avatar || '🏃‍♀️'}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-black text-[#2C2621] truncate">{p.name}</span>
                              {isSelected && (
                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[#3B664E] text-white shrink-0">
                                  กำลังวิ่ง
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-[#7A6E65] font-mono mt-0.5 truncate">
                              {p.weightKg}kg • เริ่ม {pStart.toFixed(1)} • ⭐ {pFavs.slice(0, 3).map((s) => s.toFixed(1)).join('/')}
                            </div>
                          </div>
                        </div>
                        {isSelected && <Check className="w-4 h-4 text-[#3B664E] shrink-0" />}
                      </button>
                    );
                  })}
                </div>

                {onOpenProfileManager && (
                  <button
                    type="button"
                    onClick={handleOpenProfileManagerFromScenic}
                    className="w-full py-2 px-3 rounded-2xl bg-[#FAF7F2] hover:bg-[#EAF2EC] text-[#3B664E] border border-dashed border-[#A8CCA8] text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer active:scale-98"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>จัดการโปรไฟล์ / + เพิ่มคนวิ่งใหม่</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Active Stage Indicator Badge & Stage Jump Popover */}
          <div className="relative">
            {(() => {
              const activeStageId = getStageForDistance(displayDistanceMeters);
              const activeStage = SCENIC_STAGES[activeStageId];
              const isStageMenuOpen = activeTopMenu === 'stage';
              return (
                <button
                  type="button"
                  onClick={() => toggleTopMenu('stage')}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-2xl border backdrop-blur-md shadow-cozy-sm text-xs font-semibold cursor-pointer transition-all hover:scale-102 active:scale-98 ${
                    isStageMenuOpen
                      ? 'bg-[#2C2621] text-white border-[#2C2621]'
                      : 'bg-white/95 text-[#2C2621] border-[#EDE6DC] hover:border-[#D4AF37]'
                  }`}
                  title="คลิกเพื่อเลือกเมือง / ทดสอบด่านและจำลองการวิ่ง"
                >
                  <div className="w-6 h-6 rounded-full border border-[#E2D9CC] bg-[#FAF7F2] flex items-center justify-center shrink-0 p-0.5 shadow-sm">
                    <img src={activeStage.stampSrc} alt={activeStage.name} className="w-full h-full object-contain" />
                  </div>
                  <div className="flex items-center gap-1.5 text-left">
                    <span className="font-black truncate max-w-[110px] sm:max-w-none">{activeStage.name}</span>
                    <span className={`font-mono text-[10px] px-1.5 py-0.5 rounded-full ${isStageMenuOpen ? 'bg-white/20 text-white' : 'bg-[#F3EFE6] text-[#7A6E65]'}`}>
                      {activeStage.rangeKm}
                    </span>
                  </div>
                </button>
              );
            })()}

            {/* Stage Selector & Simulator Popover Menu */}
            {activeTopMenu === 'stage' && (
              <div className="absolute left-0 top-full mt-2 w-80 sm:w-96 p-4 rounded-3xl bg-white/95 backdrop-blur-xl border border-[#EDE6DC] shadow-cozy-lg z-50 animate-in fade-in zoom-in-95 duration-150 space-y-3.5 text-[#2C2621]">
                {/* Header */}
                <div className="flex items-center justify-between pb-2 border-b border-[#F0EAE1]">
                  <div className="flex items-center gap-1.5 text-xs font-black text-[#C44536]">
                    <span>🎌</span>
                    <span>เลือกดูเมือง & ทดสอบด่าน (Stage Preview)</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTopMenu(null)}
                    className="text-[#8C827A] hover:text-[#2C2621] text-xs font-bold cursor-pointer px-1"
                  >
                    ✕
                  </button>
                </div>

                {/* 4 Stage Quick-Jump Cards */}
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(SCENIC_STAGES) as StageId[]).map((sId) => {
                    const stg = SCENIC_STAGES[sId];
                    const isSelected = getStageForDistance(displayDistanceMeters) === sId;
                    return (
                      <button
                        type="button"
                        key={sId}
                        onClick={() => handleJumpToStage(sId)}
                        className={`p-2.5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                          isSelected
                            ? 'bg-[#FAF7F2] border-[#C44536] shadow-cozy-sm ring-1 ring-[#C44536]'
                            : 'bg-white/80 border-[#E8E1D5] hover:bg-[#FAF7F2] hover:border-[#D4AF37]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 mb-1.5">
                          <div className="w-8 h-8 rounded-full bg-[#FAF7F2] border border-[#E2D9CC] p-0.5 flex items-center justify-center shrink-0 shadow-sm">
                            <img src={stg.stampSrc} alt={stg.name} className="w-full h-full object-contain" />
                          </div>
                          <span className="text-[10px] font-mono font-bold text-[#8C827A] bg-[#F4EEE4] px-1.5 py-0.5 rounded-full">
                            {stg.rangeKm.split(' ')[0]}
                          </span>
                        </div>
                        <div>
                          <div className="text-xs font-black text-[#2C2621] line-clamp-1">{stg.name}</div>
                          <div className="text-[10px] text-[#8C827A] line-clamp-1">{stg.tag}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Phase 12 & 13: 3 Clickable Checkpoints & Aid Stations of the Active Stage */}
                <div className="pt-2 border-t border-[#F0EAE1] space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-bold text-[#5A5047]">
                    <span>📍 จุดเช็คพอยต์ & ของว่าง ({SCENIC_STAGES[currentScenicStageId].name.split(' ')[0]})</span>
                    <span className="text-[10px] font-bold text-[#52796F]">แตะเพื่อดูโพลารอยด์</span>
                  </div>
                  <div className="space-y-1.5">
                    {getCheckpointsByStage(currentScenicStageId).map((cp) => {
                      const isPassed = displayDistanceMeters >= cp.distanceMeters;
                      return (
                        <button
                          type="button"
                          key={cp.id}
                          onClick={() => {
                            if (soundEnabled) audioCoach.playButtonTapSound();
                            setActiveTopMenu(null);
                            setSelectedCheckpointModal(cp);
                          }}
                          className={`w-full text-left flex items-center gap-2.5 p-2 rounded-2xl border transition-all cursor-pointer active:scale-[0.98] ${
                            isPassed
                              ? 'bg-[#EAF4F1]/90 border-[#B8D8D0] hover:border-[#52796F]'
                              : 'bg-[#FAF7F2] border-[#EDE6DC] hover:bg-white hover:border-[#D4AF37]'
                          }`}
                        >
                          <div className="w-10 h-10 rounded-xl bg-white border border-[#E5DDD0] p-1 flex items-center justify-center shrink-0 overflow-hidden shadow-xs">
                            <img
                              src={cp.imageSrc}
                              alt={cp.label}
                              className="w-full h-full object-contain"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[11px] font-black text-[#2C2621] truncate">
                                {cp.icon} {cp.label}
                              </span>
                              <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-full bg-white border border-[#E5DDD0] text-[#52796F] shrink-0">
                                {cp.km.toFixed(1)} km
                              </span>
                            </div>
                            <div className="text-[10px] text-[#7A6E65] truncate mt-0.5">
                              {cp.aidStationTreat.emoji} {cp.aidStationTreat.name} •{' '}
                              <span className="text-[#3B664E] font-semibold">
                                {cp.aidStationTreat.energyBoostLabel}
                              </span>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Simulated Walking & Jogging Toggle */}
                <div className="pt-2 border-t border-[#F0EAE1] space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#443830] flex items-center gap-1">
                      <span>🏃</span>
                      <span>จำลองการวิ่ง (Demo Walking):</span>
                    </span>
                    <span className="font-mono text-xs font-black text-[#3B664E]">
                      {simulatedSpeed > 0 ? `${simulatedSpeed.toFixed(1)} km/h` : 'ปิดอยู่'}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { label: 'หยุดนิ่ง', spd: 0 },
                      { label: 'เดิน 4 km/h', spd: 4.0 },
                      { label: 'วิ่ง 7 km/h', spd: 7.0 },
                    ].map((btn) => (
                      <button
                        type="button"
                        key={btn.spd}
                        onClick={() => setSimulatedSpeed(btn.spd)}
                        className={`py-1.5 px-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                          simulatedSpeed === btn.spd
                            ? 'bg-[#3B664E] text-white shadow-cozy-sm'
                            : 'bg-[#F4EEE4] text-[#7A6E65] hover:bg-[#EAE3D9]'
                        }`}
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>

                  {/* Reset to Treadmill Real Distance */}
                  {(previewStageId || simulatedSpeed > 0 || demoDistanceMeters !== null) && (
                    <button
                      type="button"
                      onClick={handleResetToRealTreadmill}
                      className="w-full mt-1 py-1.5 rounded-xl bg-white border border-[#E0D8CB] hover:bg-[#FAF7F2] text-[11px] font-bold text-[#8C827A] hover:text-[#2C2621] transition-all cursor-pointer text-center"
                    >
                      ↺ กลับสู่ระยะทางจริงบนลู่วิ่ง
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Consolidated Scene, Atmosphere & Running Aids Popover (Phase 3) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => toggleTopMenu('scene')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-2xl border backdrop-blur-md shadow-cozy-sm text-xs font-bold cursor-pointer transition-all hover:scale-102 active:scale-98 ${
                activeTopMenu === 'scene'
                  ? 'bg-[#52796F] text-white border-[#52796F]'
                  : 'bg-white/90 text-[#2C2621] border-[#EDE6DC] hover:border-[#52796F]'
              }`}
              title={`ฉาก: ${activeThemeOpt.label} • อากาศ: ${activeWeatherOpt.label} • เพื่อนร่วมทาง: ${activeCompanionOpt.label} • แตะเพื่อปรับบรรยากาศและตั้งค่า`}
            >
              <span className="flex items-center gap-1 text-xs leading-none">
                <span>{activeThemeOpt.emoji}</span>
                <span>{activeWeatherOpt.emoji}</span>
                <span>{activeCompanionOpt.emoji}</span>
              </span>
              <span className="hidden sm:inline font-bold">ฉาก & ตั้งค่า</span>
              {autoInclineEnabled && (
                <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-extrabold ${
                  activeTopMenu === 'scene' ? 'bg-white/20 text-white' : 'bg-[#EBF5FB] text-[#2980B9]'
                }`}>
                  ⛰️
                </span>
              )}
              {targetFps === 30 && (
                <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-mono font-bold ${
                  activeTopMenu === 'scene' ? 'bg-white/20 text-white' : 'bg-[#FEF9E7] text-[#B7950B]'
                }`}>
                  30fps
                </span>
              )}
              <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-150 ${activeTopMenu === 'scene' ? 'rotate-180' : ''}`} />
            </button>

            {activeTopMenu === 'scene' && (
              <div className="absolute left-0 top-full mt-2 w-80 sm:w-96 max-h-[75vh] overflow-y-auto p-3.5 sm:p-4 rounded-3xl bg-white/95 backdrop-blur-xl border border-[#EDE6DC] shadow-cozy-lg z-50 animate-in fade-in zoom-in-95 duration-150 space-y-3.5 text-[#2C2621]">
                <div className="flex items-center justify-between pb-2 border-b border-[#F0EAE1]">
                  <div className="flex items-center gap-1.5 text-xs font-black text-[#3B664E]">
                    <span>🎨</span>
                    <span>ตั้งค่าฉาก บรรยากาศ & ระบบช่วยวิ่ง</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTopMenu(null)}
                    className="text-[#8C827A] hover:text-[#2C2621] text-xs font-bold cursor-pointer px-1"
                  >
                    ✕
                  </button>
                </div>

                {/* Section 1: Theme & Real-World Clock */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-bold text-[#7A6E65]">
                    <span>ช่วงเวลาและสีท้องฟ้า</span>
                    <span className="font-mono text-[10px] text-[#52796F]">
                      {isAutoTheme ? `ซิงค์เวลาจริง (${currentTimeStr})` : `เลือกเอง: ${activeThemeOpt.label}`}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleEnableAutoTheme}
                    className={`w-full px-3 py-2 rounded-2xl text-xs transition-all cursor-pointer flex items-center justify-between border ${
                      isAutoTheme
                        ? 'bg-[#52796F] text-white border-[#52796F] font-bold shadow-cozy-sm'
                        : 'bg-[#FAF7F2] text-[#5A5047] border-[#EDE6DC] hover:bg-white'
                    }`}
                  >
                    <span className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      <span>อัตโนมัติตามเวลาจริง ({currentTimeStr} น.)</span>
                    </span>
                    <span className={`text-[10px] ${isAutoTheme ? 'text-white/90' : 'text-[#8C827A]'}`}>
                      {getTimePeriodLabel(currentTime)}
                    </span>
                  </button>

                  <div className="grid grid-cols-2 gap-1.5">
                    {THEME_OPTIONS.map((opt) => {
                      const isManualActive = !isAutoTheme && theme === opt.id;
                      const isAutoCurrent = isAutoTheme && theme === opt.id;
                      return (
                        <button
                          type="button"
                          key={opt.id}
                          onClick={() => handleSelectTheme(opt.id)}
                          title={opt.title}
                          className={`px-2.5 py-2 rounded-2xl text-xs transition-all cursor-pointer flex items-center justify-between border ${
                            isManualActive
                              ? 'bg-[#52796F] text-white border-[#52796F] font-bold shadow-cozy-sm'
                              : isAutoCurrent
                              ? 'bg-[#EAF2EC] text-[#3B664E] border-[#CDE0D3] font-semibold'
                              : 'bg-[#FAF7F2] text-[#5A5047] border-[#EDE6DC] hover:bg-white'
                          }`}
                        >
                          <span className="flex items-center gap-1.5">
                            <span>{opt.emoji}</span>
                            <span>{opt.label}</span>
                          </span>
                          <span className={`text-[9px] font-mono ${isManualActive ? 'text-white/80' : 'text-[#8C827A]'}`}>
                            {opt.timeRange}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Section 2: Weather */}
                <div className="space-y-1.5 pt-2 border-t border-[#F0EAE1]">
                  <div className="text-[11px] font-bold text-[#7A6E65]">สภาพอากาศ (Weather)</div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {WEATHER_OPTIONS.map((opt) => {
                      const isActive = weather === opt.id;
                      return (
                        <button
                          type="button"
                          key={opt.id}
                          onClick={() => handleSelectWeather(opt.id)}
                          title={opt.title}
                          className={`py-2 px-1 rounded-2xl border text-[11px] transition-all cursor-pointer flex flex-col items-center gap-0.5 ${
                            isActive
                              ? `${opt.activeClass} font-bold shadow-cozy-sm`
                              : 'bg-[#FAF7F2] text-[#5A5047] border-[#EDE6DC] hover:bg-white'
                          }`}
                        >
                          <span className="text-sm leading-none">{opt.emoji}</span>
                          <span className="truncate max-w-full">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Section 3: Companion */}
                <div className="space-y-1.5 pt-2 border-t border-[#F0EAE1]">
                  <div className="text-[11px] font-bold text-[#7A6E65]">เพื่อนร่วมทาง (Companion)</div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {COMPANION_OPTIONS.map((opt) => {
                      const isActive = companion === opt.id;
                      return (
                        <button
                          type="button"
                          key={opt.id}
                          onClick={() => setCompanion(opt.id)}
                          title={opt.title}
                          className={`py-2 px-1 rounded-2xl border text-[11px] transition-all cursor-pointer flex flex-col items-center gap-0.5 ${
                            isActive
                              ? `${opt.activeClass} font-bold shadow-cozy-sm`
                              : 'bg-[#FAF7F2] text-[#5A5047] border-[#EDE6DC] hover:bg-white'
                          }`}
                        >
                          <span className="text-sm leading-none">{opt.emoji}</span>
                          <span className="truncate max-w-full">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Section 4: Treadmill & Performance Aids */}
                <div className="space-y-2 pt-2 border-t border-[#F0EAE1]">
                  <div className="text-[11px] font-bold text-[#7A6E65]">ระบบช่วยวิ่ง & ประสิทธิภาพ</div>

                  {/* Auto-Incline Row */}
                  <div className="flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-[#FAF7F2] border border-[#EDE6DC]">
                    <div>
                      <div className="text-xs font-bold text-[#2C2621] flex items-center gap-1">
                        <span>⛰️</span>
                        <span>ไต่เขาตามวิว (Auto-Incline)</span>
                      </div>
                      <div className="text-[10px] text-[#8C827A]">
                        ปรับความชันอัตโนมัติตามเนิน + เตือนล่วงหน้า 5 วิ
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleToggleAutoIncline}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer shrink-0 ${
                        autoInclineEnabled
                          ? 'bg-[#2980B9] text-white shadow-cozy-sm'
                          : 'bg-white text-[#7A6E65] border border-[#E0D8CB] hover:bg-[#F3EFE6]'
                      }`}
                    >
                      {autoInclineEnabled ? 'เปิดอยู่' : 'ปิด'}
                    </button>
                  </div>

                  {/* FPS Battery Saver Row */}
                  <div className="flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-[#FAF7F2] border border-[#EDE6DC]">
                    <div>
                      <div className="text-xs font-bold text-[#2C2621] flex items-center gap-1">
                        <span>{targetFps === 30 ? '🔋' : '⚡'}</span>
                        <span>เฟรมเรตแอนิเมชัน ({targetFps} FPS)</span>
                      </div>
                      <div className="text-[10px] text-[#8C827A]">
                        {targetFps === 30 ? 'ประหยัดแบตและลดความร้อนเครื่อง' : 'ภาพเคลื่อนไหวลื่นไหลสูงสุด'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleToggleFps}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-mono font-bold transition-all cursor-pointer shrink-0 ${
                        targetFps === 30
                          ? 'bg-[#F5BA42] text-[#2C2621] shadow-cozy-sm'
                          : 'bg-[#52796F] text-white shadow-cozy-sm'
                      }`}
                    >
                      {targetFps}fps
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Essential Quick Actions (Connection / Zen / Sound / Goshuin / Postcard / HUD / Fullscreen / Close) */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {/* Connection / Standalone Manual Status Pill */}
          <div 
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-white/90 backdrop-blur-md border border-[#EDE6DC] text-xs font-semibold shadow-cozy-sm select-none"
            title={deviceName && !deviceName.includes('Simulation') && !deviceName.includes('Manual') && !deviceName.includes('Virtual')
              ? `เชื่อมต่อกับ ${deviceName}`
              : 'โหมดวิ่งอิสระ (Manual Jog): ไม่ต้องเชื่อมบลูทูธ สามารถปรับความเร็วบนจอและเริ่มวิ่งได้ทันที'}
          >
            {deviceName && !deviceName.includes('Simulation') && !deviceName.includes('Manual') && !deviceName.includes('Virtual') ? (
              <>
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-[#3B664E] font-bold truncate max-w-[100px] sm:max-w-[150px]">
                  {deviceName}
                </span>
              </>
            ) : (
              <>
                <span className="text-xs">📱</span>
                <span className="text-[#7A6E65] font-bold hidden sm:inline">โหมดวิ่งอิสระ</span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-md bg-[#FAF7F2] text-[#8C827A] border border-[#EBE3D7]">Manual</span>
              </>
            )}
          </div>

          {/* Zen Minimal Mode Toggle */}
          <button
            type="button"
            onClick={handleToggleZenMode}
            className={`px-3 py-1.5 rounded-2xl text-xs font-semibold flex items-center gap-1.5 backdrop-blur-md border transition-all cursor-pointer shadow-cozy-sm active:scale-95 ${
              zenMode
                ? 'bg-[#52796F] text-white border-[#52796F]'
                : 'bg-white/85 text-[#5A5047] border-[#EDE6DC] hover:bg-white'
            }`}
            title={zenMode ? 'แสดงข้อมูลทั้งหมด' : 'ซ่อนแผงควบคุม เปิดโหมดเซ็นดูวิวเต็มตา'}
          >
            {zenMode ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span className="hidden md:inline">{zenMode ? 'แสดง HUD' : 'โหมดเซ็น'}</span>
          </button>

          {/* Sound Controls & Flow State Audio Menu (Phase 3) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => toggleTopMenu('sound')}
              className={`px-3 py-1.5 rounded-2xl text-xs font-semibold flex items-center gap-1.5 backdrop-blur-md border transition-all cursor-pointer shadow-cozy-sm ${
                ambientSoundEnabled || soundEnabled
                  ? 'bg-white/90 text-[#3B664E] border-[#CDE0D3] hover:bg-white'
                  : 'bg-white/80 text-[#8C827A] border-[#EDE6DC] hover:bg-white'
              }`}
              title="ตั้งค่าเสียงเอฟเฟกต์ & เสียงบรรยากาศธรรมชาติ (Soundscape)"
            >
              {ambientSoundEnabled ? (
                <Volume2 className="w-3.5 h-3.5 text-[#52796F]" />
              ) : soundEnabled ? (
                <Volume2 className="w-3.5 h-3.5 text-[#8C827A]" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-[#A89F91]" />
              )}
              <span className="hidden sm:inline">
                {ambientSoundEnabled ? 'เสียงธรรมชาติ' : soundEnabled ? 'เสียงก้าวเท้า' : 'ปิดเสียง'}
              </span>
              {ambientSoundEnabled && (
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-md bg-[#EAF2EC] text-[#3B664E] flex items-center gap-0.5">
                  {ambientDucked && <span>🎧</span>}
                  <span>{Math.round(ambientVolume * 100)}%</span>
                </span>
              )}
            </button>

            {/* Frosted Cozy Sound Popover Menu */}
            {activeTopMenu === 'sound' && (
              <div className="absolute right-0 top-full mt-2 w-72 p-3.5 rounded-3xl bg-white/95 backdrop-blur-lg border border-[#EDE6DC] shadow-cozy-lg z-50 animate-in fade-in zoom-in-95 duration-150 space-y-3.5 text-[#2C2621]">
                {/* Header */}
                <div className="flex items-center justify-between pb-2 border-b border-[#F0EAE1]">
                  <div className="flex items-center gap-1.5 text-xs font-black text-[#3B664E]">
                    <Music className="w-3.5 h-3.5 text-[#52796F]" />
                    <span>เสียงและบรรยากาศ (Flow State)</span>
                  </div>
                  <button 
                    type="button"
                    onClick={() => setActiveTopMenu(null)}
                    className="text-[#8C827A] hover:text-[#2C2621] text-xs font-bold cursor-pointer px-1"
                  >
                    ✕
                  </button>
                </div>

                {/* Section 1: Ambient Soundscape */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs font-bold text-[#443830] flex items-center gap-1">
                        <span>🍃</span>
                        <span>เสียงธรรมชาติเบื้องหลัง</span>
                      </div>
                      <div className="text-[10px] text-[#8C827A]">
                        {weather === 'rain'
                          ? '🌧️ ละอองฝนตกปรอยๆ (Cozy Drizzle)'
                          : weather === 'mist'
                          ? '🌫️ สายลมหมอกหุบเขา (Mountain Drone)'
                          : theme === 'sakura'
                          ? '🌸 ลมยอดไม้ + กระดิ่งลมญี่ปุ่น (Fuurin)'
                          : theme === 'countryside'
                          ? '☕ นกยามเช้า + สายน้ำไหลเอื่อย'
                          : theme === 'sunset'
                          ? '🌅 คลื่นซัดหาดทรายยามอัสดง'
                          : '🌙 ลมค่ำคืน + จิ้งหรีด Lo-Fi'}
                      </div>
                    </div>
                    <button
                      onClick={handleToggleAmbient}
                      className={`px-2.5 py-1 rounded-xl text-[11px] font-bold transition-all cursor-pointer ${
                        ambientSoundEnabled
                          ? 'bg-[#52796F] text-white shadow-cozy-sm'
                          : 'bg-[#F3EFE6] text-[#8C827A] hover:bg-[#EAE3D9]'
                      }`}
                    >
                      {ambientSoundEnabled ? 'เปิดอยู่' : 'ปิด'}
                    </button>
                  </div>

                  {/* Volume Steppers */}
                  {ambientSoundEnabled && (
                    <div className="flex items-center gap-1 pt-1">
                      <span className="text-[10px] font-semibold text-[#8C827A] mr-1">ระดับเสียง:</span>
                      {[
                        { label: '30%', val: 0.3 },
                        { label: '60%', val: 0.6 },
                        { label: '90%', val: 0.9 },
                      ].map((lvl) => (
                        <button
                          key={lvl.val}
                          onClick={() => handleSetAmbientVolume(lvl.val)}
                          className={`flex-1 py-1 rounded-xl text-[10px] font-bold transition-all cursor-pointer ${
                            Math.abs(ambientVolume - lvl.val) < 0.15
                              ? 'bg-[#EAF2EC] text-[#3B664E] border border-[#52796F] shadow-cozy-sm'
                              : 'bg-[#FAF7F2] text-[#5A5047] border border-[#EDE6DC] hover:bg-white'
                          }`}
                        >
                          {lvl.label}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* One-Tap Spotify Ducking Toggle */}
                  {ambientSoundEnabled && (
                    <div className="pt-2 mt-1 border-t border-[#F5EFE6] flex items-center justify-between">
                      <div>
                        <div className="text-[11px] font-bold text-[#2C2621] flex items-center gap-1">
                          <span>🎧</span>
                          <span>โหมดเปิดเพลง (Spotify)</span>
                        </div>
                        <div className="text-[9px] text-[#8C827A]">
                          หรี่เสียงธรรมชาติเหลือ 25% ให้เสียงเพลงเด่น
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleToggleAudioDucking}
                        className={`px-2.5 py-1 rounded-xl text-[10px] font-bold transition-all cursor-pointer ${
                          ambientDucked
                            ? 'bg-[#2980B9] text-white shadow-cozy-sm'
                            : 'bg-[#F3EFE6] text-[#8C827A] hover:bg-[#EAE3D9]'
                        }`}
                      >
                        {ambientDucked ? 'หรี่อยู่' : 'ปกติ'}
                      </button>
                    </div>
                  )}
                </div>

                {/* Section 2: SFX & Footsteps */}
                <div className="pt-2 border-t border-[#F0EAE1] flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold text-[#443830] flex items-center gap-1">
                      <span>👟</span>
                      <span>เสียงก้าวเท้า & ชัยชนะ</span>
                    </div>
                    <div className="text-[10px] text-[#8C827A]">
                      เสียงฝีเท้าตามรอบขา และดนตรีเฉลิมฉลอง
                    </div>
                  </div>
                  <button
                    onClick={() => setSoundEnabled(!soundEnabled)}
                    className={`px-2.5 py-1 rounded-xl text-[11px] font-bold transition-all cursor-pointer ${
                      soundEnabled
                        ? 'bg-[#52796F] text-white shadow-cozy-sm'
                        : 'bg-[#F3EFE6] text-[#8C827A] hover:bg-[#EAE3D9]'
                    }`}
                  >
                    {soundEnabled ? 'เปิดอยู่' : 'ปิด'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Goshuincho Stamp Journal Button (Phase 3) */}
          <button
            onClick={() => setShowGoshuinModal(true)}
            className="px-2.5 py-1.5 rounded-2xl bg-white/85 hover:bg-white text-[#B7950B] font-semibold text-xs backdrop-blur-md border border-[#F9E79F] transition-all shadow-cozy-sm flex items-center gap-1.5 cursor-pointer hover:scale-105 active:scale-95"
            title={`คลิกเพื่อเปิดสมุดสะสมตราประทับ (Goshuincho) • สำเร็จแล้ว ${unlockedCount}/${ACHIEVEMENT_CATALOG.length} ตรา`}
          >
            <Trophy className="w-3.5 h-3.5 text-[#F5BA42]" />
            <span className="font-mono text-[11px] font-bold text-[#8D6E63] hidden sm:inline">สมุดตราประทับ</span>
            <span className="font-mono text-[11px] font-black text-[#B7950B]">{unlockedCount}/{ACHIEVEMENT_CATALOG.length}</span>
          </button>

          {/* Postcard Capture Button (Phase 4) */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleCapturePostcard();
            }}
            disabled={isCapturingPostcard}
            className="px-3 py-1.5 rounded-2xl bg-white/85 hover:bg-white text-[#C46849] font-semibold text-xs backdrop-blur-md border border-[#F6D8C6] transition-all cursor-pointer shadow-cozy-sm flex items-center gap-1.5 active:scale-95 disabled:opacity-50"
            title="บันทึกภาพโปสการ์ดความทรงจำ (Scenic Postcard)"
          >
            <Camera className="w-3.5 h-3.5 text-[#C46849]" />
            <span className="hidden sm:inline">ถ่ายโปสการ์ด</span>
          </button>

          {/* Switch to Giant HUD */}
          {onOpenGiantHud && (
            <button
              onClick={() => {
                onClose();
                onOpenGiantHud();
              }}
              className="px-3 py-1.5 rounded-2xl bg-white/85 hover:bg-white text-[#3B664E] font-semibold text-xs backdrop-blur-md border border-[#CDE0D3] transition-all cursor-pointer shadow-cozy-sm flex items-center gap-1.5"
              title="สลับไปหน้าจอวิ่งตัวเลขยักษ์ (Giant HUD)"
            >
              <Tv className="w-3.5 h-3.5 text-[#52796F]" />
              <span className="hidden sm:inline">จอวิ่งยักษ์</span>
            </button>
          )}

          {/* Fullscreen Toggle */}
          <button
            onClick={handleToggleFullscreen}
            className="p-2 rounded-2xl bg-white/85 hover:bg-white text-[#5A5047] backdrop-blur-md border border-[#EDE6DC] transition-all cursor-pointer shadow-cozy-sm"
            title="เต็มจอ"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          {/* Close Scenic View */}
          <button
            onClick={onClose}
            className="p-2 rounded-2xl bg-white/85 hover:bg-[#FDF0F0] text-[#B94A4A] backdrop-blur-md border border-[#F4CECE] transition-all cursor-pointer shadow-cozy-sm"
            title="กลับสู่หน้าแดชบอร์ดหลัก"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* UNIFIED TOP-CENTER BANNER QUEUE (Priority: stage > omiyage > milestone > info, paused during inclineWarning) */}
      {activeBanner && (
        activeBanner.kind === 'stage' ? (
          <div
            className="fixed top-16 sm:top-20 left-1/2 -translate-x-1/2 z-40 pointer-events-auto cursor-pointer animate-in fade-in slide-in-from-top-4 duration-300 max-w-[92vw] sm:max-w-md select-none"
            onClick={() => {
              setShowGoshuinModal(true);
              dismissBanner(activeBanner.id);
            }}
            title="คลิกเพื่อเปิดสมุดสะสมตราประทับ (Goshuincho)"
          >
            <div className="relative flex items-center gap-3.5 px-4 py-3 rounded-3xl bg-[#FAF7F2]/95 backdrop-blur-xl border-2 border-[#D4AF37] shadow-2xl text-[#2C2621] overflow-hidden">
              {activeBanner.accent && (
                <div
                  className="absolute inset-0 opacity-10 pointer-events-none"
                  style={{ backgroundColor: activeBanner.accent }}
                />
              )}
              {activeBanner.stampSrc && (
                <div className="relative shrink-0 w-14 h-14 sm:w-16 sm:h-16 rounded-full border border-[#E2D9CC] bg-[#FAF7F2] flex items-center justify-center shadow-md rotate-[-4deg] p-0.5">
                  <img
                    src={activeBanner.stampSrc}
                    alt={activeBanner.title}
                    className="w-full h-full object-contain filter drop-shadow-sm"
                  />
                  <span className="absolute -bottom-0.5 -right-0.5 text-[8px] font-black px-1 rounded bg-[#C44536] text-white shadow-sm">
                    済
                  </span>
                </div>
              )}
              <div className="flex-1 min-w-0">
                {activeBanner.kicker && (
                  <div className="text-[10px] sm:text-[11px] font-black tracking-wider uppercase text-[#C44536]">
                    {activeBanner.kicker}
                  </div>
                )}
                <h3 className="text-sm sm:text-base font-black text-[#2C2621] truncate">
                  {activeBanner.title}
                </h3>
                {activeBanner.subtitle && (
                  <p className="text-[11px] text-[#7A6E65] line-clamp-2 leading-tight">
                    {activeBanner.subtitle}
                  </p>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div
            onClick={() => {
              if (activeBanner.kind === 'omiyage') {
                setShowGoshuinModal(true);
              } else if (activeBanner.kind === 'checkpoint' && activeBanner.checkpointId) {
                const matchedCp = SCENIC_CHECKPOINTS.find((c) => c.id === activeBanner.checkpointId);
                if (matchedCp) setSelectedCheckpointModal(matchedCp);
              }
              dismissBanner(activeBanner.id);
            }}
            className={`fixed top-16 sm:top-20 left-1/2 -translate-x-1/2 z-40 pointer-events-auto cursor-pointer max-w-[92vw] sm:max-w-md select-none animate-in fade-in zoom-in-95 duration-200 ${
              activeBanner.kind === 'info'
                ? 'px-4 py-2 rounded-2xl bg-[#EAF2EC]/95 backdrop-blur-md border border-[#52796F] shadow-cozy-md text-[#3B664E] text-xs font-bold flex items-center gap-2'
                : activeBanner.kind === 'checkpoint'
                  ? 'px-3.5 py-2.5 sm:px-4 sm:py-3 rounded-3xl bg-[#FAF7F2]/95 backdrop-blur-xl border-2 border-[#52796F] shadow-2xl text-[#2C2621] text-xs sm:text-sm font-bold flex items-center gap-3'
                  : 'px-4 py-2.5 sm:px-5 sm:py-3 rounded-3xl bg-white/95 backdrop-blur-md border-2 border-[#E3B873] shadow-cozy-lg text-[#2C2621] text-xs sm:text-sm font-bold flex items-center gap-3'
            }`}
            title={
              activeBanner.kind === 'checkpoint'
                ? 'แตะเพื่อเปิดการ์ดโพลารอยด์ & รายละเอียดจุดเช็คพอยต์'
                : activeBanner.kind === 'omiyage'
                  ? 'คลิกเพื่อดูสมุดสะสมของที่ระลึก'
                  : 'คลิกเพื่อปิดแจ้งเตือน'
            }
          >
            {activeBanner.kind === 'info' ? (
              <>
                <span className="text-sm">{activeBanner.emoji || '✓'}</span>
                <span className="truncate">{activeBanner.title}</span>
              </>
            ) : activeBanner.kind === 'checkpoint' ? (
              <>
                <div className="w-12 h-12 shrink-0 rounded-2xl bg-white border border-[#D9CEBE] p-1 shadow-sm flex items-center justify-center overflow-hidden">
                  {activeBanner.imageSrc ? (
                    <img
                      src={activeBanner.imageSrc}
                      alt={activeBanner.title}
                      className="w-full h-full object-contain"
                      style={{ imageRendering: 'pixelated' }}
                    />
                  ) : (
                    <span className="text-xl">{activeBanner.emoji || '📍'}</span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  {activeBanner.kicker && (
                    <div className="text-[10px] text-[#3B664E] uppercase tracking-wider font-extrabold flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-[#52796F] shrink-0" />
                      <span className="truncate">{activeBanner.kicker}</span>
                    </div>
                  )}
                  <div className="text-xs sm:text-sm font-black text-[#2C2621] truncate">
                    {activeBanner.title}
                  </div>
                  {activeBanner.subtitle && (
                    <div className="text-[11px] text-[#6E645B] truncate">
                      {activeBanner.subtitle}
                    </div>
                  )}
                </div>
                <span className="px-2 py-1 rounded-xl bg-[#EAF4F1] border border-[#B8D8D0] text-[10px] font-black text-[#2D523E] shrink-0 hidden sm:inline">
                  ดูโพลารอยด์
                </span>
              </>
            ) : (
              <>
                <div className="w-8 h-8 shrink-0 rounded-2xl bg-[#FDF6EA] border border-[#F0DFBE] flex items-center justify-center text-lg">
                  {activeBanner.emoji || (activeBanner.kind === 'omiyage' ? '🎁' : '🎉')}
                </div>
                <div className="min-w-0">
                  {activeBanner.kicker && (
                    <div className="text-[10px] text-[#A66E22] uppercase tracking-wider font-extrabold flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-[#B67A28] shrink-0" />
                      <span className="truncate">{activeBanner.kicker}</span>
                    </div>
                  )}
                  <div className={`text-xs sm:text-sm font-black truncate ${
                    activeBanner.kind === 'milestone' ? 'text-[#3B664E]' : 'text-[#2C2621]'
                  }`}>
                    {activeBanner.title}
                  </div>
                  {activeBanner.subtitle && (
                    <div className="text-[11px] text-[#7A6E65] truncate">
                      {activeBanner.subtitle}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        )
      )}

      {/* CENTER HUD: TELEMETRY PILLS (Hidden cleanly in Zen Mode, Responsive Grid) */}
      <div className={`relative z-10 mx-auto max-w-5xl w-full px-2 sm:px-4 pt-1 sm:pt-2 transition-all duration-300 pointer-events-none ${
        zenMode ? 'opacity-0 -translate-y-3' : 'opacity-100 translate-y-0'
      }`}>
        <div className={`grid grid-cols-2 md:grid-cols-5 gap-2 sm:gap-3 ${zenMode ? 'pointer-events-none' : 'pointer-events-auto'}`}>
          {/* SPEED PILL */}
          <div className="bg-white/85 backdrop-blur-md rounded-2xl p-2.5 sm:p-3 border border-[#EDE6DC] shadow-cozy-sm flex items-center justify-between">
            <div>
              <div className="text-[10px] uppercase font-bold text-[#8C827A] flex items-center gap-1">
                <Gauge className="w-3 h-3 text-[#52796F]" />
                <span>ความเร็ว</span>
                {isDemoSpeedActive && (
                  <span className="px-1 py-0.2 rounded bg-amber-100 text-amber-800 text-[8px] font-black tracking-wider">DEMO</span>
                )}
              </div>
              <div className="text-xl sm:text-2xl font-black text-[#2C2621] digital-number">
                {effectiveSpeedKmh.toFixed(1)} <span className="text-xs font-normal text-[#8C827A]">km/h</span>
              </div>
            </div>
            <div className="text-right text-[11px] text-[#52796F] font-mono">
              {paceStr}
            </div>
          </div>

          {/* INCLINE PILL */}
          <div className="bg-white/85 backdrop-blur-md rounded-2xl p-2.5 sm:p-3 border border-[#EDE6DC] shadow-cozy-sm flex items-center justify-between">
            <div>
              <div className="text-[10px] uppercase font-bold text-[#8C827A] flex items-center gap-1">
                <Mountain className="w-3 h-3 text-[#C46849]" />
                <span>ความชัน</span>
              </div>
              <div className="text-xl sm:text-2xl font-black text-[#2C2621] digital-number">
                {metrics.inclineLevel} <span className="text-xs font-normal text-[#8C827A]">ระดับ</span>
              </div>
            </div>
            <div className="text-right text-[11px] text-[#C46849] font-mono">
              +{(metrics.inclineLevel * 0.8).toFixed(1)}%
            </div>
          </div>

          {/* DISTANCE PILL */}
          <div className="bg-white/85 backdrop-blur-md rounded-2xl p-2.5 sm:p-3 border border-[#EDE6DC] shadow-cozy-sm flex items-center justify-between">
            <div>
              <div className="text-[10px] uppercase font-bold text-[#8C827A] flex items-center gap-1">
                <MapPin className="w-3 h-3 text-[#3B664E]" />
                <span>ระยะทาง</span>
                {isDemoDistActive && (
                  <span className="px-1 py-0.2 rounded bg-amber-100 text-amber-800 text-[8px] font-black tracking-wider">DEMO</span>
                )}
              </div>
              <div className="text-xl sm:text-2xl font-black text-[#2C2621] digital-number">
                {distanceKm} <span className="text-xs font-normal text-[#8C827A]">km</span>
              </div>
            </div>
            <div className="text-right text-[11px] text-[#8C827A] font-mono">
              {Math.round(displayDistanceMeters)}m
            </div>
          </div>

          {/* ESTIMATED STEPS PILL */}
          <div className="bg-white/85 backdrop-blur-md rounded-2xl p-2.5 sm:p-3 border border-[#EDE6DC] shadow-cozy-sm flex items-center justify-between">
            <div>
              <div className="text-[10px] uppercase font-bold text-[#8C827A] flex items-center gap-1">
                <Footprints className="w-3 h-3 text-[#B67A28]" />
                <span>จำนวนก้าว</span>
                {isDemoDistActive && (
                  <span className="px-1 py-0.2 rounded bg-amber-100 text-amber-800 text-[8px] font-black tracking-wider">DEMO</span>
                )}
              </div>
              <div className="text-xl sm:text-2xl font-black text-[#2C2621] digital-number">
                {displayEstimatedSteps.toLocaleString()} <span className="text-xs font-normal text-[#8C827A]">ก้าว</span>
              </div>
            </div>
            <div className="text-right text-[10px] text-[#B67A28] font-mono font-bold">
              Est.
            </div>
          </div>

          {/* TIME & CALORIES PILL */}
          <div className="bg-white/85 backdrop-blur-md rounded-2xl p-2.5 sm:p-3 border border-[#EDE6DC] shadow-cozy-sm flex items-center justify-between">
            <div>
              <div className="text-[10px] uppercase font-bold text-[#8C827A] flex items-center gap-1">
                <Timer className="w-3 h-3 text-[#B67A28]" />
                <span>เวลา</span>
              </div>
              <div className="text-xl sm:text-2xl font-black text-[#2C2621] digital-number">
                {durationStr}
              </div>
            </div>
            <div className="text-right">
              <span className="text-[11px] text-[#B85737] font-bold font-mono flex items-center gap-0.5 justify-end">
                <Flame className="w-3 h-3" />
                <span>{caloriesStr}</span>
              </span>
              <span className="text-[9px] text-[#8C827A]">kcal</span>
            </div>
          </div>
        </div>
      </div>

      {/* MINI JOURNEY PROGRESS BAR CARD (Phase 1) */}
      <div className={`relative z-10 shrink-0 mx-auto max-w-4xl w-full px-4 pt-1.5 transition-all duration-300 pointer-events-none ${
        zenMode ? 'opacity-0 -translate-y-2' : 'opacity-100 translate-y-0'
      }`}>
        <div className={`bg-white/85 backdrop-blur-md rounded-2xl px-3.5 py-2 sm:px-4 sm:py-2.5 border border-[#EDE6DC] shadow-cozy-sm ${zenMode ? 'pointer-events-none' : 'pointer-events-auto'}`}>
          {/* Top Info Row */}
          <div className="flex items-center justify-between text-xs mb-1.5 font-bold text-[#2C2621]">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[#3B664E] text-xs sm:text-sm">🚩</span>
              <span className="text-[11px] sm:text-xs text-[#443830] font-bold">{targetKmLabel}</span>
              {metrics.inclineLevel > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FDF2E9] text-[#C46849] border border-[#F6D8C6] text-[10px] font-extrabold shadow-cozy-sm">
                  <Mountain className="w-2.5 h-2.5 text-[#C46849]" />
                  <span>ชัน +{metrics.inclineLevel} (+{(metrics.inclineLevel * 0.8).toFixed(1)}%)</span>
                </span>
              )}

              {/* Upcoming Terrain Climb Preview Pill (Phase 4) */}
              {nextClimb && metersToNextClimb !== null && (
                <div
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-bold shadow-cozy-sm ${
                    metersToNextClimb <= 150
                      ? 'bg-[#FDF2E9] text-[#B85737] border-[#F4C7AE]'
                      : 'bg-[#F5EFE6] text-[#5A5047] border-[#E3DACD]'
                  }`}
                  title={`เนินถัดไป: ${nextClimb.name} ที่ ${(nextClimb.atDistanceM / 1000).toFixed(1)} km (ปรับชัน +${nextClimb.incline})`}
                >
                  <span>⛰️</span>
                  <span>
                    เนินหน้า {metersToNextClimb >= 1000 ? `${(metersToNextClimb / 1000).toFixed(1)} km` : `${metersToNextClimb} m`}
                  </span>
                  <span className="font-mono font-black">• +{nextClimb.incline}</span>
                </div>
              )}

              {/* Phase 12 & 13: Interactive Next Checkpoint & Aid Station Preview Pill */}
              {nextCheckpointInfo && (
                <button
                  type="button"
                  onClick={() => {
                    if (soundEnabled) audioCoach.playButtonTapSound();
                    setSelectedCheckpointModal(nextCheckpointInfo.checkpoint);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#EAF4F1] hover:bg-[#DCECE6] text-[#2D523E] border border-[#B8D8D0] text-[10px] font-bold shadow-cozy-sm cursor-pointer transition-all active:scale-95"
                  title={`แตะเพื่อเปิดการ์ดโพลารอยด์จุดถัดไป (${nextCheckpointInfo.checkpoint.km.toFixed(1)} km): ${nextCheckpointInfo.checkpoint.label}`}
                >
                  <span>{nextCheckpointInfo.checkpoint.icon}</span>
                  <span className="truncate max-w-[130px] sm:max-w-[180px]">
                    {nextCheckpointInfo.checkpoint.label}
                  </span>
                  <span className="font-mono font-black text-[#3B664E]">
                    • อีก {nextCheckpointInfo.metersRemaining >= 1000
                      ? `${(nextCheckpointInfo.metersRemaining / 1000).toFixed(1)} km`
                      : `${nextCheckpointInfo.metersRemaining} m`}
                  </span>
                </button>
              )}

              {/* Ghost Pacer Toggle & Speed Pill (Phase 4) */}
              <div className="flex items-center gap-1.5 bg-[#FAF7F2] px-2 py-0.5 rounded-full border border-[#EDE6DC] text-[10px]">
                <button
                  onClick={handleTogglePacer}
                  className={`flex items-center gap-1 font-bold cursor-pointer transition-all ${
                    pacerEnabled ? 'text-[#1E6091]' : 'text-[#8C827A] hover:text-[#5A5047]'
                  }`}
                  title={pacerEnabled ? 'คลิกเพื่อปิด Ghost Pacer' : 'คลิกเพื่อเปิดวิ่งแข่งกับ Ghost Pacer'}
                >
                  <Ghost className="w-3 h-3 text-[#5DADE2]" />
                  <span>{pacerEnabled ? `${pacerSpeed.toFixed(1)} km/h` : 'Pacer ปิด'}</span>
                </button>
                {pacerEnabled && (
                  <div className="flex items-center gap-1 ml-1 border-l border-[#EDE6DC] pl-1 font-mono">
                    <button 
                      onClick={() => handleAdjustPacerSpeed(-0.5)} 
                      className="w-4 h-4 flex items-center justify-center rounded bg-white hover:bg-[#EAE3D9] text-[#5A5047] font-bold cursor-pointer shadow-cozy-sm"
                      title="ลดความเร็ว Pacer -0.5 km/h"
                    >
                      -
                    </button>
                    <button 
                      onClick={() => handleAdjustPacerSpeed(0.5)} 
                      className="w-4 h-4 flex items-center justify-center rounded bg-white hover:bg-[#EAE3D9] text-[#5A5047] font-bold cursor-pointer shadow-cozy-sm"
                      title="เพิ่มความเร็ว Pacer +0.5 km/h"
                    >
                      +
                    </button>
                    <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-full ${
                      pacerDeltaDisplay >= 0 ? 'text-[#2D6A4F] bg-[#D8F3DC]' : 'text-[#BC4749] bg-[#FDE2E4]'
                    }`} title={pacerDeltaDisplay >= 0 ? 'คุณนำ Pacer อยู่' : 'คุณตามหลัง Pacer อยู่'}>
                      {pacerDeltaDisplay >= 0 ? `+${Math.round(pacerDeltaDisplay)}m` : `${Math.round(pacerDeltaDisplay)}m`}
                    </span>
                  </div>
                )}
              </div>

              {/* Food Calorie Burn Pill (Phase 1) */}
              {(() => {
                const foods = getFoodsBurned(metrics.caloriesBurned);
                if (foods.length === 0) return null;
                return (
                  <div className="flex items-center gap-1 bg-[#FEF9E7] border border-[#F9E79F] px-2 py-0.5 rounded-full text-[10px] text-[#7D6608] font-bold shadow-cozy-sm" title="อาหารที่คุณวิ่งเบิร์นหมดไปแล้วในเซสชันนี้">
                    <span>🔥 เบิร์นแล้ว:</span>
                    <span className="font-semibold text-[#B7950B]">
                      {foods.slice(0, 3).map((f) => `${f.item.emoji} x${f.count}`).join(' ')}
                    </span>
                  </div>
                );
              })()}
            </div>

            <div className="flex items-center gap-2 font-mono text-[11px] sm:text-xs text-[#3B664E]">
              <span>{progressPercent.toFixed(0)}%</span>
              <span className="text-[10px] text-[#8C827A] font-normal">
                (เหลือ {remainingKmStr} km)
              </span>
            </div>
          </div>

          {/* The Progress Bar Track */}
          <div className="relative h-2 sm:h-2.5 w-full bg-[#EAE3D9] rounded-full overflow-visible flex items-center mt-2 mb-2.5">
            {/* Filled Progress Gradient */}
            <div 
              className="h-full rounded-full bg-gradient-to-r from-[#659B7D] via-[#52796F] to-[#3B664E] transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />

            {/* Landmark Pins (Phase 12 & 13: Interactive Clickable Checkpoints -> Polaroid Card) */}
            {landmarkPins.map((lm) => {
              const isPassed = currentKm >= lm.km;
              const isNextTarget = nextCheckpointInfo?.checkpoint.id === lm.id;
              const posPercent = (lm.km / routeTrackMaxKm) * 100;
              if (posPercent > 100) return null;
              return (
                <button
                  type="button"
                  key={lm.id}
                  onClick={() => {
                    if (soundEnabled) audioCoach.playButtonTapSound();
                    if (lm.checkpoint) {
                      setSelectedCheckpointModal(lm.checkpoint);
                    }
                  }}
                  className="absolute -top-2 sm:-top-2.5 -translate-x-1/2 p-1 flex flex-col items-center group cursor-pointer z-10 focus:outline-none"
                  style={{ left: `${posPercent}%` }}
                  title={`แตะเพื่อเปิดโพลารอยด์: ${lm.label} (${lm.km.toFixed(1)} km) • ${lm.treatEmoji} ${lm.treatName}`}
                >
                  <div
                    className={`w-4.5 h-4.5 sm:w-5 sm:h-5 rounded-full flex items-center justify-center text-[10px] sm:text-[11px] shadow-cozy-sm border transition-all ${
                      isPassed
                        ? 'bg-[#EAF2EC] border-[#52796F] text-[#3B664E] scale-110 ring-1 ring-[#52796F]/50 group-hover:scale-125'
                        : isNextTarget
                          ? 'bg-[#FEF6E7] border-[#D97706] text-[#9A5B13] scale-110 ring-2 ring-[#F5BA42]/60 group-hover:scale-125'
                          : 'bg-white border-[#D9CEBE] text-[#8C827A] opacity-90 group-hover:scale-125 group-hover:opacity-100 group-hover:border-[#52796F]'
                    }`}
                  >
                    {lm.icon}
                  </div>
                </button>
              );
            })}

            {/* Terrain Elevation Climb Pins (Phase 4) */}
            {TERRAIN_PROFILE.map((seg) => {
              const segKm = seg.atDistanceM / 1000;
              const posPercent = (segKm / routeTrackMaxKm) * 100;
              if (posPercent > 100) return null;
              const isPassed = displayDistanceMeters >= seg.atDistanceM;
              return (
                <div
                  key={`climb-${seg.atDistanceM}`}
                  className="absolute -bottom-2 -translate-x-1/2 z-10 pointer-events-auto"
                  style={{ left: `${posPercent}%` }}
                  title={`เนิน: ${seg.name} (${segKm.toFixed(1)} km • ชัน +${seg.incline})`}
                >
                  <div
                    className={`px-1 rounded-full text-[8px] font-black leading-tight border shadow-sm ${
                      isPassed
                        ? 'bg-[#FDF2E9] text-[#B85737] border-[#F4C7AE] opacity-65'
                        : 'bg-[#FFFDF9] text-[#C46849] border-[#E8B89E]'
                    }`}
                  >
                    ▲{seg.incline}
                  </div>
                </div>
              );
            })}

            {/* Runner + Pet Avatar Pin sliding along the track */}
            <div 
              className="absolute -top-3.5 sm:-top-4 -translate-x-1/2 flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[#FFFDF9] border border-[#52796F] shadow-cozy transition-all duration-300 pointer-events-none z-20"
              style={{ left: `${Math.min(100, Math.max(0, progressPercent))}%` }}
            >
              <span className="text-xs sm:text-sm">{activeProfile.avatar || '🏃‍♀️'}</span>
              {companionEmoji && <span className="text-[10px]">{companionEmoji}</span>}
            </div>

            {/* Ghost Pacer Sliding Pin (Phase 4) */}
            {pacerEnabled && (
              <div 
                className="absolute -top-3.5 sm:-top-4 -translate-x-1/2 flex items-center justify-center w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-[#EBF5FB] border-2 border-[#5DADE2] shadow-cozy transition-all duration-300 pointer-events-none z-15"
                style={{ left: `${Math.min(100, Math.max(0, ((Math.max(0, displayDistanceMeters - pacerDeltaDisplay) / 1000) / routeTrackMaxKm) * 100))}%` }}
                title={`Ghost Pacer (${pacerSpeed.toFixed(1)} km/h)`}
              >
                <span className="text-xs">👻</span>
              </div>
            )}
          </div>

          {/* 4-City Route Progress Strip (Phase 4 + Phase 12 Stage Checkpoints) */}
          <div className="grid grid-cols-4 gap-1 sm:gap-1.5 pt-1">
            {CITY_ROUTE_STOPS.map((stop) => {
              const segSpan = stop.endKm - stop.startKm;
              const segFill = Math.min(100, Math.max(0, ((currentKm - stop.startKm) / segSpan) * 100));
              const isCurrent = currentScenicStageId === stop.id;
              const isCompleted = currentKm >= stop.endKm;
              const stageCheckpoints = getCheckpointsByStage(stop.id);
              return (
                <div
                  key={stop.id}
                  className={`px-1.5 py-1 rounded-lg border transition-all ${
                    isCurrent
                      ? 'bg-[#EAF2EC] border-[#52796F] text-[#2D523E]'
                      : isCompleted
                      ? 'bg-[#F3EFE6] border-[#D9CEBE] text-[#5A5047]'
                      : 'bg-[#FAF7F2]/80 border-[#EDE6DC] text-[#8C827A]'
                  }`}
                  title={`${stop.emoji} ${stop.label} (${stop.startKm.toFixed(1)}–${stop.endKm.toFixed(1)} km) • จุดแวะพัก: ${stageCheckpoints.map((c) => `${c.icon} ${c.label}`).join(' / ')}`}
                >
                  <div className="flex items-center justify-between gap-1 text-[9px] sm:text-[10px] font-bold leading-none">
                    <span className="truncate flex items-center gap-0.5">
                      <span>{stop.emoji}</span>
                      <span>{stop.label}</span>
                    </span>
                    <span className="hidden sm:inline-flex items-center gap-0.5 text-[8px] font-mono shrink-0">
                      {stageCheckpoints.map((cp) => (
                        <span
                          key={cp.id}
                          className={currentKm >= cp.km ? 'opacity-100 scale-105' : 'opacity-45 grayscale'}
                          title={`${cp.km.toFixed(1)} km: ${cp.label} (${cp.aidStationTreat.emoji} ${cp.aidStationTreat.name})`}
                        >
                          {cp.icon}
                        </span>
                      ))}
                    </span>
                  </div>
                  <div className="mt-1 h-1 w-full rounded-full bg-white/80 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isCompleted ? 'bg-[#3B664E]' : isCurrent ? 'bg-[#52796F]' : 'bg-[#D7CEC1]'
                      }`}
                      style={{ width: `${segFill}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* SPACER FOR VIEWING SCENERY */}
      <div className="flex-1 min-h-0" />

      {/* BOTTOM QUICK TREADMILL COCKPIT DOCK (Collapsible in Zen Mode, Grouped Speed • Start/Stop • Incline) */}
      <div
        className={`relative z-20 shrink-0 max-w-[920px] w-full mx-auto px-2 sm:px-4 pb-3 sm:pb-4 transition-all duration-300 ${
          zenMode ? 'opacity-0 translate-y-6 pointer-events-none' : 'opacity-100 translate-y-0'
        }`}
      >
        <div className="bg-[#FAF7F2]/92 backdrop-blur-xl rounded-3xl p-2 border border-[#E5DDD0] shadow-cozy-xl">
          <div className="grid grid-cols-1 md:grid-cols-[1.35fr_172px_1fr] items-stretch gap-2">
            {/* LEFT POD: SPEED CONTROL & QUICK PRESETS */}
            <div className="bg-white/95 rounded-2xl p-2 border border-[#EAE3D7] shadow-sm flex flex-col justify-between gap-1.5">
              <div className="flex items-center gap-1 sm:gap-1.5">
                <button
                  type="button"
                  onClick={() => handleAdjustSpeed(-0.5)}
                  className="h-11 sm:h-12 flex-1 min-w-[42px] rounded-xl bg-[#FAF7F2] hover:bg-[#EFE9DF] text-xs sm:text-sm font-black text-[#443830] border border-[#E2D9CB] shadow-xs flex items-center justify-center cursor-pointer active:scale-95 transition-all select-none"
                  title="ลดความเร็ว 0.5 km/h"
                >
                  -0.5
                </button>
                <button
                  type="button"
                  onClick={() => handleAdjustSpeed(-0.1)}
                  className="h-11 sm:h-12 flex-1 min-w-[42px] rounded-xl bg-[#FAF7F2] hover:bg-[#EFE9DF] text-xs sm:text-sm font-black text-[#443830] border border-[#E2D9CB] shadow-xs flex items-center justify-center cursor-pointer active:scale-95 transition-all select-none"
                  title="ลดความเร็ว 0.1 km/h"
                >
                  -0.1
                </button>
                <div className="min-w-[68px] sm:min-w-[78px] text-center px-1.5 shrink-0">
                  <div className="text-[9px] font-black uppercase tracking-wider text-[#52796F]">
                    สปีด
                  </div>
                  <div className="font-mono font-black text-lg sm:text-xl text-[#2C2621] leading-tight tabular-nums">
                    {targetSpeed.toFixed(1)}
                  </div>
                  <div className="text-[9px] uppercase font-bold text-[#8C827A] leading-none">
                    km/h
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleAdjustSpeed(+0.1)}
                  className="h-11 sm:h-12 flex-1 min-w-[42px] rounded-xl bg-[#FAF7F2] hover:bg-[#EFE9DF] text-xs sm:text-sm font-black text-[#443830] border border-[#E2D9CB] shadow-xs flex items-center justify-center cursor-pointer active:scale-95 transition-all select-none"
                  title="เพิ่มความเร็ว 0.1 km/h"
                >
                  +0.1
                </button>
                <button
                  type="button"
                  onClick={() => handleAdjustSpeed(+0.5)}
                  className="h-11 sm:h-12 flex-1 min-w-[42px] rounded-xl bg-[#FAF7F2] hover:bg-[#EFE9DF] text-xs sm:text-sm font-black text-[#443830] border border-[#E2D9CB] shadow-xs flex items-center justify-center cursor-pointer active:scale-95 transition-all select-none"
                  title="เพิ่มความเร็ว 0.5 km/h"
                >
                  +0.5
                </button>
              </div>

              <div className="grid grid-cols-4 gap-1.5 pt-1 border-t border-[#F2ECE2]">
                {favoriteSpeeds.map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => handleDirectSpeed(spd)}
                    className={`h-8 sm:h-9 rounded-xl font-black font-mono text-xs transition-all cursor-pointer border active:scale-95 tabular-nums ${
                      Math.abs(metrics.speedKmh - spd) < 0.1
                        ? 'bg-[#3B664E] text-white border-[#2C4F3B] shadow-sm'
                        : 'bg-[#FAF7F2] text-[#5A5047] border-[#E6DDD0] hover:bg-[#EFE9DF]'
                    }`}
                    title={`ตั้งความเร็ว ${spd.toFixed(1)} km/h`}
                  >
                    {spd.toFixed(1)}
                  </button>
                ))}
              </div>
            </div>

            {/* CENTER ANCHOR: PRIMARY START / STOP ACTION */}
            <div className="order-first md:order-none flex">
              {isRunning ? (
                <button
                  type="button"
                  onClick={onStop}
                  className="w-full h-12 md:h-auto rounded-2xl bg-rose-50 hover:bg-rose-100 text-rose-700 border-2 border-rose-300 font-black flex md:flex-col items-center justify-center gap-2 md:gap-1.5 px-4 cursor-pointer active:scale-95 transition-all shadow-cozy-md select-none"
                >
                  <div className="flex items-center gap-2">
                    <Square className="w-4 h-4 sm:w-5 sm:h-5 fill-current" />
                    <span className="text-sm sm:text-base leading-tight">หยุดสายพาน</span>
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600/80 md:bg-rose-100/80 md:px-2.5 md:py-0.5 md:rounded-full">
                    Stop Belt
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onStart(targetSpeed)}
                  className="w-full h-12 md:h-auto rounded-2xl bg-[#3B664E] hover:bg-[#2C4F3B] text-white border-2 border-[#2C4F3B] font-black flex md:flex-col items-center justify-center gap-2 md:gap-1.5 px-4 cursor-pointer active:scale-95 transition-all shadow-cozy-lg select-none"
                >
                  <div className="flex items-center gap-2">
                    <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-current" />
                    <span className="text-sm sm:text-base leading-tight">เริ่มเดิน</span>
                  </div>
                  <span className="text-[11px] font-mono font-bold text-white/90 bg-white/15 px-2.5 py-0.5 rounded-full tabular-nums">
                    {targetSpeed.toFixed(1)} km/h
                  </span>
                </button>
              )}
            </div>

            {/* RIGHT POD: INCLINE CONTROL & QUICK PRESETS */}
            <div className="bg-white/95 rounded-2xl p-2 border border-[#EAE3D7] shadow-sm flex flex-col justify-between gap-1.5">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleAdjustIncline(-1)}
                  disabled={targetIncline <= 0}
                  className="h-11 sm:h-12 w-13 sm:w-14 shrink-0 rounded-xl bg-[#FAF7F2] hover:bg-[#EFE9DF] text-sm sm:text-base font-black text-[#443830] border border-[#E2D9CB] shadow-xs flex items-center justify-center cursor-pointer active:scale-95 transition-all select-none disabled:opacity-30 disabled:pointer-events-none"
                  title="ลดความชัน 1 ระดับ"
                >
                  -1
                </button>
                <div className="flex-1 text-center px-1">
                  <div className="text-[9px] font-black uppercase tracking-wider text-[#C46849]">
                    ⛰️ ชัน
                  </div>
                  <div className="font-mono font-black text-lg sm:text-xl text-[#C46849] leading-tight tabular-nums">
                    {targetIncline}
                  </div>
                  <div className="text-[9px] uppercase font-bold text-[#8C827A] leading-none">
                    level
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleAdjustIncline(+1)}
                  disabled={targetIncline >= 20}
                  className="h-11 sm:h-12 w-13 sm:w-14 shrink-0 rounded-xl bg-[#FAF7F2] hover:bg-[#EFE9DF] text-sm sm:text-base font-black text-[#443830] border border-[#E2D9CB] shadow-xs flex items-center justify-center cursor-pointer active:scale-95 transition-all select-none disabled:opacity-30 disabled:pointer-events-none"
                  title="เพิ่มความชัน 1 ระดับ"
                >
                  +1
                </button>
              </div>

              <div className="grid grid-cols-4 gap-1.5 pt-1 border-t border-[#F2ECE2]">
                {favoriteInclines.map((inc, idx) => (
                  <button
                    key={`${inc}-${idx}`}
                    type="button"
                    onClick={() => handleDirectIncline(inc)}
                    className={`h-8 sm:h-9 rounded-xl font-black font-mono text-xs transition-all cursor-pointer border active:scale-95 tabular-nums ${
                      metrics.inclineLevel === inc
                        ? 'bg-[#C46849] text-white border-[#9E4F34] shadow-sm'
                        : 'bg-[#FAF7F2] text-[#5A5047] border-[#E6DDD0] hover:bg-[#FDF2E9]'
                    }`}
                    title={`ปรับความชันเป็นระดับ ${inc}`}
                  >
                    +{inc}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* TOUCH-SAFE FLOATING ZEN MODE EXIT & SAFETY DOCK (Phase 3) */}
      {zenMode && (
        <div className="fixed bottom-4 sm:bottom-6 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 sm:gap-3 px-3.5 py-2 rounded-3xl bg-white/95 backdrop-blur-xl border-2 border-[#EDE6DC] shadow-cozy-xl animate-in fade-in slide-in-from-bottom-4 duration-200 max-w-[95vw]">
          <div className="flex items-center gap-2.5 sm:gap-3 text-xs font-mono font-bold text-[#2C2621] px-1">
            <span className="flex items-center gap-1">
              <Gauge className="w-3.5 h-3.5 text-[#52796F]" />
              <span>{effectiveSpeedKmh.toFixed(1)}</span>
              <span className="text-[10px] text-[#8C827A] font-sans">km/h</span>
            </span>
            <span className="text-[#D7CEC3]">•</span>
            <span>{distanceKm} <span className="text-[10px] text-[#8C827A] font-sans">km</span></span>
            <span className="hidden sm:inline text-[#D7CEC3]">•</span>
            <span className="hidden sm:inline-flex items-center gap-1 text-[#B67A28]">
              <Footprints className="w-3.5 h-3.5" />
              <span>{displayEstimatedSteps.toLocaleString()}</span>
              <span className="text-[10px] text-[#8C827A] font-sans">ก้าว</span>
            </span>
            <span className="hidden sm:inline text-[#D7CEC3]">•</span>
            <span className="hidden sm:inline text-[#5A5047]">{durationStr}</span>
          </div>

          <button
            type="button"
            onClick={handleToggleZenMode}
            className="h-10 sm:h-11 px-3.5 sm:px-4 rounded-2xl bg-[#3B664E] hover:bg-[#2C4F3B] text-white font-black text-xs sm:text-sm flex items-center gap-1.5 shadow-cozy-sm cursor-pointer active:scale-95 transition-all shrink-0"
            title="แสดงแผงควบคุมทั้งหมด"
          >
            <Eye className="w-4 h-4" />
            <span>แสดง HUD</span>
          </button>

          {isRunning && (
            <button
              type="button"
              onClick={onStop}
              className="h-10 sm:h-11 px-3.5 rounded-2xl bg-rose-50 hover:bg-rose-100 text-rose-700 border-2 border-rose-300 font-black text-xs sm:text-sm flex items-center gap-1.5 shadow-cozy-sm cursor-pointer active:scale-95 transition-all shrink-0"
              title="หยุดสายพานทันที (Emergency Stop)"
            >
              <Square className="w-4 h-4 fill-current" />
              <span>หยุด</span>
            </button>
          )}
        </div>
      )}

      {/* TICKET 3.3: AUTO-INCLINE 5-SECOND ADVANCE SAFETY WARNING OVERLAY */}
      {inclineWarning && (
        <div className="fixed top-24 left-1/2 -translate-x-1/2 z-50 max-w-md w-[92vw] animate-in zoom-in-95 duration-300 pointer-events-auto select-none">
          <div className="bg-[#2C2621]/95 text-white backdrop-blur-xl rounded-3xl p-4 sm:p-5 border-2 border-[#D4AF37] shadow-2xl space-y-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xl sm:text-2xl animate-bounce">⚠️</span>
                <div>
                  <div className="text-[10px] font-black tracking-wider uppercase text-[#D4AF37]">
                    Safety Protocol • ระบบเตือนความปลอดภัย
                  </div>
                  <h4 className="text-sm sm:text-base font-black text-white">
                    กำลังจะปรับความชันตามภูมิประเทศ
                  </h4>
                </div>
              </div>

              {/* Countdown circle badge */}
              <div className="w-10 h-10 rounded-full border-2 border-[#D4AF37] bg-[#D4AF37]/20 flex items-center justify-center font-mono font-black text-lg text-[#D4AF37] shrink-0 animate-pulse">
                {inclineWarning.countdown}s
              </div>
            </div>

            {/* Incline Details */}
            <div className="bg-white/10 rounded-2xl p-3 flex items-center justify-between border border-white/10">
              <div className="flex items-center gap-2">
                <span className="text-xl">{inclineWarning.segment.icon}</span>
                <div>
                  <div className="text-xs font-bold text-white">{inclineWarning.segment.name}</div>
                  <div className="text-[10px] text-[#D5CEC5]">ความชันลู่วิ่งจะยกขึ้นสู่</div>
                </div>
              </div>
              <div className="text-right">
                <div className="text-lg font-mono font-black text-[#D4AF37]">
                  ระดับ {inclineWarning.segment.incline}
                </div>
                <div className="text-[9px] text-[#A89F91]">
                  +{(inclineWarning.segment.incline * 0.8).toFixed(1)}%
                </div>
              </div>
            </div>

            {/* Big Action Buttons */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCancelAutoIncline}
                className="flex-1 py-3 px-4 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95 shadow-md"
              >
                <span>✕</span>
                <span>ยกเลิกการปรับชัน (Cancel)</span>
              </button>
              <button
                type="button"
                onClick={handleAcceptAutoInclineImmediately}
                className="py-3 px-4 rounded-2xl bg-white/20 hover:bg-white/30 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer transition-all active:scale-95"
              >
                <span>✓ ปรับทันที</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STEAM-STYLE ACHIEVEMENT TOAST NOTIFICATION (Phase 1) */}
      <ScenicAchievementToast
        queue={inclineWarning ? [] : achievementQueue}
        onDismiss={handleDismissAchievement}
        positionClassName={zenMode ? 'bottom-20 right-3 sm:right-6' : 'bottom-48 sm:bottom-48 right-3 sm:right-6'}
      />

      {/* INTERACTIVE CHECKPOINT POLAROID CARD MODAL (Phase 13) */}
      <ScenicCheckpointPolaroidModal
        checkpoint={selectedCheckpointModal}
        currentDistanceMeters={displayDistanceMeters}
        currentSpeedKmh={effectiveSpeedKmh}
        sessionSplit={
          selectedCheckpointModal
            ? sessionCheckpointSplits[selectedCheckpointModal.id] ?? null
            : null
        }
        historyRecord={
          selectedCheckpointModal
            ? unlockedCheckpointsHistory[selectedCheckpointModal.id] ?? null
            : null
        }
        onPreviewApproach={
          metrics.distanceMeters <= 10 ? handlePreviewApproachCheckpoint : undefined
        }
        onClose={() => setSelectedCheckpointModal(null)}
        onSelectCheckpoint={(cp) => setSelectedCheckpointModal(cp)}
      />

      {/* GOSHUINCHO ACHIEVEMENT STAMP JOURNAL MODAL (Phase 3 & 15) */}
      <ScenicGoshuinModal
        isOpen={showGoshuinModal}
        onClose={() => setShowGoshuinModal(false)}
        sessionUnlockedIds={unlockedInSessionRef.current}
        activeProfile={activeProfile}
        sessionCheckpointIds={passedCheckpointsSessionRef.current}
        sessionCheckpointSplits={sessionCheckpointSplits}
        currentDistanceMeters={displayDistanceMeters}
        currentSpeedKmh={effectiveSpeedKmh}
        onPreviewApproach={
          metrics.distanceMeters <= 10 ? handlePreviewApproachCheckpoint : undefined
        }
      />

      {/* UNIFIED ANIMATED SCENIC POSTCARD MODAL (GIF / MP4 Video / PNG + iPad Album Save) */}
      <WorkoutPostcardModal
        isOpen={Boolean(livePostcardRecord)}
        onClose={() => setLivePostcardRecord(null)}
        record={livePostcardRecord}
        overrideStageId={previewStageId || getStageForDistance(displayDistanceMeters)}
        overrideTheme={theme}
      />
    </div>
  );
};
