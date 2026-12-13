import {
  BOARD_DIMENSIONS,
  BoardBackground,
  BoardEasing,
  BoardItem,
  BoardProject,
  BoardVectorPath,
  CameraKeyframe,
  EvaluatedCameraState,
  getBoardWorldSize,
  PremadeBoardAsset,
} from '@/types/board';
import { analyzeSvgString } from './svgAnalyzer';
import { PREMADE_BOARD_ASSETS } from './boardAssets';

const TRACK_COLORS = [
  '#E8491D',
  '#0F62FE',
  '#0D7A5F',
  '#C27803',
  '#BE123C',
  '#0E7490',
  '#4F46E5',
];

export const BOARD_BG_STYLES: Record<
  BoardBackground,
  { label: string; fill: string; ink: string; dot?: string; grid?: string }
> = {
  paper: {
    label: 'Paper',
    fill: '#F7F4EC',
    ink: '#181816',
    dot: 'rgba(24, 24, 22, 0.08)',
  },
  whiteboard: {
    label: 'Whiteboard',
    fill: '#FFFFFF',
    ink: '#141414',
  },
  chalkboard: {
    label: 'Chalkboard',
    fill: '#1B2A24',
    ink: '#F2EFE6',
    dot: 'rgba(242, 239, 230, 0.06)',
  },
  carbon: {
    label: 'Dark Studio',
    fill: '#101114',
    ink: '#F4F1EA',
    dot: 'rgba(244, 241, 234, 0.07)',
  },
  blueprint: {
    label: 'Blueprint',
    fill: '#0B2447',
    ink: '#E2EFFF',
    grid: 'rgba(147, 197, 253, 0.14)',
  },
  dotgrid: {
    label: 'Dot Grid',
    fill: '#EFECE4',
    ink: '#181816',
    dot: 'rgba(24, 24, 22, 0.16)',
  },
};

export function pickTrackColor(index: number): string {
  return TRACK_COLORS[index % TRACK_COLORS.length];
}

export function applyBoardEasing(t: number, easing: BoardEasing): number {
  const c = Math.max(0, Math.min(1, t));
  switch (easing) {
    case 'linear':
      return c;
    case 'snappy':
      return 1 - Math.pow(1 - c, 3);
    case 'elastic': {
      if (c === 0 || c === 1) return c;
      const c4 = (2 * Math.PI) / 3;
      return Math.pow(2, -9 * c) * Math.sin((c * 10 - 0.75) * c4) + 1;
    }
    case 'smooth':
    default:
      return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
  }
}

export interface EvaluatedItemState {
  visible: boolean;
  /** 0..1 progress of the drawing/reveal animation */
  drawProgress: number;
  /** Combined opacity 0..1 */
  opacity: number;
  /** Extra scale multiplier (for pop / pop-out) */
  scale: number;
  /** Extra X/Y translation in board px (for slide entrances) */
  offsetX: number;
  offsetY: number;
  /** Optional micro rotation jitter in degrees for hand-drawn boiling look */
  jitterDeg: number;
  jitterX: number;
  jitterY: number;
}

/** Deterministic evaluation of the Cinema Camera at timestamp t (seconds) */
export function evaluateCameraAt(
  project: BoardProject,
  t: number
): EvaluatedCameraState {
  const { baseWidth, baseHeight, worldWidth, worldHeight } = getBoardWorldSize(project);
  const overviewZoom = 1 / Math.max(1, project.boardScale || 1);
  const defaultState: EvaluatedCameraState = {
    x: worldWidth / 2,
    y: worldHeight / 2,
    zoom: overviewZoom,
    rotation: 0,
  };

  if (!project.cameraEnabled) {
    return defaultState;
  }

  // Auto-Director mode: dynamically generates smooth shots following the active drawing item!
  if (project.autoFollowCamera && project.items.length > 0) {
    const visibleItems = [...project.items]
      .filter((i) => i.visible)
      .sort((a, b) => a.startTime - b.startTime);
    if (visibleItems.length === 0) return defaultState;

    const autoKeys: CameraKeyframe[] = visibleItems.map((it, idx) => {
      const targetZoom = Math.min(
        2.6,
        Math.max(
          overviewZoom,
          Math.min(
            (baseWidth * 0.52) / Math.max(120, it.width),
            (baseHeight * 0.52) / Math.max(120, it.height)
          )
        )
      );
      return {
        id: `auto-${idx}`,
        time: it.startTime,
        x: it.x + it.width / 2,
        y: it.y + it.height / 2,
        zoom: Math.round(targetZoom * 100) / 100,
        rotation: 0,
        easing: 'smooth',
      };
    });
    // End with a grand pull-out overview shot
    autoKeys.push({
      id: 'auto-end',
      time: Math.max(project.duration - 1.2, autoKeys[autoKeys.length - 1].time + 1.2),
      x: worldWidth / 2,
      y: worldHeight / 2,
      zoom: overviewZoom,
      rotation: 0,
      easing: 'smooth',
    });
    return interpolateCameraKeyframes(autoKeys, t, defaultState);
  }

  if (!project.cameraKeyframes || project.cameraKeyframes.length === 0) {
    return defaultState;
  }

  return interpolateCameraKeyframes(project.cameraKeyframes, t, defaultState);
}

