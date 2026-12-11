'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  MousePointer2,
  Sparkles,
  Upload,
  Code2,
  Sun,
  Moon,
  Grid2x2,
  Wand2,
  ZoomIn,
  ZoomOut,
  Ruler,
  PenTool,
} from 'lucide-react';
import {
  AnimationConfig,
  ExportFormat,
  ParsedSvgDoc,
  TraceSettings,
  UseCaseId,
} from '@/types/motion';
import { SAMPLE_LOGOS } from '@/lib/sampleLogos';
import { analyzeSvgString, updateNoiseSensitivity } from '@/lib/svgAnalyzer';
import {
  DEFAULT_TRACE_SETTINGS,
  getPresetTracePatch,
  traceRasterImageToSvg,
} from '@/lib/rasterTracer';
import { DEFAULT_ANIMATION_CONFIG, MotionPreset } from '@/lib/presets';
import HeroDropzone from './HeroDropzone';
import PresetStrip from './PresetStrip';
import PathInspectorPanel from './PathInspectorPanel';
import ControlsPanel from './ControlsPanel';
import MotionSvgRenderer from './MotionSvgRenderer';
import UseCaseTemplates from './UseCaseTemplates';
import ExportSection from './ExportSection';

type CanvasBackdrop = 'grid-dark' | 'aurora' | 'solid-dark' | 'grid-light';

