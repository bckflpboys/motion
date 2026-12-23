'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Play,
  Pause,
  RotateCcw,
  MousePointer2,
  Upload,
  Code2,
  Sun,
  Moon,
  Wand2,
  ZoomIn,
  ZoomOut,
  Ruler,
  PenTool,
  ListOrdered,
  Film,
  X,
  ClipboardPaste,
  Compass,
  Clapperboard,
  Sparkles,
} from 'lucide-react';
import {
  AnimationConfig,
  ExportFormat,
  ParsedSvgDoc,
  TemplateMotionOverride,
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
import { exportMotionVideoWebm } from '@/lib/videoExporter';
import HeroDropzone from './HeroDropzone';
import PresetStrip from './PresetStrip';
import PathInspectorPanel from './PathInspectorPanel';
import ControlsPanel from './ControlsPanel';
import MotionSvgRenderer from './MotionSvgRenderer';
import UseCaseTemplates, { resolveTemplateConfig } from './UseCaseTemplates';
import ExportSection from './ExportSection';
import AccountNavPill from './AccountNavPill';

type CanvasBackdrop = 'paper' | 'carbon' | 'blueprint' | 'warm';
type CanvasEditMode = 'preview' | 'pick' | 'order';

export default function MotionStudioApp() {
  // Light ("Studio Paper") default + seamless Dark ("Carbon Slate") toggle!
  const [isDarkTheme, setIsDarkTheme] = useState(false);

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
  const [canvasMode, setCanvasMode] = useState<CanvasEditMode>('preview');
  const [orderCounter, setOrderCounter] = useState(1);
  const [showExcluded, setShowExcluded] = useState(false);
  const [backdrop, setBackdrop] = useState<CanvasBackdrop>('paper');
  const [zoom, setZoom] = useState(1);
  const [hoveredPathId, setHoveredPathId] = useState<string | null>(null);
  const [hoveredClusterId, setHoveredClusterId] = useState<string | null>(null);

  // Per-template Showcase motion settings
  const [useRecommendedGlobal, setUseRecommendedGlobal] = useState(true);
  const [templateOverrides, setTemplateOverrides] = useState<
    Partial<Record<UseCaseId, TemplateMotionOverride>>
  >({});

  // Export & Paste SVG modal state
  const [exportFormat, setExportFormat] = useState<ExportFormat>('react');
  const [selectedUseCase, setSelectedUseCase] = useState<UseCaseId>('button');
  const [isExportingVideo, setIsExportingVideo] = useState(false);
  const [pasteModalOpen, setPasteModalOpen] = useState(false);
  const [pasteSvgText, setPasteSvgText] = useState('');

  const headerUploadRef = useRef<HTMLInputElement>(null);
  const rawRasterRef = useRef<{ url: string; name: string } | null>(null);
  const traceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Sync <html>.dark class for Tailwind & CSS custom properties
  useEffect(() => {
    const root = document.documentElement;
    if (isDarkTheme) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isDarkTheme]);

  const toggleTheme = () => {
    setIsDarkTheme((prev) => {
      const next = !prev;
      setBackdrop((cur) =>
        next && cur === 'paper' ? 'carbon' : !next && cur === 'carbon' ? 'paper' : cur
      );
      return next;
    });
  };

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
      setOrderCounter(1);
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

  // Load raw pasted SVG string (e.g. from Figma "Copy as SVG")
  const loadRawSvgString = useCallback(
    (svgText: string, label = 'Pasted SVG') => {
      setError(null);
      try {
        const analyzed = analyzeSvgString(svgText, {
          name: label,
          sourceType: 'svg',
          noiseSensitivity,
        });
        rawRasterRef.current = null;
        setActiveSampleId(null);
        setDoc(analyzed);
        setOrderCounter(1);
        setScrubProgress(null);
        setPlaying(true);
        setReplayKey((k) => k + 1);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Invalid SVG markup.');
      }
    },
    [noiseSensitivity]
  );

  // Global keyboard shortcuts (Space = play/pause, R = replay) & Ctrl+V paste SVG from Figma!
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setPlaying((p) => !p);
      } else if (e.key.toLowerCase() === 'r' && !e.metaKey && !e.ctrlKey) {
        setScrubProgress(null);
        setPlaying(true);
        setReplayKey((k) => k + 1);
      }
    };

    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA'].includes(target.tagName)) return;
      const text = e.clipboardData?.getData('text/plain')?.trim();
      if (text && text.includes('<svg') && text.includes('</svg>')) {
        e.preventDefault();
        loadRawSvgString(text, 'Figma Paste');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('paste', onPaste);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('paste', onPaste);
    };
  }, [loadRawSvgString]);

  const handleFileUpload = useCallback(
    async (file: File) => {
      setError(null);
      const isSvg =
        file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg');

      if (isSvg) {
        const text = await file.text();
        loadRawSvgString(text, file.name);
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
        const { svg, extractedColors } = await traceRasterImageToSvg(dataUrl, traceSettings);
        const analyzed = analyzeSvgString(svg, {
          name: file.name,
          sourceType: 'raster',
          noiseSensitivity,
          rawImageUrl: dataUrl,
          extractedColors,
        });
        setActiveSampleId(null);
        setDoc(analyzed);
        setOrderCounter(1);
        if (analyzed.paths.length > 18) {
          setConfig((prev) => ({
            ...prev,
            strokeWidth: Math.min(prev.strokeWidth, 1.5),
            glowIntensity: 0,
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
    [loadRawSvgString, noiseSensitivity, traceSettings]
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
          const { svg, extractedColors } = await traceRasterImageToSvg(raster.url, next);
          const analyzed = analyzeSvgString(svg, {
            name: raster.name,
            sourceType: 'raster',
            noiseSensitivity,
            rawImageUrl: raster.url,
            extractedColors,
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

  // Handle clicking a path on canvas (either Pick include/exclude OR Paint custom draw order!)
  const handleCanvasPathClick = useCallback(
    (pathId: string) => {
      if (canvasMode === 'order') {
        const nextNum = orderCounter;
        setOrderCounter((c) => c + 1);
        setDoc((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            paths: prev.paths.map((p) =>
              p.id === pathId ? { ...p, customOrder: nextNum } : p
            ),
          };
        });
        setConfig((prev) => ({
          ...prev,
          drawOrder: 'custom',
          staggerMode: 'path',
          stagger: prev.stagger > 0 ? prev.stagger : 110,
        }));
        return;
      }

      // Default: toggle path included/excluded
      setDoc((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          paths: prev.paths.map((p) =>
            p.id === pathId ? { ...p, included: !p.included } : p
          ),
        };
      });
    },
    [canvasMode, orderCounter]
  );

  const handleResetCustomOrder = () => {
    setOrderCounter(1);
    setDoc((prev) =>
      prev
        ? { ...prev, paths: prev.paths.map((p) => ({ ...p, customOrder: undefined })) }
        : prev
    );
  };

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
    setCanvasMode('preview');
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

  const handleExportVideo = async () => {
    if (!doc || isExportingVideo) return;
    setIsExportingVideo(true);
    try {
      const bg =
        backdrop === 'paper'
          ? '#FBFAF6'
          : backdrop === 'blueprint'
            ? '#0B2447'
            : backdrop === 'warm'
              ? '#F2EEE6'
              : '#101114';
      await exportMotionVideoWebm(doc, config, { background: bg });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Video export failed.');
    } finally {
      setIsExportingVideo(false);
    }
  };

  // Resolve effective config for Export when exporting a specific UI template
  const activeTemplateResolved = resolveTemplateConfig(
    selectedUseCase,
    config,
    useRecommendedGlobal,
    templateOverrides
  );
  const exportEffectiveConfig =
    exportFormat === 'template' ? activeTemplateResolved.config : config;

  const backdropClass =
    backdrop === 'paper'
      ? 'canvas-paper'
      : backdrop === 'blueprint'
        ? 'canvas-blueprint'
        : backdrop === 'warm'
          ? 'canvas-warm'
          : 'canvas-carbon';

  const isLightCanvas = backdrop === 'paper' || backdrop === 'warm';

  return (
    <div className="min-h-screen">
      {/* Crisp Editorial Sticky Header */}
      <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-page)]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-5">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--accent)] text-white shadow-sm">
                <Compass className="h-4 w-4" />
              </div>
              <span className="text-sm font-extrabold tracking-tight text-[var(--text-primary)]">
                Trace<span className="text-[var(--accent)]">Motion</span>
              </span>
            </div>

            <div className="flex items-center gap-0.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5">
              <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--text-primary)] px-2.5 py-1 text-xs font-bold text-[var(--bg-surface)]">
                <Sparkles className="h-3 w-3" />
                Studio
              </span>
              <Link
                href="/board"
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-[var(--text-secondary)] transition hover:text-[var(--accent)]"
              >
                <Clapperboard className="h-3 w-3" />
                Board
              </Link>
            </div>
          </div>

          <nav className="hidden items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 md:flex">
            {[
              { id: 'studio', label: '01 Studio' },
              { id: 'templates', label: '02 Showcase' },
              { id: 'export', label: '03 Export' },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => scrollTo(item.id)}
                className="rounded-full px-3.5 py-1 text-xs font-semibold text-[var(--text-secondary)] transition hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)]"
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            {/* Light / Dark Mode Switch */}
            <button
              onClick={toggleTheme}
              title={isDarkTheme ? 'Switch to Light Paper Mode' : 'Switch to Dark Carbon Mode'}
              className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
            >
              {isDarkTheme ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{isDarkTheme ? 'Light' : 'Dark'}</span>
            </button>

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
              className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)]"
            >
              <Upload className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Upload</span>
            </button>
            <button
              onClick={() => scrollTo('export')}
              className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3.5 text-xs font-bold text-white transition hover:bg-[var(--accent-hover)]"
            >
              <Code2 className="h-3.5 w-3.5" />
              Export
            </button>
            <AccountNavPill />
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
        isDarkTheme={isDarkTheme}
        onFileUpload={handleFileUpload}
        onSelectSample={loadSample}
        onTraceSettingsChange={handleTraceSettingsChange}
        onOpenPasteModal={() => setPasteModalOpen(true)}
        onReplay={handleReplay}
        onJumpToStudio={() => scrollTo('studio')}
      />

      {/* Main Studio Workspace */}
      {doc && (
        <section id="studio" className="mx-auto max-w-7xl px-5 py-12">
          <div className="mb-5">
            <PresetStrip
              doc={doc}
              config={config}
              isDarkTheme={isDarkTheme}
              onSelectPreset={handleSelectPreset}
            />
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

            {/* Center: Precision Drafting Canvas */}
            <div className="studio-card flex flex-col overflow-hidden rounded-2xl lg:col-span-6">
              {/* Top Canvas Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {/* 3-Mode Interaction Switcher: Preview | Pick | Order Painter */}
                  <div className="flex items-center gap-0.5 rounded-xl bg-[var(--bg-surface-muted)] p-0.5">
                    <button
                      onClick={() => setCanvasMode('preview')}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                        canvasMode === 'preview'
                          ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <Wand2 className="h-3.5 w-3.5" />
                      Play
                    </button>
                    <button
                      onClick={() => {
                        setCanvasMode('pick');
                        setShowExcluded(true);
                      }}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                        canvasMode === 'pick'
                          ? 'bg-[var(--accent)] text-white shadow-sm'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <MousePointer2 className="h-3.5 w-3.5" />
                      Pick
                    </button>
                    <button
                      onClick={() => setCanvasMode('order')}
                      title="Click shapes in the exact order you want them to draw"
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                        canvasMode === 'order'
                          ? 'bg-[var(--accent-2)] text-white shadow-sm'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <ListOrdered className="h-3.5 w-3.5" />
                      Order
                    </button>
                  </div>

                  {doc.sourceType === 'raster' && (
                    <div className="hidden items-center gap-0.5 rounded-xl bg-[var(--bg-surface-muted)] p-0.5 sm:flex">
                      <button
                        onClick={() => {
                          handleTraceSettingsChange(getPresetTracePatch('crisp'));
                          handleConfigChange({ lineJoin: 'miter', lineCap: 'butt' });
                        }}
                        className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                          traceSettings.style === 'crisp'
                            ? 'bg-[var(--text-primary)] text-[var(--bg-surface)]'
                            : 'text-[var(--text-secondary)]'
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
                        className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                          traceSettings.style === 'handdrawn'
                            ? 'bg-[var(--text-primary)] text-[var(--bg-surface)]'
                            : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        <PenTool className="h-3 w-3" />
                        Sketch
                      </button>
                    </div>
                  )}
                </div>

                {/* Backdrop Swatches & Zoom */}
                <div className="flex items-center gap-1.5">
                  <div className="flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-1">
                    {(
                      [
                        { id: 'paper', color: '#FBFAF6', title: 'Drafting Paper' },
                        { id: 'warm', color: '#EDE4D3', title: 'Warm Sand' },
                        { id: 'carbon', color: '#101114', title: 'Carbon Slate' },
                        { id: 'blueprint', color: '#0B2447', title: 'CAD Blueprint' },
                      ] as const
                    ).map((b) => (
                      <button
                        key={b.id}
                        onClick={() => setBackdrop(b.id)}
                        title={b.title}
                        className={`h-4 w-4 rounded-full border transition ${
                          backdrop === b.id
                            ? 'border-[var(--accent)] scale-115'
                            : 'border-[var(--border-strong)]'
                        }`}
                        style={{ backgroundColor: b.color }}
                      />
                    ))}
                  </div>

                  <div className="hidden items-center gap-0.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5 sm:flex">
                    <button
                      onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.15).toFixed(2)))}
                      className="rounded-md p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      <ZoomOut className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => setZoom(1)}
                      className="px-1 font-mono text-[10px] text-[var(--text-secondary)]"
                    >
                      {Math.round(zoom * 100)}%
                    </button>
                    <button
                      onClick={() => setZoom((z) => Math.min(2.0, +(z + 0.15).toFixed(2)))}
                      className="rounded-md p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      <ZoomIn className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Wide-Friendly Live Drafting Stage */}
              <div
                className={`relative flex min-h-[410px] flex-1 items-center justify-center overflow-hidden p-6 sm:p-10 transition-colors ${backdropClass}`}
              >
                {canvasMode === 'pick' && (
                  <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 rounded-full bg-[var(--accent)] px-3.5 py-1 text-[11px] font-bold text-white shadow">
                    Click paths to include / exclude
                  </div>
                )}

                {canvasMode === 'order' && (
                  <div className="absolute top-3 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full bg-[var(--accent-2)] px-3.5 py-1 text-[11px] font-bold text-white shadow">
                    <span>Click shapes in draw order (#{orderCounter})</span>
                    <button
                      onClick={handleResetCustomOrder}
                      className="rounded-full bg-black/25 px-2 py-0.5 text-[10px] hover:bg-black/40"
                    >
                      Reset
                    </button>
                  </div>
                )}

                <div
                  style={{
                    transform: `scale(${zoom})`,
                    transition: 'transform 160ms ease',
                  }}
                  className="flex h-[320px] w-full max-w-[540px] items-center justify-center"
                >
                  <MotionSvgRenderer
                    doc={doc}
                    config={config}
                    replayKey={replayKey}
                    playing={playing}
                    scrubProgress={canvasMode !== 'preview' ? 1 : scrubProgress}
                    pickMode={canvasMode === 'pick'}
                    orderMode={canvasMode === 'order'}
                    showOrderBadges={canvasMode === 'order'}
                    showExcluded={showExcluded}
                    hoveredPathId={hoveredPathId}
                    hoveredClusterId={hoveredClusterId}
                    onPathClick={handleCanvasPathClick}
                    onPathHover={setHoveredPathId}
                    className="max-h-full max-w-full"
                    overrideColor={
                      !isLightCanvas &&
                      !config.useGradient &&
                      config.strokeColor.toLowerCase() === '#141412'
                        ? '#F4F1EA'
                        : isLightCanvas &&
                            !config.useGradient &&
                            config.strokeColor.toLowerCase() === '#f4f1ea'
                          ? '#141412'
                          : undefined
                    }
                  />
                </div>
              </div>

              {/* Bottom Transport & Video Capture Dock */}
              <div className="flex items-center gap-2.5 border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-3">
                <button
                  onClick={() => {
                    if (scrubProgress !== null || canvasMode !== 'preview') {
                      handleReplay();
                    } else {
                      setPlaying((p) => !p);
                    }
                  }}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--text-primary)] text-[var(--bg-surface)] transition hover:bg-[var(--accent)] hover:text-white"
                  title="Play / Pause (Space)"
                >
                  {playing && scrubProgress === null && canvasMode === 'preview' ? (
                    <Pause className="h-3.5 w-3.5 fill-current" />
                  ) : (
                    <Play className="h-3.5 w-3.5 fill-current" />
                  )}
                </button>

                <button
                  onClick={handleReplay}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] transition hover:border-[var(--accent)]"
                  title="Replay (R)"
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
                      setCanvasMode('preview');
                      setScrubProgress(parseInt(e.target.value, 10) / 100);
                    }}
                  />
                  <span className="w-10 shrink-0 text-right font-mono text-[11px] text-[var(--text-secondary)]">
                    {scrubProgress === null ? 'LIVE' : `${Math.round(scrubProgress * 100)}%`}
                  </span>
                </div>

                <button
                  onClick={handleExportVideo}
                  disabled={isExportingVideo}
                  title="Record & download .webm video"
                  className="inline-flex h-8 shrink-0 items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[11px] font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-50"
                >
                  <Film className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">
                    {isExportingVideo ? 'Rec…' : 'WebM'}
                  </span>
                </button>
              </div>
            </div>

            {/* Right: Manual Animation Controls */}
            <div className="lg:col-span-3">
              <ControlsPanel
                config={config}
                extractedColors={doc.extractedColors}
                isRaster={doc.sourceType === 'raster'}
                traceSettings={traceSettings}
                onChange={handleConfigChange}
                onTraceSettingsChange={handleTraceSettingsChange}
              />
            </div>
          </div>
        </section>
      )}

      {/* Interactive Use-Case Templates Showcase with Per-UI Speeds */}
      {doc && (
        <UseCaseTemplates
          doc={doc}
          studioConfig={config}
          useRecommendedGlobal={useRecommendedGlobal}
          overrides={templateOverrides}
          onToggleRecommendedGlobal={setUseRecommendedGlobal}
          onUpdateOverride={(uc, next) =>
            setTemplateOverrides((prev) => ({ ...prev, [uc]: next }))
          }
          onExportUseCase={(uc) => handleExportUseCase(uc)}
        />
      )}

      {/* Drop-In Export Section */}
      {doc && (
        <ExportSection
          doc={doc}
          config={exportEffectiveConfig}
          selectedFormat={exportFormat}
          selectedUseCase={selectedUseCase}
          templateExportLabel={
            exportFormat === 'template' ? activeTemplateResolved.modeLabel : null
          }
          isExportingVideo={isExportingVideo}
          onFormatChange={setExportFormat}
          onTriggerChange={(trigger) => handleConfigChange({ trigger })}
          onUseCaseChange={setSelectedUseCase}
          onExportVideo={handleExportVideo}
        />
      )}

      {/* Paste Raw SVG Modal (Figma / Illustrator Copy-as-SVG) */}
      {pasteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="studio-card w-full max-w-lg rounded-3xl p-5">
            <div className="mb-3 flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
                <ClipboardPaste className="h-4 w-4 text-[var(--accent)]" />
                Paste SVG Markup
              </span>
              <button
                onClick={() => setPasteModalOpen(false)}
                className="rounded-lg p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <textarea
              rows={7}
              placeholder="<svg viewBox='0 0 240 240'>...</svg>"
              value={pasteSvgText}
              onChange={(e) => setPasteSvgText(e.target.value)}
              className="studio-inset w-full rounded-2xl p-3 font-mono text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
            />
            <div className="mt-3 flex justify-end gap-2">
              <button
                onClick={() => setPasteModalOpen(false)}
                className="rounded-xl border border-[var(--border-subtle)] px-3.5 py-2 text-xs font-semibold text-[var(--text-secondary)]"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  if (pasteSvgText.trim()) {
                    loadRawSvgString(pasteSvgText.trim(), 'Pasted SVG');
                    setPasteSvgText('');
                    setPasteModalOpen(false);
                  }
                }}
                className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--accent-hover)]"
              >
                Animate SVG
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
