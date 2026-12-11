import { Point, TraceQuality, TraceSettings, TraceStyle } from '@/types/motion';

export const DEFAULT_TRACE_SETTINGS: TraceSettings = {
  threshold: 140,
  invert: false,
  simplify: 1.1,
  minSpeckSize: 6,
  smoothing: 0.45,
  mode: 'silhouette',
  style: 'crisp',
  straightness: 78,
  quality: 'hd',
};

export function getPresetTracePatch(style: TraceStyle): Partial<TraceSettings> {
  switch (style) {
    case 'crisp':
      return {
        style: 'crisp',
        straightness: 82,
        simplify: 1.0,
        smoothing: 0.42,
      };
    case 'handdrawn':
      return {
        style: 'handdrawn',
        straightness: 0,
        simplify: 1.9,
        smoothing: 0.72,
      };
    case 'balanced':
    default:
      return {
        style: 'balanced',
        straightness: 48,
        simplify: 1.25,
        smoothing: 0.55,
      };
  }
}

const QUALITY_MAX_DIM: Record<TraceQuality, number> = {
  fast: 380,
  hd: 720,
  ultra: 1024,
};

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode image file.'));
    img.src = src;
  });
}

/** Ramer-Douglas-Peucker polyline simplification (handles open or closed loops cleanly) */
function simplifyRDP(points: Point[], epsilon: number): Point[] {
  if (points.length <= 3 || epsilon <= 0.05) return points;

  const sqEps = epsilon * epsilon;
  const distSqToSeg = (p: Point, a: Point, b: Point) => {
    let dx = b.x - a.x;
    let dy = b.y - a.y;
    if (dx !== 0 || dy !== 0) {
      const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy);
      if (t > 1) {
        dx = p.x - b.x;
        dy = p.y - b.y;
      } else if (t > 0) {
        dx = p.x - (a.x + dx * t);
        dy = p.y - (a.y + dy * t);
      } else {
        dx = p.x - a.x;
        dy = p.y - a.y;
      }
    } else {
      dx = p.x - a.x;
      dy = p.y - a.y;
    }
    return dx * dx + dy * dy;
  };

  const keep = new Uint8Array(points.length);
  keep[0] = 1;
  keep[points.length - 1] = 1;

  const stack: [number, number][] = [[0, points.length - 1]];
  while (stack.length > 0) {
    const [start, end] = stack.pop()!;
    let maxDistSq = 0;
    let split = -1;
    for (let i = start + 1; i < end; i++) {
      const dSq = distSqToSeg(points[i], points[start], points[end]);
      if (dSq > maxDistSq) {
        maxDistSq = dSq;
        split = i;
      }
    }
    if (maxDistSq > sqEps && split !== -1) {
      keep[split] = 1;
      stack.push([start, split], [split, end]);
    }
  }

  const result: Point[] = [];
  for (let i = 0; i < points.length; i++) {
    if (keep[i]) result.push(points[i]);
  }
  return result;
}

/** Gentle corner-preserving smoothing to eliminate single-pixel raster jitter before fitting */
function denoiseClosedContour(pts: Point[], passes = 1): Point[] {
  let cur = pts;
  const n = pts.length;
  if (n < 6) return pts;

  for (let p = 0; p < passes; p++) {
    const next: Point[] = new Array(n);
    for (let i = 0; i < n; i++) {
      const prev = cur[(i - 1 + n) % n];
      const self = cur[i];
      const fwd = cur[(i + 1) % n];

      // Preserve sharp turns
      const v1x = self.x - prev.x;
      const v1y = self.y - prev.y;
      const v2x = fwd.x - self.x;
      const v2y = fwd.y - self.y;
      const l1 = Math.hypot(v1x, v1y) || 1;
      const l2 = Math.hypot(v2x, v2y) || 1;
      const cosA = (v1x * v2x + v1y * v2y) / (l1 * l2);

      if (cosA < 0.55) {
        next[i] = self;
      } else {
        next[i] = {
          x: self.x * 0.55 + (prev.x + fwd.x) * 0.225,
          y: self.y * 0.55 + (prev.y + fwd.y) * 0.225,
        };
      }
    }
    cur = next;
  }
  return cur;
}

