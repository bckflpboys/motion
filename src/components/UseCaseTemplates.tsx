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
} from 'lucide-react';
import { AnimationConfig, ParsedSvgDoc, UseCaseId } from '@/types/motion';
import MotionSvgRenderer from './MotionSvgRenderer';

interface UseCaseTemplatesProps {
  doc: ParsedSvgDoc;
  config: AnimationConfig;
  onExportUseCase: (useCase: UseCaseId) => void;
}

export default function UseCaseTemplates({
  doc,
  config,
  onExportUseCase,
}: UseCaseTemplatesProps) {
  const [payState, setPayState] = useState<'idle' | 'loading' | 'done'>('idle');
  const triggerPayButton = () => {
    if (payState === 'loading') return;
    setPayState('loading');
    setTimeout(() => setPayState('done'), Math.min(3200, Math.max(1600, config.duration * 1000)));
    setTimeout(
      () => setPayState('idle'),
      Math.min(5200, Math.max(3600, config.duration * 1000 + 1800))
    );
  };

  const [splashKey, setSplashKey] = useState(1);
  const [heroKey, setHeroKey] = useState(1);

  const [procState, setProcState] = useState<'processing' | 'done'>('processing');
  const [procKey, setProcKey] = useState(1);
  const triggerProcessing = () => {
    setProcState('processing');
    setProcKey((k) => k + 1);
    setTimeout(() => setProcState('done'), Math.min(3000, Math.max(1700, config.duration * 1000)));
  };

  const [routeLoading, setRouteLoading] = useState(false);
  const [routePage, setRoutePage] = useState<'Dashboard' | 'Tickets' | 'Checkout'>('Dashboard');
  const triggerRoute = (next: 'Dashboard' | 'Tickets' | 'Checkout') => {
    setRouteLoading(true);
    setTimeout(() => {
      setRoutePage(next);
      setRouteLoading(false);
    }, 1500);
  };

  const [hoverKey, setHoverKey] = useState(1);

  const loopingConfig: AnimationConfig = {
    ...config,
    playback: 'pingpong',
  };

  return (
    <section id="templates" className="relative mx-auto max-w-7xl px-5 py-16">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-[0.24em] text-cyan-400">
            Live Contexts
          </span>
          <h2 className="mt-1.5 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Interactive UI Showcase
          </h2>
        </div>
        <span className="rounded-full border border-white/10 bg-white/[0.03] px-3.5 py-1.5 text-xs text-zinc-400">
          Click any card to test live
        </span>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {/* 1. Checkout Pay Button */}
        <TemplateCard
          title="Pay Button"
          tag="Press"
          icon={CreditCard}
          onExport={() => onExportUseCase('button')}
        >
          <div className="flex w-full flex-col items-center justify-center rounded-2xl border border-white/[0.06] bg-black/40 p-5">
            <div className="mb-4 flex w-full items-center justify-between text-xs text-zinc-400">
              <span>Total</span>
              <span className="font-mono font-bold text-white">R 450.00</span>
            </div>
            <button
              onClick={triggerPayButton}
              className={`relative flex h-13 w-full items-center justify-center gap-2.5 rounded-xl px-5 text-sm font-bold text-white shadow-lg transition-all active:scale-[0.98] ${
                payState === 'done'
                  ? 'bg-emerald-500 shadow-emerald-500/25'
                  : 'bg-gradient-to-r from-violet-600 via-fuchsia-600 to-purple-600 shadow-violet-500/25 hover:brightness-110'
              }`}
            >
              {payState === 'loading' ? (
                <div className="flex h-9 w-24 items-center justify-center">
                  <MotionSvgRenderer
                    doc={doc}
                    config={{ ...config, strokeWidth: Math.max(3, config.strokeWidth), playback: 'loop' }}
                    overrideColor="#FFFFFF"
                    disableGlow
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
          title="Splash Loader"
          tag="On load"
          icon={Sparkles}
          onExport={() => onExportUseCase('splash')}
          extraAction={
            <button
              onClick={() => setSplashKey((k) => k + 1)}
              className="rounded-lg border border-white/10 p-1.5 text-zinc-400 transition hover:bg-white/10 hover:text-white"
              title="Replay"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          }
        >
          <div className="flex h-full w-full flex-col items-center justify-center rounded-2xl border border-white/[0.06] bg-[#06060A] p-6">
            <div className="flex h-24 w-full max-w-[200px] items-center justify-center">
              <MotionSvgRenderer
                doc={doc}
                config={loopingConfig}
                replayKey={splashKey}
              />
            </div>
            <div className="mt-5 h-1 w-32 overflow-hidden rounded-full bg-white/10">
              <div
                key={splashKey}
                className="h-full w-full origin-left rounded-full bg-gradient-to-r from-violet-500 via-fuchsia-400 to-cyan-400 animate-pulse"
              />
            </div>
          </div>
        </TemplateCard>

        {/* 3. Landing Hero Reveal */}
        <TemplateCard
          title="Landing Hero"
          tag="Brand intro"
          icon={Globe}
          onExport={() => onExportUseCase('hero')}
          extraAction={
            <button
              onClick={() => setHeroKey((k) => k + 1)}
              className="rounded-lg border border-white/10 p-1.5 text-zinc-400 transition hover:bg-white/10 hover:text-white"
              title="Replay"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          }
        >
          <div className="flex h-full w-full flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#08080F]">
            <div className="flex items-center justify-between border-b border-white/[0.06] bg-black/30 px-3 py-2">
              <div className="flex gap-1.5">
                <span className="h-2 w-2 rounded-full bg-rose-400/50" />
                <span className="h-2 w-2 rounded-full bg-amber-400/50" />
                <span className="h-2 w-2 rounded-full bg-emerald-400/50" />
              </div>
              <div className="h-2 w-24 rounded-full bg-white/10" />
            </div>
            <div className="canvas-aurora flex flex-1 flex-col items-center justify-center p-4 text-center">
              <div className="flex h-20 w-full max-w-[190px] items-center justify-center">
                <MotionSvgRenderer
                  doc={doc}
                  config={{ ...config, playback: 'once' }}
                  replayKey={heroKey}
                />
              </div>
              <div className="mt-3 h-2 w-28 rounded-full bg-white/80" />
              <div className="mt-1.5 h-1.5 w-16 rounded-full bg-white/20" />
            </div>
          </div>
        </TemplateCard>

        {/* 4. Processing Modal */}
        <TemplateCard
          title="Processing Card"
          tag="Async"
          icon={ShieldCheck}
          onExport={() => onExportUseCase('processing')}
        >
          <div className="flex w-full flex-col items-center justify-center rounded-2xl border border-white/[0.07] bg-black/40 p-5 text-center">
            {procState === 'processing' ? (
              <div className="flex h-20 w-full max-w-[170px] items-center justify-center">
                <MotionSvgRenderer
                  doc={doc}
                  config={loopingConfig}
                  replayKey={procKey}
                />
              </div>
            ) : (
              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/40">
                <Check className="h-9 w-9" />
              </div>
            )}
            <p className="mt-3 text-xs font-semibold text-white">
              {procState === 'processing' ? 'Confirming…' : 'Done'}
            </p>
            <button
              onClick={triggerProcessing}
              className="mt-2.5 rounded-full border border-white/12 bg-white/[0.05] px-3 py-1 text-[11px] font-semibold text-zinc-300 transition hover:bg-white/10 hover:text-white"
            >
              Simulate
            </button>
          </div>
        </TemplateCard>

        {/* 5. Route Overlay */}
        <TemplateCard
          title="Route Overlay"
          tag="Transition"
          icon={Layers}
          onExport={() => onExportUseCase('overlay')}
        >
          <div className="relative flex h-full w-full flex-col justify-between overflow-hidden rounded-2xl border border-white/[0.07] bg-[#090910] p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-white">{routePage}</span>
              <div className="flex gap-1">
                {(['Dashboard', 'Tickets', 'Checkout'] as const).map((p) => (
                  <button
                    key={p}
                    onClick={() => triggerRoute(p)}
                    className={`rounded-md px-2 py-0.5 text-[10px] font-semibold transition ${
                      routePage === p
                        ? 'bg-violet-500 text-white'
                        : 'bg-white/[0.05] text-zinc-400 hover:text-white'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <div className="h-14 rounded-xl bg-white/[0.04]" />
              <div className="h-14 rounded-xl bg-white/[0.04]" />
              <div className="col-span-2 h-8 rounded-xl bg-white/[0.04]" />
            </div>

            {routeLoading && (
              <div className="absolute inset-0 flex items-center justify-center bg-[#06060A]/85 backdrop-blur-md">
                <div className="flex h-20 w-40 items-center justify-center">
                  <MotionSvgRenderer doc={doc} config={{ ...config, playback: 'loop' }} />
                </div>
              </div>
            )}
          </div>
        </TemplateCard>

        {/* 6. Hover Interaction */}
        <TemplateCard
          title="Hover Badge"
          tag="Pointer"
          icon={MousePointerClick}
          onExport={() => onExportUseCase('hover-badge')}
        >
          <div
            onMouseEnter={() => setHoverKey((k) => k + 1)}
            className="group flex w-full cursor-pointer items-center justify-center gap-4 rounded-2xl border border-white/10 bg-black/35 px-5 py-5 transition hover:border-cyan-400/50 hover:bg-cyan-500/[0.07]"
          >
            <div className="flex h-14 w-24 shrink-0 items-center justify-center">
              <MotionSvgRenderer
                doc={doc}
                config={{ ...config, playback: 'once', duration: Math.min(1.4, config.duration) }}
                replayKey={hoverKey}
              />
            </div>
            <div>
              <p className="text-sm font-bold text-white transition group-hover:text-cyan-200">
                Hover me
              </p>
              <p className="font-mono text-[11px] text-zinc-500">trigger=&quot;hover&quot;</p>
            </div>
          </div>
        </TemplateCard>
      </div>
    </section>
  );
}

function TemplateCard({
  title,
  tag,
  icon: Icon,
  onExport,
  extraAction,
  children,
}: {
  title: string;
  tag: string;
  icon: typeof Sparkles;
  onExport: () => void;
  extraAction?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="studio-surface group flex flex-col overflow-hidden rounded-3xl transition duration-200 hover:border-white/15">
      <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3">
        <div className="flex items-center gap-2">
          <Icon className="h-4 w-4 text-violet-400" />
          <span className="text-xs font-bold text-white">{title}</span>
          <span className="rounded-full bg-white/[0.05] px-2 py-0.5 text-[10px] text-zinc-400">
            {tag}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {extraAction}
          <button
            onClick={onExport}
            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-zinc-300 transition hover:border-violet-400/60 hover:bg-violet-500/20 hover:text-white"
          >
            <Code2 className="h-3 w-3" />
            Code
          </button>
        </div>
      </div>
      <div className="flex min-h-[215px] flex-1 items-center justify-center p-5">{children}</div>
    </div>
  );
}
