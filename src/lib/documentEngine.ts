import {
  BoardDocumentData,
  BoardItem,
  DocumentDisplayLayout,
  DocumentFlipAnimation,
  DocumentPage,
  DocumentStop,
} from '@/types/board';
import { pickTrackColor } from './boardEngine';

export interface RenderedPageCard {
  key: string;
  pageNumber: number;
  dataUrl: string;
  /** Center position relative to item center */
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  scaleX: number;
  scaleY: number;
  skewY: number;
  opacity: number;
  foldShade: number;
  pinColor?: string;
}

export interface DetectiveYarnLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  progress: number;
}

export interface DocumentVisualFrame {
  cards: RenderedPageCard[];
  yarnLines: DetectiveYarnLine[];
  activePageNumber: number;
  totalPages: number;
  clipToItemBounds: boolean;
}

export const DOCUMENT_LAYOUTS: { id: DocumentDisplayLayout; label: string }[] = [
  { id: 'single', label: 'Single' },
  { id: 'book-spread', label: 'Book' },
  { id: 'side-by-side', label: 'Row' },
  { id: 'stacked', label: 'Stack' },
  { id: 'grid', label: 'Grid' },
  { id: 'detective', label: 'Board' },
];

export const DOCUMENT_FLIP_ANIMATIONS: {
  id: DocumentFlipAnimation;
  label: string;
}[] = [
  { id: 'page-turn', label: 'Page Turn' },
  { id: 'scroll-v', label: 'V-Scroll' },
  { id: 'scroll-h', label: 'H-Scroll' },
  { id: 'roulette', label: 'Roulette' },
  { id: 'scatter', label: 'Scatter' },
  { id: 'detective', label: 'Detective' },
  { id: 'card-stack', label: 'Card Deck' },
  { id: 'fan-spread', label: 'Fan Out' },
  { id: 'slide-deck', label: 'Slide' },
  { id: 'zoom-dive', label: 'Zoom Dive' },
];

function easeInOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function easeOutQuart(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 4);
}

function easeOutBack(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
}

/** Deterministic pseudo-random helper in [-1, 1] for stable scatter / detective angles */
function seededSigned(seed: number): number {
  const s = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
}

/** Compute total choreography length (seconds) of a document's stops */
export function computeDocumentStopsDuration(stops: DocumentStop[]): number {
  if (!stops || stops.length === 0) return 6;
  let total = 0;
  for (let i = 0; i < stops.length; i++) {
    total += Math.max(0.2, stops[i].stayDuration);
    if (i < stops.length - 1 && stops[i].transitionMode === 'flip') {
      total += Math.max(0.15, stops[i].transitionDuration);
    }
  }
  return Math.round(total * 10) / 10;
}

/** Build the ordered sequence of pages traversed from page A to page B (supports forward & backward!) */
function getPageTrail(fromPage: number, toPage: number, totalPages: number, maxSteps = 12): number[] {
  const a = Math.max(1, Math.min(totalPages, Math.round(fromPage)));
  const b = Math.max(1, Math.min(totalPages, Math.round(toPage)));
  if (a === b) return [a];

  const diff = b - a;
  const dist = Math.abs(diff);
  const stepCount = Math.min(dist, maxSteps);
  const trail: number[] = [];
  for (let i = 0; i <= stepCount; i++) {
    const p = Math.round(a + (diff * i) / stepCount);
    if (trail.length === 0 || trail[trail.length - 1] !== p) {
      trail.push(p);
    }
  }
  if (trail[trail.length - 1] !== b) trail.push(b);
  return trail;
}

interface EvaluatedStopSegment {
  mode: 'stay' | 'flip';
  currentPage: number;
  fromPage: number;
  toPage: number;
  progress: number;
  animation: DocumentFlipAnimation;
  stopIndex: number;
  visitedPages: number[];
}

/** Evaluate where the document is at localTime (seconds since item.startTime) */
export function evaluateDocumentStopState(
  doc: BoardDocumentData,
  localTime: number
): EvaluatedStopSegment {
  const total = Math.max(1, doc.pages.length);
  const stops =
    doc.stops && doc.stops.length > 0
      ? doc.stops
      : [
          {
            id: 'default-1',
            page: 1,
            stayDuration: 10,
            transitionMode: 'flip' as const,
            transitionDuration: 1.5,
          },
        ];

  const t = Math.max(0, localTime);
  let cursor = 0;
  const visited: number[] = [];

  for (let i = 0; i < stops.length; i++) {
    const stop = stops[i];
    const pageNum = Math.max(1, Math.min(total, Math.round(stop.page)));
    if (!visited.includes(pageNum)) visited.push(pageNum);

    const stayDur = Math.max(0.1, stop.stayDuration);
    if (t <= cursor + stayDur || i === stops.length - 1) {
      return {
        mode: 'stay',
        currentPage: pageNum,
        fromPage: pageNum,
        toPage: pageNum,
        progress: 0,
        animation: stop.animation || doc.defaultAnimation,
        stopIndex: i,
        visitedPages: visited,
      };
    }
    cursor += stayDur;

    const nextStop = stops[i + 1];
    const nextPage = Math.max(1, Math.min(total, Math.round(nextStop.page)));
    if (stop.transitionMode === 'jump') {
      // Zero-duration instant jump to next stop!
      continue;
    }

    const transDur = Math.max(0.15, stop.transitionDuration);
    if (t < cursor + transDur) {
      const progress = Math.max(0, Math.min(1, (t - cursor) / transDur));
      return {
        mode: 'flip',
        currentPage: progress < 0.5 ? pageNum : nextPage,
        fromPage: pageNum,
        toPage: nextPage,
        progress,
        animation: stop.animation || doc.defaultAnimation,
        stopIndex: i,
        visitedPages: visited,
      };
    }
    cursor += transDur;
  }

  const last = stops[stops.length - 1];
  const lastPage = Math.max(1, Math.min(total, Math.round(last.page)));
  return {
    mode: 'stay',
    currentPage: lastPage,
    fromPage: lastPage,
    toPage: lastPage,
    progress: 0,
    animation: doc.defaultAnimation,
    stopIndex: stops.length - 1,
    visitedPages: visited,
  };
}

function getPageByNumber(pages: DocumentPage[], num: number): DocumentPage {
  const idx = Math.max(0, Math.min(pages.length - 1, Math.round(num) - 1));
  return pages[idx];
}

function fitPageInSlot(page: DocumentPage, slotW: number, slotH: number) {
  const aspect = Math.max(0.35, Math.min(2.5, page.width / Math.max(1, page.height)));
  let w = slotW;
  let h = w / aspect;
  if (h > slotH) {
    h = slotH;
    w = h * aspect;
  }
  return { width: w, height: h };
}

