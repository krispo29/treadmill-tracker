/**
 * Scientific calculations based on ACSM (American College of Sports Medicine) metabolic equations
 * and Exercise Physiology (Tanaka, Mifflin-St Jeor, WHO/Asian BMI).
 */

import type { TreadmillMetrics, WorkoutGoal, UserProfile, UserPhysiology } from '../types/treadmill';
import type { WorkoutRecord } from '../types/database';

/**
 * Calculates Caloric burn rate (kcal per minute) taking Incline & Speed into account.
 * 
 * ACSM Walking Formula (Speed <= 6.0 km/h or power hike):
 *   VO2 (ml/kg/min) = (0.1 * S) + (1.8 * S * G) + 3.5
 * 
 * ACSM Running Formula (Speed > 6.0 km/h):
 *   VO2 (ml/kg/min) = (0.2 * S) + (0.9 * S * G) + 3.5
 */
export function calculateAcsmCaloriesPerSecond(
  speedKmh: number,
  inclineLevel: number,
  weightKg: number = 70
): number {
  if (speedKmh <= 0.1) return 0;

  // Convert speed to meters per minute
  const speedMetersPerMin = speedKmh * (1000 / 60);

  // Incline levels 0-20
  const grade = Math.min(inclineLevel, 20) / 100;

  let vo2: number;
  if (speedKmh <= 6.0) {
    // Walking / Power Incline Hike formula
    vo2 = (0.1 * speedMetersPerMin) + (1.8 * speedMetersPerMin * grade) + 3.5;
  } else {
    // Running formula
    vo2 = (0.2 * speedMetersPerMin) + (0.9 * speedMetersPerMin * grade) + 3.5;
  }

  // 1 Liter of O2 consumed ~ 5 kcal
  const kcalPerMinute = (vo2 * weightKg / 1000) * 5.0;
  return kcalPerMinute / 60; // Calories per second
}

/**
 * Calculates complete physiological profile (BMI, Max HR, Zone 2, BMR)
 */
export function calculatePhysiology(profile: UserProfile): UserPhysiology {
  const { weightKg, heightCm, age, gender } = profile;
  
  // BMI
  const heightM = heightCm / 100;
  const bmi = heightM > 0 ? Number((weightKg / (heightM * heightM)).toFixed(1)) : 22.0;
  
  let bmiCategory = 'สมส่วน (Normal)';
  if (bmi < 18.5) bmiCategory = 'น้ำหนักน้อยกว่าเกณฑ์ (Underweight)';
  else if (bmi < 23.0) bmiCategory = 'สมส่วนสุขภาพดี (Normal)';
  else if (bmi < 25.0) bmiCategory = 'น้ำหนักเกินเกณฑ์ (Overweight)';
  else bmiCategory = 'โรคอ้วน (Obese)';

  // Max Heart Rate (Tanaka Equation: 208 - 0.7 * Age)
  const maxHeartRateBpm = Math.round(208 - (0.7 * age));

  // Zone 2 Target Range (60% - 70% of Max HR) - Peak fat oxidation zone
  const zone2MinBpm = Math.round(maxHeartRateBpm * 0.60);
  const zone2MaxBpm = Math.round(maxHeartRateBpm * 0.70);

  // BMR (Mifflin-St Jeor Equation)
  let bmrKcal = 10 * weightKg + 6.25 * heightCm - 5 * age;
  if (gender === 'male') {
    bmrKcal += 5;
  } else if (gender === 'female') {
    bmrKcal -= 161;
  } else {
    bmrKcal -= 78;
  }

  return {
    bmi,
    bmiCategory,
    maxHeartRateBpm,
    zone2MinBpm,
    zone2MaxBpm,
    bmrKcal: Math.round(bmrKcal)
  };
}

/**
 * Estimates pure fat oxidation in grams based on exercise intensity & incline.
 */
