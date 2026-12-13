import {
  BoardItem,
  BoardVideoData,
  VideoStop,
  VideoTransitionStyle,
} from '@/types/board';
import { pickTrackColor } from './boardEngine';

export interface EvaluatedVideoState {
  mode: 'stay' | 'seek';
  /** Deterministic source timestamp inside the uploaded video (seconds) */
  sourceTime: number;
  /** Whether the video should actively play natively (only true during 'stay' + 'play') */
  isPlayingClip: boolean;
  /** Playback rate when actively playing */
  playbackRate: number;
  /** Progress 0..1 during a seek transition */
  seekProgress: number;
  /** Signed speed multiplier during seek (+ = FF, - = REW) */
  seekRate: number;
  /** Active seek style */
  transitionStyle: VideoTransitionStyle;
  /** Current stop index */
  stopIndex: number;
  /** Subtle scale pulse during whip-seek */
  effectScale: number;
  /** Brief flash overlay alpha during flash-cut */
  flashOpacity: number;
}

export const VIDEO_SEEK_STYLES: { id: VideoTransitionStyle; label: string }[] = [
  { id: 'seek', label: 'Smooth Seek' },
  { id: 'whip-seek', label: 'Whip FF' },
  { id: 'flash-cut', label: 'Flash Seek' },
];

function easeInOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

export function formatVideoTime(sec: number): string {
  const safe = Math.max(0, Number.isFinite(sec) ? sec : 0);
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  const whole = Math.floor(rem);
  const tenths = Math.floor((rem - whole) * 10);
  return `${String(mins).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${tenths}`;
}

/** Total choreography length (seconds) across all video stops and seek transitions */
export function computeVideoStopsDuration(stops: VideoStop[]): number {
  if (!stops || stops.length === 0) return 6;
  let total = 0;
  for (let i = 0; i < stops.length; i++) {
    total += Math.max(0.2, stops[i].stayDuration);
    if (i < stops.length - 1 && stops[i].transitionMode === 'seek') {
      total += Math.max(0.15, stops[i].transitionDuration);
    }
  }
  return Math.round(total * 10) / 10;
}

/**
 * Deterministic Video Stop Evaluator:
 * Evaluates exact source video timestamp, fast-forward/rewind seek interpolation,
 * or zero-duration instant jump at localTime (seconds since item.startTime).
 */
export function evaluateVideoStopState(
  video: BoardVideoData,
  localTime: number
): EvaluatedVideoState {
  const maxDur = Math.max(0.1, video.videoDuration || 10);
  const clampSrc = (s: number) => Math.max(0, Math.min(maxDur - 0.02, s));
  const stops =
    video.stops && video.stops.length > 0
      ? video.stops
      : [
          {
            id: 'v-default',
            videoTime: 0,
            stayDuration: Math.min(10, maxDur),
            playMode: 'play' as const,
            playbackSpeed: 1,
            transitionMode: 'seek' as const,
            transitionDuration: 1.5,
          },
        ];

  const t = Math.max(0, localTime);
  let cursor = 0;

  for (let i = 0; i < stops.length; i++) {
    const stop = stops[i];
    const stayDur = Math.max(0.1, stop.stayDuration);
    const speed = Math.max(0.1, Math.min(4, stop.playbackSpeed || 1));
    const startSrc = clampSrc(stop.videoTime);

    if (t <= cursor + stayDur || i === stops.length - 1) {
      const elapsed = Math.max(0, t - cursor);
      const srcT =
        stop.playMode === 'play'
          ? clampSrc(startSrc + elapsed * speed)
          : startSrc;
      const reachedEnd = stop.playMode === 'play' && startSrc + elapsed * speed >= maxDur - 0.04;
      return {
        mode: 'stay',
        sourceTime: srcT,
        isPlayingClip: stop.playMode === 'play' && !reachedEnd,
        playbackRate: speed,
        seekProgress: 0,
        seekRate: speed,
        transitionStyle: stop.transitionStyle || video.defaultSeekStyle || 'seek',
        stopIndex: i,
        effectScale: 1,
        flashOpacity: 0,
      };
    }

    const endSrc =
      stop.playMode === 'play' ? clampSrc(startSrc + stayDur * speed) : startSrc;
    cursor += stayDur;

    const nextStop = stops[i + 1];
    const nextStartSrc = clampSrc(nextStop.videoTime);

    // JUMP: Zero animation time — cuts instantly to nextStop.videoTime!
    if (stop.transitionMode === 'jump') {
      continue;
    }

    // SEEK: Visibly fast-forwards or rewinds smoothly from endSrc -> nextStartSrc!
    const transDur = Math.max(0.15, stop.transitionDuration);
    if (t < cursor + transDur) {
      const p = Math.max(0, Math.min(1, (t - cursor) / transDur));
      const eased = easeInOutCubic(p);
      const srcT = clampSrc(endSrc + (nextStartSrc - endSrc) * eased);
      const style = stop.transitionStyle || video.defaultSeekStyle || 'seek';
      const avgRate = (nextStartSrc - endSrc) / transDur;
      const bell = Math.sin(p * Math.PI);

      return {
        mode: 'seek',
        sourceTime: srcT,
        isPlayingClip: false,
        playbackRate: 0,
        seekProgress: p,
        seekRate: avgRate,
        transitionStyle: style,
        stopIndex: i,
        effectScale: style === 'whip-seek' ? 1 + bell * 0.045 : 1,
        flashOpacity: style === 'flash-cut' ? bell * 0.42 : style === 'whip-seek' ? bell * 0.1 : 0,
      };
    }
    cursor += transDur;
  }

  const last = stops[stops.length - 1];
  return {
    mode: 'stay',
    sourceTime: clampSrc(last.videoTime),
    isPlayingClip: false,
    playbackRate: 1,
    seekProgress: 0,
    seekRate: 1,
    transitionStyle: video.defaultSeekStyle || 'seek',
    stopIndex: stops.length - 1,
    effectScale: 1,
    flashOpacity: 0,
  };
}

