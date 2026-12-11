import { AnalyzedPath, BBox, ParsedSvgDoc, PathCluster, Point } from '@/types/motion';

const CLUSTER_PALETTE = [
  '#E8491D',
  '#0F62FE',
  '#0D7A5F',
  '#C27803',
  '#BE123C',
  '#0E7490',
  '#4F46E5',
  '#52525B',
];

/** Convert basic SVG geometric primitives into equivalent <path d="..."> strings */
function shapeToPathD(el: Element): string | null {
  const tag = el.tagName.toLowerCase();
  const num = (attr: string, fallback = 0) => {
    const v = el.getAttribute(attr);
    return v ? parseFloat(v) || fallback : fallback;
  };

  if (tag === 'path') {
    return el.getAttribute('d')?.trim() || null;
  }

  if (tag === 'rect') {
    const x = num('x');
    const y = num('y');
    const w = num('width');
    const h = num('height');
    if (w <= 0 || h <= 0) return null;
    const rx = Math.min(num('rx', num('ry')), w / 2);
    const ry = Math.min(num('ry', rx), h / 2);
    if (rx <= 0 && ry <= 0) {
      return `M${x} ${y} H${x + w} V${y + h} H${x} Z`;
    }
    return [
      `M${x + rx} ${y}`,
      `H${x + w - rx}`,
      `A${rx} ${ry} 0 0 1 ${x + w} ${y + ry}`,
      `V${y + h - ry}`,
      `A${rx} ${ry} 0 0 1 ${x + w - rx} ${y + h}`,
      `H${x + rx}`,
      `A${rx} ${ry} 0 0 1 ${x} ${y + h - ry}`,
      `V${y + ry}`,
      `A${rx} ${ry} 0 0 1 ${x + rx} ${y}`,
      'Z',
    ].join(' ');
  }

  if (tag === 'circle') {
    const cx = num('cx');
    const cy = num('cy');
    const r = num('r');
    if (r <= 0) return null;
    return `M${cx - r} ${cy} A${r} ${r} 0 1 0 ${cx + r} ${cy} A${r} ${r} 0 1 0 ${cx - r} ${cy} Z`;
  }

  if (tag === 'ellipse') {
    const cx = num('cx');
    const cy = num('cy');
    const rx = num('rx');
    const ry = num('ry');
    if (rx <= 0 || ry <= 0) return null;
    return `M${cx - rx} ${cy} A${rx} ${ry} 0 1 0 ${cx + rx} ${cy} A${rx} ${ry} 0 1 0 ${cx - rx} ${cy} Z`;
  }

  if (tag === 'line') {
    return `M${num('x1')} ${num('y1')} L${num('x2')} ${num('y2')}`;
  }

  if (tag === 'polygon' || tag === 'polyline') {
    const pts = (el.getAttribute('points') || '')
      .trim()
      .split(/[\s,]+/)
      .map(Number)
      .filter((n) => !Number.isNaN(n));
    if (pts.length < 4) return null;
    const cmds: string[] = [`M${pts[0]} ${pts[1]}`];
    for (let i = 2; i + 1 < pts.length; i += 2) {
      cmds.push(`L${pts[i]} ${pts[i + 1]}`);
    }
    if (tag === 'polygon') cmds.push('Z');
    return cmds.join(' ');
  }

  return null;
}

/** Collect ancestor transforms from an SVG shape up to the <svg> root */
function collectAncestorTransform(el: Element, svgRoot: Element): string | undefined {
  const transforms: string[] = [];
  let cur: Element | null = el;
  while (cur && cur !== svgRoot) {
    const t = cur.getAttribute('transform')?.trim();
    if (t) transforms.unshift(t);
    cur = cur.parentElement;
  }
  return transforms.length > 0 ? transforms.join(' ') : undefined;
}

/** Transform a local 2D point by an SVGMatrix / DOMMatrix */
function applyMatrix(m: DOMMatrix, p: Point): Point {
  return {
    x: m.a * p.x + m.c * p.y + m.e,
    y: m.b * p.x + m.d * p.y + m.f,
  };
}

