import {
  AnalyzedPath,
  AnimationConfig,
  DrawOrder,
  EasingPreset,
  UseCaseId,
} from '@/types/motion';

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
    id: 'drafting-ink',
    name: 'Drafting Ink',
    badge: 'Blueprint + Nib',
    accent: '#E8491D',
    accentTo: '#F59E0B',
    config: {
      presetId: 'drafting-ink',
      strokeColor: '#E8491D',
      useGradient: false,
      gradientFrom: '#E8491D',
      gradientTo: '#F59E0B',
      strokeWidth: 2.6,
      lineCap: 'round',
      lineJoin: 'miter',
      duration: 2.1,
      stagger: 85,
      staggerMode: 'path',
      easingPreset: 'smooth',
      playback: 'once',
      dashMode: 'exact',
      segmentCount: 3,
      fillReveal: false,
      fillColor: '#E8491D',
      glowIntensity: 0,
      drawOrder: 'original',
      ghostGuide: true,
      ghostOpacity: 0.18,
      reverse: false,
      penTip: 'dot',
    },
  },
  {
    id: 'swiss-mono',
    name: 'Swiss Mono',
    badge: 'Crisp Ink',
    accent: '#141412',
    accentTo: '#52525B',
    config: {
      presetId: 'swiss-mono',
      strokeColor: '#141412',
      useGradient: false,
      gradientFrom: '#141412',
      gradientTo: '#52525B',
      strokeWidth: 2.8,
      lineCap: 'butt',
      lineJoin: 'miter',
      duration: 1.9,
      stagger: 70,
      staggerMode: 'path',
      easingPreset: 'expo',
      playback: 'once',
      dashMode: 'exact',
      segmentCount: 3,
      fillReveal: true,
      fillColor: '#141412',
      glowIntensity: 0,
      drawOrder: 'largest-first',
      ghostGuide: false,
      ghostOpacity: 0.15,
      reverse: false,
      penTip: 'none',
    },
  },
  {
    id: 'dash-chase',
    name: 'Signal Chase',
    badge: 'Checkout Loop',
    accent: '#0F62FE',
    accentTo: '#0D9488',
    config: {
      presetId: 'dash-chase',
      strokeColor: '#0F62FE',
      useGradient: true,
      gradientFrom: '#0F62FE',
      gradientTo: '#0D9488',
      strokeWidth: 3.6,
      lineCap: 'round',
      lineJoin: 'miter',
      duration: 2.0,
      stagger: 0,
      staggerMode: 'none',
      easingPreset: 'linear',
      playback: 'loop',
      dashMode: 'segments',
      segmentCount: 3,
      fillReveal: false,
      fillColor: '#0F62FE',
      glowIntensity: 2,
      drawOrder: 'original',
      ghostGuide: true,
      ghostOpacity: 0.14,
      reverse: false,
      penTip: 'none',
    },
  },
  {
    id: 'laser-trace',
    name: 'Laser Spark',
    badge: 'Live Tip',
    accent: '#E8491D',
    accentTo: '#D97706',
    config: {
      presetId: 'laser-trace',
      strokeColor: '#E8491D',
      useGradient: true,
      gradientFrom: '#E8491D',
      gradientTo: '#D97706',
      strokeWidth: 2.8,
      lineCap: 'round',
      lineJoin: 'miter',
      duration: 2.3,
      stagger: 120,
      staggerMode: 'path',
      easingPreset: 'snappy',
      playback: 'once',
      dashMode: 'exact',
      segmentCount: 3,
      fillReveal: false,
      fillColor: '#E8491D',
      glowIntensity: 4,
      drawOrder: 'left-to-right',
      ghostGuide: true,
      ghostOpacity: 0.16,
      reverse: false,
      penTip: 'spark',
    },
  },
  {
    id: 'stamp-fill',
    name: 'Ink Stamp',
    badge: 'Stroke → Fill',
    accent: '#0D7A5F',
    accentTo: '#10B981',
    config: {
      presetId: 'stamp-fill',
      strokeColor: '#0D7A5F',
      useGradient: false,
      gradientFrom: '#0D7A5F',
      gradientTo: '#10B981',
      strokeWidth: 2.4,
      lineCap: 'round',
      lineJoin: 'miter',
      duration: 1.8,
      stagger: 75,
      staggerMode: 'path',
      easingPreset: 'expo',
      playback: 'once',
      dashMode: 'exact',
      segmentCount: 3,
      fillReveal: true,
      fillColor: '#0D7A5F',
      glowIntensity: 0,
      drawOrder: 'largest-first',
      ghostGuide: false,
      ghostOpacity: 0.15,
      reverse: false,
      penTip: 'none',
    },
  },
  {
    id: 'breath-loop',
    name: 'Calm Breath',
    badge: 'Loader Cycle',
    accent: '#B47B1B',
    accentTo: '#E8491D',
    config: {
      presetId: 'breath-loop',
      strokeColor: '#B47B1B',
      useGradient: true,
      gradientFrom: '#B47B1B',
      gradientTo: '#E8491D',
      strokeWidth: 3.2,
      lineCap: 'round',
      lineJoin: 'round',
      duration: 1.9,
      stagger: 50,
      staggerMode: 'cluster',
      easingPreset: 'smooth',
      playback: 'pingpong',
      dashMode: 'exact',
      segmentCount: 3,
      fillReveal: false,
      fillColor: '#B47B1B',
      glowIntensity: 0,
      drawOrder: 'center-out',
      ghostGuide: true,
      ghostOpacity: 0.12,
      reverse: false,
      penTip: 'none',
    },
  },
  {
    id: 'cad-plotter',
    name: 'CAD Plotter',
    badge: 'Crosshair',
    accent: '#0F62FE',
    accentTo: '#1E40AF',
    config: {
      presetId: 'cad-plotter',
      strokeColor: '#0F62FE',
      useGradient: false,
      gradientFrom: '#0F62FE',
      gradientTo: '#1E40AF',
      strokeWidth: 2.0,
      lineCap: 'butt',
      lineJoin: 'miter',
      duration: 2.5,
      stagger: 140,
      staggerMode: 'path',
      easingPreset: 'linear',
      playback: 'once',
      dashMode: 'exact',
      segmentCount: 2,
      fillReveal: false,
      fillColor: '#0F62FE',
      glowIntensity: 0,
      drawOrder: 'left-to-right',
      ghostGuide: true,
      ghostOpacity: 0.2,
      reverse: false,
      penTip: 'crosshair',
    },
  },
];

