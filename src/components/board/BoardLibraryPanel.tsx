'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  Upload,
  Type,
  Shapes,
  RefreshCw,
  Ruler,
  PenTool,
  Search,
  X,
  Image as ImageIcon,
  Plus,
  FileText,
  Eye,
  EyeOff,
  BookOpen,
  Film,
} from 'lucide-react';
import { AssetCategory, BoardItem, PremadeBoardAsset } from '@/types/board';
import { ASSET_CATEGORIES, PREMADE_BOARD_ASSETS } from '@/lib/boardAssets';
import { formatVideoTime } from '@/lib/videoBoardEngine';

export type BoardUploadMode = 'as-is' | 'handdrawn' | 'crisp';

interface BoardLibraryPanelProps {
  isTracing: boolean;
  isImportingVideo?: boolean;
  docImportStatus?: string | null;
  uploadMode: BoardUploadMode;
  documents: BoardItem[];
  videos: BoardItem[];
  selectedItemIds: string[];
  onUploadModeChange: (mode: BoardUploadMode) => void;
  onAddPremadeAsset: (asset: PremadeBoardAsset) => void;
  onAddText: (preset: { text: string; fontFamily: 'hand' | 'sans' | 'mono'; fontSize: number }) => void;
  onUploadFile: (file: File) => void;
  onUploadVideoFile: (file: File) => void;
  onUploadDocumentFiles: (files: File[]) => void;
  onAddSampleDocument: () => void;
  onSelectDocument: (id: string) => void;
  onToggleDocumentEnabled: (id: string, visible: boolean) => void;
  onLoadStarterScene: (preset: 'explainer' | 'shorts' | 'blank') => void;
}

