'use client';

import React, { useMemo, useState } from 'react';
import {
  X,
  Film,
  Image as ImageIcon,
  FileCode2,
  Code2,
  Save,
  Download,
  Video,
  Check,
  Sparkles,
} from 'lucide-react';
import { BOARD_DIMENSIONS, BoardAspectRatio, BoardProject } from '@/types/board';
import { exportBoardToStandaloneSvg } from '@/lib/boardEngine';
import {
  BoardExportFps,
  BoardExportQuality,
  BoardExportResolution,
  exportBoardPngSnapshot,
  exportBoardToReactTsx,
  exportBoardVideoWithOptions,
  getBestVideoMime,
  reflowProjectToAspectRatio,
} from '@/lib/boardExportAdvanced';

type ExportKind = 'mp4' | 'webm' | 'png' | 'svg' | 'react' | 'json';

interface BoardExportModalProps {
  open: boolean;
  project: BoardProject;
  currentTime: number;
  onClose: () => void;
  onExportSuccess: (message: string) => void;
}

const FORMAT_CARDS: { id: ExportKind; label: string; sub: string; icon: typeof Film }[] = [
  { id: 'mp4', label: 'MP4 Video', sub: 'H.264 / YouTube', icon: Film },
  { id: 'webm', label: 'WebM Video', sub: 'VP9 / Web', icon: Video },
  { id: 'png', label: 'PNG Frame', sub: 'Still / Transparent', icon: ImageIcon },
  { id: 'svg', label: 'Animated SVG', sub: 'Vector Scene', icon: FileCode2 },
  { id: 'react', label: 'React .tsx', sub: 'Drop-in Code', icon: Code2 },
  { id: 'json', label: 'Project File', sub: 'Save / Re-open', icon: Save },
];

const RESOLUTIONS: { id: BoardExportResolution; label: string; mult: number }[] = [
  { id: '720p', label: '720p', mult: 1 },
  { id: '1080p', label: '1080p', mult: 1.5 },
  { id: '1440p', label: '2K', mult: 2 },
  { id: '4k', label: '4K', mult: 3 },
];

const ALL_RATIOS: { id: BoardAspectRatio; label: string; hint: string }[] = [
  { id: '16:9', label: '16:9', hint: 'Landscape' },
  { id: '9:16', label: '9:16', hint: 'Vertical' },
  { id: '1:1', label: '1:1', hint: 'Square' },
  { id: '4:5', label: '4:5', hint: 'Portrait' },
];

