'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  Upload,
  Type,
  Shapes,
  RefreshCw,
  Ruler,
  PenTool,
  Sparkles,
  Search,
  X,
  Image as ImageIcon,
  Plus,
} from 'lucide-react';
import { AssetCategory, PremadeBoardAsset } from '@/types/board';
import { ASSET_CATEGORIES, PREMADE_BOARD_ASSETS } from '@/lib/boardAssets';

export type BoardUploadMode = 'as-is' | 'handdrawn' | 'crisp';

interface BoardLibraryPanelProps {
  isTracing: boolean;
  uploadMode: BoardUploadMode;
  onUploadModeChange: (mode: BoardUploadMode) => void;
  onAddPremadeAsset: (asset: PremadeBoardAsset) => void;
  onAddText: (preset: { text: string; fontFamily: 'hand' | 'sans' | 'mono'; fontSize: number }) => void;
  onUploadFile: (file: File) => void;
  onLoadStarterScene: (preset: 'explainer' | 'shorts' | 'blank') => void;
}

export default function BoardLibraryPanel({
  isTracing,
  uploadMode,
  onUploadModeChange,
  onAddPremadeAsset,
  onAddText,
  onUploadFile,
  onLoadStarterScene,
}: BoardLibraryPanelProps) {
  const [tab, setTab] = useState<'assets' | 'upload' | 'text'>('assets');
  const [category, setCategory] = useState<AssetCategory>('all');
  const [search, setSearch] = useState('');
  const [customText, setCustomText] = useState('');
  const [textFont, setTextFont] = useState<'hand' | 'sans' | 'mono'>('hand');
  const fileRef = useRef<HTMLInputElement>(null);

  const filteredAssets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return PREMADE_BOARD_ASSETS.filter((asset) => {
      if (category !== 'all' && asset.category !== category) return false;
      if (!q) return true;
      if (asset.name.toLowerCase().includes(q)) return true;
      if (asset.category.toLowerCase().includes(q)) return true;
      if (asset.tags?.some((t) => t.toLowerCase().includes(q))) return true;
      return false;
    });
  }, [category, search]);

  const handleCreateCustomText = () => {
    const trimmed = customText.trim();
    onAddText({
      text: trimmed || 'Your Headline',
      fontFamily: textFont,
      fontSize: textFont === 'hand' ? 60 : textFont === 'mono' ? 38 : 50,
    });
    setCustomText('');
  };

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[var(--bg-surface)]">
      {/* Top Tabs */}
      <div className="flex items-center gap-1 border-b border-[var(--border-subtle)] px-2.5 py-2">
        {(
          [
            { id: 'assets', label: `Icons`, icon: Shapes },
            { id: 'upload', label: 'Upload', icon: Upload },
            { id: 'text', label: 'Text', icon: Type },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex flex-1 items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition ${
              tab === id
                ? 'bg-[var(--bg-surface-muted)] text-[var(--text-primary)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Icon className={`h-3.5 w-3.5 shrink-0 ${tab === id ? 'text-[var(--accent)]' : 'opacity-60'}`} />
            <span className="truncate">{label}</span>
          </button>
        ))}
      </div>

      {tab === 'assets' && (
        <div className="flex flex-1 flex-col overflow-hidden">
          {/* Instant Search Bar */}
          <div className="border-b border-[var(--border-subtle)] p-2.5">
            <div className="studio-inset flex items-center gap-2 rounded-xl px-2.5 py-1.5">
              <Search className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search OpenAI, Africa, arrow, chip…"
                className="w-full bg-transparent text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none"
              />
              {search && (
                <button
                  onClick={() => setSearch('')}
                  className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Category Pills */}
            <div className="studio-scroll mt-2 flex gap-1 overflow-x-auto pb-0.5">
              {ASSET_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setCategory(cat.id)}
                  className={`shrink-0 rounded-lg px-2.5 py-1 text-[10px] font-bold transition ${
                    category === cat.id
                      ? 'bg-[var(--text-primary)] text-[var(--bg-surface)]'
                      : 'bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          {/* Compact 3-Column Visual SVG Grid */}
          <div className="studio-scroll grid flex-1 grid-cols-3 content-start gap-1.5 overflow-y-auto p-2.5">
            {filteredAssets.map((asset) => (
              <button
                key={asset.id}
                onClick={() => onAddPremadeAsset(asset)}
                title={asset.name}
                className="group relative flex flex-col items-center gap-1 rounded-xl border border-transparent bg-[var(--bg-elevated)] px-1.5 py-2 text-center transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-muted)]"
              >
                {asset.brandColor && (
                  <span
                    className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: asset.brandColor }}
                  />
                )}
                <div
                  className="flex h-8 w-full items-center justify-center text-[var(--text-primary)] transition group-hover:scale-105 group-hover:text-[var(--accent)]"
                  dangerouslySetInnerHTML={{
                    __html: asset.svg.replace('<svg ', '<svg class="max-h-7 max-w-full" '),
                  }}
                />
                <span className="w-full truncate text-[9px] font-medium text-[var(--text-secondary)] group-hover:text-[var(--text-primary)]">
                  {asset.name}
                </span>
              </button>
            ))}

            {filteredAssets.length === 0 && (
              <div className="col-span-3 py-10 text-center text-xs text-[var(--text-muted)]">
                No icons match &quot;{search}&quot;
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'upload' && (
        <div className="studio-scroll space-y-4 overflow-y-auto p-3.5">
          {/* 3-Way Upload Mode: Keep As-Is vs TraceMotion Sketch vs TraceMotion Crisp */}
          <div className="space-y-1.5">
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Image Import Mode
            </span>
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-[var(--bg-surface-muted)] p-1">
              <button
                onClick={() => onUploadModeChange('as-is')}
                className={`inline-flex flex-col items-center justify-center gap-1 rounded-lg py-2 text-[10px] font-bold transition ${
                  uploadMode === 'as-is'
                    ? 'bg-[var(--text-primary)] text-[var(--bg-surface)] shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <ImageIcon className="h-3.5 w-3.5" />
                As-Is
              </button>
              <button
                onClick={() => onUploadModeChange('handdrawn')}
                className={`inline-flex flex-col items-center justify-center gap-1 rounded-lg py-2 text-[10px] font-bold transition ${
                  uploadMode === 'handdrawn'
                    ? 'bg-[var(--accent)] text-white shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <PenTool className="h-3.5 w-3.5" />
                Sketch
              </button>
              <button
                onClick={() => onUploadModeChange('crisp')}
                className={`inline-flex flex-col items-center justify-center gap-1 rounded-lg py-2 text-[10px] font-bold transition ${
                  uploadMode === 'crisp'
                    ? 'bg-[var(--accent-2)] text-white shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Ruler className="h-3.5 w-3.5" />
                Crisp
              </button>
            </div>
            <p className="font-mono text-[10px] text-[var(--text-muted)]">
              {uploadMode === 'as-is'
                ? 'Keeps original full-color image (can convert to TraceMotion later)'
                : uploadMode === 'handdrawn'
                  ? 'Auto-traces image into self-drawing hand-sketched SVG'
                  : 'Auto-traces image into crisp straight-line animated SVG'}
            </p>
          </div>

          <input
            ref={fileRef}
            type="file"
            accept=".svg,image/svg+xml,image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onUploadFile(f);
              e.target.value = '';
            }}
          />

          <button
            onClick={() => fileRef.current?.click()}
            className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[var(--border-strong)] bg-[var(--bg-elevated)] p-6 text-center transition hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]"
          >
            {isTracing ? (
              <RefreshCw className="h-7 w-7 animate-spin text-[var(--accent)]" />
            ) : (
              <Upload className="h-7 w-7 text-[var(--accent)]" />
            )}
            <span className="text-xs font-bold text-[var(--text-primary)]">
              {isTracing
                ? 'Tracing onto Board…'
                : uploadMode === 'as-is'
                  ? 'Upload Image As-Is'
                  : 'Upload & TraceMotion'}
            </span>
            <span className="font-mono text-[10px] text-[var(--text-muted)]">
              PNG · JPG · WEBP · SVG
            </span>
          </button>

          {/* Starter Scene Presets */}
          <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
            <span className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              <Sparkles className="h-3 w-3 text-[var(--accent)]" />
              Starter Boards
            </span>
            <div className="grid grid-cols-1 gap-1.5">
              <button
                onClick={() => onLoadStarterScene('explainer')}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-left text-xs font-bold text-[var(--text-primary)] transition hover:border-[var(--accent)]"
              >
                YouTube Explainer (16:9)
              </button>
              <button
                onClick={() => onLoadStarterScene('shorts')}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-left text-xs font-bold text-[var(--text-primary)] transition hover:border-[var(--accent)]"
              >
                Shorts / Reels Hook (9:16)
              </button>
              <button
                onClick={() => onLoadStarterScene('blank')}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-left text-xs font-semibold text-[var(--text-secondary)] transition hover:text-[var(--text-primary)]"
              >
                Blank Board
              </button>
            </div>
          </div>
        </div>
      )}

      {tab === 'text' && (
        <div className="studio-scroll space-y-3 overflow-y-auto p-3.5">
          {/* Direct Type-and-Add Composer */}
          <div className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
            <textarea
              rows={2}
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleCreateCustomText();
                }
              }}
              placeholder="Type your headline or callout…"
              className="studio-inset w-full resize-none rounded-xl p-2.5 text-xs font-semibold text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-[var(--accent)]"
            />
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-[var(--bg-surface-muted)] p-0.5 text-[10px] font-bold">
              {(
                [
                  { id: 'hand', label: 'Marker' },
                  { id: 'sans', label: 'Bold' },
                  { id: 'mono', label: 'Mono' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  onClick={() => setTextFont(f.id)}
                  className={`rounded-lg py-1 transition ${
                    textFont === f.id
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <button
              onClick={handleCreateCustomText}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[var(--accent-hover)]"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Text to Board
            </button>
            <p className="text-center font-mono text-[9.5px] text-[var(--text-muted)]">
              Tip: Double-click any text on Board to edit inline
            </p>
          </div>

          {/* Quick Style Starters */}
          <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
            <button
              onClick={() =>
                onAddText({ text: 'Key Idea Here', fontFamily: 'hand', fontSize: 60 })
              }
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-left transition hover:border-[var(--accent)]"
            >
              <span
                className="block text-xl font-bold text-[var(--text-primary)]"
                style={{ fontFamily: 'var(--font-hand), cursive' }}
              >
                Handwritten Marker
              </span>
            </button>
            <button
              onClick={() =>
                onAddText({ text: 'STEP 01', fontFamily: 'sans', fontSize: 50 })
              }
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-left transition hover:border-[var(--accent)]"
            >
              <span className="block text-base font-extrabold tracking-tight text-[var(--text-primary)]">
                Bold Editorial
              </span>
            </button>
            <button
              onClick={() =>
                onAddText({ text: 'input -> output', fontFamily: 'mono', fontSize: 36 })
              }
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-left transition hover:border-[var(--accent)]"
            >
              <span className="block font-mono text-xs font-bold text-[var(--text-primary)]">
                Code / Diagram Label
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
