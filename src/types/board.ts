import { BBox } from './motion';

export type BoardAspectRatio = '16:9' | '9:16' | '1:1' | '4:5';
export type BoardBackground =
  | 'paper'
  | 'whiteboard'
  | 'chalkboard'
  | 'carbon'
  | 'blueprint'
  | 'dotgrid';

export type TimelineDock = 'bottom' | 'top' | 'overlay';

/** Flexible viewport view modes & split/PiP placements */
export type BoardViewMode = 'board' | 'camera' | 'split';
export type BoardSplitLayout =
  | 'board-left'
  | 'camera-left'
  | 'board-top'
  | 'camera-top'
  | 'pip-tr'
  | 'pip-br'
  | 'pip-tl';

export type BoardEntranceStyle =
  | 'draw'
  | 'hand-sketch'
  | 'dash-chase'
  | 'draw-fill'
  | 'pop'
  | 'fade'
  | 'slide-up'
  | 'slide-left'
  | 'slide-right'
  | 'wipe-right'
  | 'typewriter';

export type BoardExitStyle = 'none' | 'fade' | 'undraw' | 'pop-out';
export type BoardPenTip = 'none' | 'dot' | 'spark' | 'crosshair' | 'stylus';
export type BoardEasing = 'smooth' | 'snappy' | 'linear' | 'elastic';

export interface BoardVectorPath {
  d: string;
  length: number;
  transform?: string;
}

export interface CameraKeyframe {
  id: string;
  /** Time in seconds */
  time: number;
  /** Camera center X in board coordinates */
  x: number;
  /** Camera center Y in board coordinates */
  y: number;
  /** Zoom level: 1 = fits 1× base frame, >1 zooms in closer, <1 zooms out wide */
  zoom: number;
  /** Camera roll angle in degrees */
  rotation: number;
  easing: BoardEasing;
  /** Instant cut (hold previous shot until this timestamp) instead of smooth pan */
  hold?: boolean;
  label?: string;
}

export interface EvaluatedCameraState {
  x: number;
  y: number;
  zoom: number;
  rotation: number;
}

export type DocumentDisplayLayout =
  | 'single'
  | 'book-spread'
  | 'side-by-side'
  | 'stacked'
  | 'grid'
  | 'detective';

export type DocumentFlipAnimation =
  | 'page-turn'
  | 'scroll-v'
  | 'scroll-h'
  | 'roulette'
  | 'scatter'
  | 'detective'
  | 'card-stack'
  | 'fan-spread'
  | 'slide-deck'
  | 'zoom-dive';

export interface DocumentPage {
  /** 1-indexed page number */
  pageNumber: number;
  dataUrl: string;
  width: number;
  height: number;
  label?: string;
}

export interface DocumentStop {
  id: string;
  /** 1-indexed target page */
  page: number;
  /** Seconds to stay on this page before moving to the next stop */
  stayDuration: number;
  /** 'flip' animates to next stop; 'jump' cuts instantly to next stop */
  transitionMode: 'flip' | 'jump';
  /** Duration in seconds of the flip animation (used when transitionMode === 'flip') */
  transitionDuration: number;
  /** Optional per-stop animation override */
  animation?: DocumentFlipAnimation;
}

export interface BoardDocumentData {
  fileName: string;
  fileType: 'pdf' | 'docx' | 'text' | 'images' | 'sample';
  pages: DocumentPage[];
  layout: DocumentDisplayLayout;
  defaultAnimation: DocumentFlipAnimation;
  /** Pages shown for multi-page layouts (side-by-side, stacked, grid, detective) */
  selectedPages: number[];
  /** Ordered stay -> flip/jump choreography stops */
  stops: DocumentStop[];
  showPageBadge: boolean;
  paperShadow: boolean;
}

export type VideoTransitionStyle = 'seek' | 'whip-seek' | 'flash-cut';

export interface VideoStop {
  id: string;
  /** Target timestamp inside the source video (seconds) */
  videoTime: number;
  /** How long (seconds) to stay/play at this stop on the board timeline */
  stayDuration: number;
  /** Play video normally or freeze-frame during stayDuration */
  playMode: 'play' | 'freeze';
  /** Playback rate during 'play' mode (e.g. 0.5, 1, 1.5, 2) */
  playbackSpeed: number;
  /** 'seek' visibly fast-forwards/rewinds to next stop; 'jump' cuts instantly */
  transitionMode: 'seek' | 'jump';
  /** Duration in seconds of the seek/fast-forward transition */
  transitionDuration: number;
  /** Optional per-stop seek style */
  transitionStyle?: VideoTransitionStyle;
}

