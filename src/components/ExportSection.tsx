'use client';

import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileCode2,
  Play,
  MousePointerClick,
  Hand,
  Loader2,
} from 'lucide-react';
import {
  AnimationConfig,
  ExportFormat,
  ParsedSvgDoc,
  TriggerMode,
  UseCaseId,
} from '@/types/motion';
import { generateCodeForFormat } from '@/lib/codeGenerator';

interface ExportSectionProps {
  doc: ParsedSvgDoc;
  config: AnimationConfig;
  selectedFormat: ExportFormat;
  selectedUseCase: UseCaseId;
  onFormatChange: (fmt: ExportFormat) => void;
  onTriggerChange: (trigger: TriggerMode) => void;
  onUseCaseChange: (uc: UseCaseId) => void;
}

const FORMAT_TABS: { id: ExportFormat; label: string; ext: string }[] = [
  { id: 'react', label: 'React / Next.js', ext: '.tsx' },
  { id: 'svg', label: 'Standalone SVG', ext: '.svg' },
  { id: 'html', label: 'HTML + JS', ext: '.html' },
  { id: 'webcomponent', label: 'Web Component', ext: '.js' },
  { id: 'template', label: 'UI Template', ext: '.tsx' },
];

const TRIGGERS: { id: TriggerMode; label: string; icon: typeof Play }[] = [
  { id: 'mount', label: 'On Load', icon: Play },
  { id: 'click', label: 'On Press', icon: MousePointerClick },
  { id: 'hover', label: 'On Hover', icon: Hand },
  { id: 'active', label: 'Loading Prop', icon: Loader2 },
];

const USE_CASE_LABELS: { id: UseCaseId; label: string }[] = [
  { id: 'button', label: 'Pay Button' },
  { id: 'splash', label: 'Splash Loader' },
  { id: 'hero', label: 'Hero Reveal' },
  { id: 'processing', label: 'Processing Modal' },
  { id: 'overlay', label: 'Route Overlay' },
  { id: 'hover-badge', label: 'Hover Badge' },
];

export default function ExportSection({
  doc,
  config,
  selectedFormat,
  selectedUseCase,
  onFormatChange,
  onTriggerChange,
  onUseCaseChange,
}: ExportSectionProps) {
  const [copied, setCopied] = useState(false);

  const generated = useMemo(
    () => generateCodeForFormat(doc, config, selectedFormat, selectedUseCase),
    [doc, config, selectedFormat, selectedUseCase]
  );

  const lineCount = useMemo(() => generated.code.split('\n').length, [generated.code]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(generated.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback
    }
  };

  const handleDownload = () => {
    const mime =
      selectedFormat === 'svg'
        ? 'image/svg+xml'
        : selectedFormat === 'html'
          ? 'text/html'
          : 'text/plain;charset=utf-8';
    const blob = new Blob([generated.code], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = generated.filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section id="export" className="border-t border-white/[0.06] bg-[#06060A]">
      <div className="mx-auto max-w-7xl px-5 py-16">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-[0.24em] text-violet-400">
              Drop-In Export
            </span>
            <h2 className="mt-1.5 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              Import &amp; trigger anywhere
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-2xl border border-white/[0.08] bg-[#0E0E15] p-1">
            {TRIGGERS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => onTriggerChange(id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  config.trigger === id
                    ? 'bg-white text-zinc-950 shadow'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="studio-surface overflow-hidden rounded-3xl">
          {/* IDE Window Chrome + Format Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] bg-black/35 px-4 py-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="mr-2 hidden items-center gap-1.5 sm:flex">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-400/50" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400/50" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/50" />
              </div>

              {FORMAT_TABS.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => onFormatChange(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    selectedFormat === tab.id
                      ? 'bg-violet-500/20 text-violet-200 ring-1 ring-violet-400/50'
                      : 'text-zinc-400 hover:bg-white/[0.04] hover:text-white'
                  }`}
                >
                  <FileCode2 className="h-3.5 w-3.5" />
                  {tab.label}
                  <span className="font-mono text-[10px] opacity-60">{tab.ext}</span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <span className="hidden font-mono text-[11px] text-zinc-500 lg:inline">
                {lineCount} lines
              </span>
              <button
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/10"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy
                  </>
                )}
              </button>
              <button
                onClick={handleDownload}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2 text-xs font-bold text-white shadow-lg shadow-violet-500/25 transition hover:brightness-110"
              >
                <Download className="h-3.5 w-3.5" />
                {generated.filename}
              </button>
            </div>
          </div>

          {selectedFormat === 'template' && (
            <div className="flex flex-wrap items-center gap-1.5 border-b border-white/[0.06] bg-black/20 px-4 py-2.5">
              {USE_CASE_LABELS.map((uc) => (
                <button
                  key={uc.id}
                  onClick={() => onUseCaseChange(uc.id)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                    selectedUseCase === uc.id
                      ? 'bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-400/40'
                      : 'text-zinc-400 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  {uc.label}
                </button>
              ))}
            </div>
          )}

          <pre className="studio-scroll max-h-[380px] overflow-auto bg-[#07070B] p-5 font-mono text-xs leading-relaxed text-zinc-300">
            <code>{generated.code}</code>
          </pre>
        </div>
      </div>
    </section>
  );
}