export function calculateFatGramsBurned(
  calories: number,
  speedKmh: number,
  inclineLevel: number
): number {
  if (calories <= 0) return 0;

  let fatRatio: number;
  if (speedKmh <= 5.5 && inclineLevel >= 6) {
    fatRatio = 0.70;
  } else if (speedKmh <= 6.5) {
    fatRatio = 0.60;
  } else if (speedKmh <= 9.0) {
    fatRatio = 0.45;
  } else if (speedKmh <= 12.0) {
    fatRatio = 0.30;
  } else {
    fatRatio = 0.18;
  }

  const fatCalories = calories * fatRatio;
  return Number((fatCalories / 9.0).toFixed(1));
}

/**
 * Estimates single step length (in meters) from height, gender, speed, and incline.
 * Walking (<= 6.0 km/h): ~0.413-0.415 * height, scaled gently by speed and incline.
 * Running (> 6.0 km/h): lengthens progressively with running speed.
 */
export function estimateStepLengthMeters(
  speedKmh: number,
  inclineLevel: number = 0,
  heightCm: number = 170,
  gender: string = 'other'
): number {
  const safeHeightM = (heightCm > 100 && heightCm < 250 ? heightCm : 170) / 100;
  const safeSpeed = Math.max(0.5, speedKmh || 4.0);

  let stepLength: number;
  if (safeSpeed <= 6.0) {
    const baseFactor = gender === 'male' ? 0.415 : gender === 'female' ? 0.413 : 0.414;
    const speedAdj = Math.min(1.12, Math.max(0.82, 0.85 + (safeSpeed / 4.5) * 0.15));
    stepLength = safeHeightM * baseFactor * speedAdj;
  } else {
    const runFactor = 0.45 + Math.min(0.45, ((safeSpeed - 6.0) / 10.0) * 0.40);
    stepLength = safeHeightM * runFactor;
  }

  // Uphill incline slightly shortens stride length (~0.8% per level, capped at 12%)
  const inclineAdj = 1 - Math.min(0.12, Math.max(0, inclineLevel) * 0.008);
  return Math.min(1.8, Math.max(0.45, stepLength * inclineAdj));
}

/**
 * Calculates estimated steps for a given distance segment (floating-point for smooth accumulation).
 */
export function calculateStepsForDistance(
  distanceMeters: number,
  speedKmh: number,
  inclineLevel: number = 0,
  heightCm: number = 170,
  gender: string = 'other'
): number {
  if (distanceMeters <= 0) return 0;
  const stepLength = estimateStepLengthMeters(speedKmh, inclineLevel, heightCm, gender);
  return distanceMeters / stepLength;
}

/**
 * Returns stored estimated_steps if available, or computes a retroactive estimate for older records.
 */
export function getWorkoutSteps(workout: Pick<
  WorkoutRecord,
  'estimated_steps' | 'distance_meters' | 'avg_speed_kmh' | 'avg_incline' | 'user_height_cm' | 'user_gender'
>): number {
  if (typeof workout.estimated_steps === 'number' && workout.estimated_steps > 0) {
    return Math.round(workout.estimated_steps);
  }
  if (!workout.distance_meters || workout.distance_meters <= 0) return 0;
  return Math.round(
    calculateStepsForDistance(
      workout.distance_meters,
      workout.avg_speed_kmh || 4.0,
      workout.avg_incline || 0,
      workout.user_height_cm || 170,
      workout.user_gender || 'other'
    )
  );
}

/**
 * Formats speed into runner's pace (minutes and seconds per kilometer).
 */
export function formatPace(speedKmh: number): string {
  if (speedKmh <= 0.3) return "--'--\"";
  const secondsPerKm = Math.round(3600 / speedKmh);
  const minutes = Math.floor(secondsPerKm / 60);
  const remainingSeconds = secondsPerKm % 60;
  return `${minutes}'${remainingSeconds.toString().padStart(2, '0')}"`;
}

/**
 * Formats elapsed seconds into HH:MM:SS or MM:SS
 */
