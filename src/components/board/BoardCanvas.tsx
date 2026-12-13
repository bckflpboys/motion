'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Copy,
  FlipHorizontal2,
  FlipVertical2,
  Trash2,
  ArrowUp,
  ArrowDown,
  Lock,
  Pencil,
  Video,
  Group,
  Ungroup,
  ZoomIn,
  ZoomOut,
  Maximize,
  Sparkles,
} from 'lucide-react';
import {
  BoardItem,
  BoardProject,
  EvaluatedCameraState,
  getBoardWorldSize,
} from '@/types/board';
import {
  BOARD_BG_STYLES,
  evaluateBoardItemAt,
  evaluateCameraAt,
} from '@/lib/boardEngine';
import { BoardItemVisual } from './BoardItemRenderer';

export type BoardTool = 'select' | 'pen' | 'hand' | 'camera';
export type OverlayVisibility = 'show' | 'dim' | 'hide';

export interface BoardCanvasOverlayPrefs {
  cameraPath: OverlayVisibility;
  cameraFrame: OverlayVisibility;
  pasteboardGrid: boolean;
  boardLabel: boolean;
}

interface BoardCanvasProps {
  project: BoardProject;
  currentTime: number;
  isPlaying?: boolean;
  selectedItemIds: string[];
  tool: BoardTool;
  penColor: string;
  penStrokeWidth: number;
  overlayPrefs: BoardCanvasOverlayPrefs;
  onSelectItems: (ids: string[]) => void;
  onUpdateItems: (updates: { id: string; patch: Partial<BoardItem> }[]) => void;
  onDuplicateSelected: () => void;
  onDeleteSelected: () => void;
  onReorderLayer: (id: string, dir: 'up' | 'down') => void;
  onGroupSelected: () => void;
  onUngroupSelected: () => void;
  onCascadeSelectedTiming: () => void;
  onFocusCameraOnSelected: () => void;
  onUpdateCameraLive: (next: Partial<EvaluatedCameraState>, commit?: boolean) => void;
  onSelectCameraKeyframe?: (kfId: string, time: number) => void;
  onCreateFreehandPath: (points: { x: number; y: number }[]) => void;
  onDropFiles: (files: FileList, boardX: number, boardY: number) => void;
}

type DragAction =
  | {
      type: 'pan-view';
      startClientX: number;
      startClientY: number;
      origPanX: number;
      origPanY: number;
    }
  | {
      type: 'marquee';
      startX: number;
      startY: number;
      curX: number;
      curY: number;
    }
  | {
      type: 'move-items';
      startClientX: number;
      startClientY: number;
      origPositions: { id: string; x: number; y: number; w: number; h: number }[];
    }
  | {
      type: 'resize-items';
      handle: 'nw' | 'ne' | 'sw' | 'se';
      startClientX: number;
      startClientY: number;
      origBox: { x: number; y: number; w: number; h: number };
      origItems: { id: string; x: number; y: number; w: number; h: number; fontSize?: number }[];
    }
  | {
      type: 'rotate-item';
      id: string;
      centerX: number;
      centerY: number;
      startAngle: number;
      origRotation: number;
    }
  | {
      type: 'move-camera';
      startClientX: number;
      startClientY: number;
      origCamX: number;
      origCamY: number;
    }
  | {
      type: 'zoom-camera';
      startClientX: number;
      startClientY: number;
      origZoom: number;
      camX: number;
      camY: number;
      startDist: number;
    };