export default function MotionStudioApp() {
  const [doc, setDoc] = useState<ParsedSvgDoc | null>(null);
  const [activeSampleId, setActiveSampleId] = useState<string | null>(SAMPLE_LOGOS[0].id);
  const [config, setConfig] = useState<AnimationConfig>(DEFAULT_ANIMATION_CONFIG);
  const [noiseSensitivity, setNoiseSensitivity] = useState<number>(12);
  const [traceSettings, setTraceSettings] = useState<TraceSettings>(DEFAULT_TRACE_SETTINGS);
  const [isTracing, setIsTracing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Canvas interactive state
  const [replayKey, setReplayKey] = useState(1);
  const [playing, setPlaying] = useState(true);
  const [scrubProgress, setScrubProgress] = useState<number | null>(null);
  const [pickMode, setPickMode] = useState(false);
  const [showExcluded, setShowExcluded] = useState(false);
  const [backdrop, setBackdrop] = useState<CanvasBackdrop>('grid-dark');
  const [zoom, setZoom] = useState(1);
  const [hoveredPathId, setHoveredPathId] = useState<string | null>(null);
  const [hoveredClusterId, setHoveredClusterId] = useState<string | null>(null);

  // Export panel state
  const [exportFormat, setExportFormat] = useState<ExportFormat>('react');
  const [selectedUseCase, setSelectedUseCase] = useState<UseCaseId>('button');

  const headerUploadRef = useRef<HTMLInputElement>(null);
  const rawRasterRef = useRef<{ url: string; name: string } | null>(null);
  const traceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadSample = useCallback((sampleId: string) => {
    const found = SAMPLE_LOGOS.find((s) => s.id === sampleId);
    if (!found) return;
    setError(null);
    rawRasterRef.current = null;
    try {
      const analyzed = analyzeSvgString(found.svg, {
        name: found.name,
        sourceType: 'sample',
        noiseSensitivity: 12,
      });
      setDoc(analyzed);
      setActiveSampleId(sampleId);
      setNoiseSensitivity(12);
      setScrubProgress(null);
      setPlaying(true);
      setReplayKey((k) => k + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse sample SVG.');
    }
  }, []);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      loadSample(SAMPLE_LOGOS[0].id);
    });
    return () => cancelAnimationFrame(raf);
  }, [loadSample]);

  const handleFileUpload = useCallback(
    async (file: File) => {
      setError(null);
      const isSvg =
        file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg');

      if (isSvg) {
        try {
          const text = await file.text();
          const analyzed = analyzeSvgString(text, {
            name: file.name,
            sourceType: 'svg',
            noiseSensitivity,
          });
          rawRasterRef.current = null;
          setActiveSampleId(null);
          setDoc(analyzed);
          setScrubProgress(null);
          setPlaying(true);
          setReplayKey((k) => k + 1);
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Invalid SVG file.');
        }
        return;
      }

      if (!file.type.startsWith('image/')) {
        setError('Please upload an SVG, PNG, JPG, or WebP logo.');
        return;
      }

      setIsTracing(true);
      try {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error('Failed to read image file.'));
          reader.readAsDataURL(file);
        });

        rawRasterRef.current = { url: dataUrl, name: file.name };
        const svgStr = await traceRasterImageToSvg(dataUrl, traceSettings);
        const analyzed = analyzeSvgString(svgStr, {
          name: file.name,
          sourceType: 'raster',
          noiseSensitivity,
          rawImageUrl: dataUrl,
        });
        setActiveSampleId(null);
        setDoc(analyzed);
        // Tune stroke crispness for text-heavy / detailed raster logos automatically
        if (analyzed.paths.length > 18) {
          setConfig((prev) => ({
            ...prev,
            strokeWidth: Math.min(prev.strokeWidth, 1.5),
            glowIntensity: Math.min(prev.glowIntensity, 4),
            lineJoin: 'miter',
          }));
        }
        setScrubProgress(null);
        setPlaying(true);
        setReplayKey((k) => k + 1);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to trace image.');
      } finally {
        setIsTracing(false);
      }
    },
    [noiseSensitivity, traceSettings]
  );

  const handleTraceSettingsChange = useCallback(
    (patch: Partial<TraceSettings>) => {
      const next = { ...traceSettings, ...patch };
      setTraceSettings(next);

      const raster = rawRasterRef.current;
      if (!raster) return;

      if (traceTimerRef.current) clearTimeout(traceTimerRef.current);
      traceTimerRef.current = setTimeout(async () => {
        setIsTracing(true);
        setError(null);
        try {
          const svgStr = await traceRasterImageToSvg(raster.url, next);
          const analyzed = analyzeSvgString(svgStr, {
            name: raster.name,
            sourceType: 'raster',
            noiseSensitivity,
            rawImageUrl: raster.url,
          });
          setDoc(analyzed);
          setReplayKey((k) => k + 1);
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Trace adjustment failed.');
        } finally {
          setIsTracing(false);
        }
      }, 150);
    },
    [traceSettings, noiseSensitivity]
  );

  const handleConfigChange = useCallback((patch: Partial<AnimationConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
    setScrubProgress(null);
    setPlaying(true);
  }, []);

  const handleSelectPreset = useCallback((preset: MotionPreset) => {
    setConfig((prev) => ({ ...prev, ...preset.config }));
    setScrubProgress(null);
    setPlaying(true);
    setReplayKey((k) => k + 1);
  }, []);

  const handleTogglePath = useCallback((pathId: string) => {
    setDoc((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        paths: prev.paths.map((p) =>
          p.id === pathId ? { ...p, included: !p.included } : p
        ),
      };
    });
  }, []);

  const handleToggleCluster = useCallback((clusterId: string) => {
    setDoc((prev) => {
      if (!prev) return prev;
      const cluster = prev.clusters.find((c) => c.id === clusterId);
      if (!cluster) return prev;
      const anyIncluded = prev.paths.some(
        (p) => cluster.pathIds.includes(p.id) && p.included
      );
      return {
        ...prev,
        paths: prev.paths.map((p) =>
          cluster.pathIds.includes(p.id) ? { ...p, included: !anyIncluded } : p
        ),
      };
    });
  }, []);

  const handleCleanSpecks = useCallback(() => {
    setDoc((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        paths: prev.paths.map((p) => (p.isNoise ? { ...p, included: false } : p)),
      };
    });
    setReplayKey((k) => k + 1);
  }, []);

  const handleSelectAll = useCallback(() => {
    setDoc((prev) => {
      if (!prev) return prev;
      return { ...prev, paths: prev.paths.map((p) => ({ ...p, included: true })) };
    });
  }, []);

  const handleInvertSelection = useCallback(() => {
    setDoc((prev) => {
      if (!prev) return prev;
      return { ...prev, paths: prev.paths.map((p) => ({ ...p, included: !p.included })) };
    });
  }, []);

  const handleNoiseSensitivityChange = useCallback((val: number) => {
    setNoiseSensitivity(val);
    setDoc((prev) => (prev ? updateNoiseSensitivity(prev, val) : prev));
  }, []);

  const handleReplay = useCallback(() => {
    setScrubProgress(null);
    setPlaying(true);
    setReplayKey((k) => k + 1);
  }, []);

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleExportUseCase = (uc: UseCaseId) => {
    setSelectedUseCase(uc);
    setExportFormat('template');
    scrollTo('export');
  };

  const backdropClass =
    backdrop === 'grid-dark'
      ? 'canvas-grid-dark'
      : backdrop === 'grid-light'
        ? 'canvas-grid-light'
        : backdrop === 'aurora'
          ? 'canvas-aurora'
          : 'bg-[#06060A]';

  return (
    <div className="min-h-screen text-zinc-100">
      {/* Floating Translucent Top Bar */}
      <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-[#050508]/80 backdrop-blur-2xl">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 via-fuchsia-500 to-cyan-400 shadow-lg shadow-violet-500/25">
              <Sparkles className="h-4 w-4 text-white" />
            </div>
            <span className="text-sm font-extrabold tracking-tight text-white">
              Trace<span className="text-violet-400">Motion</span>
            </span>
          </div>

          <nav className="hidden items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.03] p-1 md:flex">
            {[
              { id: 'studio', label: 'Studio' },
              { id: 'templates', label: 'Showcase' },
              { id: 'export', label: 'Export' },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => scrollTo(item.id)}
                className="rounded-full px-4 py-1 text-xs font-semibold text-zinc-300 transition hover:bg-white/10 hover:text-white"
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <input
              ref={headerUploadRef}
              type="file"
              accept=".svg,image/svg+xml,image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFileUpload(file);
                e.target.value = '';
              }}
            />
            <button
              onClick={() => headerUploadRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-zinc-200 transition hover:bg-white/10 hover:text-white"
            >
              <Upload className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Upload</span>
            </button>
            <button
              onClick={() => scrollTo('export')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-1.5 text-xs font-bold text-zinc-950 shadow-sm transition hover:bg-violet-200"
            >
              <Code2 className="h-3.5 w-3.5" />
              Export
            </button>
          </div>
        </div>
      </header>

      {/* Hero Stage */}
      <HeroDropzone
        doc={doc}
        config={config}
        traceSettings={traceSettings}
        activeSampleId={activeSampleId}
        replayKey={replayKey}
        isTracing={isTracing}
        error={error}
        onFileUpload={handleFileUpload}
        onSelectSample={loadSample}
        onTraceSettingsChange={handleTraceSettingsChange}
        onReplay={handleReplay}
        onJumpToStudio={() => scrollTo('studio')}
      />

      {/* Main Studio Workspace */}
      {doc && (
        <section id="studio" className="mx-auto max-w-7xl px-5 py-12">
          <div className="mb-5">
            <PresetStrip doc={doc} config={config} onSelectPreset={handleSelectPreset} />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Left: Smart Paths & Raster Geometry */}
            <div className="lg:col-span-3">
              <PathInspectorPanel
                doc={doc}
                noiseSensitivity={noiseSensitivity}
                showExcluded={showExcluded}
                hoveredPathId={hoveredPathId}
                hoveredClusterId={hoveredClusterId}
                traceSettings={traceSettings}
                isTracing={isTracing}
                onTogglePath={handleTogglePath}
                onToggleCluster={handleToggleCluster}
                onHoverPath={setHoveredPathId}
                onHoverCluster={setHoveredClusterId}
                onCleanSpecks={handleCleanSpecks}
                onSelectAll={handleSelectAll}
                onInvertSelection={handleInvertSelection}
                onNoiseSensitivityChange={handleNoiseSensitivityChange}
                onToggleShowExcluded={() => setShowExcluded((v) => !v)}
                onTraceSettingsChange={handleTraceSettingsChange}
              />
            </div>

            {/* Center: Pro Interactive Canvas */}
            <div className="studio-surface flex flex-col overflow-hidden rounded-2xl lg:col-span-6">
              {/* Top Canvas Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] bg-black/30 px-3.5 py-2.5">
                <div className="flex items-center gap-1.5">
                  <div className="flex items-center gap-0.5 rounded-xl bg-black/50 p-0.5 ring-1 ring-white/[0.07]">
                    <button
                      onClick={() => setPickMode(false)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                        !pickMode
                          ? 'bg-violet-500 text-white shadow'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      <Wand2 className="h-3.5 w-3.5" />
                      Preview
                    </button>
                    <button
                      onClick={() => {
                        setPickMode(true);
                        setShowExcluded(true);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                        pickMode
                          ? 'bg-cyan-400 text-zinc-950 shadow'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      <MousePointer2 className="h-3.5 w-3.5" />
                      Pick
                    </button>
                  </div>

                  {/* Quick Crisp vs Sketch toggle directly on canvas for uploaded images */}
                  {doc.sourceType === 'raster' && (
                    <div className="hidden items-center gap-0.5 rounded-xl bg-black/50 p-0.5 ring-1 ring-white/[0.07] sm:flex">
                      <button
                        onClick={() => {
                          handleTraceSettingsChange(getPresetTracePatch('crisp'));
                          handleConfigChange({ lineJoin: 'miter', lineCap: 'butt' });
                        }}
                        title="Crisp straight lines & sharp corners"
                        className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                          traceSettings.style === 'crisp'
                            ? 'bg-cyan-400 text-zinc-950'
                            : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        <Ruler className="h-3 w-3" />
                        Crisp
                      </button>
                      <button
                        onClick={() => {
                          handleTraceSettingsChange(getPresetTracePatch('handdrawn'));
                          handleConfigChange({ lineJoin: 'round', lineCap: 'round' });
                        }}
                        title="Organic hand-drawn curves"
                        className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                          traceSettings.style === 'handdrawn'
                            ? 'bg-violet-400 text-zinc-950'
                            : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        <PenTool className="h-3 w-3" />
                        Sketch
                      </button>
                    </div>
                  )}
                </div>

                {/* Backdrop & Zoom */}
                <div className="flex items-center gap-1.5">
                  <div className="flex items-center gap-0.5 rounded-lg border border-white/[0.08] bg-black/40 p-0.5">
                    {(
                      [
                        { id: 'grid-dark', icon: Grid2x2, title: 'Dark grid' },
                        { id: 'aurora', icon: Sparkles, title: 'Aurora' },
                        { id: 'solid-dark', icon: Moon, title: 'Obsidian' },
                        { id: 'grid-light', icon: Sun, title: 'Light grid' },
                      ] as const
                    ).map(({ id, icon: Icon, title }) => (
                      <button
                        key={id}
                        onClick={() => setBackdrop(id)}
                        title={title}
                        className={`rounded-md p-1.5 transition ${
                          backdrop === id
                            ? 'bg-white/15 text-white'
                            : 'text-zinc-500 hover:text-zinc-200'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </button>
                    ))}
                  </div>

                  <div className="hidden items-center gap-0.5 rounded-lg border border-white/[0.08] bg-black/40 p-0.5 sm:flex">
                    <button
                      onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.15).toFixed(2)))}
                      className="rounded-md p-1.5 text-zinc-400 hover:text-white"
                      title="Zoom out"
                    >
                      <ZoomOut className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => setZoom(1)}
                      className="px-1.5 font-mono text-[10px] text-zinc-300"
                    >
                      {Math.round(zoom * 100)}%
                    </button>
                    <button
                      onClick={() => setZoom((z) => Math.min(2.0, +(z + 0.15).toFixed(2)))}
                      className="rounded-md p-1.5 text-zinc-400 hover:text-white"
                      title="Zoom in"
                    >
                      <ZoomIn className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Generous Wide-Friendly Live Stage */}
              <div
                className={`relative flex min-h-[400px] flex-1 items-center justify-center overflow-hidden p-6 sm:p-10 transition-colors ${backdropClass}`}
              >
                {pickMode && (
                  <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 rounded-full border border-cyan-400/40 bg-black/80 px-3.5 py-1 text-[11px] font-semibold text-cyan-200 backdrop-blur-md">
                    Click any shape to include / exclude
                  </div>
                )}

                {isTracing && (
                  <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full border border-violet-400/40 bg-black/80 px-3 py-1 font-mono text-[10px] text-violet-200 backdrop-blur-md">
                    Re-tracing {traceSettings.quality.toUpperCase()} geometry…
                  </div>
                )}

                <div
                  style={{
                    transform: `scale(${zoom})`,
                    transition: 'transform 160ms ease',
                  }}
                  className="flex h-[320px] w-full max-w-[520px] items-center justify-center"
                >
                  <MotionSvgRenderer
                    doc={doc}
                    config={config}
                    replayKey={replayKey}
                    playing={playing}
                    scrubProgress={pickMode ? 1 : scrubProgress}
                    pickMode={pickMode}
                    showExcluded={showExcluded}
                    hoveredPathId={hoveredPathId}
                    hoveredClusterId={hoveredClusterId}
                    onPathClick={handleTogglePath}
                    onPathHover={setHoveredPathId}
                    className="max-h-full max-w-full"
                    overrideColor={
                      backdrop === 'grid-light' &&
                      !config.useGradient &&
                      config.strokeColor.toLowerCase() === '#ffffff'
                        ? '#111118'
                        : undefined
                    }
                  />
                </div>
              </div>

              {/* Bottom Playback & Scrubber Dock */}
              <div className="flex items-center gap-3 border-t border-white/[0.06] bg-black/45 px-4 py-3">
                <button
                  onClick={() => {
                    if (scrubProgress !== null) {
                      handleReplay();
                    } else {
                      setPlaying((p) => !p);
                    }
                  }}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-zinc-950 transition hover:bg-violet-200"
                  title={playing ? 'Pause' : 'Play'}
                >
                  {playing && scrubProgress === null ? (
                    <Pause className="h-3.5 w-3.5 fill-current" />
                  ) : (
                    <Play className="h-3.5 w-3.5 fill-current" />
                  )}
                </button>

                <button
                  onClick={handleReplay}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-zinc-200 transition hover:bg-white/10"
                  title="Replay"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>

                <div className="flex flex-1 items-center gap-2.5">
                  <input
                    type="range"
                    className="studio-slider w-full"
                    min={0}
                    max={100}
                    step={1}
                    value={scrubProgress === null ? 100 : Math.round(scrubProgress * 100)}
                    onChange={(e) => {
                      setPickMode(false);
                      setScrubProgress(parseInt(e.target.value, 10) / 100);
                    }}
                  />
                  <span className="w-10 shrink-0 text-right font-mono text-[11px] text-zinc-400">
                    {scrubProgress === null ? 'LIVE' : `${Math.round(scrubProgress * 100)}%`}
                  </span>
                </div>
              </div>
            </div>

            {/* Right: Manual Animation Controls */}
            <div className="lg:col-span-3">
              <ControlsPanel
                config={config}
                isRaster={doc.sourceType === 'raster'}
                traceSettings={traceSettings}
                onChange={handleConfigChange}
                onTraceSettingsChange={handleTraceSettingsChange}
              />
            </div>
          </div>
        </section>
      )}

      {/* Interactive Use-Case Templates Showcase */}
      {doc && (
        <UseCaseTemplates
          doc={doc}
          config={config}
          onExportUseCase={handleExportUseCase}
        />
      )}

      {/* Drop-In Export Section */}
      {doc && (
        <ExportSection
          doc={doc}
          config={config}
          selectedFormat={exportFormat}
          selectedUseCase={selectedUseCase}
          onFormatChange={setExportFormat}
          onTriggerChange={(trigger) => handleConfigChange({ trigger })}
          onUseCaseChange={setSelectedUseCase}
        />
      )}
    </div>
  );
}
