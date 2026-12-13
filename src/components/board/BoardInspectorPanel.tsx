'use client';

import React, { useState } from 'react';
import {
  FlipHorizontal2,
  FlipVertical2,
  Lock,
  Unlock,
  Trash2,
  Copy,
  Sparkles,
  Crosshair,
  Ghost,
  Sliders,
  Layout,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Image as ImageIcon,
  PenTool,
  Ruler,
  Frame,
  Video,
  Plus,
  Maximize2,
  Group,
  Ungroup,
  Minimize2,
} from 'lucide-react';
import {
  BOARD_DIMENSIONS,
  BoardAspectRatio,
  BoardBackground,
  BoardEasing,
  BoardEntranceStyle,
  BoardExitStyle,
  BoardItem,
  BoardPenTip,
  BoardProject,
  CameraKeyframe,
  EvaluatedCameraState,
} from '@/types/board';
import { BOARD_BG_STYLES, evaluateCameraAt } from '@/lib/boardEngine';
import { SWATCH_COLORS } from '@/lib/presets';

interface BoardInspectorPanelProps {
  project: BoardProject;
  currentTime: number;
  selectedItems: BoardItem[];
  selectedCameraKfId: string | null;
  isConvertingImage?: boolean;
  onUpdateProject: (patch: Partial<BoardProject>) => void;
  onUpdateItem: (id: string, patch: Partial<BoardItem>) => void;
  onScaleItems: (scope: 'all' | 'selected', factor: number) => void;
  onAlignSelected: (axis: 'left' | 'center-x' | 'right' | 'top' | 'center-y' | 'bottom') => void;
  onGroupSelected: () => void;
  onUngroupSelected: () => void;
  onCascadeSelectedTiming: () => void;
  onToggleLockSelected: (lock: boolean) => void;
  onConvertImageMode?: (id: string, targetMode: 'as-is' | 'handdrawn' | 'crisp') => void;
  onDuplicateSelected: () => void;
  onDeleteSelected: () => void;
  // Camera actions
  onUpdateCameraLive: (patch: Partial<EvaluatedCameraState>, commit?: boolean) => void;
  onAddCameraKfAtCurrent: () => void;
  onUpdateCameraKf: (kfId: string, patch: Partial<CameraKeyframe>) => void;
  onDeleteCameraKf: (kfId: string) => void;
  onSelectCameraKf: (kfId: string, time: number) => void;
  onFocusCameraOnSelected: () => void;
  onResetCameraOverview: () => void;
}

const ENTRANCES: { id: BoardEntranceStyle; label: string }[] = [
  { id: 'hand-sketch', label: 'Sketch' },
  { id: 'draw', label: 'Draw' },
  { id: 'draw-fill', label: 'Draw+Fill' },
  { id: 'dash-chase', label: 'Chase' },
  { id: 'pop', label: 'Pop' },
  { id: 'wipe-right', label: 'Wipe' },
  { id: 'slide-up', label: 'Slide Up' },
  { id: 'slide-left', label: 'Slide L' },
  { id: 'slide-right', label: 'Slide R' },
  { id: 'fade', label: 'Fade' },
  { id: 'typewriter', label: 'Type' },
];

const EXITS: { id: BoardExitStyle; label: string }[] = [
  { id: 'none', label: 'Hold' },
  { id: 'undraw', label: 'Undraw' },
  { id: 'fade', label: 'Fade' },
  { id: 'pop-out', label: 'Pop Out' },
];

const PEN_TIPS: { id: BoardPenTip; label: string }[] = [
  { id: 'none', label: 'Off' },
  { id: 'stylus', label: 'Pen' },
  { id: 'dot', label: 'Dot' },
  { id: 'spark', label: 'Spark' },
  { id: 'crosshair', label: 'CAD' },
];

