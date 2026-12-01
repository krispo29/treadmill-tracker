import React, { useEffect } from 'react';
import { X, ChevronLeft, ChevronRight, Lock, CheckCircle2, Clock, Zap, Sparkles, Compass } from 'lucide-react';
import {
  SCENIC_CHECKPOINTS,
  formatSplitPace,
  type CheckpointSplitRecord,
  type ScenicCheckpoint,
  type ScenicStageId,
  type UnlockedCheckpointHistoryItem,
} from '../services/scenicCheckpoints';
import { formatDuration } from '../services/calculations';

interface ScenicCheckpointPolaroidModalProps {
  checkpoint: ScenicCheckpoint | null;
  currentDistanceMeters: number;
  currentSpeedKmh: number;
  sessionSplit?: CheckpointSplitRecord | null;
  historyRecord?: UnlockedCheckpointHistoryItem | null;
  onPreviewApproach?: (checkpoint: ScenicCheckpoint) => void;
  onClose: () => void;
  onSelectCheckpoint: (checkpoint: ScenicCheckpoint) => void;
}

interface CheckpointArtworkProps {
  checkpoint: ScenicCheckpoint;
  containerClassName?: string;
  singleImgClassName?: string;
  cropImgClassName?: string;
}

export const CheckpointArtwork: React.FC<CheckpointArtworkProps> = ({
  checkpoint,
  containerClassName = 'w-12 h-12',
  singleImgClassName = 'w-full h-full object-contain',
  cropImgClassName = '',
}) => {
  if (checkpoint.spriteCrop) {
    const { cols, rows, col, row } = checkpoint.spriteCrop;
    return (
      <div className={`relative aspect-square overflow-hidden shrink-0 ${containerClassName}`}>
        <img
          src={checkpoint.imageSrc}
          alt={checkpoint.label}
          className={`select-none pointer-events-none ${cropImgClassName}`}
          style={{
            position: 'absolute',
            maxWidth: 'none',
            maxHeight: 'none',
            width: `${cols * 100}%`,
            height: `${rows * 100}%`,
            left: `${-col * 100}%`,
            top: `${-row * 100}%`,
            imageRendering: 'pixelated',
          }}
        />
      </div>
    );
  }

  return (
    <img
      src={checkpoint.imageSrc}
      alt={checkpoint.label}
      className={singleImgClassName}
      style={{ imageRendering: 'pixelated' }}
    />
  );
};

const STAGE_BACKDROP_STYLES: Record<
  ScenicStageId,
  { skyGradient: string; groundColor: string; horizonGlow: string }
> = {
  kamakura: {
    skyGradient: 'from-[#DCEEF2] via-[#F6EFE2] to-[#C8E0D8]',
    groundColor: '#395B4A',
    horizonGlow: 'rgba(130, 195, 185, 0.35)',
  },
  kyoto: {
    skyGradient: 'from-[#E9E4D8] via-[#F7ECDC] to-[#D4DEC9]',
    groundColor: '#364A3B',
    horizonGlow: 'rgba(218, 125, 76, 0.25)',
  },
  hokkaido: {
    skyGradient: 'from-[#E5E2F4] via-[#F4EEF9] to-[#DCE8E4]',
    groundColor: '#4B5B4A',
    horizonGlow: 'rgba(154, 122, 198, 0.28)',
  },
  tokyo: {
    skyGradient: 'from-[#1F2442] via-[#34305B] to-[#563B59]',
    groundColor: '#1E2030',
    horizonGlow: 'rgba(245, 168, 72, 0.28)',
  },
};

