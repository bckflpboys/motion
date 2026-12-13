'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  Repeat,
  Plus,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  PanelBottom,
  PanelTop,
  Layers,
  Music,
  Volume2,
  VolumeX,
  Trash2,
  ChevronDown,
  ChevronUp,
  Video,
} from 'lucide-react';
import { BoardItem, BoardProject, TimelineDock } from '@/types/board';

interface BoardTimelineProps {
  project: BoardProject;
  currentTime: number;
  isPlaying: boolean;
  loop: boolean;
  playbackRate: number;
  selectedItemIds: string[];
  selectedCameraKfId: string | null;
  showCameraTrack?: boolean;
  /** Stretchable track area height in px (controlled by parent drag handle) */
  trackHeight?: number;
  dock: TimelineDock;
  onSeek: (time: number) => void;
  onTogglePlay: () => void;
  onToggleLoop: () => void;
  onPlaybackRateChange: (rate: number) => void;
  onSelectItems: (ids: string[]) => void;
  onUpdateItem: (id: string, patch: Partial<BoardItem>) => void;
  onSelectCameraKf: (kfId: string, time: number) => void;
  onMoveCameraKf: (kfId: string, newTime: number) => void;
  onAddCameraKfAtCurrent: () => void;
  onExtendDuration: (deltaSec: number) => void;
  onDockChange: (dock: TimelineDock) => void;
  onUploadAudio: (file: File) => void;
  onToggleMuteAudio: () => void;
  onRemoveAudio: () => void;
}

type TimelineDrag =
  | { kind: 'scrub' }
  | { kind: 'move-cam-kf'; kfId: string }
  | {
      kind: 'move-clip' | 'trim-start' | 'trim-end' | 'trim-draw';
      itemId: string;
      startClientX: number;
      origStart: number;
      origEnd: number;
      origDraw: number;
    };

