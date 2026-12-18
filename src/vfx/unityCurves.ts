import type { ShockwaveShapeId } from './shockwaveShapes';

export interface UnityKeyframe {
  time: number;
  value: number;
  inSlope: number;
  outSlope: number;
}

/**
 * Evaluates a Unity AnimationCurve using cubic Hermite interpolation
 * between adjacent keyframes (matching UnityEngine.AnimationCurve).
 */
export function evaluateHermiteCurve(keys: readonly UnityKeyframe[], t: number): number {
  if (keys.length === 0) return 0;
  if (t <= keys[0].time) return keys[0].value;
  if (t >= keys[keys.length - 1].time) return keys[keys.length - 1].value;

  for (let i = 0; i < keys.length - 1; i++) {
    const k0 = keys[i];
    const k1 = keys[i + 1];
    if (t >= k0.time && t <= k1.time) {
      const dt = k1.time - k0.time;
      if (dt <= 1e-6) return k0.value;
      const u = (t - k0.time) / dt;
      const u2 = u * u;
      const u3 = u2 * u;

      const h00 = 2 * u3 - 3 * u2 + 1;
      const h10 = u3 - 2 * u2 + u;
      const h01 = -2 * u3 + 3 * u2;
      const h11 = u3 - u2;

      return (
        h00 * k0.value +
        h10 * dt * k0.outSlope +
        h01 * k1.value +
        h11 * dt * k1.inSlope
      );
    }
  }
  return keys[keys.length - 1].value;
}

// Exact curves extracted from Assets/yy_Shockwave_1_alpha_soft.prefab

export const SIZE_OVER_LIFETIME_CURVE: readonly UnityKeyframe[] = [
  { time: 0, value: 0.7860309, inSlope: 0.0956859, outSlope: 0.0956859 },
  { time: 1, value: 1.0, inSlope: -0.2755677, outSlope: -0.2755677 },
];

// CustomDataModule.vector0_0 ("Intensity"), scalar = 10
export const INTENSITY_CURVE: readonly UnityKeyframe[] = [
  { time: 0.023022443, value: 1.0, inSlope: -2.2584174, outSlope: -2.2584174 },
  { time: 1.0, value: 0.28378296, inSlope: -0.5331507, outSlope: -0.5331507 },
];

// CustomDataModule.vector0_1 ("Erosion"), scalar = 2
export const EROSION_CURVE: readonly UnityKeyframe[] = [
  { time: 0.0, value: 0.58941084, inSlope: 0.0, outSlope: 0.0 },
  { time: 1.0, value: 0.89147377, inSlope: 0.8973597, outSlope: 0.8973597 },
];

// CustomDataModule.vector0_2 ("U Offset"), scalar = 1
export const U_OFFSET_CURVE: readonly UnityKeyframe[] = [
  { time: 0.0, value: 0.0, inSlope: 2.0, outSlope: 2.0 },
  { time: 1.0, value: 1.0, inSlope: 0.0, outSlope: 0.0 },
];

// CustomDataModule.vector0_3 ("V Offset"), scalar = 0.6
export const V_OFFSET_CURVE: readonly UnityKeyframe[] = [
  { time: 0.0, value: 1.0, inSlope: -1.0261625, outSlope: -1.0261625 },
  { time: 1.0, value: 0.26894963, inSlope: -0.10859815, outSlope: -0.10859815 },
];

export interface AlphaKey {
  time: number;
  alpha: number;
}

export interface ColorKey {
  time: number;
  r: number;
  g: number;
  b: number;
}

// ColorModule.gradient.maxGradient from yy_Shockwave_1_alpha_soft.prefab
const ALPHA_KEYS: readonly AlphaKey[] = [
  { time: 0.0, alpha: 0.0 },
  { time: 30388 / 65535, alpha: 1.0 },
  { time: 1.0, alpha: 0.0 },
];

const COLOR_KEYS: readonly ColorKey[] = [
  { time: 1735 / 65535, r: 1.0, g: 1.0, b: 1.0 },
  { time: 30571 / 65535, r: 1.0, g: 1.0, b: 1.0 },
  { time: 1.0, r: 0.4433962, g: 0.33981624, b: 0.33093143 },
];

export function evaluateUnityAlpha(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  for (let i = 0; i < ALPHA_KEYS.length - 1; i++) {
    const a0 = ALPHA_KEYS[i];
    const a1 = ALPHA_KEYS[i + 1];
    if (clamped >= a0.time && clamped <= a1.time) {
      const f = (clamped - a0.time) / Math.max(1e-6, a1.time - a0.time);
      return a0.alpha + (a1.alpha - a0.alpha) * f;
    }
  }
  return 0;
}

export function evaluateUnityColor(t: number, out: [number, number, number]): void {
  const clamped = Math.max(0, Math.min(1, t));
  if (clamped <= COLOR_KEYS[0].time) {
    out[0] = COLOR_KEYS[0].r;
    out[1] = COLOR_KEYS[0].g;
    out[2] = COLOR_KEYS[0].b;
    return;
  }
  for (let i = 0; i < COLOR_KEYS.length - 1; i++) {
    const c0 = COLOR_KEYS[i];
    const c1 = COLOR_KEYS[i + 1];
    if (clamped >= c0.time && clamped <= c1.time) {
      const f = (clamped - c0.time) / Math.max(1e-6, c1.time - c0.time);
      out[0] = c0.r + (c1.r - c0.r) * f;
      out[1] = c0.g + (c1.g - c0.g) * f;
      out[2] = c0.b + (c1.b - c0.b) * f;
      return;
    }
  }
  const last = COLOR_KEYS[COLOR_KEYS.length - 1];
  out[0] = last.r;
  out[1] = last.g;
  out[2] = last.b;
}