export const ScenicCheckpointPolaroidModal: React.FC<ScenicCheckpointPolaroidModalProps> = ({
  checkpoint,
  currentDistanceMeters,
  currentSpeedKmh,
  sessionSplit,
  historyRecord,
  onPreviewApproach,
  onClose,
  onSelectCheckpoint,
}) => {
  useEffect(() => {
    if (!checkpoint) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft') {
        const idx = SCENIC_CHECKPOINTS.findIndex((c) => c.id === checkpoint.id);
        if (idx > 0) onSelectCheckpoint(SCENIC_CHECKPOINTS[idx - 1]);
      } else if (e.key === 'ArrowRight') {
        const idx = SCENIC_CHECKPOINTS.findIndex((c) => c.id === checkpoint.id);
        if (idx >= 0 && idx < SCENIC_CHECKPOINTS.length - 1) {
          onSelectCheckpoint(SCENIC_CHECKPOINTS[idx + 1]);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [checkpoint, onClose, onSelectCheckpoint]);

  if (!checkpoint) return null;

  const currentIndex = SCENIC_CHECKPOINTS.findIndex((c) => c.id === checkpoint.id);
  const prevCheckpoint = currentIndex > 0 ? SCENIC_CHECKPOINTS[currentIndex - 1] : null;
  const nextCheckpoint =
    currentIndex >= 0 && currentIndex < SCENIC_CHECKPOINTS.length - 1
      ? SCENIC_CHECKPOINTS[currentIndex + 1]
      : null;

  const isPassedInCurrentView = currentDistanceMeters >= checkpoint.distanceMeters;
  const isPreviouslyUnlocked = Boolean(historyRecord);
  const isUnlockedOrPassed = isPassedInCurrentView || isPreviouslyUnlocked || Boolean(sessionSplit);
  const metersRemaining = Math.max(0, Math.round(checkpoint.distanceMeters - currentDistanceMeters));
  const approachPercent = Math.min(
    100,
    Math.max(0, (currentDistanceMeters / checkpoint.distanceMeters) * 100)
  );

  const etaSeconds =
    metersRemaining > 0 && currentSpeedKmh > 0.3
      ? Math.round((metersRemaining / 1000 / currentSpeedKmh) * 3600)
      : null;

  const backdrop = STAGE_BACKDROP_STYLES[checkpoint.stageId];
  const isTokyoNight = checkpoint.stageId === 'tokyo';

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4 bg-[#1E1A16]/65 backdrop-blur-md animate-in fade-in duration-200 select-none"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-[28px] bg-[#FAF7F2] border-2 border-[#E6DDD0] shadow-2xl text-[#2C2621] p-3.5 sm:p-5 space-y-3.5 animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="px-2.5 py-1 rounded-full text-[11px] font-black tracking-wide text-white shadow-sm shrink-0"
              style={{ backgroundColor: checkpoint.stageAccent }}
            >
              📍 จุดที่ {checkpoint.globalIndex}/12
            </span>
            <span className="text-xs font-bold text-[#7A6E65] truncate">
              {checkpoint.stageName}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white border border-[#E5DDD0] text-[#7A6E65] hover:text-[#2C2621] hover:bg-[#F3EFE6] flex items-center justify-center transition-all cursor-pointer shrink-0 shadow-cozy-sm"
            aria-label="ปิดการ์ดโพลารอยด์"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* POLAROID FRAME CARD */}
        <div className="bg-white rounded-3xl p-3 sm:p-3.5 border border-[#E5DDD0] shadow-cozy-md">
          {/* Scenic Photo Viewport */}
          <div
            className={`relative h-48 sm:h-56 w-full rounded-2xl overflow-hidden border border-[#EAE2D6] bg-gradient-to-b ${backdrop.skyGradient} flex items-end justify-center`}
          >
            {/* Subtle Ambient Sun/Moon Glow */}
            <div
              className="absolute inset-x-0 bottom-8 h-24 pointer-events-none"
              style={{
                background: `radial-gradient(circle at 50% 80%, ${backdrop.horizonGlow}, transparent 70%)`,
              }}
            />

            {/* Tokyo twinkling sky stars */}
            {isTokyoNight && (
              <div className="absolute inset-0 pointer-events-none opacity-80">
                <span className="absolute top-6 left-10 w-1 h-1 rounded-full bg-amber-200" />
                <span className="absolute top-10 left-1/3 w-1.5 h-1.5 rounded-full bg-cyan-200 animate-pulse" />
                <span className="absolute top-5 right-1/4 w-1 h-1 rounded-full bg-white" />
                <span className="absolute top-14 right-14 w-1 h-1 rounded-full bg-amber-100" />
              </div>
            )}

            {/* Proportional Scenic Ground Strip */}
            <div
              className="absolute inset-x-0 bottom-0 h-8 border-t border-white/20"
              style={{ backgroundColor: backdrop.groundColor }}
            />

            {/* Landmark Illustration / Pixel Art Sprite */}
            <CheckpointArtwork
              checkpoint={checkpoint}
              containerClassName={`relative z-10 h-40 w-40 sm:h-48 sm:w-48 mb-2 drop-shadow-md transition-all duration-300 ${
                !isUnlockedOrPassed ? 'opacity-90 saturate-[0.9]' : ''
              }`}
              singleImgClassName={`relative z-10 max-h-[82%] max-w-[88%] object-contain mb-3 drop-shadow-md transition-all duration-300 ${
                !isUnlockedOrPassed ? 'opacity-90 saturate-[0.9]' : ''
              }`}
            />

            {/* Top-Left Distance Pill */}
            <div className="absolute top-2.5 left-2.5 z-20 flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/92 backdrop-blur-sm border border-[#E5DDD0] shadow-sm text-[11px] font-black text-[#2C2621]">
              <span>{checkpoint.icon}</span>
              <span className="font-mono text-[#3B664E]">{checkpoint.km.toFixed(1)} km</span>
            </div>

            {/* Top-Right Eki-Stamp Medallion */}
            <div
              className={`absolute top-2.5 right-2.5 z-20 w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-[#FAF7F2]/95 border border-[#DFD5C5] p-0.5 shadow-md -rotate-6 flex items-center justify-center transition-all ${
                isUnlockedOrPassed ? 'opacity-100' : 'opacity-45 grayscale'
              }`}
              title={
                isUnlockedOrPassed
                  ? `ตราประทับประจำเมือง ${checkpoint.stageName}`
                  : 'วิ่งผ่านจุดนี้เพื่อประทับตราเต็มสี'
              }
            >
              <img
                src={checkpoint.stampSrc}
                alt={checkpoint.stageName}
                className="w-full h-full object-contain"
              />
            </div>

            {/* Bottom-Left Status Pill inside Photo */}
            <div className="absolute bottom-2.5 left-2.5 z-20">
              {sessionSplit || isPassedInCurrentView ? (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#2D6A4F]/95 text-white text-[11px] font-bold shadow-md border border-white/20">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#B7E4C7]" />
                  <span>
                    {sessionSplit
                      ? `ผ่านแล้วเมื่อ ${formatDuration(sessionSplit.reachedAtSeconds)}`
                      : 'ผ่านระยะจุดนี้แล้ว'}
                  </span>
                </div>
              ) : isPreviouslyUnlocked ? (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FFFDF8]/95 text-[#7D6608] text-[11px] font-bold shadow-md border border-[#F3D19E]">
                  <Sparkles className="w-3.5 h-3.5 text-[#D97706]" />
                  <span>
                    เคยพิชิตแล้ว ({historyRecord?.visitCount ?? 1} ครั้ง) • อีก{' '}
                    {metersRemaining >= 1000
                      ? `${(metersRemaining / 1000).toFixed(2)} km`
                      : `${metersRemaining} m`}
                  </span>
                </div>
              ) : (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#2C2621]/85 text-[#FAF7F2] text-[11px] font-bold shadow-md border border-white/15 backdrop-blur-sm">
                  <Lock className="w-3 h-3 text-[#F5BA42]" />
                  <span>
                    อีก{' '}
                    {metersRemaining >= 1000
                      ? `${(metersRemaining / 1000).toFixed(2)} km`
                      : `${metersRemaining} m`}{' '}
                    จะถึงจุดนี้
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Polaroid White Handwritten-Style Caption Area */}
          <div className="pt-3 px-1">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-base sm:text-lg font-black text-[#2C2621] leading-snug">
                {checkpoint.label}
              </h3>
              <span className="text-xs font-bold text-[#9E3B2B] shrink-0">
                {checkpoint.nameJa}
              </span>
            </div>
            <p className="text-[11px] font-semibold text-[#8C827A] tracking-wide uppercase mt-0.5">
              {checkpoint.nameEn}
            </p>
          </div>
        </div>

        {/* TELEMETRY SPLIT / APPROACH PROGRESS STRIP */}
        {sessionSplit ? (
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-2xl bg-white border border-[#E6DDD0] p-2.5 text-center shadow-cozy-sm">
              <div className="text-[10px] font-bold text-[#8C827A] flex items-center justify-center gap-1">
                <Clock className="w-3 h-3 text-[#3B664E]" />
                <span>เวลาถึงจุดนี้</span>
              </div>
              <div className="text-sm sm:text-base font-black font-mono text-[#2C2621] mt-0.5">
                {formatDuration(sessionSplit.reachedAtSeconds)}
              </div>
              <div className="text-[10px] font-mono text-[#52796F]">
                ช่วง +{formatDuration(sessionSplit.splitDurationSeconds)}
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-[#E6DDD0] p-2.5 text-center shadow-cozy-sm">
              <div className="text-[10px] font-bold text-[#8C827A] flex items-center justify-center gap-1">
                <Compass className="w-3 h-3 text-[#D97706]" />
                <span>เพซช่วงนี้</span>
              </div>
              <div className="text-sm sm:text-base font-black font-mono text-[#B7791F] mt-0.5">
                {formatSplitPace(sessionSplit.splitPaceSecondsPerKm)}
              </div>
              <div className="text-[10px] font-mono text-[#8C827A]">/km</div>
            </div>

            <div className="rounded-2xl bg-white border border-[#E6DDD0] p-2.5 text-center shadow-cozy-sm">
              <div className="text-[10px] font-bold text-[#8C827A] flex items-center justify-center gap-1">
                <Zap className="w-3 h-3 text-[#2B6CB0]" />
                <span>สปีดตอนผ่าน</span>
              </div>
              <div className="text-sm sm:text-base font-black font-mono text-[#2B6CB0] mt-0.5">
                {sessionSplit.speedAtPassKmh.toFixed(1)}
              </div>
              <div className="text-[10px] font-mono text-[#8C827A]">km/h</div>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl bg-white border border-[#E6DDD0] p-3 shadow-cozy-sm space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold">
              <span className="text-[#5A5047]">
                {isPassedInCurrentView
                  ? '✅ วิ่งผ่านระยะทางจุดเช็คพอยต์นี้แล้ว'
                  : `📍 ระยะทางถึงจุดนี้ (${currentDistanceMeters.toFixed(0)} / ${checkpoint.distanceMeters} m)`}
              </span>
              <span className="font-mono text-[#3B664E]">
                {approachPercent.toFixed(0)}%
                {etaSeconds !== null ? ` • ประมาณ ${formatDuration(etaSeconds)}` : ''}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-[#EAE3D9] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${approachPercent}%`,
                  backgroundColor: checkpoint.stageAccent,
                }}
              />
            </div>
            {historyRecord?.bestSplitPaceSecondsPerKm && (
              <div className="text-[10px] font-bold text-[#B7791F] pt-0.5">
                🏆 สถิติเพซช่วงนี้เร็วสุดที่เคยทำได้:{' '}
                <span className="font-mono">
                  {formatSplitPace(historyRecord.bestSplitPaceSecondsPerKm)} /km
                </span>
              </div>
            )}
          </div>
        )}

        {/* CONTENT CARDS: STORY + COACHING TIP + AID STATION TREAT */}
        <div className="space-y-2.5">
          {/* Micro-Story */}
          <div className="rounded-2xl bg-white border border-[#EAE2D6] p-3 shadow-cozy-sm">
            <div className="text-[11px] font-black text-[#8C6D46] mb-1 flex items-center gap-1.5">
              <span>📖</span>
              <span>เรื่องราวประจำสถานที่ (MICRO-STORY)</span>
            </div>
            <p className="text-xs sm:text-[13px] text-[#3F3731] leading-relaxed">
              {checkpoint.microStory}
            </p>
          </div>

          {/* Coaching Tip + Aid Station Treat Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {/* Coaching Tip */}
            <div className="rounded-2xl bg-[#EAF4F1] border border-[#C6DFD7] p-3 shadow-cozy-sm">
              <div className="text-[11px] font-black text-[#2D5A4B] mb-1 flex items-center gap-1.5">
                <span>🏃</span>
                <span>ทิปปรับจังหวะวิ่ง</span>
              </div>
              <p className="text-[11px] sm:text-xs text-[#2B463C] leading-relaxed">
                {checkpoint.coachingTip}
              </p>
            </div>

            {/* Aid Station Treat */}
            <div className="rounded-2xl bg-[#FEF6E7] border border-[#F2D59B] p-3 shadow-cozy-sm flex flex-col justify-between gap-1.5">
              <div>
                <div className="text-[11px] font-black text-[#9A5B13] mb-1 flex items-center justify-between gap-1">
                  <span>🍡 จุดบริการของว่าง</span>
                  <span className="px-1.5 py-0.5 rounded-full bg-white/90 border border-[#F2D59B] text-[9px] text-[#B7791F]">
                    {checkpoint.aidStationTreat.energyBoostLabel}
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-2xl leading-none shrink-0 mt-0.5">
                    {checkpoint.aidStationTreat.emoji}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-black text-[#2C2621] leading-tight">
                      {checkpoint.aidStationTreat.name}
                    </div>
                    <div className="text-[10px] font-semibold text-[#8C7454]">
                      {checkpoint.aidStationTreat.nameJa}
                    </div>
                  </div>
                </div>
              </div>
              <p className="text-[11px] text-[#6B5436] leading-snug">
                {checkpoint.aidStationTreat.description}
              </p>
            </div>
          </div>
        </div>

        {/* Bottom Prev / Next Checkpoint Switcher */}
        <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#E6DDD0]">
          <button
            type="button"
            disabled={!prevCheckpoint}
            onClick={() => prevCheckpoint && onSelectCheckpoint(prevCheckpoint)}
            className="flex items-center gap-1 px-3 py-2 rounded-2xl bg-white border border-[#E5DDD0] text-xs font-bold text-[#443830] hover:bg-[#F3EFE6] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-all shadow-cozy-sm"
          >
            <ChevronLeft className="w-4 h-4" />
            <span className="hidden sm:inline">
              {prevCheckpoint ? `${prevCheckpoint.km.toFixed(1)} km` : 'จุดแรก'}
            </span>
            <span className="sm:hidden">ก่อนหน้า</span>
          </button>

          <div className="flex flex-col items-center gap-1">
            {onPreviewApproach && (
              <button
                type="button"
                onClick={() => {
                  onPreviewApproach(checkpoint);
                  onClose();
                }}
                className="px-2.5 py-1 rounded-full bg-[#EAF4F1] hover:bg-[#DCECE6] border border-[#B8D8D0] text-[10px] font-black text-[#2D523E] cursor-pointer transition-all active:scale-95"
              >
                👀 จำลองเดินเข้าจุดนี้
              </button>
            )}
            <div className="text-[10px] font-bold text-[#8C827A] text-center">
              แตะซ้าย–ขวาเพื่อดูครบทั้ง 12 จุด
            </div>
          </div>

          <button
            type="button"
            disabled={!nextCheckpoint}
            onClick={() => nextCheckpoint && onSelectCheckpoint(nextCheckpoint)}
            className="flex items-center gap-1 px-3 py-2 rounded-2xl bg-white border border-[#E5DDD0] text-xs font-bold text-[#443830] hover:bg-[#F3EFE6] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-all shadow-cozy-sm"
          >
            <span className="hidden sm:inline">
              {nextCheckpoint ? `${nextCheckpoint.km.toFixed(1)} km` : 'จุดสุดท้าย'}
            </span>
            <span className="sm:hidden">ถัดไป</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