function interpolateCameraKeyframes(
  keyframes: CameraKeyframe[],
  t: number,
  fallback: EvaluatedCameraState
): EvaluatedCameraState {
  const sorted = [...keyframes].sort((a, b) => a.time - b.time);
  if (sorted.length === 0) return fallback;
  if (t <= sorted[0].time) {
    return {
      x: sorted[0].x,
      y: sorted[0].y,
      zoom: sorted[0].zoom,
      rotation: sorted[0].rotation,
    };
  }
  const last = sorted[sorted.length - 1];
  if (t >= last.time) {
    return { x: last.x, y: last.y, zoom: last.zoom, rotation: last.rotation };
  }

  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (t >= a.time && t <= b.time) {
      if (a.hold) {
        return { x: a.x, y: a.y, zoom: a.zoom, rotation: a.rotation };
      }
      const span = Math.max(0.001, b.time - a.time);
      const raw = (t - a.time) / span;
      const e = applyBoardEasing(raw, b.easing || 'smooth');
      return {
        x: a.x + (b.x - a.x) * e,
        y: a.y + (b.y - a.y) * e,
        zoom: a.zoom + (b.zoom - a.zoom) * e,
        rotation: a.rotation + (b.rotation - a.rotation) * e,
      };
    }
  }
  return fallback;
}

/** Compute an ideal Camera shot framing one or more BoardItems with breathing room */
export function computeFocusCameraForItems(
  project: BoardProject,
  items: BoardItem[]
): EvaluatedCameraState {
  const { baseWidth, baseHeight, worldWidth, worldHeight } = getBoardWorldSize(project);
  if (items.length === 0) {
    return {
      x: worldWidth / 2,
      y: worldHeight / 2,
      zoom: 1 / Math.max(1, project.boardScale || 1),
      rotation: 0,
    };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const it of items) {
    minX = Math.min(minX, it.x);
    minY = Math.min(minY, it.y);
    maxX = Math.max(maxX, it.x + it.width);
    maxY = Math.max(maxY, it.y + it.height);
  }
  const boxW = Math.max(80, maxX - minX);
  const boxH = Math.max(80, maxY - minY);
  const zoom = Math.max(
    0.35,
    Math.min(5.0, Math.min((baseWidth * 0.72) / boxW, (baseHeight * 0.72) / boxH))
  );
  return {
    x: Math.round((minX + maxX) / 2),
    y: Math.round((minY + maxY) / 2),
    zoom: Math.round(zoom * 100) / 100,
    rotation: 0,
  };
}