export type CameraPresetId = 'iso' | 'unity' | 'top' | 'side';
export type AlignmentMode = 'ground' | 'unity';

export interface VfxParams {
  presetId: string;
  shapeId: ShockwaveShapeId;
  playing: boolean;
  simulationSpeed: number;
  emissionRate: number;
  lifetime: number;
  baseScale: number;
  intensityScale: number;
  erosionMultiplier: number;
  distortionIntensity: number;
  vSpeed: number;
  mainTilingX: number;
  mainTilingY: number;
  primaryColor: string;
  secondaryColor: string;
  colorBlend: number;
  backgroundColor: string;
  showArena: boolean;
  alignment: AlignmentMode;
  uvDebug: boolean;
}

export interface VfxPreset {
  id: string;
  label: string;
  subtitle: string;
  swatchA: string;
  swatchB: string;
  params: Partial<VfxParams>;
}

export const ORIGINAL_UNITY_PARAMS: VfxParams = {
  presetId: 'unity-original',
  shapeId: 'fbx-polar',
  playing: true,
  simulationSpeed: 1.5,
  emissionRate: 1.0,
  lifetime: 5.0,
  baseScale: 3.0,
  intensityScale: 10.0,
  erosionMultiplier: 1.0,
  distortionIntensity: 2.0,
  vSpeed: -1.2,
  mainTilingX: 5.0,
  mainTilingY: 1.0,
  primaryColor: '#ffffff',
  secondaryColor: '#2767b9',
  colorBlend: 0.14,
  backgroundColor: '#314d79',
  showArena: true,
  alignment: 'unity',
  uvDebug: false,
};

export const DEFAULT_VFX_PARAMS: VfxParams = {
  presetId: 'unity-default',
  shapeId: 'fbx-polar',
  playing: true,
  simulationSpeed: 1.5,
  emissionRate: 1.0,
  lifetime: 5.0,
  baseScale: 3.0,
  intensityScale: 10.0,
  erosionMultiplier: 0.6,
  distortionIntensity: 2.2,
  vSpeed: -0.1,
  mainTilingX: 5.0,
  mainTilingY: 1.0,
  primaryColor: '#ffffff',
  secondaryColor: '#2767b9',
  colorBlend: 0.14,
  backgroundColor: '#314d79',
  showArena: true,
  alignment: 'ground',
  uvDebug: false,
};

export const VFX_PRESETS: readonly VfxPreset[] = [
  {
    id: 'unity-default',
    label: 'Unity Prefab',
    subtitle: 'Exact yy_Shockwave_1_alpha_soft defaults',
    swatchA: '#ffffff',
    swatchB: '#314d79',
    params: {
      presetId: 'unity-default',
      simulationSpeed: 1.5,
      emissionRate: 1.0,
      lifetime: 5.0,
      baseScale: 3.0,
      intensityScale: 10.0,
      erosionMultiplier: 0.6,
      distortionIntensity: 2.2,
      vSpeed: -0.1,
      mainTilingX: 5.0,
      mainTilingY: 1.0,
      primaryColor: '#ffffff',
      secondaryColor: '#2767b9',
      colorBlend: 0.14,
      backgroundColor: '#314d79',
    },
  },
  {
    id: 'yin-yang',
    label: 'Yin-Yang Ink',
    subtitle: 'High-contrast equilibrium pulse',
    swatchA: '#f8fafc',
    swatchB: '#1e293b',
    params: {
      presetId: 'yin-yang',
      simulationSpeed: 1.75,
      emissionRate: 1.4,
      lifetime: 4.5,
      baseScale: 3.2,
      intensityScale: 8.5,
      erosionMultiplier: 0.95,
      distortionIntensity: 2.8,
      vSpeed: -1.5,
      mainTilingX: 6.0,
      mainTilingY: 1.0,
      primaryColor: '#f8fafc',
      secondaryColor: '#64748b',
      colorBlend: 0.42,
      backgroundColor: '#131924',
    },
  },
  {
    id: 'azure-chi',
    label: 'Arcane Azure',
    subtitle: 'Material _diff_c spirit wave',
    swatchA: '#7dd3fc',
    swatchB: '#1d4ed8',
    params: {
      presetId: 'azure-chi',
      simulationSpeed: 1.9,
      emissionRate: 1.6,
      lifetime: 4.2,
      baseScale: 3.3,
      intensityScale: 12.5,
      erosionMultiplier: 0.9,
      distortionIntensity: 2.4,
      vSpeed: -1.6,
      mainTilingX: 5.0,
      mainTilingY: 1.0,
      primaryColor: '#e0f2fe',
      secondaryColor: '#2767b9',
      colorBlend: 0.65,
      backgroundColor: '#0c1424',
    },
  },
  {
    id: 'crimson-fury',
    label: 'Crimson Impact',
    subtitle: 'Rapid ARPG martial shockwave',
    swatchA: '#fecaca',
    swatchB: '#dc2626',
    params: {
      presetId: 'crimson-fury',
      simulationSpeed: 2.4,
      emissionRate: 2.0,
      lifetime: 3.6,
      baseScale: 3.4,
      intensityScale: 13.0,
      erosionMultiplier: 0.88,
      distortionIntensity: 3.2,
      vSpeed: -2.0,
      mainTilingX: 7.0,
      mainTilingY: 1.0,
      primaryColor: '#fff1f2',
      secondaryColor: '#ef4444',
      colorBlend: 0.62,
      backgroundColor: '#160d12',
    },
  },
];
