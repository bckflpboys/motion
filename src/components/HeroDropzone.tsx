'use client';

import React, { useRef, useState } from 'react';
import {
  Upload,
  Sparkles,
  ArrowDown,
  RefreshCw,
  Ruler,
  PenTool,
  Layers,
} from 'lucide-react';
import { AnimationConfig, ParsedSvgDoc, TraceSettings } from '@/types/motion';
import { SAMPLE_LOGOS } from '@/lib/sampleLogos';
import { getPresetTracePatch } from '@/lib/rasterTracer';
import MotionSvgRenderer from './MotionSvgRenderer';

interface HeroDropzoneProps {
  doc: ParsedSvgDoc | null;
  config: AnimationConfig;
  traceSettings: TraceSettings;
  activeSampleId: string | null;
  replayKey: number;
  isTracing: boolean;
  error: string | null;
  onFileUpload: (file: File) => void;
  onSelectSample: (sampleId: string) => void;
  onTraceSettingsChange: (patch: Partial<TraceSettings>) => void;
  onReplay: () => void;
  onJumpToStudio: () => void;
}

export default function HeroDropzone({
  doc,
  config,
  traceSettings,
  activeSampleId,
  replayKey,
  isTracing,
  error,
  onFileUpload,
  onSelectSample,
  onTraceSettingsChange,
  onReplay,
  onJumpToStudio,
}: HeroDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onFileUpload(file);
  };

  const primaryGlow = config.useGradient ? config.gradientFrom : config.strokeColor;
  const secondaryGlow = config.useGradient ? config.gradientTo : '#22D3EE';

  return (
    <section className="relative overflow-hidden border-b border-white/[0.06]">
      {/* Dynamic color-synced atmospheric bloom */}
      <div
        className="pointer-events-none absolute -top-44 left-1/2 h-[440px] w-[860px] -translate-x-1/2 rounded-full opacity-20 blur-[130px] transition-all duration-700"
        style={{
          background: `radial-gradient(circle, ${primaryGlow} 0%, ${secondaryGlow} 52%, transparent 74%)`,
        }}
      />

      <div className="relative mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-5 py-12 lg:grid-cols-12 lg:py-16">
        {/* Left: Crisp Visual Entry + Tactile Upload Zone */}
        <div className="space-y-6 lg:col-span-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[11px] font-medium text-zinc-300 backdrop-blur-md">
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: secondaryGlow }}
            />
            <span>HD Vectorizer · Live Motion Studio</span>
          </div>

          <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-[52px] lg:leading-[1.04]">
            Logo in.
            <br />
            <span
              className="bg-clip-text text-transparent"
              style={{
                backgroundImage: `linear-gradient(120deg, #ffffff 10%, ${primaryGlow} 55%, ${secondaryGlow} 100%)`,
              }}
            >
              Motion out.
            </span>
          </h1>

          {/* Tactile Drag & Drop Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            onClick={() => inputRef.current?.click()}
            className={`group relative cursor-pointer overflow-hidden rounded-2xl border transition-all duration-200 ${
              dragging
                ? 'border-cyan-400 bg-cyan-500/12 scale-[1.01] shadow-[0_0_40px_rgba(34,211,238,0.2)]'
                : 'border-white/12 bg-white/[0.03] hover:border-violet-400/50 hover:bg-white/[0.05]'
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".svg,image/svg+xml,image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onFileUpload(file);
                e.target.value = '';
              }}
            />

            <div className="flex items-center justify-between gap-4 p-4 sm:p-5">
              <div className="flex items-center gap-3.5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500/25 via-fuchsia-500/15 to-cyan-500/20 text-white ring-1 ring-white/15 transition duration-200 group-hover:scale-105 group-hover:ring-violet-400/50">
                  {isTracing ? (
                    <RefreshCw className="h-5 w-5 animate-spin text-cyan-300" />
                  ) : (
                    <Upload className="h-5 w-5" />
                  )}
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">
                    {isTracing ? 'Tracing HD contours…' : 'Drop logo or image'}
                  </p>
                  <div className="mt-1 flex items-center gap-1.5">
                    {['SVG', 'PNG', 'JPG', 'WEBP'].map((fmt) => (
                      <span
                        key={fmt}
                        className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[9px] font-semibold text-zinc-400"
                      >
                        {fmt}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <span className="rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-zinc-950 transition group-hover:bg-violet-200">
                Upload
              </span>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-300">
              {error}
            </div>
          )}

          {/* Sample Switcher Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
              Samples
            </span>
            {SAMPLE_LOGOS.map((sample) => {
              const active = activeSampleId === sample.id;
              return (
                <button
                  key={sample.id}
                  onClick={() => onSelectSample(sample.id)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                    active
                      ? 'bg-white text-zinc-950 shadow-sm'
                      : 'border border-white/10 bg-white/[0.02] text-zinc-400 hover:border-white/25 hover:text-white'
                  }`}
                >
                  {sample.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Framed Pro Monitor Stage */}
        <div className="lg:col-span-7">
          <div className="studio-surface relative overflow-hidden rounded-3xl">
            {/* Monitor Top Bar */}
            <div className="flex items-center justify-between border-b border-white/[0.06] bg-black/30 px-4 py-2.5">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                {doc && (
                  <span className="ml-2 flex items-center gap-1.5 font-mono text-[11px] text-zinc-400">
                    <Layers className="h-3 w-3 text-violet-400" />
                    <span className="max-w-[160px] truncate text-zinc-200">{doc.name}</span>
                    <span className="text-zinc-600">·</span>
                    <span>{doc.paths.filter((p) => p.included).length} paths</span>
                  </span>
                )}
              </div>

              {/* Instant Crisp vs Hand-Drawn Toggle right on Hero when raster uploaded */}
              {doc?.sourceType === 'raster' ? (
                <div className="flex items-center gap-1 rounded-full border border-white/10 bg-black/50 p-0.5 text-[10px] font-semibold">
                  <button
                    onClick={() => onTraceSettingsChange(getPresetTracePatch('crisp'))}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 transition ${
                      traceSettings.style === 'crisp'
                        ? 'bg-cyan-400 text-zinc-950'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    <Ruler className="h-2.5 w-2.5" />
                    Crisp
                  </button>
                  <button
                    onClick={() => onTraceSettingsChange(getPresetTracePatch('handdrawn'))}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 transition ${
                      traceSettings.style === 'handdrawn'
                        ? 'bg-violet-400 text-zinc-950'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    <PenTool className="h-2.5 w-2.5" />
                    Sketch
                  </button>
                </div>
              ) : (
                <span className="inline-flex items-center gap-1 font-mono text-[10px] text-emerald-400">
                  <Sparkles className="h-3 w-3" /> LIVE
                </span>
              )}
            </div>

            {/* Live Stage */}
            <div className="canvas-aurora relative flex aspect-[16/10] w-full items-center justify-center p-8 sm:p-10">
              {doc && (
                <div className="flex h-full w-full items-center justify-center">
                  <MotionSvgRenderer
                    doc={doc}
                    config={config}
                    replayKey={replayKey}
                    interactiveTrigger="click"
                    className="max-h-[250px] max-w-[92%]"
                  />
                </div>
              )}

              {/* Bottom Floating Pill Controls */}
              <div className="absolute bottom-3.5 right-3.5 flex items-center gap-2">
                <button
                  onClick={onReplay}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/65 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-md transition hover:border-violet-400/60 hover:bg-violet-500/20"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Replay
                </button>
                <button
                  onClick={onJumpToStudio}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-zinc-950 shadow-lg transition hover:bg-violet-200"
                >
                  Studio
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