export default function BoardInspectorPanel({
  project,
  currentTime,
  selectedItems,
  selectedCameraKfId,
  isConvertingImage = false,
  onUpdateProject,
  onUpdateItem,
  onScaleItems,
  onAlignSelected,
  onGroupSelected,
  onUngroupSelected,
  onCascadeSelectedTiming,
  onToggleLockSelected,
  onConvertImageMode,
  onDuplicateSelected,
  onDeleteSelected,
  onUpdateCameraLive,
  onAddCameraKfAtCurrent,
  onUpdateCameraKf,
  onDeleteCameraKf,
  onSelectCameraKf,
  onFocusCameraOnSelected,
  onResetCameraOverview,
}: BoardInspectorPanelProps) {
  const [tab, setTab] = useState<'item' | 'camera' | 'board'>('item');

  const selectedItem = selectedItems.length === 1 ? selectedItems[0] : null;
  const isMulti = selectedItems.length > 1;
  const activeTab =
    tab === 'camera'
      ? 'camera'
      : tab === 'board'
        ? 'board'
        : selectedItems.length > 0
          ? 'item'
          : 'board';

  const cam = evaluateCameraAt(project, currentTime);
  const sortedKfs = [...(project.cameraKeyframes || [])].sort((a, b) => a.time - b.time);
  const activeKf =
    sortedKfs.find((k) => k.id === selectedCameraKfId) ||
    sortedKfs.find((k) => Math.abs(k.time - currentTime) < 0.15) ||
    null;

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[var(--bg-surface)]">
      {/* Top 3-Tab Inspector Switcher: Item | Camera | Board */}
      <div className="flex items-center gap-1 border-b border-[var(--border-subtle)] px-2.5 py-2">
        {(
          [
            { id: 'item', label: isMulti ? `Group (${selectedItems.length})` : 'Item', icon: Sliders },
            { id: 'camera', label: 'Camera', icon: Video },
            { id: 'board', label: 'Board', icon: Layout },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex flex-1 items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition ${
              activeTab === id
                ? 'bg-[var(--bg-surface-muted)] text-[var(--text-primary)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Icon className={`h-3.5 w-3.5 ${activeTab === id ? 'text-[var(--accent)]' : 'opacity-60'}`} />
            <span className="truncate">{label}</span>
          </button>
        ))}
      </div>

      {/* ==================== CAMERA INSPECTOR TAB ==================== */}
      {activeTab === 'camera' && (
        <div className="studio-scroll flex-1 space-y-4 overflow-y-auto p-3.5">
          {/* Enable Camera & Auto-Director */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={() => onUpdateProject({ cameraEnabled: !project.cameraEnabled })}
              className={`rounded-xl border py-2 text-[11px] font-bold transition ${
                project.cameraEnabled
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
              }`}
            >
              Camera {project.cameraEnabled ? 'ON' : 'OFF'}
            </button>
            <button
              onClick={() => onUpdateProject({ autoFollowCamera: !project.autoFollowCamera })}
              title="Automatically glides & zooms camera to follow whichever item is drawing"
              className={`inline-flex items-center justify-center gap-1 rounded-xl border py-2 text-[11px] font-bold transition ${
                project.autoFollowCamera
                  ? 'border-[var(--accent-2)] bg-[var(--accent-2-soft)] text-[var(--accent-2)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
              }`}
            >
              <Sparkles className="h-3 w-3" />
              Auto-Follow
            </button>
          </div>

          {/* Quick Cinema Shot Actions */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={onAddCameraKfAtCurrent}
              className="inline-flex items-center justify-center gap-1 rounded-xl bg-[var(--accent)] py-2 text-[11px] font-bold text-white shadow-sm hover:bg-[var(--accent-hover)]"
            >
              <Plus className="h-3.5 w-3.5" /> Keyframe Here
            </button>
            <button
              onClick={onResetCameraOverview}
              className="inline-flex items-center justify-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] py-2 text-[11px] font-bold text-[var(--text-primary)] hover:border-[var(--accent)]"
            >
              <Maximize2 className="h-3 w-3" /> Full View
            </button>
          </div>

          {selectedItems.length > 0 && (
            <button
              onClick={onFocusCameraOnSelected}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--accent)]/40 bg-[var(--accent-soft)] py-2 text-xs font-bold text-[var(--accent)] hover:bg-[var(--accent)] hover:text-white"
            >
              <Video className="h-3.5 w-3.5" />
              Focus Camera on Selected ({selectedItems.length})
            </button>
          )}

          {/* Live Camera Lens Sliders */}
          <div className="space-y-3 border-t border-[var(--border-subtle)] pt-3">
            <MiniSlider
              label="Camera Zoom"
              value={Math.round(cam.zoom * 100) / 100}
              suffix="×"
              min={0.3}
              max={5}
              step={0.05}
              onChange={(v) => onUpdateCameraLive({ zoom: v }, true)}
            />
            <MiniSlider
              label="Camera Tilt"
              value={Math.round(cam.rotation)}
              suffix="°"
              min={-45}
              max={45}
              step={1}
              onChange={(v) => onUpdateCameraLive({ rotation: v }, true)}
            />
          </div>

          {/* Active Keyframe Properties */}
          {activeKf && !project.autoFollowCamera && (
            <div className="studio-inset space-y-2.5 rounded-xl p-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-bold text-[var(--accent)]">
                  KEYFRAME @ {activeKf.time.toFixed(2)}s
                </span>
                <button
                  onClick={() => onDeleteCameraKf(activeKf.id)}
                  className="rounded p-1 text-rose-500 hover:bg-rose-500/10"
                  title="Delete keyframe"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <input
                value={activeKf.label || ''}
                onChange={(e) => onUpdateCameraKf(activeKf.id, { label: e.target.value })}
                placeholder="Shot label (e.g. Top-Right Focus)"
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] outline-none"
              />
              <div className="grid grid-cols-4 gap-1">
                {(['smooth', 'snappy', 'linear', 'elastic'] as BoardEasing[]).map((ez) => (
                  <button
                    key={ez}
                    onClick={() => onUpdateCameraKf(activeKf.id, { easing: ez })}
                    className={`rounded-lg py-1 text-[10px] font-bold capitalize ${
                      activeKf.easing === ez
                        ? 'bg-[var(--text-primary)] text-[var(--bg-surface)]'
                        : 'bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {ez}
                  </button>
                ))}
              </div>
              <button
                onClick={() => onUpdateCameraKf(activeKf.id, { hold: !activeKf.hold })}
                className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold ${
                  activeKf.hold
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                }`}
              >
                <span>Instant Cut (Hold Shot)</span>
                <span className="font-mono text-[10px]">{activeKf.hold ? 'CUT' : 'GLIDE'}</span>
              </button>
            </div>
          )}

          {/* Shot Keyframe List */}
          {!project.autoFollowCamera && (
            <div className="space-y-1.5 border-t border-[var(--border-subtle)] pt-3">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Shots ({sortedKfs.length})
              </span>
              <div className="space-y-1">
                {sortedKfs.map((kf, idx) => (
                  <div
                    key={kf.id}
                    onClick={() => onSelectCameraKf(kf.id, kf.time)}
                    className={`flex cursor-pointer items-center justify-between rounded-xl border px-2.5 py-2 text-xs transition ${
                      activeKf?.id === kf.id
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] font-bold text-[var(--accent)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] font-mono text-[9px] font-bold text-white">
                        {idx + 1}
                      </span>
                      <span className="truncate">{kf.label || `Shot ${idx + 1}`}</span>
                    </span>
                    <span className="shrink-0 font-mono text-[10px] opacity-80">
                      {kf.time.toFixed(1)}s · {kf.zoom.toFixed(1)}×
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== BOARD TABLE & SCALE TAB ==================== */}
      {activeTab === 'board' && (
        <div className="studio-scroll flex-1 space-y-4 overflow-y-auto p-3.5">
          {/* Table Size Multiplier ("Bigger Board") */}
          <div className="space-y-1.5">
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Board Table Size
            </span>
            <div className="grid grid-cols-4 gap-1 rounded-xl bg-[var(--bg-surface-muted)] p-1">
              {[1, 1.5, 2, 3].map((sc) => (
                <button
                  key={sc}
                  onClick={() => onUpdateProject({ boardScale: sc })}
                  className={`rounded-lg py-1.5 font-mono text-xs font-bold transition ${
                    (project.boardScale || 1) === sc
                      ? 'bg-[var(--accent)] text-white shadow-sm'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {sc}×
                </button>
              ))}
            </div>
            <p className="font-mono text-[9.5px] text-[var(--text-muted)]">
              Expand table to pack more sections &amp; zoom in with Camera
            </p>
          </div>

          {/* Quick Scale All Items */}
          <div className="space-y-1.5 border-t border-[var(--border-subtle)] pt-3">
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Scale All Board Items
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => onScaleItems('all', 0.8)}
                className="inline-flex items-center justify-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] py-2 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--accent)]"
              >
                <Minimize2 className="h-3.5 w-3.5" /> Smaller (-20%)
              </button>
              <button
                onClick={() => onScaleItems('all', 1.2)}
                className="inline-flex items-center justify-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] py-2 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--accent)]"
              >
                <Maximize2 className="h-3.5 w-3.5" /> Bigger (+20%)
              </button>
            </div>
          </div>

          {/* Aspect Ratio */}
          <div className="space-y-1.5 border-t border-[var(--border-subtle)] pt-3">
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Output Ratio
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {(Object.keys(BOARD_DIMENSIONS) as BoardAspectRatio[]).map((ratio) => (
                <button
                  key={ratio}
                  onClick={() => onUpdateProject({ aspectRatio: ratio })}
                  className={`rounded-xl border px-2.5 py-2 text-left transition ${
                    project.aspectRatio === ratio
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span className="block font-mono text-xs font-bold">{ratio}</span>
                  <span className="block text-[10px] opacity-75">
                    {BOARD_DIMENSIONS[ratio].label.split(' ')[0]}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Board Surface */}
          <div className="space-y-1.5 border-t border-[var(--border-subtle)] pt-3">
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Board Surface
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {(Object.keys(BOARD_BG_STYLES) as BoardBackground[]).map((bg) => {
                const def = BOARD_BG_STYLES[bg];
                return (
                  <button
                    key={bg}
                    onClick={() => onUpdateProject({ background: bg })}
                    className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                      project.background === bg
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                    }`}
                  >
                    <span
                      className="h-4 w-4 shrink-0 rounded-full border border-black/20"
                      style={{ backgroundColor: def.fill }}
                    />
                    <span className="truncate">{def.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Total Video Length */}
          <div className="border-t border-[var(--border-subtle)] pt-3">
            <MiniSlider
              label="Video Length"
              value={project.duration}
              suffix="s"
              min={4}
              max={60}
              step={1}
              onChange={(v) => onUpdateProject({ duration: v })}
            />
          </div>
        </div>
      )}

      {/* ==================== MULTI-SELECT / GROUP TAB ==================== */}
      {activeTab === 'item' && isMulti && (
        <div className="studio-scroll flex-1 space-y-4 overflow-y-auto p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[var(--text-primary)]">
              {selectedItems.length} Items Selected
            </span>
            <div className="flex gap-1">
              <button
                onClick={onDuplicateSelected}
                className="rounded-lg p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={onDeleteSelected}
                className="rounded-lg p-1 text-rose-500 hover:bg-rose-500/10"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={onGroupSelected}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--text-primary)] py-2 text-xs font-bold text-[var(--bg-surface)]"
            >
              <Group className="h-3.5 w-3.5" /> Group
            </button>
            <button
              onClick={onUngroupSelected}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] py-2 text-xs font-bold text-[var(--text-primary)]"
            >
              <Ungroup className="h-3.5 w-3.5" /> Ungroup
            </button>
          </div>

          <button
            onClick={onFocusCameraOnSelected}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] py-2 text-xs font-bold text-white shadow-sm hover:bg-[var(--accent-hover)]"
          >
            <Video className="h-3.5 w-3.5" />
            Focus Camera on Group
          </button>

          <button
            onClick={onCascadeSelectedTiming}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#0F62FE]/40 bg-[#0F62FE]/10 py-2 text-xs font-bold text-[#0F62FE] hover:bg-[#0F62FE] hover:text-white"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Cascade Timing (1 → {selectedItems.length})
          </button>

          {/* Scale Only Selected */}
          <div className="space-y-1.5 border-t border-[var(--border-subtle)] pt-3">
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Resize Selected Only
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => onScaleItems('selected', 0.85)}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] py-1.5 text-xs font-bold text-[var(--text-primary)]"
              >
                -15%
              </button>
              <button
                onClick={() => onScaleItems('selected', 1.15)}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] py-1.5 text-xs font-bold text-[var(--text-primary)]"
              >
                +15%
              </button>
            </div>
          </div>

          {/* Alignment Tools */}
          <div className="space-y-1.5 border-t border-[var(--border-subtle)] pt-3">
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Align
            </span>
            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  ['left', 'Left'],
                  ['center-x', 'Center H'],
                  ['right', 'Right'],
                  ['top', 'Top'],
                  ['center-y', 'Center V'],
                  ['bottom', 'Bottom'],
                ] as const
              ).map(([axis, label]) => (
                <button
                  key={axis}
                  onClick={() => onAlignSelected(axis)}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] py-1.5 text-[10px] font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Lock / Unlock Selected */}
          <div className="grid grid-cols-2 gap-1.5 border-t border-[var(--border-subtle)] pt-3">
            <button
              onClick={() => onToggleLockSelected(true)}
              className="inline-flex items-center justify-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] py-1.5 text-xs font-semibold text-[var(--text-primary)]"
            >
              <Lock className="h-3 w-3" /> Lock All
            </button>
            <button
              onClick={() => onToggleLockSelected(false)}
              className="inline-flex items-center justify-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] py-1.5 text-xs font-semibold text-[var(--text-primary)]"
            >
              <Unlock className="h-3 w-3" /> Unlock All
            </button>
          </div>
        </div>
      )}

      {/* ==================== SINGLE ITEM INSPECTOR ==================== */}
      {activeTab === 'item' && selectedItem && (
        <SingleItemControls
          project={project}
          selectedItem={selectedItem}
          isConvertingImage={isConvertingImage}
          onUpdateItem={onUpdateItem}
          onConvertImageMode={onConvertImageMode}
          onDuplicateSelected={onDuplicateSelected}
          onDeleteSelected={onDeleteSelected}
          onFocusCameraOnSelected={onFocusCameraOnSelected}
        />
      )}
    </div>
  );
}

