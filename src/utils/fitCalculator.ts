export type GarmentCategory = 'tees' | 'waffles' | 'hoodies';
export type DrapePreference = 'oversized' | 'standard' | 'fitted';
export type UnitSystem = 'metric' | 'imperial';
export type SizeOption = 'S' | 'M' | 'L' | 'XL' | 'XXL';

export interface DimensionRow {
  size: SizeOption;
  chestCm: number;
  lengthCm: number;
  shoulderCm: number;
  sleeveCm: number;
  chestIn: number;
  lengthIn: number;
  shoulderIn: number;
  sleeveIn: number;
}

export interface ModelProfile {
  id: string;
  name: string;
  heightMetric: string;
  heightImperial: string;
  weightMetric: string;
  weightImperial: string;
  sizeWorn: SizeOption;
  category: GarmentCategory;
  categoryLabel: string;
  fitAssessment: string;
  silhouetteNote: string;
}

export interface FitRecommendation {
  size: SizeOption;
  confidence: number;
  narrative: string;
}

export const SIZE_ORDER: readonly SizeOption[] = ['S', 'M', 'L', 'XL', 'XXL'];

export const MEASUREMENT_MATRIX: Record<GarmentCategory, DimensionRow[]> = {
  tees: [
    { size: 'S', chestCm: 54, lengthCm: 70, shoulderCm: 52, sleeveCm: 22, chestIn: 21.3, lengthIn: 27.6, shoulderIn: 20.5, sleeveIn: 8.7 },
    { size: 'M', chestCm: 57, lengthCm: 72, shoulderCm: 54, sleeveCm: 23, chestIn: 22.4, lengthIn: 28.3, shoulderIn: 21.3, sleeveIn: 9.1 },
    { size: 'L', chestCm: 60, lengthCm: 74, shoulderCm: 56, sleeveCm: 24, chestIn: 23.6, lengthIn: 29.1, shoulderIn: 22.0, sleeveIn: 9.4 },
    { size: 'XL', chestCm: 63, lengthCm: 76, shoulderCm: 58, sleeveCm: 25, chestIn: 24.8, lengthIn: 29.9, shoulderIn: 22.8, sleeveIn: 9.8 },
    { size: 'XXL', chestCm: 66, lengthCm: 78, shoulderCm: 60, sleeveCm: 26, chestIn: 26.0, lengthIn: 30.7, shoulderIn: 23.6, sleeveIn: 10.2 },
  ],
  waffles: [
    { size: 'S', chestCm: 52, lengthCm: 71, shoulderCm: 50, sleeveCm: 63, chestIn: 20.5, lengthIn: 28.0, shoulderIn: 19.7, sleeveIn: 24.8 },
    { size: 'M', chestCm: 55, lengthCm: 73, shoulderCm: 52, sleeveCm: 65, chestIn: 21.7, lengthIn: 28.7, shoulderIn: 20.5, sleeveIn: 25.6 },
    { size: 'L', chestCm: 58, lengthCm: 75, shoulderCm: 54, sleeveCm: 67, chestIn: 22.8, lengthIn: 29.5, shoulderIn: 21.3, sleeveIn: 26.4 },
    { size: 'XL', chestCm: 61, lengthCm: 77, shoulderCm: 56, sleeveCm: 69, chestIn: 24.0, lengthIn: 30.3, shoulderIn: 22.0, sleeveIn: 27.2 },
    { size: 'XXL', chestCm: 64, lengthCm: 79, shoulderCm: 58, sleeveCm: 71, chestIn: 25.2, lengthIn: 31.1, shoulderIn: 22.8, sleeveIn: 28.0 },
  ],
  hoodies: [
    { size: 'S', chestCm: 60, lengthCm: 69, shoulderCm: 58, sleeveCm: 62, chestIn: 23.6, lengthIn: 27.2, shoulderIn: 22.8, sleeveIn: 24.4 },
    { size: 'M', chestCm: 63, lengthCm: 71, shoulderCm: 60, sleeveCm: 64, chestIn: 24.8, lengthIn: 28.0, shoulderIn: 23.6, sleeveIn: 25.2 },
    { size: 'L', chestCm: 66, lengthCm: 73, shoulderCm: 62, sleeveCm: 66, chestIn: 26.0, lengthIn: 28.7, shoulderIn: 24.4, sleeveIn: 26.0 },
    { size: 'XL', chestCm: 69, lengthCm: 75, shoulderCm: 64, sleeveCm: 68, chestIn: 27.2, lengthIn: 29.5, shoulderIn: 25.2, sleeveIn: 26.8 },
    { size: 'XXL', chestCm: 72, lengthCm: 77, shoulderCm: 66, sleeveCm: 70, chestIn: 28.3, lengthIn: 30.3, shoulderIn: 26.0, sleeveIn: 27.6 },
  ],
};