export default function BoardTimeline({
  project,
  currentTime,
  isPlaying,
  loop,
  playbackRate,
  selectedItemIds,
  selectedCameraKfId,
  showCameraTrack = true,
  trackHeight = 148,
  dock,
  onSeek,
  onTogglePlay,
  onToggleLoop,
  onPlaybackRateChange,
  onSelectItems,
  onUpdateItem,
  onSelectCameraKf,
  onMoveCameraKf,
  onAddCameraKfAtCurrent,
  onExtendDuration,
  onDockChange,
  onUploadAudio,
  onToggleMuteAudio,
  onRemoveAudio,
}: BoardTimelineProps) {
  const trackAreaRef = useRef<HTMLDivElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState<TimelineDrag | null>(null);
  const [collapsed, setCollapsed] = useState(false);

  const clientXToTime = (clientX: number) => {
    const rect = trackAreaRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return 0;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    return Math.round(ratio * project.duration * 20) / 20;
  };

  useEffect(() => {
    if (!drag) return;

    const onMove = (e: PointerEvent) => {
      const rect = trackAreaRef.current?.getBoundingClientRect();
      if (!rect || rect.width <= 0) return;

      if (drag.kind === 'scrub') {
        const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        onSeek(Math.round(ratio * project.duration * 20) / 20);
        return;
      }

      if (drag.kind === 'move-cam-kf') {
        const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        const t = Math.round(ratio * project.duration * 20) / 20;
        onMoveCameraKf(drag.kfId, t);
        onSeek(t);
        return;
      }

      const deltaSec = ((e.clientX - drag.startClientX) / rect.width) * project.duration;

      if (drag.kind === 'move-clip') {
        const span = drag.origEnd - drag.origStart;
        const nextStart = Math.max(
          0,
          Math.min(project.duration - span, Math.round((drag.origStart + deltaSec) * 20) / 20)
        );
        onUpdateItem(drag.itemId, {
          startTime: nextStart,
          endTime: Math.round((nextStart + span) * 20) / 20,
        });
      } else if (drag.kind === 'trim-start') {
        const nextStart = Math.max(
          0,
          Math.min(drag.origEnd - 0.3, Math.round((drag.origStart + deltaSec) * 20) / 20)
        );
        onUpdateItem(drag.itemId, { startTime: nextStart });
      } else if (drag.kind === 'trim-end') {
        const nextEnd = Math.max(
          drag.origStart + 0.3,
          Math.min(project.duration, Math.round((drag.origEnd + deltaSec) * 20) / 20)
        );
        onUpdateItem(drag.itemId, { endTime: nextEnd });
      } else if (drag.kind === 'trim-draw') {
        const maxDraw = Math.max(0.2, drag.origEnd - drag.origStart);
        const nextDraw = Math.max(
          0.2,
          Math.min(maxDraw, Math.round((drag.origDraw + deltaSec) * 20) / 20)
        );
        onUpdateItem(drag.itemId, { drawDuration: nextDraw });
      }
    };

    const onUp = () => setDrag(null);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [drag, project.duration, onSeek, onMoveCameraKf, onUpdateItem]);

  const sortedTracks = [...project.items].sort((a, b) => b.zIndex - a.zIndex);
  const sortedCamKfs = [...(project.cameraKeyframes || [])].sort((a, b) => a.time - b.time);
  const ticks = Array.from({ length: Math.min(20, Math.ceil(project.duration / 2) + 1) }, (_, i) =>
    Math.min(project.duration, i * 2)
  );
  const playheadPct = (currentTime / Math.max(0.1, project.duration)) * 100;

  return (
    <div
      className={`flex flex-col overflow-hidden transition-all ${
        dock === 'overlay'
          ? 'rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)]/92 backdrop-blur-xl shadow-2xl'
          : 'bg-[var(--bg-surface)]'
      }`}
    >
      {/* Clean Minimal Transport Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5">
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => onSeek(0)}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent)]"
            title="Jump to start"
          >
            <SkipBack className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={onTogglePlay}
            className="flex h-7 w-8 items-center justify-center rounded-lg bg-[var(--accent)] text-white shadow-sm hover:bg-[var(--accent-hover)]"
            title="Play / Pause (Space)"
          >
            {isPlaying ? (
              <Pause className="h-3.5 w-3.5 fill-current" />
            ) : (
              <Play className="h-3.5 w-3.5 fill-current" />
            )}
          </button>
          <button
            onClick={onToggleLoop}
            className={`flex h-7 w-7 items-center justify-center rounded-lg border transition ${
              loop
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
            }`}
            title="Loop playback"
          >
            <Repeat className="h-3.5 w-3.5" />
          </button>

          <span className="ml-1 rounded-lg bg-[var(--bg-surface-muted)] px-2 py-1 font-mono text-[11px] font-bold text-[var(--text-primary)]">
            {currentTime.toFixed(2)}s{' '}
            <span className="font-normal text-[var(--text-muted)]">
              / {project.duration.toFixed(0)}s
            </span>
          </span>

          <select
            value={playbackRate}
            onChange={(e) => onPlaybackRateChange(Number(e.target.value))}
            title="Playback speed"
            className="h-7 rounded-lg bg-[var(--bg-surface-muted)] px-2 font-mono text-[11px] font-semibold text-[var(--text-primary)] outline-none"
          >
            {[0.5, 1, 1.5, 2].map((rate) => (
              <option key={rate} value={rate}>
                {rate}×
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={onAddCameraKfAtCurrent}
            className="inline-flex h-7 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[11px] font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
            title="Drop a Camera Keyframe at current time"
          >
            <Video className="h-3 w-3 text-[var(--accent)]" />
            <span className="hidden sm:inline">+ Cam Key</span>
          </button>

          <input
            ref={audioInputRef}
            type="file"
            accept="audio/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onUploadAudio(f);
              e.target.value = '';
            }}
          />
          <button
            onClick={() => audioInputRef.current?.click()}
            className="inline-flex h-7 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[11px] font-semibold text-[var(--text-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
            title="Add voiceover or music audio track"
          >
            <Music className="h-3 w-3" />
            <span className="hidden sm:inline">{project.audio ? 'Audio' : 'Voice'}</span>
          </button>

          <button
            onClick={() => onExtendDuration(4)}
            className="inline-flex h-7 items-center gap-0.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 font-mono text-[10px] font-semibold text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
            title="Add 4 seconds to timeline"
          >
            <Plus className="h-3 w-3" /> 4s
          </button>

          <div className="flex items-center gap-0.5 rounded-lg bg-[var(--bg-surface-muted)] p-0.5">
            {(
              [
                { id: 'bottom', label: 'Dock Below', icon: PanelBottom },
                { id: 'top', label: 'Dock Above', icon: PanelTop },
                { id: 'overlay', label: 'Float On Board', icon: Layers },
              ] as { id: TimelineDock; label: string; icon: typeof PanelBottom }[]
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => onDockChange(id)}
                title={label}
                className={`inline-flex h-6 w-6 items-center justify-center rounded-md transition ${
                  dock === id
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
              </button>
            ))}
          </div>

          <button
            onClick={() => setCollapsed((c) => !c)}
            title={collapsed ? 'Expand timeline' : 'Minimize timeline'}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            {collapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {/* Tracks & Ruler */}
      {!collapsed && (
        <div className="flex select-none">
          {/* Left Labels Column */}
          <div className="w-40 shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-elevated)] sm:w-48">
            <div className="flex h-6 items-center border-b border-[var(--border-subtle)] px-3 font-mono text-[9px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Tracks ({sortedTracks.length})
            </div>

            <div
              style={{ height: `${trackHeight}px` }}
              className="studio-scroll overflow-y-auto"
            >
              {/* Dedicated Cinema Camera Track Row (toggleable via View/Guides) */}
              {showCameraTrack && (
                <div className="flex h-7 items-center justify-between gap-1 border-b border-[var(--border-subtle)] bg-[var(--accent-soft)]/60 px-2.5 text-[11px]">
                  <span className="flex items-center gap-1.5 font-semibold text-[var(--accent)]">
                    <Video className="h-3 w-3" />
                    <span>Camera</span>
                    <span className="font-mono text-[9px] opacity-75">
                      {project.autoFollowCamera ? 'AUTO' : sortedCamKfs.length}
                    </span>
                  </span>
                  <button
                    onClick={onAddCameraKfAtCurrent}
                    title="Add keyframe at playhead"
                    className="rounded bg-[var(--accent)] px-1.5 py-0.5 font-mono text-[9px] font-bold text-white hover:bg-[var(--accent-hover)]"
                  >
                    + ◆
                  </button>
                </div>
              )}

              {project.audio && (
                <div className="flex h-8 items-center justify-between gap-1 border-b border-[var(--border-subtle)] bg-[#0D7A5F]/10 px-2.5 text-[11px]">
                  <span className="flex min-w-0 items-center gap-1.5 font-semibold text-[#0D7A5F]">
                    <Music className="h-3 w-3 shrink-0" />
                    <span className="truncate">{project.audio.name}</span>
                  </span>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <button onClick={onToggleMuteAudio} className="p-0.5 text-[var(--text-secondary)]">
                      {project.audio.muted ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
                    </button>
                    <button onClick={onRemoveAudio} className="p-0.5 text-rose-500">
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              )}

              {sortedTracks.map((item) => {
                const selected = selectedItemIds.includes(item.id);
                return (
                  <div
                    key={item.id}
                    onClick={(e) => {
                      if (e.shiftKey) {
                        onSelectItems(
                          selected
                            ? selectedItemIds.filter((id) => id !== item.id)
                            : [...selectedItemIds, item.id]
                        );
                      } else {
                        onSelectItems([item.id]);
                      }
                    }}
                    className={`flex h-8 cursor-pointer items-center justify-between gap-1 border-b border-[var(--border-subtle)] px-2.5 text-[11px] transition ${
                      selected
                        ? 'bg-[var(--accent-2-soft)] font-bold text-[var(--accent-2)]'
                        : 'text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: item.trackColor }}
                      />
                      <span className="truncate">{item.name}</span>
                      {item.groupId && (
                        <span className="rounded bg-[var(--bg-surface-muted)] px-1 font-mono text-[8px] text-[var(--text-muted)]">
                          G
                        </span>
                      )}
                    </span>
                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onUpdateItem(item.id, { locked: !item.locked });
                        }}
                        title={item.locked ? 'Unlock layer' : 'Lock layer'}
                        className={`p-0.5 ${item.locked ? 'text-[var(--accent)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'}`}
                      >
                        {item.locked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onUpdateItem(item.id, { visible: !item.visible });
                        }}
                        className="p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      >
                        {item.visible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Time Ruler & Draggable Track Bars */}
          <div ref={trackAreaRef} className="relative flex-1 overflow-hidden bg-[var(--bg-surface)]">
            {/* Click/Drag Time Ruler */}
            <div
              onPointerDown={(e) => {
                onSeek(clientXToTime(e.clientX));
                setDrag({ kind: 'scrub' });
              }}
              className="relative flex h-6 cursor-ew-resize items-end border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]"
            >
              {ticks.map((sec, idx) => (
                <div
                  key={`${sec}-${idx}`}
                  style={{ left: `${(sec / Math.max(0.1, project.duration)) * 100}%` }}
                  className="pointer-events-none absolute bottom-0 flex -translate-x-1/2 flex-col items-center"
                >
                  <span className="font-mono text-[9px] text-[var(--text-muted)]">{sec}s</span>
                  <span className="h-1.5 w-px bg-[var(--border-strong)]" />
                </div>
              ))}
            </div>

            <div
              style={{ height: `${trackHeight}px` }}
              className="studio-scroll relative overflow-y-auto"
            >
              {/* Camera Keyframe Diamond Lane */}
              {showCameraTrack && (
                <div className="relative flex h-7 items-center border-b border-[var(--border-subtle)] bg-[var(--accent-soft)]/30">
                  {project.autoFollowCamera ? (
                    <span className="px-3 font-mono text-[10px] font-semibold text-[var(--accent)]">
                      Auto-Director active
                    </span>
                  ) : (
                    <>
                      {sortedCamKfs.length > 1 && (
                        <div
                          style={{
                            left: `${(sortedCamKfs[0].time / Math.max(0.1, project.duration)) * 100}%`,
                            width: `${((sortedCamKfs[sortedCamKfs.length - 1].time - sortedCamKfs[0].time) / Math.max(0.1, project.duration)) * 100}%`,
                          }}
                          className="pointer-events-none absolute h-[1.5px] bg-[var(--accent)]/35"
                        />
                      )}
                      {sortedCamKfs.map((kf, idx) => {
                        const pct = (kf.time / Math.max(0.1, project.duration)) * 100;
                        const active = selectedCameraKfId === kf.id;
                        return (
                          <button
                            key={kf.id}
                            style={{ left: `${pct}%` }}
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              onSelectCameraKf(kf.id, kf.time);
                              setDrag({ kind: 'move-cam-kf', kfId: kf.id });
                            }}
                            title={`Shot ${idx + 1}: ${kf.label || `${kf.zoom}×`} @ ${kf.time.toFixed(2)}s`}
                            className={`absolute flex h-3.5 w-3.5 -translate-x-1/2 rotate-45 cursor-grab items-center justify-center rounded-[2px] border-[1.5px] transition active:cursor-grabbing ${
                              active
                                ? 'scale-125 border-white bg-[#0F62FE] shadow-sm'
                                : 'border-white bg-[var(--accent)] hover:scale-115'
                            }`}
                          />
                        );
                      })}
                    </>
                  )}
                </div>
              )}

              {project.audio && (
                <div className="relative flex h-8 items-center border-b border-[var(--border-subtle)] bg-[#0D7A5F]/5">
                  <div
                    style={{
                      width: `${Math.min(100, (project.audio.duration / Math.max(0.1, project.duration)) * 100)}%`,
                    }}
                    className="mx-0.5 flex h-5 items-center overflow-hidden rounded-md bg-[#0D7A5F]/25 px-2 font-mono text-[9px] font-semibold text-[#0D7A5F]"
                  >
                    Audio · {project.audio.duration.toFixed(1)}s
                  </div>
                </div>
              )}

              {sortedTracks.map((item) => {
                const selected = selectedItemIds.includes(item.id);
                const leftPct = (item.startTime / Math.max(0.1, project.duration)) * 100;
                const widthPct = Math.max(
                  2,
                  ((item.endTime - item.startTime) / Math.max(0.1, project.duration)) * 100
                );
                const drawRatioPct = Math.min(
                  100,
                  (item.drawDuration / Math.max(0.1, item.endTime - item.startTime)) * 100
                );

                return (
                  <div
                    key={item.id}
                    className="relative flex h-8 items-center border-b border-[var(--border-subtle)]"
                  >
                    <div
                      style={{
                        left: `${leftPct}%`,
                        width: `${widthPct}%`,
                        backgroundColor: `${item.trackColor}16`,
                        borderColor: selected ? '#0F62FE' : `${item.trackColor}45`,
                      }}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        onSelectItems([item.id]);
                        setDrag({
                          kind: 'move-clip',
                          itemId: item.id,
                          startClientX: e.clientX,
                          origStart: item.startTime,
                          origEnd: item.endTime,
                          origDraw: item.drawDuration,
                        });
                      }}
                      className={`group absolute flex h-5 cursor-grab items-center overflow-hidden rounded border active:cursor-grabbing ${
                        selected ? 'ring-1 ring-[#0F62FE]' : ''
                      }`}
                    >
                      <div
                        style={{ width: `${drawRatioPct}%`, backgroundColor: item.trackColor }}
                        className="relative h-full shrink-0 opacity-65"
                      >
                        <div
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            onSelectItems([item.id]);
                            setDrag({
                              kind: 'trim-draw',
                              itemId: item.id,
                              startClientX: e.clientX,
                              origStart: item.startTime,
                              origEnd: item.endTime,
                              origDraw: item.drawDuration,
                            });
                          }}
                          title="Drag to adjust draw-in speed"
                          className="absolute right-0 top-0 h-full w-2 cursor-col-resize bg-white/40 opacity-0 transition group-hover:opacity-100"
                        />
                      </div>

                      <span className="pointer-events-none truncate px-1.5 font-mono text-[9px] font-bold text-[var(--text-primary)]">
                        {item.drawDuration}s
                      </span>

                      <div
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          onSelectItems([item.id]);
                          setDrag({
                            kind: 'trim-start',
                            itemId: item.id,
                            startClientX: e.clientX,
                            origStart: item.startTime,
                            origEnd: item.endTime,
                            origDraw: item.drawDuration,
                          });
                        }}
                        className="absolute left-0 top-0 h-full w-1.5 cursor-ew-resize bg-black/20 hover:bg-[var(--accent)]"
                      />
                      <div
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          onSelectItems([item.id]);
                          setDrag({
                            kind: 'trim-end',
                            itemId: item.id,
                            startClientX: e.clientX,
                            origStart: item.startTime,
                            origEnd: item.endTime,
                            origDraw: item.drawDuration,
                          });
                        }}
                        className="absolute right-0 top-0 h-full w-1.5 cursor-ew-resize bg-black/20 hover:bg-[var(--accent)]"
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Live Red Playhead Needle */}
            <div
              style={{ left: `${playheadPct}%` }}
              className="pointer-events-none absolute top-0 bottom-0 z-20 w-[2px] -translate-x-1/2 bg-[var(--accent)]"
            >
              <div className="h-2.5 w-2.5 -translate-x-[4px] rounded-b-sm bg-[var(--accent)]" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