export default function BoardLibraryPanel({
  isTracing,
  isImportingVideo = false,
  docImportStatus,
  uploadMode,
  documents,
  videos,
  selectedItemIds,
  onUploadModeChange,
  onAddPremadeAsset,
  onAddText,
  onUploadFile,
  onUploadVideoFile,
  onUploadDocumentFiles,
  onAddSampleDocument,
  onSelectDocument,
  onToggleDocumentEnabled,
  onLoadStarterScene,
}: BoardLibraryPanelProps) {
  const [tab, setTab] = useState<'assets' | 'upload' | 'docs' | 'text'>('assets');
  const [category, setCategory] = useState<AssetCategory>('all');
  const [search, setSearch] = useState('');
  const [hoveredAssetName, setHoveredAssetName] = useState<string | null>(null);
  const [customText, setCustomText] = useState('');
  const [textFont, setTextFont] = useState<'hand' | 'sans' | 'mono'>('hand');
  const fileRef = useRef<HTMLInputElement>(null);
  const videoFileRef = useRef<HTMLInputElement>(null);
  const docFileRef = useRef<HTMLInputElement>(null);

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
      {/* Clean Underline Tab Bar */}
      <div className="flex border-b border-[var(--border-subtle)] px-1.5">
        {(
          [
            { id: 'assets', label: 'Icons', icon: Shapes },
            { id: 'upload', label: 'Media', icon: Upload },
            { id: 'docs', label: 'Docs', icon: FileText },
            { id: 'text', label: 'Text', icon: Type },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`relative flex flex-1 items-center justify-center gap-1 py-2.5 text-[11px] font-semibold transition ${
              tab === id
                ? 'text-[var(--text-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{label}</span>
            {tab === id && (
              <span className="absolute right-1.5 bottom-0 left-1.5 h-[2px] rounded-full bg-[var(--text-primary)]" />
            )}
          </button>
        ))}
      </div>

      {tab === 'assets' && (
        <div className="flex flex-1 flex-col overflow-hidden">
          <div className="space-y-2 border-b border-[var(--border-subtle)] p-2.5">
            <div className="flex items-center gap-1.5 rounded-lg bg-[var(--bg-surface-muted)] px-2.5 py-1.5">
              <Search className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search 250+ icons, AI, maps…"
                className="w-full bg-transparent text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none"
              />
              {search && (
                <button
                  onClick={() => setSearch('')}
                  className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>

            <div className="flex items-center justify-between gap-2">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as AssetCategory)}
                className="flex-1 cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-[11px] font-semibold text-[var(--text-primary)] outline-none"
              >
                {ASSET_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
              <span className="shrink-0 font-mono text-[10px] text-[var(--text-muted)]">
                {filteredAssets.length}
              </span>
            </div>
          </div>

          <div className="studio-scroll grid flex-1 grid-cols-[repeat(auto-fill,minmax(56px,1fr))] content-start gap-1.5 overflow-y-auto p-2.5">
            {filteredAssets.map((asset) => (
              <button
                key={asset.id}
                onClick={() => onAddPremadeAsset(asset)}
                onMouseEnter={() => setHoveredAssetName(asset.name)}
                onMouseLeave={() => setHoveredAssetName(null)}
                title={asset.name}
                className="group relative flex aspect-square items-center justify-center rounded-xl border border-transparent bg-[var(--bg-elevated)] p-2.5 text-[var(--text-primary)] transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--accent)]"
              >
                {asset.brandColor && (
                  <span
                    className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full opacity-80"
                    style={{ backgroundColor: asset.brandColor }}
                  />
                )}
                <div
                  className="flex h-full w-full items-center justify-center transition group-hover:scale-110"
                  dangerouslySetInnerHTML={{
                    __html: asset.svg.replace('<svg ', '<svg class="max-h-7 max-w-full" '),
                  }}
                />
              </button>
            ))}

            {filteredAssets.length === 0 && (
              <div className="col-span-full py-10 text-center text-xs text-[var(--text-muted)]">
                No matches for &quot;{search}&quot;
              </div>
            )}
          </div>

          <div className="flex h-7 shrink-0 items-center justify-between border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-[10px] text-[var(--text-secondary)]">
            <span className="truncate font-medium">
              {hoveredAssetName || 'Click icon to place on board'}
            </span>
          </div>
        </div>
      )}

      {tab === 'upload' && (
        <div className="studio-scroll space-y-4 overflow-y-auto p-3.5">
          <div className="space-y-2">
            <span className="text-[11px] font-medium text-[var(--text-secondary)]">
              Import style
            </span>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-[var(--bg-surface-muted)] p-0.5 text-[11px] font-semibold">
              {(
                [
                  { id: 'as-is', label: 'As-Is', icon: ImageIcon },
                  { id: 'handdrawn', label: 'Sketch', icon: PenTool },
                  { id: 'crisp', label: 'Crisp', icon: Ruler },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => onUploadModeChange(id)}
                  className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 transition ${
                    uploadMode === id
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="h-3 w-3" />
                  {label}
                </button>
              ))}
            </div>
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
            className="flex w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-elevated)] p-5 text-center transition hover:border-[var(--accent)]"
          >
            {isTracing ? (
              <RefreshCw className="h-5 w-5 animate-spin text-[var(--accent)]" />
            ) : (
              <Upload className="h-5 w-5 text-[var(--text-secondary)]" />
            )}
            <span className="text-xs font-semibold text-[var(--text-primary)]">
              {isTracing ? 'Tracing…' : 'Upload Image or SVG'}
            </span>
            <span className="font-mono text-[10px] text-[var(--text-muted)]">
              PNG · JPG · WEBP · SVG
            </span>
          </button>

          {/* Video Uploader with Seek / Jump Stops */}
          <input
            ref={videoFileRef}
            type="file"
            accept="video/mp4,video/webm,video/quicktime,video/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onUploadVideoFile(f);
              e.target.value = '';
            }}
          />
          <button
            onClick={() => videoFileRef.current?.click()}
            disabled={isImportingVideo}
            className="flex w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-elevated)] p-5 text-center transition hover:border-[var(--accent)] disabled:opacity-65"
          >
            {isImportingVideo ? (
              <RefreshCw className="h-5 w-5 animate-spin text-[var(--accent)]" />
            ) : (
              <Film className="h-5 w-5 text-[var(--accent)]" />
            )}
            <span className="text-xs font-semibold text-[var(--text-primary)]">
              {isImportingVideo ? 'Loading Video…' : 'Upload Video'}
            </span>
            <span className="font-mono text-[10px] text-[var(--text-muted)]">
              MP4 · WEBM · MOV · Seek &amp; Jump
            </span>
          </button>

          {/* Project Videos List with Enable/Disable toggle */}
          {videos.length > 0 && (
            <div className="space-y-1.5 border-t border-[var(--border-subtle)] pt-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                  Project Videos
                </span>
                <span className="font-mono text-[10px] text-[var(--text-muted)]">
                  {videos.length}
                </span>
              </div>
              <div className="space-y-1.5">
                {videos.map((vidItem) => {
                  const isSelected = selectedItemIds.includes(vidItem.id);
                  const dur = vidItem.videoData?.videoDuration ?? 0;
                  return (
                    <div
                      key={vidItem.id}
                      onClick={() => onSelectDocument(vidItem.id)}
                      className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-2.5 py-2 transition ${
                        isSelected
                          ? 'border-[var(--text-primary)] bg-[var(--bg-surface-muted)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]'
                      } ${!vidItem.visible ? 'opacity-60' : ''}`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-semibold text-[var(--text-primary)]">
                          {vidItem.name}
                        </div>
                        <div className="font-mono text-[9.5px] text-[var(--text-muted)]">
                          {formatVideoTime(dur)} · {vidItem.visible ? 'On Board' : 'Disabled'}
                        </div>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleDocumentEnabled(vidItem.id, !vidItem.visible);
                        }}
                        title={vidItem.visible ? 'Disable on board' : 'Enable on board'}
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition ${
                          vidItem.visible
                            ? 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                            : 'border-transparent bg-[var(--bg-surface-muted)] text-[var(--text-muted)]'
                        }`}
                      >
                        {vidItem.visible ? (
                          <Eye className="h-3.5 w-3.5" />
                        ) : (
                          <EyeOff className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="space-y-1.5 border-t border-[var(--border-subtle)] pt-3">
            <span className="text-[11px] font-medium text-[var(--text-secondary)]">
              Starter scenes
            </span>
            <div className="space-y-1">
              {(
                [
                  { id: 'explainer', label: 'YouTube Explainer (16:9)' },
                  { id: 'shorts', label: 'Shorts / Reels (9:16)' },
                  { id: 'blank', label: 'Blank Canvas' },
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  onClick={() => onLoadStarterScene(s.id)}
                  className="w-full rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-surface-muted)]"
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'docs' && (
        <div className="studio-scroll flex-1 space-y-3.5 overflow-y-auto p-3.5">
          <input
            ref={docFileRef}
            type="file"
            multiple
            accept=".pdf,.docx,.txt,.md,.csv,.json,image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              const list = e.target.files ? Array.from(e.target.files) : [];
              if (list.length > 0) onUploadDocumentFiles(list);
              e.target.value = '';
            }}
          />

          <button
            onClick={() => docFileRef.current?.click()}
            disabled={Boolean(docImportStatus)}
            className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-elevated)] p-5 text-center transition hover:border-[var(--accent)] disabled:opacity-65"
          >
            {docImportStatus ? (
              <RefreshCw className="h-5 w-5 animate-spin text-[var(--accent)]" />
            ) : (
              <FileText className="h-5 w-5 text-[var(--text-secondary)]" />
            )}
            <span className="text-xs font-semibold text-[var(--text-primary)]">
              {docImportStatus || 'Import Document'}
            </span>
            <span className="font-mono text-[10px] text-[var(--text-muted)]">
              PDF · DOCX · TXT · MD · Multi-Image
            </span>
          </button>

          <button
            onClick={onAddSampleDocument}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] py-2 text-[11px] font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-muted)]"
          >
            <BookOpen className="h-3.5 w-3.5 text-[var(--accent)]" />
            Load Sample 10-Page Dossier
          </button>

          {/* Imported Documents List with instant Board Enable/Disable toggle */}
          <div className="space-y-1.5 border-t border-[var(--border-subtle)] pt-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                Project Documents
              </span>
              <span className="font-mono text-[10px] text-[var(--text-muted)]">
                {documents.length}
              </span>
            </div>

            {documents.length === 0 ? (
              <div className="rounded-xl bg-[var(--bg-elevated)] px-3 py-4 text-center text-[11px] text-[var(--text-muted)]">
                No documents yet
              </div>
            ) : (
              <div className="space-y-1.5">
                {documents.map((docItem) => {
                  const isSelected = selectedItemIds.includes(docItem.id);
                  const pageCount = docItem.documentData?.pages.length ?? 0;
                  return (
                    <div
                      key={docItem.id}
                      onClick={() => onSelectDocument(docItem.id)}
                      className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-2.5 py-2 transition ${
                        isSelected
                          ? 'border-[var(--text-primary)] bg-[var(--bg-surface-muted)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]'
                      } ${!docItem.visible ? 'opacity-60' : ''}`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-semibold text-[var(--text-primary)]">
                          {docItem.name}
                        </div>
                        <div className="font-mono text-[9.5px] text-[var(--text-muted)]">
                          {pageCount} pages · {docItem.visible ? 'On Board' : 'Disabled'}
                        </div>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleDocumentEnabled(docItem.id, !docItem.visible);
                        }}
                        title={docItem.visible ? 'Disable on board' : 'Enable on board'}
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition ${
                          docItem.visible
                            ? 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                            : 'border-transparent bg-[var(--bg-surface-muted)] text-[var(--text-muted)]'
                        }`}
                      >
                        {docItem.visible ? (
                          <Eye className="h-3.5 w-3.5" />
                        ) : (
                          <EyeOff className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'text' && (
        <div className="studio-scroll space-y-3 overflow-y-auto p-3.5">
          <div className="space-y-2">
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
              placeholder="Write headline or note…"
              className="w-full resize-none rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5 text-xs font-medium text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-[var(--text-primary)]"
            />
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-[var(--bg-surface-muted)] p-0.5 text-[11px] font-semibold">
              {(
                [
                  { id: 'hand', label: 'Marker' },
                  { id: 'sans', label: 'Sans' },
                  { id: 'mono', label: 'Mono' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  onClick={() => setTextFont(f.id)}
                  className={`rounded-md py-1 transition ${
                    textFont === f.id
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <button
              onClick={handleCreateCustomText}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--text-primary)] py-2 text-xs font-semibold text-[var(--bg-surface)] transition hover:opacity-90"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Text
            </button>
          </div>

          <div className="space-y-1 border-t border-[var(--border-subtle)] pt-3">
            <button
              onClick={() => onAddText({ text: 'Key Idea', fontFamily: 'hand', fontSize: 60 })}
              className="w-full rounded-lg px-2.5 py-2 text-left transition hover:bg-[var(--bg-surface-muted)]"
            >
              <span
                className="block text-xl font-bold text-[var(--text-primary)]"
                style={{ fontFamily: 'var(--font-hand), cursive' }}
              >
                Handwritten Title
              </span>
            </button>
            <button
              onClick={() => onAddText({ text: 'STEP 01', fontFamily: 'sans', fontSize: 48 })}
              className="w-full rounded-lg px-2.5 py-2 text-left transition hover:bg-[var(--bg-surface-muted)]"
            >
              <span className="block text-sm font-extrabold tracking-tight text-[var(--text-primary)]">
                Bold Heading
              </span>
            </button>
            <button
              onClick={() => onAddText({ text: 'input -> output', fontFamily: 'mono', fontSize: 34 })}
              className="w-full rounded-lg px-2.5 py-2 text-left transition hover:bg-[var(--bg-surface-muted)]"
            >
              <span className="block font-mono text-xs font-semibold text-[var(--text-primary)]">
                Code Annotation
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