export const MODEL_PROFILES: ModelProfile[] = [
  {
    id: 'm1',
    name: 'KAI (SECTOR-01)',
    heightMetric: '185 cm',
    heightImperial: '6\'1"',
    weightMetric: '74 kg',
    weightImperial: '163 lbs',
    sizeWorn: 'L',
    category: 'tees',
    categoryLabel: '240 GSM Boxy Tee',
    fitAssessment: 'True signature boxy fit with 2.5" drop shoulder hang and clean perpendicular torso drape.',
    silhouetteNote: 'Standard Boxy Cut: Zero waist taper; collar stays flush with trapezius line.',
  },
  {
    id: 'm2',
    name: 'ELENA (SECTOR-04)',
    heightMetric: '175 cm',
    heightImperial: '5\'9"',
    weightMetric: '62 kg',
    weightImperial: '136 lbs',
    sizeWorn: 'M',
    category: 'waffles',
    categoryLabel: '240 GSM Cotton Blend Waffle',
    fitAssessment: 'Comfortably articulated contour. Waffle knit cuffs stack cleanly at the wrists with minimal bulk.',
    silhouetteNote: 'Cotton Blend Knit: 240 GSM waffle weave stretches fluidly across shoulders with comfortable thermal breathability.',
  },
  {
    id: 'm3',
    name: 'REZA (SECTOR-09)',
    heightMetric: '190 cm',
    heightImperial: '6\'3"',
    weightMetric: '86 kg',
    weightImperial: '189 lbs',
    sizeWorn: 'XL',
    category: 'hoodies',
    categoryLabel: 'Pure Cotton 360 GSM Hoodie',
    fitAssessment: 'Substantial structural posture. Double-ply hood stands completely rigid and uncollapsed.',
    silhouetteNote: 'Pure Cotton Shell: Dense 360 GSM pure cotton creates an imposing brutalist silhouette with self-supporting hood contour.',
  },
];

export function convertCmToFeetInches(heightCm: number): { feet: number; inches: number } {
  const totalInches = Math.round(heightCm / 2.54);
  return {
    feet: Math.floor(totalInches / 12),
    inches: totalInches % 12,
  };
}

export function convertKgToLbs(weightKg: number): number {
  return Math.round(weightKg * 2.20462);
}

export function calculateFitRecommendation(params: {
  heightCm: number;
  weightKg: number;
  drape: DrapePreference;
}): FitRecommendation {
  const { heightCm, weightKg, drape } = params;
  const { feet, inches } = convertCmToFeetInches(heightCm);
  const weightLbs = convertKgToLbs(weightKg);

  let baseScore = 2; // 0=S, 1=M, 2=L, 3=XL, 4=XXL

  if (heightCm < 170) {
    if (weightKg < 62) baseScore = 0;
    else if (weightKg < 74) baseScore = 1;
    else baseScore = 2;
  } else if (heightCm <= 178) {
    if (weightKg < 65) baseScore = 1;
    else if (weightKg < 78) baseScore = 2;
    else baseScore = 3;
  } else if (heightCm <= 186) {
    if (weightKg < 72) baseScore = 1;
    else if (weightKg < 84) baseScore = 2;
    else if (weightKg < 94) baseScore = 3;
    else baseScore = 4;
  } else {
    if (weightKg < 78) baseScore = 2;
    else if (weightKg < 92) baseScore = 3;
    else baseScore = 4;
  }

  let finalScore = baseScore;
  if (drape === 'oversized') {
    finalScore = Math.min(SIZE_ORDER.length - 1, baseScore + 1);
  } else if (drape === 'fitted') {
    finalScore = Math.max(0, baseScore - 1);
  }

  const size = SIZE_ORDER[finalScore];
  const confidence = 96 + (Math.abs(Math.round(heightCm) + Math.round(weightKg)) % 4);

  let narrative = '';
  if (drape === 'oversized') {
    narrative = `At ${heightCm} cm (${feet}'${inches}") and ${weightKg} kg (${weightLbs} lbs) with Aggressive Oversized drape, Size ${size} grants maximum shoulder slope, dramatic cuff stacking, and effortless street volume.`;
  } else if (drape === 'fitted') {
    narrative = `At ${heightCm} cm (${feet}'${inches}") and ${weightKg} kg (${weightLbs} lbs) with Fitted Streetwear drape, Size ${size} provides clean chest engagement while preserving SKAUNS signature structural boxiness.`;
  } else {
    narrative = `At ${heightCm} cm (${feet}'${inches}") and ${weightKg} kg (${weightLbs} lbs) with Standard Boxy preference, Size ${size} delivers our calibrated architectural silhouette with 2–3 inches of chest clearance.`;
  }

  return { size, confidence, narrative };
}
