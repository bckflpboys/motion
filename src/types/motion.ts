export interface BBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface AnalyzedPath {
  id: string;
  index: number;
  d: string;
  transform?: string;
  length: number;
  bbox: BBox;
  area: number;
  relativeLength: number;
  relativeArea: number;
  isNoise: boolean;
  isHole: boolean;
  parentId?: string;
  clusterId: string;
  label: string;
  included: boolean;
  originalColor?: string;
  centroid: Point;
  /** Optional custom draw sequence rank assigned by user click-ordering */
  customOrder?: number;
}

export interface PathCluster {
  id: string;
  name: string;
  color: string;
  pathIds: string[];
  totalLength: number;
  totalArea: number;
  isNoiseCluster: boolean;
  bbox: BBox;
}

export interface ParsedSvgDoc {
  id: string;
  name: string;
  sourceType: 'svg' | 'raster' | 'sample';
  viewBox: BBox;
  groupTransform?: string;
  paths: AnalyzedPath[];
  clusters: PathCluster[];
  rawImageUrl?: string;
  /** Dominant colors auto-extracted from uploaded raster image or SVG */
  extractedColors?: string[];
}

export type TraceStyle = 'crisp' | 'balanced' | 'handdrawn';
export type TraceQuality = 'fast' | 'hd' | 'ultra';

export interface TraceSettings {
  threshold: number;
  invert: boolean;
  simplify: number;
  minSpeckSize: number;
  smoothing: number;
  mode: 'silhouette' | 'edges';
  style: TraceStyle;
  straightness: number;
  quality: TraceQuality;
}

export type EasingPreset = 'smooth' | 'snappy' | 'linear' | 'elastic' | 'expo';
export type PlaybackMode = 'once' | 'loop' | 'pingpong';
export type TriggerMode = 'mount' | 'hover' | 'click' | 'active' | 'scroll';
export type DrawOrder =
  | 'original'
  | 'cluster'
  | 'largest-first'
  | 'left-to-right'
  | 'center-out'
  | 'custom';

export type PenTipStyle = 'none' | 'dot' | 'spark' | 'crosshair';

export interface AnimationConfig {
  presetId: string;
  strokeColor: string;
  useGradient: boolean;
  gradientFrom: string;
  gradientTo: string;
  strokeWidth: number;
  lineCap: 'round' | 'butt' | 'square';
  lineJoin: 'round' | 'miter' | 'bevel';
  duration: number;
  stagger: number;
  staggerMode: 'none' | 'path' | 'cluster';
  easingPreset: EasingPreset;
  playback: PlaybackMode;
  dashMode: 'exact' | 'segments';
  segmentCount: number;
  fillReveal: boolean;
  fillColor: string;
  glowIntensity: number;
  trigger: TriggerMode;
  drawOrder: DrawOrder;
  /** Faint architectural blueprint underlay visible while stroke draws over it */
  ghostGuide: boolean;
  ghostOpacity: number;
  /** Reverse draw direction (tail-to-head) */
  reverse: boolean;
  /** Live pen-tip marker riding along the drawing stroke */
  penTip: PenTipStyle;
}

export type UseCaseId =
  | 'button'
  | 'splash'
  | 'hero'
  | 'processing'
  | 'overlay'
  | 'hover-badge';

export interface TemplateMotionOverride {
  mode: 'recommended' | 'studio' | 'custom';
  duration?: number;
  stagger?: number;
  playback?: PlaybackMode;
  dashMode?: 'exact' | 'segments';
  ghostGuide?: boolean;
}

export type ExportFormat = 'react' | 'svg' | 'html' | 'webcomponent' | 'template';