/** Measure max perpendicular deviation of interior points from the straight chord start->end */
function maxChordDeviation(span: Point[]): number {
  if (span.length <= 2) return 0;
  const a = span[0];
  const b = span[span.length - 1];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (len < 0.001) return 0;
  let maxDev = 0;
  for (let i = 1; i < span.length - 1; i++) {
    const p = span[i];
    const dev = Math.abs(dy * p.x - dx * p.y + b.x * a.y - b.y * a.x) / len;
    if (dev > maxDev) maxDev = dev;
  }
  return maxDev;
}

/**
 * Corner-aware hybrid path builder:
 * - High straightness: detects corners, snaps straight & near-axis spans to exact straight L lines,
 *   and fits clean clamped Cubic Beziers to genuinely curved spans (like O, S, C).
 * - Low straightness (hand-drawn): organic continuous Catmull-Rom curves.
 */
function buildHybridSvgPath(
  pts: Point[],
  settings: TraceSettings,
  resScale: number
): string {
  const n = pts.length;
  if (n < 3) return '';
  const fmt = (v: number) => Math.round(v * 10) / 10;

  const straightFactor = Math.max(0, Math.min(1, settings.straightness / 100));

  // Pure hand-drawn / organic curve mode
  if (straightFactor < 0.08) {
    if (settings.smoothing <= 0.02 || n < 4) {
      return `M${fmt(pts[0].x)} ${fmt(pts[0].y)} ` +
        pts.slice(1).map((p) => `L${fmt(p.x)} ${fmt(p.y)}`).join(' ') + ' Z';
    }
    const alpha = Math.min(0.38, Math.max(0.06, settings.smoothing * 0.34));
    const cmds: string[] = [`M${fmt(pts[0].x)} ${fmt(pts[0].y)}`];
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n];
      const p1 = pts[i];
      const p2 = pts[(i + 1) % n];
      const p3 = pts[(i + 2) % n];
      const cp1x = p1.x + (p2.x - p0.x) * alpha;
      const cp1y = p1.y + (p2.y - p0.y) * alpha;
      const cp2x = p2.x - (p3.x - p1.x) * alpha;
      const cp2y = p2.y - (p3.y - p1.y) * alpha;
      cmds.push(`C${fmt(cp1x)} ${fmt(cp1y)} ${fmt(cp2x)} ${fmt(cp2y)} ${fmt(p2.x)} ${fmt(p2.y)}`);
    }
    cmds.push('Z');
    return cmds.join(' ');
  }

  // 1. Detect corners by turning angle (tighter angle threshold as straightness increases)
  // At straightFactor=1 -> ~32 deg (cos ~0.85), at straightFactor=0.4 -> ~56 deg (cos ~0.56)
  const cornerCosThreshold = 0.48 + straightFactor * 0.36;
  const cornerIndices: number[] = [];

  for (let i = 0; i < n; i++) {
    const prev = pts[(i - 1 + n) % n];
    const curr = pts[i];
    const next = pts[(i + 1) % n];
    const v1x = curr.x - prev.x;
    const v1y = curr.y - prev.y;
    const v2x = next.x - curr.x;
    const v2y = next.y - curr.y;
    const l1 = Math.hypot(v1x, v1y);
    const l2 = Math.hypot(v2x, v2y);
    if (l1 < 0.001 || l2 < 0.001) continue;
    const cosAngle = (v1x * v2x + v1y * v2y) / (l1 * l2);
    if (cosAngle < cornerCosThreshold) {
      cornerIndices.push(i);
    }
  }

  // 2. If there are sharp corners, optionally snap nearly-horizontal / nearly-vertical spans
  const workingPts = pts.map((p) => ({ ...p }));
  const linearTol = (0.55 + straightFactor * 1.45) * resScale;
  const axisSnapRad = (straightFactor * 3.8 * Math.PI) / 180; // up to 3.8° snap

  if (cornerIndices.length >= 2) {
    // Build spans between consecutive corners
    const spans: Point[][] = [];
    for (let c = 0; c < cornerIndices.length; c++) {
      const startIdx = cornerIndices[c];
      const endIdx = cornerIndices[(c + 1) % cornerIndices.length];
      const span: Point[] = [];
      let idx = startIdx;
      while (true) {
        span.push(workingPts[idx]);
        if (idx === endIdx) break;
        idx = (idx + 1) % n;
        if (span.length > n + 1) break;
      }
      spans.push(span);
    }

    // Axis-snap straight spans' endpoints gently so horizontal/vertical letter bars are razor-level
    if (straightFactor >= 0.45) {
      for (const span of spans) {
        const a = span[0];
        const b = span[span.length - 1];
        const segLen = Math.hypot(b.x - a.x, b.y - a.y);
        if (segLen < 3 * resScale) continue;
        if (maxChordDeviation(span) <= linearTol) {
          const angle = Math.abs(Math.atan2(b.y - a.y, b.x - a.x));
          if (angle <= axisSnapRad || Math.abs(angle - Math.PI) <= axisSnapRad) {
            const avgY = (a.y + b.y) / 2;
            a.y = avgY;
            b.y = avgY;
          } else if (Math.abs(angle - Math.PI / 2) <= axisSnapRad) {
            const avgX = (a.x + b.x) / 2;
            a.x = avgX;
            b.x = avgX;
          }
        }
      }
    }

    const alpha = Math.min(0.32, Math.max(0.05, settings.smoothing * 0.28));
    const cmds: string[] = [`M${fmt(spans[0][0].x)} ${fmt(spans[0][0].y)}`];

    for (const span of spans) {
      const end = span[span.length - 1];
      const dev = maxChordDeviation(span);

      if (span.length <= 2 || dev <= linearTol || settings.smoothing <= 0.02) {
        cmds.push(`L${fmt(end.x)} ${fmt(end.y)}`);
      } else {
        // Fit smooth clamped cubic Bezier along this curved span between the two sharp corners
        const m = span.length;
        for (let i = 0; i < m - 1; i++) {
          const p0 = span[Math.max(0, i - 1)];
          const p1 = span[i];
          const p2 = span[i + 1];
          const p3 = span[Math.min(m - 1, i + 2)];

          const cp1x = p1.x + (p2.x - p0.x) * alpha;
          const cp1y = p1.y + (p2.y - p0.y) * alpha;
          const cp2x = p2.x - (p3.x - p1.x) * alpha;
          const cp2y = p2.y - (p3.y - p1.y) * alpha;
          cmds.push(
            `C${fmt(cp1x)} ${fmt(cp1y)} ${fmt(cp2x)} ${fmt(cp2y)} ${fmt(p2.x)} ${fmt(p2.y)}`
          );
        }
      }
    }

    cmds.push('Z');
    return cmds.join(' ');
  }

  // 3. Smooth closed loop with no sharp corners (e.g., letter O, circle, smooth oval)
  const alpha = Math.min(0.34, Math.max(0.06, settings.smoothing * 0.3));
  const cmds: string[] = [`M${fmt(workingPts[0].x)} ${fmt(workingPts[0].y)}`];
  for (let i = 0; i < n; i++) {
    const p0 = workingPts[(i - 1 + n) % n];
    const p1 = workingPts[i];
    const p2 = workingPts[(i + 1) % n];
    const p3 = workingPts[(i + 2) % n];
    const cp1x = p1.x + (p2.x - p0.x) * alpha;
    const cp1y = p1.y + (p2.y - p0.y) * alpha;
    const cp2x = p2.x - (p3.x - p1.x) * alpha;
    const cp2y = p2.y - (p3.y - p1.y) * alpha;
    cmds.push(`C${fmt(cp1x)} ${fmt(cp1y)} ${fmt(cp2x)} ${fmt(cp2y)} ${fmt(p2.x)} ${fmt(p2.y)}`);
  }
  cmds.push('Z');
  return cmds.join(' ');
}