export default function BoardCanvas({
  project,
  currentTime,
  isPlaying = false,
  selectedItemIds,
  tool,
  penColor,
  penStrokeWidth,
  overlayPrefs,
  onSelectItems,
  onUpdateItems,
  onDuplicateSelected,
  onDeleteSelected,
  onReorderLayer,
  onGroupSelected,
  onUngroupSelected,
  onCascadeSelectedTiming,
  onFocusCameraOnSelected,
  onUpdateCameraLive,
  onSelectCameraKeyframe,
  onCreateFreehandPath,
  onDropFiles,
}: BoardCanvasProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [viewportSize, setViewportSize] = useState({ w: 800, h: 520 });
  const [viewZoom, setViewZoom] = useState(0.76);
  const [viewPan, setViewPan] = useState({ x: 0, y: 0 });
  const [drag, setDrag] = useState<DragAction | null>(null);
  const [snapGuides, setSnapGuides] = useState<{ x: boolean; y: boolean }>({ x: false, y: false });
  const [drawingPts, setDrawingPts] = useState<{ x: number; y: number }[] | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const editTextareaRef = useRef<HTMLTextAreaElement>(null);

  const { baseWidth, baseHeight, worldWidth, worldHeight } = getBoardWorldSize(project);
  const bgDef = BOARD_BG_STYLES[project.background];
  const cam = useMemo(() => evaluateCameraAt(project, currentTime), [project, currentTime]);

  // Observe viewport size so world fits cleanly & zoom/pan stays centered
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0]?.contentRect;
      if (r && r.width > 20 && r.height > 20) {
        setViewportSize({ w: r.width, h: r.height });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Compute screen pixels per logical board pixel
  const fitScale = useMemo(() => {
    const pad = 64;
    return Math.min(
      (viewportSize.w - pad) / Math.max(1, worldWidth),
      (viewportSize.h - pad) / Math.max(1, worldHeight)
    );
  }, [viewportSize.w, viewportSize.h, worldWidth, worldHeight]);

  const effectiveScale = Math.max(0.08, fitScale * viewZoom);

  // Convert viewport client coordinates into logical board coordinates (works outside the board too!)
  const clientToBoard = useCallback(
    (clientX: number, clientY: number) => {
      const rect = viewportRef.current?.getBoundingClientRect();
      if (!rect) return { x: worldWidth / 2, y: worldHeight / 2 };
      const sx = clientX - rect.left - rect.width / 2 - viewPan.x;
      const sy = clientY - rect.top - rect.height / 2 - viewPan.y;
      return {
        x: sx / effectiveScale + worldWidth / 2,
        y: sy / effectiveScale + worldHeight / 2,
      };
    },
    [effectiveScale, viewPan.x, viewPan.y, worldWidth, worldHeight]
  );

  // Convert logical board coordinates to viewport pixel coordinates (for crisp HTML selection & HUD overlays)
  const boardToViewport = useCallback(
    (bx: number, by: number) => ({
      x: (bx - worldWidth / 2) * effectiveScale + viewportSize.w / 2 + viewPan.x,
      y: (by - worldHeight / 2) * effectiveScale + viewportSize.h / 2 + viewPan.y,
    }),
    [effectiveScale, viewPan.x, viewPan.y, viewportSize.w, viewportSize.h, worldWidth, worldHeight]
  );

  useEffect(() => {
    if (editingTextId) {
      requestAnimationFrame(() => {
        editTextareaRef.current?.focus();
        editTextareaRef.current?.select();
      });
    }
  }, [editingTextId]);

  const selectedItems = useMemo(
    () => project.items.filter((i) => selectedItemIds.includes(i.id)),
    [project.items, selectedItemIds]
  );

  const selectionBox = useMemo(() => {
    if (selectedItems.length === 0) return null;
    if (selectedItems.length === 1) {
      const it = selectedItems[0];
      return { x: it.x, y: it.y, w: it.width, h: it.height, rotation: it.rotation, single: it };
    }
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const it of selectedItems) {
      minX = Math.min(minX, it.x);
      minY = Math.min(minY, it.y);
      maxX = Math.max(maxX, it.x + it.width);
      maxY = Math.max(maxY, it.y + it.height);
    }
    return {
      x: minX,
      y: minY,
      w: Math.max(20, maxX - minX),
      h: Math.max(20, maxY - minY),
      rotation: 0,
      single: null as BoardItem | null,
    };
  }, [selectedItems]);

  // Global pointer handlers for move, resize, rotate, marquee, pan, camera frame, and freehand drawing
  useEffect(() => {
    if (!drag && !drawingPts) return;

    const onMove = (e: PointerEvent) => {
      if (drawingPts) {
        const pt = clientToBoard(e.clientX, e.clientY);
        setDrawingPts((prev) => {
          if (!prev) return [pt];
          const last = prev[prev.length - 1];
          if (Math.hypot(pt.x - last.x, pt.y - last.y) < 3.5) return prev;
          return [...prev, pt];
        });
        return;
      }

      if (!drag) return;

      if (drag.type === 'pan-view') {
        setViewPan({
          x: drag.origPanX + (e.clientX - drag.startClientX),
          y: drag.origPanY + (e.clientY - drag.startClientY),
        });
      } else if (drag.type === 'marquee') {
        const pt = clientToBoard(e.clientX, e.clientY);
        setDrag({ ...drag, curX: pt.x, curY: pt.y });
      } else if (drag.type === 'move-items') {
        let dx = (e.clientX - drag.startClientX) / effectiveScale;
        let dy = (e.clientY - drag.startClientY) / effectiveScale;

        // Magnetic center snap when moving selection
        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;
        for (const p of drag.origPositions) {
          minX = Math.min(minX, p.x + dx);
          minY = Math.min(minY, p.y + dy);
          maxX = Math.max(maxX, p.x + p.w + dx);
          maxY = Math.max(maxY, p.y + p.h + dy);
        }
        const cx = (minX + maxX) / 2;
        const cy = (minY + maxY) / 2;
        const snapX = Math.abs(cx - worldWidth / 2) < 18;
        const snapY = Math.abs(cy - worldHeight / 2) < 18;
        if (snapX) dx += worldWidth / 2 - cx;
        if (snapY) dy += worldHeight / 2 - cy;
        setSnapGuides({ x: snapX, y: snapY });

        onUpdateItems(
          drag.origPositions.map((p) => ({
            id: p.id,
            patch: { x: Math.round(p.x + dx), y: Math.round(p.y + dy) },
          }))
        );
      } else if (drag.type === 'resize-items') {
        const dx = (e.clientX - drag.startClientX) / effectiveScale;
        const dy = (e.clientY - drag.startClientY) / effectiveScale;
        const { origBox } = drag;
        const aspect = origBox.w / Math.max(1, origBox.h);

        let newW = origBox.w;
        let newH = origBox.h;
        let newX = origBox.x;
        let newY = origBox.y;

        if (drag.handle === 'se') {
          newW = Math.max(36, origBox.w + dx);
          newH = e.shiftKey ? Math.max(32, origBox.h + dy) : newW / aspect;
        } else if (drag.handle === 'sw') {
          newW = Math.max(36, origBox.w - dx);
          newH = e.shiftKey ? Math.max(32, origBox.h + dy) : newW / aspect;
          newX = origBox.x + (origBox.w - newW);
        } else if (drag.handle === 'ne') {
          newW = Math.max(36, origBox.w + dx);
          newH = e.shiftKey ? Math.max(32, origBox.h - dy) : newW / aspect;
          newY = origBox.y + (origBox.h - newH);
        } else if (drag.handle === 'nw') {
          newW = Math.max(36, origBox.w - dx);
          newH = e.shiftKey ? Math.max(32, origBox.h - dy) : newW / aspect;
          newX = origBox.x + (origBox.w - newW);
          newY = origBox.y + (origBox.h - newH);
        }

        const rx = newW / Math.max(1, origBox.w);
        const ry = newH / Math.max(1, origBox.h);

        onUpdateItems(
          drag.origItems.map((it) => ({
            id: it.id,
            patch: {
              x: Math.round(newX + (it.x - origBox.x) * rx),
              y: Math.round(newY + (it.y - origBox.y) * ry),
              width: Math.max(24, Math.round(it.w * rx)),
              height: Math.max(24, Math.round(it.h * ry)),
              ...(it.fontSize ? { fontSize: Math.max(14, Math.round(it.fontSize * Math.min(rx, ry))) } : {}),
            },
          }))
        );
      } else if (drag.type === 'rotate-item') {
        const pt = clientToBoard(e.clientX, e.clientY);
        const angle = (Math.atan2(pt.y - drag.centerY, pt.x - drag.centerX) * 180) / Math.PI;
        let nextRot = drag.origRotation + (angle - drag.startAngle);
        const snapped = Math.round(nextRot / 45) * 45;
        if (Math.abs(nextRot - snapped) < 4) nextRot = snapped;
        onUpdateItems([{ id: drag.id, patch: { rotation: Math.round(nextRot) } }]);
      } else if (drag.type === 'move-camera') {
        const dx = (e.clientX - drag.startClientX) / effectiveScale;
        const dy = (e.clientY - drag.startClientY) / effectiveScale;
        onUpdateCameraLive({
          x: Math.round(drag.origCamX + dx),
          y: Math.round(drag.origCamY + dy),
        });
      } else if (drag.type === 'zoom-camera') {
        const pt = clientToBoard(e.clientX, e.clientY);
        const curDist = Math.max(24, Math.hypot(pt.x - drag.camX, pt.y - drag.camY));
        const ratio = drag.startDist / curDist;
        const nextZoom = Math.max(0.25, Math.min(6, Math.round(drag.origZoom * ratio * 100) / 100));
        onUpdateCameraLive({ zoom: nextZoom });
      }
    };

    const onUp = () => {
      if (drawingPts && drawingPts.length >= 3) {
        onCreateFreehandPath(drawingPts);
      }
      if (drag?.type === 'marquee') {
        const minX = Math.min(drag.startX, drag.curX);
        const maxX = Math.max(drag.startX, drag.curX);
        const minY = Math.min(drag.startY, drag.curY);
        const maxY = Math.max(drag.startY, drag.curY);
        if (maxX - minX > 8 || maxY - minY > 8) {
          const hits = project.items
            .filter(
              (it) =>
                it.visible &&
                !it.locked &&
                it.x + it.width >= minX &&
                it.x <= maxX &&
                it.y + it.height >= minY &&
                it.y <= maxY
            )
            .map((it) => it.id);
          onSelectItems(hits);
        }
      }
      if (drag?.type === 'move-camera' || drag?.type === 'zoom-camera') {
        onUpdateCameraLive({}, true);
      }
      setDrawingPts(null);
      setDrag(null);
      setSnapGuides({ x: false, y: false });
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [
    drag,
    drawingPts,
    clientToBoard,
    effectiveScale,
    worldWidth,
    worldHeight,
    project.items,
    onUpdateItems,
    onSelectItems,
    onUpdateCameraLive,
    onCreateFreehandPath,
  ]);

  const sortedItems = useMemo(
    () => [...project.items].sort((a, b) => a.zIndex - b.zIndex),
    [project.items]
  );

  const sortedCamKeyframes = useMemo(
    () => [...(project.cameraKeyframes || [])].sort((a, b) => a.time - b.time),
    [project.cameraKeyframes]
  );

  const livePenPathD = useMemo(() => {
    if (!drawingPts || drawingPts.length < 2) return '';
    return (
      `M${drawingPts[0].x.toFixed(1)} ${drawingPts[0].y.toFixed(1)} ` +
      drawingPts
        .slice(1)
        .map((p) => `L${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
        .join(' ')
    );
  }, [drawingPts]);

  const hasGroupedSelection = selectedItems.some((i) => Boolean(i.groupId));

  // Camera viewfinder rectangle in logical board coords
  const camW = baseWidth / Math.max(0.2, cam.zoom);
  const camH = baseHeight / Math.max(0.2, cam.zoom);
  const camTopLeft = boardToViewport(cam.x - camW / 2, cam.y - camH / 2);

  // Selection overlay in viewport pixel coords
  const selPos = selectionBox ? boardToViewport(selectionBox.x, selectionBox.y) : null;

  // Ultra-subtle drafting grid outside Main Board (never fights with your artwork!)
  const pasteboardGridStyle: React.CSSProperties = overlayPrefs.pasteboardGrid
    ? {
        backgroundImage: `
          linear-gradient(to right, rgba(128,125,118,0.08) 1px, transparent 1px),
          linear-gradient(to bottom, rgba(128,125,118,0.08) 1px, transparent 1px),
          linear-gradient(to right, rgba(128,125,118,0.16) 1px, transparent 1px),
          linear-gradient(to bottom, rgba(128,125,118,0.16) 1px, transparent 1px)
        `,
        backgroundSize: '28px 28px, 28px 28px, 140px 140px, 140px 140px',
        backgroundPosition: `${viewportSize.w / 2 + viewPan.x}px ${viewportSize.h / 2 + viewPan.y}px`,
      }
    : {};

  return (
    <div
      ref={viewportRef}
      style={pasteboardGridStyle}
      onWheel={(e) => {
        if (e.ctrlKey || Math.abs(e.deltaY) > 0) {
          e.preventDefault();
          const factor = e.deltaY < 0 ? 1.09 : 0.91;
          setViewZoom((z) => Math.max(0.25, Math.min(2.6, +(z * factor).toFixed(3))));
        }
      }}
      onPointerDown={(e) => {
        // Middle-click, Alt+click, or Hand tool pans the infinite pasteboard!
        if (tool === 'hand' || e.button === 1 || e.altKey) {
          e.preventDefault();
          setDrag({
            type: 'pan-view',
            startClientX: e.clientX,
            startClientY: e.clientY,
            origPanX: viewPan.x,
            origPanY: viewPan.y,
          });
          return;
        }

        if (tool === 'pen') {
          e.preventDefault();
          setEditingTextId(null);
          onSelectItems([]);
          setDrawingPts([clientToBoard(e.clientX, e.clientY)]);
          return;
        }

        if (tool === 'camera') {
          e.preventDefault();
          const pt = clientToBoard(e.clientX, e.clientY);
          onUpdateCameraLive({ x: Math.round(pt.x), y: Math.round(pt.y) }, false);
          setDrag({
            type: 'move-camera',
            startClientX: e.clientX,
            startClientY: e.clientY,
            origCamX: pt.x,
            origCamY: pt.y,
          });
          return;
        }

        // Start marquee box selection on empty pasteboard/board area
        setEditingTextId(null);
        onSelectItems([]);
        const pt = clientToBoard(e.clientX, e.clientY);
        setDrag({
          type: 'marquee',
          startX: pt.x,
          startY: pt.y,
          curX: pt.x,
          curY: pt.y,
        });
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragOver(false);
        if (e.dataTransfer.files?.length) {
          const pt = clientToBoard(e.clientX, e.clientY);
          onDropFiles(e.dataTransfer.files, pt.x, pt.y);
        }
      }}
      className={`relative h-full w-full select-none overflow-hidden bg-[var(--bg-surface-muted)] ${
        tool === 'hand'
          ? 'cursor-grab active:cursor-grabbing'
          : tool === 'pen' || tool === 'camera'
            ? 'cursor-crosshair'
            : 'cursor-default'
      }`}
    >
      {/* Unified Infinite SVG Stage: Main Board Table + Off-Board Staging Items + Camera Trail */}
      <svg className="h-full w-full overflow-visible">
        <g
          transform={`translate(${viewportSize.w / 2 + viewPan.x}, ${viewportSize.h / 2 + viewPan.y}) scale(${effectiveScale}) translate(${-worldWidth / 2}, ${-worldHeight / 2})`}
        >
          {/* Main Board Surface */}
          <rect
            x={0}
            y={0}
            width={worldWidth}
            height={worldHeight}
            rx={10 / effectiveScale}
            fill={bgDef.fill}
            stroke="var(--border-strong)"
            strokeWidth={2 / effectiveScale}
          />

          {/* Subtle Board Interior Pattern */}
          {bgDef.grid && (
            <g stroke={bgDef.grid} strokeWidth={1 / effectiveScale} pointerEvents="none">
              {Array.from({ length: Math.floor(worldWidth / 40) }, (_, i) => (
                <line key={`gx-${i}`} x1={(i + 1) * 40} y1={0} x2={(i + 1) * 40} y2={worldHeight} />
              ))}
              {Array.from({ length: Math.floor(worldHeight / 40) }, (_, i) => (
                <line key={`gy-${i}`} x1={0} y1={(i + 1) * 40} x2={worldWidth} y2={(i + 1) * 40} />
              ))}
            </g>
          )}

          {/* Quiet Main Board Label */}
          {overlayPrefs.boardLabel && (
            <text
              x={6}
              y={-10 / effectiveScale}
              fill="var(--text-muted)"
              fontSize={10 / effectiveScale}
              fontFamily="monospace"
              fontWeight="600"
              opacity={0.7}
              pointerEvents="none"
            >
              BOARD · {project.aspectRatio}
              {(project.boardScale || 1) > 1 ? ` · ${project.boardScale}×` : ''}
            </text>
          )}

          {/* Magnetic Center Snap Guides */}
          {snapGuides.x && (
            <line
              x1={worldWidth / 2}
              y1={-400}
              x2={worldWidth / 2}
              y2={worldHeight + 400}
              stroke="#E8491D"
              strokeWidth={1.5 / effectiveScale}
              strokeDasharray={`${6 / effectiveScale} ${4 / effectiveScale}`}
            />
          )}
          {snapGuides.y && (
            <line
              x1={-400}
              y1={worldHeight / 2}
              x2={worldWidth + 400}
              y2={worldHeight / 2}
              stroke="#E8491D"
              strokeWidth={1.5 / effectiveScale}
              strokeDasharray={`${6 / effectiveScale} ${4 / effectiveScale}`}
            />
          )}

          {/* Render ALL Items (both inside Main Board AND parked outside on the Grid Pasteboard!) */}
          {sortedItems.map((item) => {
            const state = evaluateBoardItemAt(item, currentTime);
            const isSelected = selectedItemIds.includes(item.id);
            const isOffBoard =
              item.x + item.width < 0 ||
              item.x > worldWidth ||
              item.y + item.height < 0 ||
              item.y > worldHeight;

            // Always show parked off-board items & selected items faintly so user can easily grab them
            // (but respect explicit item.visible === false when user disabled an item/document on the board!)
            const showGhost = item.visible && !state.visible && (isSelected || isOffBoard);
            if (!state.visible && !showGhost) return null;

            const cx = item.x + item.width / 2 + state.offsetX + state.jitterX;
            const cy = item.y + item.height / 2 + state.offsetY + state.jitterY;
            const rot = item.rotation + state.jitterDeg;
            const sx = (item.flipX ? -1 : 1) * state.scale;
            const sy = (item.flipY ? -1 : 1) * state.scale;

            return (
              <g
                key={item.id}
                transform={`translate(${cx}, ${cy}) rotate(${rot}) scale(${sx}, ${sy})`}
                opacity={showGhost ? 0.52 : state.opacity}
                style={{ cursor: tool === 'select' && !item.locked ? 'move' : undefined }}
                onPointerDown={(e) => {
                  if (tool !== 'select') return;
                  e.stopPropagation();
                  if (editingTextId && editingTextId !== item.id) {
                    setEditingTextId(null);
                  }

                  // Select whole group if item belongs to a group (unless Shift held for fine toggle)
                  let nextSelection: string[];
                  if (e.shiftKey) {
                    nextSelection = selectedItemIds.includes(item.id)
                      ? selectedItemIds.filter((id) => id !== item.id)
                      : [...selectedItemIds, item.id];
                  } else if (selectedItemIds.includes(item.id)) {
                    nextSelection = selectedItemIds;
                  } else if (item.groupId) {
                    nextSelection = project.items
                      .filter((i) => i.groupId === item.groupId)
                      .map((i) => i.id);
                  } else {
                    nextSelection = [item.id];
                  }

                  onSelectItems(nextSelection);
                  if (editingTextId === item.id) return;

                  const movable = project.items.filter(
                    (i) => nextSelection.includes(i.id) && !i.locked
                  );
                  if (movable.length === 0) return;

                  setDrag({
                    type: 'move-items',
                    startClientX: e.clientX,
                    startClientY: e.clientY,
                    origPositions: movable.map((m) => ({
                      id: m.id,
                      x: m.x,
                      y: m.y,
                      w: m.width,
                      h: m.height,
                    })),
                  });
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  if (item.kind === 'text' && !item.locked) {
                    setDrag(null);
                    onSelectItems([item.id]);
                    setEditingTextId(item.id);
                  } else if (item.groupId) {
                    // Double-clicking an item in a group selects just that individual item!
                    onSelectItems([item.id]);
                  }
                }}
              >
                <rect
                  x={-item.width / 2}
                  y={-item.height / 2}
                  width={item.width}
                  height={item.height}
                  fill="transparent"
                />
                <BoardItemVisual
                  item={item}
                  state={state}
                  currentTime={currentTime}
                  isBoardPlaying={isPlaying}
                  forceFull={showGhost}
                  hideText={editingTextId === item.id}
                  clipPrefix="brd"
                />
                {/* Subtle Group Dashed Halo */}
                {item.groupId && isSelected && selectedItemIds.length > 1 && (
                  <rect
                    x={-item.width / 2 - 4}
                    y={-item.height / 2 - 4}
                    width={item.width + 8}
                    height={item.height + 8}
                    fill="none"
                    stroke="#0F62FE"
                    strokeWidth={1 / effectiveScale}
                    strokeDasharray={`${4 / effectiveScale} ${3 / effectiveScale}`}
                    pointerEvents="none"
                  />
                )}
              </g>
            );
          })}

          {/* Camera Motion Trail across the Board Table — respects Show / Dim / Hide! */}
          {project.cameraEnabled &&
            !project.autoFollowCamera &&
            overlayPrefs.cameraPath !== 'hide' &&
            sortedCamKeyframes.length > 1 && (
              <g
                pointerEvents="none"
                opacity={overlayPrefs.cameraPath === 'dim' ? 0.22 : 0.65}
              >
                <polyline
                  fill="none"
                  stroke="#E8491D"
                  strokeWidth={1.6 / effectiveScale}
                  strokeDasharray={`${6 / effectiveScale} ${6 / effectiveScale}`}
                  points={sortedCamKeyframes.map((k) => `${k.x},${k.y}`).join(' ')}
                />
              </g>
            )}

          {project.cameraEnabled &&
            !project.autoFollowCamera &&
            overlayPrefs.cameraPath !== 'hide' &&
            sortedCamKeyframes.map((kf, idx) => (
              <g
                key={kf.id}
                transform={`translate(${kf.x}, ${kf.y})`}
                opacity={overlayPrefs.cameraPath === 'dim' ? 0.25 : 0.9}
                className="cursor-pointer"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onSelectCameraKeyframe?.(kf.id, kf.time);
                }}
              >
                <circle
                  r={7.5 / effectiveScale}
                  fill="#E8491D"
                  stroke="#FFFFFF"
                  strokeWidth={1.6 / effectiveScale}
                />
                <text
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#FFFFFF"
                  fontSize={7.5 / effectiveScale}
                  fontFamily="monospace"
                  fontWeight="700"
                >
                  {idx + 1}
                </text>
              </g>
            ))}

          {/* Live Freehand Drawing Stroke */}
          {livePenPathD && (
            <path
              d={livePenPathD}
              fill="none"
              stroke={penColor}
              strokeWidth={penStrokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Marquee Multi-Selection Box */}
          {drag?.type === 'marquee' && (
            <rect
              x={Math.min(drag.startX, drag.curX)}
              y={Math.min(drag.startY, drag.curY)}
              width={Math.abs(drag.curX - drag.startX)}
              height={Math.abs(drag.curY - drag.startY)}
              fill="rgba(15, 98, 254, 0.12)"
              stroke="#0F62FE"
              strokeWidth={1.5 / effectiveScale}
              strokeDasharray={`${5 / effectiveScale} ${3 / effectiveScale}`}
              pointerEvents="none"
            />
          )}
        </g>
      </svg>

      {/* Interactive Draggable Cinema Camera Viewfinder Overlay — respects Show / Dim / Hide! */}
      {project.cameraEnabled && overlayPrefs.cameraFrame !== 'hide' && (
        <div
          style={{
            left: `${camTopLeft.x}px`,
            top: `${camTopLeft.y}px`,
            width: `${camW * effectiveScale}px`,
            height: `${camH * effectiveScale}px`,
            transform: `rotate(${cam.rotation}deg)`,
            opacity: overlayPrefs.cameraFrame === 'dim' ? 0.3 : 1,
          }}
          className="pointer-events-none absolute border border-[#E8491D]/90 transition-opacity"
        >
          {/* Sleek Minimal Draggable Camera Handle */}
          <div
            onPointerDown={(e) => {
              e.stopPropagation();
              setDrag({
                type: 'move-camera',
                startClientX: e.clientX,
                startClientY: e.clientY,
                origCamX: cam.x,
                origCamY: cam.y,
              });
            }}
            title="Drag to move Camera view"
            className="pointer-events-auto absolute -top-5 left-0 flex cursor-grab items-center gap-1 rounded-t-md bg-[#E8491D]/90 px-1.5 py-0.5 font-mono text-[9px] font-bold text-white shadow-sm active:cursor-grabbing"
          >
            <Video className="h-2.5 w-2.5" />
            {cam.zoom.toFixed(1)}×
          </div>

          {/* Bottom-Right Camera Zoom Handle */}
          <div
            onPointerDown={(e) => {
              e.stopPropagation();
              const pt = clientToBoard(e.clientX, e.clientY);
              setDrag({
                type: 'zoom-camera',
                startClientX: e.clientX,
                startClientY: e.clientY,
                origZoom: cam.zoom,
                camX: cam.x,
                camY: cam.y,
                startDist: Math.max(24, Math.hypot(pt.x - cam.x, pt.y - cam.y)),
              });
            }}
            title="Drag corner to Zoom Camera in/out"
            className="pointer-events-auto absolute -right-1.5 -bottom-1.5 h-3 w-3 cursor-nwse-resize rounded-xs border border-white bg-[#E8491D] shadow-sm"
          />
        </div>
      )}

      {/* Interactive Selection Box (Single Item OR Multi-Item Group!) */}
      {selectionBox && selPos && tool === 'select' && (
        <div
          style={{
            left: `${selPos.x}px`,
            top: `${selPos.y}px`,
            width: `${selectionBox.w * effectiveScale}px`,
            height: `${selectionBox.h * effectiveScale}px`,
            transform: `rotate(${selectionBox.rotation}deg)`,
          }}
          className="pointer-events-none absolute border-2 border-[#0F62FE] rounded-sm"
        >
          {/* Floating Action Bar above Selection */}
          <div
            onPointerDown={(e) => e.stopPropagation()}
            style={{ transform: `rotate(${-selectionBox.rotation}deg)` }}
            className="pointer-events-auto absolute -top-11 left-1/2 flex -translate-x-1/2 items-center gap-0.5 whitespace-nowrap rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-1.5 py-1 shadow-xl"
          >
            {selectionBox.single?.locked ? (
              <button
                onClick={() =>
                  onUpdateItems([{ id: selectionBox.single!.id, patch: { locked: false } }])
                }
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold text-[var(--accent)]"
              >
                <Lock className="h-3 w-3" /> Unlock
              </button>
            ) : (
              <>
                {selectionBox.single?.kind === 'text' && (
                  <button
                    onClick={() => setEditingTextId(selectionBox.single!.id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent)] px-2 py-1 text-[10px] font-bold text-white hover:bg-[var(--accent-hover)]"
                  >
                    <Pencil className="h-3 w-3" /> Edit
                  </button>
                )}

                <button
                  onClick={onFocusCameraOnSelected}
                  title="Focus Camera on selection & add keyframe"
                  className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent-soft)] px-2 py-1 text-[10px] font-bold text-[var(--accent)] hover:bg-[var(--accent)] hover:text-white"
                >
                  <Video className="h-3 w-3" /> Focus
                </button>

                {selectedItems.length > 1 && (
                  <>
                    <button
                      onClick={hasGroupedSelection ? onUngroupSelected : onGroupSelected}
                      title={hasGroupedSelection ? 'Ungroup (Ctrl+Shift+G)' : 'Group Selected (Ctrl+G)'}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]"
                    >
                      {hasGroupedSelection ? (
                        <>
                          <Ungroup className="h-3 w-3" /> Ungroup
                        </>
                      ) : (
                        <>
                          <Group className="h-3 w-3" /> Group
                        </>
                      )}
                    </button>
                    <button
                      onClick={onCascadeSelectedTiming}
                      title="Stagger draw start times sequentially across selected items"
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold text-[#0F62FE] hover:bg-[#0F62FE]/10"
                    >
                      <Sparkles className="h-3 w-3" /> Cascade
                    </button>
                  </>
                )}

                {selectionBox.single && (
                  <>
                    <button
                      onClick={() =>
                        onUpdateItems([
                          {
                            id: selectionBox.single!.id,
                            patch: { flipX: !selectionBox.single!.flipX },
                          },
                        ])
                      }
                      title="Flip Horizontal"
                      className="rounded-lg p-1 text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]"
                    >
                      <FlipHorizontal2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() =>
                        onUpdateItems([
                          {
                            id: selectionBox.single!.id,
                            patch: { flipY: !selectionBox.single!.flipY },
                          },
                        ])
                      }
                      title="Flip Vertical"
                      className="rounded-lg p-1 text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]"
                    >
                      <FlipVertical2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => onReorderLayer(selectionBox.single!.id, 'up')}
                      title="Bring Forward"
                      className="rounded-lg p-1 text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => onReorderLayer(selectionBox.single!.id, 'down')}
                      title="Send Backward"
                      className="rounded-lg p-1 text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}

                <button
                  onClick={onDuplicateSelected}
                  title="Duplicate"
                  className="rounded-lg p-1 text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={onDeleteSelected}
                  title="Delete"
                  className="rounded-lg p-1 text-rose-500 hover:bg-rose-500/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </>
            )}
          </div>

          {/* Inline Live Text Editor right on the Board */}
          {selectionBox.single?.kind === 'text' && editingTextId === selectionBox.single.id && (
            <textarea
              ref={editTextareaRef}
              value={selectionBox.single.text || ''}
              onPointerDown={(e) => e.stopPropagation()}
              onChange={(e) =>
                onUpdateItems([
                  {
                    id: selectionBox.single!.id,
                    patch: {
                      text: e.target.value,
                      name: e.target.value.split('\n')[0].slice(0, 20) || 'Text',
                    },
                  },
                ])
              }
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === 'Escape') setEditingTextId(null);
              }}
              onBlur={() => setEditingTextId(null)}
              style={{
                color: selectionBox.single.strokeColor,
                textAlign: selectionBox.single.textAlign || 'center',
                fontFamily:
                  selectionBox.single.fontFamily === 'hand'
                    ? 'var(--font-hand), cursive'
                    : selectionBox.single.fontFamily === 'mono'
                      ? 'var(--font-mono), monospace'
                      : 'var(--font-sans), sans-serif',
                fontSize: `${Math.max(14, (selectionBox.single.fontSize || 52) * effectiveScale)}px`,
              }}
              className="pointer-events-auto h-full w-full resize-none bg-transparent p-1 font-bold leading-tight outline-none"
            />
          )}

          {/* 4 Corner Resize Handles (scales single item OR entire group!) */}
          {!selectionBox.single?.locked &&
            (['nw', 'ne', 'sw', 'se'] as const).map((handle) => {
              const posClass =
                handle === 'nw'
                  ? '-left-1.5 -top-1.5 cursor-nwse-resize'
                  : handle === 'ne'
                    ? '-right-1.5 -top-1.5 cursor-nesw-resize'
                    : handle === 'sw'
                      ? '-left-1.5 -bottom-1.5 cursor-nesw-resize'
                      : '-right-1.5 -bottom-1.5 cursor-nwse-resize';

              return (
                <div
                  key={handle}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    const unlocked = selectedItems.filter((i) => !i.locked);
                    if (unlocked.length === 0) return;
                    setDrag({
                      type: 'resize-items',
                      handle,
                      startClientX: e.clientX,
                      startClientY: e.clientY,
                      origBox: {
                        x: selectionBox.x,
                        y: selectionBox.y,
                        w: selectionBox.w,
                        h: selectionBox.h,
                      },
                      origItems: unlocked.map((i) => ({
                        id: i.id,
                        x: i.x,
                        y: i.y,
                        w: i.width,
                        h: i.height,
                        fontSize: i.fontSize,
                      })),
                    });
                  }}
                  className={`pointer-events-auto absolute h-3.5 w-3.5 rounded-full border-2 border-[#0F62FE] bg-white shadow ${posClass}`}
                />
              );
            })}

          {/* Bottom Rotation Handle (single item) */}
          {selectionBox.single && !selectionBox.single.locked && (
            <div
              onPointerDown={(e) => {
                e.stopPropagation();
                const it = selectionBox.single!;
                const cx = it.x + it.width / 2;
                const cy = it.y + it.height / 2;
                const pt = clientToBoard(e.clientX, e.clientY);
                setDrag({
                  type: 'rotate-item',
                  id: it.id,
                  centerX: cx,
                  centerY: cy,
                  startAngle: (Math.atan2(pt.y - cy, pt.x - cx) * 180) / Math.PI,
                  origRotation: it.rotation,
                });
              }}
              title="Drag to rotate"
              className="pointer-events-auto absolute -bottom-7 left-1/2 flex h-4 w-4 -translate-x-1/2 cursor-grab items-center justify-center rounded-full border-2 border-[#0F62FE] bg-white shadow active:cursor-grabbing"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#0F62FE]" />
            </div>
          )}
        </div>
      )}

      {/* Floating Bottom-Left Viewport Zoom & Fit Pill */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="absolute bottom-3 left-3 z-20 flex items-center gap-0.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)]/92 p-1 shadow-lg backdrop-blur-md"
      >
        <button
          onClick={() => setViewZoom((z) => Math.max(0.25, +(z - 0.15).toFixed(2)))}
          className="rounded-lg p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)]"
          title="Zoom Out (see pasteboard grid)"
        >
          <ZoomOut className="h-3.5 w-3.5" />
        </button>
        <button
          onClick={() => {
            setViewZoom(0.76);
            setViewPan({ x: 0, y: 0 });
          }}
          className="px-1.5 font-mono text-[10px] font-bold text-[var(--text-primary)]"
          title="Reset zoom & center"
        >
          {Math.round(viewZoom * 100)}%
        </button>
        <button
          onClick={() => setViewZoom((z) => Math.min(2.6, +(z + 0.15).toFixed(2)))}
          className="rounded-lg p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)]"
          title="Zoom In"
        >
          <ZoomIn className="h-3.5 w-3.5" />
        </button>
        <button
          onClick={() => {
            setViewZoom(0.95);
            setViewPan({ x: 0, y: 0 });
          }}
          className="rounded-lg p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)]"
          title="Fit Main Board"
        >
          <Maximize className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Drop File Overlay */}
      {isDragOver && (
        <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-[var(--accent)]/15 backdrop-blur-[2px]">
          <span className="rounded-2xl bg-[var(--accent)] px-5 py-2.5 text-sm font-bold text-white shadow-xl">
            Drop picture or SVG anywhere (inside or outside Board)
          </span>
        </div>
      )}
    </div>
  );
}
