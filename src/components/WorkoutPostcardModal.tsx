import React, { useState, useEffect, useRef } from 'react';
import { X, Smartphone, Image as ImageIcon, Share2, Download, Film, Sparkles, Loader2 } from 'lucide-react';
import { GIFEncoder, quantize, applyPalette } from 'gifenc';
import type { WorkoutRecord } from '../types/database';
import { formatDuration, formatPace, getCalorieReward } from '../services/calculations';
import { ACHIEVEMENT_CATALOG, getUnlockedAchievementIds } from '../services/scenicAchievements';
import {
  SCENIC_CHECKPOINTS,
  getPassedCheckpoints,
  getLatestPassedCheckpoint,
  getNextCheckpoint,
} from '../services/scenicCheckpoints';

export interface WorkoutPostcardModalProps {
  isOpen: boolean;
  onClose: () => void;
  record: WorkoutRecord | null;
  sourceCanvas?: HTMLCanvasElement | null;
  overrideStageId?: 'kamakura' | 'kyoto' | 'hokkaido' | 'tokyo' | null;
  overrideTheme?: 'sakura' | 'countryside' | 'sunset' | 'night' | null;
}

// Stage and Theme resolvers
export const getStageForDistance = (distanceMeters: number): 'kamakura' | 'kyoto' | 'hokkaido' | 'tokyo' => {
  if (distanceMeters >= 7500) return 'tokyo';
  if (distanceMeters >= 5000) return 'hokkaido';
  if (distanceMeters >= 2500) return 'kyoto';
  return 'kamakura';
};

export const getThemeForCurrentTime = (date: Date = new Date()): 'sakura' | 'countryside' | 'sunset' | 'night' => {
  const hour = date.getHours();
  if (hour >= 17 && hour < 19) return 'sunset';
  if (hour >= 19 || hour < 6) return 'night';
  if (hour >= 6 && hour < 11) return 'sakura';
  return 'countryside';
};