/**
 * Sub-pixel interpolated Marching Squares over a continuous scalar field!
 * Instead of crude 0.5 midpoints, interpolates crossings using exact pixel intensities
 * so diagonal edges, thin stems, and small text stay razor-sharp without stair-stepping.
 */
function extractSubpixelContours(
  field: Float32Array,
  cutoff: number,
  invert: boolean,
  w: number,
  h: number
): Point[][] {
  interface Seg {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    k1: string;
    k2: string;
    used: boolean;
  }

  const segments: Seg[] = [];
  const adj = new Map<string, number[]>();

  // Edge keys are exact integer grid edge indices so shared cell boundaries ALWAYS connect seamlessly!
  const topKey = (x: number, y: number) => `H:${x},${y}`;
  const leftKey = (x: number, y: number) => `V:${x},${y}`;

  const interp = (v0: number, v1: number) => {
    const denom = v1 - v0;
    if (Math.abs(denom) < 0.001) return 0.5;
    const t = (cutoff - v0) / denom;
    return Math.max(0.06, Math.min(0.94, t));
  };

  const addSeg = (
    p1: Point,
    k1: string,
    p2: Point,
    k2: string
  ) => {
    const idx = segments.length;
    segments.push({ x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, k1, k2, used: false });
    let list1 = adj.get(k1);
    if (!list1) {
      list1 = [];
      adj.set(k1, list1);
    }
    list1.push(idx);
    let list2 = adj.get(k2);
    if (!list2) {
      list2 = [];
      adj.set(k2, list2);
    }
    list2.push(idx);
  };

  for (let y = 0; y < h - 1; y++) {
    const row0 = y * w;
    const row1 = (y + 1) * w;
    for (let x = 0; x < w - 1; x++) {
      const vTL = field[row0 + x];
      const vTR = field[row0 + x + 1];
      const vBR = field[row1 + x + 1];
      const vBL = field[row1 + x];

      const bTL = invert ? (vTL < cutoff ? 1 : 0) : vTL >= cutoff ? 1 : 0;
      const bTR = invert ? (vTR < cutoff ? 1 : 0) : vTR >= cutoff ? 1 : 0;
      const bBR = invert ? (vBR < cutoff ? 1 : 0) : vBR >= cutoff ? 1 : 0;
      const bBL = invert ? (vBL < cutoff ? 1 : 0) : vBL >= cutoff ? 1 : 0;

      const code = (bTL << 3) | (bTR << 2) | (bBR << 1) | bBL;
      if (code === 0 || code === 15) continue;

      const topPt: Point = { x: x + interp(vTL, vTR), y };
      const rightPt: Point = { x: x + 1, y: y + interp(vTR, vBR) };
      const bottomPt: Point = { x: x + interp(vBL, vBR), y: y + 1 };
      const leftPt: Point = { x, y: y + interp(vTL, vBL) };

      const kT = topKey(x, y);
      const kR = leftKey(x + 1, y);
      const kB = topKey(x, y + 1);
      const kL = leftKey(x, y);

      switch (code) {
        case 1:
        case 14:
          addSeg(leftPt, kL, bottomPt, kB);
          break;
        case 2:
        case 13:
          addSeg(bottomPt, kB, rightPt, kR);
          break;
        case 3:
        case 12:
          addSeg(leftPt, kL, rightPt, kR);
          break;
        case 4:
        case 11:
          addSeg(topPt, kT, rightPt, kR);
          break;
        case 5:
          addSeg(leftPt, kL, topPt, kT);
          addSeg(bottomPt, kB, rightPt, kR);
          break;
        case 6:
        case 9:
          addSeg(topPt, kT, bottomPt, kB);
          break;
        case 7:
        case 8:
          addSeg(leftPt, kL, topPt, kT);
          break;
        case 10:
          addSeg(topPt, kT, rightPt, kR);
          addSeg(leftPt, kL, bottomPt, kB);
          break;
      }
    }
  }

  const contours: Point[][] = [];

  for (let i = 0; i < segments.length; i++) {
    if (segments[i].used) continue;
    segments[i].used = true;

    const chain: Point[] = [
      { x: segments[i].x1, y: segments[i].y1 },
      { x: segments[i].x2, y: segments[i].y2 },
    ];
    let headKey = segments[i].k1;
    let tailKey = segments[i].k2;

    // Extend forward via topological edge keys
    while (true) {
      const candidates = adj.get(tailKey);
      if (!candidates) break;
      let found = false;
      for (const sIdx of candidates) {
        const s = segments[sIdx];
        if (s.used) continue;
        s.used = true;
        if (s.k1 === tailKey) {
          chain.push({ x: s.x2, y: s.y2 });
          tailKey = s.k2;
        } else {
          chain.push({ x: s.x1, y: s.y1 });
          tailKey = s.k1;
        }
        found = true;
        break;
      }
      if (!found) break;
    }

    // Extend backward if open
    while (headKey !== tailKey) {
      const candidates = adj.get(headKey);
      if (!candidates) break;
      let found = false;
      for (const sIdx of candidates) {
        const s = segments[sIdx];
        if (s.used) continue;
        s.used = true;
        if (s.k1 === headKey) {
          chain.unshift({ x: s.x2, y: s.y2 });
          headKey = s.k2;
        } else {
          chain.unshift({ x: s.x1, y: s.y1 });
          headKey = s.k1;
        }
        found = true;
        break;
      }
      if (!found) break;
    }

    if (headKey === tailKey && chain.length > 2) {
      chain.pop();
    }

    if (chain.length >= 4) {
      contours.push(chain);
    }
  }

  return contours;
}

