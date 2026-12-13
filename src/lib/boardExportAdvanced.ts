import {
  BOARD_DIMENSIONS,
  BoardAspectRatio,
  BoardItem,
  BoardProject,
  CameraKeyframe,
  getBoardWorldSize,
} from '@/types/board';
import {
  BOARD_BG_STYLES,
  evaluateBoardItemAt,
  evaluateCameraAt,
  getPathProgress,
} from './boardEngine';
import { computeDocumentVisualFrame } from './documentEngine';
import { evaluateVideoStopState, formatVideoTime } from './videoBoardEngine';

export type BoardVideoFormat = 'mp4' | 'webm';
export type BoardExportResolution = '720p' | '1080p' | '1440p' | '4k';
export type BoardExportFps = 24 | 30 | 60 | 120;
export type BoardExportQuality = 'draft' | 'high' | 'master';

export interface BoardVideoExportOptions {
  format: BoardVideoFormat;
  resolution: BoardExportResolution;
  fps: BoardExportFps;
  quality: BoardExportQuality;
  useCamera: boolean;
  includeAudio: boolean;
  filenameSuffix?: string;
  onProgress?: (pct: number) => void;
}

const RES_SCALE: Record<BoardExportResolution, number> = {
  '720p': 1,
  '1080p': 1.5,
  '1440p': 2,
  '4k': 3,
};

const QUALITY_BPS: Record<BoardExportQuality, number> = {
  draft: 4_500_000,
  high: 10_000_000,
  master: 20_000_000,
};

/** Detect whether this browser natively supports MP4 MediaRecorder encoding */
export function getBestVideoMime(format: BoardVideoFormat): {
  mimeType: string;
  actualExt: 'mp4' | 'webm';
  isNativeMp4: boolean;
} {
  if (typeof MediaRecorder === 'undefined') {
    return { mimeType: 'video/webm', actualExt: 'webm', isNativeMp4: false };
  }
  if (format === 'mp4') {
    const mp4Candidates = [
      'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
      'video/mp4;codecs=avc1.640028,mp4a.40.2',
      'video/mp4;codecs=avc1',
      'video/mp4',
    ];
    for (const mime of mp4Candidates) {
      if (MediaRecorder.isTypeSupported(mime)) {
        return { mimeType: mime, actualExt: 'mp4', isNativeMp4: true };
      }
    }
  }
  const webmCandidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  for (const mime of webmCandidates) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return { mimeType: mime, actualExt: 'webm', isNativeMp4: false };
    }
  }
  return { mimeType: 'video/webm', actualExt: 'webm', isNativeMp4: false };
}

// ==================== INTELLIGENT ASPECT-RATIO LAYOUT & CAMERA REFLOW ====================

function isConnectorItem(it: BoardItem): boolean {
  if (
    it.kind === 'text' ||
    it.kind === 'image' ||
    it.kind === 'document' ||
    it.kind === 'video'
  ) {
    return false;
  }
  return /arrow|pointer|swoosh|connector|chevron|direction/i.test(it.name);
}

function isUnderlineItem(it: BoardItem): boolean {
  if (
    it.kind === 'text' ||
    it.kind === 'image' ||
    it.kind === 'document' ||
    it.kind === 'video'
  ) {
    return false;
  }
  return (
    /underline|swipe|divider|rule/i.test(it.name) ||
    (it.width > 120 && it.height / Math.max(1, it.width) < 0.28)
  );
}

interface LayoutCluster {
  id: string;
  items: BoardItem[];
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
  cx: number;
  cy: number;
  earliestStart: number;
}

function buildCluster(id: string, items: BoardItem[]): LayoutCluster {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let earliestStart = Infinity;
  for (const it of items) {
    minX = Math.min(minX, it.x);
    minY = Math.min(minY, it.y);
    maxX = Math.max(maxX, it.x + it.width);
    maxY = Math.max(maxY, it.y + it.height);
    earliestStart = Math.min(earliestStart, it.startTime);
  }
  const width = Math.max(40, maxX - minX);
  const height = Math.max(40, maxY - minY);
  return {
    id,
    items,
    minX,
    minY,
    maxX,
    maxY,
    width,
    height,
    cx: (minX + maxX) / 2,
    cy: (minY + maxY) / 2,
    earliestStart,
  };
}

/**
 * Intelligent Aspect-Ratio Reflow:
 * Understands titles + underlines, grouped/labeled visual clusters, connector arrows between nodes,
 * off-board parked staging items, AND re-targets every Camera Keyframe to frame the exact same
 * intended subjects in the new aspect ratio without clipping!
 */