function unionBBox(boxes: BBox[]): BBox {
  if (boxes.length === 0) return { x: 0, y: 0, width: 100, height: 100 };
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const b of boxes) {
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.width);
    maxY = Math.max(maxY, b.y + b.height);
  }
  return {
    x: minX,
    y: minY,
    width: Math.max(1, maxX - minX),
    height: Math.max(1, maxY - minY),
  };
}

function bboxContains(outer: BBox, inner: BBox, pad = 2): boolean {
  return (
    inner.x >= outer.x - pad &&
    inner.y >= outer.y - pad &&
    inner.x + inner.width <= outer.x + outer.width + pad &&
    inner.y + inner.height <= outer.y + outer.height + pad
  );
}

function bboxDistance(a: BBox, b: BBox): number {
  const dx = Math.max(0, a.x - (b.x + b.width), b.x - (a.x + a.width));
  const dy = Math.max(0, a.y - (b.y + b.height), b.y - (a.y + a.height));
  return Math.hypot(dx, dy);
}

function minSampleDistance(ptsA: Point[], ptsB: Point[]): number {
  let best = Infinity;
  for (let i = 0; i < ptsA.length; i++) {
    const pa = ptsA[i];
    for (let j = 0; j < ptsB.length; j++) {
      const pb = ptsB[j];
      const d = Math.hypot(pa.x - pb.x, pa.y - pb.y);
      if (d < best) best = d;
    }
  }
  return best;
}

class UnionFind {
  parent: number[];
  constructor(n: number) {
    this.parent = Array.from({ length: n }, (_, i) => i);
  }
  find(x: number): number {
    while (this.parent[x] !== x) {
      this.parent[x] = this.parent[this.parent[x]];
      x = this.parent[x];
    }
    return x;
  }
  union(a: number, b: number) {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) this.parent[rb] = ra;
  }
}

interface RawExtractedShape {
  d: string;
  transform?: string;
  originalColor?: string;
}

/**
 * Parse an SVG string, measure every path accurately in DOM space,
 * classify specks/noise, detect nested holes, and build spatial connectivity clusters.
 */