/** Deterministic evaluation of any BoardItem at timestamp t (in seconds) */
export function evaluateBoardItemAt(item: BoardItem, t: number): EvaluatedItemState {
  if (!item.visible || t < item.startTime || t > item.endTime) {
    return {
      visible: false,
      drawProgress: 0,
      opacity: 0,
      scale: 1,
      offsetX: 0,
      offsetY: 0,
      jitterDeg: 0,
      jitterX: 0,
      jitterY: 0,
    };
  }

  const localIn = Math.max(0, t - item.startTime);
  const inDur = Math.max(0.08, item.drawDuration);
  const rawIn = Math.min(1, localIn / inDur);
  const easedIn = applyBoardEasing(rawIn, item.easing);

  const timeLeft = Math.max(0, item.endTime - t);
  const outDur = Math.max(0.08, item.exitDuration);
  const isExiting = item.exitStyle !== 'none' && timeLeft < outDur;
  const outProg = isExiting ? Math.max(0, Math.min(1, timeLeft / outDur)) : 1;

  let drawProgress = 1;
  let opacity = item.opacity;
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  // Entrance
  switch (item.entranceStyle) {
    case 'draw':
    case 'hand-sketch':
    case 'draw-fill':
    case 'dash-chase':
      drawProgress = easedIn;
      break;
    case 'pop':
      drawProgress = 1;
      scale = 0.25 + 0.75 * applyBoardEasing(rawIn, 'elastic');
      opacity = item.opacity * Math.min(1, rawIn * 3);
      break;
    case 'fade':
      drawProgress = 1;
      opacity = item.opacity * easedIn;
      break;
    case 'slide-up':
      drawProgress = 1;
      offsetY = (1 - easedIn) * 64;
      opacity = item.opacity * Math.min(1, rawIn * 2.2);
      break;
    case 'slide-left':
      drawProgress = 1;
      offsetX = (1 - easedIn) * 180;
      opacity = item.opacity * Math.min(1, rawIn * 2.4);
      break;
    case 'slide-right':
      drawProgress = 1;
      offsetX = -(1 - easedIn) * 180;
      opacity = item.opacity * Math.min(1, rawIn * 2.4);
      break;
    case 'wipe-right':
      drawProgress = easedIn;
      break;
    case 'typewriter':
      drawProgress = rawIn;
      break;
  }

  // Exit
  if (isExiting) {
    if (item.exitStyle === 'fade') {
      opacity *= outProg;
    } else if (item.exitStyle === 'undraw') {
      drawProgress = Math.min(drawProgress, outProg);
    } else if (item.exitStyle === 'pop-out') {
      scale *= 0.35 + 0.65 * outProg;
      opacity *= outProg;
    }
  }

  let jitterDeg = 0;
  let jitterX = 0;
  let jitterY = 0;
  if (item.sketchJitter) {
    const step = Math.floor(t * 8);
    const seed = item.id.charCodeAt(item.id.length - 1) + step * 31;
    jitterDeg = ((seed % 7) - 3) * 0.22;
    jitterX = (((seed * 3) % 5) - 2) * 0.55;
    jitterY = (((seed * 7) % 5) - 2) * 0.55;
  }

  return {
    visible: true,
    drawProgress,
    opacity,
    scale,
    offsetX,
    offsetY,
    jitterDeg,
    jitterX,
    jitterY,
  };
}

/** Compute per-path draw progress (0..1) given item drawProgress and sequential toggle */
export function getPathProgress(
  pathIndex: number,
  totalPaths: number,
  itemProgress: number,
  sequential: boolean
): number {
  if (!sequential || totalPaths <= 1) return itemProgress;
  // Smooth staggered overlap across paths so the drawing flows naturally from path 1 -> N
  const overlap = 0.35;
  const slice = 1 / (totalPaths - (totalPaths - 1) * overlap);
  const start = pathIndex * slice * (1 - overlap);
  return Math.max(0, Math.min(1, (itemProgress - start) / slice));
}

/** Parse any SVG string into a ready-to-drop BoardItem */
export function createSvgBoardItem(
  svgString: string,
  opts: {
    name: string;
    sourceTag: BoardItem['sourceTag'];
    x: number;
    y: number;
    width: number;
    height: number;
    startTime: number;
    boardDuration: number;
    zIndex: number;
    strokeColor: string;
    entranceStyle?: BoardItem['entranceStyle'];
    rawImageUrl?: string;
  }
): BoardItem {
  const analyzed = analyzeSvgString(svgString, {
    name: opts.name,
    sourceType: opts.sourceTag === 'upload-image' ? 'raster' : 'svg',
    noiseSensitivity: opts.sourceTag === 'upload-image' ? 12 : 0,
  });

  const paths: BoardVectorPath[] = analyzed.paths
    .filter((p) => p.included)
    .map((p) => ({
      d: p.d,
      length: p.length,
      transform: p.transform,
    }));

  // Preserve natural aspect ratio from SVG viewBox
  const aspect = analyzed.viewBox.width / Math.max(1, analyzed.viewBox.height);
  let width = opts.width;
  let height = opts.height;
  if (aspect > 1) {
    height = Math.round(width / aspect);
  } else {
    width = Math.round(height * aspect);
  }

  return {
    id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: opts.name,
    kind: 'svg',
    sourceTag: opts.sourceTag,
    viewBox: analyzed.viewBox,
    paths,
    x: Math.round(opts.x - width / 2),
    y: Math.round(opts.y - height / 2),
    width: Math.max(48, width),
    height: Math.max(48, height),
    rotation: 0,
    flipX: false,
    flipY: false,
    opacity: 1,
    zIndex: opts.zIndex,
    locked: false,
    visible: true,
    trackColor: pickTrackColor(opts.zIndex),
    startTime: opts.startTime,
    drawDuration: opts.sourceTag === 'upload-image' ? 2.2 : 1.5,
    endTime: opts.boardDuration,
    exitDuration: 0.5,
    entranceStyle: opts.entranceStyle ?? 'hand-sketch',
    exitStyle: 'none',
    easing: 'smooth',
    penTip: opts.entranceStyle === 'hand-sketch' ? 'stylus' : 'dot',
    strokeColor: opts.strokeColor,
    fillColor: opts.strokeColor,
    strokeWidth: opts.sourceTag === 'upload-image' ? 2.2 : 3.4,
    lineJoin: 'round',
    sketchJitter: opts.entranceStyle === 'hand-sketch',
    ghostGuide: false,
    sequential: true,
    rawImageUrl: opts.rawImageUrl,
  };
}