/**
 * Shared deterministic Document Frame Layout & Animation Engine!
 * Used identically by BoardCanvas SVG, BoardCameraMonitor SVG, AND 120fps Canvas Video Export!
 */
export function computeDocumentVisualFrame(
  doc: BoardDocumentData,
  localTime: number,
  boxW: number,
  boxH: number,
  revealProgress = 1
): DocumentVisualFrame {
  if (!doc.pages || doc.pages.length === 0) {
    return {
      cards: [],
      yarnLines: [],
      activePageNumber: 1,
      totalPages: 0,
      clipToItemBounds: false,
    };
  }

  const totalPages = doc.pages.length;
  const seg = evaluateDocumentStopState(doc, localTime);

  // ==================== MULTI-PAGE STATIC / STAGGERED LAYOUTS ====================
  if (
    doc.layout === 'side-by-side' ||
    doc.layout === 'stacked' ||
    doc.layout === 'grid' ||
    doc.layout === 'detective'
  ) {
    const rawSelection =
      doc.selectedPages && doc.selectedPages.length > 0
        ? doc.selectedPages
        : doc.pages.slice(0, Math.min(4, totalPages)).map((p) => p.pageNumber);
    const pagesToRender = rawSelection
      .map((n) => getPageByNumber(doc.pages, n))
      .slice(0, 12);
    const count = pagesToRender.length;
    const gap = 14;
    const cards: RenderedPageCard[] = [];
    const yarnLines: DetectiveYarnLine[] = [];

    if (doc.layout === 'side-by-side') {
      const slotW = (boxW - gap * (count - 1)) / Math.max(1, count);
      pagesToRender.forEach((p, idx) => {
        const fitted = fitPageInSlot(p, slotW, boxH);
        const cx = -boxW / 2 + slotW * (idx + 0.5) + gap * idx;
        const stagger = Math.max(0, Math.min(1, revealProgress * count - idx * 0.55));
        const ease = easeOutQuart(stagger);
        cards.push({
          key: `row-${p.pageNumber}-${idx}`,
          pageNumber: p.pageNumber,
          dataUrl: p.dataUrl,
          x: cx,
          y: (1 - ease) * 24,
          width: fitted.width,
          height: fitted.height,
          rotation: 0,
          scaleX: 0.92 + 0.08 * ease,
          scaleY: 0.92 + 0.08 * ease,
          skewY: 0,
          opacity: ease,
          foldShade: 0,
        });
      });
    } else if (doc.layout === 'stacked') {
      const slotH = (boxH - gap * (count - 1)) / Math.max(1, count);
      pagesToRender.forEach((p, idx) => {
        const fitted = fitPageInSlot(p, boxW, slotH);
        const cy = -boxH / 2 + slotH * (idx + 0.5) + gap * idx;
        const stagger = Math.max(0, Math.min(1, revealProgress * count - idx * 0.55));
        const ease = easeOutQuart(stagger);
        cards.push({
          key: `stack-${p.pageNumber}-${idx}`,
          pageNumber: p.pageNumber,
          dataUrl: p.dataUrl,
          x: 0,
          y: cy + (1 - ease) * 20,
          width: fitted.width,
          height: fitted.height,
          rotation: 0,
          scaleX: 0.92 + 0.08 * ease,
          scaleY: 0.92 + 0.08 * ease,
          skewY: 0,
          opacity: ease,
          foldShade: 0,
        });
      });
    } else if (doc.layout === 'grid') {
      const cols = Math.ceil(Math.sqrt(count));
      const rows = Math.ceil(count / cols);
      const slotW = (boxW - gap * (cols - 1)) / cols;
      const slotH = (boxH - gap * (rows - 1)) / rows;
      pagesToRender.forEach((p, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const fitted = fitPageInSlot(p, slotW, slotH);
        const cx = -boxW / 2 + slotW * (col + 0.5) + gap * col;
        const cy = -boxH / 2 + slotH * (row + 0.5) + gap * row;
        const stagger = Math.max(0, Math.min(1, revealProgress * (count * 0.7 + 1) - idx * 0.4));
        const ease = easeOutBack(stagger);
        cards.push({
          key: `grid-${p.pageNumber}-${idx}`,
          pageNumber: p.pageNumber,
          dataUrl: p.dataUrl,
          x: cx,
          y: cy,
          width: fitted.width,
          height: fitted.height,
          rotation: 0,
          scaleX: 0.8 + 0.2 * ease,
          scaleY: 0.8 + 0.2 * ease,
          skewY: 0,
          opacity: Math.min(1, stagger * 1.5),
          foldShade: 0,
        });
      });
    } else {
      // Detective Conspiracy Board: organic pinned placement + crimson pushpins + animated red yarn!
      const cols = Math.max(2, Math.ceil(Math.sqrt(count)));
      const rows = Math.ceil(count / cols);
      const slotW = (boxW * 0.92) / cols;
      const slotH = (boxH * 0.9) / rows;
      const pinPoints: { x: number; y: number }[] = [];

      pagesToRender.forEach((p, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const fitted = fitPageInSlot(p, slotW * 0.82, slotH * 0.82);
        const jitterX = seededSigned(idx * 17 + p.pageNumber) * slotW * 0.1;
        const jitterY = seededSigned(idx * 29 + p.pageNumber) * slotH * 0.1;
        const rot = seededSigned(idx * 41 + 3) * 8.5;
        const cx = -boxW * 0.46 + slotW * (col + 0.5) + jitterX;
        const cy = -boxH * 0.45 + slotH * (row + 0.5) + jitterY;
        const pinY = cy - fitted.height * 0.44;
        pinPoints.push({ x: cx, y: pinY });

        const stagger = Math.max(0, Math.min(1, revealProgress * (count * 0.85 + 1) - idx * 0.55));
        const ease = easeOutBack(stagger);
        cards.push({
          key: `det-${p.pageNumber}-${idx}`,
          pageNumber: p.pageNumber,
          dataUrl: p.dataUrl,
          x: cx,
          y: cy - (1 - ease) * 35,
          width: fitted.width,
          height: fitted.height,
          rotation: rot,
          scaleX: 0.78 + 0.22 * ease,
          scaleY: 0.78 + 0.22 * ease,
          skewY: 0,
          opacity: Math.min(1, stagger * 1.8),
          foldShade: 0,
          pinColor: '#E8491D',
        });
      });

      for (let i = 0; i < pinPoints.length - 1; i++) {
        const lineProg = Math.max(
          0,
          Math.min(1, (revealProgress * (pinPoints.length + 0.5) - (i + 0.5)) * 1.3)
        );
        if (lineProg > 0.01) {
          yarnLines.push({
            x1: pinPoints[i].x,
            y1: pinPoints[i].y,
            x2: pinPoints[i + 1].x,
            y2: pinPoints[i + 1].y,
            progress: lineProg,
          });
        }
      }
    }

    return {
      cards,
      yarnLines,
      activePageNumber: pagesToRender[0]?.pageNumber ?? 1,
      totalPages,
      clipToItemBounds: false,
    };
  }

  // ==================== BOOK SPREAD LAYOUT (2-page open book) ====================
  if (doc.layout === 'book-spread') {
    const activeP = getPageByNumber(doc.pages, seg.currentPage);
    const halfW = boxW * 0.485;
    const fitted = fitPageInSlot(activeP, halfW, boxH * 0.96);
    const leftNum = seg.fromPage % 2 === 0 ? seg.fromPage - 1 : seg.fromPage;
    const rightNum = Math.min(totalPages, leftNum + 1);
    const targetLeftNum = seg.toPage % 2 === 0 ? seg.toPage - 1 : seg.toPage;
    const targetRightNum = Math.min(totalPages, targetLeftNum + 1);

    if (seg.mode === 'stay' || seg.fromPage === seg.toPage) {
      const lp = getPageByNumber(doc.pages, leftNum);
      const rp = getPageByNumber(doc.pages, rightNum);
      const cards: RenderedPageCard[] = [
        {
          key: `book-l-${lp.pageNumber}`,
          pageNumber: lp.pageNumber,
          dataUrl: lp.dataUrl,
          x: -fitted.width / 2 - 2,
          y: 0,
          width: fitted.width,
          height: fitted.height,
          rotation: 0,
          scaleX: 1,
          scaleY: 1,
          skewY: 0,
          opacity: 1,
          foldShade: 0.06,
        },
      ];
      if (rightNum !== leftNum) {
        cards.push({
          key: `book-r-${rp.pageNumber}`,
          pageNumber: rp.pageNumber,
          dataUrl: rp.dataUrl,
          x: fitted.width / 2 + 2,
          y: 0,
          width: fitted.width,
          height: fitted.height,
          rotation: 0,
          scaleX: 1,
          scaleY: 1,
          skewY: 0,
          opacity: 1,
          foldShade: 0.04,
        });
      }
      return {
        cards,
        yarnLines: [],
        activePageNumber: leftNum,
        totalPages,
        clipToItemBounds: false,
      };
    }

    // Animated book page turn between spreads!
    const p = easeInOutCubic(seg.progress);
    const forward = seg.toPage >= seg.fromPage;
    const curL = getPageByNumber(doc.pages, leftNum);
    const curR = getPageByNumber(doc.pages, rightNum);
    const nextL = getPageByNumber(doc.pages, targetLeftNum);
    const nextR = getPageByNumber(doc.pages, targetRightNum);

    const turnAngle = p * Math.PI; // 0 -> PI
    const cosA = Math.cos(turnAngle);
    const sinA = Math.sin(turnAngle);
    const turningWidthFactor = Math.max(0.03, Math.abs(cosA));
    const turningPage = forward
      ? p < 0.5
        ? curR
        : nextL
      : p < 0.5
        ? curL
        : nextR;
    const turningSide = forward ? (p < 0.5 ? 1 : -1) : p < 0.5 ? -1 : 1;

    const cards: RenderedPageCard[] = [
      {
        key: `book-base-l`,
        pageNumber: forward ? curL.pageNumber : nextL.pageNumber,
        dataUrl: forward ? curL.dataUrl : nextL.dataUrl,
        x: -fitted.width / 2 - 2,
        y: 0,
        width: fitted.width,
        height: fitted.height,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        skewY: 0,
        opacity: 1,
        foldShade: 0.08,
      },
      {
        key: `book-base-r`,
        pageNumber: forward ? nextR.pageNumber : curR.pageNumber,
        dataUrl: forward ? nextR.dataUrl : curR.dataUrl,
        x: fitted.width / 2 + 2,
        y: 0,
        width: fitted.width,
        height: fitted.height,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        skewY: 0,
        opacity: 1,
        foldShade: 0.08,
      },
      {
        key: `book-leaf-${turningPage.pageNumber}`,
        pageNumber: turningPage.pageNumber,
        dataUrl: turningPage.dataUrl,
        x: turningSide * ((fitted.width * turningWidthFactor) / 2 + 2),
        y: -sinA * 8,
        width: fitted.width,
        height: fitted.height,
        rotation: 0,
        scaleX: turningWidthFactor,
        scaleY: 1 + sinA * 0.02,
        skewY: turningSide * sinA * -7,
        opacity: 1,
        foldShade: sinA * 0.32,
      },
    ];

    return {
      cards,
      yarnLines: [],
      activePageNumber: seg.currentPage,
      totalPages,
      clipToItemBounds: false,
    };
  }

  // ==================== SINGLE PAGE MODE WITH ALL 10 CREATIVE FLIP ANIMATIONS ====================
  const currentP = getPageByNumber(doc.pages, seg.currentPage);
  const fitted = fitPageInSlot(currentP, boxW * 0.96, boxH * 0.96);

  if (seg.mode === 'stay' || seg.fromPage === seg.toPage) {
    return {
      cards: [
        {
          key: `stay-${currentP.pageNumber}`,
          pageNumber: currentP.pageNumber,
          dataUrl: currentP.dataUrl,
          x: 0,
          y: 0,
          width: fitted.width,
          height: fitted.height,
          rotation: 0,
          scaleX: 1,
          scaleY: 1,
          skewY: 0,
          opacity: 1,
          foldShade: 0,
        },
      ],
      yarnLines: [],
      activePageNumber: currentP.pageNumber,
      totalPages,
      clipToItemBounds: false,
    };
  }

  const trail = getPageTrail(seg.fromPage, seg.toPage, totalPages, 12);
  const steps = Math.max(1, trail.length - 1);
  const forward = seg.toPage >= seg.fromPage;
  const anim = seg.animation;

  // 1. VERTICAL SCROLL: Glides smoothly through EVERY intermediate page until landing on target!
  if (anim === 'scroll-v') {
    const eased = easeInOutCubic(seg.progress);
    const virtualIdx = eased * steps;
    const spacing = fitted.height * 1.07;
    const cards: RenderedPageCard[] = [];
    trail.forEach((pNum, i) => {
      const offsetSlots = (i - virtualIdx) * (forward ? 1 : -1);
      if (Math.abs(offsetSlots) > 1.8) return;
      const pObj = getPageByNumber(doc.pages, pNum);
      const dist = Math.abs(offsetSlots);
      cards.push({
        key: `sv-${pNum}-${i}`,
        pageNumber: pNum,
        dataUrl: pObj.dataUrl,
        x: 0,
        y: offsetSlots * spacing,
        width: fitted.width,
        height: fitted.height,
        rotation: 0,
        scaleX: 1 - Math.min(0.08, dist * 0.04),
        scaleY: 1 - Math.min(0.08, dist * 0.04),
        skewY: 0,
        opacity: Math.max(0.2, 1 - dist * 0.4),
        foldShade: 0,
      });
    });
    return {
      cards,
      yarnLines: [],
      activePageNumber: trail[Math.round(virtualIdx)] ?? seg.toPage,
      totalPages,
      clipToItemBounds: true,
    };
  }

  // 2. HORIZONTAL SCROLL: Continuous filmstrip scrolling across all intermediate pages!
  if (anim === 'scroll-h') {
    const eased = easeInOutCubic(seg.progress);
    const virtualIdx = eased * steps;
    const spacing = fitted.width * 1.07;
    const cards: RenderedPageCard[] = [];
    trail.forEach((pNum, i) => {
      const offsetSlots = (i - virtualIdx) * (forward ? 1 : -1);
      if (Math.abs(offsetSlots) > 1.8) return;
      const pObj = getPageByNumber(doc.pages, pNum);
      const dist = Math.abs(offsetSlots);
      cards.push({
        key: `sh-${pNum}-${i}`,
        pageNumber: pNum,
        dataUrl: pObj.dataUrl,
        x: offsetSlots * spacing,
        y: 0,
        width: fitted.width,
        height: fitted.height,
        rotation: 0,
        scaleX: 1 - Math.min(0.08, dist * 0.04),
        scaleY: 1 - Math.min(0.08, dist * 0.04),
        skewY: 0,
        opacity: Math.max(0.2, 1 - dist * 0.4),
        foldShade: 0,
      });
    });
    return {
      cards,
      yarnLines: [],
      activePageNumber: trail[Math.round(virtualIdx)] ?? seg.toPage,
      totalPages,
      clipToItemBounds: true,
    };
  }

  // 3. ROULETTE: Rapid slot-machine deceleration spinning through intermediate pages!
  if (anim === 'roulette') {
    const spinCurve = easeOutQuart(seg.progress);
    // Guarantee at least 6 exciting spins even if flipping 1 page!
    const reelPages: number[] =
      trail.length >= 6
        ? trail
        : Array.from({ length: 7 }, (_, i) => {
            if (i === 0) return seg.fromPage;
            if (i === 6) return seg.toPage;
            return ((seg.fromPage + i * 2 - 1) % totalPages) + 1;
          });
    const reelSteps = reelPages.length - 1;
    const pos = spinCurve * reelSteps;
    const baseIdx = Math.min(reelSteps, Math.floor(pos));
    const frac = pos - baseIdx;
    const cards: RenderedPageCard[] = [];
    const curP = getPageByNumber(doc.pages, reelPages[baseIdx]);
    const nextIdx = Math.min(reelSteps, baseIdx + 1);
    const nextP = getPageByNumber(doc.pages, reelPages[nextIdx]);
    const motionScale = 1 - Math.sin(frac * Math.PI) * 0.08;

    cards.push({
      key: `roul-a-${baseIdx}`,
      pageNumber: curP.pageNumber,
      dataUrl: curP.dataUrl,
      x: 0,
      y: -frac * fitted.height * 0.92,
      width: fitted.width,
      height: fitted.height,
      rotation: 0,
      scaleX: motionScale,
      scaleY: Math.max(0.25, 1 - frac * 0.35),
      skewY: 0,
      opacity: 1 - frac * 0.65,
      foldShade: frac * 0.25,
    });
    if (nextIdx !== baseIdx && frac > 0.02) {
      cards.push({
        key: `roul-b-${nextIdx}`,
        pageNumber: nextP.pageNumber,
        dataUrl: nextP.dataUrl,
        x: 0,
        y: (1 - frac) * fitted.height * 0.92,
        width: fitted.width,
        height: fitted.height,
        rotation: 0,
        scaleX: motionScale,
        scaleY: Math.max(0.25, 0.65 + frac * 0.35),
        skewY: 0,
        opacity: 0.35 + frac * 0.65,
        foldShade: (1 - frac) * 0.25,
      });
    }
    return {
      cards,
      yarnLines: [],
      activePageNumber: reelPages[Math.round(pos)] ?? seg.toPage,
      totalPages,
      clipToItemBounds: true,
    };
  }

  // 4. PAGE TURN: Realistic 3D-feel leaf flip stepping through intermediate pages!
  if (anim === 'page-turn') {
    const flipSteps = Math.min(steps, 5);
    const sampledTrail = getPageTrail(seg.fromPage, seg.toPage, totalPages, flipSteps);
    const localFloat = easeInOutCubic(seg.progress) * (sampledTrail.length - 1);
    const stepIdx = Math.min(sampledTrail.length - 2, Math.floor(localFloat));
    const p = localFloat - stepIdx;
    const fromP = getPageByNumber(doc.pages, sampledTrail[stepIdx]);
    const toP = getPageByNumber(doc.pages, sampledTrail[stepIdx + 1]);

    const sinA = Math.sin(p * Math.PI);
    const cosA = Math.cos(p * Math.PI);
    const leafScaleX = Math.max(0.03, Math.abs(cosA));
    const showNextOnLeaf = p >= 0.5;
    const leafPage = showNextOnLeaf ? toP : fromP;
    const dir = forward ? 1 : -1;

    return {
      cards: [
        {
          key: `pt-under-${toP.pageNumber}`,
          pageNumber: toP.pageNumber,
          dataUrl: toP.dataUrl,
          x: 0,
          y: 0,
          width: fitted.width,
          height: fitted.height,
          rotation: 0,
          scaleX: 1,
          scaleY: 1,
          skewY: 0,
          opacity: 1,
          foldShade: (1 - p) * 0.22,
        },
        {
          key: `pt-leaf-${leafPage.pageNumber}`,
          pageNumber: leafPage.pageNumber,
          dataUrl: leafPage.dataUrl,
          x: dir * ((1 - leafScaleX) * -fitted.width * 0.16),
          y: -sinA * 10,
          width: fitted.width,
          height: fitted.height,
          rotation: dir * sinA * -3,
          scaleX: leafScaleX,
          scaleY: 1 + sinA * 0.03,
          skewY: dir * sinA * -9,
          opacity: 1,
          foldShade: sinA * 0.34,
        },
      ],
      yarnLines: [],
      activePageNumber: showNextOnLeaf ? toP.pageNumber : fromP.pageNumber,
      totalPages,
      clipToItemBounds: false,
    };
  }

  // 5. SCATTER: Pages fan/scatter dynamically across the board then lock onto the target page!
  if (anim === 'scatter') {
    const spread = Math.sin(seg.progress * Math.PI); // 0 -> 1 -> 0
    const burstPages = getPageTrail(seg.fromPage, seg.toPage, totalPages, 5);
    const cards: RenderedPageCard[] = [];

    burstPages.forEach((pNum, i) => {
      const pObj = getPageByNumber(doc.pages, pNum);
      const isTarget = i === burstPages.length - 1;
      const isStart = i === 0;
      const angle = ((i + 0.5) / burstPages.length) * Math.PI * 2 + 0.4;
      const radiusX = fitted.width * (0.48 + 0.18 * Math.abs(seededSigned(i * 9 + 1)));
      const radiusY = fitted.height * (0.34 + 0.16 * Math.abs(seededSigned(i * 13 + 2)));
      const rot = seededSigned(i * 19 + pNum) * 26 * spread;

      if (isTarget) {
        const landEase = easeOutBack(Math.max(0, (seg.progress - 0.35) / 0.65));
        cards.push({
          key: `scat-target-${pNum}`,
          pageNumber: pNum,
          dataUrl: pObj.dataUrl,
          x: Math.cos(angle) * radiusX * (1 - landEase) * 0.55,
          y: Math.sin(angle) * radiusY * (1 - landEase) * 0.55,
          width: fitted.width,
          height: fitted.height,
          rotation: rot * (1 - landEase),
          scaleX: 0.72 + 0.28 * landEase,
          scaleY: 0.72 + 0.28 * landEase,
          skewY: 0,
          opacity: Math.min(1, seg.progress * 2.2),
          foldShade: 0,
        });
      } else {
        const fadeOut = isStart
          ? Math.max(0, 1 - seg.progress * 1.45)
          : spread * 0.88;
        if (fadeOut > 0.02) {
          cards.unshift({
            key: `scat-${pNum}-${i}`,
            pageNumber: pNum,
            dataUrl: pObj.dataUrl,
            x: Math.cos(angle) * radiusX * spread,
            y: Math.sin(angle) * radiusY * spread,
            width: fitted.width,
            height: fitted.height,
            rotation: rot,
            scaleX: 0.76,
            scaleY: 0.76,
            skewY: 0,
            opacity: fadeOut,
            foldShade: 0,
          });
        }
      }
    });

    return {
      cards,
      yarnLines: [],
      activePageNumber: seg.progress > 0.5 ? seg.toPage : seg.fromPage,
      totalPages,
      clipToItemBounds: false,
    };
  }

  // 6. DETECTIVE PLOTTING: Pins previous evidence aside, draws red yarn thread & slaps next page down!
  if (anim === 'detective') {
    const fromP = getPageByNumber(doc.pages, seg.fromPage);
    const toP = getPageByNumber(doc.pages, seg.toPage);
    const movePrev = easeInOutCubic(Math.min(1, seg.progress * 1.6));
    const yarnProg = Math.max(0, Math.min(1, (seg.progress - 0.18) / 0.42));
    const slapIn = easeOutBack(Math.max(0, Math.min(1, (seg.progress - 0.42) / 0.58)));

    const prevX = -fitted.width * 0.44 * movePrev;
    const prevY = -fitted.height * 0.24 * movePrev;
    const prevScale = 1 - 0.44 * movePrev;
    const prevPinX = prevX;
    const prevPinY = prevY - (fitted.height * prevScale) * 0.42;

    const nextX = fitted.width * 0.12 * (1 - slapIn);
    const nextY = -fitted.height * 0.18 * (1 - slapIn);
    const nextPinX = nextX;
    const nextPinY = nextY - fitted.height * 0.44;

    const cards: RenderedPageCard[] = [
      {
        key: `det-from-${fromP.pageNumber}`,
        pageNumber: fromP.pageNumber,
        dataUrl: fromP.dataUrl,
        x: prevX,
        y: prevY,
        width: fitted.width,
        height: fitted.height,
        rotation: -11 * movePrev,
        scaleX: prevScale,
        scaleY: prevScale,
        skewY: 0,
        opacity: Math.max(0.45, 1 - Math.max(0, seg.progress - 0.78) * 2.5),
        foldShade: 0,
        pinColor: '#E8491D',
      },
    ];

    if (seg.progress > 0.35) {
      cards.push({
        key: `det-to-${toP.pageNumber}`,
        pageNumber: toP.pageNumber,
        dataUrl: toP.dataUrl,
        x: nextX,
        y: nextY,
        width: fitted.width,
        height: fitted.height,
        rotation: 9 * (1 - slapIn),
        scaleX: 1.18 - 0.18 * slapIn,
        scaleY: 1.18 - 0.18 * slapIn,
        skewY: 0,
        opacity: Math.min(1, (seg.progress - 0.35) * 4),
        foldShade: 0,
        pinColor: '#E8491D',
      });
    }

    return {
      cards,
      yarnLines:
        yarnProg > 0.01
          ? [{ x1: prevPinX, y1: prevPinY, x2: nextPinX, y2: nextPinY, progress: yarnProg }]
          : [],
      activePageNumber: seg.progress > 0.55 ? seg.toPage : seg.fromPage,
      totalPages,
      clipToItemBounds: false,
    };
  }

  // 7. CARD DECK SHUFFLE: Top sheet flicks off to the side revealing target sheet beneath!
  if (anim === 'card-stack') {
    const deckTrail = getPageTrail(seg.fromPage, seg.toPage, totalPages, 4);
    const localFloat = easeInOutCubic(seg.progress) * (deckTrail.length - 1);
    const idx = Math.min(deckTrail.length - 2, Math.floor(localFloat));
    const p = localFloat - idx;
    const fromP = getPageByNumber(doc.pages, deckTrail[idx]);
    const toP = getPageByNumber(doc.pages, deckTrail[idx + 1]);
    const dir = forward ? 1 : -1;
    const arcX = Math.sin(p * Math.PI) * fitted.width * 0.72 * dir;
    const arcRot = Math.sin(p * Math.PI) * 14 * dir;

    const topCard: RenderedPageCard = {
      key: `deck-from-${fromP.pageNumber}`,
      pageNumber: fromP.pageNumber,
      dataUrl: fromP.dataUrl,
      x: arcX,
      y: -Math.sin(p * Math.PI) * 18,
      width: fitted.width,
      height: fitted.height,
      rotation: arcRot,
      scaleX: 1 - p * 0.08,
      scaleY: 1 - p * 0.08,
      skewY: 0,
      opacity: p < 0.85 ? 1 : (1 - p) / 0.15,
      foldShade: 0,
    };
    const nextCard: RenderedPageCard = {
      key: `deck-to-${toP.pageNumber}`,
      pageNumber: toP.pageNumber,
      dataUrl: toP.dataUrl,
      x: 0,
      y: (1 - p) * 10,
      width: fitted.width,
      height: fitted.height,
      rotation: (1 - p) * -2 * dir,
      scaleX: 0.94 + 0.06 * p,
      scaleY: 0.94 + 0.06 * p,
      skewY: 0,
      opacity: 1,
      foldShade: 0,
    };

    return {
      cards: p < 0.5 ? [nextCard, topCard] : [topCard, nextCard],
      yarnLines: [],
      activePageNumber: p < 0.5 ? fromP.pageNumber : toP.pageNumber,
      totalPages,
      clipToItemBounds: false,
    };
  }

  // 8. FAN SPREAD: Pages fan out like a hand of cards, then fold onto target!
  if (anim === 'fan-spread') {
    const fanTrail = getPageTrail(seg.fromPage, seg.toPage, totalPages, 5);
    const open = Math.sin(seg.progress * Math.PI);
    const activeIdx = Math.round(easeInOutCubic(seg.progress) * (fanTrail.length - 1));
    const cards: RenderedPageCard[] = fanTrail.map((pNum, i) => {
      const pObj = getPageByNumber(doc.pages, pNum);
      const mid = (fanTrail.length - 1) / 2;
      const rel = i - mid;
      const isWinner = i === fanTrail.length - 1;
      const lift = i === activeIdx ? -18 * open : 0;
      return {
        key: `fan-${pNum}-${i}`,
        pageNumber: pNum,
        dataUrl: pObj.dataUrl,
        x: rel * fitted.width * 0.24 * open,
        y: Math.abs(rel) * 10 * open + lift,
        width: fitted.width,
        height: fitted.height,
        rotation: rel * 13 * open,
        scaleX: isWinner ? 0.92 + 0.08 * seg.progress : 0.88,
        scaleY: isWinner ? 0.92 + 0.08 * seg.progress : 0.88,
        skewY: 0,
        opacity: isWinner ? 1 : Math.max(0, open * 0.95),
        foldShade: 0,
      };
    });
    return {
      cards,
      yarnLines: [],
      activePageNumber: fanTrail[activeIdx] ?? seg.toPage,
      totalPages,
      clipToItemBounds: false,
    };
  }

  // 9. ZOOM DIVE: Dramatic punch-zoom into next page!
  if (anim === 'zoom-dive') {
    const p = easeInOutCubic(seg.progress);
    const fromP = getPageByNumber(doc.pages, seg.fromPage);
    const toP = getPageByNumber(doc.pages, seg.toPage);
    return {
      cards: [
        {
          key: `zd-from-${fromP.pageNumber}`,
          pageNumber: fromP.pageNumber,
          dataUrl: fromP.dataUrl,
          x: 0,
          y: 0,
          width: fitted.width,
          height: fitted.height,
          rotation: 0,
          scaleX: 1 + p * 0.45,
          scaleY: 1 + p * 0.45,
          skewY: 0,
          opacity: Math.max(0, 1 - p * 1.4),
          foldShade: 0,
        },
        {
          key: `zd-to-${toP.pageNumber}`,
          pageNumber: toP.pageNumber,
          dataUrl: toP.dataUrl,
          x: 0,
          y: 0,
          width: fitted.width,
          height: fitted.height,
          rotation: 0,
          scaleX: 0.72 + p * 0.28,
          scaleY: 0.72 + p * 0.28,
          skewY: 0,
          opacity: Math.min(1, p * 1.5),
          foldShade: 0,
        },
      ],
      yarnLines: [],
      activePageNumber: p < 0.5 ? fromP.pageNumber : toP.pageNumber,
      totalPages,
      clipToItemBounds: true,
    };
  }

  // 10. SLIDE DECK (default fallback)
  const p = easeInOutCubic(seg.progress);
  const fromP = getPageByNumber(doc.pages, seg.fromPage);
  const toP = getPageByNumber(doc.pages, seg.toPage);
  const dir = forward ? 1 : -1;
  return {
    cards: [
      {
        key: `sd-from-${fromP.pageNumber}`,
        pageNumber: fromP.pageNumber,
        dataUrl: fromP.dataUrl,
        x: -dir * p * fitted.width * 1.05,
        y: 0,
        width: fitted.width,
        height: fitted.height,
        rotation: 0,
        scaleX: 1 - p * 0.06,
        scaleY: 1 - p * 0.06,
        skewY: 0,
        opacity: 1 - p * 0.35,
        foldShade: 0,
      },
      {
        key: `sd-to-${toP.pageNumber}`,
        pageNumber: toP.pageNumber,
        dataUrl: toP.dataUrl,
        x: dir * (1 - p) * fitted.width * 1.05,
        y: 0,
        width: fitted.width,
        height: fitted.height,
        rotation: 0,
        scaleX: 0.94 + p * 0.06,
        scaleY: 0.94 + p * 0.06,
        skewY: 0,
        opacity: 0.65 + p * 0.35,
        foldShade: 0,
      },
    ],
    yarnLines: [],
    activePageNumber: p < 0.5 ? fromP.pageNumber : toP.pageNumber,
    totalPages,
    clipToItemBounds: true,
  };
}

