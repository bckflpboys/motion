'use client';

import React, { useRef, useState } from 'react';
import {
  Upload,
  ArrowDown,
  RefreshCw,
  Ruler,
  PenTool,
  Layers,
  ClipboardPaste,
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
  isDarkTheme: boolean;
  onFileUpload: (file: File) => void;
  onSelectSample: (sampleId: string) => void;
  onTraceSettingsChange: (patch: Partial<TraceSettings>) => void;
  onOpenPasteModal: () => void;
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
  isDarkTheme,
  onFileUpload,
  onSelectSample,
  onTraceSettingsChange,
  onOpenPasteModal,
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

  return (
    <section className="relative overflow-hidden border-b border-[var(--border-subtle)]">
      <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-5 py-12 lg:grid-cols-12 lg:py-16">
        {/* Left: Swiss Editorial Headline & Tactile Dropzone */}
        <div className="space-y-6 lg:col-span-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 font-mono text-[11px] font-medium text-[var(--text-secondary)]">
            <span className="h-2 w-2 rounded-full bg-[var(--accent)]" />
            <span>VECTOR MOTION ENGINE · v2</span>
          </div>

          <h1 className="text-4xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-5xl lg:text-[54px] lg:leading-[1.02]">
            Logo in.
            <br />
            <span className="text-[var(--accent)]">Motion out.</span>
          </h1>

          {/* Tactile Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            onClick={() => inputRef.current?.click()}
            className={`group cursor-pointer rounded-2xl border-2 border-dashed transition-all ${
              dragging
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] scale-[1.01]'
                : 'border-[var(--border-strong)] bg-[var(--bg-surface)] hover:border-[var(--accent)]'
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
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] transition group-hover:scale-105">
                  {isTracing ? (
                    <RefreshCw className="h-5 w-5 animate-spin" />
                  ) : (
                    <Upload className="h-5 w-5" />
                  )}
                </div>
                <div>
                  <p className="text-sm font-bold text-[var(--text-primary)]">
                    {isTracing ? 'Tracing HD paths…' : 'Drop logo or image'}
                  </p>
                  <div className="mt-1 flex items-center gap-1">
                    {['SVG', 'PNG', 'JPG', 'WEBP'].map((fmt) => (
                      <span
                        key={fmt}
                        className="rounded bg-[var(--bg-surface-muted)] px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[var(--text-secondary)]"
                      >
                        {fmt}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <span className="rounded-xl bg-[var(--text-primary)] px-3.5 py-2 text-xs font-bold text-[var(--bg-surface)] transition group-hover:bg-[var(--accent)] group-hover:text-white">
                Browse
              </span>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-500">
              {error}
            </div>
          )}

          {/* Quick Samples + Paste SVG from Figma */}
          <div className="flex flex-wrap items-center gap-1.5">
            {SAMPLE_LOGOS.map((sample) => {
              const active = activeSampleId === sample.id;
              return (
                <button
                  key={sample.id}
                  onClick={() => onSelectSample(sample.id)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                    active
                      ? 'bg-[var(--text-primary)] text-[var(--bg-surface)]'
                      : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {sample.name}
                </button>
              );
            })}
            <button
              onClick={onOpenPasteModal}
              className="inline-flex items-center gap-1 rounded-full border border-dashed border-[var(--border-strong)] px-3 py-1 text-xs font-semibold text-[var(--text-secondary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
              title="Paste SVG code from Figma (or press Ctrl+V anywhere)"
            >
              <ClipboardPaste className="h-3 w-3" />
              Paste SVG
            </button>
          </div>
        </div>

        {/* Right: Drafting Board Live Preview Frame */}
        <div className="lg:col-span-7">
          <div className="studio-card overflow-hidden rounded-3xl">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2.5">
              <div className="flex items-center gap-2 font-mono text-[11px] text-[var(--text-secondary)]">
                <Layers className="h-3.5 w-3.5 text-[var(--accent)]" />
                {doc && (
                  <>
                    <span className="max-w-[170px] truncate font-semibold text-[var(--text-primary)]">
                      {doc.name}
                    </span>
                    <span className="opacity-40">/</span>
                    <span>{doc.paths.filter((p) => p.included).length} active</span>
                  </>
                )}
              </div>

              {doc?.sourceType === 'raster' ? (
                <div className="flex items-center gap-0.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5 text-[10px] font-semibold">
                  <button
                    onClick={() => onTraceSettingsChange(getPresetTracePatch('crisp'))}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 transition ${
                      traceSettings.style === 'crisp'
                        ? 'bg-[var(--accent)] text-white'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Ruler className="h-2.5 w-2.5" />
                    Crisp
                  </button>
                  <button
                    onClick={() => onTraceSettingsChange(getPresetTracePatch('handdrawn'))}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 transition ${
                      traceSettings.style === 'handdrawn'
                        ? 'bg-[var(--text-primary)] text-[var(--bg-surface)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <PenTool className="h-2.5 w-2.5" />
                    Sketch
                  </button>
                </div>
              ) : (
                <span className="font-mono text-[10px] font-semibold text-[var(--accent-3)]">
                  ● READY
                </span>
              )}
            </div>

            <div
              className={`relative flex aspect-[16/10] w-full items-center justify-center p-8 sm:p-10 ${
                isDarkTheme ? 'canvas-carbon' : 'canvas-paper'
              }`}
            >
              {doc && (
                <div className="flex h-full w-full items-center justify-center">
                  <MotionSvgRenderer
                    doc={doc}
                    config={config}
                    replayKey={replayKey}
                    interactiveTrigger="click"
                    className="max-h-[250px] max-w-[92%]"
                    overrideColor={
                      isDarkTheme &&
                      !config.useGradient &&
                      config.strokeColor.toLowerCase() === '#141412'
                        ? '#F4F1EA'
                        : !isDarkTheme &&
                            !config.useGradient &&
                            config.strokeColor.toLowerCase() === '#f4f1ea'
                          ? '#141412'
                          : undefined
                    }
                  />
                </div>
              )}

              <div className="absolute bottom-3.5 right-3.5 flex items-center gap-2">
                <button
                  onClick={onReplay}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)]/90 px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] backdrop-blur-md transition hover:border-[var(--accent)]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Replay
                </button>
                <button
                  onClick={onJumpToStudio}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-3.5 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-[var(--accent-hover)]"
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