export function reflowProjectToAspectRatio(
  project: BoardProject,
  targetRatio: BoardAspectRatio,
  mode: 'intelligent' | 'fit' | 'vertical-stack' = 'intelligent'
): BoardProject {
  const oldWorld = getBoardWorldSize(project);
  const newWorld = getBoardWorldSize({
    aspectRatio: targetRatio,
    boardScale: project.boardScale || 1,
  });
  const oldOverviewZoom = 1 / Math.max(1, project.boardScale || 1);
  const newOverviewZoom = 1 / Math.max(1, project.boardScale || 1);

  if (project.items.length === 0) {
    return {
      ...project,
      aspectRatio: targetRatio,
      cameraKeyframes: [
        {
          id: 'cam-start',
          time: 0,
          x: newWorld.worldWidth / 2,
          y: newWorld.worldHeight / 2,
          zoom: newOverviewZoom,
          rotation: 0,
          easing: 'smooth',
          label: 'Overview',
        },
      ],
    };
  }

  // 1) Snapshot semantic camera targets BEFORE moving any items!
  const onBoardItems = project.items.filter(
    (i) =>
      i.x + i.width > -40 &&
      i.x < oldWorld.worldWidth + 40 &&
      i.y + i.height > -40 &&
      i.y < oldWorld.worldHeight + 40
  );
  const offBoardItems = project.items.filter((i) => !onBoardItems.includes(i));
  const refItems = onBoardItems.length > 0 ? onBoardItems : project.items;

  interface CameraIntent {
    kf: CameraKeyframe;
    isOverview: boolean;
    targetItemIds: string[];
    tightness: number;
  }

  const cameraIntents: CameraIntent[] = (project.cameraKeyframes || []).map((kf) => {
    const vfW = oldWorld.baseWidth / Math.max(0.2, kf.zoom);
    const vfH = oldWorld.baseHeight / Math.max(0.2, kf.zoom);
    const vLeft = kf.x - vfW / 2;
    const vRight = kf.x + vfW / 2;
    const vTop = kf.y - vfH / 2;
    const vBottom = kf.y + vfH / 2;

    const inside: BoardItem[] = [];
    for (const it of refItems) {
      const ix = it.x + it.width / 2;
      const iy = it.y + it.height / 2;
      const centerInside = ix >= vLeft && ix <= vRight && iy >= vTop && iy <= vBottom;
      const overlapX = Math.max(0, Math.min(it.x + it.width, vRight) - Math.max(it.x, vLeft));
      const overlapY = Math.max(0, Math.min(it.y + it.height, vBottom) - Math.max(it.y, vTop));
      const overlapRatio = (overlapX * overlapY) / Math.max(1, it.width * it.height);
      if (centerInside || overlapRatio >= 0.35) {
        inside.push(it);
      }
    }

    const isOverview =
      kf.zoom <= oldOverviewZoom * 1.15 &&
      (inside.length >= Math.max(2, Math.ceil(refItems.length * 0.7)) ||
        /overview|full|wide/i.test(kf.label || ''));

    if (isOverview) {
      return { kf, isOverview: true, targetItemIds: [], tightness: 1 };
    }

    let targets = inside;
    if (targets.length === 0) {
      // Pick closest 1-2 items to camera center
      targets = [...refItems]
        .sort(
          (a, b) =>
            Math.hypot(a.x + a.width / 2 - kf.x, a.y + a.height / 2 - kf.y) -
            Math.hypot(b.x + b.width / 2 - kf.x, b.y + b.height / 2 - kf.y)
        )
        .slice(0, 1);
    }

    // Ignore decorative connector arrows if real content nodes are also framed
    const nonArrows = targets.filter((t) => !isConnectorItem(t));
    if (nonArrows.length > 0) targets = nonArrows;

    const tightness = Math.max(0.75, Math.min(1.45, kf.zoom / Math.max(0.5, oldOverviewZoom)));
    return {
      kf,
      isOverview: false,
      targetItemIds: targets.map((t) => t.id),
      tightness,
    };
  });

  // 2) Compute intelligent new item transforms
  const updatedById = new Map<string, BoardItem>();

  // Preserve off-board parked staging items neatly outside the corresponding side of the new board
  for (const off of offBoardItems) {
    const oldCx = off.x + off.width / 2;
    const oldCy = off.y + off.height / 2;
    let nx = off.x;
    let ny = off.y;
    if (oldCx < 0) nx = oldCx - off.width / 2;
    else if (oldCx > oldWorld.worldWidth)
      nx = newWorld.worldWidth + (oldCx - oldWorld.worldWidth) - off.width / 2;
    else nx = (oldCx / Math.max(1, oldWorld.worldWidth)) * newWorld.worldWidth - off.width / 2;

    if (oldCy < 0) ny = oldCy - off.height / 2;
    else if (oldCy > oldWorld.worldHeight)
      ny = newWorld.worldHeight + (oldCy - oldWorld.worldHeight) - off.height / 2;
    else ny = (oldCy / Math.max(1, oldWorld.worldHeight)) * newWorld.worldHeight - off.height / 2;

    updatedById.set(off.id, { ...off, x: Math.round(nx), y: Math.round(ny) });
  }

  const isPortraitTarget = targetRatio === '9:16' || targetRatio === '4:5';
  const isSquareTarget = targetRatio === '1:1';
  const isLandscapeTarget = targetRatio === '16:9';
  const oldAspect = oldWorld.worldWidth / Math.max(1, oldWorld.worldHeight);
  const newAspect = newWorld.worldWidth / Math.max(1, newWorld.worldHeight);
  const sameOrientation =
    (oldAspect > 1.15 && newAspect > 1.15) || (oldAspect < 0.9 && newAspect < 0.9);

  if (mode === 'fit' || (mode === 'intelligent' && sameOrientation && targetRatio === project.aspectRatio)) {
    // Proportional Safe-Margin Fit
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const it of refItems) {
      minX = Math.min(minX, it.x);
      minY = Math.min(minY, it.y);
      maxX = Math.max(maxX, it.x + it.width);
      maxY = Math.max(maxY, it.y + it.height);
    }
    const artW = Math.max(100, maxX - minX);
    const artH = Math.max(100, maxY - minY);
    const artCx = (minX + maxX) / 2;
    const artCy = (minY + maxY) / 2;
    const fitScale = Math.min(
      1.2,
      (newWorld.worldWidth * 0.84) / artW,
      (newWorld.worldHeight * 0.82) / artH
    );

    for (const it of refItems) {
      const itemCx = it.x + it.width / 2;
      const itemCy = it.y + it.height / 2;
      const newW = Math.max(32, Math.round(it.width * fitScale));
      const newH = Math.max(32, Math.round(it.height * fitScale));
      const nextCx = newWorld.worldWidth / 2 + (itemCx - artCx) * fitScale;
      const nextCy = newWorld.worldHeight / 2 + (itemCy - artCy) * fitScale;
      updatedById.set(it.id, {
        ...it,
        x: Math.round(nextCx - newW / 2),
        y: Math.round(nextCy - newH / 2),
        width: newW,
        height: newH,
        ...(it.fontSize ? { fontSize: Math.max(18, Math.round(it.fontSize * fitScale)) } : {}),
      });
    }
  } else {
    // ==================== SEMANTIC INTELLIGENT LAYOUT ENGINE ====================
    // A) Identify Title Block (top text + any underline directly below it)
    const minArtY = Math.min(...refItems.map((i) => i.y));
    const maxArtY = Math.max(...refItems.map((i) => i.y + i.height));
    const artSpanY = Math.max(120, maxArtY - minArtY);

    const headerItems: BoardItem[] = [];
    const headerIds = new Set<string>();

    const topTexts = refItems
      .filter(
        (it) =>
          it.kind === 'text' &&
          it.y + it.height / 2 <= minArtY + artSpanY * 0.34
      )
      .sort((a, b) => a.y - b.y);

    if (topTexts.length > 0 && refItems.length >= 2) {
      const mainTitle = topTexts[0];
      headerItems.push(mainTitle);
      headerIds.add(mainTitle.id);

      // Pair any decorative underline sitting directly beneath the title
      for (const cand of refItems) {
        if (headerIds.has(cand.id)) continue;
        if (isUnderlineItem(cand)) {
          const dy = cand.y - (mainTitle.y + mainTitle.height);
          const dx = Math.abs(cand.x + cand.width / 2 - (mainTitle.x + mainTitle.width / 2));
          if (dy > -50 && dy < 95 && dx < Math.max(mainTitle.width, cand.width) * 0.65) {
            headerItems.push(cand);
            headerIds.add(cand.id);
          }
        }
      }
    }

    // B) Separate Connector Arrows vs Content Items
    const remaining = refItems.filter((i) => !headerIds.has(i.id));
    const connectors = remaining.filter((i) => isConnectorItem(i));
    const contentRaw = remaining.filter((i) => !isConnectorItem(i));

    // C) Group Content Items into Logical Clusters (explicit groupId OR caption right beneath an icon)
    const assigned = new Set<string>();
    const clusters: LayoutCluster[] = [];

    // Explicit groups first
    const byGroup = new Map<string, BoardItem[]>();
    for (const it of contentRaw) {
      if (it.groupId) {
        const list = byGroup.get(it.groupId) || [];
        list.push(it);
        byGroup.set(it.groupId, list);
      }
    }
    byGroup.forEach((groupItems, gid) => {
      groupItems.forEach((g) => assigned.add(g.id));
      clusters.push(buildCluster(`grp-${gid}`, groupItems));
    });

    // Non-text visual nodes (icons, images, documents, freehand) + attach nearby caption text
    const nonTextNodes = contentRaw.filter((i) => !assigned.has(i.id) && i.kind !== 'text');
    const looseTexts = contentRaw.filter((i) => !assigned.has(i.id) && i.kind === 'text');

    for (const node of nonTextNodes) {
      if (assigned.has(node.id)) continue;
      assigned.add(node.id);
      const bundle = [node];

      // Find any nearby small caption directly beneath or overlapping this visual node
      for (const txt of looseTexts) {
        if (assigned.has(txt.id)) continue;
        const dx = Math.abs(txt.x + txt.width / 2 - (node.x + node.width / 2));
        const dy = txt.y - (node.y + node.height);
        const overlaps =
          txt.x < node.x + node.width &&
          txt.x + txt.width > node.x &&
          txt.y < node.y + node.height &&
          txt.y + txt.height > node.y;
        if (overlaps || (dx < Math.max(node.width, txt.width) * 0.65 && dy >= -24 && dy <= 90)) {
          assigned.add(txt.id);
          bundle.push(txt);
        }
      }
      clusters.push(buildCluster(`node-${node.id}`, bundle));
    }

    // Remaining standalone text items become their own clusters
    for (const txt of looseTexts) {
      if (assigned.has(txt.id)) continue;
      assigned.add(txt.id);
      clusters.push(buildCluster(`txt-${txt.id}`, [txt]));
    }

    // Order clusters by narrative flow: startTime when intentionally staggered, else reading order!
    const hasStagger =
      clusters.length > 1 &&
      Math.max(...clusters.map((c) => c.earliestStart)) -
        Math.min(...clusters.map((c) => c.earliestStart)) >=
        0.3;

    clusters.sort((a, b) => {
      if (hasStagger && Math.abs(a.earliestStart - b.earliestStart) >= 0.25) {
        return a.earliestStart - b.earliestStart;
      }
      if (oldAspect >= 1) {
        // Came from landscape: left-to-right then top-to-bottom
        if (Math.abs(a.cy - b.cy) > 180) return a.cy - b.cy;
        return a.cx - b.cx;
      }
      // Came from portrait: top-to-bottom then left-to-right
      if (Math.abs(a.cx - b.cx) > 220) return a.cy - b.cy;
      return a.cy - b.cy;
    });

    // D) Match each Connector Arrow to the two clusters it visually connects
    interface ConnectorLink {
      arrow: BoardItem;
      fromIdx: number;
      toIdx: number;
    }
    const connectorLinks: ConnectorLink[] = [];
    const orphanConnectors: BoardItem[] = [];

    for (const arr of connectors) {
      if (clusters.length < 2) {
        orphanConnectors.push(arr);
        continue;
      }
      const acx = arr.x + arr.width / 2;
      const acy = arr.y + arr.height / 2;
      // Find the consecutive pair (i, i+1) whose midpoint is closest to the arrow
      let bestPair = { fromIdx: 0, toIdx: 1, score: Infinity };
      for (let i = 0; i < clusters.length - 1; i++) {
        const a = clusters[i];
        const b = clusters[i + 1];
        const mx = (a.cx + b.cx) / 2;
        const my = (a.cy + b.cy) / 2;
        const dist = Math.hypot(acx - mx, acy - my);
        if (dist < bestPair.score) {
          bestPair = { fromIdx: i, toIdx: i + 1, score: dist };
        }
      }
      connectorLinks.push({ arrow: arr, fromIdx: bestPair.fromIdx, toIdx: bestPair.toIdx });
    }

    // Add any orphan connectors as normal clusters so nothing is lost
    for (const oc of orphanConnectors) {
      clusters.push(buildCluster(`arr-${oc.id}`, [oc]));
    }

    // Helper to stamp a whole cluster cleanly into a target slot rectangle
    const placeClusterInSlot = (
      cluster: LayoutCluster,
      slotCx: number,
      slotCy: number,
      maxW: number,
      maxH: number,
      maxUpscale = 1.25
    ) => {
      const scale = Math.min(
        maxUpscale,
        maxW / Math.max(1, cluster.width),
        maxH / Math.max(1, cluster.height)
      );
      let newMinX = Infinity;
      let newMinY = Infinity;
      let newMaxX = -Infinity;
      let newMaxY = -Infinity;

      for (const it of cluster.items) {
        const relCx = it.x + it.width / 2 - cluster.cx;
        const relCy = it.y + it.height / 2 - cluster.cy;
        const newW = Math.max(32, Math.round(it.width * scale));
        const newH = Math.max(24, Math.round(it.height * scale));
        const nextCx = slotCx + relCx * scale;
        const nextCy = slotCy + relCy * scale;
        const nx = Math.round(nextCx - newW / 2);
        const ny = Math.round(nextCy - newH / 2);
        newMinX = Math.min(newMinX, nx);
        newMinY = Math.min(newMinY, ny);
        newMaxX = Math.max(newMaxX, nx + newW);
        newMaxY = Math.max(newMaxY, ny + newH);

        updatedById.set(it.id, {
          ...it,
          x: nx,
          y: ny,
          width: newW,
          height: newH,
          ...(it.fontSize
            ? { fontSize: Math.max(20, Math.round(it.fontSize * scale)) }
            : {}),
        });
      }

      return {
        cx: (newMinX + newMaxX) / 2,
        cy: (newMinY + newMaxY) / 2,
        width: Math.max(40, newMaxX - newMinX),
        height: Math.max(40, newMaxY - newMinY),
      };
    };

    // E) Place Header Block neatly at top safe margin
    let contentTopY = newWorld.worldHeight * 0.08;
    if (headerItems.length > 0) {
      const headerCluster = buildCluster('header', headerItems);
      const headerZoneH = isPortraitTarget
        ? newWorld.worldHeight * 0.12
        : newWorld.worldHeight * 0.16;
      const headerCy = newWorld.worldHeight * 0.06 + headerZoneH / 2;
      placeClusterInSlot(
        headerCluster,
        newWorld.worldWidth / 2,
        headerCy,
        newWorld.worldWidth * 0.84,
        headerZoneH,
        1.15
      );
      contentTopY = headerCy + headerZoneH * 0.62;
    }

    const contentBottomY = newWorld.worldHeight * 0.92;
    const contentH = Math.max(160, contentBottomY - contentTopY);
    const contentPadX = newWorld.worldWidth * 0.09;
    const contentW = newWorld.worldWidth - contentPadX * 2;
    const n = clusters.length;
    const placedBounds: { cx: number; cy: number; width: number; height: number }[] = [];

    if (n > 0) {
      const useVerticalColumn =
        mode === 'vertical-stack' || (isPortraitTarget && n <= 4);

      if (useVerticalColumn) {
        // Clean Vertical Story Flow (ideal for 9:16 Shorts/Reels & 4:5 Portrait!)
        const hasArrows = connectorLinks.length > 0;
        const slotH = contentH / n;
        const nodeMaxH = slotH * (hasArrows ? 0.62 : 0.78);
        const nodeMaxW = contentW * 0.86;
        clusters.forEach((c, idx) => {
          const cy = contentTopY + slotH * (idx + 0.5);
          placedBounds.push(
            placeClusterInSlot(c, newWorld.worldWidth / 2, cy, nodeMaxW, nodeMaxH, 1.35)
          );
        });
      } else if (isLandscapeTarget && n <= 4) {
        // Clean Horizontal Story Flow (ideal for 16:9 YouTube!)
        const hasArrows = connectorLinks.length > 0;
        const slotW = contentW / n;
        const nodeMaxW = slotW * (hasArrows ? 0.66 : 0.82);
        const nodeMaxH = contentH * 0.78;
        clusters.forEach((c, idx) => {
          const cx = contentPadX + slotW * (idx + 0.5);
          const cy = contentTopY + contentH * 0.5;
          placedBounds.push(placeClusterInSlot(c, cx, cy, nodeMaxW, nodeMaxH, 1.25));
        });
      } else {
        // Balanced Multi-Row Editorial Grid (for Square 1:1 or 5+ items on any ratio!)
        const cols = isPortraitTarget ? 2 : isSquareTarget ? Math.min(2, n) : Math.ceil(n / 2);
        const rows = Math.ceil(n / cols);
        const cellW = contentW / cols;
        const cellH = contentH / rows;
        clusters.forEach((c, idx) => {
          const col = idx % cols;
          const row = Math.floor(idx / cols);
          // Center last row if incomplete
          const itemsInThisRow = row === rows - 1 ? n - row * cols : cols;
          const rowOffset = ((cols - itemsInThisRow) * cellW) / 2;
          const cx = contentPadX + rowOffset + cellW * (col + 0.5);
          const cy = contentTopY + cellH * (row + 0.5);
          placedBounds.push(
            placeClusterInSlot(c, cx, cy, cellW * 0.76, cellH * 0.74, 1.2)
          );
        });
      }
    }

    // F) Intelligently Reposition & Re-Aim Connector Arrows between their linked clusters!
    for (const link of connectorLinks) {
      const a = placedBounds[link.fromIdx];
      const b = placedBounds[link.toIdx];
      if (!a || !b) {
        updatedById.set(link.arrow.id, link.arrow);
        continue;
      }
      const dx = b.cx - a.cx;
      const dy = b.cy - a.cy;
      const angleRad = Math.atan2(dy, dx);
      const angleDeg = Math.round((angleRad * 180) / Math.PI);

      // Compute midpoint between node A's edge and node B's edge
      const dist = Math.max(40, Math.hypot(dx, dy));
      const ux = dx / dist;
      const uy = dy / dist;
      const halfA = Math.abs(ux) * (a.width / 2) + Math.abs(uy) * (a.height / 2);
      const halfB = Math.abs(ux) * (b.width / 2) + Math.abs(uy) * (b.height / 2);
      const gap = Math.max(44, dist - halfA - halfB);

      const startX = a.cx + ux * (halfA + gap * 0.5);
      const startY = a.cy + uy * (halfA + gap * 0.5);

      const arrowAspect = link.arrow.height / Math.max(1, link.arrow.width);
      const newArrowW = Math.max(54, Math.min(130, Math.round(gap * 0.78)));
      const newArrowH = Math.max(30, Math.min(84, Math.round(newArrowW * Math.max(0.45, Math.min(1.1, arrowAspect)))));

      updatedById.set(link.arrow.id, {
        ...link.arrow,
        x: Math.round(startX - newArrowW / 2),
        y: Math.round(startY - newArrowH / 2),
        width: newArrowW,
        height: newArrowH,
        rotation: angleDeg,
      });
    }
  }

  const nextItems = project.items.map((it) => updatedById.get(it.id) || it);
  const nextItemMap = new Map(nextItems.map((it) => [it.id, it]));

  // 3) Smart Camera Keyframe Re-Targeting: keep EVERY shot cleanly framed on its intended items!
  const nextKfs: CameraKeyframe[] = cameraIntents.map((intent) => {
    if (intent.isOverview || intent.targetItemIds.length === 0) {
      return {
        ...intent.kf,
        x: Math.round(newWorld.worldWidth / 2),
        y: Math.round(newWorld.worldHeight / 2),
        zoom: newOverviewZoom,
      };
    }

    const targets = intent.targetItemIds
      .map((id) => nextItemMap.get(id))
      .filter((x): x is BoardItem => Boolean(x));

    if (targets.length === 0) {
      return {
        ...intent.kf,
        x: Math.round(newWorld.worldWidth / 2),
        y: Math.round(newWorld.worldHeight / 2),
        zoom: newOverviewZoom,
      };
    }

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const t of targets) {
      minX = Math.min(minX, t.x);
      minY = Math.min(minY, t.y);
      maxX = Math.max(maxX, t.x + t.width);
      maxY = Math.max(maxY, t.y + t.height);
    }

    const boxW = Math.max(90, maxX - minX);
    const boxH = Math.max(90, maxY - minY);
    const padFill = 0.72;
    const fitZoom = Math.min(
      (newWorld.baseWidth * padFill) / boxW,
      (newWorld.baseHeight * padFill) / boxH
    );
    const clampedZoom = Math.max(
      newOverviewZoom,
      Math.min(3.4, Math.round(fitZoom * 100) / 100)
    );

    // Keep camera center inside reasonable board bounds so edges aren't wildly off-canvas
    const halfViewW = newWorld.baseWidth / (2 * clampedZoom);
    const halfViewH = newWorld.baseHeight / (2 * clampedZoom);
    let cx = (minX + maxX) / 2;
    let cy = (minY + maxY) / 2;
    if (halfViewW < newWorld.worldWidth / 2) {
      cx = Math.max(halfViewW * 0.85, Math.min(newWorld.worldWidth - halfViewW * 0.85, cx));
    } else {
      cx = newWorld.worldWidth / 2;
    }
    if (halfViewH < newWorld.worldHeight / 2) {
      cy = Math.max(halfViewH * 0.85, Math.min(newWorld.worldHeight - halfViewH * 0.85, cy));
    } else {
      cy = newWorld.worldHeight / 2;
    }

    return {
      ...intent.kf,
      x: Math.round(cx),
      y: Math.round(cy),
      zoom: clampedZoom,
    };
  });

  return {
    ...project,
    aspectRatio: targetRatio,
    items: nextItems,
    cameraKeyframes: nextKfs,
  };
}