export interface BoardVideoData {
  fileName: string;
  videoUrl: string;
  videoDuration: number;
  naturalWidth: number;
  naturalHeight: number;
  posterUrl?: string;
  muted: boolean;
  volume: number;
  defaultSeekStyle: VideoTransitionStyle;
  showTimeHud: boolean;
  frameShadow: boolean;
  stops: VideoStop[];
}

export interface BoardItem {
  id: string;
  name: string;
  kind: 'svg' | 'text' | 'freehand' | 'image' | 'document' | 'video';
  sourceTag:
    | 'premade'
    | 'upload-image'
    | 'upload-svg'
    | 'upload-doc'
    | 'upload-video'
    | 'text'
    | 'freehand';
  /** Optional group identifier for linked multi-item groups */
  groupId?: string;
  viewBox: BBox;
  paths: BoardVectorPath[];
  text?: string;
  fontFamily?: 'hand' | 'sans' | 'mono';
  fontSize?: number;
  textAlign?: 'left' | 'center' | 'right';
  imageUrl?: string;
  borderRadius?: number;
  sketchFrame?: boolean;
  /** Multi-page document data & animation stops when kind === 'document' */
  documentData?: BoardDocumentData;
  /** Uploaded video data & seek/jump choreography stops when kind === 'video' */
  videoData?: BoardVideoData;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  flipX: boolean;
  flipY: boolean;
  opacity: number;
  zIndex: number;
  locked: boolean;
  visible: boolean;
  trackColor: string;
  startTime: number;
  drawDuration: number;
  endTime: number;
  exitDuration: number;
  entranceStyle: BoardEntranceStyle;
  exitStyle: BoardExitStyle;
  easing: BoardEasing;
  penTip: BoardPenTip;
  strokeColor: string;
  fillColor: string;
  strokeWidth: number;
  lineJoin: 'round' | 'miter';
  sketchJitter: boolean;
  ghostGuide: boolean;
  sequential: boolean;
  rawImageUrl?: string;
}

export interface BoardAudioTrack {
  name: string;
  url: string;
  duration: number;
  volume: number;
  muted: boolean;
}

export interface BoardProject {
  id: string;
  name: string;
  aspectRatio: BoardAspectRatio;
  /** Table expansion multiplier (1 = standard, 1.5 = large, 2 = giant, 3 = mega table) */
  boardScale: number;
  duration: number;
  background: BoardBackground;
  items: BoardItem[];
  /** Keyframed cinema camera shots across the board */
  cameraKeyframes: CameraKeyframe[];
  /** Enable camera motion (when false, outputs full base board cleanly) */
  cameraEnabled: boolean;
  /** Auto-Director: smoothly glides camera to whichever item is currently drawing */
  autoFollowCamera: boolean;
  audio?: BoardAudioTrack | null;
}

export const BOARD_DIMENSIONS: Record<
  BoardAspectRatio,
  { width: number; height: number; label: string }
> = {
  '16:9': { width: 1280, height: 720, label: 'YouTube 16:9' },
  '9:16': { width: 720, height: 1280, label: 'Shorts / Reels 9:16' },
  '1:1': { width: 960, height: 960, label: 'Square 1:1' },
  '4:5': { width: 864, height: 1080, label: 'Portrait 4:5' },
};

/** Helper to get effective logical table dimensions accounting for boardScale */
export function getBoardWorldSize(project: Pick<BoardProject, 'aspectRatio' | 'boardScale'>) {
  const base = BOARD_DIMENSIONS[project.aspectRatio];
  const s = project.boardScale || 1;
  return {
    baseWidth: base.width,
    baseHeight: base.height,
    worldWidth: Math.round(base.width * s),
    worldHeight: Math.round(base.height * s),
  };
}

export type AssetCategory =
  | 'all'
  | 'pointers'
  | 'devices'
  | 'boards'
  | 'concepts'
  | 'ai-brands'
  | 'brands'
  | 'maps';

export interface PremadeBoardAsset {
  id: string;
  name: string;
  category: Exclude<AssetCategory, 'all'>;
  defaultWidth: number;
  defaultHeight: number;
  recommendedEntrance?: BoardEntranceStyle;
  brandColor?: string;
  tags?: string[];
  svg: string;
}