// ==================== REAL DOCUMENT IMPORTERS (PDF, DOCX, TXT/MD, MULTI-IMAGE, SAMPLE) ====================

function renderTextBlocksToPages(
  title: string,
  paragraphs: string[],
  maxPages = 30
): DocumentPage[] {
  const pageW = 720;
  const pageH = 960;
  const padX = 58;
  const padTop = 76;
  const padBottom = 72;
  const contentW = pageW - padX * 2;

  const pages: DocumentPage[] = [];
  let pageNum = 1;

  const createCanvas = () => {
    const c = document.createElement('canvas');
    c.width = pageW;
    c.height = pageH;
    const ctx = c.getContext('2d')!;
    // Crisp editorial warm-white paper sheet
    ctx.fillStyle = '#FCFBF8';
    ctx.fillRect(0, 0, pageW, pageH);
    ctx.strokeStyle = 'rgba(20,20,18,0.08)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, pageW - 2, pageH - 2);
    // Subtle header line
    ctx.fillStyle = '#8A867C';
    ctx.font = '600 12px "JetBrains Mono", monospace';
    ctx.fillText(title.toUpperCase().slice(0, 44), padX, 40);
    ctx.strokeStyle = 'rgba(20,20,18,0.1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padX, 50);
    ctx.lineTo(pageW - padX, 50);
    ctx.stroke();
    return { c, ctx };
  };

  let cur = createCanvas();
  let y = padTop;

  const finalizePage = () => {
    cur.ctx.fillStyle = '#8A867C';
    cur.ctx.font = '600 12px "JetBrains Mono", monospace';
    cur.ctx.textAlign = 'right';
    cur.ctx.fillText(`PAGE ${pageNum}`, pageW - padX, pageH - 32);
    cur.ctx.textAlign = 'left';
    pages.push({
      pageNumber: pageNum,
      dataUrl: cur.c.toDataURL('image/jpeg', 0.9),
      width: pageW,
      height: pageH,
    });
    pageNum++;
  };

  for (const rawPara of paragraphs) {
    if (pages.length >= maxPages) break;
    const para = rawPara.trim();
    if (!para) {
      y += 14;
      continue;
    }

    const isHeading = para.startsWith('#') || (para.length < 56 && para === para.toUpperCase() && /[A-Z]/.test(para));
    const clean = para.replace(/^#+\s*/, '');
    cur.ctx.font = isHeading
      ? '800 26px "Plus Jakarta Sans", system-ui, sans-serif'
      : '500 17px "Plus Jakarta Sans", system-ui, sans-serif';
    cur.ctx.fillStyle = isHeading ? '#141412' : '#2E2D29';
    const lineH = isHeading ? 34 : 26;

    const words = clean.split(/\s+/);
    let line = '';
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (cur.ctx.measureText(test).width > contentW && line) {
        if (y + lineH > pageH - padBottom) {
          finalizePage();
          if (pages.length >= maxPages) break;
          cur = createCanvas();
          y = padTop;
          cur.ctx.font = isHeading
            ? '800 26px "Plus Jakarta Sans", system-ui, sans-serif'
            : '500 17px "Plus Jakarta Sans", system-ui, sans-serif';
          cur.ctx.fillStyle = isHeading ? '#141412' : '#2E2D29';
        }
        cur.ctx.fillText(line, padX, y);
        y += lineH;
        line = word;
      } else {
        line = test;
      }
    }

    if (line && pages.length < maxPages) {
      if (y + lineH > pageH - padBottom) {
        finalizePage();
        if (pages.length >= maxPages) break;
        cur = createCanvas();
        y = padTop;
        cur.ctx.font = isHeading
          ? '800 26px "Plus Jakarta Sans", system-ui, sans-serif'
          : '500 17px "Plus Jakarta Sans", system-ui, sans-serif';
        cur.ctx.fillStyle = isHeading ? '#141412' : '#2E2D29';
      }
      cur.ctx.fillText(line, padX, y);
      y += lineH + (isHeading ? 12 : 10);
    }
  }

  if (pages.length < maxPages) {
    finalizePage();
  }

  return pages;
}