export function createImageBoardItem(opts: {
  name: string;
  imageUrl: string;
  naturalWidth: number;
  naturalHeight: number;
  x: number;
  y: number;
  startTime: number;
  boardDuration: number;
  zIndex: number;
  strokeColor: string;
}): BoardItem {
  const maxW = 360;
  const maxH = 280;
  const scale = Math.min(maxW / Math.max(1, opts.naturalWidth), maxH / Math.max(1, opts.naturalHeight));
  const width = Math.max(72, Math.round(opts.naturalWidth * scale));
  const height = Math.max(72, Math.round(opts.naturalHeight * scale));

  return {
    id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: opts.name,
    kind: 'image',
    sourceTag: 'upload-image',
    viewBox: { x: 0, y: 0, width, height },
    paths: [],
    imageUrl: opts.imageUrl,
    rawImageUrl: opts.imageUrl,
    borderRadius: 12,
    sketchFrame: false,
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
    strokeWidth: 3,
    lineJoin: 'round',
    sketchJitter: false,
    ghostGuide: false,
    sequential: false,
  };
}

export function createTextBoardItem(opts: {
  text: string;
  x: number;
  y: number;
  startTime: number;
  boardDuration: number;
  zIndex: number;
  color: string;
  fontSize?: number;
  fontFamily?: 'hand' | 'sans' | 'mono';
}): BoardItem {
  const width = Math.min(540, Math.max(220, opts.text.length * 22));
  const height = 84;
  return {
    id: `txt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: opts.text.slice(0, 18) || 'Text',
    kind: 'text',
    sourceTag: 'text',
    viewBox: { x: 0, y: 0, width, height },
    paths: [],
    text: opts.text,
    fontFamily: opts.fontFamily ?? 'hand',
    fontSize: opts.fontSize ?? 52,
    textAlign: 'center',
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
    drawDuration: 1.2,
    endTime: opts.boardDuration,
    exitDuration: 0.45,
    entranceStyle: 'typewriter',
    exitStyle: 'none',
    easing: 'smooth',
    penTip: 'none',
    strokeColor: opts.color,
    fillColor: opts.color,
    strokeWidth: 3,
    lineJoin: 'round',
    sketchJitter: false,
    ghostGuide: false,
    sequential: false,
  };
}

/** Build a ready-to-play YouTube Explainer starter project */
export function buildStarterProject(preset: 'explainer' | 'shorts' | 'blank'): BoardProject {
  if (preset === 'blank') {
    return {
      id: `proj-${Date.now()}`,
      name: 'Untitled Board',
      aspectRatio: '16:9',
      boardScale: 1,
      duration: 12,
      background: 'paper',
      items: [],
      cameraKeyframes: [
        {
          id: 'cam-start',
          time: 0,
          x: 640,
          y: 360,
          zoom: 1,
          rotation: 0,
          easing: 'smooth',
          label: 'Wide Shot',
        },
      ],
      cameraEnabled: true,
      autoFollowCamera: false,
      audio: null,
    };
  }

  const findAsset = (id: string): PremadeBoardAsset =>
    PREMADE_BOARD_ASSETS.find((a) => a.id === id) || PREMADE_BOARD_ASSETS[0];

  if (preset === 'shorts') {
    const dur = 10;
    const ink = '#F4F1EA';
    const items: BoardItem[] = [
      createTextBoardItem({
        text: 'How Ideas Scale',
        x: 360,
        y: 200,
        startTime: 0.2,
        boardDuration: dur,
        zIndex: 1,
        color: '#F25C2A',
        fontSize: 64,
        fontFamily: 'hand',
      }),
      createSvgBoardItem(findAsset('smartphone').svg, {
        name: 'Smartphone',
        sourceTag: 'premade',
        x: 360,
        y: 520,
        width: 220,
        height: 360,
        startTime: 0.9,
        boardDuration: dur,
        zIndex: 2,
        strokeColor: ink,
        entranceStyle: 'hand-sketch',
      }),
      createSvgBoardItem(findAsset('curved-arrow').svg, {
        name: 'Curved Arrow',
        sourceTag: 'premade',
        x: 360,
        y: 800,
        width: 190,
        height: 110,
        startTime: 2.4,
        boardDuration: dur,
        zIndex: 3,
        strokeColor: '#F25C2A',
        entranceStyle: 'hand-sketch',
      }),
      createSvgBoardItem(findAsset('rocket').svg, {
        name: 'Rocket Launch',
        sourceTag: 'premade',
        x: 360,
        y: 1020,
        width: 190,
        height: 220,
        startTime: 3.6,
        boardDuration: dur,
        zIndex: 4,
        strokeColor: '#22B580',
        entranceStyle: 'hand-sketch',
      }),
    ];
    items[2].rotation = 90;
    return {
      id: `proj-${Date.now()}`,
      name: 'Shorts Explainer',
      aspectRatio: '9:16',
      boardScale: 1,
      duration: dur,
      background: 'carbon',
      items,
      cameraKeyframes: [
        { id: 'cam-1', time: 0, x: 360, y: 420, zoom: 1.35, rotation: 0, easing: 'smooth', label: 'Intro' },
        { id: 'cam-2', time: 3.4, x: 360, y: 900, zoom: 1.4, rotation: 0, easing: 'smooth', label: 'Rocket' },
        { id: 'cam-3', time: 6.2, x: 360, y: 640, zoom: 1, rotation: 0, easing: 'smooth', label: 'Full View' },
      ],
      cameraEnabled: true,
      autoFollowCamera: false,
      audio: null,
    };
  }

  // Default 16:9 YouTube Explainer Scene
  const dur = 10;
  const ink = '#181816';
  const items: BoardItem[] = [
    createTextBoardItem({
      text: 'How The System Works',
      x: 640,
      y: 112,
      startTime: 0.15,
      boardDuration: dur,
      zIndex: 1,
      color: ink,
      fontSize: 58,
      fontFamily: 'hand',
    }),
    createSvgBoardItem(findAsset('underline-scribble').svg, {
      name: 'Underline Swipe',
      sourceTag: 'premade',
      x: 640,
      y: 162,
      width: 340,
      height: 44,
      startTime: 1.0,
      boardDuration: dur,
      zIndex: 2,
      strokeColor: '#E8491D',
      entranceStyle: 'hand-sketch',
    }),
    createSvgBoardItem(findAsset('laptop').svg, {
      name: 'Laptop',
      sourceTag: 'premade',
      x: 270,
      y: 410,
      width: 260,
      height: 190,
      startTime: 1.4,
      boardDuration: dur,
      zIndex: 3,
      strokeColor: ink,
      entranceStyle: 'hand-sketch',
    }),
    createSvgBoardItem(findAsset('curved-arrow').svg, {
      name: 'Curved Arrow',
      sourceTag: 'premade',
      x: 510,
      y: 360,
      width: 165,
      height: 105,
      startTime: 2.9,
      boardDuration: dur,
      zIndex: 4,
      strokeColor: '#E8491D',
      entranceStyle: 'hand-sketch',
    }),
    createSvgBoardItem(findAsset('microchip-cpu').svg, {
      name: 'CPU / Chip',
      sourceTag: 'premade',
      x: 680,
      y: 410,
      width: 185,
      height: 185,
      startTime: 3.8,
      boardDuration: dur,
      zIndex: 5,
      strokeColor: '#0F62FE',
      entranceStyle: 'draw',
    }),
    createSvgBoardItem(findAsset('curved-arrow').svg, {
      name: 'Arrow 2',
      sourceTag: 'premade',
      x: 865,
      y: 360,
      width: 165,
      height: 105,
      startTime: 5.1,
      boardDuration: dur,
      zIndex: 6,
      strokeColor: '#E8491D',
      entranceStyle: 'hand-sketch',
    }),
    createSvgBoardItem(findAsset('lightbulb').svg, {
      name: 'Lightbulb Idea',
      sourceTag: 'premade',
      x: 1045,
      y: 400,
      width: 165,
      height: 205,
      startTime: 6.0,
      boardDuration: dur,
      zIndex: 7,
      strokeColor: '#0D7A5F',
      entranceStyle: 'hand-sketch',
    }),
  ];

  return {
    id: `proj-${Date.now()}`,
    name: 'YouTube Explainer',
    aspectRatio: '16:9',
    boardScale: 1,
    duration: dur,
    background: 'paper',
    items,
    cameraKeyframes: [
      { id: 'cam-1', time: 0, x: 640, y: 260, zoom: 1.15, rotation: 0, easing: 'smooth', label: 'Headline' },
      { id: 'cam-2', time: 1.6, x: 370, y: 400, zoom: 1.65, rotation: 0, easing: 'smooth', label: 'Laptop Focus' },
      { id: 'cam-3', time: 3.9, x: 690, y: 400, zoom: 1.75, rotation: 0, easing: 'smooth', label: 'CPU Core' },
      { id: 'cam-4', time: 6.0, x: 1010, y: 390, zoom: 1.7, rotation: 0, easing: 'smooth', label: 'Idea Bulb' },
      { id: 'cam-5', time: 8.2, x: 640, y: 360, zoom: 1, rotation: 0, easing: 'smooth', label: 'Full Overview' },
    ],
    cameraEnabled: true,
    autoFollowCamera: false,
    audio: null,
  };
}

/**
 * Render the ENTIRE multi-track BoardProject to a downloadable 1080p/720p WebM video!
 * Supports every item's transform, flip, rotation, draw/sketch/pop/typewriter animation,
 * stylus/dot pen tips, sketch jitter, AND optional audio voiceover muxing!
 */
export async function exportBoardToWebm(
  project: BoardProject,
  onProgress?: (pct: number) => void
): Promise<void> {
  const dims = BOARD_DIMENSIONS[project.aspectRatio];
  const width = dims.width;
  const height = dims.height;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable.');

  // Pre-build hidden SVG path nodes & Path2D objects for accurate relative transforms and getPointAtLength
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
      if (item.kind === 'document' || item.kind === 'video') {
        return {
          item,
          imgEl: null as HTMLImageElement | null,
          nodes: [] as { path2d: Path2D; el: SVGPathElement; relMatrix: DOMMatrix | null; length: number }[],
        };
      }
      if (item.kind === 'image' && item.imageUrl) {
        const imgEl = await new Promise<HTMLImageElement | null>((resolve) => {
          const im = new Image();
          im.crossOrigin = 'anonymous';
          im.onload = () => resolve(im);
          im.onerror = () => resolve(null);
          im.src = item.imageUrl!;
        });
        return {
          item,
          imgEl,
          nodes: [] as { path2d: Path2D; el: SVGPathElement; relMatrix: DOMMatrix | null; length: number }[],
        };
      }
      if (item.kind === 'text') {
        return {
          item,
          imgEl: null as HTMLImageElement | null,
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
        return {
          path2d: new Path2D(p.d),
          el,
          relMatrix,
          length: Math.max(10, p.length),
        };
      });

      return { item, imgEl: null as HTMLImageElement | null, nodes };
    })
  );

  // Optional Voiceover Audio muxing into the recorded MediaStream!
  let audioEl: HTMLAudioElement | null = null;
  let audioCtx: AudioContext | null = null;
  const videoStream = canvas.captureStream(60);
  const combinedStream = new MediaStream([...videoStream.getVideoTracks()]);

  if (project.audio && !project.audio.muted) {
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

  const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
    ? 'video/webm;codecs=vp9,opus'
    : MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : 'video/webm';

  const recorder = new MediaRecorder(combinedStream, {
    mimeType,
    videoBitsPerSecond: 7_000_000,
  });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const done = new Promise<void>((resolve) => {
    recorder.onstop = () => {
      if (scratchHost.parentNode) document.body.removeChild(scratchHost);
      if (audioEl) {
        audioEl.pause();
      }
      if (audioCtx) {
        audioCtx.close().catch(() => {});
      }
      combinedStream.getTracks().forEach((t) => t.stop());
      const blob = new Blob(chunks, { type: 'video/webm' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${project.name.replace(/\s+/g, '-').toLowerCase()}-board.webm`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      resolve();
    };
  });

  const bgDef = BOARD_BG_STYLES[project.background];

  const drawBackground = () => {
    ctx.fillStyle = bgDef.fill;
    ctx.fillRect(0, 0, width, height);

    if (bgDef.dot) {
      ctx.fillStyle = bgDef.dot;
      for (let y = 20; y < height; y += 28) {
        for (let x = 20; x < width; x += 28) {
          ctx.fillRect(x, y, 2, 2);
        }
      }
    }
    if (bgDef.grid) {
      ctx.strokeStyle = bgDef.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= width; x += 32) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
      }
      for (let y = 0; y <= height; y += 32) {
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
      }
      ctx.stroke();
    }
  };

  const renderAtSec = (tSec: number) => {
    drawBackground();

    // Apply live Cinema Camera transform (pan, zoom, tilt) for WYSIWYG video output!
    const cam = evaluateCameraAt(project, tSec);
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.rotate((-cam.rotation * Math.PI) / 180);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-cam.x, -cam.y);

    for (const { item, imgEl, nodes } of compiled) {
      const state = evaluateBoardItemAt(item, tSec);
      if (!state.visible || state.opacity <= 0.005) continue;

      ctx.save();
      ctx.globalAlpha = state.opacity;
      const cx = item.x + item.width / 2 + state.offsetX + state.jitterX;
      const cy = item.y + item.height / 2 + state.offsetY + state.jitterY;
      ctx.translate(cx, cy);
      ctx.rotate(((item.rotation + state.jitterDeg) * Math.PI) / 180);
      ctx.scale(
        (item.flipX ? -1 : 1) * state.scale,
        (item.flipY ? -1 : 1) * state.scale
      );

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
        const fontCss =
          item.fontFamily === 'hand'
            ? `700 ${fSize}px "Caveat", cursive`
            : item.fontFamily === 'mono'
              ? `700 ${fSize}px "JetBrains Mono", monospace`
              : `800 ${fSize}px "Plus Jakarta Sans", sans-serif`;
        ctx.font = fontCss;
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
        lines.forEach((line, lIdx) => {
          ctx.fillText(line, tx, startY + lIdx * lineH);
        });
        ctx.restore();
        continue;
      }

      // Draw SVG/Freehand paths mapped cleanly into item.width x item.height
      const vb = item.viewBox;
      const sx = item.width / Math.max(1, vb.width);
      const sy = item.height / Math.max(1, vb.height);
      const fitScale = Math.min(sx, sy);
      ctx.translate(-(vb.width * fitScale) / 2 - vb.x * fitScale, -(vb.height * fitScale) / 2 - vb.y * fitScale);
      ctx.scale(fitScale, fitScale);

      const baseSw = (item.strokeWidth / Math.max(0.25, fitScale));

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

          // Pen Tip / Stylus Nib riding the active stroke
          if (item.penTip !== 'none' && pProg > 0.01 && pProg < 0.99) {
            const pt = node.el.getPointAtLength(node.length * pProg);
            const r = Math.max(localSw * 1.4, 2.5);
            ctx.setLineDash([]);
            if (item.penTip === 'stylus') {
              // Crisp angled drawing stylus/marker body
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
            } else if (item.penTip === 'crosshair') {
              ctx.strokeStyle = item.strokeColor;
              ctx.lineWidth = Math.max(localSw * 0.7, 1);
              ctx.beginPath();
              ctx.moveTo(pt.x - r * 2.4, pt.y);
              ctx.lineTo(pt.x + r * 2.4, pt.y);
              ctx.moveTo(pt.x, pt.y - r * 2.4);
              ctx.lineTo(pt.x, pt.y + r * 2.4);
              ctx.stroke();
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
  };

  renderAtSec(0);
  recorder.start(100);
  if (audioEl) {
    audioEl.currentTime = 0;
    audioEl.play().catch(() => {});
  }

  const startMs = performance.now();
  const totalMs = project.duration * 1000;

  const step = (now: number) => {
    const elapsedMs = now - startMs;
    const tSec = Math.min(project.duration, elapsedMs / 1000);
    renderAtSec(tSec);
    onProgress?.(Math.min(100, Math.round((elapsedMs / totalMs) * 100)));

    if (elapsedMs < totalMs) {
      requestAnimationFrame(step);
    } else {
      renderAtSec(project.duration);
      setTimeout(() => {
        if (recorder.state !== 'inactive') recorder.stop();
      }, 150);
    }
  };

  requestAnimationFrame(step);
  await done;
}