export function formatDuration(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;

  if (hrs > 0) {
    return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

/**
 * Calculates progress for the current Workout Goal
 */
export function calculateGoalProgress(
  metrics: TreadmillMetrics,
  goal: WorkoutGoal
): { progress: number; currentFormatted: string; targetFormatted: string; isComplete: boolean } {
  if (goal.type === 'none' || goal.target <= 0) {
    return { progress: 0, currentFormatted: '0', targetFormatted: '0', isComplete: false };
  }

  let currentVal = 0;
  let currentFormatted = '';
  let targetFormatted = '';

  switch (goal.type) {
    case 'distance': {
      currentVal = metrics.distanceMeters / 1000;
      currentFormatted = `${currentVal.toFixed(2)} km`;
      targetFormatted = `${goal.target.toFixed(1)} km`;
      break;
    }
    case 'time': {
      currentVal = metrics.elapsedSeconds / 60;
      currentFormatted = `${Math.floor(currentVal)} นาที`;
      targetFormatted = `${goal.target} นาที`;
      break;
    }
    case 'calories': {
      currentVal = metrics.caloriesBurned;
      currentFormatted = `${Math.round(currentVal)} kcal`;
      targetFormatted = `${goal.target} kcal`;
      break;
    }
    case 'elevation': {
      currentVal = metrics.elevationGainMeters;
      currentFormatted = `${Math.round(currentVal)} m`;
      targetFormatted = `${goal.target} m`;
      break;
    }
  }

  const progress = Math.min(100, Math.round((currentVal / goal.target) * 100));
  const isComplete = currentVal >= goal.target;

  return { progress, currentFormatted, targetFormatted, isComplete };
}

export interface Landmark {
  name: string;
  heightMeters: number;
  icon: string;
}

export const LANDMARKS: Landmark[] = [
  { name: 'บันได 10 ชั้น', heightMeters: 30, icon: '🏢' },
  { name: 'อนุสาวรีย์ชัยสมรภูมิ', heightMeters: 50, icon: '🏛️' },
  { name: 'วัดอรุณฯ', heightMeters: 82, icon: '🛕' },
  { name: 'รูปปั้นเทพีเสรีภาพ', heightMeters: 93, icon: '🗽' },
  { name: 'หอไอเฟล (ชั้น 2)', heightMeters: 115, icon: '🗼' },
  { name: 'ตึกคิงเพาเวอร์ มหานคร', heightMeters: 314, icon: '🏙️' },
  { name: 'ตึกใบหยก 2', heightMeters: 304, icon: '🏢' },
  { name: 'หอไอเฟล (ยอดตึก)', heightMeters: 330, icon: '🗼' },
  { name: 'ตึกเอ็มไพร์สเตต', heightMeters: 381, icon: '🏙️' },
  { name: 'ยอดดอยสุเทพ', heightMeters: 1000, icon: '⛰️' },
  { name: 'ยอดดอยอินทนนท์', heightMeters: 2565, icon: '🏔️' },
];

export function getNearestLandmark(elevationMeters: number): { current: Landmark; progress: number } {
  if (elevationMeters <= 0) {
    return { current: LANDMARKS[0], progress: 0 };
  }
  for (const landmark of LANDMARKS) {
    if (elevationMeters < landmark.heightMeters) {
      const progress = Math.min(100, Math.round((elevationMeters / landmark.heightMeters) * 100));
      return { current: landmark, progress };
    }
  }
  return { current: LANDMARKS[LANDMARKS.length - 1], progress: 100 };
}

export interface SpeedPillInfo {
  label: string;
  icon: string;
  color: string;
}

export function getSpeedPillInfo(speed: number): SpeedPillInfo {
  if (speed <= 3.2) {
    return { label: 'เดินเบา', icon: '🚶', color: 'border-teal-500/40 bg-teal-950/40 text-teal-300 hover:bg-teal-900/40' };
  }
  if (speed <= 4.8) {
    return { label: 'เดินเร็ว', icon: '🚶‍♂️', color: 'border-emerald-500/40 bg-emerald-950/40 text-emerald-300 hover:bg-emerald-900/40' };
  }
  if (speed <= 6.8) {
    return { label: 'จ็อกกิ้ง', icon: '🏃', color: 'border-cyan-500/40 bg-cyan-950/40 text-cyan-300 hover:bg-cyan-900/40' };
  }
  if (speed <= 8.8) {
    return { label: 'วิ่งสบาย', icon: '⚡', color: 'border-blue-500/40 bg-blue-950/40 text-blue-300 hover:bg-blue-900/40' };
  }
  if (speed <= 10.8) {
    return { label: 'วิ่งเร็ว', icon: '🔥', color: 'border-amber-500/40 bg-amber-950/40 text-amber-300 hover:bg-amber-900/40' };
  }
  return { label: 'สปรินต์', icon: '🚀', color: 'border-rose-500/40 bg-rose-950/40 text-rose-300 hover:bg-rose-900/40' };
}

export interface CalorieReward {
  thresholdKcal: number;
  foodName: string;
  emoji: string;
  equivalentDetail: string;
  motivationalQuote: string;
}

export const CALORIE_REWARDS: CalorieReward[] = [
  {
    thresholdKcal: 500,
    foodName: 'ข้าวกะเพราหมูกรอบไข่ดาว',
    emoji: '🍛',
    equivalentDetail: 'เบิร์นทดแทนมื้อหนักจัดเต็ม 1 จานใหญ่ (500+ kcal)',
    motivationalQuote: 'สุดยอดพลังงานระดับ Beast Mode! เผาผลาญมื้อใหญ่หมดเกลี้ยง!'
  },
  {
    thresholdKcal: 380,
    foodName: 'พิซซ่าหน้าชีส 2 ชิ้นโต',
    emoji: '🍕',
    equivalentDetail: 'เบิร์นพลังงานเท่ากับพิซซ่าหน้าโปรด 2 ชิ้นโต (~400 kcal)',
    motivationalQuote: 'ฟอร์มวิ่งระดับพรีเมียม เผาผลาญสะใจมาก!'
  },
  {
    thresholdKcal: 280,
    foodName: 'ชานมไข่มุกหวานปกติ 1 แก้ว',
    emoji: '🧋',
    equivalentDetail: 'เบิร์นหมดแก้ว ไม่ต้องรู้สึกผิดอีกต่อไป (~300 kcal)',
    motivationalQuote: 'ลบล้างแคลอรี่ชานมไข่มุกแก้วโปรดได้อย่างหมดจด!'
  },
  {
    thresholdKcal: 180,
    foodName: 'เฟรนช์ฟรายส์ทอดกรอบ',
    emoji: '🍟',
    equivalentDetail: 'เผาผลาญเทียบเท่าเฟรนช์ฟรายส์ทอดกรอบ 1 ซอง (~200 kcal)',
    motivationalQuote: 'วิ่งสม่ำเสมอ ร่างกายแข็งแรงและเผาผลาญได้ดียิ่งขึ้น!'
  },
  {
    thresholdKcal: 100,
    foodName: 'กล้วยหอมทอง 1 ลูกใหญ่',
    emoji: '🍌',
    equivalentDetail: 'เผาผลาญพลังงานเท่ากับกล้วยหอมทอง 1 ลูก (~110 kcal)',
    motivationalQuote: 'เซสชั่นคุณภาพ ร่างกายสดชื่นและกระปรี้กระเปร่า!'
  },
  {
    thresholdKcal: 0,
    foodName: 'แอปเปิ้ลฟูจิผลใหญ่ 1 ผล',
    emoji: '🍎',
    equivalentDetail: 'เบิร์นความสดชื่นเริ่มต้นการออกกำลังกาย (~80 kcal)',
    motivationalQuote: 'ก้าวแรกของการขยับร่างกาย เยี่ยมมากที่เริ่มลงมือทำ!'
  }
];

export function getCalorieReward(calories: number): CalorieReward {
  for (const reward of CALORIE_REWARDS) {
    if (calories >= reward.thresholdKcal) {
      return reward;
    }
  }
  return CALORIE_REWARDS[CALORIE_REWARDS.length - 1];
}