/** Import a real PDF file using pdfjs-dist into crisp page images */
export async function importPdfDocument(
  file: File,
  onProgress?: (cur: number, total: number) => void,
  maxPages = 32
): Promise<BoardDocumentData> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjs.getDocument({ data: buffer });
  const pdf = await loadingTask.promise;
  const count = Math.min(pdf.numPages, maxPages);
  const pages: DocumentPage[] = [];

  for (let i = 1; i <= count; i++) {
    const page = await pdf.getPage(i);
    const baseVp = page.getViewport({ scale: 1 });
    const targetMax = 960;
    const scale = Math.min(2.2, targetMax / Math.max(baseVp.width, baseVp.height));
    const vp = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(vp.width);
    canvas.height = Math.round(vp.height);
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
    pages.push({
      pageNumber: i,
      dataUrl: canvas.toDataURL('image/jpeg', 0.88),
      width: canvas.width,
      height: canvas.height,
    });
    onProgress?.(i, count);
  }

  return buildDefaultDocumentData(file.name, 'pdf', pages);
}

/** Import a Word .docx file by extracting its XML paragraphs cleanly with JSZip */
export async function importDocxDocument(file: File): Promise<BoardDocumentData> {
  const JSZip = (await import('jszip')).default;
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const xmlText = await zip.file('word/document.xml')?.async('text');
  if (!xmlText) throw new Error('Invalid .docx file');

  const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
  const pNodes = Array.from(doc.getElementsByTagName('w:p'));
  const paragraphs: string[] = [];
  for (const p of pNodes) {
    const tNodes = Array.from(p.getElementsByTagName('w:t'));
    const txt = tNodes.map((n) => n.textContent || '').join('').trim();
    if (txt) paragraphs.push(txt);
  }

  const pages = renderTextBlocksToPages(
    file.name.replace(/\.docx$/i, ''),
    paragraphs.length > 0 ? paragraphs : ['Empty Word Document']
  );
  return buildDefaultDocumentData(file.name, 'docx', pages);
}