export function analyzeSvgString(
  svgString: string,
  options: {
    name?: string;
    sourceType?: 'svg' | 'raster' | 'sample';
    noiseSensitivity?: number; // 0..100, default 12
    rawImageUrl?: string;
    extractedColors?: string[];
  } = {}
): ParsedSvgDoc {
  const {
    name = 'Untitled Graphic',
    sourceType = 'svg',
    noiseSensitivity = 12,
    rawImageUrl,
    extractedColors,
  } = options;

  const parser = new DOMParser();
  const doc = parser.parseFromString(svgString, 'image/svg+xml');
  const svgEl = doc.querySelector('svg');
  if (!svgEl) {
    throw new Error('Could not find a valid <svg> element.');
  }

  // Parse viewBox
  let viewBox: BBox = { x: 0, y: 0, width: 450, height: 450 };
  const vbAttr = svgEl.getAttribute('viewBox');
  if (vbAttr) {
    const parts = vbAttr
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    if (parts.length === 4 && parts.every((n) => !Number.isNaN(n))) {
      viewBox = { x: parts[0], y: parts[1], width: Math.max(1, parts[2]), height: Math.max(1, parts[3]) };
    }
  } else {
    const w = parseFloat(svgEl.getAttribute('width') || '450') || 450;
    const h = parseFloat(svgEl.getAttribute('height') || '450') || 450;
    viewBox = { x: 0, y: 0, width: w, height: h };
  }

  // Extract shapes, skipping defs/clipPath/mask/symbol subtrees
  const rawShapes: RawExtractedShape[] = [];
  const skipTags = new Set(['defs', 'clippath', 'mask', 'symbol', 'pattern', 'marker', 'metadata']);

  const walk = (node: Element) => {
    const tag = node.tagName.toLowerCase();
    if (skipTags.has(tag)) return;

    const d = shapeToPathD(node);
    if (d) {
      const stroke = node.getAttribute('stroke');
      const fill = node.getAttribute('fill');
      const originalColor =
        stroke && stroke !== 'none'
          ? stroke
          : fill && fill !== 'none'
            ? fill
            : undefined;
      rawShapes.push({
        d,
        transform: collectAncestorTransform(node, svgEl),
        originalColor,
      });
    }

    for (const child of Array.from(node.children)) {
      walk(child);
    }
  };
  walk(svgEl);

  if (rawShapes.length === 0) {
    throw new Error('No drawable SVG paths or shapes found.');
  }

  // Measure every path accurately using a temporary hidden SVG element in the DOM
  const svgNS = 'http://www.w3.org/2000/svg';
  const scratch = document.createElementNS(svgNS, 'svg');
  scratch.setAttribute('viewBox', `${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`);
  scratch.setAttribute('width', String(viewBox.width));
  scratch.setAttribute('height', String(viewBox.height));
  scratch.style.position = 'fixed';
  scratch.style.left = '-99999px';
  scratch.style.top = '-99999px';
  scratch.style.visibility = 'hidden';
  scratch.style.pointerEvents = 'none';
  document.body.appendChild(scratch);

  interface MeasuredItem {
    shape: RawExtractedShape;
    localLength: number;
    visualLength: number;
    bbox: BBox;
    samples: Point[];
  }

  const measured: MeasuredItem[] = [];

  try {
    const rootCtm = scratch.getCTM()?.inverse() || new DOMMatrix();

    for (const shape of rawShapes) {
      const pathEl = document.createElementNS(svgNS, 'path');
      pathEl.setAttribute('d', shape.d);
      if (shape.transform) {
        pathEl.setAttribute('transform', shape.transform);
      }
      scratch.appendChild(pathEl);

      let localLength = 0;
      try {
        localLength = pathEl.getTotalLength();
      } catch {
        localLength = 0;
      }

      if (!Number.isFinite(localLength) || localLength < 0.01) {
        continue;
      }

      const elCtm = pathEl.getCTM();
      const relMatrix = elCtm ? rootCtm.multiply(elCtm) : new DOMMatrix();

      // Sample points along the contour in root viewBox space for exact bbox & proximity!
      const sampleCount = Math.min(36, Math.max(12, Math.ceil(localLength / 20)));
      const samples: Point[] = [];
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      let visualLength = 0;

      for (let i = 0; i <= sampleCount; i++) {
        const pt = pathEl.getPointAtLength((localLength * i) / sampleCount);
        const worldPt = applyMatrix(relMatrix, { x: pt.x, y: pt.y });
        samples.push(worldPt);
        minX = Math.min(minX, worldPt.x);
        minY = Math.min(minY, worldPt.y);
        maxX = Math.max(maxX, worldPt.x);
        maxY = Math.max(maxY, worldPt.y);
        if (i > 0) {
          visualLength += Math.hypot(
            worldPt.x - samples[i - 1].x,
            worldPt.y - samples[i - 1].y
          );
        }
      }

      const bbox: BBox = {
        x: Number.isFinite(minX) ? minX : 0,
        y: Number.isFinite(minY) ? minY : 0,
        width: Number.isFinite(maxX - minX) ? Math.max(0.5, maxX - minX) : 1,
        height: Number.isFinite(maxY - minY) ? Math.max(0.5, maxY - minY) : 1,
      };

      measured.push({
        shape,
        localLength,
        visualLength: Math.max(visualLength, 0.5),
        bbox,
        samples,
      });
    }
  } finally {
    document.body.removeChild(scratch);
  }

  if (measured.length === 0) {
    throw new Error('Could not measure any valid paths in this SVG.');
  }

  // If viewBox was missing or didn't enclose the paths nicely, keep parsed viewBox unless out of bounds
  const artworkBox = unionBBox(measured.map((m) => m.bbox));
  const artworkDiag = Math.hypot(artworkBox.width, artworkBox.height);
  const artworkArea = Math.max(1, artworkBox.width * artworkBox.height);
  const maxVisualLength = Math.max(...measured.map((m) => m.visualLength), 1);

  // Adaptive noise thresholds driven by sensitivity (0..100).
  // Gentle by default so small letters ('I', '-', counters in small text) stay intact while isolated micro-dots are caught.
  const s = noiseSensitivity / 100;
  const diagThresholdRatio = 0.0045 + s * 0.042;
  const areaThresholdRatio = 0.00015 + s * 0.0022;

  // Build initial AnalyzedPath records (first pass without noise flag so we can detect holes first!)
  const analyzed: AnalyzedPath[] = measured.map((m, idx) => {
    const area = m.bbox.width * m.bbox.height;
    const relativeLength = m.visualLength / maxVisualLength;
    const relativeArea = area / artworkArea;

    return {
      id: `path-${idx}`,
      index: idx,
      d: m.shape.d,
      transform: m.shape.transform,
      length: Math.round(m.localLength * 10) / 10,
      bbox: m.bbox,
      area,
      relativeLength,
      relativeArea,
      isNoise: false,
      isHole: false,
      clusterId: '',
      label: '',
      included: true,
      originalColor: m.shape.originalColor,
      centroid: {
        x: m.bbox.x + m.bbox.width / 2,
        y: m.bbox.y + m.bbox.height / 2,
      },
    };
  });

  // 1. Detect containment FIRST (inner holes / letter counters inside B, R, O, A, D, P)
  for (let i = 0; i < analyzed.length; i++) {
    const inner = analyzed[i];
    let bestParent: AnalyzedPath | undefined;
    for (let j = 0; j < analyzed.length; j++) {
      if (i === j) continue;
      const outer = analyzed[j];
      if (outer.area > inner.area * 1.45 && bboxContains(outer.bbox, inner.bbox, artworkDiag * 0.005)) {
        if (!bestParent || outer.area < bestParent.area) {
          bestParent = outer;
        }
      }
    }
    if (bestParent) {
      inner.isHole = true;
      inner.parentId = bestParent.id;
    }
  }

  // 2. Smart typography-aware noise classification
  if (analyzed.length > 2 && noiseSensitivity > 0) {
    for (const p of analyzed) {
      const diag = Math.hypot(p.bbox.width, p.bbox.height);
      const diagRatio = diag / artworkDiag;
      const minSide = Math.min(p.bbox.width, p.bbox.height);
      const maxSide = Math.max(p.bbox.width, p.bbox.height, 0.001);
      const aspectRatio = minSide / maxSide; // ~1 for round dot, < 0.35 for thin 'I' or '-'

      // Protect letter counters (holes) unless microscopic
      if (p.isHole) {
        p.isNoise = diagRatio < diagThresholdRatio * 0.45 && p.relativeArea < areaThresholdRatio * 0.4;
      } else if (aspectRatio < 0.38 && diagRatio > diagThresholdRatio * 0.65) {
        // Likely a thin letter stem ('I', 'l') or hyphen ('-') — preserve at moderate sensitivity
        p.isNoise = diagRatio < diagThresholdRatio * 0.5;
      } else {
        p.isNoise =
          diagRatio < diagThresholdRatio &&
          p.relativeArea < areaThresholdRatio;
      }
      p.included = !p.isNoise;
    }
  }

  // Safety guard: never auto-exclude ALL paths
  if (analyzed.every((p) => !p.included)) {
    analyzed.forEach((p) => {
      p.isNoise = false;
      p.included = true;
    });
  }

  // 2. Spatial Connectivity Clustering via Union-Find using curve-to-curve distance + containment
  const uf = new UnionFind(analyzed.length);
  const proximityLimit = artworkDiag * 0.032; // ~3.2% of artwork diagonal

  for (let i = 0; i < analyzed.length; i++) {
    if (analyzed[i].isNoise) continue;

    // Always link holes directly to their parent contour
    if (analyzed[i].parentId) {
      const parentIdx = analyzed.findIndex((p) => p.id === analyzed[i].parentId);
      if (parentIdx >= 0) uf.union(i, parentIdx);
    }

    for (let j = i + 1; j < analyzed.length; j++) {
      if (analyzed[j].isNoise) continue;

      // Fast reject with bbox distance first
      const bDist = bboxDistance(analyzed[i].bbox, analyzed[j].bbox);
      if (bDist > proximityLimit) continue;

      // Exact curve-to-curve proximity check using sampled contour points!
      const curveDist = minSampleDistance(measured[i].samples, measured[j].samples);
      if (curveDist <= proximityLimit) {
        uf.union(i, j);
      }
    }
  }

  // Build cluster objects
  const groupMap = new Map<number, number[]>();
  const noiseIndices: number[] = [];

  for (let i = 0; i < analyzed.length; i++) {
    if (analyzed[i].isNoise) {
      noiseIndices.push(i);
      continue;
    }
    const root = uf.find(i);
    const list = groupMap.get(root) || [];
    list.push(i);
    groupMap.set(root, list);
  }

  // Sort real clusters by total area descending so primary silhouette is Group 1
  const sortedGroups = Array.from(groupMap.values()).sort((a, b) => {
    const areaA = a.reduce((s, idx) => s + analyzed[idx].area, 0);
    const areaB = b.reduce((s, idx) => s + analyzed[idx].area, 0);
    return areaB - areaA;
  });

  const clusters: PathCluster[] = sortedGroups.map((indices, cIdx) => {
    const clusterId = `cluster-${cIdx + 1}`;
    const color = CLUSTER_PALETTE[cIdx % CLUSTER_PALETTE.length];
    const pathIds = indices.map((i) => analyzed[i].id);
    const totalLength = indices.reduce((s, i) => s + analyzed[i].length, 0);
    const totalArea = indices.reduce((s, i) => s + analyzed[i].area, 0);
    const bbox = unionBBox(indices.map((i) => analyzed[i].bbox));

    let nameLabel = `Group ${cIdx + 1}`;
    if (cIdx === 0 && totalArea / artworkArea > 0.25) {
      nameLabel = 'Primary Shape';
    } else if (indices.length === 1) {
      nameLabel = `Shape ${cIdx + 1}`;
    } else {
      nameLabel = `Connected Group ${cIdx + 1}`;
    }

    indices.forEach((pIdx, subIdx) => {
      const p = analyzed[pIdx];
      p.clusterId = clusterId;
      if (p.isHole) {
        p.label = `Inner Cutout ${subIdx + 1}`;
      } else if (cIdx === 0 && subIdx === 0 && p.relativeArea > 0.2) {
        p.label = 'Main Outline';
      } else {
        p.label = `Path ${pIdx + 1}`;
      }
    });

    return {
      id: clusterId,
      name: nameLabel,
      color,
      pathIds,
      totalLength,
      totalArea,
      isNoiseCluster: false,
      bbox,
    };
  });

  // Group all detected specks into a single dedicated "Specks & Dots" cluster
  if (noiseIndices.length > 0) {
    const noiseClusterId = 'cluster-noise';
    noiseIndices.forEach((pIdx, nIdx) => {
      analyzed[pIdx].clusterId = noiseClusterId;
      analyzed[pIdx].label = `Speck #${nIdx + 1}`;
    });
    clusters.push({
      id: noiseClusterId,
      name: `Detected Specks`,
      color: '#EF4444',
      pathIds: noiseIndices.map((i) => analyzed[i].id),
      totalLength: noiseIndices.reduce((s, i) => s + analyzed[i].length, 0),
      totalArea: noiseIndices.reduce((s, i) => s + analyzed[i].area, 0),
      isNoiseCluster: true,
      bbox: unionBBox(noiseIndices.map((i) => analyzed[i].bbox)),
    });
  }

  // Check if all shapes share one exact Potrace wrapper transform
  const uniqueTransforms = new Set(analyzed.map((p) => p.transform || ''));
  const groupTransform =
    uniqueTransforms.size === 1 && analyzed[0].transform ? analyzed[0].transform : undefined;

  // Collect distinct brand colors from SVG shapes if raster didn't already extract them
  const svgColors = Array.from(
    new Set(
      analyzed
        .map((p) => p.originalColor)
        .filter((c): c is string => Boolean(c && /^#[0-9a-fA-F]{3,8}$/.test(c)))
        .map((c) => c.toUpperCase())
    )
  ).slice(0, 5);

  return {
    id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name,
    sourceType,
    viewBox,
    groupTransform,
    paths: analyzed,
    clusters,
    rawImageUrl,
    extractedColors: extractedColors && extractedColors.length > 0 ? extractedColors : svgColors,
  };
}

/** Re-evaluate noise sensitivity on an existing document without re-parsing DOM */
export function updateNoiseSensitivity(doc: ParsedSvgDoc, noiseSensitivity: number): ParsedSvgDoc {
  const artworkBox = unionBBox(doc.paths.map((p) => p.bbox));
  const artworkDiag = Math.hypot(artworkBox.width, artworkBox.height);
  const s = noiseSensitivity / 100;
  const diagThresholdRatio = 0.0045 + s * 0.042;
  const areaThresholdRatio = 0.00015 + s * 0.0022;

  const updatedPaths = doc.paths.map((p) => {
    if (doc.paths.length <= 2 || noiseSensitivity <= 0) {
      return { ...p, isNoise: false, included: true };
    }
    const diag = Math.hypot(p.bbox.width, p.bbox.height);
    const diagRatio = diag / artworkDiag;
    const minSide = Math.min(p.bbox.width, p.bbox.height);
    const maxSide = Math.max(p.bbox.width, p.bbox.height, 0.001);
    const aspectRatio = minSide / maxSide;

    let isNoise = false;
    if (p.isHole) {
      isNoise = diagRatio < diagThresholdRatio * 0.45 && p.relativeArea < areaThresholdRatio * 0.4;
    } else if (aspectRatio < 0.38 && diagRatio > diagThresholdRatio * 0.65) {
      isNoise = diagRatio < diagThresholdRatio * 0.5;
    } else {
      isNoise = diagRatio < diagThresholdRatio && p.relativeArea < areaThresholdRatio;
    }

    return {
      ...p,
      isNoise,
      included: !isNoise,
    };
  });

  if (updatedPaths.every((p) => !p.included) && updatedPaths.length > 0) {
    updatedPaths[0].isNoise = false;
    updatedPaths[0].included = true;
  }

  // Rebuild clusters keeping existing non-noise grouping where possible
  const nonNoiseClusters = doc.clusters
    .filter((c) => !c.isNoiseCluster)
    .map((c) => ({
      ...c,
      pathIds: c.pathIds.filter((id) => !updatedPaths.find((p) => p.id === id)?.isNoise),
    }))
    .filter((c) => c.pathIds.length > 0);

  // Any previously-noise path that is now non-noise gets placed into a restored cluster
  const assignedIds = new Set(nonNoiseClusters.flatMap((c) => c.pathIds));
  const restored = updatedPaths.filter((p) => !p.isNoise && !assignedIds.has(p.id));
  if (restored.length > 0) {
    const restoredId = 'cluster-restored';
    restored.forEach((p) => {
      p.clusterId = restoredId;
    });
    nonNoiseClusters.push({
      id: restoredId,
      name: 'Small Details',
      color: '#F59E0B',
      pathIds: restored.map((p) => p.id),
      totalLength: restored.reduce((s, p) => s + p.length, 0),
      totalArea: restored.reduce((s, p) => s + p.area, 0),
      isNoiseCluster: false,
      bbox: unionBBox(restored.map((p) => p.bbox)),
    });
  }

  const noisePaths = updatedPaths.filter((p) => p.isNoise);
  const clusters: PathCluster[] = [...nonNoiseClusters];
  if (noisePaths.length > 0) {
    noisePaths.forEach((p, i) => {
      p.clusterId = 'cluster-noise';
      p.label = `Speck #${i + 1}`;
    });
    clusters.push({
      id: 'cluster-noise',
      name: 'Detected Specks',
      color: '#EF4444',
      pathIds: noisePaths.map((p) => p.id),
      totalLength: noisePaths.reduce((s, p) => s + p.length, 0),
      totalArea: noisePaths.reduce((s, p) => s + p.area, 0),
      isNoiseCluster: true,
      bbox: unionBBox(noisePaths.map((p) => p.bbox)),
    });
  }

  return {
    ...doc,
    paths: updatedPaths,
    clusters,
  };
}

