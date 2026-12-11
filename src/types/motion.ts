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
  /** Optional raw SVG transform inherited from ancestor <g> elements */
  transform?: string;
  /** Exact length in local SVG coordinate space (used for stroke-dasharray) */
  length: number;
  /** Bounding box in root viewBox coordinate space */
  bbox: BBox;
  /** Approximate visual area in viewBox space */
  area: number;
  /** Fraction of the largest path's length (0..1) */
  relativeLength: number;
  /** Fraction of total artwork bounding-box area (0..1) */
  relativeArea: number;
  /** True if classified as a tiny speck / dot / vectorizer noise */
  isNoise: boolean;
  /** True if visually nested inside a larger path (e.g. letter hole) */
  isHole: boolean;
  /** ID of enclosing parent path if isHole is true */
  parentId?: string;
  /** Connected cluster identifier */
  clusterId: string;
  /** Human-readable short tag */
  label: string;
  /** Whether this path is active/included in the animation & export */
  included: boolean;
  /** Original stroke/fill color hint if present */
  originalColor?: string;
  /** Center point in viewBox space */
  centroid: Point;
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
  /** Raw transform applied to a single Potrace-like wrapper group, if uniform */
  groupTransform?: string;
  paths: AnalyzedPath[];
  clusters: PathCluster[];
  rawImageUrl?: string;
}

export type TraceStyle = 'crisp' | 'balanced' | 'handdrawn';
export type TraceQuality = 'fast' | 'hd' | 'ultra';

export interface TraceSettings {
  /** Luminance/alpha cutoff 10..245 */
  threshold: number;
  /** Invert light/dark foreground detection */
  invert: boolean;
  /** Contour simplification epsilon (0.3..4.0) */
  simplify: number;
  /** Ignore raw contours with fewer than N points */
  minSpeckSize: number;
  /** Bezier curve smoothing 0..1 */
  smoothing: number;
  /** Trace solid silhouettes or Sobel edges */
  mode: 'silhouette' | 'edges';
  /** High-level geometry feel: Crisp (straight/exact), Balanced, or Hand-Drawn */
  style: TraceStyle;
  /** 0..100 how strongly near-straight edges snap to exact straight lines & crisp corners */
  straightness: number;
  /** Working resolution for fine small text fidelity */
  quality: TraceQuality;
}

export type EasingPreset = 'smooth' | 'snappy' | 'linear' | 'elastic' | 'expo';
export type PlaybackMode = 'once' | 'loop' | 'pingpong';
export type TriggerMode = 'mount' | 'hover' | 'click' | 'active';
export type DrawOrder =
  | 'original'
  | 'cluster'
  | 'largest-first'
  | 'left-to-right'
  | 'center-out';

export interface AnimationConfig {
  presetId: string;
  strokeColor: string;
  useGradient: boolean;
  gradientFrom: string;
  gradientTo: string;
  /** Normalized visual stroke width (0.3..12, scaled to viewBox automatically) */
  strokeWidth: number;
  lineCap: 'round' | 'butt' | 'square';
  lineJoin: 'round' | 'miter' | 'bevel';
  /** Duration per path draw in seconds */
  duration: number;
  /** Stagger delay in ms between sequential paths/clusters */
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
}

export type UseCaseId =
  | 'button'
  | 'splash'
  | 'hero'
  | 'processing'
  | 'overlay'
  | 'hover-badge';

export type ExportFormat = 'react' | 'svg' | 'html' | 'webcomponent' | 'template';
