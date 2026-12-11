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
  ArrowDownUp,
  Film,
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
  templateExportLabel?: string | null;
  isExportingVideo: boolean;
  onFormatChange: (fmt: ExportFormat) => void;
  onTriggerChange: (trigger: TriggerMode) => void;
  onUseCaseChange: (uc: UseCaseId) => void;
  onExportVideo: () => void;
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
  { id: 'scroll', label: 'On Scroll', icon: ArrowDownUp },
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
  templateExportLabel,
  isExportingVideo,
  onFormatChange,
  onTriggerChange,
  onUseCaseChange,
  onExportVideo,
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
    <section id="export" className="border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
      <div className="mx-auto max-w-7xl px-5 py-16">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--accent)]">
              03 / Ship Anywhere
            </span>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              Export code or video
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1">
            {TRIGGERS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => onTriggerChange(id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  config.trigger === id
                    ? 'bg-[var(--text-primary)] text-[var(--bg-surface)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="studio-card overflow-hidden rounded-3xl">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {FORMAT_TABS.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => onFormatChange(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    selectedFormat === tab.id
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)] ring-1 ring-[var(--accent)]/40'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <FileCode2 className="h-3.5 w-3.5" />
                  {tab.label}
                  <span className="font-mono text-[10px] opacity-65">{tab.ext}</span>
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="hidden font-mono text-[11px] text-[var(--text-muted)] xl:inline">
                {lineCount} lines
              </span>
              <button
                onClick={onExportVideo}
                disabled={isExportingVideo}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-60"
                title="Render and download an animated .webm video clip"
              >
                <Film className="h-3.5 w-3.5" />
                {isExportingVideo ? 'Recording…' : 'Video .webm'}
              </button>
              <button
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)]"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#0D7A5F]" />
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
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[var(--accent-hover)]"
              >
                <Download className="h-3.5 w-3.5" />
                {generated.filename}
              </button>
            </div>
          </div>

          {selectedFormat === 'template' && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-4 py-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {USE_CASE_LABELS.map((uc) => (
                  <button
                    key={uc.id}
                    onClick={() => onUseCaseChange(uc.id)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                      selectedUseCase === uc.id
                        ? 'bg-[var(--text-primary)] text-[var(--bg-surface)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {uc.label}
                  </button>
                ))}
              </div>
              {templateExportLabel && (
                <span className="font-mono text-[10px] font-semibold text-[var(--accent)]">
                  Using: {templateExportLabel}
                </span>
              )}
            </div>
          )}

          <pre className="studio-scroll max-h-[380px] overflow-auto bg-[var(--bg-code)] p-5 font-mono text-xs leading-relaxed text-[#E7E5DF]">
            <code>{generated.code}</code>
          </pre>
        </div>
      </div>
    </section>
  );
}
