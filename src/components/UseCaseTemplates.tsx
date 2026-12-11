'use client';

import React, { useState } from 'react';
import {
  Check,
  Code2,
  CreditCard,
  Globe,
  Layers,
  MousePointerClick,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  AnimationConfig,
  ParsedSvgDoc,
  PlaybackMode,
  TemplateMotionOverride,
  UseCaseId,
} from '@/types/motion';
import { RECOMMENDED_TEMPLATE_PROFILES } from '@/lib/presets';
import MotionSvgRenderer from './MotionSvgRenderer';

interface UseCaseTemplatesProps {
  doc: ParsedSvgDoc;
  studioConfig: AnimationConfig;
  useRecommendedGlobal: boolean;
  overrides: Partial<Record<UseCaseId, TemplateMotionOverride>>;
  onToggleRecommendedGlobal: (val: boolean) => void;
  onUpdateOverride: (uc: UseCaseId, next: TemplateMotionOverride) => void;
  onExportUseCase: (useCase: UseCaseId, effectiveConfig: AnimationConfig) => void;
}

export function resolveTemplateConfig(
  uc: UseCaseId,
  studioConfig: AnimationConfig,
  useRecommendedGlobal: boolean,
  overrides: Partial<Record<UseCaseId, TemplateMotionOverride>>
): { config: AnimationConfig; modeLabel: string; activeMode: 'recommended' | 'studio' | 'custom' } {
  const ov = overrides[uc];
  const mode: 'recommended' | 'studio' | 'custom' =
    ov?.mode ?? (useRecommendedGlobal ? 'recommended' : 'studio');

  if (mode === 'studio') {
    return {
      config: studioConfig,
      modeLabel: `${studioConfig.duration}s · Studio`,
      activeMode: 'studio',
    };
  }

  const rec = RECOMMENDED_TEMPLATE_PROFILES[uc];
  if (mode === 'recommended') {
    const merged: AnimationConfig = {
      ...studioConfig,
      ...rec.patch,
    };
    return {
      config: merged,
      modeLabel: rec.speedBadge,
      activeMode: 'recommended',
    };
  }

  // Custom per-card tuning on top of recommended/studio
  const customConfig: AnimationConfig = {
    ...studioConfig,
    ...rec.patch,
    duration: ov?.duration ?? rec.patch.duration ?? studioConfig.duration,
    stagger: ov?.stagger ?? rec.patch.stagger ?? studioConfig.stagger,
    playback: ov?.playback ?? rec.patch.playback ?? studioConfig.playback,
    dashMode: ov?.dashMode ?? rec.patch.dashMode ?? studioConfig.dashMode,
    ghostGuide: ov?.ghostGuide ?? rec.patch.ghostGuide ?? studioConfig.ghostGuide,
  };

  return {
    config: customConfig,
    modeLabel: `${customConfig.duration}s · Custom`,
    activeMode: 'custom',
  };
}

