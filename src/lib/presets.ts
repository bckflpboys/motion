import { AnalyzedPath, AnimationConfig, DrawOrder, EasingPreset } from '@/types/motion';

export const EASING_MAP: Record<EasingPreset, { label: string; css: string; path: string }> = {
  smooth: {
    label: 'Smooth',
    css: 'cubic-bezier(0.4, 0, 0.2, 1)',
    path: 'M2 18 C8 18 12 2 22 2',
  },
  snappy: {
    label: 'Snappy',
    css: 'cubic-bezier(0.16, 1, 0.3, 1)',
    path: 'M2 18 C4 4 10 2 22 2',
  },
  expo: {
    label: 'Expo',
    css: 'cubic-bezier(0.87, 0, 0.13, 1)',
    path: 'M2 18 C16 18 8 2 22 2',
  },
  elastic: {
    label: 'Spring',
    css: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
    path: 'M2 18 C7 2 13 -1 22 2',
  },
  linear: {
    label: 'Linear',
    css: 'linear',
    path: 'M2 18 L22 2',
  },
};

export interface MotionPreset {
  id: string;
  name: string;
  badge: string;
  accent: string;
  accentTo: string;
  config: Partial<AnimationConfig>;
}

export const MOTION_PRESETS: MotionPreset[] = [
  {
    id: 'signature',
    name: 'Signature',
    badge: 'Classic Draw',
    accent: '#A855F7',
    accentTo: '#EC4899',
    config: {
      presetId: 'signature',
      strokeColor: '#A855F7',
      useGradient: false,
      gradientFrom: '#A855F7',
      gradientTo: '#EC4899',
      strokeWidth: 3.2,
      lineCap: 'round',
      lineJoin: 'round',
      duration: 2.2,
      stagger: 90,
      staggerMode: 'path',
      easingPreset: 'smooth',
      playback: 'once',
      dashMode: 'exact',
      segmentCount: 3,
      fillReveal: false,
      fillColor: '#A855F7',
      glowIntensity: 6,
      drawOrder: 'original',
    },
  },
  {
    id: 'neon-pulse',
    name: 'Neon Pulse',
    badge: 'Aurora Glow',
    accent: '#C026D3',
    accentTo: '#22D3EE',
    config: {
      presetId: 'neon-pulse',
      strokeColor: '#C026D3',
      useGradient: true,
      gradientFrom: '#C026D3',
      gradientTo: '#22D3EE',
      strokeWidth: 3.4,
      lineCap: 'round',
      lineJoin: 'miter',
      duration: 2.0,
      stagger: 120,
      staggerMode: 'cluster',
      easingPreset: 'snappy',
      playback: 'pingpong',
      dashMode: 'exact',
      segmentCount: 3,
      fillReveal: false,
      fillColor: '#C026D3',
      glowIntensity: 14,
      drawOrder: 'largest-first',
    },
  },
  {
    id: 'dash-chase',
    name: 'Dash Chase',
    badge: 'Checkout Style',
    accent: '#AA00FF',
    accentTo: '#F472B6',
    config: {
      presetId: 'dash-chase',
      strokeColor: '#AA00FF',
      useGradient: true,
      gradientFrom: '#AA00FF',
      gradientTo: '#F472B6',
      strokeWidth: 3.8,
      lineCap: 'round',
      lineJoin: 'miter',
      duration: 2.4,
      stagger: 0,
      staggerMode: 'none',
      easingPreset: 'linear',
      playback: 'loop',
      dashMode: 'segments',
      segmentCount: 3,
      fillReveal: false,
      fillColor: '#AA00FF',
      glowIntensity: 8,
      drawOrder: 'original',
    },
  },
  {
    id: 'ink-reveal',
    name: 'Ink Reveal',
    badge: 'Stroke → Fill',
    accent: '#F59E0B',
    accentTo: '#EC4899',
    config: {
      presetId: 'ink-reveal',
      strokeColor: '#F59E0B',
      useGradient: true,
      gradientFrom: '#F59E0B',
      gradientTo: '#EC4899',
      strokeWidth: 2.6,
      lineCap: 'round',
      lineJoin: 'miter',
      duration: 1.9,
      stagger: 80,
      staggerMode: 'path',
      easingPreset: 'expo',
      playback: 'once',
      dashMode: 'exact',
      segmentCount: 3,
      fillReveal: true,
      fillColor: '#F59E0B',
      glowIntensity: 4,
      drawOrder: 'largest-first',
    },
  },
  {
    id: 'cascade',
    name: 'Cascade',
    badge: 'Staggered',
    accent: '#22D3EE',
    accentTo: '#6366F1',
    config: {
      presetId: 'cascade',
      strokeColor: '#22D3EE',
      useGradient: true,
      gradientFrom: '#22D3EE',
      gradientTo: '#6366F1',
      strokeWidth: 3.2,
      lineCap: 'round',
      lineJoin: 'round',
      duration: 1.3,
      stagger: 180,
      staggerMode: 'path',
      easingPreset: 'snappy',
      playback: 'once',
      dashMode: 'exact',
      segmentCount: 3,
      fillReveal: false,
      fillColor: '#22D3EE',
      glowIntensity: 8,
      drawOrder: 'left-to-right',
    },
  },
  {
    id: 'breath-loop',
    name: 'Breath Loop',
    badge: 'Loader Loop',
    accent: '#10B981',
    accentTo: '#22D3EE',
    config: {
      presetId: 'breath-loop',
      strokeColor: '#10B981',
      useGradient: true,
      gradientFrom: '#10B981',
      gradientTo: '#22D3EE',
      strokeWidth: 3.4,
      lineCap: 'round',
      lineJoin: 'miter',
      duration: 1.8,
      stagger: 60,
      staggerMode: 'cluster',
      easingPreset: 'smooth',
      playback: 'pingpong',
      dashMode: 'exact',
      segmentCount: 3,
      fillReveal: false,
      fillColor: '#10B981',
      glowIntensity: 10,
      drawOrder: 'center-out',
    },
  },
  {
    id: 'micro-snap',
    name: 'Micro Snap',
    badge: 'Button Pop',
    accent: '#FFFFFF',
    accentTo: '#A855F7',
    config: {
      presetId: 'micro-snap',
      strokeColor: '#FFFFFF',
      useGradient: false,
      gradientFrom: '#FFFFFF',
      gradientTo: '#A855F7',
      strokeWidth: 4.2,
      lineCap: 'round',
      lineJoin: 'miter',
      duration: 0.9,
      stagger: 45,
      staggerMode: 'path',
      easingPreset: 'elastic',
      playback: 'once',
      dashMode: 'exact',
      segmentCount: 2,
      fillReveal: false,
      fillColor: '#FFFFFF',
      glowIntensity: 5,
      drawOrder: 'largest-first',
    },
  },
];

