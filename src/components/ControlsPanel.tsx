'use client';

import React from 'react';
import {
  Sparkles,
  Repeat,
  ArrowRightLeft,
  Play,
  Palette,
  PaintBucket,
  Zap,
  CornerUpRight,
  Ruler,
  PenTool,
  Ghost,
  Rewind,
  Crosshair,
} from 'lucide-react';
import {
  AnimationConfig,
  DrawOrder,
  EasingPreset,
  PenTipStyle,
  PlaybackMode,
  TraceSettings,
} from '@/types/motion';
import { EASING_MAP, SWATCH_COLORS } from '@/lib/presets';
import { getPresetTracePatch } from '@/lib/rasterTracer';

interface ControlsPanelProps {
  config: AnimationConfig;
  extractedColors?: string[];
  isRaster?: boolean;
  traceSettings?: TraceSettings;
  onChange: (patch: Partial<AnimationConfig>) => void;
  onTraceSettingsChange?: (patch: Partial<TraceSettings>) => void;
}

const DRAW_ORDERS: { id: DrawOrder; label: string }[] = [
  { id: 'original', label: 'Auto' },
  { id: 'cluster', label: 'Group' },
  { id: 'largest-first', label: 'Major' },
  { id: 'left-to-right', label: 'L → R' },
  { id: 'center-out', label: 'Radial' },
  { id: 'custom', label: 'Click' },
];

const PEN_TIPS: { id: PenTipStyle; label: string }[] = [
  { id: 'none', label: 'Off' },
  { id: 'dot', label: 'Nib' },
  { id: 'spark', label: 'Spark' },
  { id: 'crosshair', label: 'CAD' },
];