/** Import a local video file (.mp4, .webm, .mov, etc.), probe metadata & capture poster frame */
export async function importVideoFile(file: File): Promise<BoardVideoData> {
  const videoUrl = URL.createObjectURL(file);

  const meta = await new Promise<{
    duration: number;
    width: number;
    height: number;
    posterUrl?: string;
  }>((resolve, reject) => {
    const vid = document.createElement('video');
    vid.preload = 'auto';
    vid.muted = true;
    vid.playsInline = true;
    vid.src = videoUrl;

    const cleanup = () => {
      vid.onloadeddata = null;
      vid.onerror = null;
    };

    vid.onloadeddata = () => {
      const duration = Number.isFinite(vid.duration) && vid.duration > 0 ? vid.duration : 10;
      const width = vid.videoWidth || 1280;
      const height = vid.videoHeight || 720;

      let posterUrl: string | undefined;
      try {
        const c = document.createElement('canvas');
        const scale = Math.min(1, 640 / Math.max(width, height));
        c.width = Math.max(64, Math.round(width * scale));
        c.height = Math.max(64, Math.round(height * scale));
        const ctx = c.getContext('2d');
        if (ctx) {
          ctx.drawImage(vid, 0, 0, c.width, c.height);
          posterUrl = c.toDataURL('image/jpeg', 0.82);
        }
      } catch {
        // ignore poster error
      }

      cleanup();
      resolve({ duration: Math.round(duration * 10) / 10, width, height, posterUrl });
    };

    vid.onerror = () => {
      cleanup();
      reject(new Error('Could not decode video file'));
    };
  });

  const d = meta.duration;
  const stops: VideoStop[] =
    d >= 6
      ? [
          {
            id: `vstop-1-${Date.now()}`,
            videoTime: 0,
            stayDuration: Math.min(3, Math.round(d * 0.25 * 10) / 10),
            playMode: 'play',
            playbackSpeed: 1,
            transitionMode: 'seek',
            transitionDuration: 1.8,
          },
          {
            id: `vstop-2-${Date.now()}`,
            videoTime: Math.round(d * 0.55 * 10) / 10,
            stayDuration: Math.min(3, Math.round(d * 0.25 * 10) / 10),
            playMode: 'play',
            playbackSpeed: 1,
            transitionMode: 'jump',
            transitionDuration: 1.2,
          },
          {
            id: `vstop-3-${Date.now()}`,
            videoTime: Math.round(d * 0.82 * 10) / 10,
            stayDuration: 2.5,
            playMode: 'play',
            playbackSpeed: 1,
            transitionMode: 'jump',
            transitionDuration: 1.0,
          },
        ]
      : [
          {
            id: `vstop-1-${Date.now()}`,
            videoTime: 0,
            stayDuration: Math.max(2, d),
            playMode: 'play',
            playbackSpeed: 1,
            transitionMode: 'seek',
            transitionDuration: 1.2,
          },
        ];

  return {
    fileName: file.name,
    videoUrl,
    videoDuration: d,
    naturalWidth: meta.width,
    naturalHeight: meta.height,
    posterUrl: meta.posterUrl,
    muted: true,
    volume: 0.9,
    defaultSeekStyle: 'seek',
    showTimeHud: true,
    frameShadow: true,
    stops,
  };
}

/** Create a BoardItem for an imported Video */
export function createVideoBoardItem(opts: {
  video: BoardVideoData;
  x: number;
  y: number;
  startTime: number;
  boardDuration: number;
  zIndex: number;
  strokeColor: string;
}): BoardItem {
  const aspect = opts.video.naturalWidth / Math.max(1, opts.video.naturalHeight);
  const maxW = 460;
  const maxH = 380;
  let width = maxW;
  let height = Math.round(width / aspect);
  if (height > maxH) {
    height = maxH;
    width = Math.round(height * aspect);
  }
  const cleanName = opts.video.fileName.replace(/\.[^/.]+$/, '').slice(0, 26) || 'Video';

  return {
    id: `vid-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    kind: 'video',
    sourceTag: 'upload-video',
    viewBox: { x: 0, y: 0, width, height },
    paths: [],
    videoData: opts.video,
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
    drawDuration: 0.7,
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