/** Import plain text / Markdown / CSV / JSON documents as paginated sheets */
export async function importTextDocument(file: File): Promise<BoardDocumentData> {
  const raw = await file.text();
  const paragraphs = raw.split(/\r?\n/);
  const pages = renderTextBlocksToPages(
    file.name.replace(/\.[^/.]+$/, ''),
    paragraphs.length > 0 ? paragraphs : ['Empty Document']
  );
  return buildDefaultDocumentData(file.name, 'text', pages);
}

/** Import multiple selected images as a single multi-page Document deck */
export async function importImagesAsDocument(files: File[]): Promise<BoardDocumentData> {
  const pages: DocumentPage[] = [];
  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = () => reject(new Error('Read error'));
      r.readAsDataURL(f);
    });
    const dims = await new Promise<{ w: number; h: number }>((resolve) => {
      const im = new Image();
      im.onload = () => resolve({ w: im.naturalWidth || 720, h: im.naturalHeight || 960 });
      im.onerror = () => resolve({ w: 720, h: 960 });
      im.src = dataUrl;
    });
    pages.push({
      pageNumber: i + 1,
      dataUrl,
      width: dims.w,
      height: dims.h,
      label: f.name,
    });
  }
  return buildDefaultDocumentData(
    files.length === 1 ? files[0].name : `${files[0].name.replace(/\.[^/.]+$/, '')} (${files.length} pages)`,
    'images',
    pages
  );
}