export default function UseCaseTemplates({
  doc,
  studioConfig,
  useRecommendedGlobal,
  overrides,
  onToggleRecommendedGlobal,
  onUpdateOverride,
  onExportUseCase,
}: UseCaseTemplatesProps) {
  const [tuningCard, setTuningCard] = useState<UseCaseId | null>(null);

  // Interactive template states
  const [payState, setPayState] = useState<'idle' | 'loading' | 'done'>('idle');
  const [splashKey, setSplashKey] = useState(1);
  const [heroKey, setHeroKey] = useState(1);
  const [procState, setProcState] = useState<'processing' | 'done'>('processing');
  const [procKey, setProcKey] = useState(1);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routePage, setRoutePage] = useState<'Home' | 'Events' | 'Pay'>('Home');
  const [hoverKey, setHoverKey] = useState(1);

  const btnRes = resolveTemplateConfig('button', studioConfig, useRecommendedGlobal, overrides);
  const splashRes = resolveTemplateConfig('splash', studioConfig, useRecommendedGlobal, overrides);
  const heroRes = resolveTemplateConfig('hero', studioConfig, useRecommendedGlobal, overrides);
  const procRes = resolveTemplateConfig('processing', studioConfig, useRecommendedGlobal, overrides);
  const overlayRes = resolveTemplateConfig('overlay', studioConfig, useRecommendedGlobal, overrides);
  const hoverRes = resolveTemplateConfig('hover-badge', studioConfig, useRecommendedGlobal, overrides);

  const triggerPayButton = () => {
    if (payState === 'loading') return;
    setPayState('loading');
    const ms = Math.min(2800, Math.max(1200, btnRes.config.duration * 2000));
    setTimeout(() => setPayState('done'), ms);
    setTimeout(() => setPayState('idle'), ms + 1600);
  };

  const triggerProcessing = () => {
    setProcState('processing');
    setProcKey((k) => k + 1);
    const ms = Math.min(3200, Math.max(1600, procRes.config.duration * 1400));
    setTimeout(() => setProcState('done'), ms);
  };

  const triggerRoute = (next: 'Home' | 'Events' | 'Pay') => {
    setRouteLoading(true);
    setTimeout(() => {
      setRoutePage(next);
      setRouteLoading(false);
    }, Math.min(1800, Math.max(950, overlayRes.config.duration * 1200)));
  };

  return (
    <section id="templates" className="mx-auto max-w-7xl px-5 py-16">
      {/* Section Header + Global Smart Recommended Toggle */}
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--accent)]">
            02 / Context Templates
          </span>
          <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Interactive UI Showcase
          </h2>
        </div>

        {/* Global Recommended Speed Toggle */}
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 shadow-sm">
          <button
            onClick={() => onToggleRecommendedGlobal(true)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              useRecommendedGlobal
                ? 'bg-[var(--accent)] text-white shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Smart UI Speeds
          </button>
          <button
            onClick={() => onToggleRecommendedGlobal(false)}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              !useRecommendedGlobal
                ? 'bg-[var(--text-primary)] text-[var(--bg-surface)] shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Match Studio ({studioConfig.duration}s)
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {/* 1. Pay Now Button */}
        <TemplateCard
          id="button"
          title="Pay Button"
          speedBadge={btnRes.modeLabel}
          activeMode={btnRes.activeMode}
          icon={CreditCard}
          isTuning={tuningCard === 'button'}
          effectiveConfig={btnRes.config}
          onToggleTune={() => setTuningCard(tuningCard === 'button' ? null : 'button')}
          onUpdateOverride={(ov) => onUpdateOverride('button', ov)}
          onExport={() => onExportUseCase('button', btnRes.config)}
        >
          <div className="studio-inset flex w-full flex-col items-center justify-center rounded-2xl p-5">
            <div className="mb-3.5 flex w-full items-center justify-between text-xs text-[var(--text-secondary)]">
              <span>Order Total</span>
              <span className="font-mono font-bold text-[var(--text-primary)]">R 450.00</span>
            </div>
            <button
              onClick={triggerPayButton}
              className={`relative flex h-12 w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold text-white shadow-md transition-all active:scale-[0.98] ${
                payState === 'done'
                  ? 'bg-[#0D7A5F]'
                  : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)]'
              }`}
            >
              {payState === 'loading' ? (
                <div className="flex h-8 w-24 items-center justify-center">
                  <MotionSvgRenderer
                    doc={doc}
                    config={{
                      ...btnRes.config,
                      strokeWidth: Math.max(3.2, btnRes.config.strokeWidth),
                    }}
                    overrideColor="#FFFFFF"
                    disableGlow
                    disablePenTip
                  />
                </div>
              ) : payState === 'done' ? (
                <>
                  <Check className="h-4 w-4 stroke-[3]" />
                  Confirmed
                </>
              ) : (
                <>
                  <CreditCard className="h-4 w-4" />
                  Pay Now
                </>
              )}
            </button>
          </div>
        </TemplateCard>

        {/* 2. App Splash Loader */}
        <TemplateCard
          id="splash"
          title="Splash Loader"
          speedBadge={splashRes.modeLabel}
          activeMode={splashRes.activeMode}
          icon={Sparkles}
          isTuning={tuningCard === 'splash'}
          effectiveConfig={splashRes.config}
          onToggleTune={() => setTuningCard(tuningCard === 'splash' ? null : 'splash')}
          onUpdateOverride={(ov) => onUpdateOverride('splash', ov)}
          onExport={() => onExportUseCase('splash', splashRes.config)}
          extraAction={
            <button
              onClick={() => setSplashKey((k) => k + 1)}
              className="rounded-lg border border-[var(--border-subtle)] p-1.5 text-[var(--text-secondary)] transition hover:text-[var(--text-primary)]"
              title="Replay"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          }
        >
          <div className="flex h-full w-full flex-col items-center justify-center rounded-2xl border border-white/10 bg-[#101114] p-6">
            <div className="flex h-24 w-full max-w-[210px] items-center justify-center">
              <MotionSvgRenderer
                doc={doc}
                config={splashRes.config}
                replayKey={splashKey}
                overrideColor={
                  !splashRes.config.useGradient &&
                  splashRes.config.strokeColor.toLowerCase() === '#141412'
                    ? '#F4F1EA'
                    : undefined
                }
              />
            </div>
            <div className="mt-5 h-1 w-28 overflow-hidden rounded-full bg-white/10">
              <div
                key={splashKey}
                className="h-full w-full origin-left rounded-full bg-[var(--accent)] animate-pulse"
              />
            </div>
          </div>
        </TemplateCard>

        {/* 3. Landing Hero Reveal */}
        <TemplateCard
          id="hero"
          title="Landing Hero"
          speedBadge={heroRes.modeLabel}
          activeMode={heroRes.activeMode}
          icon={Globe}
          isTuning={tuningCard === 'hero'}
          effectiveConfig={heroRes.config}
          onToggleTune={() => setTuningCard(tuningCard === 'hero' ? null : 'hero')}
          onUpdateOverride={(ov) => onUpdateOverride('hero', ov)}
          onExport={() => onExportUseCase('hero', heroRes.config)}
          extraAction={
            <button
              onClick={() => setHeroKey((k) => k + 1)}
              className="rounded-lg border border-[var(--border-subtle)] p-1.5 text-[var(--text-secondary)] transition hover:text-[var(--text-primary)]"
              title="Replay"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          }
        >
          <div className="flex h-full w-full flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-3 py-2">
              <div className="flex gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[var(--border-strong)]" />
                <span className="h-2 w-2 rounded-full bg-[var(--border-strong)]" />
                <span className="h-2 w-2 rounded-full bg-[var(--border-strong)]" />
              </div>
              <div className="h-2 w-20 rounded-full bg-[var(--border-subtle)]" />
            </div>
            <div className="flex flex-1 flex-col items-center justify-center p-4 text-center">
              <div className="flex h-20 w-full max-w-[200px] items-center justify-center">
                <MotionSvgRenderer doc={doc} config={heroRes.config} replayKey={heroKey} />
              </div>
              <div className="mt-3 h-2 w-28 rounded-full bg-[var(--text-primary)] opacity-80" />
              <div className="mt-1.5 h-1.5 w-16 rounded-full bg-[var(--text-muted)] opacity-45" />
            </div>
          </div>
        </TemplateCard>

        {/* 4. Payment Processing Card */}
        <TemplateCard
          id="processing"
          title="Processing State"
          speedBadge={procRes.modeLabel}
          activeMode={procRes.activeMode}
          icon={ShieldCheck}
          isTuning={tuningCard === 'processing'}
          effectiveConfig={procRes.config}
          onToggleTune={() => setTuningCard(tuningCard === 'processing' ? null : 'processing')}
          onUpdateOverride={(ov) => onUpdateOverride('processing', ov)}
          onExport={() => onExportUseCase('processing', procRes.config)}
        >
          <div className="studio-inset flex w-full flex-col items-center justify-center rounded-2xl p-5 text-center">
            {procState === 'processing' ? (
              <div className="flex h-20 w-full max-w-[180px] items-center justify-center">
                <MotionSvgRenderer doc={doc} config={procRes.config} replayKey={procKey} />
              </div>
            ) : (
              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#0D7A5F]/15 text-[#0D7A5F] ring-1 ring-[#0D7A5F]/40">
                <Check className="h-9 w-9" />
              </div>
            )}
            <p className="mt-3 text-xs font-semibold text-[var(--text-primary)]">
              {procState === 'processing' ? 'Verifying…' : 'Confirmed'}
            </p>
            <button
              onClick={triggerProcessing}
              className="mt-2.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1 text-[11px] font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)]"
            >
              Simulate
            </button>
          </div>
        </TemplateCard>

        {/* 5. Page Transition Overlay */}
        <TemplateCard
          id="overlay"
          title="Route Overlay"
          speedBadge={overlayRes.modeLabel}
          activeMode={overlayRes.activeMode}
          icon={Layers}
          isTuning={tuningCard === 'overlay'}
          effectiveConfig={overlayRes.config}
          onToggleTune={() => setTuningCard(tuningCard === 'overlay' ? null : 'overlay')}
          onUpdateOverride={(ov) => onUpdateOverride('overlay', ov)}
          onExport={() => onExportUseCase('overlay', overlayRes.config)}
        >
          <div className="studio-inset relative flex h-full w-full flex-col justify-between overflow-hidden rounded-2xl p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[var(--text-primary)]">{routePage}</span>
              <div className="flex gap-1">
                {(['Home', 'Events', 'Pay'] as const).map((p) => (
                  <button
                    key={p}
                    onClick={() => triggerRoute(p)}
                    className={`rounded-md px-2 py-0.5 text-[10px] font-semibold transition ${
                      routePage === p
                        ? 'bg-[var(--accent)] text-white'
                        : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <div className="h-14 rounded-xl bg-[var(--bg-surface)]" />
              <div className="h-14 rounded-xl bg-[var(--bg-surface)]" />
              <div className="col-span-2 h-8 rounded-xl bg-[var(--bg-surface)]" />
            </div>

            {routeLoading && (
              <div className="absolute inset-0 flex items-center justify-center bg-[var(--bg-surface)]/85 backdrop-blur-md">
                <div className="flex h-20 w-40 items-center justify-center">
                  <MotionSvgRenderer doc={doc} config={overlayRes.config} />
                </div>
              </div>
            )}
          </div>
        </TemplateCard>

        {/* 6. Interactive Hover Badge */}
        <TemplateCard
          id="hover-badge"
          title="Hover Badge"
          speedBadge={hoverRes.modeLabel}
          activeMode={hoverRes.activeMode}
          icon={MousePointerClick}
          isTuning={tuningCard === 'hover-badge'}
          effectiveConfig={hoverRes.config}
          onToggleTune={() => setTuningCard(tuningCard === 'hover-badge' ? null : 'hover-badge')}
          onUpdateOverride={(ov) => onUpdateOverride('hover-badge', ov)}
          onExport={() => onExportUseCase('hover-badge', hoverRes.config)}
        >
          <div
            onMouseEnter={() => setHoverKey((k) => k + 1)}
            className="group flex w-full cursor-pointer items-center justify-center gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-5 py-5 transition hover:border-[var(--accent)]"
          >
            <div className="flex h-14 w-24 shrink-0 items-center justify-center">
              <MotionSvgRenderer doc={doc} config={hoverRes.config} replayKey={hoverKey} />
            </div>
            <div>
              <p className="text-sm font-bold text-[var(--text-primary)] transition group-hover:text-[var(--accent)]">
                Hover me
              </p>
              <p className="font-mono text-[11px] text-[var(--text-muted)]">
                trigger=&quot;hover&quot;
              </p>
            </div>
          </div>
        </TemplateCard>
      </div>
    </section>
  );
}

function TemplateCard({
  title,
  speedBadge,
  activeMode,
  icon: Icon,
  isTuning,
  effectiveConfig,
  onToggleTune,
  onUpdateOverride,
  onExport,
  extraAction,
  children,
}: {
  id: UseCaseId;
  title: string;
  speedBadge: string;
  activeMode: 'recommended' | 'studio' | 'custom';
  icon: typeof Sparkles;
  isTuning: boolean;
  effectiveConfig: AnimationConfig;
  onToggleTune: () => void;
  onUpdateOverride: (ov: TemplateMotionOverride) => void;
  onExport: () => void;
  extraAction?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="studio-card relative flex flex-col overflow-hidden rounded-3xl transition hover:border-[var(--border-strong)]">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <Icon className="h-4 w-4 shrink-0 text-[var(--accent)]" />
          <span className="truncate text-xs font-bold text-[var(--text-primary)]">{title}</span>
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[9.5px] font-semibold ${
              activeMode === 'recommended'
                ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                : activeMode === 'custom'
                  ? 'bg-[var(--accent-2-soft)] text-[var(--accent-2)]'
                  : 'bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]'
            }`}
          >
            {speedBadge}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {extraAction}
          <button
            onClick={onToggleTune}
            title="Tune this template's speed"
            className={`rounded-lg border p-1.5 transition ${
              isTuning
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {isTuning ? <X className="h-3.5 w-3.5" /> : <SlidersHorizontal className="h-3.5 w-3.5" />}
          </button>
          <button
            onClick={onExport}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
          >
            <Code2 className="h-3 w-3" />
            Code
          </button>
        </div>
      </div>

      {/* Inline Per-Card Speed Tuner Drawer */}
      {isTuning && (
        <div className="space-y-3 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-3 text-xs">
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-[var(--bg-surface-muted)] p-0.5 text-[10px] font-semibold">
            {(['recommended', 'studio', 'custom'] as const).map((m) => (
              <button
                key={m}
                onClick={() =>
                  onUpdateOverride({
                    mode: m,
                    duration: effectiveConfig.duration,
                    stagger: effectiveConfig.stagger,
                    playback: effectiveConfig.playback,
                    dashMode: effectiveConfig.dashMode,
                    ghostGuide: effectiveConfig.ghostGuide,
                  })
                }
                className={`rounded-lg py-1 capitalize transition ${
                  activeMode === m
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                {m === 'recommended' ? 'Smart' : m}
              </button>
            ))}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-[var(--text-secondary)]">Speed</span>
              <span className="font-mono font-semibold text-[var(--text-primary)]">
                {effectiveConfig.duration}s
              </span>
            </div>
            <input
              type="range"
              className="studio-slider w-full"
              min={0.35}
              max={5}
              step={0.05}
              value={effectiveConfig.duration}
              onChange={(e) =>
                onUpdateOverride({
                  mode: 'custom',
                  duration: parseFloat(e.target.value),
                  stagger: effectiveConfig.stagger,
                  playback: effectiveConfig.playback,
                  dashMode: effectiveConfig.dashMode,
                  ghostGuide: effectiveConfig.ghostGuide,
                })
              }
            />
          </div>

          <div className="grid grid-cols-3 gap-1">
            {(['once', 'loop', 'pingpong'] as PlaybackMode[]).map((pb) => (
              <button
                key={pb}
                onClick={() =>
                  onUpdateOverride({
                    mode: 'custom',
                    duration: effectiveConfig.duration,
                    stagger: effectiveConfig.stagger,
                    playback: pb,
                    dashMode: effectiveConfig.dashMode,
                    ghostGuide: effectiveConfig.ghostGuide,
                  })
                }
                className={`rounded-lg border py-1 text-[10px] font-semibold capitalize transition ${
                  effectiveConfig.playback === pb
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                }`}
              >
                {pb === 'pingpong' ? 'Breath' : pb}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex min-h-[210px] flex-1 items-center justify-center p-5">{children}</div>
    </div>
  );
}