export const DEFAULT_ANIMATION_CONFIG: AnimationConfig = {
  presetId: 'neon-pulse',
  strokeColor: '#A855F7',
  useGradient: true,
  gradientFrom: '#A855F7',
  gradientTo: '#22D3EE',
  strokeWidth: 2.4,
  lineCap: 'round',
  lineJoin: 'miter',
  duration: 2.1,
  stagger: 90,
  staggerMode: 'path',
  easingPreset: 'smooth',
  playback: 'once',
  dashMode: 'exact',
  segmentCount: 3,
  fillReveal: false,
  fillColor: '#A855F7',
  glowIntensity: 6,
  trigger: 'mount',
  drawOrder: 'original',
};

export const SWATCH_COLORS = [
  '#A855F7',
  '#EC4899',
  '#22D3EE',
  '#10B981',
  '#F59E0B',
  '#6366F1',
  '#F43F5E',
  '#FFFFFF',
];

/** Compute ordered active paths according to drawOrder */
export function sortPathsForOrder(
  paths: AnalyzedPath[],
  order: DrawOrder,
  viewBoxCenter: { x: number; y: number }
): AnalyzedPath[] {
  const list = [...paths];
  switch (order) {
    case 'largest-first':
      return list.sort((a, b) => b.length - a.length);
    case 'left-to-right':
      return list.sort((a, b) => a.centroid.x - b.centroid.x || a.centroid.y - b.centroid.y);
    case 'center-out':
      return list.sort((a, b) => {
        const da = Math.hypot(a.centroid.x - viewBoxCenter.x, a.centroid.y - viewBoxCenter.y);
        const db = Math.hypot(b.centroid.x - viewBoxCenter.x, b.centroid.y - viewBoxCenter.y);
        return da - db;
      });
    case 'cluster':
      return list.sort((a, b) => a.clusterId.localeCompare(b.clusterId) || b.length - a.length);
    case 'original':
    default:
      return list.sort((a, b) => a.index - b.index);
  }
}

/**
 * Convert a human-friendly stroke width (1..12) into the path's coordinate space,
 * compensating for Potrace-like `scale(0.1, -0.1)` transforms automatically!
 */
export function computeLocalStrokeWidth(
  normalizedWidth: number,
  viewBoxSize: number,
  transform?: string
): number {
  const baseInViewBox = (normalizedWidth / 300) * viewBoxSize;
  if (!transform) return Math.round(baseInViewBox * 100) / 100;
  const scaleMatch = transform.match(/scale\(\s*([+-]?[\d.]+)/i);
  if (scaleMatch) {
    const s = Math.abs(parseFloat(scaleMatch[1]));
    if (s > 0.001) {
      return Math.round((baseInViewBox / s) * 100) / 100;
    }
  }
  return Math.round(baseInViewBox * 100) / 100;
}