/** Generate a handsome 10-page illustrated sample briefing so users can test every animation immediately */
export function createSampleDocumentData(): BoardDocumentData {
  const pageW = 680;
  const pageH = 880;
  const topics = [
    { tag: 'COVER', title: 'Field Dossier 2026', accent: '#E8491D', stat: '10 PAGES' },
    { tag: '01 · CONTEXT', title: 'Why Visual Stories Win', accent: '#0F62FE', stat: '+3.4×' },
    { tag: '02 · ARCHITECTURE', title: 'Data Pipeline Overview', accent: '#0D7A5F', stat: '12ms' },
    { tag: '03 · EVIDENCE', title: 'Benchmarks & Signals', accent: '#C27803', stat: '99.4%' },
    { tag: '04 · CASE STUDY', title: 'Global Rollout Map', accent: '#BE123C', stat: '42 CITIES' },
    { tag: '05 · ECONOMICS', title: 'Unit Cost Breakdown', accent: '#0E7490', stat: '-62%' },
    { tag: '06 · TIMELINE', title: 'Quarter-by-Quarter Plan', accent: '#E8491D', stat: 'Q1–Q4' },
    { tag: '07 · RISKS', title: 'Failure Modes & Mitigations', accent: '#181816', stat: '3 KEYS' },
    { tag: '08 · PLAYBOOK', title: 'Creator Production Checklist', accent: '#0D7A5F', stat: '120 FPS' },
    { tag: '09 · SUMMARY', title: 'Final Verdict & Next Steps', accent: '#0F62FE', stat: 'SHIP IT' },
  ];

  const pages: DocumentPage[] = topics.map((t, idx) => {
    const c = document.createElement('canvas');
    c.width = pageW;
    c.height = pageH;
    const ctx = c.getContext('2d')!;

    ctx.fillStyle = '#FDFBF7';
    ctx.fillRect(0, 0, pageW, pageH);
    ctx.strokeStyle = 'rgba(20,20,18,0.12)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, pageW - 2, pageH - 2);

    // Top accent strip
    ctx.fillStyle = t.accent;
    ctx.fillRect(48, 48, 72, 6);

    ctx.fillStyle = '#737067';
    ctx.font = '700 14px "JetBrains Mono", monospace';
    ctx.fillText(t.tag, 48, 86);

    ctx.fillStyle = '#141412';
    ctx.font = '800 38px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(t.title, 48, 140);

    // Highlight stat card
    ctx.fillStyle = `${t.accent}15`;
    ctx.fillRect(48, 178, pageW - 96, 150);
    ctx.strokeStyle = `${t.accent}44`;
    ctx.strokeRect(48, 178, pageW - 96, 150);

    ctx.fillStyle = t.accent;
    ctx.font = '800 56px "JetBrains Mono", monospace';
    ctx.fillText(t.stat, 78, 270);

    // Crisp schematic bar chart / editorial lines
    for (let b = 0; b < 5; b++) {
      const barH = 38 + ((idx * 23 + b * 41) % 90);
      ctx.fillStyle = b === 3 ? t.accent : '#DCD8CE';
      ctx.fillRect(48 + b * 116, 490 - barH, 82, barH);
    }

    // Editorial body copy lines
    ctx.fillStyle = '#36342F';
    ctx.font = '500 18px "Plus Jakarta Sans", system-ui, sans-serif';
    const bullets = [
      `• Section ${idx + 1}.1 — Verified operational telemetry and key findings.`,
      `• Section ${idx + 1}.2 — Cross-ratio layout consistency for wide & vertical screens.`,
      `• Section ${idx + 1}.3 — Recommended next action with measurable KPI target.`,
    ];
    bullets.forEach((line, li) => {
      ctx.fillText(line, 48, 560 + li * 42);
    });

    // Subtle ruled lines
    ctx.fillStyle = '#E5E1D8';
    for (let r = 0; r < 4; r++) {
      ctx.fillRect(48, 700 + r * 24, pageW - 96 - (r === 3 ? 180 : 0), 8);
    }

    // Footer page number
    ctx.fillStyle = '#737067';
    ctx.font = '700 14px "JetBrains Mono", monospace';
    ctx.fillText(`DOSSIER · PAGE ${idx + 1} / ${topics.length}`, 48, pageH - 36);

    return {
      pageNumber: idx + 1,
      dataUrl: c.toDataURL('image/jpeg', 0.9),
      width: pageW,
      height: pageH,
    };
  });

  return buildDefaultDocumentData('Field-Dossier-2026.pdf', 'sample', pages);
}