function fitCanvasText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}…`;
}

function summarizeWorkoutCheckpoints(distanceMeters: number) {
  const safeDist = Math.max(0, distanceMeters || 0);
  const passedCps = getPassedCheckpoints(safeDist);
  const latestCp = getLatestPassedCheckpoint(safeDist);
  const nextTarget = getNextCheckpoint(safeDist);
  const treatEmojis = passedCps.map((cp) => cp.aidStationTreat.emoji);
  return { passedCps, latestCp, nextTarget, treatEmojis };
}

function drawPhotoCheckpointBadge(
  pctx: CanvasRenderingContext2D,
  distanceMeters: number,
  rightX: number,
  centerY: number,
  maxWidth: number,
  fontSize: number,
  pillH: number,
  accentColor: string
) {
  const { passedCps, latestCp, nextTarget } = summarizeWorkoutCheckpoints(distanceMeters);
  pctx.save();
  pctx.font = `bold ${fontSize}px ui-sans-serif, system-ui, sans-serif`;

  const rawLabel =
    passedCps.length > 0 && latestCp
      ? `📍 ผ่าน ${passedCps.length}/${SCENIC_CHECKPOINTS.length} จุด • ล่าสุด: ${latestCp.aidStationTreat.emoji} ${latestCp.label}`
      : nextTarget
        ? `📍 ด่านแรก ${nextTarget.checkpoint.km.toFixed(1)} km • ${nextTarget.checkpoint.aidStationTreat.emoji} ${nextTarget.checkpoint.label}`
        : `📍 0/${SCENIC_CHECKPOINTS.length} จุดแวะพัก`;

  const horizontalPad = 14;
  const text = fitCanvasText(pctx, rawLabel, maxWidth - horizontalPad * 2);
  const textW = pctx.measureText(text).width;
  const pillW = Math.min(maxWidth, Math.ceil(textW + horizontalPad * 2));
  const pillX = rightX - pillW;
  const pillY = centerY - pillH / 2;

  pctx.fillStyle = 'rgba(250, 247, 242, 0.92)';
  pctx.beginPath();
  pctx.roundRect(pillX, pillY, pillW, pillH, pillH / 2);
  pctx.fill();
  pctx.strokeStyle = 'rgba(217, 207, 191, 0.85)';
  pctx.lineWidth = 1;
  pctx.stroke();

  pctx.textAlign = 'left';
  pctx.textBaseline = 'middle';
  pctx.fillStyle = passedCps.length > 0 ? accentColor : '#5A5047';
  pctx.fillText(text, pillX + horizontalPad, centerY);
  pctx.restore();
}

/**
 * Smart Sprite Drawer:
 * Slices out exactly 1 single cell from a sprite sheet grid (e.g. 4x4 or 8x8)
 */
function drawSprite(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  defaultCols: number,
  defaultRows: number,
  cellCol: number,
  cellRow: number,
  dx: number,
  dy: number,
  dw: number,
  dh: number
) {
  const isSheet = image.naturalWidth >= 200;
  const cols = isSheet ? defaultCols : 1;
  const rows = isSheet ? defaultRows : 1;
  const sw = image.naturalWidth / cols;
  const sh = image.naturalHeight / rows;
  const sx = (cellCol % cols) * sw;
  const sy = (cellRow % rows) * sh;
  ctx.drawImage(image, sx, sy, sw, sh, dx, dy, dw, dh);
}

// Asset Cache Interface
interface ScenicAssets {
  runnerFemaleWalk: HTMLImageElement | null;
  runnerFemaleRun: HTMLImageElement | null;
  runnerMaleWalk: HTMLImageElement | null;
  runnerMaleRun: HTMLImageElement | null;
  bgCloud: HTMLImageElement | null;
  bgFuji: HTMLImageElement | null;
  bgMountains: HTMLImageElement | null;
  bgHills: HTMLImageElement | null;
  bgSunSunset: HTMLImageElement | null;
  bgMoonCrescent: HTMLImageElement | null;
  petShiba: HTMLImageElement | null;
  propMilestone: HTMLImageElement | null;
  encounterLantern: HTMLImageElement | null;
  landmarkTorii: HTMLImageElement | null;
  landmarkSakura: HTMLImageElement | null;
  bgKyotoBamboo: HTMLImageElement | null;
  bgKyotoPagoda: HTMLImageElement | null;
  bgHokkaidoSnow: HTMLImageElement | null;
  bgHokkaidoLavender: HTMLImageElement | null;
  bgHokkaidoYotei: HTMLImageElement | null;
  landmarkHokkaidoBarn: HTMLImageElement | null;
  encounterHokkaidoCow: HTMLImageElement | null;
  landmarkKyotoGate: HTMLImageElement | null;
  landmarkTokyoYatai: HTMLImageElement | null;
  bgTokyoTower: HTMLImageElement | null;
  bgTokyoSkyline: HTMLImageElement | null;
  stampKamakura: HTMLImageElement | null;
  stampKyoto: HTMLImageElement | null;
  stampHokkaido: HTMLImageElement | null;
  stampTokyo: HTMLImageElement | null;
  encounterTrain: HTMLImageElement | null;
  encounterCoffee: HTMLImageElement | null;
}

const POSTCARD_STAGE_META: Record<
  'kamakura' | 'kyoto' | 'hokkaido' | 'tokyo',
  {
    thaiName: string;
    engSub: string;
    badgeIcon: string;
    accent: string;
    softBg: string;
    borderColor: string;
  }
> = {
  kamakura: {
    thaiName: 'คามาคุระ & ชายฝั่งโชนัน',
    engSub: 'KAMAKURA • SHONAN COAST',
    badgeIcon: '🌊',
    accent: '#2E6F65',
    softBg: '#EAF4F1',
    borderColor: '#B8D8D0',
  },
  kyoto: {
    thaiName: 'เกียวโต อาราชิยามะ',
    engSub: 'KYOTO • ARASHIYAMA BAMBOO',
    badgeIcon: '⛩️',
    accent: '#9E3B2B',
    softBg: '#FBF0EC',
    borderColor: '#E8C5B8',
  },
  hokkaido: {
    thaiName: 'ฮอกไกโด เนินดอกไม้บิเอะ',
    engSub: 'HOKKAIDO • BIEI FLOWER HILLS',
    badgeIcon: '🌸',
    accent: '#6D4C9E',
    softBg: '#F3EFFA',
    borderColor: '#D4C5EC',
  },
  tokyo: {
    thaiName: 'โตเกียว ชินจูกุไนท์รัน',
    engSub: 'TOKYO • SHINJUKU METROPOLIS',
    badgeIcon: '🗼',
    accent: '#2B5B84',
    softBg: '#EBF3FA',
    borderColor: '#B8D0E8',
  },
};

/**
 * Draws the regional Japanese Eki-stamp medallion (fallback to vermilion ink frame if image unavailable).
 */
function drawPostcardRegionalStamp(
  pctx: CanvasRenderingContext2D,
  assets: ScenicAssets | null,
  stageId: 'kamakura' | 'kyoto' | 'hokkaido' | 'tokyo',
  createdAt: string | undefined,
  centerX: number,
  centerY: number,
  radius: number,
  angleRad: number
) {
  const stampMap: Record<'kamakura' | 'kyoto' | 'hokkaido' | 'tokyo', HTMLImageElement | null> = {
    kamakura: assets?.stampKamakura ?? null,
    kyoto: assets?.stampKyoto ?? null,
    hokkaido: assets?.stampHokkaido ?? null,
    tokyo: assets?.stampTokyo ?? null,
  };
  const stampImg = stampMap[stageId];
  const dateLabel = new Date(createdAt || Date.now()).toLocaleDateString('ja-JP').replace(/\//g, '.');

  pctx.save();
  pctx.translate(centerX, centerY);
  pctx.rotate(angleRad);

  if (stampImg) {
    // Soft translucent Washi paper medallion backing so vermilion ink reads crisply over night/dusk skies
    pctx.save();
    pctx.shadowColor = 'rgba(20, 14, 10, 0.24)';
    pctx.shadowBlur = 10;
    pctx.shadowOffsetY = 3;
    pctx.fillStyle = 'rgba(250, 247, 242, 0.92)';
    pctx.beginPath();
    pctx.arc(0, 0, radius, 0, Math.PI * 2);
    pctx.fill();
    pctx.restore();

    pctx.strokeStyle = 'rgba(196, 69, 54, 0.28)';
    pctx.lineWidth = 1.5;
    pctx.beginPath();
    pctx.arc(0, 0, radius - 2, 0, Math.PI * 2);
    pctx.stroke();

    const drawDia = radius * 1.88;
    pctx.drawImage(stampImg, -drawDia / 2, -drawDia / 2, drawDia, drawDia);

    // Date pill at base of seal
    pctx.fillStyle = '#C44536';
    pctx.beginPath();
    pctx.roundRect(-30, radius - 10, 60, 15, 7);
    pctx.fill();
    pctx.fillStyle = '#FAF7F2';
    pctx.font = 'bold 9px ui-monospace, monospace';
    pctx.textAlign = 'center';
    pctx.textBaseline = 'middle';
    pctx.fillText(dateLabel, 0, radius - 2);
  } else {
    const sealTitle = stageId === 'tokyo' ? '🗼 東京' : stageId === 'hokkaido' ? '🌸 北海道' : stageId === 'kyoto' ? '⛩️ 京都' : '🗻 富士山';
    pctx.strokeStyle = '#C44536';
    pctx.lineWidth = 2.5;
    pctx.beginPath();
    pctx.roundRect(-radius, -radius * 0.8, radius * 2, radius * 1.6, 8);
    pctx.stroke();
    pctx.lineWidth = 1.2;
    pctx.beginPath();
    pctx.roundRect(-radius + 5, -radius * 0.8 + 5, radius * 2 - 10, radius * 1.6 - 10, 6);
    pctx.stroke();
    pctx.fillStyle = '#C44536';
    pctx.font = '900 13px "Noto Serif JP", serif';
    pctx.textAlign = 'center';
    pctx.textBaseline = 'middle';
    pctx.fillText(sealTitle, 0, -18);
    pctx.font = 'bold 9px ui-sans-serif, system-ui, sans-serif';
    pctx.fillText('SCENIC RUN', 0, 4);
    pctx.font = 'bold 8px ui-monospace, monospace';
    pctx.fillText(dateLabel, 0, 22);
  }
  pctx.restore();
}

let cachedAssets: ScenicAssets | null = null;
let assetLoadingPromise: Promise<ScenicAssets> | null = null;

function getOrLoadScenicAssets(): Promise<ScenicAssets> {
  if (cachedAssets) return Promise.resolve(cachedAssets);
  if (assetLoadingPromise) return assetLoadingPromise;

  const loadImg = (src: string): Promise<HTMLImageElement | null> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.src = src;
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
    });
  };

  const v = '?v=20261115j';
  assetLoadingPromise = Promise.all([
    loadImg(`/assets/scenic/runner-female-walk.png${v}`),
    loadImg(`/assets/scenic/runner-female-run.png${v}`),
    loadImg(`/assets/scenic/runner-male-walk.png${v}`),
    loadImg(`/assets/scenic/runner-male-run.png${v}`),
    loadImg(`/assets/scenic/bg-cloud.png${v}`),
    loadImg(`/assets/scenic/bg-mountain-fuji.png${v}`),
    loadImg(`/assets/scenic/bg-mountains-distant.png${v}`),
    loadImg(`/assets/scenic/bg-hills-green.png${v}`),
    loadImg(`/assets/scenic/bg-sun-sunset.png${v}`),
    loadImg(`/assets/scenic/bg-moon-crescent.png${v}`),
    loadImg(`/assets/scenic/pet-shiba-run.png${v}`),
    loadImg(`/assets/scenic/prop-milestone-post.png${v}`),
    loadImg(`/assets/scenic/encounter-lantern.png${v}`),
    loadImg(`/assets/scenic/landmark-torii-gate.png${v}`),
    loadImg(`/assets/scenic/landmark-sakura-tree.png${v}`),
    loadImg(`/assets/scenic/bg-hills-kyoto-bamboo.png${v}`),
    loadImg(`/assets/scenic/bg-landmark-kyoto-pagoda.png${v}`),
    loadImg(`/assets/scenic/bg-mountains-hokkaido-snow.png${v}`),
    loadImg(`/assets/scenic/bg-hills-hokkaido-lavender.png${v}`),
    loadImg(`/assets/scenic/bg-landmark-hokkaido-yotei.png${v}`),
    loadImg(`/assets/scenic/landmark-hokkaido-barn-windmill.png${v}`),
    loadImg(`/assets/scenic/encounter-hokkaido-cow.png${v}`),
    loadImg(`/assets/scenic/landmark-kyoto-shrine-gate.png${v}`),
    loadImg(`/assets/scenic/landmark-tokyo-yatai-ramen.png${v}`),
    loadImg(`/assets/scenic/bg-landmark-tokyo-tower.png${v}`),
    loadImg(`/assets/scenic/bg-skyline-tokyo-retro.png${v}`),
    loadImg(`/assets/scenic/stamp-kamakura-coastal.png${v}`),
    loadImg(`/assets/scenic/stamp-kyoto-arashiyama.png${v}`),
    loadImg(`/assets/scenic/stamp-hokkaido-biei.png${v}`),
    loadImg(`/assets/scenic/stamp-tokyo-shinjuku.png${v}`),
    loadImg(`/assets/scenic/encounter-train.png${v}`),
    loadImg(`/assets/scenic/landmark-cafe-kiosk.png${v}`),
  ]).then(([
    runnerFemaleWalk,
    runnerFemaleRun,
    runnerMaleWalk,
    runnerMaleRun,
    bgCloud,
    bgFuji,
    bgMountains,
    bgHills,
    bgSunSunset,
    bgMoonCrescent,
    petShiba,
    propMilestone,
    encounterLantern,
    landmarkTorii,
    landmarkSakura,
    bgKyotoBamboo,
    bgKyotoPagoda,
    bgHokkaidoSnow,
    bgHokkaidoLavender,
    bgHokkaidoYotei,
    landmarkHokkaidoBarn,
    encounterHokkaidoCow,
    landmarkKyotoGate,
    landmarkTokyoYatai,
    bgTokyoTower,
    bgTokyoSkyline,
    stampKamakura,
    stampKyoto,
    stampHokkaido,
    stampTokyo,
    encounterTrain,
    encounterCoffee,
  ]) => {
    cachedAssets = {
      runnerFemaleWalk,
      runnerFemaleRun,
      runnerMaleWalk,
      runnerMaleRun,
      bgCloud,
      bgFuji,
      bgMountains,
      bgHills,
      bgSunSunset,
      bgMoonCrescent,
      petShiba,
      propMilestone,
      encounterLantern,
      landmarkTorii,
      landmarkSakura,
      bgKyotoBamboo,
      bgKyotoPagoda,
      bgHokkaidoSnow,
      bgHokkaidoLavender,
      bgHokkaidoYotei,
      landmarkHokkaidoBarn,
      encounterHokkaidoCow,
      landmarkKyotoGate,
      landmarkTokyoYatai,
      bgTokyoTower,
      bgTokyoSkyline,
      stampKamakura,
      stampKyoto,
      stampHokkaido,
      stampTokyo,
      encounterTrain,
      encounterCoffee,
    };
    return cachedAssets;
  });

  return assetLoadingPromise;
}

export const WorkoutPostcardModal: React.FC<WorkoutPostcardModalProps> = ({
  isOpen,
  onClose,
  record,
  overrideStageId = null,
  overrideTheme = null,
}) => {
  const [format, setFormat] = useState<'story' | 'landscape'>('story');
  const [isAssetsLoaded, setIsAssetsLoaded] = useState<boolean>(false);
  const [isExportingGif, setIsExportingGif] = useState<boolean>(false);
  const [gifProgress, setGifProgress] = useState<number>(0);
  const [isExportingVideo, setIsExportingVideo] = useState<boolean>(false);
  const [videoProgress, setVideoProgress] = useState<number>(0);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const [fileBlob, setFileBlob] = useState<Blob | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [readyToSaveMedia, setReadyToSaveMedia] = useState<{
    blob: Blob;
    name: string;
    kind: 'gif' | 'video' | 'png';
    previewUrl: string;
  } | null>(null);

  const isIOSOrIPadDevice = (): boolean => {
    if (typeof navigator === 'undefined') return false;
    return (
      /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    );
  };

  const triggerBrowserFileDownload = (blob: Blob, name: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 15000);
  };

  const handleNativeSaveOrShare = async (
    targetBlob: Blob,
    targetName: string,
    kind: 'gif' | 'video' | 'png'
  ): Promise<'shared' | 'dismissed' | 'blocked'> => {
    if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
      return 'blocked';
    }
    const cleanMime =
      kind === 'gif'
        ? 'image/gif'
        : kind === 'png'
          ? 'image/png'
          : targetName.endsWith('.webm')
            ? 'video/webm'
            : 'video/mp4';
    try {
      const shareFile = new File([targetBlob], targetName, { type: cleanMime });
      if (navigator.canShare && !navigator.canShare({ files: [shareFile] })) {
        return 'blocked';
      }
      await navigator.share({
        files: [shareFile],
        title: 'Treadmill Scenic Run',
      });
      return 'shared';
    } catch (err) {
      const errName = err instanceof Error ? err.name : '';
      if (errName === 'AbortError') {
        return 'dismissed';
      }
      return 'blocked';
    }
  };

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animFrameIdRef = useRef<number | null>(null);
  const scenicCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Preload assets and start live 60fps animation
  useEffect(() => {
    let isCancelled = false;

    if (!isOpen || !record) {
      if (animFrameIdRef.current) {
        cancelAnimationFrame(animFrameIdRef.current);
        animFrameIdRef.current = null;
      }
      setIsAssetsLoaded(false);
      setFileBlob(null);
      setReadyToSaveMedia((prev) => {
        if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
        return null;
      });
      return;
    }

    if (!scenicCanvasRef.current) {
      const sc = document.createElement('canvas');
      sc.width = 960;
      sc.height = 720;
      scenicCanvasRef.current = sc;
    }

    getOrLoadScenicAssets().then((assets) => {
      if (isCancelled) return;
      setIsAssetsLoaded(true);

      // Prepare initial snapshot blob for PNG download / sharing
      const initialPostCanvas = document.createElement('canvas');
      const ipctx = initialPostCanvas.getContext('2d');
      const scenicCanvas = scenicCanvasRef.current!;
      const sctx = scenicCanvas.getContext('2d');

      if (ipctx && sctx) {
        drawAuthenticScenicView(sctx, 960, 720, record, assets, 0);
        if (format === 'story') {
          drawStoryCard(initialPostCanvas, ipctx, scenicCanvas, record, assets);
        } else {
          drawLandscapeCard(initialPostCanvas, ipctx, scenicCanvas, record, assets);
        }

        const now = new Date(record.created_at || Date.now());
        const pad = (n: number) => n.toString().padStart(2, '0');
        const fileDate = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
        const prefix = format === 'story' ? 'ig-story-running' : 'scenic-postcard';
        const defaultName = `${prefix}-${fileDate}.png`;
        setFileName(defaultName);

        initialPostCanvas.toBlob((blob) => {
          if (blob && !isCancelled) {
            setFileBlob(blob);
          }
        }, 'image/png');
      }

      // Start continuous animation loop
      const startTime = performance.now();
      const loop = (currentTime: number) => {
        if (isCancelled) return;
        const animTime = (currentTime - startTime) / 1000;

        const scenic = scenicCanvasRef.current;
        if (scenic) {
          const sctx = scenic.getContext('2d');
          if (sctx) {
            drawAuthenticScenicView(sctx, 960, 720, record, assets, animTime);
          }
        }

        const canvas = canvasRef.current;
        if (canvas && scenic) {
          const pctx = canvas.getContext('2d');
          if (pctx) {
            if (format === 'story') {
              drawStoryCard(canvas, pctx, scenic, record, assets);
            } else {
              drawLandscapeCard(canvas, pctx, scenic, record, assets);
            }
          }
        }

        animFrameIdRef.current = requestAnimationFrame(loop);
      };

      animFrameIdRef.current = requestAnimationFrame(loop);
    });

    return () => {
      isCancelled = true;
      if (animFrameIdRef.current) {
        cancelAnimationFrame(animFrameIdRef.current);
        animFrameIdRef.current = null;
      }
    };
  }, [isOpen, record, format]);

  if (!isOpen || !record) return null;

  // Export as Animated GIF using gifenc
  const handleExportGif = async () => {
    if (!record || isExportingGif || isExportingVideo) return;
    setIsExportingGif(true);
    setGifProgress(0);
    setExportNotice('กำลังสร้างแอนิเมชั่น GIF วนลูป...');

    try {
      const assets = await getOrLoadScenicAssets();
      // Use half-res for GIF to keep file size lightweight (<3MB) and fast generation
      const gifWidth = format === 'story' ? 540 : 600;
      const gifHeight = format === 'story' ? 960 : 400;

      const gifCanvas = document.createElement('canvas');
      gifCanvas.width = gifWidth;
      gifCanvas.height = gifHeight;
      const gctx = gifCanvas.getContext('2d', { willReadFrequently: true });
      if (!gctx) throw new Error('Cannot get GIF 2D context');

      const tempScenic = document.createElement('canvas');
      tempScenic.width = 960;
      tempScenic.height = 720;
      const tsctx = tempScenic.getContext('2d');
      if (!tsctx) throw new Error('Cannot get temp scenic context');

      const fullCardCanvas = document.createElement('canvas');
      fullCardCanvas.width = format === 'story' ? 1080 : 1200;
      fullCardCanvas.height = format === 'story' ? 1920 : 800;
      const fctx = fullCardCanvas.getContext('2d');
      if (!fctx) throw new Error('Cannot get full card context');

      const gif = GIFEncoder({ auto: true });
      const totalFrames = 24;
      const durationSec = 1.6;
      const delay = Math.round((durationSec / totalFrames) * 1000); // ~67ms per frame (15 fps)

      for (let i = 0; i < totalFrames; i++) {
        const t = (i / totalFrames) * durationSec;
        drawAuthenticScenicView(tsctx, 960, 720, record, assets, t);

        if (format === 'story') {
          drawStoryCard(fullCardCanvas, fctx, tempScenic, record, assets);
        } else {
          drawLandscapeCard(fullCardCanvas, fctx, tempScenic, record, assets);
        }

        // Draw downscaled frame to gifCanvas
        gctx.clearRect(0, 0, gifWidth, gifHeight);
        gctx.drawImage(fullCardCanvas, 0, 0, fullCardCanvas.width, fullCardCanvas.height, 0, 0, gifWidth, gifHeight);

        const imgData = gctx.getImageData(0, 0, gifWidth, gifHeight);
        const palette = quantize(imgData.data, 256);
        const index = applyPalette(imgData.data, palette);
        gif.writeFrame(index, gifWidth, gifHeight, { palette, delay });

        setGifProgress(Math.round(((i + 1) / totalFrames) * 100));
        // Yield execution to allow progress bar rendering
        await new Promise((resolve) => setTimeout(resolve, 0));
      }

      gif.finish();
      const bytes = gif.bytes();
      const gifBlob = new Blob([bytes as unknown as BlobPart], { type: 'image/gif' });

      const now = new Date(record.created_at || Date.now());
      const pad = (n: number) => n.toString().padStart(2, '0');
      const fileDate = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
      const prefix = format === 'story' ? 'ig-story-anim' : 'scenic-postcard-anim';
      const name = `${prefix}-${fileDate}.gif`;

      const previewUrl = URL.createObjectURL(gifBlob);
      setReadyToSaveMedia((prev) => {
        if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
        return { blob: gifBlob, name, kind: 'gif', previewUrl };
      });
      setFileBlob(gifBlob);
      setFileName(name);

      if (isIOSOrIPadDevice()) {
        const shareResult = await handleNativeSaveOrShare(gifBlob, name, 'gif');
        if (shareResult === 'shared') {
          setExportNotice('เปิดเมนูบันทึกแล้ว — กด "Save Image (บันทึกรูปภาพ)" เพื่อเก็บลงอัลบั้ม iPad');
        } else {
          setExportNotice('สร้าง GIF สำเร็จ! กดปุ่มสีเขียวด้านล่าง หรือแตะค้างที่ภาพเพื่อบันทึกลงอัลบั้ม iPad');
        }
      } else {
        triggerBrowserFileDownload(gifBlob, name);
        setExportNotice('สร้างแอนิเมชั่น GIF สำเร็จ! เริ่มดาวน์โหลดแล้ว');
      }
      setTimeout(() => setExportNotice(null), 6000);
    } catch (err) {
      console.error('GIF export failed:', err);
      alert('เกิดข้อผิดพลาดในการสร้างไฟล์ GIF');
    } finally {
      setIsExportingGif(false);
      setGifProgress(0);
    }
  };

  // Export as Looping Video (MP4 / WebM) for Instagram Stories / Reels
  const handleExportVideo = async () => {
    if (!record || isExportingVideo || isExportingGif) return;
    setIsExportingVideo(true);
    setVideoProgress(0);
    setExportNotice('กำลังบันทึกวิดีโอสตอรี่แบบวนลูป...');

    try {
      const assets = await getOrLoadScenicAssets();
      const videoCanvas = document.createElement('canvas');
      const vWidth = format === 'story' ? 1080 : 1200;
      const vHeight = format === 'story' ? 1920 : 800;
      videoCanvas.width = vWidth;
      videoCanvas.height = vHeight;
      const vctx = videoCanvas.getContext('2d');
      if (!vctx) throw new Error('Cannot get video 2D context');

      const tempScenic = document.createElement('canvas');
      tempScenic.width = 960;
      tempScenic.height = 720;
      const tsctx = tempScenic.getContext('2d');
      if (!tsctx) throw new Error('Cannot get temp scenic context');

      // Test best supported mimeType across iOS Safari and Chromium
      const mimeTypes = [
        'video/mp4;codecs=avc1',
        'video/mp4',
        'video/webm;codecs=vp9',
        'video/webm;codecs=vp8',
        'video/webm',
      ];
      const selectedMime = mimeTypes.find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) || '';

      const stream = videoCanvas.captureStream(30);
      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: selectedMime || undefined,
        videoBitsPerSecond: 6000000, // 6 Mbps high bitrate
      });

      const chunks: Blob[] = [];
      mediaRecorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };

      const durationSec = 3.2; // 3.2 second video loop
      const fps = 30;
      const totalFrames = Math.round(durationSec * fps);
      const frameDurationMs = 1000 / fps;

      // Draw initial frame
      drawAuthenticScenicView(tsctx, 960, 720, record, assets, 0);
      if (format === 'story') {
        drawStoryCard(videoCanvas, vctx, tempScenic, record, assets);
      } else {
        drawLandscapeCard(videoCanvas, vctx, tempScenic, record, assets);
      }

      mediaRecorder.start(200);

      let currentFrame = 0;
      await new Promise<void>((resolve, reject) => {
        const timer = setInterval(() => {
          currentFrame++;
          const t = (currentFrame / totalFrames) * durationSec;
          drawAuthenticScenicView(tsctx, 960, 720, record, assets, t);
          if (format === 'story') {
            drawStoryCard(videoCanvas, vctx, tempScenic, record, assets);
          } else {
            drawLandscapeCard(videoCanvas, vctx, tempScenic, record, assets);
          }
          setVideoProgress(Math.min(99, Math.round((currentFrame / totalFrames) * 100)));

          if (currentFrame >= totalFrames) {
            clearInterval(timer);
            mediaRecorder.stop();
          }
        }, frameDurationMs);

        mediaRecorder.onstop = () => resolve();
        mediaRecorder.onerror = (e) => reject(e);
      });

      const extension = selectedMime.includes('mp4') || !selectedMime ? 'mp4' : 'webm';
      // Strip `;codecs=...` so iPadOS Web Share API (`navigator.canShare`) accepts the File
      const cleanVideoMime = extension === 'mp4' ? 'video/mp4' : 'video/webm';
      const videoBlob = new Blob(chunks, { type: cleanVideoMime });
      const now = new Date(record.created_at || Date.now());
      const pad = (n: number) => n.toString().padStart(2, '0');
      const fileDate = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
      const prefix = format === 'story' ? 'ig-story-video' : 'scenic-postcard-video';
      const name = `${prefix}-${fileDate}.${extension}`;

      const previewUrl = URL.createObjectURL(videoBlob);
      setReadyToSaveMedia((prev) => {
        if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
        return { blob: videoBlob, name, kind: 'video', previewUrl };
      });
      setFileBlob(videoBlob);
      setFileName(name);

      if (isIOSOrIPadDevice()) {
        const shareResult = await handleNativeSaveOrShare(videoBlob, name, 'video');
        if (shareResult === 'shared') {
          setExportNotice('เปิดเมนูบันทึกแล้ว — กด "Save Video (บันทึกวิดีโอ)" เพื่อเก็บลงอัลบั้ม iPad');
        } else {
          setExportNotice('สร้างวิดีโอ MP4 สำเร็จ! กดปุ่มสีเขียวด้านล่างเพื่อบันทึกลงอัลบั้ม iPad');
        }
      } else {
        triggerBrowserFileDownload(videoBlob, name);
        setExportNotice('บันทึกวิดีโอสตอรี่สำเร็จ! เริ่มดาวน์โหลดแล้ว');
      }
      setTimeout(() => setExportNotice(null), 6000);
    } catch (err) {
      console.error('Video recording failed:', err);
      alert('เบราว์เซอร์ไม่รองรับการบันทึกวิดีโอ แนะนำให้ดาวน์โหลดเป็น GIF แทน');
    } finally {
      setIsExportingVideo(false);
      setVideoProgress(0);
    }
  };

  // Export as Classic High-Resolution Static PNG
  const handleExportPng = async () => {
    if (!record) return;
    try {
      const assets = await getOrLoadScenicAssets();
      const postCanvas = document.createElement('canvas');
      const pctx = postCanvas.getContext('2d');
      if (!pctx) return;

      const scenicSrc = document.createElement('canvas');
      scenicSrc.width = 960;
      scenicSrc.height = 720;
      const sctx = scenicSrc.getContext('2d');
      if (sctx) {
        drawAuthenticScenicView(sctx, 960, 720, record, assets, 0);
      }

      if (format === 'story') {
        drawStoryCard(postCanvas, pctx, scenicSrc, record, assets);
      } else {
        drawLandscapeCard(postCanvas, pctx, scenicSrc, record, assets);
      }

      const now = new Date(record.created_at || Date.now());
      const pad = (n: number) => n.toString().padStart(2, '0');
      const fileDate = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
      const prefix = format === 'story' ? 'ig-story-running' : 'scenic-postcard';
      const name = `${prefix}-${fileDate}.png`;

      const pngBlob = await new Promise<Blob | null>((resolve) =>
        postCanvas.toBlob((b) => resolve(b), 'image/png')
      );
      if (!pngBlob) return;

      const previewUrl = URL.createObjectURL(pngBlob);
      setReadyToSaveMedia((prev) => {
        if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
        return { blob: pngBlob, name, kind: 'png', previewUrl };
      });
      setFileBlob(pngBlob);
      setFileName(name);

      if (isIOSOrIPadDevice()) {
        const shareResult = await handleNativeSaveOrShare(pngBlob, name, 'png');
        if (shareResult === 'shared') {
          setExportNotice('เปิดเมนูบันทึกแล้ว — กด "Save Image (บันทึกรูปภาพ)" เพื่อเก็บลงอัลบั้ม iPad');
        } else {
          setExportNotice('สร้างภาพ PNG สำเร็จ! กดปุ่มสีเขียวด้านล่าง หรือแตะค้างที่ภาพเพื่อบันทึกลงอัลบั้ม iPad');
        }
      } else {
        triggerBrowserFileDownload(pngBlob, name);
        setExportNotice('ดาวน์โหลดรูปภาพ PNG สำเร็จ');
      }
      setTimeout(() => setExportNotice(null), 5000);
    } catch (err) {
      console.error('Failed to export PNG:', err);
    }
  };

  // Helper: Draw Washi Goshuin Achievement Seal (legible on both dark night skies & daylight)
  function drawPostcardGoshuinSeal(
    pctx: CanvasRenderingContext2D,
    rec: WorkoutRecord,
    centerX: number,
    centerY: number,
    angleRad: number = 0.05
  ) {
    const userAchIds = getUnlockedAchievementIds(rec.user_id);
    const latestAchId = userAchIds[userAchIds.length - 1];
    const latestAch = ACHIEVEMENT_CATALOG.find((a) => a.id === latestAchId);

    const icon = latestAch ? latestAch.icon : '⛩️';
    const title = latestAch ? latestAch.title.slice(0, 12) : 'วิ่งชมวิวสำเร็จ';

    pctx.save();
    pctx.translate(centerX, centerY);
    pctx.rotate(angleRad);

    // Warm Washi paper backing with soft shadow so vermilion ink pops over night sky
    pctx.save();
    pctx.shadowColor = 'rgba(20, 14, 10, 0.24)';
    pctx.shadowBlur = 10;
    pctx.shadowOffsetY = 3;
    pctx.fillStyle = 'rgba(252, 248, 240, 0.94)';
    pctx.beginPath();
    pctx.roundRect(-64, -44, 128, 88, 12);
    pctx.fill();
    pctx.restore();

    pctx.strokeStyle = '#B3392B';
    pctx.lineWidth = 2.4;
    pctx.beginPath();
    pctx.roundRect(-58, -38, 116, 76, 8);
    pctx.stroke();

    pctx.strokeStyle = 'rgba(179, 57, 43, 0.45)';
    pctx.lineWidth = 1.1;
    pctx.beginPath();
    pctx.roundRect(-53, -33, 106, 66, 6);
    pctx.stroke();

    pctx.fillStyle = '#B3392B';
    pctx.font = '900 15px "Noto Serif JP", ui-sans-serif, system-ui, sans-serif';
    pctx.textAlign = 'center';
    pctx.textBaseline = 'middle';
    pctx.fillText(`${icon} 御朱印`, 0, -16);

    pctx.fillStyle = '#2C2621';
    pctx.font = 'bold 11px ui-sans-serif, system-ui, sans-serif';
    pctx.fillText(title, 0, 3);

    pctx.fillStyle = '#B3392B';
    pctx.font = 'bold 8.5px ui-monospace, monospace';
    pctx.fillText('GOSHUIN SEAL', 0, 21);
    pctx.restore();
  }

  // Draw 9:16 Vertical Instagram Story (1080 x 1920)
  function drawStoryCard(
    postCanvas: HTMLCanvasElement,
    pctx: CanvasRenderingContext2D,
    scenicSrc: HTMLCanvasElement,
    rec: WorkoutRecord,
    assets: ScenicAssets | null = cachedAssets
  ) {
    if (postCanvas.width !== 1080 || postCanvas.height !== 1920) {
      postCanvas.width = 1080;
      postCanvas.height = 1920;
    }

    const stageId = overrideStageId || getStageForDistance(rec.distance_meters || 0);
    const stageMeta = POSTCARD_STAGE_META[stageId];
    const runDate = new Date(rec.created_at || Date.now());
    const theme = overrideTheme || getThemeForCurrentTime(runDate);
    const themeLabel =
      theme === 'night'
        ? '🌙 NIGHT RUN'
        : theme === 'sunset'
          ? '🌅 SUNSET GLOW'
          : theme === 'sakura'
            ? '🌸 SAKURA MORNING'
            : '☀️ DAYTIME BREEZE';

    // 1. Warm Cream Washi Cardstock Gradient (#FAF7F2 to #F1E9DC)
    const bgGrad = pctx.createLinearGradient(0, 0, 0, 1920);
    bgGrad.addColorStop(0, '#FAF7F2');
    bgGrad.addColorStop(0.55, '#F6F0E6');
    bgGrad.addColorStop(1, '#EFE6D8');
    pctx.fillStyle = bgGrad;
    pctx.fillRect(0, 0, 1080, 1920);

    // Double outer frame
    pctx.strokeStyle = '#DFD5C6';
    pctx.lineWidth = 3;
    pctx.beginPath();
    pctx.roundRect(28, 28, 1080 - 56, 1920 - 56, 32);
    pctx.stroke();

    pctx.strokeStyle = '#EDE5D8';
    pctx.lineWidth = 1.5;
    pctx.beginPath();
    pctx.roundRect(38, 38, 1080 - 76, 1920 - 76, 26);
    pctx.stroke();

    // 2. Top Editorial Route Header (y = 66..158)
    const photoX = 60;
    const photoW = 960;

    // Stage Pill on top-left
    pctx.fillStyle = stageMeta.softBg;
    pctx.beginPath();
    pctx.roundRect(photoX, 66, 330, 32, 16);
    pctx.fill();
    pctx.strokeStyle = stageMeta.borderColor;
    pctx.lineWidth = 1.2;
    pctx.stroke();

    pctx.textAlign = 'left';
    pctx.textBaseline = 'middle';
    pctx.fillStyle = stageMeta.accent;
    pctx.font = 'bold 13px ui-monospace, monospace';
    pctx.fillText(`${stageMeta.badgeIcon} ${stageMeta.engSub} • ${themeLabel}`, photoX + 14, 82);

    pctx.fillStyle = '#2C2621';
    pctx.font = '900 28px "Cinzel", Georgia, serif';
    pctx.fillText('🌿 TREADMILL SCENIC STUDIO', photoX, 122);

    pctx.fillStyle = '#6E645B';
    pctx.font = 'bold 15px ui-sans-serif, system-ui, sans-serif';
    pctx.fillText(`เส้นทาง${stageMeta.thaiName} • บันทึกความทรงจำการวิ่ง`, photoX, 150);

    // Right Profile Card Pill
    const profCardW = 290;
    const profCardH = 86;
    const profCardX = photoX + photoW - profCardW;
    const profCardY = 68;

    pctx.fillStyle = '#FFFFFF';
    pctx.beginPath();
    pctx.roundRect(profCardX, profCardY, profCardW, profCardH, 22);
    pctx.fill();
    pctx.strokeStyle = '#E6DDD0';
    pctx.lineWidth = 1.5;
    pctx.stroke();

    pctx.textAlign = 'right';
    pctx.textBaseline = 'middle';
    pctx.fillStyle = '#2C2621';
    pctx.font = '900 22px ui-sans-serif, system-ui, sans-serif';
    const runnerLabel = `${rec.user_avatar || '🏃'} ${rec.user_name || 'Runner'}`;
    pctx.fillText(runnerLabel, profCardX + profCardW - 20, profCardY + 30);

    const dateStr = runDate.toLocaleDateString('th-TH', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    pctx.fillStyle = '#8C827A';
    pctx.font = 'bold 13px ui-monospace, monospace';
    pctx.fillText(dateStr, profCardX + profCardW - 20, profCardY + 60);

    // 3. Scenic Photo Viewport (4:3 aspect ratio, 960 x 720)
    const photoY = 174;
    const photoH = 720;

    // Soft elevated drop shadow
    pctx.save();
    pctx.shadowColor = 'rgba(44, 38, 33, 0.14)';
    pctx.shadowBlur = 22;
    pctx.shadowOffsetY = 8;
    pctx.fillStyle = '#1E242B';
    pctx.beginPath();
    pctx.roundRect(photoX, photoY, photoW, photoH, 28);
    pctx.fill();
    pctx.restore();

    // Clip and draw live scenic animation canvas
    pctx.save();
    pctx.beginPath();
    pctx.roundRect(photoX, photoY, photoW, photoH, 28);
    pctx.clip();
    pctx.drawImage(scenicSrc, 0, 0, scenicSrc.width, scenicSrc.height, photoX, photoY, photoW, photoH);

    // Subtle bottom vignette inside photo for badge legibility
    const vigGrad = pctx.createLinearGradient(0, photoY + photoH - 90, 0, photoY + photoH);
    vigGrad.addColorStop(0, 'rgba(15, 20, 28, 0)');
    vigGrad.addColorStop(1, 'rgba(15, 20, 28, 0.38)');
    pctx.fillStyle = vigGrad;
    pctx.fillRect(photoX, photoY + photoH - 90, photoW, 90);
    pctx.restore();

    // Outer frame & inner gold-ivory hairline
    pctx.strokeStyle = '#D5C9B8';
    pctx.lineWidth = 2.5;
    pctx.beginPath();
    pctx.roundRect(photoX, photoY, photoW, photoH, 28);
    pctx.stroke();

    pctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    pctx.lineWidth = 1.2;
    pctx.beginPath();
    pctx.roundRect(photoX + 4, photoY + 4, photoW - 8, photoH - 8, 24);
    pctx.stroke();

    // 3.1 Top-Right Postal Seal Stamp (Regional Eki-Stamp Medallion)
    drawPostcardRegionalStamp(pctx, assets, stageId, rec.created_at, photoX + photoW - 84, photoY + 82, 58, -0.06);

    // 3.2 Top-Left Washi Goshuin Achievement Seal
    drawPostcardGoshuinSeal(pctx, rec, photoX + 92, photoY + 74, 0.05);

    // 3.3 Bottom-Left Live Scenic Route Caption Pill inside photo
    const routeCaption =
      stageId === 'kamakura'
        ? '🚃 ทางรถไฟสายเอโนะเด็น • วิวภูเขาไฟฟูจิ & ชายฝั่งโชนัน'
        : stageId === 'kyoto'
          ? '⛩️ ป่าไผ่อาราชิยามะ • เจดีย์ยาซากะ & ศาลเจ้าเกียวโต'
          : stageId === 'hokkaido'
            ? '🌸 เนินลาเวนเดอร์บิเอะ • โรงนากังหันลม & ภูเขาโยเทอิ'
            : '🗼 โตเกียวทาวเวอร์ • แสงสีชินจูกุ & ซุ้มราเม็งยะไต';

    pctx.save();
    pctx.fillStyle = 'rgba(250, 247, 242, 0.90)';
    pctx.beginPath();
    pctx.roundRect(photoX + 22, photoY + photoH - 52, 430, 34, 17);
    pctx.fill();
    pctx.strokeStyle = 'rgba(217, 207, 191, 0.8)';
    pctx.lineWidth = 1;
    pctx.stroke();

    pctx.textAlign = 'left';
    pctx.textBaseline = 'middle';
    pctx.fillStyle = '#2C2621';
    pctx.font = 'bold 13px ui-sans-serif, system-ui, sans-serif';
    pctx.fillText(routeCaption, photoX + 36, photoY + photoH - 35);
    pctx.restore();

    // 3.4 Bottom-Right Checkpoint Counter & Latest Aid Station Pill inside photo
    drawPhotoCheckpointBadge(
      pctx,
      rec.distance_meters,
      photoX + photoW - 22,
      photoY + photoH - 35,
      458,
      12.5,
      34,
      stageMeta.accent
    );

    // 4. Hero Primary Distance & Stage Progress Card (y = 916..1152)
    const heroY = 916;
    const heroH = 236;
    pctx.fillStyle = '#FFFFFF';
    pctx.beginPath();
    pctx.roundRect(photoX, heroY, photoW, heroH, 24);
    pctx.fill();

    pctx.strokeStyle = '#E6DDD0';
    pctx.lineWidth = 1.5;
    pctx.stroke();

    pctx.fillStyle = stageMeta.accent;
    pctx.beginPath();
    pctx.roundRect(photoX, heroY, photoW, 7, [24, 24, 0, 0]);
    pctx.fill();

    pctx.textAlign = 'left';
    pctx.textBaseline = 'top';
    pctx.fillStyle = '#7A6E65';
    pctx.font = 'bold 15px ui-sans-serif, system-ui, sans-serif';
    pctx.fillText('TOTAL DISTANCE • ระยะทางวิ่งสะสม', photoX + 34, heroY + 24);

    const distKmVal = rec.distance_meters / 1000;
    const distStr = distKmVal.toFixed(2);
    pctx.fillStyle = '#2C2621';
    pctx.font = '900 92px ui-monospace, monospace';
    pctx.fillText(distStr, photoX + 30, heroY + 52);

    const numWidth = pctx.measureText(distStr).width;
    pctx.fillStyle = stageMeta.accent;
    pctx.font = '900 34px ui-sans-serif, system-ui, sans-serif';
    pctx.fillText('KM', photoX + 34 + numWidth + 14, heroY + 100);

    // 4.1 4-Stage Mini Route Progress Chips along bottom-left of Hero Card
    const stagesList: readonly { id: 'kamakura' | 'kyoto' | 'hokkaido' | 'tokyo'; label: string; range: string }[] = [
      { id: 'kamakura', label: '🌊 คามาคุระ', range: '0-2.5k' },
      { id: 'kyoto', label: '⛩️ เกียวโต', range: '2.5-5k' },
      { id: 'hokkaido', label: '🌸 ฮอกไกโด', range: '5-7.5k' },
      { id: 'tokyo', label: '🗼 โตเกียว', range: '7.5k+' },
    ];
    const chipStartX = photoX + 34;
    const chipY = heroY + 172;
    const chipW = 140;
    const chipH = 40;
    const chipGap = 10;

    stagesList.forEach((st, idx) => {
      const cx = chipStartX + idx * (chipW + chipGap);
      const isActive = st.id === stageId;
      pctx.fillStyle = isActive ? stageMeta.softBg : '#F7F3EC';
      pctx.beginPath();
      pctx.roundRect(cx, chipY, chipW, chipH, 12);
      pctx.fill();
      pctx.strokeStyle = isActive ? stageMeta.accent : '#E6DDD0';
      pctx.lineWidth = isActive ? 1.8 : 1;
      pctx.stroke();

      pctx.textAlign = 'center';
      pctx.textBaseline = 'middle';
      pctx.fillStyle = isActive ? stageMeta.accent : '#7A6E65';
      pctx.font = isActive ? 'bold 12px ui-sans-serif, system-ui, sans-serif' : '600 11.5px ui-sans-serif, system-ui, sans-serif';
      pctx.fillText(st.label, cx + chipW / 2, chipY + 14);

      pctx.fillStyle = isActive ? '#2C2621' : '#9E9388';
      pctx.font = 'bold 9.5px ui-monospace, monospace';
      pctx.fillText(st.range, cx + chipW / 2, chipY + 29);
    });

    // 4.2 Calorie Omiyage Reward Ticket inside Hero Card (right side, properly centered)
    const calReward = getCalorieReward(rec.calories_burned);
    const badgeW = 285;
    const badgeH = 186;
    const badgeX = photoX + photoW - badgeW - 26;
    const badgeY = heroY + 26;

    pctx.fillStyle = '#FDF6EA';
    pctx.beginPath();
    pctx.roundRect(badgeX, badgeY, badgeW, badgeH, 20);
    pctx.fill();
    pctx.strokeStyle = '#EED8B3';
    pctx.lineWidth = 1.5;
    pctx.stroke();

    // Top tag inside Calorie ticket
    pctx.fillStyle = '#F5E4C3';
    pctx.beginPath();
    pctx.roundRect(badgeX + 42, badgeY + 12, badgeW - 84, 24, 12);
    pctx.fill();
    pctx.textAlign = 'center';
    pctx.textBaseline = 'middle';
    pctx.fillStyle = '#8C5818';
    pctx.font = 'bold 11px ui-monospace, monospace';
    pctx.fillText('🍱 CALORIE REWARD', badgeX + badgeW / 2, badgeY + 24);

    // Centered emoji
    pctx.font = '48px ui-sans-serif, system-ui, sans-serif';
    pctx.fillText(calReward.emoji, badgeX + badgeW / 2, badgeY + 76);

    // Food name & kcal pill
    pctx.fillStyle = '#7C4D12';
    pctx.font = 'bold 16px ui-sans-serif, system-ui, sans-serif';
    pctx.fillText(calReward.foodName, badgeX + badgeW / 2, badgeY + 126);

    pctx.fillStyle = '#FFFFFF';
    pctx.beginPath();
    pctx.roundRect(badgeX + 34, badgeY + 146, badgeW - 68, 26, 13);
    pctx.fill();
    pctx.fillStyle = '#B86B14';
    pctx.font = 'bold 12.5px ui-sans-serif, system-ui, sans-serif';
    pctx.fillText(`🔥 เบิร์นเทียบเท่า ~${calReward.thresholdKcal} kcal`, badgeX + badgeW / 2, badgeY + 159);

    // 5. 4-Column Telemetry Cockpit Grid (Time, Pace, Speed, Calories) (y = 1172..1346)
    const subGridY = 1172;
    const subCardGap = 16;
    const subCardW = (photoW - subCardGap * 3) / 4;
    const subCardH = 172;

    const subMetrics = [
      {
        icon: '⏱️',
        label: 'เวลาวิ่ง (TIME)',
        val: formatDuration(rec.duration_seconds),
        unit: 'นาที : วินาที',
        color: '#2C2621',
        accent: '#3B664E',
      },
      {
        icon: '⚡',
        label: 'เพซเฉลี่ย (PACE)',
        val: formatPace(rec.avg_speed_kmh > 0.5 ? 60 / rec.avg_speed_kmh : 0),
        unit: 'นาที / กม.',
        color: '#9A641F',
        accent: '#D49B38',
      },
      {
        icon: '🏃',
        label: 'สปีดเฉลี่ย (SPEED)',
        val: rec.avg_speed_kmh.toFixed(1),
        unit: `km/h (สูงสุด ${rec.max_speed_kmh.toFixed(1)})`,
        color: '#2B5B84',
        accent: '#3B7EA1',
      },
      {
        icon: '🔥',
        label: 'แคลอรี (KCAL)',
        val: `${Math.round(rec.calories_burned)}`,
        unit: `kcal • ไขมัน ${rec.fat_grams_burned.toFixed(1)}g`,
        color: '#C46849',
        accent: '#D96B43',
      },
    ];

    subMetrics.forEach((m, idx) => {
      const cx = photoX + idx * (subCardW + subCardGap);
      pctx.fillStyle = '#FFFFFF';
      pctx.beginPath();
      pctx.roundRect(cx, subGridY, subCardW, subCardH, 20);
      pctx.fill();
      pctx.strokeStyle = '#E6DDD0';
      pctx.lineWidth = 1.5;
      pctx.stroke();

      // Top accent bar on each telemetry card
      pctx.fillStyle = m.accent;
      pctx.beginPath();
      pctx.roundRect(cx, subGridY, subCardW, 5, [20, 20, 0, 0]);
      pctx.fill();

      pctx.textAlign = 'center';
      pctx.textBaseline = 'top';
      pctx.fillStyle = '#7A6E65';
      pctx.font = 'bold 12.5px ui-sans-serif, system-ui, sans-serif';
      pctx.fillText(`${m.icon} ${m.label}`, cx + subCardW / 2, subGridY + 22);

      pctx.fillStyle = m.color;
      pctx.font = '900 40px ui-monospace, monospace';
      pctx.fillText(m.val, cx + subCardW / 2, subGridY + 62);

      pctx.fillStyle = '#8C827A';
      pctx.font = 'bold 11.5px ui-sans-serif, system-ui, sans-serif';
      pctx.fillText(m.unit, cx + subCardW / 2, subGridY + 128);
    });

    // 6. Journey Story Narrative Card — Structured 2x2 Eki-Note Bento Grid (y = 1364..1674)
    const storyCardY = 1364;
    const storyCardH = 306;

    pctx.fillStyle = '#FFFFFF';
    pctx.beginPath();
    pctx.roundRect(photoX, storyCardY, photoW, storyCardH, 24);
    pctx.fill();

    pctx.strokeStyle = '#E6DDD0';
    pctx.lineWidth = 1.5;
    pctx.stroke();

    // Header inside Journey Memories card
    pctx.textAlign = 'left';
    pctx.textBaseline = 'middle';
    pctx.fillStyle = '#2C2621';
    pctx.font = 'bold 20px "Cinzel", Georgia, serif';
    pctx.fillText('📖 JOURNEY MEMORIES • บันทึกการออกกำลังกาย', photoX + 30, storyCardY + 38);

    // Right status pill
    pctx.fillStyle = '#EAF2EC';
    pctx.beginPath();
    pctx.roundRect(photoX + photoW - 210, storyCardY + 22, 180, 32, 16);
    pctx.fill();
    pctx.textAlign = 'center';
    pctx.fillStyle = '#2D6A4F';
    pctx.font = 'bold 12px ui-monospace, monospace';
    pctx.fillText('✓ VERIFIED WORKOUT', photoX + photoW - 120, storyCardY + 38);

    // Divider line
    pctx.strokeStyle = '#F0EAE1';
    pctx.lineWidth = 1.2;
    pctx.beginPath();
    pctx.moveTo(photoX + 30, storyCardY + 66);
    pctx.lineTo(photoX + photoW - 30, storyCardY + 66);
    pctx.stroke();

    // 2x2 Bento sub-cards inside Journey Memories
    const bentoW = (photoW - 60 - 18) / 2;
    const bentoH = 96;
    const bentoItems = [
      {
        col: 0,
        row: 0,
        icon: '📍',
        label: 'โปรแกรมการฝึกซ้อม (PROGRAM)',
        value: rec.program_name || 'Free Run (วิ่งอิสระ)',
        accent: '#3B664E',
      },
      {
        col: 1,
        row: 0,
        icon: '🏃',
        label: 'ผู้ฝึกซ้อม & น้ำหนักตัว (ATHLETE)',
        value: `${rec.user_name || 'Runner'}${rec.user_weight_kg ? ` • น้ำหนัก ${rec.user_weight_kg} kg` : ''}`,
        accent: '#2C2621',
      },
      {
        col: 0,
        row: 1,
        icon: '⛰️',
        label: 'ความชัน & ไต่ระดับ (ELEVATION GAIN)',
        value: `ไต่ระดับ +${Math.round(rec.elevation_gain_meters)} m • ชันสูงสุด ${rec.max_incline}%`,
        accent: '#9A641F',
      },
      {
        col: 1,
        row: 1,
        icon: '🔥',
        label: 'เผาผลาญไขมัน & ความเร็วสูงสุด (PEAK)',
        value: `สลายไขมัน ${rec.fat_grams_burned.toFixed(1)} g • สูงสุด ${rec.max_speed_kmh.toFixed(1)} km/h`,
        accent: '#B85737',
      },
    ];

    bentoItems.forEach((b) => {
      const bx = photoX + 30 + b.col * (bentoW + 18);
      const by = storyCardY + 82 + b.row * (bentoH + 14);

      pctx.fillStyle = '#FAF7F2';
      pctx.beginPath();
      pctx.roundRect(bx, by, bentoW, bentoH, 16);
      pctx.fill();
      pctx.strokeStyle = '#EAE2D6';
      pctx.lineWidth = 1.2;
      pctx.stroke();

      pctx.textAlign = 'left';
      pctx.textBaseline = 'top';
      pctx.fillStyle = '#8C827A';
      pctx.font = 'bold 12px ui-sans-serif, system-ui, sans-serif';
      pctx.fillText(`${b.icon} ${b.label}`, bx + 20, by + 18);

      pctx.fillStyle = b.accent;
      pctx.font = 'bold 18px ui-sans-serif, system-ui, sans-serif';
      pctx.fillText(b.value, bx + 20, by + 48);
    });

    // 6.5 Aid Stations & Checkpoint Memories Strip (y = 1684..1768)
    const { passedCps, latestCp, nextTarget } = summarizeWorkoutCheckpoints(rec.distance_meters);
    const aidBarY = 1684;
    const aidBarH = 84;

    pctx.fillStyle = '#FFFFFF';
    pctx.beginPath();
    pctx.roundRect(photoX, aidBarY, photoW, aidBarH, 20);
    pctx.fill();
    pctx.strokeStyle = '#E6DDD0';
    pctx.lineWidth = 1.5;
    pctx.stroke();

    // Left accent strip
    pctx.fillStyle = stageMeta.accent;
    pctx.beginPath();
    pctx.roundRect(photoX, aidBarY, 7, aidBarH, [20, 0, 0, 20]);
    pctx.fill();

    // Left text column (eyebrow + latest treat or next station)
    pctx.textAlign = 'left';
    pctx.textBaseline = 'middle';
    pctx.fillStyle = '#8C827A';
    pctx.font = 'bold 12px ui-sans-serif, system-ui, sans-serif';
    pctx.fillText(
      `📍 จุดแวะพัก & ของว่างระหว่างทาง (AID STATIONS • ${passedCps.length}/${SCENIC_CHECKPOINTS.length} จุด)`,
      photoX + 28,
      aidBarY + 26
    );

    pctx.fillStyle = '#2C2621';
    pctx.font = 'bold 17px ui-sans-serif, system-ui, sans-serif';
    const aidMainText =
      passedCps.length > 0 && latestCp
        ? `${latestCp.aidStationTreat.emoji} ล่าสุด: ${latestCp.label} • ของว่าง: ${latestCp.aidStationTreat.name}`
        : nextTarget
          ? `${nextTarget.checkpoint.aidStationTreat.emoji} ด่านถัดไป: ${nextTarget.checkpoint.label} (${nextTarget.checkpoint.km.toFixed(1)} km)`
          : '✨ เส้นทาง 12 จุดแวะพักทั่วญี่ปุ่น';
    pctx.fillText(fitCanvasText(pctx, aidMainText, 580), photoX + 28, aidBarY + 55);

    // Right circular Aid Treat medallions (max 6 visible)
    const rightAnchorX = photoX + photoW - 22;
    const midY = aidBarY + aidBarH / 2;
    if (passedCps.length > 0) {
      const maxSlots = 6;
      const overflowCount = passedCps.length > maxSlots ? passedCps.length - (maxSlots - 1) : 0;
      const shownCps = overflowCount > 0 ? passedCps.slice(-(maxSlots - 1)) : passedCps;
      const tokenRadius = 19;
      const stepX = 44;

      if (overflowCount > 0) {
        const cx = rightAnchorX - tokenRadius;
        pctx.fillStyle = stageMeta.softBg;
        pctx.beginPath();
        pctx.arc(cx, midY, tokenRadius, 0, Math.PI * 2);
        pctx.fill();
        pctx.strokeStyle = stageMeta.borderColor;
        pctx.lineWidth = 1.2;
        pctx.stroke();

        pctx.textAlign = 'center';
        pctx.textBaseline = 'middle';
        pctx.fillStyle = stageMeta.accent;
        pctx.font = 'bold 12px ui-monospace, monospace';
        pctx.fillText(`+${overflowCount}`, cx, midY + 1);
      }

      shownCps.forEach((cp, idx) => {
        const slotIndexFromRight = (overflowCount > 0 ? 1 : 0) + (shownCps.length - 1 - idx);
        const cx = rightAnchorX - tokenRadius - slotIndexFromRight * stepX;

        pctx.fillStyle = '#FDF7EC';
        pctx.beginPath();
        pctx.arc(cx, midY, tokenRadius, 0, Math.PI * 2);
        pctx.fill();
        pctx.strokeStyle = cp.stageBorder;
        pctx.lineWidth = 1.4;
        pctx.stroke();

        pctx.textAlign = 'center';
        pctx.textBaseline = 'middle';
        pctx.font = '20px ui-sans-serif, system-ui, sans-serif';
        pctx.fillText(cp.aidStationTreat.emoji, cx, midY + 1);
      });
    } else {
      const badgeW = 190;
      const badgeX = rightAnchorX - badgeW;
      pctx.fillStyle = '#FAF7F2';
      pctx.beginPath();
      pctx.roundRect(badgeX, midY - 18, badgeW, 36, 18);
      pctx.fill();
      pctx.strokeStyle = '#E6DDD0';
      pctx.lineWidth = 1;
      pctx.stroke();

      pctx.textAlign = 'center';
      pctx.textBaseline = 'middle';
      pctx.fillStyle = '#7A6E65';
      pctx.font = 'bold 12.5px ui-sans-serif, system-ui, sans-serif';
      pctx.fillText(
        nextTarget
          ? `เป้าหมายแรก ${nextTarget.checkpoint.km.toFixed(1)} km`
          : '0 / 12 จุดแวะพัก',
        badgeX + badgeW / 2,
        midY
      );
    }

    // 7. Footer Watermark (Safe from bottom IG text field)
    pctx.textAlign = 'center';
    pctx.textBaseline = 'middle';
    pctx.fillStyle = '#9A8F84';
    pctx.font = 'italic 15px ui-sans-serif, system-ui, sans-serif';
    pctx.fillText('Treadmill Scenic Studio — Japanese Goshuin & Workout Memories Edition • ออกกำลังกายไม่มีเบื่อ', 540, 1808);
  }

  // Draw 3:2 Classic Landscape Postcard (1200 x 800)
  function drawLandscapeCard(
    postCanvas: HTMLCanvasElement,
    pctx: CanvasRenderingContext2D,
    scenicSrc: HTMLCanvasElement,
    rec: WorkoutRecord,
    assets: ScenicAssets | null = cachedAssets
  ) {
    if (postCanvas.width !== 1200 || postCanvas.height !== 800) {
      postCanvas.width = 1200;
      postCanvas.height = 800;
    }

    const stageId = overrideStageId || getStageForDistance(rec.distance_meters || 0);
    const stageMeta = POSTCARD_STAGE_META[stageId];
    const calReward = getCalorieReward(rec.calories_burned);

    // 1. Warm Washi Postcard Base Canvas
    const bgGrad = pctx.createLinearGradient(0, 0, 0, 800);
    bgGrad.addColorStop(0, '#FAF7F2');
    bgGrad.addColorStop(1, '#F2EAE0');
    pctx.fillStyle = bgGrad;
    pctx.fillRect(0, 0, 1200, 800);

    // Double ornamental postcard border
    pctx.strokeStyle = '#DFD5C6';
    pctx.lineWidth = 2.5;
    pctx.beginPath();
    pctx.roundRect(18, 18, 1164, 764, 24);
    pctx.stroke();

    pctx.strokeStyle = '#EDE5D8';
    pctx.lineWidth = 1.2;
    pctx.beginPath();
    pctx.roundRect(26, 26, 1148, 748, 20);
    pctx.stroke();

    // 2. Main Scenic Photo Inset (Rounded 22px)
    const photoX = 44;
    const photoY = 38;
    const photoW = 1112;
    const photoH = 548;

    pctx.save();
    pctx.shadowColor = 'rgba(44, 38, 33, 0.14)';
    pctx.shadowBlur = 18;
    pctx.shadowOffsetY = 6;
    pctx.fillStyle = '#1E242B';
    pctx.beginPath();
    pctx.roundRect(photoX, photoY, photoW, photoH, 22);
    pctx.fill();
    pctx.restore();

    pctx.save();
    pctx.beginPath();
    pctx.roundRect(photoX, photoY, photoW, photoH, 22);
    pctx.clip();
    pctx.drawImage(scenicSrc, 0, 0, scenicSrc.width, scenicSrc.height, photoX, photoY, photoW, photoH);

    // Subtle bottom gradient inside photo
    const vigGrad = pctx.createLinearGradient(0, photoY + photoH - 75, 0, photoY + photoH);
    vigGrad.addColorStop(0, 'rgba(15, 20, 28, 0)');
    vigGrad.addColorStop(1, 'rgba(15, 20, 28, 0.35)');
    pctx.fillStyle = vigGrad;
    pctx.fillRect(photoX, photoY + photoH - 75, photoW, 75);
    pctx.restore();

    pctx.strokeStyle = '#D5C9B8';
    pctx.lineWidth = 2;
    pctx.beginPath();
    pctx.roundRect(photoX, photoY, photoW, photoH, 22);
    pctx.stroke();

    // 3.1 Top-Right Regional Eki-Stamp Medallion
    drawPostcardRegionalStamp(pctx, assets, stageId, rec.created_at, photoX + photoW - 76, photoY + 72, 52, -0.07);

    // 3.2 Top-Left Washi Goshuin Achievement Seal
    drawPostcardGoshuinSeal(pctx, rec, photoX + 86, photoY + 66, 0.05);

    // 3.3 Bottom-Left Stage Route Badge inside photo
    pctx.save();
    pctx.fillStyle = 'rgba(250, 247, 242, 0.92)';
    pctx.beginPath();
    pctx.roundRect(photoX + 18, photoY + photoH - 46, 370, 30, 15);
    pctx.fill();
    pctx.textAlign = 'left';
    pctx.textBaseline = 'middle';
    pctx.fillStyle = stageMeta.accent;
    pctx.font = 'bold 12px ui-sans-serif, system-ui, sans-serif';
    pctx.fillText(`${stageMeta.badgeIcon} ${stageMeta.thaiName} • ${stageMeta.engSub}`, photoX + 30, photoY + photoH - 31);
    pctx.restore();

    // 3.4 Bottom-Right Checkpoint Counter & Latest Aid Station Pill inside photo
    drawPhotoCheckpointBadge(
      pctx,
      rec.distance_meters,
      photoX + photoW - 18,
      photoY + photoH - 31,
      660,
      12,
      30,
      stageMeta.accent
    );

    // 4. Bottom Travelogue & Telemetry Deck (y = 602..750, height = 148)
    const deckY = 602;
    const deckH = 148;
    const leftCardW = 516;

    // 4.1 Left Travelogue Bento Card
    pctx.fillStyle = '#FFFFFF';
    pctx.beginPath();
    pctx.roundRect(photoX, deckY, leftCardW, deckH, 18);
    pctx.fill();
    pctx.strokeStyle = '#E6DDD0';
    pctx.lineWidth = 1.5;
    pctx.stroke();

    pctx.fillStyle = stageMeta.accent;
    pctx.beginPath();
    pctx.roundRect(photoX, deckY, leftCardW, 5, [18, 18, 0, 0]);
    pctx.fill();

    // Title + Date
    pctx.textAlign = 'left';
    pctx.textBaseline = 'middle';
    pctx.fillStyle = '#2C2621';
    pctx.font = 'bold 21px "Cinzel", Georgia, serif';
    pctx.fillText('🌿 JOURNEY MEMORIES', photoX + 22, deckY + 30);

    const dateStr = new Date(rec.created_at || Date.now()).toLocaleDateString('th-TH', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    pctx.textAlign = 'right';
    pctx.fillStyle = '#8C827A';
    pctx.font = 'bold 11.5px ui-monospace, monospace';
    pctx.fillText(dateStr, photoX + leftCardW - 20, deckY + 30);

    // Program & Runner info row
    pctx.textAlign = 'left';
    pctx.fillStyle = '#4A3F37';
    pctx.font = 'bold 13.5px ui-sans-serif, system-ui, sans-serif';
    pctx.fillText(
      `📍 ${rec.program_name || 'Free Run'}   •   🏃 ${rec.user_name || 'Runner'}${rec.user_weight_kg ? ` (${rec.user_weight_kg} kg)` : ''}`,
      photoX + 22,
      deckY + 66
    );

    // Bottom 2 pills inside Left Card: Elevation Pill + Calorie Food Reward Pill
    const pillY = deckY + 92;
    const pillH = 38;
    const pill1W = 228;
    const pill2W = leftCardW - 44 - pill1W - 10;

    pctx.fillStyle = '#F7F3EC';
    pctx.beginPath();
    pctx.roundRect(photoX + 22, pillY, pill1W, pillH, 11);
    pctx.fill();
    pctx.strokeStyle = '#E6DDD0';
    pctx.lineWidth = 1;
    pctx.stroke();

    pctx.textAlign = 'center';
    pctx.fillStyle = '#5A5047';
    pctx.font = 'bold 11.5px ui-sans-serif, system-ui, sans-serif';
    pctx.fillText(`⛰️ ชันสูงสุด ${rec.max_incline}% (+${Math.round(rec.elevation_gain_meters)}m)`, photoX + 22 + pill1W / 2, pillY + pillH / 2);

    pctx.fillStyle = '#FDF6EA';
    pctx.beginPath();
    pctx.roundRect(photoX + 22 + pill1W + 10, pillY, pill2W, pillH, 11);
    pctx.fill();
    pctx.strokeStyle = '#EED8B3';
    pctx.stroke();

    pctx.fillStyle = '#8C5818';
    pctx.font = 'bold 11.5px ui-sans-serif, system-ui, sans-serif';
    pctx.fillText(
      `${calReward.emoji} ${calReward.foodName} (~${calReward.thresholdKcal} kcal)`,
      photoX + 22 + pill1W + 10 + pill2W / 2,
      pillY + pillH / 2
    );

    // 4.2 Right Side: 4 Rich Telemetry Stat Pods (filling x = 574..1156)
    const statStartX = photoX + leftCardW + 14;
    const statGap = 12;
    const statCardW = (photoW - leftCardW - 14 - statGap * 3) / 4;
    const statCardH = deckH;

    const statCards = [
      {
        icon: '📍',
        label: 'ระยะทาง',
        value: `${(rec.distance_meters / 1000).toFixed(2)}`,
        unit: 'กิโลเมตร (KM)',
        color: '#2E6F65',
        accent: '#3B664E',
      },
      {
        icon: '⏱️',
        label: 'เวลาวิ่ง',
        value: formatDuration(rec.duration_seconds),
        unit: 'นาที : วินาที',
        color: '#2C2621',
        accent: '#5A5047',
      },
      {
        icon: '⚡',
        label: 'เพซเฉลี่ย',
        value: formatPace(rec.avg_speed_kmh > 0.5 ? 60 / rec.avg_speed_kmh : 0),
        unit: `/km • ${rec.avg_speed_kmh.toFixed(1)} km/h`,
        color: '#9A641F',
        accent: '#D49B38',
      },
      {
        icon: '🔥',
        label: 'แคลอรี',
        value: `${Math.round(rec.calories_burned)}`,
        unit: `kcal • ไขมัน ${rec.fat_grams_burned.toFixed(1)}g`,
        color: '#B85737',
        accent: '#C46849',
      },
    ];

    statCards.forEach((c, idx) => {
      const cx = statStartX + idx * (statCardW + statGap);
      const cy = deckY;

      pctx.fillStyle = '#FFFFFF';
      pctx.beginPath();
      pctx.roundRect(cx, cy, statCardW, statCardH, 18);
      pctx.fill();

      pctx.strokeStyle = '#E6DDD0';
      pctx.lineWidth = 1.5;
      pctx.stroke();

      pctx.fillStyle = c.accent;
      pctx.beginPath();
      pctx.roundRect(cx, cy, statCardW, 5, [18, 18, 0, 0]);
      pctx.fill();

      pctx.textAlign = 'center';
      pctx.textBaseline = 'top';
      pctx.fillStyle = '#7A6E65';
      pctx.font = 'bold 12px ui-sans-serif, system-ui, sans-serif';
      pctx.fillText(`${c.icon} ${c.label}`, cx + statCardW / 2, cy + 20);

      pctx.fillStyle = c.color;
      pctx.font = '900 30px ui-monospace, monospace';
      pctx.fillText(c.value, cx + statCardW / 2, cy + 54);

      pctx.fillStyle = '#8C827A';
      pctx.font = 'bold 10.5px ui-sans-serif, system-ui, sans-serif';
      pctx.fillText(c.unit, cx + statCardW / 2, cy + 108);
    });

    const { passedCps, nextTarget } = summarizeWorkoutCheckpoints(rec.distance_meters);
    pctx.textAlign = 'left';
    pctx.textBaseline = 'middle';
    pctx.fillStyle = '#7A6E65';
    pctx.font = 'bold 11px ui-sans-serif, system-ui, sans-serif';
    const landscapeAidSummary =
      passedCps.length > 0
        ? `📍 จุดแวะพักที่ผ่าน (${passedCps.length}/${SCENIC_CHECKPOINTS.length}): ${passedCps.map((cp) => cp.aidStationTreat.emoji).join(' ')}`
        : nextTarget
          ? `📍 ด่านแวะพักแรก: ${nextTarget.checkpoint.aidStationTreat.emoji} ${nextTarget.checkpoint.label} (${nextTarget.checkpoint.km.toFixed(1)} km)`
          : '';
    if (landscapeAidSummary) {
      pctx.fillText(fitCanvasText(pctx, landscapeAidSummary, 600), 48, 764);
    }

    pctx.fillStyle = '#A89D90';
    pctx.font = 'italic 10.5px ui-sans-serif, system-ui, sans-serif';
    pctx.textAlign = 'right';
    pctx.textBaseline = 'middle';
    pctx.fillText('Treadmill Scenic Studio — Authentic Japanese Scenic Run Edition', 1154, 764);
  }

  // Draw Authentic Scenic Illustration with Real Game Assets and Smooth Animation Time
  function drawAuthenticScenicView(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    rec: WorkoutRecord,
    assets: ScenicAssets,
    animTime: number = 0
  ) {
    const date = new Date(rec.created_at || Date.now());
    const theme = overrideTheme || getThemeForCurrentTime(date);
    const stageId = overrideStageId || getStageForDistance(rec.distance_meters || 0);

    // 1. SKY GRADIENT
    const skyGrad = ctx.createLinearGradient(0, 0, 0, height * 0.65);
    let sunColor = '#FFA07A';
    let sunGlow = 'rgba(255, 160, 122, 0.4)';
    let isNight = false;

    if (theme === 'sunset') {
      skyGrad.addColorStop(0, '#B84A39');
      skyGrad.addColorStop(0.35, '#E07A5F');
      skyGrad.addColorStop(0.7, '#F4A261');
      skyGrad.addColorStop(1, '#E9C46A');
      sunColor = '#FDE24F';
      sunGlow = 'rgba(253, 226, 79, 0.45)';
    } else if (theme === 'night') {
      isNight = true;
      skyGrad.addColorStop(0, '#151932');
      skyGrad.addColorStop(0.5, '#24224A');
      skyGrad.addColorStop(1, '#3E3765');
      sunColor = '#FEF08A';
      sunGlow = 'rgba(254, 240, 138, 0.3)';
    } else if (theme === 'sakura') {
      skyGrad.addColorStop(0, '#D48175');
      skyGrad.addColorStop(0.4, '#F3B4A6');
      skyGrad.addColorStop(0.8, '#FCE4EC');
      skyGrad.addColorStop(1, '#FFF1F5');
      sunColor = '#FFAA95';
      sunGlow = 'rgba(255, 170, 149, 0.4)';
    } else {
      // Countryside / Daytime
      skyGrad.addColorStop(0, '#4A8094');
      skyGrad.addColorStop(0.5, '#7BA7B8');
      skyGrad.addColorStop(1, '#C7DFE8');
      sunColor = '#FFF5B8';
      sunGlow = 'rgba(255, 245, 184, 0.45)';
    }

    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, height);

    // 2. STARS (Night) with natural scattered constellation hash (no collinear diagonal artifacts)
    if (isNight) {
      for (let i = 0; i < 56; i++) {
        const rx = Math.abs(Math.sin(i * 127.1 + 311.7) * 43758.5453) % 1;
        const ry = Math.abs(Math.sin(i * 269.5 + 183.3) * 28461.9173) % 1;
        const sx = rx * width;
        const sy = ry * (height * 0.48);
        const sr = i % 7 === 0 ? 2.1 : i % 3 === 0 ? 1.5 : 1.0;
        const starAlpha = 0.35 + 0.65 * Math.abs(Math.sin(animTime * 2.4 + i * 1.7));
        ctx.save();
        ctx.globalAlpha = starAlpha;
        ctx.fillStyle = i % 7 === 0 ? '#FEF08A' : '#FFFFFF';
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
        if (i % 9 === 0) {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(sx - 4.5, sy);
          ctx.lineTo(sx + 4.5, sy);
          ctx.moveTo(sx, sy - 4.5);
          ctx.lineTo(sx, sy + 4.5);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // 3. SUN / MOON
    const celestialX = width * 0.74;
    const celestialY = height * 0.22;
    if (isNight && assets.bgMoonCrescent) {
      const moonSize = 56;
      const moonTwinkle = 0.5 + 0.5 * Math.sin(animTime * 1.8);
      ctx.save();
      const moonPulse = 16 + Math.sin(animTime * 2) * 4;
      ctx.filter = `drop-shadow(0 0 ${moonPulse}px rgba(254, 240, 138, 0.6))`;
      // PixelLab 8x8 moon: cross-fade sparkled cell (1,0) over plain crescent (0,0)
      drawSprite(ctx, assets.bgMoonCrescent, 8, 8, 0, 0, celestialX - moonSize / 2, celestialY - moonSize / 2, moonSize, moonSize);
      ctx.globalAlpha = 0.25 + 0.75 * moonTwinkle;
      drawSprite(ctx, assets.bgMoonCrescent, 8, 8, 1, 0, celestialX - moonSize / 2, celestialY - moonSize / 2, moonSize, moonSize);
      ctx.restore();
    } else if (theme === 'sunset' && assets.bgSunSunset) {
      const sunSize = 108;
      const glowRadius = 82 + Math.sin(animTime * 1.5) * 5;
      const glow = ctx.createRadialGradient(celestialX, celestialY, 14, celestialX, celestialY, glowRadius);
      glow.addColorStop(0, sunGlow);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(celestialX, celestialY, glowRadius, 0, Math.PI * 2);
      ctx.fill();
      drawSprite(ctx, assets.bgSunSunset, 4, 4, 2, 1, celestialX - sunSize / 2, celestialY - sunSize / 2, sunSize, sunSize);
    } else {
      const glowRadius = 65 + Math.sin(animTime * 2) * 5;
      const glow = ctx.createRadialGradient(celestialX, celestialY, 15, celestialX, celestialY, glowRadius);
      glow.addColorStop(0, sunGlow);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(celestialX, celestialY, glowRadius, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = sunColor;
      ctx.beginPath();
      ctx.arc(celestialX, celestialY, 30, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. FLUFFY CLOUDS with gentle drift (4 shapes from 2x2 pixel-art sheet)
    if (assets.bgCloud) {
      const cloudPositions = [
        { origX: width * 0.10, y: height * 0.08, w: 120, h: 120, col: 0, row: 0, alpha: isNight ? 0.62 : 0.85, speed: 0.8 },
        { origX: width * 0.50, y: height * 0.12, w: 108, h: 108, col: 1, row: 0, alpha: isNight ? 0.55 : 0.78, speed: 1.0 },
        { origX: width * 0.82, y: height * 0.06, w: 130, h: 130, col: 1, row: 1, alpha: isNight ? 0.65 : 0.88, speed: 1.2 },
      ];
      for (const c of cloudPositions) {
        const cx = (((c.origX + animTime * 14 * c.speed + 150) % (width + 300)) - 150);
        ctx.save();
        if (isNight) ctx.filter = 'brightness(0.42) saturate(0.75) hue-rotate(-12deg)';
        else if (theme === 'sunset') ctx.filter = 'brightness(0.95) sepia(0.3) saturate(1.4) hue-rotate(-16deg)';
        ctx.globalAlpha = c.alpha;
        drawSprite(ctx, assets.bgCloud, 2, 2, c.col, c.row, cx, c.y, c.w, c.h);
        ctx.restore();
      }
    }

    // 5. DISTANT SKY LANDMARK (Mount Fuji / Pagoda / Yotei / Tokyo Tower)
    const landmarkBaseY = height * 0.68;
    const skyLandmarkX = width * 0.40;

    if (stageId === 'kyoto' && assets.bgKyotoPagoda) {
      const pW = 320;
      const pH = 334;
      const pX = skyLandmarkX - pW / 2;
      const pY = landmarkBaseY - pH * 0.88;
      ctx.save();
      if (isNight) ctx.filter = 'brightness(0.70) saturate(0.85)';
      ctx.drawImage(assets.bgKyotoPagoda, pX, pY, pW, pH);
      ctx.restore();
      if (isNight || theme === 'sunset') {
        const pFlicker = 0.88 + 0.12 * Math.sin(animTime * 4.2);
        const pAlpha = (isNight ? 0.42 : 0.22) * pFlicker;
        for (const [lx, ly, lr] of [
          [0.47, 0.505, 28],
          [0.48, 0.835, 34],
          [0.21, 0.88, 18],
          [0.72, 0.88, 18],
        ] as const) {
          const g = ctx.createRadialGradient(pX + pW * lx, pY + pH * ly, 2, pX + pW * lx, pY + pH * ly, lr);
          g.addColorStop(0, `rgba(255, 195, 90, ${pAlpha})`);
          g.addColorStop(1, 'rgba(255, 170, 60, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(pX + pW * lx, pY + pH * ly, lr, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (stageId === 'hokkaido' && assets.bgHokkaidoYotei) {
      const yW = 500;
      const yH = 500;
      const yX = skyLandmarkX - yW / 2;
      const yY = landmarkBaseY - yH * 0.89;
      ctx.save();
      if (isNight) {
        ctx.filter = 'brightness(0.70) saturate(0.85) hue-rotate(-10deg)';
      } else if (theme === 'sunset') {
        ctx.filter = 'brightness(0.95) saturate(1.15) hue-rotate(-8deg)';
      }
      ctx.drawImage(assets.bgHokkaidoYotei, yX, yY, yW, yH);
      ctx.restore();
    } else if (stageId === 'tokyo' && assets.bgTokyoTower) {
      const tW = 190;
      const tH = 375;
      const tX = skyLandmarkX - tW / 2;
      const tY = landmarkBaseY - tH * 0.94;
      ctx.save();
      if (isNight || theme === 'sunset') {
        const haloRadius = 110 + Math.sin(animTime * 3) * 8;
        const halo = ctx.createRadialGradient(tX + tW / 2, tY + tH * 0.50, 10, tX + tW / 2, tY + tH * 0.50, haloRadius);
        halo.addColorStop(0, `rgba(255, 160, 60, ${isNight ? 0.38 : 0.20})`);
        halo.addColorStop(1, 'rgba(255, 120, 30, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(tX + tW / 2, tY + tH * 0.50, haloRadius, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.filter = 'brightness(0.82) saturate(0.74)';
      }
      ctx.drawImage(assets.bgTokyoTower, tX, tY, tW, tH);
      ctx.restore();

      if (isNight || theme === 'sunset') {
        const beaconPulse = Math.max(0, Math.sin(animTime * 3.1));
        if (beaconPulse > 0.08) {
          const bx = tX + tW * 0.50;
          const by = tY + tH * 0.025;
          const bGrad = ctx.createRadialGradient(bx, by, 0, bx, by, 11);
          bGrad.addColorStop(0, `rgba(255, 70, 70, ${0.95 * beaconPulse})`);
          bGrad.addColorStop(1, 'rgba(255, 30, 30, 0)');
          ctx.fillStyle = bGrad;
          ctx.beginPath();
          ctx.arc(bx, by, 11, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (stageId === 'kamakura' && assets.bgFuji) {
      // Signature Mount Fuji (Kamakura stage only)
      const fujiW = 440;
      const fujiH = 440;
      const fujiX = skyLandmarkX - fujiW / 2;
      const fujiY = landmarkBaseY - fujiH * 0.90;
      ctx.save();
      if (isNight) {
        ctx.filter = 'brightness(0.70) saturate(0.85) hue-rotate(-10deg)';
      } else if (theme === 'sunset') {
        ctx.filter = 'brightness(0.95) saturate(1.15) hue-rotate(-8deg)';
      }
      ctx.drawImage(assets.bgFuji, fujiX, fujiY, fujiW, fujiH);

      // Diamond sparkle on snowy peak with gentle glint
      const sX = fujiX + fujiW * 0.48;
      const sY = fujiY + fujiH * 0.22;
      const glint = 1 + 0.3 * Math.sin(animTime * 3.5);
      ctx.fillStyle = isNight ? 'rgba(210, 235, 255, 0.9)' : 'rgba(255, 255, 255, 0.95)';
      ctx.beginPath();
      ctx.arc(sX, sY, 3 * glint, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isNight ? 'rgba(210, 235, 255, 0.8)' : 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(sX - 8 * glint, sY); ctx.lineTo(sX + 8 * glint, sY);
      ctx.moveTo(sX, sY - 8 * glint); ctx.lineTo(sX, sY + 8 * glint);
      ctx.stroke();
      ctx.restore();
    }

    // 5.5 KAMAKURA COASTAL SEAGULLS
    if (stageId === 'kamakura' && !isNight) {
      ctx.save();
      ctx.strokeStyle = theme === 'sunset' ? 'rgba(255, 228, 204, 0.85)' : 'rgba(255, 255, 255, 0.88)';
      ctx.lineWidth = 1.8;
      ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const gx = ((width * (0.24 + i * 0.26) + animTime * (14 + i * 3)) % (width + 120)) - 60;
        const gy = height * (0.16 + (i % 2) * 0.08) + Math.sin(animTime * 1.3 + i) * 4;
        const flap = Math.sin(animTime * 4.5 + i * 1.7) * 4;
        ctx.beginPath();
        ctx.moveTo(gx - 10, gy + flap);
        ctx.quadraticCurveTo(gx - 4, gy - Math.abs(flap) * 0.6 - 2, gx, gy);
        ctx.quadraticCurveTo(gx + 4, gy - Math.abs(flap) * 0.6 - 2, gx + 10, gy + flap);
        ctx.stroke();
      }
      ctx.restore();
    }

    const speedKmh = rec.avg_speed_kmh > 0.5 ? rec.avg_speed_kmh : 5.0;
    const scrollPx = animTime * (speedKmh * 16);
    const farScroll = scrollPx * 0.08;
    const midScroll = scrollPx * 0.24;

    // 6. DISTANT MOUNTAIN RIDGE (Seamless parallax strip)
    const mountainY = height * 0.58;
    const mountainImg = stageId === 'hokkaido'
      ? (assets.bgHokkaidoSnow || assets.bgMountains)
      : assets.bgMountains;

    if (mountainImg) {
      const mW = 960;
      const mH = 240;
      const startMX = -((farScroll % mW + mW) % mW);
      ctx.save();
      if (isNight) ctx.filter = 'brightness(0.68) saturate(0.85)';
      else if (theme === 'sunset') ctx.filter = 'brightness(0.92) saturate(1.12)';
      for (let mx = startMX; mx < width + mW; mx += mW - 1) {
        ctx.drawImage(mountainImg, mx, mountainY - 135, mW, mH);
      }
      ctx.restore();
    }

    // 7. MID-GROUND ROLLING HILLS & LUSH MEADOW BASE (Matching ScenicJourneyModal)
    const midHillY = height * 0.66;
    const meadowBaseColor =
      stageId === 'tokyo'
        ? isNight ? '#181524' : '#2A2438'
        : stageId === 'kyoto'
          ? isNight ? '#1A1816' : '#5A4634'
          : stageId === 'hokkaido'
            ? isNight ? '#1B221E' : '#4E6847'
            : isNight
              ? '#172720'
              : theme === 'sunset'
                ? '#6B4031'
                : theme === 'sakura'
                  ? '#648858'
                  : '#5D7E54';

    // Fill lush meadow base from midHillY to bottom so hills & roadside grass never vanish behind a dark slab
    ctx.fillStyle = meadowBaseColor;
    ctx.fillRect(0, midHillY, width, height - midHillY);

    const hillImg = stageId === 'tokyo'
      ? (assets.bgTokyoSkyline || assets.bgHills)
      : stageId === 'kyoto'
      ? (assets.bgKyotoBamboo || assets.bgHills)
      : stageId === 'hokkaido'
      ? (assets.bgHokkaidoLavender || assets.bgHills)
      : assets.bgHills;

    if (hillImg) {
      const hW = 960;
      const hH = 240;
      const startHX = -((midScroll % hW + hW) % hW);
      ctx.save();
      if (isNight) ctx.filter = 'brightness(0.60) saturate(0.85)';
      else if (theme === 'sunset') ctx.filter = 'brightness(0.92) saturate(1.12)';
      for (let hx = startHX; hx < width + hW; hx += hW - 1) {
        ctx.drawImage(hillImg, hx, midHillY - 106, hW, hH);
      }
      ctx.restore();
    }

    // 7.5 KAMAKURA ENODEN COASTAL RAILWAY TRACK, CATENARY POLES & PASSING RETRO TRAIN
    if (stageId === 'kamakura') {
      const trainW = 195;
      const trainH = 80;
      const trainBaseY = midHillY - trainH + 12;
      const railY = trainBaseY + trainH - 1;
      const wireY = trainBaseY + trainH * 0.015;

      ctx.save();
      const poleStep = 220;
      const poleOff = ((midScroll % poleStep) + poleStep) % poleStep;
      const poleColor = isNight ? '#2A3340' : theme === 'sunset' ? '#4A3B34' : '#4E5964';
      const wireMainColor = isNight ? 'rgba(148, 168, 196, 0.34)' : 'rgba(42, 52, 65, 0.38)';
      const wireSubColor = isNight ? 'rgba(148, 168, 196, 0.18)' : 'rgba(42, 52, 65, 0.20)';

      // Catenary support masts along the embankment
      ctx.fillStyle = poleColor;
      ctx.strokeStyle = poleColor;
      for (let px = -poleOff; px <= width + poleStep; px += poleStep) {
        ctx.fillRect(px - 1.5, wireY - 9, 3, railY - wireY + 13);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(px, wireY - 7);
        ctx.lineTo(px + 14, wireY - 5);
        ctx.moveTo(px, wireY + 2);
        ctx.lineTo(px + 11, wireY);
        ctx.stroke();
        ctx.fillStyle = isNight ? '#64748B' : '#CBD5E1';
        ctx.fillRect(px + 9, wireY - 6.5, 2.5, 2.5);
        ctx.fillStyle = poleColor;
      }

      // Upper messenger cable & vertical droppers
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

      // Contact wire
      ctx.strokeStyle = wireMainColor;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(0, wireY);
      ctx.lineTo(width, wireY);
      ctx.stroke();

      // Gravel ballast embankment bed
      const ballastGrad = ctx.createLinearGradient(0, railY - 1, 0, railY + 8);
      if (isNight) {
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

      // Wooden sleepers / crossties
      const tieStep = 9;
      const tieOff = ((midScroll % tieStep) + tieStep) % tieStep;
      ctx.fillStyle = isNight ? '#1A1614' : '#4A3525';
      for (let tx = -tieOff; tx <= width + tieStep; tx += tieStep) {
        ctx.fillRect(tx, railY + 0.5, 4.5, 3.2);
      }
      ctx.fillStyle = isNight ? 'rgba(90, 80, 70, 0.25)' : 'rgba(168, 132, 98, 0.45)';
      for (let tx = -tieOff; tx <= width + tieStep; tx += tieStep) {
        ctx.fillRect(tx, railY + 0.5, 4.5, 0.9);
      }

      // Steel rail web & metallic rail head
      ctx.fillStyle = isNight ? '#1E242B' : '#2C333A';
      ctx.fillRect(0, railY - 1.2, width, 2.2);
      ctx.fillStyle = isNight
        ? 'rgba(148, 163, 184, 0.65)'
        : theme === 'sunset'
          ? 'rgba(253, 210, 168, 0.85)'
          : 'rgba(226, 232, 240, 0.88)';
      ctx.fillRect(0, railY - 1.4, width, 1.0);

      // Passing Retro Enoden Train gliding smoothly along the track
      if (assets.encounterTrain) {
        const trainSpan = width + 260;
        const trainX = ((width * 0.14 + animTime * 115) % trainSpan) - 210;
        const jointPhase = ((trainX * 0.075) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
        const jointBounce =
          (jointPhase < 0.55
            ? Math.sin((jointPhase / 0.55) * Math.PI)
            : jointPhase > 0.85 && jointPhase < 1.4
              ? Math.sin(((jointPhase - 0.85) / 0.55) * Math.PI) * 0.7
              : 0) * 0.7;
        const trainY = trainBaseY - jointBounce;

        // Under-chassis shadow on sleepers & ballast
        ctx.fillStyle = isNight ? 'rgba(5, 8, 12, 0.72)' : 'rgba(20, 18, 15, 0.52)';
        ctx.beginPath();
        ctx.roundRect(trainX + 8, railY - 1, trainW - 16, 4.5, 2);
        ctx.fill();

        ctx.save();
        if (isNight) ctx.filter = 'brightness(0.84) saturate(0.95)';
        else if (theme === 'sunset') ctx.filter = 'brightness(0.95) saturate(1.12)';
        ctx.drawImage(assets.encounterTrain, trainX, trainY, trainW, trainH);
        ctx.restore();

        // Spinning bogie wheel glints & rail contact highlights
        const wheelNorms = [0.174, 0.298, 0.700, 0.824] as const;
        const wheelAngle = trainX * 0.22;
        const wheelCenterY = trainY + trainH - 4.2;
        for (const wn of wheelNorms) {
          const wx = trainX + trainW * wn;
          const gx = wx + Math.cos(wheelAngle) * 1.8;
          const gy = wheelCenterY + Math.sin(wheelAngle) * 1.8;
          ctx.fillStyle = isNight ? 'rgba(180, 195, 210, 0.45)' : 'rgba(235, 240, 245, 0.65)';
          ctx.beginPath();
          ctx.arc(gx, gy, 1.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(255, 250, 220, 0.75)';
          ctx.fillRect(wx - 2, railY - 1.4, 4, 1.1);
        }

        // Cozy lit passenger windows
        const paneAlpha = isNight ? 0.56 : theme === 'sunset' ? 0.36 : 0.16;
        ctx.fillStyle = `rgba(255, 224, 130, ${paneAlpha})`;
        const winY = trainY + trainH * 0.454;
        const winH = trainH * 0.162;
        const trainPaneSpans: readonly [number, number][] = [
          [0.036, 0.016],
          [0.094, 0.019],
          [0.156, 0.074],
          [0.271, 0.051],
          [0.370, 0.070],
          [0.460, 0.081],
          [0.559, 0.070],
          [0.678, 0.051],
          [0.772, 0.062],
          [0.887, 0.019],
          [0.947, 0.014],
        ];
        for (const [rx, rw] of trainPaneSpans) {
          ctx.beginPath();
          ctx.roundRect(trainX + trainW * rx, winY, trainW * rw, winH, 1.2);
          ctx.fill();
        }

        if (isNight || theme === 'sunset') {
          const lightY = trainY + trainH * 0.746;
          const tailX = trainX + trainW * 0.050;
          ctx.fillStyle = `rgba(255, 70, 70, ${isNight ? 0.85 : 0.55})`;
          ctx.beginPath();
          ctx.arc(tailX, lightY, 1.8, 0, Math.PI * 2);
          ctx.fill();

          const headX = trainX + trainW * 0.955;
          const beamLen = 108;
          const beamAlpha = isNight ? 0.34 : 0.18;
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

          ctx.fillStyle = 'rgba(255, 250, 224, 0.92)';
          ctx.beginPath();
          ctx.arc(headX, lightY, 2.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // Morning Sakura Blossom Trees framing rural hillsides
    if (theme === 'sakura' && stageId !== 'tokyo' && assets.landmarkSakura) {
      drawSprite(ctx, assets.landmarkSakura, 4, 4, 0, 0, width * 0.14 - 44, midHillY - 52, 88, 88);
      drawSprite(ctx, assets.landmarkSakura, 4, 4, 2, 0, width * 0.84 - 44, midHillY - 56, 88, 88);
    }

    // 8. PROPORTIONAL PROMENADE ROADWAY & FOREGROUND COASTAL / MEADOW REFLECTION
    // Matching ScenicJourneyModal: road is a ~52px promenade strip at 0.825..0.898, leaving the green meadow above and lakeside reflection below!
    const roadTopY = height * 0.825;
    const roadHeight = 52;
    const incline = Math.min(15, (rec.max_incline || 0));
    const inclineOffset = incline * 1.2;
    const topYAt = (x: number) => roadTopY - inclineOffset * (x / width);
    const botYAt = (x: number) => topYAt(x) + roadHeight;
    const roadBottomY = roadTopY + roadHeight;

    // 8.0 Foreground Water Reflection / Meadow Embankment below the Road (y = roadBottomY..height)
    if (stageId === 'kamakura' || stageId === 'kyoto') {
      const waterGrad = ctx.createLinearGradient(0, roadBottomY - inclineOffset, 0, height);
      if (isNight) {
        waterGrad.addColorStop(0, '#10202B');
        waterGrad.addColorStop(0.5, '#0C1822');
        waterGrad.addColorStop(1, '#081018');
      } else if (theme === 'sunset') {
        waterGrad.addColorStop(0, '#5A3A3B');
        waterGrad.addColorStop(0.5, '#3E2B35');
        waterGrad.addColorStop(1, '#261C26');
      } else {
        waterGrad.addColorStop(0, '#3A6B7C');
        waterGrad.addColorStop(0.6, '#2B5464');
        waterGrad.addColorStop(1, '#1E3F4D');
      }
      ctx.fillStyle = waterGrad;
      ctx.beginPath();
      ctx.moveTo(0, botYAt(0) - 2);
      ctx.lineTo(width, botYAt(width) - 2);
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.fill();

      // Shimmering water ripples & moonlight/sunlight reflections
      ctx.save();
      ctx.strokeStyle = isNight
        ? 'rgba(254, 240, 138, 0.22)'
        : theme === 'sunset'
          ? 'rgba(253, 186, 116, 0.28)'
          : 'rgba(255, 255, 255, 0.25)';
      ctx.lineWidth = 1.4;
      for (let wi = 0; wi < 14; wi++) {
        const wy = roadBottomY + 10 + (wi % 4) * 14;
        const wx = ((wi * 83 - scrollPx * 0.35) % (width + 80) + (width + 80)) % (width + 80) - 40;
        const wLen = 18 + (wi % 3) * 12 + Math.sin(animTime * 3 + wi) * 5;
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx + wLen, wy);
        ctx.stroke();
      }
      ctx.restore();
    } else {
      ctx.fillStyle = stageId === 'tokyo' ? (isNight ? '#14131D' : '#282634') : (isNight ? '#121B16' : '#3E5838');
      ctx.beginPath();
      ctx.moveTo(0, botYAt(0) - 2);
      ctx.lineTo(width, botYAt(width) - 2);
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.fill();
    }

    const postcardRoadPalette: Record<
      'kamakura' | 'kyoto' | 'hokkaido' | 'tokyo',
      { surface: string; curb: string }
    > = {
      kamakura: {
        surface: isNight ? '#2B3840' : theme === 'sunset' ? '#C98E6B' : '#DFD2BC',
        curb: isNight ? '#3E4B53' : '#9B7E5E',
      },
      kyoto: {
        surface: isNight ? '#292D30' : theme === 'sunset' ? '#B9876C' : '#D5CCC0',
        curb: isNight ? '#2D3A2F' : '#5E7C52',
      },
      hokkaido: {
        surface: isNight ? '#232B3A' : '#535B66',
        curb: isNight ? '#2E3B46' : '#4E6B47',
      },
      tokyo: {
        surface: isNight ? '#201F2E' : '#434150',
        curb: isNight ? '#2B2B3D' : '#5E5B6B',
      },
    };
    const rStyle = postcardRoadPalette[stageId];

    const tracePostcardRoad = () => {
      ctx.beginPath();
      ctx.moveTo(0, topYAt(0));
      ctx.lineTo(width, topYAt(width));
      ctx.lineTo(width, botYAt(width));
      ctx.lineTo(0, botYAt(0));
      ctx.closePath();
    };

    // Road Surface
    ctx.fillStyle = rStyle.surface;
    tracePostcardRoad();
    ctx.fill();

    // Stage Road Markings & Textures
    ctx.save();
    tracePostcardRoad();
    ctx.clip();

    if (stageId === 'kamakura') {
      const plankStep = 36;
      const plankOff = scrollPx % plankStep;
      ctx.strokeStyle = isNight ? 'rgba(12, 18, 24, 0.34)' : 'rgba(110, 78, 50, 0.24)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let x = -plankStep - plankOff; x < width + plankStep; x += plankStep) {
        const yt = topYAt(x);
        ctx.moveTo(x, yt);
        ctx.lineTo(x - 16, yt + roadHeight);
      }
      ctx.stroke();

      // Subtle longitudinal coastal grain highlight
      ctx.strokeStyle = isNight ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 252, 245, 0.30)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, topYAt(0) + 16);
      ctx.lineTo(width, topYAt(width) + 16);
      ctx.moveTo(0, topYAt(0) + 35);
      ctx.lineTo(width, topYAt(width) + 35);
      ctx.stroke();
    } else if (stageId === 'kyoto') {
      const stoneStep = 66;
      const stoneOff = scrollPx % stoneStep;
      ctx.strokeStyle = isNight ? 'rgba(12, 14, 15, 0.4)' : 'rgba(98, 90, 78, 0.28)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, topYAt(0) + roadHeight * 0.5);
      ctx.lineTo(width, topYAt(width) + roadHeight * 0.5);
      for (let x = -stoneStep - stoneOff; x < width + stoneStep; x += stoneStep) {
        const yt = topYAt(x);
        const midY = yt + roadHeight * 0.5;
        ctx.moveTo(x, yt);
        ctx.lineTo(x - 6, midY);
        ctx.moveTo(x + stoneStep * 0.5, midY);
        ctx.lineTo(x + stoneStep * 0.5 - 6, yt + roadHeight);
      }
      ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(245, 238, 230, 0.78)';
      ctx.lineWidth = 3.2;
      ctx.setLineDash([22, 20]);
      ctx.lineDashOffset = -scrollPx % 42;
      ctx.beginPath();
      ctx.moveTo(0, topYAt(0) + roadHeight * 0.5);
      ctx.lineTo(width, topYAt(width) + roadHeight * 0.5);
      ctx.stroke();
      ctx.setLineDash([]);

      if (stageId === 'tokyo') {
        const crossStep = 540;
        const crossOff = scrollPx % crossStep;
        ctx.fillStyle = isNight ? 'rgba(241, 245, 249, 0.52)' : 'rgba(255, 255, 255, 0.72)';
        for (let x = -crossStep - crossOff; x < width + crossStep; x += crossStep) {
          for (let b = 0; b < 4; b++) {
            const bx = x + b * 20;
            const yt = topYAt(bx);
            ctx.beginPath();
            ctx.moveTo(bx, yt + 7);
            ctx.lineTo(bx + 12, yt + 7);
            ctx.lineTo(bx + 2, yt + roadHeight - 7);
            ctx.lineTo(bx - 10, yt + roadHeight - 7);
            ctx.closePath();
            ctx.fill();
          }
        }
        if (isNight || theme === 'sunset') {
          const neonColors = ['rgba(56, 189, 248, 0.34)', 'rgba(244, 114, 182, 0.32)', 'rgba(251, 191, 36, 0.28)'];
          const rStep = 155;
          const rOff = scrollPx % rStep;
          let ci = Math.floor(scrollPx / rStep);
          for (let x = -rStep - rOff; x < width + rStep; x += rStep) {
            ctx.fillStyle = neonColors[((ci % 3) + 3) % 3];
            ci++;
            const ry = topYAt(x) + roadHeight * (0.3 + (ci % 2) * 0.38);
            ctx.beginPath();
            ctx.ellipse(x + Math.sin(animTime * 3 + ci) * 5, ry, 28, 3.2, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }
    ctx.restore();

    // Top & Bottom Curb Strips framing the promenade road
    ctx.fillStyle = rStyle.curb;
    ctx.beginPath();
    ctx.moveTo(0, topYAt(0));
    ctx.lineTo(width, topYAt(width));
    ctx.lineTo(width, topYAt(width) + 5);
    ctx.lineTo(0, topYAt(0) + 5);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = isNight ? 'rgba(15, 22, 28, 0.65)' : 'rgba(68, 56, 44, 0.45)';
    ctx.beginPath();
    ctx.moveTo(0, botYAt(0) - 3);
    ctx.lineTo(width, botYAt(width) - 3);
    ctx.lineTo(width, botYAt(width) + 2);
    ctx.lineTo(0, botYAt(0) + 2);
    ctx.closePath();
    ctx.fill();

    // Hokkaido Swaying Lavender Shoulder / Kamakura Coastal Bollards
    if (stageId === 'hokkaido') {
      const lavStep = 44;
      const lavOff = scrollPx % lavStep;
      const baseIdx = Math.floor(scrollPx / lavStep);
      for (let i = -1; i < Math.ceil(width / lavStep) + 2; i++) {
        const lx = i * lavStep - lavOff;
        const ly = topYAt(lx);
        const sway = Math.sin(animTime * 2.5 + (baseIdx + i) * 0.85) * 2.5;
        ctx.strokeStyle = isNight ? '#2B4236' : '#5B8059';
        ctx.lineWidth = 1.6;
        for (let s = -1; s <= 1; s++) {
          const sx = lx + s * 4.5;
          const tx = sx + sway + s * 1.5;
          const ty = ly - 11 - (s === 0 ? 4 : 0);
          ctx.beginPath();
          ctx.moveTo(sx, ly + 1);
          ctx.lineTo(tx, ty);
          ctx.stroke();
          ctx.fillStyle = s === 0 ? (isNight ? '#6D56A3' : '#A78BFA') : (isNight ? '#4C3B78' : '#7C3AED');
          ctx.beginPath();
          ctx.ellipse(tx, ty - 2, 2.5, 4.5, 0.1 * s, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (stageId === 'kamakura') {
      const bStep = 190;
      const bOff = scrollPx % bStep;
      ctx.strokeStyle = isNight ? '#4F5D66' : '#B59B78';
      ctx.fillStyle = isNight ? '#36434D' : '#8E7354';
      ctx.lineWidth = 1.6;
      for (let x = -bStep - bOff; x < width + bStep; x += bStep) {
        const py = topYAt(x);
        const nx = x + bStep;
        const npy = topYAt(nx);
        ctx.beginPath();
        ctx.moveTo(x, py - 9);
        ctx.quadraticCurveTo((x + nx) * 0.5, (py + npy) * 0.5 - 2, nx, npy - 9);
        ctx.stroke();
        ctx.fillRect(x - 2.5, py - 11, 5, 12);
      }
    }

    // 9. ROADSIDE PROPS
    // Milestone Post
    if (assets.propMilestone) {
      const mileX = width * 0.16;
      const mileW = 44;
      const mileH = 68;
      const mileRoadY = topYAt(mileX + mileW / 2);
      const mileY = mileRoadY - mileH + 8;

      ctx.fillStyle = 'rgba(20, 15, 10, 0.28)';
      ctx.beginPath();
      ctx.ellipse(mileX + mileW / 2, mileRoadY + 5, 15, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.drawImage(assets.propMilestone, mileX, mileY, mileW, mileH);

      ctx.fillStyle = '#4A3B32';
      ctx.font = 'bold 10.5px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${(rec.distance_meters / 1000).toFixed(1)}km`, mileX + mileW / 2, mileY + 34);
    }

    // Cozy Kamakura Roadside Drip Coffee Stand (matching user screenshot)
    if (stageId === 'kamakura' && assets.encounterCoffee) {
      const cofX = width * 0.67;
      const cofRoadY = topYAt(cofX + 34);
      const cofSize = 72;
      const cofTopY = cofRoadY - cofSize + 8;

      ctx.fillStyle = 'rgba(20, 15, 10, 0.26)';
      ctx.beginPath();
      ctx.ellipse(cofX + cofSize / 2, cofRoadY + 4, 24, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      drawSprite(ctx, assets.encounterCoffee, 4, 4, 0, 0, cofX, cofTopY, cofSize, cofSize);

      if (isNight || theme === 'sunset') {
        const cGlow = ctx.createRadialGradient(cofX + cofSize * 0.3, cofTopY + cofSize * 0.55, 2, cofX + cofSize * 0.3, cofTopY + cofSize * 0.55, 26);
        cGlow.addColorStop(0, `rgba(255, 200, 96, ${isNight ? 0.55 : 0.28})`);
        cGlow.addColorStop(1, 'rgba(255, 170, 60, 0)');
        ctx.fillStyle = cGlow;
        ctx.beginPath();
        ctx.arc(cofX + cofSize * 0.3, cofTopY + cofSize * 0.55, 26, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Stage-Specific Background Roadside Architecture (Torii / Hokkaido Barn + Spinning Windmill)
    if (stageId === 'kamakura' && theme === 'sakura' && assets.landmarkTorii) {
      const toriiX = width * 0.30;
      const toriiRoadY = topYAt(toriiX);
      const toriiSize = 86;
      drawSprite(ctx, assets.landmarkTorii, 4, 4, 0, 0, toriiX - toriiSize / 2, toriiRoadY - toriiSize + 8, toriiSize, toriiSize);
    }

    if (stageId === 'hokkaido' && assets.landmarkHokkaidoBarn) {
      const barnX = width * 0.67;
      const barnRoadY = topYAt(barnX);
      const barnSize = 104;
      const barnLeft = barnX - barnSize / 2;
      const barnTop = barnRoadY - barnSize + 8;

      ctx.fillStyle = 'rgba(20, 15, 10, 0.24)';
      ctx.beginPath();
      ctx.ellipse(barnX - 6, barnRoadY + 4, 34, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();

      drawSprite(ctx, assets.landmarkHokkaidoBarn, 2, 1, 0, 0, barnLeft, barnTop, barnSize, barnSize);

      if (isNight || theme === 'sunset') {
        const winAlpha = (isNight ? 0.62 : 0.34) * (0.92 + 0.08 * Math.sin(animTime * 3.1));
        ctx.save();
        ctx.fillStyle = `rgba(255, 206, 108, ${winAlpha})`;
        const barnWindows: readonly [number, number, number, number][] = [
          [0.313, 0.453, 0.058, 0.059],
          [0.203, 0.668, 0.047, 0.047],
          [0.324, 0.660, 0.059, 0.176],
          [0.578, 0.668, 0.043, 0.047],
          [0.707, 0.371, 0.039, 0.043],
        ];
        for (const [rx, ry, rw, rh] of barnWindows) {
          ctx.beginPath();
          ctx.roundRect(barnLeft + barnSize * rx, barnTop + barnSize * ry, barnSize * rw, barnSize * rh, 1.5);
          ctx.fill();
        }
        ctx.restore();
      }

      const hubX = barnLeft + barnSize * (181 / 256);
      const hubY = barnTop + barnSize * (70 / 256);
      ctx.save();
      ctx.translate(hubX, hubY);
      ctx.rotate(animTime * 1.15);
      drawSprite(ctx, assets.landmarkHokkaidoBarn, 2, 1, 1, 0, -barnSize / 2, -barnSize / 2, barnSize, barnSize);
      ctx.restore();
    }

    // Roadside Landmark / Encounter according to Stage
    const propX = width * 0.83;
    const propRoadY = topYAt(propX + 38);

    if (stageId === 'hokkaido' && assets.encounterHokkaidoCow) {
      // Cute Hokkaido Dairy Cow (4x2 Idle Row 0 animated: subtle ear/tail & blink)
      const cowW = 76;
      const cowH = 76;
      const idlePattern = [0, 0, 1, 0, 2, 0, 3, 1];
      const cowCol = idlePattern[Math.floor(animTime * 2.6) % idlePattern.length];
      ctx.fillStyle = 'rgba(20, 15, 10, 0.28)';
      ctx.beginPath();
      ctx.ellipse(propX + cowW / 2, propRoadY + 4, 24, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      drawSprite(ctx, assets.encounterHokkaidoCow, 4, 2, cowCol, 0, propX, propRoadY - cowH + 8, cowW, cowH);
    } else if (stageId === 'kyoto' && assets.landmarkKyotoGate) {
      // Kyoto Shrine Torii Gate
      const gateW = 78;
      const gateH = 78;
      ctx.fillStyle = 'rgba(20, 15, 10, 0.28)';
      ctx.beginPath();
      ctx.ellipse(propX + gateW / 2, propRoadY + 4, 26, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(assets.landmarkKyotoGate, propX, propRoadY - gateH + 8, gateW, gateH);
    } else if (stageId === 'tokyo' && assets.landmarkTokyoYatai) {
      // Tokyo Yatai Ramen Stall + Illuminated Hanging Lantern & Vending Glow
      const yataiW = 84;
      const yataiH = 84;
      ctx.fillStyle = 'rgba(20, 15, 10, 0.28)';
      ctx.beginPath();
      ctx.ellipse(propX + yataiW / 2, propRoadY + 4, 28, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(assets.landmarkTokyoYatai, propX, propRoadY - yataiH + 8, yataiW, yataiH);

      if (isNight || theme === 'sunset') {
        const flicker = 0.92 + 0.08 * Math.sin(animTime * 4.5);
        const lGrad = ctx.createRadialGradient(propX + yataiW * 0.54, propRoadY - yataiH * 0.56, 2, propX + yataiW * 0.54, propRoadY - yataiH * 0.56, 36);
        lGrad.addColorStop(0, `rgba(255, 165, 70, ${(isNight ? 0.52 : 0.26) * flicker})`);
        lGrad.addColorStop(1, 'rgba(255, 120, 40, 0)');
        ctx.fillStyle = lGrad;
        ctx.beginPath();
        ctx.arc(propX + yataiW * 0.54, propRoadY - yataiH * 0.56, 36, 0, Math.PI * 2);
        ctx.fill();

        const vGrad = ctx.createRadialGradient(propX + yataiW * 0.82, propRoadY - yataiH * 0.42, 2, propX + yataiW * 0.82, propRoadY - yataiH * 0.42, 30);
        vGrad.addColorStop(0, `rgba(170, 235, 255, ${isNight ? 0.34 : 0.16})`);
        vGrad.addColorStop(1, 'rgba(130, 215, 255, 0)');
        ctx.fillStyle = vGrad;
        ctx.beginPath();
        ctx.arc(propX + yataiW * 0.82, propRoadY - yataiH * 0.42, 30, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (assets.encounterLantern) {
      // Traditional Stone Lantern with Lucky Calico Cat (Kamakura, 4x2 Idle Row 0 animated)
      const toroW = 48;
      const toroH = 90;
      const toroTopY = propRoadY - toroH + 8;
      const lanternIdle = [0, 0, 1, 0, 2, 0, 3, 0];
      const lanternCol = lanternIdle[Math.floor(animTime * 2.2) % lanternIdle.length];

      ctx.fillStyle = 'rgba(20, 15, 10, 0.3)';
      ctx.beginPath();
      ctx.ellipse(propX + toroW / 2, propRoadY + 4, 19, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      drawSprite(ctx, assets.encounterLantern, 4, 2, lanternCol, 0, propX, toroTopY, toroW, toroH);

      if (isNight) {
        const flicker = 0.9 + 0.1 * Math.sin(animTime * 5.6);
        const slitY = toroTopY + toroH * 0.338;
        const slitH = toroH * 0.082;
        ctx.fillStyle = `rgba(255, 208, 104, ${0.55 * flicker})`;
        ctx.beginPath();
        ctx.roundRect(propX + toroW * 0.34, slitY, toroW * 0.08, slitH, 1.2);
        ctx.roundRect(propX + toroW * 0.56, slitY, toroW * 0.075, slitH, 1.2);
        ctx.fill();

        const lanternCenterX = propX + toroW / 2;
        const lanternCenterY = toroTopY + toroH * 0.38;
        const lanternRadius = 38 + 4 * Math.sin(animTime * 4);
        const lanternGlow = ctx.createRadialGradient(lanternCenterX, lanternCenterY, 4, lanternCenterX, lanternCenterY, lanternRadius);
        lanternGlow.addColorStop(0, `rgba(255, 184, 72, ${0.52 * flicker})`);
        lanternGlow.addColorStop(1, 'rgba(255, 184, 72, 0)');
        ctx.fillStyle = lanternGlow;
        ctx.beginPath();
        ctx.arc(lanternCenterX, lanternCenterY, lanternRadius, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 10. RUNNER (Dynamic stride cadence & vertical bounce along the promenade strip)
    const runnerX = width * 0.46;
    const runnerRoadY = topYAt(runnerX) + 28;
    const runnerSpriteW = 86;
    const runnerSpriteH = 86;
    const runnerGroundDy = -runnerSpriteH * (60 / 64);

    // Calculate cadence and stride animation (gait & gender aware)
    const isMale = rec.user_gender === 'male';
    const isWalkGait = speedKmh < 5.5;
    const stepsPerMin = 140 + Math.min(50, speedKmh * 5);
    const cadencePhase = animTime * (stepsPerMin / 60) * Math.PI * 2;
    const runFrame = Math.floor(cadencePhase / (Math.PI / 2)) % 4;
    const verticalBounce = Math.abs(Math.sin(cadencePhase)) * (isWalkGait ? 2.2 : 3.5);
    const forwardLean = (isWalkGait ? 0.02 : 0.04) + Math.min(0.06, (speedKmh / 15) * 0.06);

    // Runner Drop Shadow (scales with bounce)
    const shadowScale = 1 - verticalBounce / 16;
    ctx.save();
    ctx.translate(runnerX, runnerRoadY);
    ctx.fillStyle = 'rgba(30, 20, 15, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 4, 22 * shadowScale, 6 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Draw Runner Sprite matching profile gender & speed gait
    const activeRunnerSprite = isMale
      ? (isWalkGait ? (assets.runnerMaleWalk ?? assets.runnerMaleRun) : (assets.runnerMaleRun ?? assets.runnerFemaleRun))
      : (isWalkGait ? (assets.runnerFemaleWalk ?? assets.runnerFemaleRun) : assets.runnerFemaleRun);

    if (activeRunnerSprite) {
      ctx.save();
      ctx.translate(runnerX, runnerRoadY - verticalBounce);
      ctx.rotate(forwardLean);
      drawSprite(ctx, activeRunnerSprite, 4, 4, runFrame, 0, -runnerSpriteW / 2, runnerGroundDy, runnerSpriteW, runnerSpriteH);
      ctx.restore();
    }

    // 11. PET SHIBA COMPANION (Trotting stride & joyful bounce)
    const petX = runnerX - 48;
    const petRoadY = runnerRoadY - 4;
    const petDrawSize = 44;
    const petGroundDy = -petDrawSize * (27 / 32);

    const petPhase = cadencePhase * 1.05;
    const petFrame = Math.floor(petPhase / (Math.PI / 2)) % 4;
    const petRow = isWalkGait ? 1 : 0;
    const petBounce = Math.abs(Math.sin(petPhase)) * (isWalkGait ? 1.8 : 2.8);
    const petShadowScale = 1 - petBounce / 10;

    // Pet Drop Shadow
    ctx.save();
    ctx.translate(petX, petRoadY);
    ctx.fillStyle = 'rgba(30, 20, 15, 0.24)';
    ctx.beginPath();
    ctx.ellipse(0, 3, 14 * petShadowScale, 4 * petShadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Draw Shiba Sprite (Row 0 run, Row 1 calm walk in 8x8 sheet)
    if (assets.petShiba) {
      ctx.save();
      ctx.translate(petX, petRoadY - petBounce);
      ctx.rotate(isWalkGait ? 0.02 : 0.04);
      drawSprite(ctx, assets.petShiba, 8, 8, petFrame, petRow, -petDrawSize / 2, petGroundDy, petDrawSize, petDrawSize);
      ctx.restore();
    }

    // 12. FALLING SAKURA / AUTUMN PETALS / BIOLUMINESCENT FIREFLIES & TOKYO BOKEH
    const petalCount = 18;
    const petalColor = theme === 'sunset'
      ? 'rgba(235, 120, 70, 0.8)'
      : 'rgba(255, 185, 205, 0.85)';

    for (let i = 0; i < petalCount; i++) {
      const speedY = 32 + (i % 5) * 6;
      const speedX = 18 + (i % 4) * 8;
      const px = (((i * 73) - animTime * speedX) % (width + 60) + (width + 60)) % (width + 60) - 30;
      const py = (height * 0.25 + ((i * 47) + animTime * speedY)) % (height * 0.75);
      const sway = Math.sin(animTime * 3 + i) * 6;
      const rot = (animTime * 1.5 + i) * 0.4;

      ctx.save();
      if (isNight) {
        const hoverY = Math.sin(animTime * 2.4 + i) * 4;
        const pulse = 0.45 + 0.55 * Math.sin(animTime * 3.6 + i * 1.4);
        const haloRgb = stageId === 'tokyo'
          ? (i % 2 === 0 ? '255, 130, 235' : '110, 238, 255')
          : '226, 255, 128';
        ctx.translate(px + sway, py + hoverY);
        ctx.fillStyle = `rgba(${haloRgb}, ${0.22 * pulse})`;
        ctx.beginPath();
        ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(${haloRgb}, ${0.46 * pulse})`;
        ctx.beginPath();
        ctx.arc(0, 0, 4.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(255, 252, 210, ${0.9 * pulse})`;
        ctx.beginPath();
        ctx.arc(0, 0, 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = petalColor;
        ctx.translate(px + sway, py);
        ctx.rotate(rot);
        ctx.beginPath();
        ctx.ellipse(0, 0, 5, 2.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/75 backdrop-blur-md animate-in fade-in duration-200 select-none"
      onClick={onClose}
    >
      <div 
        className="relative max-w-2xl w-full bg-[#FAF7F2] rounded-3xl p-4 sm:p-6 border-2 border-[#E7DFD5] shadow-2xl space-y-3.5 text-[#2C2621]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xl">📸</span>
            <div>
              <h3 className="text-base sm:text-lg font-black text-[#2C2621] flex items-center gap-2">
                <span>บันทึกความทรงจำ Scenic Run</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#52796F]/15 text-[#52796F] font-bold">
                  ✨ แอนิเมชั่นขยับได้
                </span>
              </h3>
              <p className="text-[11px] text-[#8C827A]">
                สร้างภาพเคลื่อนไหวพร้อมสถิติวิ่งสำหรับแชร์ลง Instagram Story / Reels หรือบันทึกเก็บไว้
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/80 hover:bg-white text-[#8C827A] hover:text-[#2C2621] transition-all cursor-pointer shadow-cozy-sm"
            title="ปิด"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Format Switcher Tabs: 9:16 IG Story vs 3:2 Landscape */}
        <div className="flex items-center gap-1.5 p-1 bg-[#EDE6DC]/80 rounded-2xl w-fit">
          <button
            type="button"
            onClick={() => setFormat('story')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              format === 'story'
                ? 'bg-[#52796F] text-white shadow-cozy-sm'
                : 'text-[#6C635B] hover:text-[#2C2621]'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>สตอรี่แนวตั้ง (9:16 IG Story)</span>
          </button>
          <button
            type="button"
            onClick={() => setFormat('landscape')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              format === 'landscape'
                ? 'bg-[#52796F] text-white shadow-cozy-sm'
                : 'text-[#6C635B] hover:text-[#2C2621]'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>โปสการ์ดแนวนอน (3:2)</span>
          </button>
        </div>

        {/* Live Animation Canvas Preview Container */}
        <div className="relative rounded-2xl overflow-hidden shadow-cozy-lg border border-[#EDE6DC] bg-[#F7F4EE] flex items-center justify-center p-2 sm:p-3 max-h-[50vh]">
          {isAssetsLoaded ? (
            <div className="relative max-h-[46vh] flex items-center justify-center">
              <canvas 
                ref={canvasRef} 
                className="max-h-[46vh] w-auto max-w-full object-contain rounded-xl block shadow-md select-none"
                style={{
                  aspectRatio: format === 'story' ? '9 / 16' : '3 / 2'
                }}
              />
              <div className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-black/60 backdrop-blur-sm text-white text-[10px] font-bold flex items-center gap-1.5 pointer-events-none shadow-sm">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>LIVE ANIMATION</span>
              </div>
            </div>
          ) : (
            <div className="py-20 text-[#8C827A] text-xs font-mono animate-pulse flex flex-col items-center gap-2">
              <Loader2 className="w-8 h-8 animate-spin text-[#52796F]" />
              <span>กำลังโหลดฉาก Scenic และจัดทำแอนิเมชั่นสด...</span>
            </div>
          )}

          {/* Export Notification Toast */}
          {exportNotice && (
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 px-4 py-2 rounded-2xl bg-[#2C2621]/90 backdrop-blur-md text-white text-xs font-semibold shadow-xl flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2 z-10">
              <Sparkles className="w-4 h-4 text-[#E9C46A]" />
              <span>{exportNotice}</span>
            </div>
          )}
        </div>

        {/* Action Buttons & iPad Tip */}
        <div className="space-y-2 pt-1">
          {readyToSaveMedia ? (
            <div className="p-2.5 sm:p-3 rounded-2xl bg-[#EAF2EC] border border-[#B7D5C4] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 animate-in fade-in duration-200">
              <div className="flex items-center gap-2.5 min-w-0">
                {(readyToSaveMedia.kind === 'gif' || readyToSaveMedia.kind === 'png') && (
                  <img
                    src={readyToSaveMedia.previewUrl}
                    alt={readyToSaveMedia.name}
                    className="w-10 h-12 object-cover rounded-lg border border-[#52796F]/30 shrink-0 shadow-xs"
                    title="แตะค้างที่รูปภาพนี้เพื่อเลือก 'เพิ่มไปยังแอปรูปภาพ (Add to Photos)' บน iPad ได้ทันที"
                  />
                )}
                <div className="text-xs text-[#2C2621] min-w-0">
                  <div className="font-black text-[#2D5A40] truncate">
                    ✅ สร้างไฟล์ {readyToSaveMedia.kind.toUpperCase()} พร้อมบันทึกแล้ว ({readyToSaveMedia.name})
                  </div>
                  <div className="text-[11px] text-[#4E6E58]">
                    บน iPad: กด <b>"บันทึกลงอัลบั้มรูปภาพ / แชร์"</b> แล้วเลือก <b>Save Image / Save Video</b>
                    {(readyToSaveMedia.kind === 'gif' || readyToSaveMedia.kind === 'png') && ' (หรือแตะค้างที่ภาพตัวอย่างซ้ายมือ)'}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={async () => {
                    const res = await handleNativeSaveOrShare(
                      readyToSaveMedia.blob,
                      readyToSaveMedia.name,
                      readyToSaveMedia.kind
                    );
                    if (res === 'blocked') {
                      triggerBrowserFileDownload(readyToSaveMedia.blob, readyToSaveMedia.name);
                    }
                  }}
                  className="flex-1 sm:flex-initial px-3.5 py-2 rounded-xl bg-[#2D6A4F] hover:bg-[#1B4332] text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-sm cursor-pointer active:scale-95 transition-all"
                >
                  <Share2 className="w-4 h-4" />
                  <span>บันทึกลงอัลบั้มรูปภาพ / แชร์</span>
                </button>
                <button
                  type="button"
                  onClick={() => triggerBrowserFileDownload(readyToSaveMedia.blob, readyToSaveMedia.name)}
                  className="px-2.5 py-2 rounded-xl bg-white/90 hover:bg-white text-[#2D5A40] border border-[#B7D5C4] font-bold text-[11px] flex items-center justify-center gap-1 cursor-pointer active:scale-95 transition-all"
                  title="ดาวน์โหลดเก็บไว้ในแอปไฟล์ (Files -> Downloads)"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>ลงแอปไฟล์</span>
                </button>
              </div>
            </div>
          ) : (
            <p className="text-[11px] text-[#8C827A] text-center sm:text-left">
              💡 <span className="font-semibold text-[#5A5047]">สำหรับ iPad / iPhone:</span> หลังสร้าง <span className="text-[#3B664E] font-bold">GIF</span> หรือ <span className="text-[#9A641F] font-bold">วิดีโอ (MP4)</span> เสร็จ ให้กด <span className="text-[#2D6A4F] font-bold">"บันทึกลงอัลบั้มรูปภาพ / แชร์" → เลือก "Save Image / Save Video"</span> เพื่อเข้าแอปรูปภาพโดยตรง
            </p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2">
            {/* Native Share button */}
            {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && fileBlob && !readyToSaveMedia && (
              <button
                type="button"
                onClick={async () => {
                  const ext = fileName.endsWith('.gif') ? 'gif' : fileName.endsWith('.png') ? 'png' : 'video';
                  await handleNativeSaveOrShare(fileBlob, fileName, ext);
                }}
                className="flex-1 sm:flex-initial px-3.5 py-2 rounded-2xl bg-[#52796F] hover:bg-[#3B664E] text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-all shadow-cozy-sm cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                <span>แชร์ลง IG / รูปภาพ</span>
              </button>
            )}

            {/* Export Animated GIF button */}
            <button
              type="button"
              disabled={isExportingGif || isExportingVideo}
              onClick={handleExportGif}
              className={`flex-1 sm:flex-initial px-3.5 py-2 rounded-2xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all shadow-cozy-sm cursor-pointer ${
                isExportingGif
                  ? 'bg-[#E07A5F] text-white opacity-80 cursor-wait'
                  : 'bg-[#E07A5F] hover:bg-[#D46B4E] text-white'
              }`}
            >
              {isExportingGif ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>กำลังสร้าง GIF ({gifProgress}%)...</span>
                </>
              ) : (
                <>
                  <Film className="w-4 h-4" />
                  <span>ดาวน์โหลด GIF ขยับได้</span>
                </>
              )}
            </button>

            {/* Export Looping Video (MP4) button */}
            <button
              type="button"
              disabled={isExportingVideo || isExportingGif}
              onClick={handleExportVideo}
              className={`flex-1 sm:flex-initial px-3.5 py-2 rounded-2xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all shadow-cozy-sm cursor-pointer ${
                isExportingVideo
                  ? 'bg-[#B8860B] text-white opacity-80 cursor-wait'
                  : 'bg-[#B8860B] hover:bg-[#9A641F] text-white'
              }`}
            >
              {isExportingVideo ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>กำลังอัดวิดีโอ ({videoProgress}%)...</span>
                </>
              ) : (
                <>
                  <Film className="w-4 h-4" />
                  <span>บันทึกวิดีโอ (MP4)</span>
                </>
              )}
            </button>

            {/* Export Classic Static PNG button */}
            <button
              type="button"
              onClick={handleExportPng}
              className="flex-1 sm:flex-initial px-3.5 py-2 rounded-2xl bg-[#C46849] hover:bg-[#B3392B] text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-all shadow-cozy-sm cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>ภาพนิ่ง (PNG)</span>
            </button>

            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-2xl bg-[#EAE3D9] hover:bg-[#DDD5C7] text-[#5A5047] font-bold text-xs transition-all cursor-pointer"
            >
              ปิดหน้าต่าง
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