function SingleItemControls({
  project,
  selectedItem,
  isConvertingImage,
  onUpdateItem,
  onConvertImageMode,
  onDuplicateSelected,
  onDeleteSelected,
  onFocusCameraOnSelected,
}: {
  project: BoardProject;
  selectedItem: BoardItem;
  isConvertingImage: boolean;
  onUpdateItem: (id: string, patch: Partial<BoardItem>) => void;
  onConvertImageMode?: (id: string, targetMode: 'as-is' | 'handdrawn' | 'crisp') => void;
  onDuplicateSelected: () => void;
  onDeleteSelected: () => void;
  onFocusCameraOnSelected: () => void;
}) {
  const update = (patch: Partial<BoardItem>) => onUpdateItem(selectedItem.id, patch);

  const visibleEntrances = ENTRANCES.filter((e) => {
    if (selectedItem.kind === 'text') {
      return ['typewriter', 'pop', 'fade', 'slide-up', 'slide-left', 'slide-right'].includes(e.id);
    }
    if (selectedItem.kind === 'image') {
      return ['pop', 'wipe-right', 'slide-up', 'slide-left', 'slide-right', 'fade'].includes(e.id);
    }
    return e.id !== 'typewriter' && e.id !== 'wipe-right';
  });

  return (
    <div className="studio-scroll flex-1 space-y-3.5 overflow-y-auto p-3.5">
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2.5">
        <input
          value={selectedItem.name}
          onChange={(e) => update({ name: e.target.value })}
          className="min-w-0 flex-1 bg-transparent text-xs font-bold text-[var(--text-primary)] outline-none"
        />
        <div className="flex shrink-0 items-center gap-0.5">
          <button
            onClick={onFocusCameraOnSelected}
            className="rounded-lg p-1 text-[var(--accent)] hover:bg-[var(--accent-soft)]"
            title="Focus Camera on this item"
          >
            <Video className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => update({ locked: !selectedItem.locked })}
            className="rounded-lg p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            title={selectedItem.locked ? 'Unlock' : 'Lock'}
          >
            {selectedItem.locked ? (
              <Lock className="h-3.5 w-3.5 text-[var(--accent)]" />
            ) : (
              <Unlock className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            onClick={onDuplicateSelected}
            className="rounded-lg p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <Copy className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={onDeleteSelected}
            className="rounded-lg p-1 text-rose-500 hover:bg-rose-500/10"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Switch As-Is <-> TraceMotion */}
      {selectedItem.rawImageUrl && onConvertImageMode && (
        <div className="studio-inset space-y-1.5 rounded-xl p-2.5">
          <span className="font-mono text-[9.5px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            {isConvertingImage ? 'Converting…' : 'Image Mode'}
          </span>
          <div className="grid grid-cols-3 gap-1">
            <button
              disabled={isConvertingImage}
              onClick={() => onConvertImageMode(selectedItem.id, 'as-is')}
              className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-[10px] font-bold transition ${
                selectedItem.kind === 'image'
                  ? 'bg-[var(--text-primary)] text-[var(--bg-surface)]'
                  : 'bg-[var(--bg-surface)] text-[var(--text-secondary)]'
              }`}
            >
              <ImageIcon className="h-3 w-3" /> As-Is
            </button>
            <button
              disabled={isConvertingImage}
              onClick={() => onConvertImageMode(selectedItem.id, 'handdrawn')}
              className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-[10px] font-bold transition ${
                selectedItem.kind === 'svg' && selectedItem.entranceStyle === 'hand-sketch'
                  ? 'bg-[var(--accent)] text-white'
                  : 'bg-[var(--bg-surface)] text-[var(--text-secondary)]'
              }`}
            >
              <PenTool className="h-3 w-3" /> Sketch
            </button>
            <button
              disabled={isConvertingImage}
              onClick={() => onConvertImageMode(selectedItem.id, 'crisp')}
              className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-[10px] font-bold transition ${
                selectedItem.kind === 'svg' && selectedItem.entranceStyle !== 'hand-sketch'
                  ? 'bg-[var(--accent-2)] text-white'
                  : 'bg-[var(--bg-surface)] text-[var(--text-secondary)]'
              }`}
            >
              <Ruler className="h-3 w-3" /> Crisp
            </button>
          </div>
        </div>
      )}

      {/* Text Editor */}
      {selectedItem.kind === 'text' && (
        <div className="space-y-2.5">
          <textarea
            rows={2}
            value={selectedItem.text || ''}
            onChange={(e) =>
              update({
                text: e.target.value,
                name: e.target.value.split('\n')[0].slice(0, 20) || 'Text',
              })
            }
            placeholder="Type text here…"
            className="studio-inset w-full resize-none rounded-xl px-3 py-2 text-xs font-semibold text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
          />

          <div className="flex items-center gap-1.5">
            <div className="grid flex-1 grid-cols-3 gap-1 rounded-xl bg-[var(--bg-surface-muted)] p-0.5 text-[10px] font-bold">
              {(['hand', 'sans', 'mono'] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => update({ fontFamily: f })}
                  className={`rounded-lg py-1 capitalize ${
                    selectedItem.fontFamily === f
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
            <div className="flex rounded-xl bg-[var(--bg-surface-muted)] p-0.5">
              {(
                [
                  { id: 'left', icon: AlignLeft },
                  { id: 'center', icon: AlignCenter },
                  { id: 'right', icon: AlignRight },
                ] as const
              ).map(({ id, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => update({ textAlign: id })}
                  className={`rounded-lg p-1.5 ${
                    (selectedItem.textAlign || 'center') === id
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  <Icon className="h-3 w-3" />
                </button>
              ))}
            </div>
          </div>

          <MiniSlider
            label="Font Size"
            value={selectedItem.fontSize || 52}
            suffix="px"
            min={18}
            max={120}
            step={2}
            onChange={(v) => update({ fontSize: v })}
          />
        </div>
      )}

      {/* Image Border / Radius */}
      {selectedItem.kind === 'image' && (
        <div className="space-y-2.5">
          <MiniSlider
            label="Corner Radius"
            value={selectedItem.borderRadius ?? 12}
            suffix="px"
            min={0}
            max={80}
            step={2}
            onChange={(v) => update({ borderRadius: v })}
          />
          <button
            onClick={() => update({ sketchFrame: !selectedItem.sketchFrame })}
            className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold ${
              selectedItem.sketchFrame
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <Frame className="h-3.5 w-3.5" /> Frame Border
            </span>
            <span className="font-mono text-[10px]">{selectedItem.sketchFrame ? 'ON' : 'OFF'}</span>
          </button>
        </div>
      )}

      {/* Transform */}
      <div className="space-y-2.5">
        <div className="grid grid-cols-2 gap-1.5">
          <button
            onClick={() => update({ flipX: !selectedItem.flipX })}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl border py-1.5 text-[11px] font-semibold ${
              selectedItem.flipX
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
            }`}
          >
            <FlipHorizontal2 className="h-3.5 w-3.5" /> Flip H
          </button>
          <button
            onClick={() => update({ flipY: !selectedItem.flipY })}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl border py-1.5 text-[11px] font-semibold ${
              selectedItem.flipY
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
            }`}
          >
            <FlipVertical2 className="h-3.5 w-3.5" /> Flip V
          </button>
        </div>

        <MiniSlider
          label="Rotate"
          value={selectedItem.rotation}
          suffix="°"
          min={-180}
          max={180}
          step={1}
          onChange={(v) => update({ rotation: v })}
        />
      </div>

      {/* Entrance & Exit */}
      <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
        <span className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
          <Sparkles className="h-3 w-3 text-[var(--accent)]" /> Animation
        </span>
        <div className="grid grid-cols-3 gap-1">
          {visibleEntrances.map((ent) => (
            <button
              key={ent.id}
              onClick={() =>
                update({
                  entranceStyle: ent.id,
                  sketchJitter: ent.id === 'hand-sketch',
                })
              }
              className={`rounded-lg border py-1.5 text-[10px] font-bold transition ${
                selectedItem.entranceStyle === ent.id
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
              }`}
            >
              {ent.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-4 gap-1 pt-1">
          {EXITS.filter((ex) =>
            selectedItem.kind === 'image' || selectedItem.kind === 'text'
              ? ex.id !== 'undraw'
              : true
          ).map((ex) => (
            <button
              key={ex.id}
              onClick={() => update({ exitStyle: ex.id })}
              className={`rounded-lg border py-1 text-[10px] font-semibold ${
                selectedItem.exitStyle === ex.id
                  ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
              }`}
            >
              {ex.label}
            </button>
          ))}
        </div>
      </div>

      {/* Timing */}
      <div className="space-y-2.5 border-t border-[var(--border-subtle)] pt-3">
        <MiniSlider
          label="Starts At"
          value={selectedItem.startTime}
          suffix="s"
          min={0}
          max={Math.max(0.5, project.duration - 0.5)}
          step={0.05}
          onChange={(v) =>
            update({ startTime: v, endTime: Math.max(v + 0.4, selectedItem.endTime) })
          }
        />
        <MiniSlider
          label="Speed"
          value={selectedItem.drawDuration}
          suffix="s"
          min={0.2}
          max={6}
          step={0.05}
          onChange={(v) => update({ drawDuration: v })}
        />
      </div>

      {/* Color & Vector Sketch Options */}
      <div className="space-y-2.5 border-t border-[var(--border-subtle)] pt-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {SWATCH_COLORS.map((hex) => (
            <button
              key={hex}
              onClick={() => update({ strokeColor: hex, fillColor: hex })}
              className={`h-5 w-5 rounded-full border-2 transition hover:scale-110 ${
                selectedItem.strokeColor.toLowerCase() === hex.toLowerCase()
                  ? 'border-[var(--accent)] scale-110'
                  : 'border-[var(--border-strong)]'
              }`}
              style={{ backgroundColor: hex }}
            />
          ))}
          <label className="flex h-5 w-5 cursor-pointer items-center justify-center rounded-full border border-dashed border-[var(--border-strong)] text-[10px] text-[var(--text-secondary)]">
            +
            <input
              type="color"
              value={selectedItem.strokeColor}
              onChange={(e) => update({ strokeColor: e.target.value, fillColor: e.target.value })}
              className="sr-only"
            />
          </label>
        </div>

        {(selectedItem.kind === 'svg' || selectedItem.kind === 'freehand') && (
          <>
            <MiniSlider
              label="Line Weight"
              value={selectedItem.strokeWidth}
              suffix="px"
              min={0.8}
              max={10}
              step={0.2}
              onChange={(v) => update({ strokeWidth: v })}
            />
            <div className="flex items-center justify-between gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5">
              <span className="flex items-center gap-1 text-[10px] font-bold text-[var(--text-secondary)]">
                <Crosshair className="h-3 w-3 text-[var(--accent)]" /> Tip
              </span>
              <div className="flex gap-0.5">
                {PEN_TIPS.map((tip) => (
                  <button
                    key={tip.id}
                    onClick={() => update({ penTip: tip.id })}
                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                      selectedItem.penTip === tip.id
                        ? 'bg-[var(--accent)] text-white'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {tip.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => update({ sketchJitter: !selectedItem.sketchJitter })}
                className={`rounded-xl border py-1.5 text-[10px] font-bold ${
                  selectedItem.sketchJitter
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                }`}
              >
                Sketch Boil
              </button>
              <button
                onClick={() => update({ ghostGuide: !selectedItem.ghostGuide })}
                className={`inline-flex items-center justify-center gap-1 rounded-xl border py-1.5 text-[10px] font-bold ${
                  selectedItem.ghostGuide
                    ? 'border-[var(--accent-2)] bg-[var(--accent-2-soft)] text-[var(--accent-2)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                }`}
              >
                <Ghost className="h-3 w-3" /> Guide
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function MiniSlider({
  label,
  value,
  min,
  max,
  step,
  suffix = '',
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  suffix?: string;
  onChange: (v: number) => void;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-[var(--text-secondary)]">{label}</span>
        <span className="font-mono text-[10px] font-bold text-[var(--text-primary)]">
          {value}
          {suffix}
        </span>
      </div>
      <input
        type="range"
        className="studio-slider w-full"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
      />
    </div>
  );
}