// ==================== HIGH-DPI CANVAS COMPILER & RENDERER (SUPPORTS DOCUMENTS, IMAGES, TEXT, SVG) ====================

function loadHtmlImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => resolve(im);
    im.onerror = () => resolve(null);
    im.src = src;
  });
}

function loadHtmlVideo(src: string): Promise<HTMLVideoElement | null> {
  return new Promise((resolve) => {
    const vid = document.createElement('video');
    vid.crossOrigin = 'anonymous';
    vid.muted = true;
    vid.playsInline = true;
    vid.preload = 'auto';
    vid.src = src;
    const done = (v: HTMLVideoElement | null) => {
      vid.onloadeddata = null;
      vid.onerror = null;
      resolve(v);
    };
    vid.onloadeddata = () => done(vid);
    vid.onerror = () => done(null);
    setTimeout(() => {
      if (vid.readyState >= 2) done(vid);
    }, 800);
  });
}

async function compileBoardForCanvas(project: BoardProject) {
  const svgNS = 'http://www.w3.org/2000/svg';
  const scratchHost = document.createElement('div');
  scratchHost.style.position = 'fixed';
  scratchHost.style.left = '-99999px';
  scratchHost.style.top = '-99999px';
  scratchHost.style.visibility = 'hidden';
  document.body.appendChild(scratchHost);

  const sortedItems = [...project.items].sort((a, b) => a.zIndex - b.zIndex);

  const compiled = await Promise.all(
    sortedItems.map(async (item) => {
      if (item.kind === 'image' && item.imageUrl) {
        const imgEl = await loadHtmlImage(item.imageUrl);
        return {
          item,
          imgEl,
          videoEl: null as HTMLVideoElement | null,
          docPageImgs: new Map<number, HTMLImageElement>(),
          nodes: [] as { path2d: Path2D; el: SVGPathElement; relMatrix: DOMMatrix | null; length: number }[],
        };
      }
      if (item.kind === 'video' && item.videoData) {
        const videoEl = await loadHtmlVideo(item.videoData.videoUrl);
        const posterImg = item.videoData.posterUrl
          ? await loadHtmlImage(item.videoData.posterUrl)
          : null;
        return {
          item,
          imgEl: posterImg,
          videoEl,
          docPageImgs: new Map<number, HTMLImageElement>(),
          nodes: [] as { path2d: Path2D; el: SVGPathElement; relMatrix: DOMMatrix | null; length: number }[],
        };
      }
      if (item.kind === 'document' && item.documentData) {
        const docPageImgs = new Map<number, HTMLImageElement>();
        await Promise.all(
          item.documentData.pages.map(async (pg) => {
            const im = await loadHtmlImage(pg.dataUrl);
            if (im) docPageImgs.set(pg.pageNumber, im);
          })
        );
        return {
          item,
          imgEl: null as HTMLImageElement | null,
          videoEl: null as HTMLVideoElement | null,
          docPageImgs,
          nodes: [] as { path2d: Path2D; el: SVGPathElement; relMatrix: DOMMatrix | null; length: number }[],
        };
      }
      if (item.kind === 'text') {
        return {
          item,
          imgEl: null as HTMLImageElement | null,
          videoEl: null as HTMLVideoElement | null,
          docPageImgs: new Map<number, HTMLImageElement>(),
          nodes: [] as { path2d: Path2D; el: SVGPathElement; relMatrix: DOMMatrix | null; length: number }[],
        };
      }

      const vb = item.viewBox;
      const svg = document.createElementNS(svgNS, 'svg');
      svg.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.width} ${vb.height}`);
      svg.setAttribute('width', String(vb.width));
      svg.setAttribute('height', String(vb.height));
      scratchHost.appendChild(svg);
      const rootInv = svg.getCTM()?.inverse() || new DOMMatrix();

      const nodes = item.paths.map((p) => {
        const el = document.createElementNS(svgNS, 'path');
        el.setAttribute('d', p.d);
        if (p.transform) el.setAttribute('transform', p.transform);
        svg.appendChild(el);
        const ctm = el.getCTM();
        const relMatrix = p.transform && ctm ? rootInv.multiply(ctm) : null;
        return { path2d: new Path2D(p.d), el, relMatrix, length: Math.max(10, p.length) };
      });
      return {
        item,
        imgEl: null as HTMLImageElement | null,
        videoEl: null as HTMLVideoElement | null,
        docPageImgs: new Map<number, HTMLImageElement>(),
        nodes,
      };
    })
  );

  return {
    compiled,
    cleanup: () => {
      for (const entry of compiled) {
        if (entry.videoEl) {
          entry.videoEl.pause();
          entry.videoEl.src = '';
        }
      }
      if (scratchHost.parentNode) document.body.removeChild(scratchHost);
    },
  };
}

/** Sync offscreen videos cleanly during real-time recording */
function syncCompiledVideosRealtime(
  compiled: Awaited<ReturnType<typeof compileBoardForCanvas>>['compiled'],
  tSec: number
) {
  for (const { item, videoEl } of compiled) {
    if (item.kind !== 'video' || !item.videoData || !videoEl) continue;
    if (!item.visible || tSec < item.startTime || tSec > item.endTime) {
      if (!videoEl.paused) videoEl.pause();
      continue;
    }
    const localTime = Math.max(0, tSec - item.startTime);
    const ev = evaluateVideoStopState(item.videoData, localTime);
    const diff = Math.abs(videoEl.currentTime - ev.sourceTime);
    if (ev.isPlayingClip) {
      videoEl.playbackRate = Math.max(0.25, Math.min(4, ev.playbackRate || 1));
      if (diff > 0.3 && !videoEl.seeking) {
        try {
          videoEl.currentTime = ev.sourceTime;
        } catch {
          // ignore
        }
      }
      if (videoEl.paused) videoEl.play().catch(() => {});
    } else {
      if (!videoEl.paused) videoEl.pause();
      if ((diff > 0.05 && !videoEl.seeking) || diff > 0.6) {
        try {
          videoEl.currentTime = ev.sourceTime;
        } catch {
          // ignore
        }
      }
    }
  }
}

/** Exact seek wait for PNG Snapshot frames */
async function syncCompiledVideosExact(
  compiled: Awaited<ReturnType<typeof compileBoardForCanvas>>['compiled'],
  tSec: number
) {
  await Promise.all(
    compiled.map(async ({ item, videoEl }) => {
      if (item.kind !== 'video' || !item.videoData || !videoEl) return;
      const localTime = Math.max(0, tSec - item.startTime);
      const ev = evaluateVideoStopState(item.videoData, localTime);
      videoEl.pause();
      if (Math.abs(videoEl.currentTime - ev.sourceTime) < 0.03) return;
      await new Promise<void>((resolve) => {
        const timer = window.setTimeout(resolve, 260);
        const onSeeked = () => {
          window.clearTimeout(timer);
          videoEl.removeEventListener('seeked', onSeeked);
          resolve();
        };
        videoEl.addEventListener('seeked', onSeeked);
        try {
          videoEl.currentTime = ev.sourceTime;
        } catch {
          window.clearTimeout(timer);
          resolve();
        }
      });
    })
  );
}

function drawCompiledBoardFrame(
  ctx: CanvasRenderingContext2D,
  project: BoardProject,
  compiled: Awaited<ReturnType<typeof compileBoardForCanvas>>['compiled'],
  tSec: number,
  outW: number,
  outH: number,
  opts: { useCamera: boolean; transparentBg?: boolean }
) {
  const { baseWidth, baseHeight, worldWidth, worldHeight } = getBoardWorldSize(project);
  const bgDef = BOARD_BG_STYLES[project.background];

  ctx.clearRect(0, 0, outW, outH);
  if (!opts.transparentBg) {
    ctx.fillStyle = bgDef.fill;
    ctx.fillRect(0, 0, outW, outH);
  }

  const pixelScale = outW / baseWidth;
  ctx.save();
  ctx.scale(pixelScale, pixelScale);

  if (opts.useCamera) {
    const cam = evaluateCameraAt(project, tSec);
    ctx.translate(baseWidth / 2, baseHeight / 2);
    ctx.rotate((-cam.rotation * Math.PI) / 180);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-cam.x, -cam.y);
  } else {
    const fullScale = 1 / Math.max(1, project.boardScale || 1);
    ctx.translate(baseWidth / 2, baseHeight / 2);
    ctx.scale(fullScale, fullScale);
    ctx.translate(-worldWidth / 2, -worldHeight / 2);
  }

  for (const { item, imgEl, videoEl, docPageImgs, nodes } of compiled) {
    const state = evaluateBoardItemAt(item, tSec);
    if (!state.visible || state.opacity <= 0.005) continue;

    ctx.save();
    ctx.globalAlpha = state.opacity;
    const cx = item.x + item.width / 2 + state.offsetX + state.jitterX;
    const cy = item.y + item.height / 2 + state.offsetY + state.jitterY;
    ctx.translate(cx, cy);
    ctx.rotate(((item.rotation + state.jitterDeg) * Math.PI) / 180);
    ctx.scale((item.flipX ? -1 : 1) * state.scale, (item.flipY ? -1 : 1) * state.scale);

    // UPLOADED VIDEO LAYER RENDERER (with Seek / Fast-Forward / Rewind / Jump!)
    if (item.kind === 'video' && item.videoData) {
      const vidData = item.videoData;
      const localTime = Math.max(0, tSec - item.startTime);
      const ev = evaluateVideoStopState(vidData, localTime);
      const hw = item.width / 2;
      const hh = item.height / 2;
      const r = Math.min(item.borderRadius ?? 12, hw, hh);
      const clipW =
        item.entranceStyle === 'wipe-right' ? item.width * state.drawProgress : item.width;

      ctx.save();
      if (ev.effectScale !== 1) ctx.scale(ev.effectScale, ev.effectScale);

      if (vidData.frameShadow) {
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.24)';
        ctx.shadowBlur = 20;
        ctx.shadowOffsetY = 8;
        ctx.fillStyle = '#111214';
        if (r > 0 && typeof ctx.roundRect === 'function') {
          ctx.beginPath();
          ctx.roundRect(-hw, -hh, item.width, item.height, r);
          ctx.fill();
        } else {
          ctx.fillRect(-hw, -hh, item.width, item.height);
        }
        ctx.restore();
      }

      ctx.save();
      ctx.beginPath();
      ctx.rect(-hw, -hh, clipW, item.height);
      ctx.clip();
      if (r > 0 && typeof ctx.roundRect === 'function') {
        ctx.beginPath();
        ctx.roundRect(-hw, -hh, item.width, item.height, r);
        ctx.clip();
      }

      const sourceDrawable = videoEl && videoEl.readyState >= 2 ? videoEl : imgEl;
      if (sourceDrawable) {
        ctx.drawImage(sourceDrawable, -hw, -hh, item.width, item.height);
      } else {
        ctx.fillStyle = '#0E0F11';
        ctx.fillRect(-hw, -hh, item.width, item.height);
      }

      if (ev.flashOpacity > 0.01) {
        ctx.fillStyle = `rgba(255,255,255,${ev.flashOpacity})`;
        ctx.fillRect(-hw, -hh, item.width, item.height);
      }

      if (vidData.showTimeHud) {
        const progressRatio = Math.max(
          0,
          Math.min(1, ev.sourceTime / Math.max(0.1, vidData.videoDuration || 1))
        );
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(-hw, hh - 4, item.width, 4);
        ctx.fillStyle = ev.mode === 'seek' ? '#E8491D' : '#FFFFFF';
        ctx.fillRect(-hw, hh - 4, item.width * progressRatio, 4);
      }
      ctx.restore();

      if (item.sketchFrame) {
        ctx.strokeStyle = item.strokeColor;
        ctx.lineWidth = Math.max(2, item.strokeWidth);
        ctx.strokeRect(-hw + 1, -hh + 1, item.width - 2, item.height - 2);
      }

      if (vidData.showTimeHud) {
        const isSeeking = ev.mode === 'seek';
        const seekMult = Math.max(1, Math.abs(ev.seekRate));
        const hudText = isSeeking
          ? ev.seekRate >= 0
            ? `FF ${seekMult.toFixed(1)}× »`
            : `« REW ${seekMult.toFixed(1)}×`
          : formatVideoTime(ev.sourceTime);
        ctx.save();
        ctx.font = '700 10px "JetBrains Mono", monospace';
        const bw = Math.max(78, ctx.measureText(hudText).width + 18);
        const bh = 22;
        const bx = hw - bw - 8;
        const by = hh - bh - 10;
        ctx.fillStyle = isSeeking ? '#E8491D' : 'rgba(18,18,20,0.82)';
        if (typeof ctx.roundRect === 'function') {
          ctx.beginPath();
          ctx.roundRect(bx, by, bw, bh, 11);
          ctx.fill();
        } else {
          ctx.fillRect(bx, by, bw, bh);
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(hudText, bx + bw / 2, by + bh / 2);
        ctx.restore();
      }

      ctx.restore();
      ctx.restore();
      continue;
    }

    // DOCUMENT RENDERER (Matches live SVG 1:1!)
    if (item.kind === 'document' && item.documentData) {
      const localTime = Math.max(0, tSec - item.startTime);
      const frame = computeDocumentVisualFrame(
        item.documentData,
        localTime,
        item.width,
        item.height,
        state.drawProgress
      );

      ctx.save();
      if (frame.clipToItemBounds) {
        ctx.beginPath();
        ctx.rect(-item.width / 2, -item.height / 2, item.width, item.height);
        ctx.clip();
      }

      // Draw Detective Red Yarn threads beneath/between pinned pages
      for (const yarn of frame.yarnLines) {
        const ex = yarn.x1 + (yarn.x2 - yarn.x1) * yarn.progress;
        const ey = yarn.y1 + (yarn.y2 - yarn.y1) * yarn.progress;
        ctx.save();
        ctx.strokeStyle = '#E8491D';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(yarn.x1, yarn.y1);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.restore();
      }

      for (const card of frame.cards) {
        const pageImg = docPageImgs.get(card.pageNumber);
        ctx.save();
        ctx.globalAlpha = state.opacity * card.opacity;
        ctx.translate(card.x, card.y);
        if (card.rotation) ctx.rotate((card.rotation * Math.PI) / 180);
        if (card.skewY) ctx.transform(1, Math.tan((card.skewY * Math.PI) / 180), 0, 1, 0, 0);
        ctx.scale(card.scaleX, card.scaleY);

        const hw = card.width / 2;
        const hh = card.height / 2;

        if (item.documentData.paperShadow) {
          ctx.save();
          ctx.shadowColor = 'rgba(0,0,0,0.22)';
          ctx.shadowBlur = 18;
          ctx.shadowOffsetY = 8;
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(-hw, -hh, card.width, card.height);
          ctx.restore();
        }

        if (pageImg) {
          ctx.drawImage(pageImg, -hw, -hh, card.width, card.height);
        } else {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(-hw, -hh, card.width, card.height);
        }

        ctx.strokeStyle = 'rgba(20,20,18,0.16)';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(-hw, -hh, card.width, card.height);

        if (card.foldShade > 0.01) {
          ctx.fillStyle = `rgba(0,0,0,${Math.min(0.45, card.foldShade)})`;
          ctx.fillRect(-hw, -hh, card.width, card.height);
        }

        if (card.pinColor) {
          ctx.fillStyle = card.pinColor;
          ctx.beginPath();
          ctx.arc(0, -hh + 10, 6.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }

        ctx.restore();
      }

      // Page indicator pill
      if (item.documentData.showPageBadge && frame.totalPages > 1) {
        const badgeText = `p.${frame.activePageNumber} / ${frame.totalPages}`;
        ctx.save();
        ctx.font = '700 11px "JetBrains Mono", monospace';
        const bw = ctx.measureText(badgeText).width + 18;
        const bh = 22;
        const bx = item.width / 2 - bw - 8;
        const by = item.height / 2 - bh - 8;
        ctx.fillStyle = 'rgba(20,20,18,0.78)';
        if (typeof ctx.roundRect === 'function') {
          ctx.beginPath();
          ctx.roundRect(bx, by, bw, bh, 11);
          ctx.fill();
        } else {
          ctx.fillRect(bx, by, bw, bh);
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(badgeText, bx + bw / 2, by + bh / 2);
        ctx.restore();
      }

      ctx.restore();
      ctx.restore();
      continue;
    }

    if (item.kind === 'image' && imgEl) {
      const hw = item.width / 2;
      const hh = item.height / 2;
      const r = Math.min(item.borderRadius ?? 0, hw, hh);
      const clipW =
        item.entranceStyle === 'wipe-right' ? item.width * state.drawProgress : item.width;
      ctx.save();
      ctx.beginPath();
      ctx.rect(-hw, -hh, clipW, item.height);
      ctx.clip();
      if (r > 0 && typeof ctx.roundRect === 'function') {
        ctx.beginPath();
        ctx.roundRect(-hw, -hh, item.width, item.height, r);
        ctx.clip();
      }
      ctx.drawImage(imgEl, -hw, -hh, item.width, item.height);
      if (item.sketchFrame) {
        ctx.strokeStyle = item.strokeColor;
        ctx.lineWidth = Math.max(2, item.strokeWidth);
        ctx.strokeRect(-hw + 1, -hh + 1, item.width - 2, item.height - 2);
      }
      ctx.restore();
      ctx.restore();
      continue;
    }

    if (item.kind === 'text') {
      const fullText = item.text || '';
      const visibleText =
        item.entranceStyle === 'typewriter'
          ? fullText.slice(0, Math.ceil(fullText.length * state.drawProgress))
          : fullText;
      const fSize = item.fontSize || 52;
      ctx.font =
        item.fontFamily === 'hand'
          ? `700 ${fSize}px "Caveat", cursive`
          : item.fontFamily === 'mono'
            ? `700 ${fSize}px "JetBrains Mono", monospace`
            : `800 ${fSize}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = item.strokeColor;
      ctx.textAlign = item.textAlign || 'center';
      ctx.textBaseline = 'middle';
      const tx =
        item.textAlign === 'left'
          ? -item.width / 2
          : item.textAlign === 'right'
            ? item.width / 2
            : 0;
      const lines = visibleText.split('\n');
      const lineH = fSize * 1.18;
      const startY = -((lines.length - 1) * lineH) / 2;
      lines.forEach((line, lIdx) => ctx.fillText(line, tx, startY + lIdx * lineH));
      ctx.restore();
      continue;
    }

    const vb = item.viewBox;
    const fitScale = Math.min(
      item.width / Math.max(1, vb.width),
      item.height / Math.max(1, vb.height)
    );
    ctx.translate(
      -(vb.width * fitScale) / 2 - vb.x * fitScale,
      -(vb.height * fitScale) / 2 - vb.y * fitScale
    );
    ctx.scale(fitScale, fitScale);

    const baseSw = item.strokeWidth / Math.max(0.25, fitScale);

    nodes.forEach((node, idx) => {
      const pProg = getPathProgress(idx, nodes.length, state.drawProgress, item.sequential);
      const relScale = node.relMatrix
        ? Math.max(0.001, Math.hypot(node.relMatrix.a, node.relMatrix.b))
        : 1;
      const localSw = baseSw / relScale;

      ctx.save();
      if (node.relMatrix) {
        ctx.transform(
          node.relMatrix.a,
          node.relMatrix.b,
          node.relMatrix.c,
          node.relMatrix.d,
          node.relMatrix.e,
          node.relMatrix.f
        );
      }

      if (item.ghostGuide) {
        ctx.save();
        ctx.strokeStyle = item.strokeColor;
        ctx.globalAlpha = state.opacity * 0.16;
        ctx.lineWidth = localSw * 0.7;
        ctx.setLineDash([]);
        ctx.stroke(node.path2d);
        ctx.restore();
      }

      if (pProg > 0.001) {
        ctx.strokeStyle = item.strokeColor;
        ctx.lineWidth = localSw;
        ctx.lineCap = 'round';
        ctx.lineJoin = item.lineJoin;
        ctx.miterLimit = 4;

        if (item.entranceStyle === 'dash-chase') {
          const seg = Math.max(16, node.length / 4.2);
          ctx.setLineDash([seg, seg * 0.55]);
          ctx.lineDashOffset = seg * 2 * (1 - pProg);
        } else {
          ctx.setLineDash([node.length, node.length]);
          ctx.lineDashOffset = node.length * (1 - pProg);
        }

        ctx.stroke(node.path2d);

        if (item.entranceStyle === 'draw-fill' && pProg > 0.65) {
          ctx.fillStyle = item.fillColor;
          ctx.globalAlpha = state.opacity * Math.min(0.9, ((pProg - 0.65) / 0.35) * 0.9);
          ctx.fill(node.path2d);
        }

        if (item.penTip !== 'none' && pProg > 0.01 && pProg < 0.99) {
          const pt = node.el.getPointAtLength(node.length * pProg);
          const r = Math.max(localSw * 1.4, 2.5);
          ctx.setLineDash([]);
          if (item.penTip === 'stylus') {
            ctx.save();
            ctx.translate(pt.x, pt.y);
            ctx.fillStyle = '#E8491D';
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(r * 3.8, -r * 1.8);
            ctx.lineTo(r * 2.2, -r * 3.8);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#141412';
            ctx.lineWidth = r * 0.45;
            ctx.stroke();
            ctx.restore();
          } else {
            ctx.fillStyle = item.strokeColor;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.restore();
    });

    ctx.restore();
  }

  ctx.restore();
}

/** Export Board Video with Format (MP4/WebM), Resolution (720p-4K), FPS (24/30/60/120), Quality & Ratio Suffix! */
export async function exportBoardVideoWithOptions(
  project: BoardProject,
  opts: BoardVideoExportOptions
): Promise<{ actualExt: 'mp4' | 'webm' }> {
  const base = BOARD_DIMENSIONS[project.aspectRatio];
  const mult = RES_SCALE[opts.resolution] ?? 1.5;
  const outW = Math.round(base.width * mult);
  const outH = Math.round(base.height * mult);

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable.');

  const { compiled, cleanup } = await compileBoardForCanvas(project);

  let audioEl: HTMLAudioElement | null = null;
  let audioCtx: AudioContext | null = null;
  const videoStream = canvas.captureStream(opts.fps);
  const combinedStream = new MediaStream([...videoStream.getVideoTracks()]);

  if (opts.includeAudio && project.audio && !project.audio.muted) {
    try {
      audioEl = new Audio(project.audio.url);
      audioEl.crossOrigin = 'anonymous';
      audioEl.volume = project.audio.volume;
      audioCtx = new AudioContext();
      const src = audioCtx.createMediaElementSource(audioEl);
      const dest = audioCtx.createMediaStreamDestination();
      src.connect(dest);
      src.connect(audioCtx.destination);
      dest.stream.getAudioTracks().forEach((t) => combinedStream.addTrack(t));
    } catch {
      audioEl = null;
    }
  }

  const { mimeType, actualExt } = getBestVideoMime(opts.format);
  const fpsBoost = opts.fps >= 120 ? 1.4 : 1;
  const recorder = new MediaRecorder(combinedStream, {
    mimeType,
    videoBitsPerSecond: Math.round((QUALITY_BPS[opts.quality] ?? 10_000_000) * fpsBoost),
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const ratioTag = opts.filenameSuffix || project.aspectRatio.replace(':', 'x');

  const done = new Promise<void>((resolve) => {
    recorder.onstop = () => {
      cleanup();
      audioEl?.pause();
      audioCtx?.close().catch(() => {});
      combinedStream.getTracks().forEach((t) => t.stop());
      const blob = new Blob(chunks, { type: actualExt === 'mp4' ? 'video/mp4' : 'video/webm' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${project.name.replace(/\s+/g, '-').toLowerCase()}-${ratioTag}-${opts.resolution}-${opts.fps}fps.${actualExt}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      resolve();
    };
  });

  syncCompiledVideosRealtime(compiled, 0);
  drawCompiledBoardFrame(ctx, project, compiled, 0, outW, outH, { useCamera: opts.useCamera });
  recorder.start(100);
  if (audioEl) {
    audioEl.currentTime = 0;
    audioEl.play().catch(() => {});
  }

  const startMs = performance.now();
  const totalMs = project.duration * 1000;
  const frameIntervalMs = 1000 / opts.fps;
  let lastDraw = 0;

  if (opts.fps > 60) {
    // High-frequency timer loop so 120fps exports aren't bottlenecked by a 60Hz monitor's rAF
    const tickHighFps = () => {
      const elapsedMs = performance.now() - startMs;
      const tSec = Math.min(project.duration, elapsedMs / 1000);
      syncCompiledVideosRealtime(compiled, tSec);
      drawCompiledBoardFrame(ctx, project, compiled, tSec, outW, outH, { useCamera: opts.useCamera });
      opts.onProgress?.(Math.min(100, Math.round((elapsedMs / totalMs) * 100)));

      if (elapsedMs < totalMs) {
        window.setTimeout(tickHighFps, Math.max(4, Math.floor(frameIntervalMs)));
      } else {
        syncCompiledVideosRealtime(compiled, project.duration);
        drawCompiledBoardFrame(ctx, project, compiled, project.duration, outW, outH, {
          useCamera: opts.useCamera,
        });
        window.setTimeout(() => {
          if (recorder.state !== 'inactive') recorder.stop();
        }, 150);
      }
    };
    window.setTimeout(tickHighFps, Math.max(4, Math.floor(frameIntervalMs)));
  } else {
    const step = (now: number) => {
      const elapsedMs = now - startMs;
      if (elapsedMs - lastDraw >= frameIntervalMs * 0.85 || elapsedMs >= totalMs) {
        lastDraw = elapsedMs;
        const tSec = Math.min(project.duration, elapsedMs / 1000);
        syncCompiledVideosRealtime(compiled, tSec);
        drawCompiledBoardFrame(ctx, project, compiled, tSec, outW, outH, { useCamera: opts.useCamera });
        opts.onProgress?.(Math.min(100, Math.round((elapsedMs / totalMs) * 100)));
      }

      if (elapsedMs < totalMs) {
        requestAnimationFrame(step);
      } else {
        syncCompiledVideosRealtime(compiled, project.duration);
        drawCompiledBoardFrame(ctx, project, compiled, project.duration, outW, outH, {
          useCamera: opts.useCamera,
        });
        setTimeout(() => {
          if (recorder.state !== 'inactive') recorder.stop();
        }, 150);
      }
    };
    requestAnimationFrame(step);
  }

  await done;
  return { actualExt };
}

/** Export a single ultra-crisp PNG snapshot (with optional transparent background & ratio suffix!) */
export async function exportBoardPngSnapshot(
  project: BoardProject,
  tSec: number,
  opts: {
    resolution: BoardExportResolution;
    useCamera: boolean;
    transparent: boolean;
    filenameSuffix?: string;
  }
): Promise<void> {
  const base = BOARD_DIMENSIONS[project.aspectRatio];
  const mult = RES_SCALE[opts.resolution] ?? 1.5;
  const outW = Math.round(base.width * mult);
  const outH = Math.round(base.height * mult);

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable.');

  const { compiled, cleanup } = await compileBoardForCanvas(project);
  const ratioTag = opts.filenameSuffix || project.aspectRatio.replace(':', 'x');
  try {
    await syncCompiledVideosExact(compiled, tSec);
    drawCompiledBoardFrame(ctx, project, compiled, tSec, outW, outH, {
      useCamera: opts.useCamera,
      transparentBg: opts.transparent,
    });
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name.replace(/\s+/g, '-').toLowerCase()}-${ratioTag}-${opts.resolution}.png`;
    a.click();
  } finally {
    cleanup();
  }
}

/** Generate a self-contained React (.tsx) component for the Board scene */
export function exportBoardToReactTsx(project: BoardProject, standaloneSvg: string): string {
  const compName =
    project.name
      .replace(/[^a-zA-Z0-9]+/g, ' ')
      .trim()
      .split(/\s+/)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join('') || 'ExplainerBoard';

  return `'use client';

import React, { useState } from 'react';

export default function ${compName}Scene({ className = '' }: { className?: string }) {
  const [replayKey, setReplayKey] = useState(0);
  return (
    <div
      key={replayKey}
      onClick={() => setReplayKey((k) => k + 1)}
      className={className}
      style={{ width: '100%', cursor: 'pointer' }}
      dangerouslySetInnerHTML={{ __html: ${JSON.stringify(standaloneSvg)} }}
    />
  );
}
`;
}