export default function ControlsPanel({
  config,
  extractedColors = [],
  isRaster = false,
  traceSettings,
  onChange,
  onTraceSettingsChange,
}: ControlsPanelProps) {
  return (
    <div className="studio-card studio-scroll flex h-full flex-col gap-4 overflow-y-auto rounded-2xl p-3.5 max-h-[620px]">
      {/* Line Feel / Straightness for Raster Uploads */}
      {isRaster && traceSettings && onTraceSettingsChange && (
        <div className="studio-inset space-y-2.5 rounded-xl p-2.5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--accent)]">
              <Ruler className="h-3 w-3" />
              Line Feel
            </span>
            <div className="flex rounded-lg bg-[var(--bg-surface)] p-0.5 text-[10px] font-semibold">
              <button
                onClick={() => {
                  onTraceSettingsChange(getPresetTracePatch('crisp'));
                  onChange({ lineJoin: 'miter', lineCap: 'butt' });
                }}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 transition ${
                  traceSettings.style === 'crisp'
                    ? 'bg-[var(--accent)] text-white'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Ruler className="h-2.5 w-2.5" />
                Crisp
              </button>
              <button
                onClick={() => {
                  onTraceSettingsChange(getPresetTracePatch('handdrawn'));
                  onChange({ lineJoin: 'round', lineCap: 'round' });
                }}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 transition ${
                  traceSettings.style === 'handdrawn'
                    ? 'bg-[var(--text-primary)] text-[var(--bg-surface)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <PenTool className="h-2.5 w-2.5" />
                Sketch
              </button>
            </div>
          </div>
          <ControlSlider
            label="Straightness"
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
        </div>
      )}

      {/* Stroke Color + Auto-Extracted Brand Palette */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            <Palette className="h-3.5 w-3.5 text-[var(--accent)]" />
            Ink Color
          </span>
          <button
            onClick={() => onChange({ useGradient: !config.useGradient })}
            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold transition ${
              config.useGradient
                ? 'bg-[var(--accent)] text-white'
                : 'border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Dual Tone {config.useGradient ? 'ON' : 'OFF'}
          </button>
        </div>

        {/* Auto-extracted colors from uploaded logo! */}
        {extractedColors.length > 0 && !config.useGradient && (
          <div className="flex items-center gap-1.5 rounded-xl bg-[var(--bg-surface-muted)] px-2.5 py-1.5">
            <span className="font-mono text-[9px] font-bold uppercase text-[var(--text-muted)]">
              Logo
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {extractedColors.map((hex) => (
                <button
                  key={`ext-${hex}`}
                  onClick={() => onChange({ strokeColor: hex, fillColor: hex })}
                  className="h-5 w-5 rounded-full border border-[var(--border-strong)] transition hover:scale-110"
                  style={{ backgroundColor: hex }}
                  title={`Extracted ${hex}`}
                />
              ))}
            </div>
          </div>
        )}

        {config.useGradient ? (
          <div className="grid grid-cols-2 gap-2">
            <label className="studio-inset flex cursor-pointer items-center justify-between rounded-xl px-2.5 py-1.5 text-xs">
              <span className="text-[var(--text-secondary)]">Start</span>
              <input
                type="color"
                value={config.gradientFrom}
                onChange={(e) => onChange({ gradientFrom: e.target.value })}
                className="h-5 w-5 cursor-pointer rounded border-0 bg-transparent"
              />
            </label>
            <label className="studio-inset flex cursor-pointer items-center justify-between rounded-xl px-2.5 py-1.5 text-xs">
              <span className="text-[var(--text-secondary)]">End</span>
              <input
                type="color"
                value={config.gradientTo}
                onChange={(e) => onChange({ gradientTo: e.target.value })}
                className="h-5 w-5 cursor-pointer rounded border-0 bg-transparent"
              />
            </label>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5">
            {SWATCH_COLORS.map((hex) => (
              <button
                key={hex}
                onClick={() => onChange({ strokeColor: hex, fillColor: hex })}
                className={`h-6 w-6 rounded-full border-2 transition hover:scale-110 ${
                  config.strokeColor.toLowerCase() === hex.toLowerCase()
                    ? 'border-[var(--accent)] scale-110'
                    : 'border-[var(--border-strong)]'
                }`}
                style={{ backgroundColor: hex }}
                aria-label={hex}
              />
            ))}
            <label className="flex h-6 w-6 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-dashed border-[var(--border-strong)] text-[11px] text-[var(--text-secondary)]">
              +
              <input
                type="color"
                value={config.strokeColor}
                onChange={(e) => onChange({ strokeColor: e.target.value })}
                className="sr-only"
              />
            </label>
          </div>
        )}
      </div>

      {/* Unexpected Pro Effects: Ghost Blueprint, Pen Tip Follower, Reverse, Fill, Corners */}
      <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
        <div className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2">
          <span className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
            <Crosshair className="h-3.5 w-3.5 text-[var(--accent)]" />
            Pen Tip
          </span>
          <div className="flex rounded-lg bg-[var(--bg-surface-muted)] p-0.5 text-[10px] font-semibold">
            {PEN_TIPS.map((tip) => (
              <button
                key={tip.id}
                onClick={() => onChange({ penTip: tip.id })}
                className={`rounded-md px-2 py-0.5 transition ${
                  config.penTip === tip.id
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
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
            onClick={() => onChange({ ghostGuide: !config.ghostGuide })}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl border py-2 text-[11px] font-semibold transition ${
              config.ghostGuide
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Ghost className="h-3.5 w-3.5" />
            Blueprint
          </button>
          <button
            onClick={() => onChange({ reverse: !config.reverse })}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl border py-2 text-[11px] font-semibold transition ${
              config.reverse
                ? 'border-[var(--accent-2)] bg-[var(--accent-2-soft)] text-[var(--accent-2)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Rewind className="h-3.5 w-3.5" />
            Reverse
          </button>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2">
          <span className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
            <CornerUpRight className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
            Corners
          </span>
          <div className="flex rounded-lg bg-[var(--bg-surface-muted)] p-0.5 text-[10px] font-semibold">
            <button
              onClick={() => onChange({ lineJoin: 'miter', lineCap: 'butt' })}
              className={`rounded-md px-2 py-0.5 transition ${
                config.lineJoin === 'miter'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              Sharp
            </button>
            <button
              onClick={() => onChange({ lineJoin: 'round', lineCap: 'round' })}
              className={`rounded-md px-2 py-0.5 transition ${
                config.lineJoin === 'round'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              Soft
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2">
          <span className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
            <PaintBucket className="h-3.5 w-3.5 text-[var(--accent-3)]" />
            Fill Reveal
          </span>
          <div className="flex items-center gap-2">
            {config.fillReveal && (
              <input
                type="color"
                value={config.fillColor}
                onChange={(e) => onChange({ fillColor: e.target.value })}
                className="h-5 w-5 cursor-pointer rounded border-0 bg-transparent"
              />
            )}
            <button
              onClick={() => onChange({ fillReveal: !config.fillReveal })}
              className={`relative h-5 w-9 rounded-full transition ${
                config.fillReveal ? 'bg-[var(--accent)]' : 'bg-[var(--border-strong)]'
              }`}
            >
              <span
                className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${
                  config.fillReveal ? 'left-4.5' : 'left-0.5'
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      {/* Sliders */}
      <div className="space-y-3 border-t border-[var(--border-subtle)] pt-3">
        <ControlSlider
          label="Thickness"
          value={config.strokeWidth}
          suffix="px"
          min={0.3}
          max={10}
          step={0.1}
          onChange={(v) => onChange({ strokeWidth: v })}
        />
        <ControlSlider
          label="Duration"
          value={config.duration}
          suffix="s"
          min={0.4}
          max={6}
          step={0.1}
          onChange={(v) => onChange({ duration: v })}
        />
        <ControlSlider
          label="Stagger"
          value={config.stagger}
          suffix="ms"
          min={0}
          max={400}
          step={15}
          onChange={(v) =>
            onChange({
              stagger: v,
              staggerMode:
                v === 0 ? 'none' : config.staggerMode === 'none' ? 'path' : config.staggerMode,
            })
          }
        />
        <ControlSlider
          label="Soft Glow"
          value={config.glowIntensity}
          min={0}
          max={20}
          step={1}
          onChange={(v) => onChange({ glowIntensity: v })}
        />
      </div>

      {/* Dash Mode */}
      <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            <Zap className="h-3.5 w-3.5 text-[var(--accent-2)]" />
            Stroke Style
          </span>
          <div className="flex rounded-lg bg-[var(--bg-surface-muted)] p-0.5 text-[11px]">
            <button
              onClick={() => onChange({ dashMode: 'exact' })}
              className={`rounded-md px-2 py-0.5 font-semibold transition ${
                config.dashMode === 'exact'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              Full
            </button>
            <button
              onClick={() => onChange({ dashMode: 'segments' })}
              className={`rounded-md px-2 py-0.5 font-semibold transition ${
                config.dashMode === 'segments'
                  ? 'bg-[var(--accent)] text-white'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              Chase
            </button>
          </div>
        </div>
        {config.dashMode === 'segments' && (
          <ControlSlider
            label="Segments"
            value={config.segmentCount}
            min={1}
            max={8}
            step={1}
            onChange={(v) => onChange({ segmentCount: v })}
          />
        )}
      </div>

      {/* Visual Easing Curve Buttons */}
      <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
        <span className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
          <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
          Easing
        </span>
        <div className="grid grid-cols-5 gap-1">
          {(Object.keys(EASING_MAP) as EasingPreset[]).map((key) => {
            const item = EASING_MAP[key];
            const active = config.easingPreset === key;
            return (
              <button
                key={key}
                onClick={() => onChange({ easingPreset: key })}
                title={item.label}
                className={`flex flex-col items-center gap-1 rounded-xl border py-2 transition ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <svg width="24" height="20" viewBox="0 0 24 20" fill="none">
                  <path d={item.path} stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
                <span className="text-[9px] font-semibold">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Playback Mode */}
      <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
        <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
          Playback
        </span>
        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              { id: 'once', label: 'Once', icon: Play },
              { id: 'loop', label: 'Loop', icon: Repeat },
              { id: 'pingpong', label: 'Breath', icon: ArrowRightLeft },
            ] as { id: PlaybackMode; label: string; icon: typeof Play }[]
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => onChange({ playback: id })}
              className={`inline-flex items-center justify-center gap-1 rounded-xl border py-1.5 text-[11px] font-semibold transition ${
                config.playback === id
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className="h-3 w-3" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Draw Sequence Order */}
      <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
        <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
          Sequence
        </span>
        <div className="grid grid-cols-3 gap-1">
          {DRAW_ORDERS.map((ord) => (
            <button
              key={ord.id}
              onClick={() => onChange({ drawOrder: ord.id })}
              className={`rounded-lg border py-1.5 text-[10px] font-semibold transition ${
                config.drawOrder === ord.id
                  ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {ord.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function ControlSlider({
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
