'use client';

import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  Sparkles,
  ChevronDown,
  ChevronRight,
  Layers,
  SlidersHorizontal,
  CheckSquare,
  FlipHorizontal2,
  CircleDot,
  Ruler,
  PenTool,
  Wand2,
} from 'lucide-react';
import { ParsedSvgDoc, TraceQuality, TraceSettings, TraceStyle } from '@/types/motion';
import { getPresetTracePatch } from '@/lib/rasterTracer';

interface PathInspectorPanelProps {
  doc: ParsedSvgDoc;
  noiseSensitivity: number;
  showExcluded: boolean;
  hoveredPathId: string | null;
  hoveredClusterId: string | null;
  traceSettings: TraceSettings;
  isTracing: boolean;
  onTogglePath: (pathId: string) => void;
  onToggleCluster: (clusterId: string) => void;
  onHoverPath: (pathId: string | null) => void;
  onHoverCluster: (clusterId: string | null) => void;
  onCleanSpecks: () => void;
  onSelectAll: () => void;
  onInvertSelection: () => void;
  onNoiseSensitivityChange: (value: number) => void;
  onToggleShowExcluded: () => void;
  onTraceSettingsChange: (next: Partial<TraceSettings>) => void;
}

export default function PathInspectorPanel({
  doc,
  noiseSensitivity,
  showExcluded,
  hoveredPathId,
  hoveredClusterId,
  traceSettings,
  isTracing,
  onTogglePath,
  onToggleCluster,
  onHoverPath,
  onHoverCluster,
  onCleanSpecks,
  onSelectAll,
  onInvertSelection,
  onNoiseSensitivityChange,
  onToggleShowExcluded,
  onTraceSettingsChange,
}: PathInspectorPanelProps) {
  const [tab, setTab] = useState<'paths' | 'trace'>('paths');
  const [expandedClusters, setExpandedClusters] = useState<Record<string, boolean>>({});

  const activeCount = doc.paths.filter((p) => p.included).length;
  const speckCount = doc.paths.filter((p) => p.isNoise).length;
  const isRaster = doc.sourceType === 'raster';

  const activeTab = isRaster ? tab : 'paths';

  const toggleExpand = (clusterId: string) => {
    setExpandedClusters((prev) => ({ ...prev, [clusterId]: !prev[clusterId] }));
  };

  return (
    <div className="studio-card flex h-full flex-col rounded-2xl">
      {/* Header / Tab Switcher */}
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-3.5 py-2.5">
        <div className="flex items-center gap-1 rounded-xl bg-[var(--bg-surface-muted)] p-0.5">
          <button
            onClick={() => setTab('paths')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
              activeTab === 'paths'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            Paths
          </button>
          {isRaster && (
            <button
              onClick={() => setTab('trace')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                activeTab === 'trace'
                  ? 'bg-[var(--accent)] text-white shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Geometry
            </button>
          )}
        </div>

        <span className="rounded-md bg-[var(--bg-surface-muted)] px-2 py-0.5 font-mono text-[11px] text-[var(--text-secondary)]">
          <strong className="text-[var(--text-primary)]">{activeCount}</strong>/{doc.paths.length}
        </span>
      </div>

      {activeTab === 'trace' && isRaster ? (
        <div className="studio-scroll space-y-4 overflow-y-auto p-3.5 max-h-[540px]">
          {doc.rawImageUrl && (
            <div className="studio-inset flex items-center gap-3 rounded-xl p-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={doc.rawImageUrl}
                alt={doc.name}
                className="h-11 w-11 rounded-lg bg-white/80 object-contain p-1"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-[var(--text-primary)]">{doc.name}</p>
                <p className="font-mono text-[10px] text-[var(--accent)]">
                  {isTracing ? 'Tracing…' : `HD Vector · ${traceSettings.quality.toUpperCase()}`}
                </p>
              </div>
            </div>
          )}

          {/* Line Style */}
          <div className="space-y-1.5">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Line Geometry
            </span>
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-[var(--bg-surface-muted)] p-1">
              {(
                [
                  { id: 'crisp', label: 'Crisp', icon: Ruler },
                  { id: 'balanced', label: 'Balanced', icon: Wand2 },
                  { id: 'handdrawn', label: 'Sketch', icon: PenTool },
                ] as { id: TraceStyle; label: string; icon: typeof Ruler }[]
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => onTraceSettingsChange(getPresetTracePatch(id))}
                  className={`inline-flex flex-col items-center gap-1 rounded-lg py-1.5 text-[10px] font-semibold transition ${
                    traceSettings.style === id
                      ? 'bg-[var(--accent)] text-white shadow-sm'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>
          </div>

          <SliderRow
            label="Line Straightness"
            value={traceSettings.straightness}
            suffix="%"
            min={0}
            max={100}
            step={2}
            onChange={(v) =>
              onTraceSettingsChange({
                straightness: v,
                style: v >= 68 ? 'crisp' : v <= 18 ? 'handdrawn' : 'balanced',
              })
            }
          />

          <div className="space-y-1.5">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Small Text Detail
            </span>
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-[var(--bg-surface-muted)] p-1">
              {(
                [
                  { id: 'fast', label: 'Fast' },
                  { id: 'hd', label: 'HD' },
                  { id: 'ultra', label: 'Ultra' },
                ] as { id: TraceQuality; label: string }[]
              ).map(({ id, label }) => (
                <button
                  key={id}
                  onClick={() => onTraceSettingsChange({ quality: id })}
                  className={`rounded-lg py-1.5 text-[11px] font-semibold transition ${
                    traceSettings.quality === id
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1 rounded-xl bg-[var(--bg-surface-muted)] p-1">
            {(['silhouette', 'edges'] as const).map((m) => (
              <button
                key={m}
                onClick={() => onTraceSettingsChange({ mode: m })}
                className={`rounded-lg py-1.5 text-xs font-semibold capitalize transition ${
                  traceSettings.mode === m
                    ? 'bg-[var(--text-primary)] text-[var(--bg-surface)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <SliderRow
            label="Threshold"
            value={traceSettings.threshold}
            min={20}
            max={240}
            step={2}
            onChange={(v) => onTraceSettingsChange({ threshold: v })}
          />
          <SliderRow
            label="Curve Smooth"
            value={Math.round(traceSettings.smoothing * 100)}
            suffix="%"
            min={0}
            max={100}
            step={5}
            onChange={(v) => onTraceSettingsChange({ smoothing: v / 100 })}
          />
          <SliderRow
            label="Simplify"
            value={traceSettings.simplify}
            min={0.3}
            max={3.5}
            step={0.1}
            onChange={(v) => onTraceSettingsChange({ simplify: v })}
          />

          <button
            onClick={() => onTraceSettingsChange({ invert: !traceSettings.invert })}
            className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold transition ${
              traceSettings.invert
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
            }`}
          >
            <span>Invert Mask</span>
            <span className="font-mono text-[10px] uppercase">
              {traceSettings.invert ? 'ON' : 'OFF'}
            </span>
          </button>
        </div>
      ) : (
        <>
          <div className="space-y-2.5 border-b border-[var(--border-subtle)] p-3">
            <div className="flex items-center gap-1.5">
              <button
                onClick={onCleanSpecks}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-2.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[var(--accent-hover)]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Clean Specks
                {speckCount > 0 && (
                  <span className="rounded-full bg-black/20 px-1.5 py-0.5 font-mono text-[10px]">
                    {speckCount}
                  </span>
                )}
              </button>

              <button
                onClick={onToggleShowExcluded}
                title="Show excluded paths as ghosts"
                className={`rounded-xl border p-2 transition ${
                  showExcluded
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {showExcluded ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              </button>
            </div>

            <SliderRow
              label="Dot Filter"
              value={noiseSensitivity}
              suffix="%"
              min={0}
              max={80}
              step={2}
              onChange={onNoiseSensitivityChange}
            />

            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={onSelectAll}
                className="inline-flex items-center justify-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] py-1.5 text-[11px] font-semibold text-[var(--text-secondary)] transition hover:text-[var(--text-primary)]"
              >
                <CheckSquare className="h-3 w-3" /> All
              </button>
              <button
                onClick={onInvertSelection}
                className="inline-flex items-center justify-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] py-1.5 text-[11px] font-semibold text-[var(--text-secondary)] transition hover:text-[var(--text-primary)]"
              >
                <FlipHorizontal2 className="h-3 w-3" /> Invert
              </button>
            </div>
          </div>

          <div className="studio-scroll flex-1 space-y-1.5 overflow-y-auto p-2.5 max-h-[390px] lg:max-h-[430px]">
            {doc.clusters.map((cluster) => {
              const clusterPaths = cluster.pathIds
                .map((id) => doc.paths.find((p) => p.id === id))
                .filter((p): p is NonNullable<typeof p> => Boolean(p));

              const includedInCluster = clusterPaths.filter((p) => p.included).length;
              const allIncluded = includedInCluster === clusterPaths.length;
              const expanded = expandedClusters[cluster.id] ?? clusterPaths.length <= 3;
              const isClusterHovered = hoveredClusterId === cluster.id;

              return (
                <div
                  key={cluster.id}
                  onMouseEnter={() => onHoverCluster(cluster.id)}
                  onMouseLeave={() => onHoverCluster(null)}
                  className={`rounded-xl border transition ${
                    isClusterHovered
                      ? 'border-[var(--accent-2)] bg-[var(--accent-2-soft)]'
                      : cluster.isNoiseCluster
                        ? 'border-rose-500/25 bg-rose-500/[0.04]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 px-2.5 py-2">
                    <button
                      onClick={() => toggleExpand(cluster.id)}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      {expanded ? (
                        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                      )}
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: cluster.color }}
                      />
                      <span className="truncate text-xs font-bold text-[var(--text-primary)]">
                        {cluster.name}
                      </span>
                      <span className="rounded bg-[var(--bg-surface-muted)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
                        {includedInCluster}/{clusterPaths.length}
                      </span>
                    </button>

                    <button
                      onClick={() => onToggleCluster(cluster.id)}
                      title={allIncluded ? 'Exclude group' : 'Include group'}
                      className={`rounded-lg p-1.5 transition ${
                        includedInCluster > 0
                          ? 'bg-[var(--bg-surface-muted)] text-[var(--text-primary)]'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {includedInCluster > 0 ? (
                        <Eye className="h-3.5 w-3.5" />
                      ) : (
                        <EyeOff className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>

                  {expanded && (
                    <div className="space-y-0.5 border-t border-[var(--border-subtle)] px-2 py-1.5">
                      {clusterPaths.map((p) => {
                        const isPathHover = hoveredPathId === p.id;
                        return (
                          <button
                            key={p.id}
                            onClick={() => onTogglePath(p.id)}
                            onMouseEnter={(e) => {
                              e.stopPropagation();
                              onHoverCluster(null);
                              onHoverPath(p.id);
                            }}
                            onMouseLeave={() => onHoverPath(null)}
                            className={`flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-[11px] transition ${
                              isPathHover
                                ? 'bg-[var(--accent-2-soft)] text-[var(--accent-2)]'
                                : p.included
                                  ? 'text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]'
                                  : 'text-[var(--text-muted)] line-through hover:bg-[var(--bg-surface-muted)]'
                            }`}
                          >
                            <span className="flex min-w-0 items-center gap-1.5">
                              <CircleDot
                                className={`h-3 w-3 shrink-0 ${
                                  p.isNoise
                                    ? 'text-rose-500'
                                    : p.isHole
                                      ? 'text-amber-600'
                                      : p.included
                                        ? 'text-[var(--accent)]'
                                        : 'text-[var(--text-muted)]'
                                }`}
                              />
                              <span className="truncate">{p.label}</span>
                              {p.isHole && (
                                <span className="rounded bg-amber-500/15 px-1 text-[9px] font-bold uppercase text-amber-600 no-underline">
                                  Hole
                                </span>
                              )}
                              {p.isNoise && (
                                <span className="rounded bg-rose-500/15 px-1 text-[9px] font-bold uppercase text-rose-500 no-underline">
                                  Dot
                                </span>
                              )}
                            </span>

                            <span className="shrink-0 font-mono text-[10px] text-[var(--text-muted)]">
                              {Math.round(p.relativeLength * 100)}%
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

function SliderRow({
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
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-medium text-[var(--text-secondary)]">{label}</span>
        <span className="rounded bg-[var(--bg-surface-muted)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--text-primary)]">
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