/** Export the entire timed Board scene as a single standalone self-animating .svg file */
export function exportBoardToStandaloneSvg(project: BoardProject): string {
  const dims = BOARD_DIMENSIONS[project.aspectRatio];
  const bgDef = BOARD_BG_STYLES[project.background];
  const sorted = [...project.items].filter((i) => i.visible).sort((a, b) => a.zIndex - b.zIndex);

  const styleRules: string[] = [];
  const itemEls: string[] = [];

  sorted.forEach((item, idx) => {
    const cx = item.x + item.width / 2;
    const cy = item.y + item.height / 2;
    const flipScale = `${item.flipX ? -1 : 1},${item.flipY ? -1 : 1}`;
    const groupTransform = `translate(${cx.toFixed(1)},${cy.toFixed(1)}) rotate(${item.rotation}) scale(${flipScale})`;

    if (item.kind === 'video' && item.videoData?.posterUrl) {
      const cls = `b-vid-${idx}`;
      styleRules.push(
        `  .${cls} { opacity: 0; animation: b-fade ${Math.max(0.2, item.drawDuration).toFixed(2)}s ease ${item.startTime.toFixed(2)}s forwards; }`
      );
      itemEls.push(
        `  <g transform="${groupTransform}" class="${cls}"><image href="${item.videoData.posterUrl}" x="${(-item.width / 2).toFixed(1)}" y="${(-item.height / 2).toFixed(1)}" width="${item.width}" height="${item.height}" preserveAspectRatio="xMidYMid slice" /></g>`
      );
      return;
    }

    if (item.kind === 'document' && item.documentData && item.documentData.pages.length > 0) {
      const cls = `b-doc-${idx}`;
      const cover = item.documentData.pages[0];
      styleRules.push(
        `  .${cls} { opacity: 0; animation: b-fade ${Math.max(0.2, item.drawDuration).toFixed(2)}s ease ${item.startTime.toFixed(2)}s forwards; }`
      );
      itemEls.push(
        `  <g transform="${groupTransform}" class="${cls}"><image href="${cover.dataUrl}" x="${(-item.width / 2).toFixed(1)}" y="${(-item.height / 2).toFixed(1)}" width="${item.width}" height="${item.height}" preserveAspectRatio="xMidYMid meet" /></g>`
      );
      return;
    }

    if (item.kind === 'image' && item.imageUrl) {
      const cls = `b-img-${idx}`;
      styleRules.push(
        `  .${cls} { opacity: 0; animation: b-fade ${Math.max(0.2, item.drawDuration).toFixed(2)}s ease ${item.startTime.toFixed(2)}s forwards; }`
      );
      itemEls.push(
        `  <g transform="${groupTransform}" class="${cls}"><image href="${item.imageUrl}" x="${(-item.width / 2).toFixed(1)}" y="${(-item.height / 2).toFixed(1)}" width="${item.width}" height="${item.height}" preserveAspectRatio="none" /></g>`
      );
      return;
    }

    if (item.kind === 'text') {
      const cls = `b-txt-${idx}`;
      styleRules.push(
        `  .${cls} { opacity: 0; animation: b-fade ${Math.max(0.2, item.drawDuration).toFixed(2)}s ease ${item.startTime.toFixed(2)}s forwards; }`
      );
      const anchor = item.textAlign === 'left' ? 'start' : item.textAlign === 'right' ? 'end' : 'middle';
      itemEls.push(
        `  <g transform="${groupTransform}"><text class="${cls}" text-anchor="${anchor}" dominant-baseline="central" fill="${item.strokeColor}" font-size="${item.fontSize || 48}" font-weight="700" font-family="${item.fontFamily === 'hand' ? 'Caveat, cursive' : item.fontFamily === 'mono' ? 'monospace' : 'sans-serif'}">${(item.text || '').replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text></g>`
      );
      return;
    }

    const vb = item.viewBox;
    const fitScale = Math.min(item.width / Math.max(1, vb.width), item.height / Math.max(1, vb.height));
    const innerTx = `translate(${(-(vb.width * fitScale) / 2 - vb.x * fitScale).toFixed(1)},${(-(vb.height * fitScale) / 2 - vb.y * fitScale).toFixed(1)}) scale(${fitScale.toFixed(4)})`;

    const pathsMarkup = item.paths
      .map((p, pIdx) => {
        const cls = `b-p-${idx}-${pIdx}`;
        const safeLen = Math.max(10, Math.ceil(p.length));
        const delay = item.sequential
          ? item.startTime + (pIdx / Math.max(1, item.paths.length)) * item.drawDuration * 0.65
          : item.startTime;
        const dur = item.sequential
          ? Math.max(0.25, item.drawDuration * 0.6)
          : Math.max(0.25, item.drawDuration);
        styleRules.push(
          `  .${cls} { stroke-dasharray: ${safeLen}; stroke-dashoffset: ${safeLen}; animation: b-draw-${idx}-${pIdx} ${dur.toFixed(2)}s ease-in-out ${delay.toFixed(2)}s forwards; }`
        );
        styleRules.push(
          `  @keyframes b-draw-${idx}-${pIdx} { from { stroke-dashoffset: ${safeLen}; } to { stroke-dashoffset: 0; } }`
        );
        const sw = (item.strokeWidth / Math.max(0.25, fitScale)).toFixed(2);
        return `      <path class="${cls}" d="${p.d}"${p.transform ? ` transform="${p.transform}"` : ''} fill="none" stroke="${item.strokeColor}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="${item.lineJoin}" />`;
      })
      .join('\n');

    itemEls.push(
      `  <g transform="${groupTransform}" opacity="${item.opacity}">\n    <g transform="${innerTx}">\n${pathsMarkup}\n    </g>\n  </g>`
    );
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dims.width} ${dims.height}" width="${dims.width}" height="${dims.height}">
  <style>
  @keyframes b-fade { to { opacity: 1; } }
${styleRules.join('\n')}
  </style>
  <rect width="100%" height="100%" fill="${bgDef.fill}" />
${itemEls.join('\n')}
</svg>`;
}