function buildDefaultDocumentData(
  fileName: string,
  fileType: BoardDocumentData['fileType'],
  pages: DocumentPage[]
): BoardDocumentData {
  const total = pages.length;
  const stops: DocumentStop[] =
    total >= 4
      ? [
          {
            id: `stop-1-${Date.now()}`,
            page: 1,
            stayDuration: 2.5,
            transitionMode: 'flip',
            transitionDuration: 1.8,
          },
          {
            id: `stop-2-${Date.now()}`,
            page: Math.min(total, Math.max(2, Math.round(total * 0.6))),
            stayDuration: 2.5,
            transitionMode: 'flip',
            transitionDuration: 1.5,
          },
          {
            id: `stop-3-${Date.now()}`,
            page: total,
            stayDuration: 3.0,
            transitionMode: 'jump',
            transitionDuration: 1.0,
          },
        ]
      : total >= 2
        ? [
            {
              id: `stop-1-${Date.now()}`,
              page: 1,
              stayDuration: 3,
              transitionMode: 'flip',
              transitionDuration: 1.2,
            },
            {
              id: `stop-2-${Date.now()}`,
              page: 2,
              stayDuration: 4,
              transitionMode: 'jump',
              transitionDuration: 1,
            },
          ]
        : [
            {
              id: `stop-1-${Date.now()}`,
              page: 1,
              stayDuration: 6,
              transitionMode: 'jump',
              transitionDuration: 1,
            },
          ];

  return {
    fileName,
    fileType,
    pages,
    layout: 'single',
    defaultAnimation: 'page-turn',
    selectedPages: pages.slice(0, Math.min(4, total)).map((p) => p.pageNumber),
    stops,
    showPageBadge: true,
    paperShadow: true,
  };
}