export interface RasterTraceResult {
  svg: string;
  extractedColors: string[];
}

/** Extract top 5 dominant non-background brand colors from image pixels */
function extractDominantColors(
  imgData: Uint8ClampedArray,
  hasTransparency: boolean,
  darkBackground: boolean
): string[] {
  const buckets = new Map<string, { count: number; r: number; g: number; b: number }>();

  for (let i = 0; i < imgData.length; i += 16) {
    const r = imgData[i];
    const g = imgData[i + 1];
    const b = imgData[i + 2];
    const a = imgData[i + 3];
    if (a < 140) continue;

    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    // Skip obvious background pixels
    if (!hasTransparency) {
      if (darkBackground && lum < 28) continue;
      if (!darkBackground && lum > 232) continue;
    }

    // Quantize to 24-level buckets so similar shades merge cleanly
    const qr = Math.round(r / 24) * 24;
    const qg = Math.round(g / 24) * 24;
    const qb = Math.round(b / 24) * 24;
    const key = `${qr},${qg},${qb}`;
    const prev = buckets.get(key);
    if (prev) {
      prev.count++;
      prev.r += r;
      prev.g += g;
      prev.b += b;
    } else {
      buckets.set(key, { count: 1, r, g, b });
    }
  }

  const sorted = Array.from(buckets.values()).sort((a, b) => b.count - a.count);
  const picked: { r: number; g: number; b: number; hex: string }[] = [];

  const toHex = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');

  for (const item of sorted) {
    const r = item.r / item.count;
    const g = item.g / item.count;
    const b = item.b / item.count;
    // Keep colors visually distinct from already picked colors
    const tooClose = picked.some(
      (p) => Math.hypot(p.r - r, p.g - g, p.b - b) < 55
    );
    if (tooClose) continue;
    picked.push({ r, g, b, hex: `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase() });
    if (picked.length >= 5) break;
  }

  return picked.map((p) => p.hex);
}

/**
 * Vectorize a raster image (PNG, JPG, WebP) entirely client-side into crisp SVG paths,
 * AND auto-extract the dominant brand colors from the uploaded artwork!
 */
export async function traceRasterImageToSvg(
  imageSrc: string,
  settings: TraceSettings = DEFAULT_TRACE_SETTINGS
): Promise<RasterTraceResult> {
  const img = await loadImage(imageSrc);

  const maxDim = QUALITY_MAX_DIM[settings.quality] ?? 720;
  // Never downscale small crisp logos unnecessarily; upscale slightly if tiny so small text gets breathing room
  const longestSide = Math.max(img.width, img.height);
  const scale =
    longestSide > maxDim
      ? maxDim / longestSide
      : longestSide < 360
        ? Math.min(2, 420 / Math.max(1, longestSide))
        : 1;

  const drawW = Math.max(48, Math.round(img.width * scale));
  const drawH = Math.max(48, Math.round(img.height * scale));
  const pad = 6;
  const w = drawW + pad * 2;
  const h = drawH + pad * 2;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D context unavailable.');

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(img, pad, pad, drawW, drawH);

  const imgData = ctx.getImageData(0, 0, w, h).data;

  // Detect alpha transparency vs solid background
  let transparentCount = 0;
  const totalPixels = w * h;
  for (let i = 3; i < imgData.length; i += 4) {
    if (imgData[i] < 40) transparentCount++;
  }
  const hasTransparency = transparentCount / totalPixels > 0.14;

  // Auto-detect dark vs light background from inner corners
  let cornerLumSum = 0;
  const sampleCorners = [
    (pad + 2) * w + (pad + 2),
    (pad + 2) * w + (w - pad - 3),
    (h - pad - 3) * w + (pad + 2),
    (h - pad - 3) * w + (w - pad - 3),
  ];
  for (const idx of sampleCorners) {
    const o = idx * 4;
    cornerLumSum += 0.299 * imgData[o] + 0.587 * imgData[o + 1] + 0.114 * imgData[o + 2];
  }
  const darkBackground = !hasTransparency && cornerLumSum / sampleCorners.length < 115;

  // Continuous foreground intensity scalar field (0..255)
  const field = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const o = i * 4;
    if (hasTransparency) {
      field[i] = imgData[o + 3];
    } else {
      const gray = 0.299 * imgData[o] + 0.587 * imgData[o + 1] + 0.114 * imgData[o + 2];
      field[i] = darkBackground ? gray : 255 - gray;
    }
  }

  // Zero out outer 2px border so shapes touching the edge always form closed contours
  for (let x = 0; x < w; x++) {
    field[x] = 0;
    field[w + x] = 0;
    field[(h - 1) * w + x] = 0;
    field[(h - 2) * w + x] = 0;
  }
  for (let y = 0; y < h; y++) {
    field[y * w] = 0;
    field[y * w + 1] = 0;
    field[y * w + w - 1] = 0;
    field[y * w + w - 2] = 0;
  }

  let traceField = field;
  let cutoff = 255 - settings.threshold;

  if (settings.mode === 'edges') {
    const edgeField = new Float32Array(w * h);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const gx =
          -field[(y - 1) * w + (x - 1)] +
          field[(y - 1) * w + (x + 1)] -
          2 * field[y * w + (x - 1)] +
          2 * field[y * w + (x + 1)] -
          field[(y + 1) * w + (x - 1)] +
          field[(y + 1) * w + (x + 1)];
        const gy =
          -field[(y - 1) * w + (x - 1)] -
          2 * field[(y - 1) * w + x] -
          field[(y - 1) * w + (x + 1)] +
          field[(y + 1) * w + (x - 1)] +
          2 * field[(y + 1) * w + x] +
          field[(y + 1) * w + (x + 1)];
        edgeField[y * w + x] = Math.min(255, Math.hypot(gx, gy) / 3.5);
      }
    }
    traceField = edgeField;
    cutoff = Math.max(16, (255 - settings.threshold) * 0.5);
  }

  const rawContours = extractSubpixelContours(traceField, cutoff, settings.invert, w, h);

  // Resolution-normalized simplification & minimum contour size
  const resScale = Math.max(w, h) / 420;
  const minPts = Math.max(4, Math.round(settings.minSpeckSize * Math.sqrt(resScale)));
  const rdpEps = Math.max(0.25, settings.simplify * resScale * 0.65);

  const paths: string[] = [];

  for (const contour of rawContours) {
    if (contour.length < minPts) continue;
    const denoised = denoiseClosedContour(contour, settings.style === 'handdrawn' ? 2 : 1);
    const simplified = simplifyRDP(denoised, rdpEps);
    if (simplified.length < 3) continue;
    const d = buildHybridSvgPath(simplified, settings, resScale);
    if (d) paths.push(d);
  }

  if (paths.length === 0) {
    throw new Error('No contours detected — try adjusting Threshold or Invert.');
  }

  const extractedColors = extractDominantColors(imgData, hasTransparency, darkBackground);

  const pathMarkup = paths
    .map((d) => `  <path d="${d}" fill="none" stroke="${extractedColors[0] || '#E8491D'}" stroke-width="2" />`)
    .join('\n');

  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">\n${pathMarkup}\n</svg>`,
    extractedColors,
  };
}
