'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Video, Grid3x3, Maximize2, Minimize2, X, GripHorizontal } from 'lucide-react';
import { BoardProject, getBoardWorldSize } from '@/types/board';
import {
  BOARD_BG_STYLES,
  evaluateBoardItemAt,
  evaluateCameraAt,
} from '@/lib/boardEngine';
import { BoardItemVisual } from './BoardItemRenderer';

interface BoardCameraMonitorProps {
  project: BoardProject;
  currentTime: number;
  isPlaying?: boolean;
  compact?: boolean;
  /** Enables free drag + resize when floating as a PiP overlay */
  draggablePip?: boolean;
  onClosePip?: () => void;
  onExpandCamera?: () => void;
  onExitCameraOnly?: () => void;
  isCameraOnly?: boolean;
}

export default function BoardCameraMonitor({
  project,
  currentTime,
  isPlaying = false,
  compact = false,
  draggablePip = false,
  onClosePip,
  onExpandCamera,
  onExitCameraOnly,
  isCameraOnly = false,
}: BoardCameraMonitorProps) {
  const [showThirds, setShowThirds] = useState(false);

  // Free drag position & resizable width for floating PiP monitor
  const [pipPos, setPipPos] = useState<{ x: number; y: number } | null>(null);
  const [pipWidth, setPipWidth] = useState(256);
  const pipRef = useRef<HTMLDivElement>(null);
  const [pipDrag, setPipDrag] = useState<
    | { type: 'move'; startX: number; startY: number; origX: number; origY: number }
    | { type: 'resize'; startX: number; origW: number }
    | null
  >(null);

  useEffect(() => {
    if (!pipDrag) return;
    const onMove = (e: PointerEvent) => {
      if (pipDrag.type === 'move') {
        const parent = pipRef.current?.parentElement;
        const rect = parent?.getBoundingClientRect();
        const elW = pipRef.current?.offsetWidth ?? pipWidth;
        const elH = pipRef.current?.offsetHeight ?? 170;
        const maxX = rect ? Math.max(8, rect.width - elW - 8) : 900;
        const maxY = rect ? Math.max(8, rect.height - elH - 8) : 600;
        setPipPos({
          x: Math.max(8, Math.min(maxX, pipDrag.origX + (e.clientX - pipDrag.startX))),
          y: Math.max(8, Math.min(maxY, pipDrag.origY + (e.clientY - pipDrag.startY))),
        });
      } else if (pipDrag.type === 'resize') {
        setPipWidth(Math.max(175, Math.min(460, Math.round(pipDrag.origW + (e.clientX - pipDrag.startX)))));
      }
    };
    const onUp = () => setPipDrag(null);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [pipDrag, pipWidth]);

  const { baseWidth, baseHeight } = getBoardWorldSize(project);
  const bgDef = BOARD_BG_STYLES[project.background];
  const cam = useMemo(() => evaluateCameraAt(project, currentTime), [project, currentTime]);

  const sortedItems = useMemo(
    () => [...project.items].sort((a, b) => a.zIndex - b.zIndex),
    [project.items]
  );

  const bgPatternStyle: React.CSSProperties = {
    backgroundColor: bgDef.fill,
    backgroundImage: bgDef.dot
      ? `radial-gradient(circle at 1px 1px, ${bgDef.dot} 1.2px, transparent 0)`
      : bgDef.grid
        ? `linear-gradient(to right, ${bgDef.grid} 1px, transparent 1px), linear-gradient(to bottom, ${bgDef.grid} 1px, transparent 1px)`
        : undefined,
    backgroundSize: bgDef.grid ? '26px 26px' : '22px 22px',
  };

  const innerMonitor = (
    <div
      className={`flex h-full w-full flex-col overflow-hidden ${
        compact
          ? 'rounded-xl border border-white/15 bg-[#121316] shadow-[0_14px_40px_-10px_rgba(0,0,0,0.45)]'
          : 'items-center justify-center p-4 sm:p-6'
      }`}
    >
      {/* Compact Draggable PiP Header */}
      {compact && (
        <div
          onPointerDown={(e) => {
            if (!draggablePip) return;
            e.stopPropagation();
            const el = pipRef.current;
            const parent = el?.parentElement;
            if (!el || !parent) return;
            const elRect = el.getBoundingClientRect();
            const pRect = parent.getBoundingClientRect();
            setPipDrag({
              type: 'move',
              startX: e.clientX,
              startY: e.clientY,
              origX: elRect.left - pRect.left,
              origY: elRect.top - pRect.top,
            });
          }}
          className={`flex items-center justify-between bg-[#16171B] px-2.5 py-1.5 text-[10px] font-mono text-zinc-200 select-none ${
            draggablePip ? 'cursor-grab active:cursor-grabbing' : ''
          }`}
        >
          <span className="inline-flex items-center gap-1.5 font-semibold">
            {draggablePip && <GripHorizontal className="h-3 w-3 text-zinc-500" />}
            <span className="h-1.5 w-1.5 rounded-full bg-[#E8491D]" />
            <span>CAM</span>
            <span className="text-zinc-400">{cam.zoom.toFixed(1)}×</span>
          </span>
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="flex items-center gap-0.5"
          >
            <button
              onClick={() => setShowThirds((v) => !v)}
              title="Rule of thirds"
              className={`rounded p-0.5 transition ${showThirds ? 'text-[#E8491D]' : 'text-zinc-400 hover:text-white'}`}
            >
              <Grid3x3 className="h-3 w-3" />
            </button>
            {onExpandCamera && (
              <button
                onClick={onExpandCamera}
                title="Camera Only View"
                className="rounded p-0.5 text-zinc-400 hover:text-white"
              >
                <Maximize2 className="h-3 w-3" />
              </button>
            )}
            {onClosePip && (
              <button
                onClick={onClosePip}
                title="Hide Camera Preview"
                className="rounded p-0.5 text-zinc-400 hover:text-white"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Exact Aspect-Locked Camera Output Frame */}
      <div
        style={{
          ...bgPatternStyle,
          aspectRatio: `${baseWidth} / ${baseHeight}`,
        }}
        className={`relative overflow-hidden ${
          compact
            ? 'w-full'
            : 'max-h-full max-w-full w-full rounded-xl border border-[var(--border-strong)] shadow-xl'
        }`}
      >
        <svg viewBox={`0 0 ${baseWidth} ${baseHeight}`} className="h-full w-full">
          <g
            transform={`translate(${baseWidth / 2}, ${baseHeight / 2}) rotate(${-cam.rotation}) scale(${cam.zoom}) translate(${-cam.x}, ${-cam.y})`}
          >
            {sortedItems.map((item) => {
              const state = evaluateBoardItemAt(item, currentTime);
              if (!state.visible || state.opacity <= 0.005) return null;
              const cx = item.x + item.width / 2 + state.offsetX + state.jitterX;
              const cy = item.y + item.height / 2 + state.offsetY + state.jitterY;
              const rot = item.rotation + state.jitterDeg;
              const sx = (item.flipX ? -1 : 1) * state.scale;
              const sy = (item.flipY ? -1 : 1) * state.scale;

              return (
                <g
                  key={item.id}
                  transform={`translate(${cx}, ${cy}) rotate(${rot}) scale(${sx}, ${sy})`}
                  opacity={state.opacity}
                >
                  <BoardItemVisual
                    item={item}
                    state={state}
                    currentTime={currentTime}
                    isBoardPlaying={isPlaying}
                    muteAudio={!isCameraOnly}
                    clipPrefix="cam"
                  />
                </g>
              );
            })}
          </g>

          {showThirds && (
            <g stroke="rgba(232,73,29,0.4)" strokeWidth="1" strokeDasharray="5 5" pointerEvents="none">
              <line x1={baseWidth / 3} y1="0" x2={baseWidth / 3} y2={baseHeight} />
              <line x1={(baseWidth * 2) / 3} y1="0" x2={(baseWidth * 2) / 3} y2={baseHeight} />
              <line x1="0" y1={baseHeight / 3} x2={baseWidth} y2={baseHeight / 3} />
              <line x1="0" y1={(baseHeight * 2) / 3} x2={baseWidth} y2={(baseHeight * 2) / 3} />
            </g>
          )}
        </svg>

        {!compact && (
          <div className="pointer-events-none absolute left-3 top-3 right-3 flex items-center justify-between">
            <span className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full bg-black/70 px-2.5 py-1 font-mono text-[10px] font-semibold text-white backdrop-blur-md">
              <Video className="h-3 w-3 text-[#E8491D]" />
              CAM · {cam.zoom.toFixed(1)}×
              {project.autoFollowCamera && (
                <span className="ml-1 rounded bg-[#E8491D] px-1 py-0.5 text-[8.5px]">AUTO</span>
              )}
            </span>

            <div className="pointer-events-auto flex items-center gap-1">
              <button
                onClick={() => setShowThirds((v) => !v)}
                className={`rounded-full px-2.5 py-1 font-mono text-[10px] font-medium backdrop-blur-md transition ${
                  showThirds
                    ? 'bg-[#E8491D] text-white'
                    : 'bg-black/60 text-zinc-200 hover:bg-black/80'
                }`}
              >
                Thirds
              </button>
              {isCameraOnly && onExitCameraOnly && (
                <button
                  onClick={onExitCameraOnly}
                  className="inline-flex items-center gap-1 rounded-full bg-black/65 px-2.5 py-1 font-mono text-[10px] font-medium text-white backdrop-blur-md hover:bg-black"
                >
                  <Minimize2 className="h-3 w-3" /> Board
                </button>
              )}
            </div>
          </div>
        )}

        {/* Bottom-right resize grip when floating PiP */}
        {compact && draggablePip && (
          <div
            onPointerDown={(e) => {
              e.stopPropagation();
              setPipDrag({ type: 'resize', startX: e.clientX, origW: pipWidth });
            }}
            title="Drag to resize Camera preview"
            className="absolute right-0 bottom-0 h-4 w-4 cursor-nwse-resize"
          >
            <svg viewBox="0 0 12 12" className="h-3.5 w-3.5 text-white/60">
              <path d="M11 3L3 11M11 7L7 11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </div>
        )}
      </div>
    </div>
  );

  if (draggablePip) {
    return (
      <div
        ref={pipRef}
        style={
          pipPos
            ? { left: `${pipPos.x}px`, top: `${pipPos.y}px`, width: `${pipWidth}px` }
            : { right: '14px', top: '14px', width: `${pipWidth}px` }
        }
        className="absolute z-30"
      >
        {innerMonitor}
      </div>
    );
  }

  return innerMonitor;
}