/** Create a BoardItem for an imported multi-page Document */
export function createDocumentBoardItem(opts: {
  doc: BoardDocumentData;
  x: number;
  y: number;
  startTime: number;
  boardDuration: number;
  zIndex: number;
  strokeColor: string;
}): BoardItem {
  const first = opts.doc.pages[0];
  const aspect = first ? first.width / Math.max(1, first.height) : 0.75;
  const height = 400;
  const width = Math.round(Math.max(240, Math.min(540, height * aspect)));
  const cleanName = opts.doc.fileName.replace(/\.[^/.]+$/, '').slice(0, 26) || 'Document';

  return {
    id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    kind: 'document',
    sourceTag: 'upload-doc',
    viewBox: { x: 0, y: 0, width, height },
    paths: [],
    documentData: opts.doc,
    borderRadius: 10,
    x: Math.round(opts.x - width / 2),
    y: Math.round(opts.y - height / 2),
    width,
    height,
    rotation: 0,
    flipX: false,
    flipY: false,
    opacity: 1,
    zIndex: opts.zIndex,
    locked: false,
    visible: true,
    trackColor: pickTrackColor(opts.zIndex),
    startTime: opts.startTime,
    drawDuration: 0.9,
    endTime: opts.boardDuration,
    exitDuration: 0.45,
    entranceStyle: 'pop',
    exitStyle: 'none',
    easing: 'smooth',
    penTip: 'none',
    strokeColor: opts.strokeColor,
    fillColor: opts.strokeColor,
    strokeWidth: 2,
    lineJoin: 'round',
    sketchJitter: false,
    ghostGuide: false,
    sequential: false,
  };
}