export const DEFAULT_ANIMATION_CONFIG: AnimationConfig = {
  presetId: 'drafting-ink',
  strokeColor: '#E8491D',
  useGradient: false,
  gradientFrom: '#E8491D',
  gradientTo: '#D97706',
  strokeWidth: 2.6,
  lineCap: 'round',
  lineJoin: 'miter',
  duration: 2.1,
  stagger: 85,
  staggerMode: 'path',
  easingPreset: 'smooth',
  playback: 'once',
  dashMode: 'exact',
  segmentCount: 3,
  fillReveal: false,
  fillColor: '#E8491D',
  glowIntensity: 0,
  trigger: 'mount',
  drawOrder: 'original',
  ghostGuide: true,
  ghostOpacity: 0.16,
  reverse: false,
  penTip: 'dot',
};

/** Tasteful architectural & editorial swatches (no generic neon-purple AI slop) */
export const SWATCH_COLORS = [
  '#E8491D', // Signal Vermilion
  '#141412', // Carbon Ink
  '#0F62FE', // Swiss Cobalt
  '#0D7A5F', // Forest Emerald
  '#C27803', // Ochre Brass
  '#BE123C', // Crimson
  '#0E7490', // Deep Teal
  '#F4F1EA', // Warm Bone White
];

/** Recommended UX-tuned motion profile for each interactive UI Showcase template */
export const RECOMMENDED_TEMPLATE_PROFILES: Record<
  UseCaseId,
  {
    label: string;
    speedBadge: string;
    patch: Partial<AnimationConfig>;
  }
> = {
  button: {
    label: 'Fast Button Loader',
    speedBadge: '0.75s · Fast Loop',
    patch: {
      duration: 0.75,
      stagger: 0,
      staggerMode: 'none',
      playback: 'loop',
      easingPreset: 'snappy',
      dashMode: 'segments',
      segmentCount: 2,
      fillReveal: false,
      penTip: 'none',
      ghostGuide: true,
      ghostOpacity: 0.25,
    },
  },
  splash: {
    label: 'Calm App Boot',
    speedBadge: '1.9s · Breathing',
    patch: {
      duration: 1.9,
      stagger: 55,
      staggerMode: 'cluster',
      playback: 'pingpong',
      easingPreset: 'smooth',
      dashMode: 'exact',
      fillReveal: false,
      ghostGuide: true,
      ghostOpacity: 0.16,
    },
  },
  hero: {
    label: 'Cinematic Hero Reveal',
    speedBadge: '3.0s · Slow Once',
    patch: {
      duration: 3.0,
      stagger: 120,
      staggerMode: 'path',
      playback: 'once',
      easingPreset: 'expo',
      dashMode: 'exact',
      ghostGuide: true,
      ghostOpacity: 0.14,
      penTip: 'dot',
    },
  },
  processing: {
    label: 'Steady Verification',
    speedBadge: '1.4s · Chase Loop',
    patch: {
      duration: 1.4,
      stagger: 20,
      staggerMode: 'cluster',
      playback: 'loop',
      easingPreset: 'linear',
      dashMode: 'segments',
      segmentCount: 3,
      fillReveal: false,
      ghostGuide: true,
      ghostOpacity: 0.18,
    },
  },
  overlay: {
    label: 'Snappy Page Switch',
    speedBadge: '0.95s · Brisk Loop',
    patch: {
      duration: 0.95,
      stagger: 25,
      staggerMode: 'cluster',
      playback: 'loop',
      easingPreset: 'snappy',
      dashMode: 'exact',
      fillReveal: false,
      penTip: 'none',
    },
  },
  'hover-badge': {
    label: 'Crisp Micro-Hover',
    speedBadge: '0.85s · Spring Once',
    patch: {
      duration: 0.85,
      stagger: 35,
      staggerMode: 'path',
      playback: 'once',
      easingPreset: 'elastic',
      dashMode: 'exact',
      ghostGuide: true,
      ghostOpacity: 0.22,
    },
  },
};

/** Compute ordered active paths according to drawOrder (supports user click-defined customOrder!) */
export function sortPathsForOrder(
  paths: AnalyzedPath[],
  order: DrawOrder,
  viewBoxCenter: { x: number; y: number }
): AnalyzedPath[] {
  const list = [...paths];
  switch (order) {
    case 'custom':
      return list.sort((a, b) => {
        const oa = a.customOrder ?? 99999 + a.index;
        const ob = b.customOrder ?? 99999 + b.index;
        return oa - ob;
      });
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