export default function BoardExportModal({
  open,
  project,
  currentTime,
  onClose,
  onExportSuccess,
}: BoardExportModalProps) {
  const [format, setFormat] = useState<ExportKind>('mp4');
  const [resolution, setResolution] = useState<BoardExportResolution>('1080p');
  const [fps, setFps] = useState<BoardExportFps>(60);
  const [quality, setQuality] = useState<BoardExportQuality>('high');
  const [useCamera, setUseCamera] = useState(true);
  const [includeAudio, setIncludeAudio] = useState(true);
  const [transparentPng, setTransparentPng] = useState(false);

  // Multi-Ratio Batch Export + Intelligent Fit Toggle (ON by default!)
  const [extraRatios, setExtraRatios] = useState<BoardAspectRatio[]>([]);
  const [includeCurrentRatio, setIncludeCurrentRatio] = useState(true);
  const [intelligentFit, setIntelligentFit] = useState(true);

  const [progress, setProgress] = useState<{
    pct: number;
    label: string;
  } | null>(null);
  const [doneFlash, setDoneFlash] = useState(false);

  const mp4Supported = useMemo(() => getBestVideoMime('mp4').isNativeMp4, []);

  if (!open) return null;

  // Build deduplicated ordered list of target ratios to export
  const selectedRatios: BoardAspectRatio[] = [];
  if (includeCurrentRatio) selectedRatios.push(project.aspectRatio);
  for (const r of extraRatios) {
    if (!selectedRatios.includes(r)) selectedRatios.push(r);
  }
  if (selectedRatios.length === 0) selectedRatios.push(project.aspectRatio);

  const toggleRatio = (ratio: BoardAspectRatio) => {
    if (ratio === project.aspectRatio) {
      if (includeCurrentRatio && extraRatios.length === 0) return; // keep at least 1 ratio selected
      setIncludeCurrentRatio((v) => !v);
    } else {
      setExtraRatios((prev) => {
        if (prev.includes(ratio)) {
          const next = prev.filter((r) => r !== ratio);
          if (next.length === 0 && !includeCurrentRatio) {
            setIncludeCurrentRatio(true);
          }
          return next;
        }
        return [...prev, ratio];
      });
    }
  };

  const base = BOARD_DIMENSIONS[project.aspectRatio];
  const resInfo = RESOLUTIONS.find((r) => r.id === resolution) || RESOLUTIONS[1];
  const outW = Math.round(base.width * resInfo.mult);
  const outH = Math.round(base.height * resInfo.mult);
  const isVideo = format === 'mp4' || format === 'webm';
  const supportsMultiRatio = format !== 'json';

  const prepareProjectForRatio = (targetRatio: BoardAspectRatio): BoardProject => {
    if (targetRatio === project.aspectRatio) return project;
    if (!intelligentFit) {
      return { ...project, aspectRatio: targetRatio };
    }
    return reflowProjectToAspectRatio(project, targetRatio, 'intelligent');
  };

  const handleRunExport = async () => {
    if (progress !== null) return;
    try {
      const ratiosToRun = supportsMultiRatio ? selectedRatios : [project.aspectRatio];

      if (isVideo) {
        let lastExt: 'mp4' | 'webm' = 'mp4';
        for (let i = 0; i < ratiosToRun.length; i++) {
          const r = ratiosToRun[i];
          const adapted = prepareProjectForRatio(r);
          const batchPrefix =
            ratiosToRun.length > 1 ? `(${i + 1}/${ratiosToRun.length} · ${r}) ` : '';
          setProgress({ pct: 0, label: `${batchPrefix}${resolution} @ ${fps}fps` });

          const { actualExt } = await exportBoardVideoWithOptions(adapted, {
            format,
            resolution,
            fps,
            quality,
            useCamera,
            includeAudio,
            filenameSuffix: r.replace(':', 'x'),
            onProgress: (pct) =>
              setProgress({ pct, label: `${batchPrefix}${resolution} @ ${fps}fps` }),
          });
          lastExt = actualExt;
          // Brief breather so browser allows sequential file downloads cleanly
          if (i < ratiosToRun.length - 1) {
            await new Promise((res) => setTimeout(res, 350));
          }
        }
        setProgress(null);
        setDoneFlash(true);
        onExportSuccess(
          ratiosToRun.length > 1
            ? `Exported ${ratiosToRun.length} ratios (${ratiosToRun.join(' + ')}) @ ${fps}fps .${lastExt}`
            : `Exported ${resolution} ${fps}fps .${lastExt}`
        );
        setTimeout(() => setDoneFlash(false), 1600);
        return;
      }

      if (format === 'png') {
        for (let i = 0; i < ratiosToRun.length; i++) {
          const r = ratiosToRun[i];
          const adapted = prepareProjectForRatio(r);
          await exportBoardPngSnapshot(adapted, currentTime, {
            resolution,
            useCamera,
            transparent: transparentPng,
            filenameSuffix: r.replace(':', 'x'),
          });
          if (i < ratiosToRun.length - 1) {
            await new Promise((res) => setTimeout(res, 220));
          }
        }
        onExportSuccess(
          ratiosToRun.length > 1
            ? `Downloaded ${ratiosToRun.length} PNG frames (${ratiosToRun.join(' + ')})`
            : `Downloaded ${resolution} PNG frame`
        );
      } else if (format === 'svg') {
        for (let i = 0; i < ratiosToRun.length; i++) {
          const r = ratiosToRun[i];
          const adapted = prepareProjectForRatio(r);
          const svg = exportBoardToStandaloneSvg(adapted);
          const blob = new Blob([svg], { type: 'image/svg+xml' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${project.name.replace(/\s+/g, '-').toLowerCase()}-${r.replace(':', 'x')}.svg`;
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          if (i < ratiosToRun.length - 1) {
            await new Promise((res) => setTimeout(res, 220));
          }
        }
        onExportSuccess(
          ratiosToRun.length > 1
            ? `Downloaded ${ratiosToRun.length} animated SVGs`
            : 'Downloaded animated .svg'
        );
      } else if (format === 'react') {
        for (let i = 0; i < ratiosToRun.length; i++) {
          const r = ratiosToRun[i];
          const adapted = prepareProjectForRatio(r);
          const svg = exportBoardToStandaloneSvg(adapted);
          const code = exportBoardToReactTsx(adapted, svg);
          const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${project.name.replace(/\s+/g, '') || 'Board'}-${r.replace(':', 'x')}.tsx`;
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          if (i < ratiosToRun.length - 1) {
            await new Promise((res) => setTimeout(res, 220));
          }
        }
        onExportSuccess('Downloaded React .tsx component');
      } else if (format === 'json') {
        const blob = new Blob([JSON.stringify({ ...project, audio: null }, null, 2)], {
          type: 'application/json',
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${project.name.replace(/\s+/g, '-').toLowerCase()}.tracemotion.json`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        onExportSuccess('Saved Board project file');
      }

      setDoneFlash(true);
      setTimeout(() => setDoneFlash(false), 1400);
    } catch {
      setProgress(null);
      onExportSuccess('Export failed — try WebM or 60fps');
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="studio-card max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3.5">
          <div>
            <h3 className="text-sm font-bold text-[var(--text-primary)]">Export Studio</h3>
            <p className="font-mono text-[10px] text-[var(--text-muted)]">
              {project.name} · Current {project.aspectRatio} · {project.duration}s
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {/* Format Grid */}
          <div className="grid grid-cols-3 gap-2">
            {FORMAT_CARDS.map(({ id, label, sub, icon: Icon }) => {
              const active = format === id;
              return (
                <button
                  key={id}
                  onClick={() => setFormat(id)}
                  className={`flex flex-col items-start gap-1 rounded-xl border p-2.5 text-left transition ${
                    active
                      ? 'border-[var(--text-primary)] bg-[var(--bg-surface-muted)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 ${active ? 'text-[var(--accent)]' : 'text-[var(--text-secondary)]'}`}
                  />
                  <span className="text-xs font-bold text-[var(--text-primary)]">{label}</span>
                  <span className="text-[10px] text-[var(--text-muted)]">{sub}</span>
                </button>
              );
            })}
          </div>

          {/* Multi-Ratio Simultaneous Export + Intelligent Fit Toggle */}
          {supportsMultiRatio && (
            <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  Output Ratios{' '}
                  <span className="font-mono text-[10px] text-[var(--text-muted)]">
                    ({selectedRatios.length} selected)
                  </span>
                </span>
                <button
                  onClick={() => setIntelligentFit((v) => !v)}
                  title="Intelligently rearranges items, arrows, and camera shots for extra ratios"
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[10px] font-bold transition ${
                    intelligentFit
                      ? 'border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                  }`}
                >
                  <Sparkles className="h-3 w-3" />
                  Intelligent Fit {intelligentFit ? 'ON' : 'OFF'}
                </button>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {ALL_RATIOS.map((r) => {
                  const checked = selectedRatios.includes(r.id);
                  const isCurrent = r.id === project.aspectRatio;
                  return (
                    <button
                      key={r.id}
                      onClick={() => toggleRatio(r.id)}
                      className={`flex flex-col items-start rounded-xl border px-2.5 py-2 text-left transition ${
                        checked
                          ? 'border-[var(--text-primary)] bg-[var(--bg-surface-muted)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] opacity-75 hover:opacity-100'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between">
                        <span className="font-mono text-[11px] font-bold text-[var(--text-primary)]">
                          {r.label}
                        </span>
                        {checked && <Check className="h-3 w-3 text-[var(--accent)]" />}
                      </div>
                      <span className="text-[9.5px] text-[var(--text-muted)]">
                        {isCurrent ? 'Current' : r.hint}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* MP4 fallback notice if browser doesn't support native MP4 MediaRecorder */}
          {format === 'mp4' && !mp4Supported && (
            <p className="rounded-xl bg-[var(--bg-surface-muted)] px-3 py-2 text-[11px] text-[var(--text-secondary)]">
              This browser encodes WebM natively; MP4 will auto-fallback to high-bitrate WebM.
            </p>
          )}

          {/* Resolution & FPS / Quality for Video & PNG */}
          {(isVideo || format === 'png') && (
            <div className="space-y-3 border-t border-[var(--border-subtle)] pt-3.5">
              {/* Resolution */}
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  Resolution{' '}
                  <span className="font-mono text-[10px] text-[var(--text-muted)]">
                    ({outW}×{outH})
                  </span>
                </span>
                <div className="flex rounded-lg bg-[var(--bg-surface-muted)] p-0.5 text-[11px] font-semibold">
                  {RESOLUTIONS.map((r) => (
                    <button
                      key={r.id}
                      onClick={() => setResolution(r.id)}
                      className={`rounded-md px-2.5 py-1 transition ${
                        resolution === r.id
                          ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                          : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* FPS (up to 120fps!) & Quality for Video */}
              {isVideo && (
                <>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-medium text-[var(--text-secondary)]">
                      Frame Rate
                    </span>
                    <div className="flex rounded-lg bg-[var(--bg-surface-muted)] p-0.5 font-mono text-[11px] font-semibold">
                      {([24, 30, 60, 120] as BoardExportFps[]).map((f) => (
                        <button
                          key={f}
                          onClick={() => setFps(f)}
                          className={`rounded-md px-2 py-1 transition ${
                            fps === f
                              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                              : 'text-[var(--text-secondary)]'
                          }`}
                        >
                          {f}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-medium text-[var(--text-secondary)]">
                      Quality
                    </span>
                    <div className="flex rounded-lg bg-[var(--bg-surface-muted)] p-0.5 text-[11px] font-semibold">
                      {(
                        [
                          { id: 'draft', label: 'Draft' },
                          { id: 'high', label: 'High' },
                          { id: 'master', label: 'Master' },
                        ] as { id: BoardExportQuality; label: string }[]
                      ).map((q) => (
                        <button
                          key={q.id}
                          onClick={() => setQuality(q.id)}
                          className={`rounded-md px-2.5 py-1 transition ${
                            quality === q.id
                              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                              : 'text-[var(--text-secondary)]'
                          }`}
                        >
                          {q.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {/* Framing & Extras */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex rounded-lg bg-[var(--bg-surface-muted)] p-0.5 text-[11px] font-semibold">
                  <button
                    onClick={() => setUseCamera(true)}
                    className={`rounded-md px-2.5 py-1 ${
                      useCamera
                        ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    Camera View
                  </button>
                  <button
                    onClick={() => setUseCamera(false)}
                    className={`rounded-md px-2.5 py-1 ${
                      !useCamera
                        ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    Full Board
                  </button>
                </div>

                {format === 'png' && (
                  <button
                    onClick={() => setTransparentPng((t) => !t)}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                      transparentPng
                        ? 'border-[var(--text-primary)] bg-[var(--bg-surface-muted)] text-[var(--text-primary)]'
                        : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    Transparent {transparentPng ? 'ON' : 'OFF'}
                  </button>
                )}

                {isVideo && project.audio && (
                  <button
                    onClick={() => setIncludeAudio((a) => !a)}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                      includeAudio
                        ? 'border-[var(--text-primary)] bg-[var(--bg-surface-muted)] text-[var(--text-primary)]'
                        : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    Audio {includeAudio ? 'ON' : 'OFF'}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Render Progress Bar */}
          {progress !== null && (
            <div className="space-y-1.5">
              <div className="flex justify-between font-mono text-[11px] text-[var(--text-secondary)]">
                <span>Rendering {progress.label}…</span>
                <span className="font-bold text-[var(--accent)]">{progress.pct}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface-muted)]">
                <div
                  style={{ width: `${progress.pct}%` }}
                  className="h-full bg-[var(--accent)] transition-all duration-150"
                />
              </div>
            </div>
          )}

          {/* Primary Export CTA */}
          <button
            onClick={handleRunExport}
            disabled={progress !== null}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[var(--accent-hover)] disabled:opacity-60"
          >
            {doneFlash ? (
              <>
                <Check className="h-4 w-4" />
                Exported
              </>
            ) : progress !== null ? (
              `Rendering ${progress.pct}%…`
            ) : (
              <>
                <Download className="h-4 w-4" />
                {supportsMultiRatio && selectedRatios.length > 1
                  ? `Export ${selectedRatios.length} Ratios (${FORMAT_CARDS.find((c) => c.id === format)?.label})`
                  : `Export ${FORMAT_CARDS.find((c) => c.id === format)?.label}`}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
