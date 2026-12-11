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
} from 'lucide-react';
import {
  AnimationConfig,
  DrawOrder,
  EasingPreset,
  PlaybackMode,
  TraceSettings,
} from '@/types/motion';
import { EASING_MAP, SWATCH_COLORS } from '@/lib/presets';
import { getPresetTracePatch } from '@/lib/rasterTracer';

interface ControlsPanelProps {
  config: AnimationConfig;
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
];

export default function ControlsPanel({
  config,
  isRaster = false,
  traceSettings,
  onChange,
  onTraceSettingsChange,
}: ControlsPanelProps) {
  return (
    <div className="studio-surface studio-scroll flex h-full flex-col gap-4 overflow-y-auto rounded-2xl p-3.5 max-h-[600px]">
      {/* Quick Straightness / Hand-Drawn Control when an image is uploaded */}
      {isRaster && traceSettings && onTraceSettingsChange && (
        <div className="space-y-2.5 rounded-xl border border-cyan-500/20 bg-cyan-500/[0.04] p-2.5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-cyan-300">
              <Ruler className="h-3 w-3" />
              Line Feel
            </span>
            <div className="flex rounded-lg bg-black/50 p-0.5 text-[10px] font-semibold">
              <button
                onClick={() => {
                  onTraceSettingsChange(getPresetTracePatch('crisp'));
                  onChange({ lineJoin: 'miter', lineCap: 'butt' });
                }}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 transition ${
                  traceSettings.style === 'crisp'
                    ? 'bg-cyan-400 text-zinc-950'
                    : 'text-zinc-400 hover:text-white'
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
                    ? 'bg-violet-400 text-zinc-950'
                    : 'text-zinc-400 hover:text-white'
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

      {/* Stroke & Gradient Swatches */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            <Palette className="h-3.5 w-3.5 text-violet-400" />
            Stroke
          </span>
          <button
            onClick={() => onChange({ useGradient: !config.useGradient })}
            className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold transition ${
              config.useGradient
                ? 'bg-gradient-to-r from-violet-500 to-cyan-400 text-zinc-950'
                : 'border border-white/10 bg-white/[0.04] text-zinc-400 hover:text-white'
            }`}
          >
            Gradient {config.useGradient ? 'ON' : 'OFF'}
          </button>
        </div>

        {config.useGradient ? (
          <div className="grid grid-cols-2 gap-2">
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-black/30 px-2.5 py-1.5 text-xs">
              <span className="text-zinc-400">From</span>
              <input
                type="color"
                value={config.gradientFrom}
                onChange={(e) => onChange({ gradientFrom: e.target.value })}
                className="h-5 w-5 cursor-pointer rounded border-0 bg-transparent"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-black/30 px-2.5 py-1.5 text-xs">
              <span className="text-zinc-400">To</span>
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
                    ? 'border-white scale-110 shadow-[0_0_10px_rgba(255,255,255,0.4)]'
                    : 'border-white/15'
                }`}
                style={{ backgroundColor: hex }}
                aria-label={hex}
              />
            ))}
            <label className="flex h-6 w-6 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-dashed border-white/30 bg-white/5 text-[10px] text-zinc-300">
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

      {/* Fill Reveal & Corner Sharpness */}
      <div className="grid grid-cols-1 gap-2">
        <div className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-black/25 px-3 py-2">
          <span className="flex items-center gap-2 text-xs font-medium text-zinc-200">
            <CornerUpRight className="h-3.5 w-3.5 text-cyan-400" />
            Corners
          </span>
          <div className="flex rounded-lg bg-white/[0.05] p-0.5 text-[10px] font-semibold">
            <button
              onClick={() => onChange({ lineJoin: 'miter', lineCap: 'butt' })}
              className={`rounded-md px-2 py-0.5 transition ${
                config.lineJoin === 'miter' ? 'bg-white text-zinc-950' : 'text-zinc-400 hover:text-white'
              }`}
            >
              Sharp
            </button>
            <button
              onClick={() => onChange({ lineJoin: 'round', lineCap: 'round' })}
              className={`rounded-md px-2 py-0.5 transition ${
                config.lineJoin === 'round' ? 'bg-white text-zinc-950' : 'text-zinc-400 hover:text-white'
              }`}
            >
              Soft
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-black/25 px-3 py-2">
          <span className="flex items-center gap-2 text-xs font-medium text-zinc-200">
            <PaintBucket className="h-3.5 w-3.5 text-amber-400" />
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
                config.fillReveal ? 'bg-violet-500' : 'bg-white/15'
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

      {/* Precision Sliders */}
      <div className="space-y-3 border-t border-white/[0.06] pt-3">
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
              staggerMode: v === 0 ? 'none' : config.staggerMode === 'none' ? 'path' : config.staggerMode,
            })
          }
        />
        <ControlSlider
          label="Neon Glow"
          value={config.glowIntensity}
          min={0}
          max={22}
          step={1}
          onChange={(v) => onChange({ glowIntensity: v })}
        />
      </div>

      {/* Dash Mode */}
      <div className="space-y-2 border-t border-white/[0.06] pt-3">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            <Zap className="h-3.5 w-3.5 text-cyan-400" />
            Stroke Style
          </span>
          <div className="flex rounded-lg bg-black/40 p-0.5 text-[11px] ring-1 ring-white/[0.06]">
            <button
              onClick={() => onChange({ dashMode: 'exact' })}
              className={`rounded-md px-2 py-0.5 font-semibold transition ${
                config.dashMode === 'exact' ? 'bg-white/15 text-white' : 'text-zinc-400'
              }`}
            >
              Full
            </button>
            <button
              onClick={() => onChange({ dashMode: 'segments' })}
              className={`rounded-md px-2 py-0.5 font-semibold transition ${
                config.dashMode === 'segments' ? 'bg-violet-500 text-white' : 'text-zinc-400'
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
      <div className="space-y-2 border-t border-white/[0.06] pt-3">
        <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
          <Sparkles className="h-3.5 w-3.5 text-fuchsia-400" />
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
                    ? 'border-violet-400/70 bg-violet-500/20 text-white'
                    : 'border-white/[0.06] bg-white/[0.02] text-zinc-400 hover:border-white/15 hover:text-zinc-200'
                }`}
              >
                <svg width="24" height="20" viewBox="0 0 24 20" fill="none">
                  <path
                    d={item.path}
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
                <span className="text-[9px] font-medium">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Playback Mode */}
      <div className="space-y-2 border-t border-white/[0.06] pt-3">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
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
                  ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200'
                  : 'border-white/[0.07] bg-white/[0.02] text-zinc-400 hover:text-white'
              }`}
            >
              <Icon className="h-3 w-3" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Draw Sequence Order */}
      <div className="space-y-2 border-t border-white/[0.06] pt-3">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
          Sequence
        </span>
        <div className="grid grid-cols-5 gap-1">
          {DRAW_ORDERS.map((ord) => (
            <button
              key={ord.id}
              onClick={() => onChange({ drawOrder: ord.id })}
              className={`rounded-lg border py-1.5 text-[10px] font-semibold transition ${
                config.drawOrder === ord.id
                  ? 'border-white/30 bg-white text-zinc-950'
                  : 'border-white/[0.07] bg-white/[0.02] text-zinc-400 hover:text-white'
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
        <span className="font-medium text-zinc-400">{label}</span>
        <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-zinc-200">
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
