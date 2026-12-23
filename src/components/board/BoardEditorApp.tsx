'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Compass,
  MousePointer2,
  Pencil,
  Hand,
  Video,
  Undo2,
  Redo2,
  Sun,
  Moon,
  Download,
  FolderOpen,
  Save,
  Sparkles,
  Clapperboard,
  Columns2,
  Rows2,
  PictureInPicture2,
  ArrowLeftRight,
  Eye,
  PanelLeft,
  PanelRight,
  PanelBottom,
  ChevronDown,
  FilePlus2,
  CloudUpload,
} from 'lucide-react';
import {
  BoardAspectRatio,
  BoardItem,
  BoardProject,
  BoardSplitLayout,
  BoardViewMode,
  CameraKeyframe,
  EvaluatedCameraState,
  getBoardWorldSize,
  PremadeBoardAsset,
  TimelineDock,
} from '@/types/board';
import {
  BOARD_BG_STYLES,
  buildStarterProject,
  computeFocusCameraForItems,
  createImageBoardItem,
  createSvgBoardItem,
  createTextBoardItem,
  evaluateCameraAt,
  pickTrackColor,
} from '@/lib/boardEngine';
import { reflowProjectToAspectRatio } from '@/lib/boardExportAdvanced';
import {
  createDocumentBoardItem,
  createSampleDocumentData,
  importDocxDocument,
  importImagesAsDocument,
  importPdfDocument,
  importTextDocument,
} from '@/lib/documentEngine';
import { createVideoBoardItem, importVideoFile } from '@/lib/videoBoardEngine';
import {
  DEFAULT_TRACE_SETTINGS,
  getPresetTracePatch,
  traceRasterImageToSvg,
} from '@/lib/rasterTracer';
import BoardCanvas, {
  BoardCanvasOverlayPrefs,
  BoardTool,
  OverlayVisibility,
} from './BoardCanvas';
import BoardCameraMonitor from './BoardCameraMonitor';
import BoardTimeline from './BoardTimeline';
import BoardLibraryPanel, { BoardUploadMode } from './BoardLibraryPanel';
import BoardInspectorPanel from './BoardInspectorPanel';
import BoardExportModal from './BoardExportModal';
import AccountNavPill from '../AccountNavPill';

export default function BoardEditorApp() {
  const router = useRouter();
  const [isDarkTheme, setIsDarkTheme] = useState(false);
  const [project, setProject] = useState<BoardProject | null>(null);
  const [historyPast, setHistoryPast] = useState<BoardProject[]>([]);
  const [historyFuture, setHistoryFuture] = useState<BoardProject[]>([]);

  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const [selectedCameraKfId, setSelectedCameraKfId] = useState<string | null>(null);
  const [tool, setTool] = useState<BoardTool>('select');
  const [dock, setDock] = useState<TimelineDock>('bottom');

  // Flexible View Modes & Collapsible + Stretchable Studio Panels
  const [viewMode, setViewMode] = useState<BoardViewMode>('split');
  const [splitLayout, setSplitLayout] = useState<BoardSplitLayout>('pip-tr');
  const [showLeftPanel, setShowLeftPanel] = useState(true);
  const [showRightPanel, setShowRightPanel] = useState(true);
  const [showTimeline, setShowTimeline] = useState(true);
  const [leftWidth, setLeftWidth] = useState(248);
  const [rightWidth, setRightWidth] = useState(264);
  const [timelineHeight, setTimelineHeight] = useState(152);
  const [activeResize, setActiveResize] = useState<{
    axis: 'left' | 'right' | 'timeline-bottom' | 'timeline-top';
    startPos: number;
    origSize: number;
  } | null>(null);
  const [showCameraTrack, setShowCameraTrack] = useState(true);
  const [guidesMenuOpen, setGuidesMenuOpen] = useState(false);
  const [fileMenuOpen, setFileMenuOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [overlayPrefs, setOverlayPrefs] = useState<BoardCanvasOverlayPrefs>({
    cameraPath: 'dim',
    cameraFrame: 'show',
    pasteboardGrid: true,
    boardLabel: false,
  });

  // Playback state
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [loop, setLoop] = useState(true);
  const [playbackRate, setPlaybackRate] = useState(1);

  // Upload & toast state
  const [uploadMode, setUploadMode] = useState<BoardUploadMode>('as-is');
  const [isTracing, setIsTracing] = useState(false);
  const [isImportingVideo, setIsImportingVideo] = useState(false);
  const [docImportStatus, setDocImportStatus] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const importProjectRef = useRef<HTMLInputElement>(null);

  const flashToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2500);
  }, []);

  const flashToastRef = useRef(flashToast);
  useEffect(() => {
    flashToastRef.current = flashToast;
  }, [flashToast]);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      const params = new URLSearchParams(window.location.search);
      const cloudId = params.get('cloudId');
      if (cloudId) {
        fetch(`/api/account/projects/${encodeURIComponent(cloudId)}`)
          .then((r) => (r.ok ? r.json() : null))
          .then((data) => {
            if (data?.project && Array.isArray(data.project.items)) {
              setProject({
                ...data.project,
                boardScale: data.project.boardScale || 1,
                cameraKeyframes: data.project.cameraKeyframes || [],
                cameraEnabled: data.project.cameraEnabled ?? true,
                autoFollowCamera: data.project.autoFollowCamera ?? false,
              });
              setCurrentTime(0);
              setIsPlaying(true);
              flashToastRef.current(`Loaded encrypted board: ${data.project.name}`);
            } else {
              setProject(buildStarterProject('explainer'));
            }
          })
          .catch(() => setProject(buildStarterProject('explainer')));
      } else {
        const starter = buildStarterProject('explainer');
        setProject(starter);
        setCurrentTime(0);
        setIsPlaying(true);
      }
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDarkTheme);
  }, [isDarkTheme]);

  // Smooth drag-to-stretch resize handler for Left Sidebar, Right Sidebar, and Timeline
  useEffect(() => {
    if (!activeResize) return;
    const isHorizontal = activeResize.axis === 'left' || activeResize.axis === 'right';
    document.body.style.cursor = isHorizontal ? 'col-resize' : 'row-resize';
    document.body.style.userSelect = 'none';

    const onMove = (e: PointerEvent) => {
      if (activeResize.axis === 'left') {
        const dx = e.clientX - activeResize.startPos;
        setLeftWidth(Math.max(195, Math.min(440, Math.round(activeResize.origSize + dx))));
      } else if (activeResize.axis === 'right') {
        const dx = activeResize.startPos - e.clientX;
        setRightWidth(Math.max(225, Math.min(440, Math.round(activeResize.origSize + dx))));
      } else if (activeResize.axis === 'timeline-bottom') {
        const dy = activeResize.startPos - e.clientY;
        setTimelineHeight(Math.max(96, Math.min(420, Math.round(activeResize.origSize + dy))));
      } else if (activeResize.axis === 'timeline-top') {
        const dy = e.clientY - activeResize.startPos;
        setTimelineHeight(Math.max(96, Math.min(420, Math.round(activeResize.origSize + dy))));
      }
    };

    const onUp = () => setActiveResize(null);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [activeResize]);

  const commitProject = useCallback((updater: (prev: BoardProject) => BoardProject) => {
    setProject((prev) => {
      if (!prev) return prev;
      setHistoryPast((h) => [...h.slice(-24), prev]);
      setHistoryFuture([]);
      return updater(prev);
    });
  }, []);

  const updateProjectLive = useCallback((updater: (prev: BoardProject) => BoardProject) => {
    setProject((prev) => (prev ? updater(prev) : prev));
  }, []);

  const handleUndo = useCallback(() => {
    if (historyPast.length === 0 || !project) return;
    const previous = historyPast[historyPast.length - 1];
    setHistoryPast((h) => h.slice(0, -1));
    setHistoryFuture((f) => [project, ...f]);
    setProject(previous);
  }, [historyPast, project]);

  const handleRedo = useCallback(() => {
    if (historyFuture.length === 0 || !project) return;
    const next = historyFuture[0];
    setHistoryFuture((f) => f.slice(1));
    setHistoryPast((h) => [...h, project]);
    setProject(next);
  }, [historyFuture, project]);

  // 60fps playback loop
  useEffect(() => {
    if (!isPlaying || !project) return;
    let lastTs = performance.now();
    let frameId = 0;

    const tick = (now: number) => {
      const dt = ((now - lastTs) / 1000) * playbackRate;
      lastTs = now;
      setCurrentTime((prev) => {
        const next = prev + dt;
        if (next >= project.duration) {
          if (loop) return 0;
          setIsPlaying(false);
          return project.duration;
        }
        return next;
      });
      frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [isPlaying, project, loop, playbackRate]);

  // Voiceover audio sync
  useEffect(() => {
    const audio = project?.audio;
    if (!audio) {
      if (audioElRef.current) {
        audioElRef.current.pause();
        audioElRef.current = null;
      }
      return;
    }

    if (!audioElRef.current || audioElRef.current.src !== audio.url) {
      if (audioElRef.current) audioElRef.current.pause();
      audioElRef.current = new Audio(audio.url);
    }

    const el = audioElRef.current;
    el.muted = audio.muted;
    el.volume = audio.volume;
    el.playbackRate = playbackRate;

    if (isPlaying) {
      if (Math.abs(el.currentTime - currentTime) > 0.35) {
        el.currentTime = Math.min(audio.duration || 999, currentTime);
      }
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  }, [project?.audio, isPlaying, playbackRate, currentTime]);

  const handleSeek = useCallback((t: number) => {
    setCurrentTime(t);
    if (audioElRef.current) {
      audioElRef.current.currentTime = t;
    }
  }, []);

  const handleUpdateItems = useCallback(
    (updates: { id: string; patch: Partial<BoardItem> }[]) => {
      const map = new Map(updates.map((u) => [u.id, u.patch]));
      updateProjectLive((prev) => ({
        ...prev,
        items: prev.items.map((item) => {
          const patch = map.get(item.id);
          return patch ? { ...item, ...patch } : item;
        }),
      }));
    },
    [updateProjectLive]
  );

  const handleUpdateItem = useCallback(
    (id: string, patch: Partial<BoardItem>) => {
      handleUpdateItems([{ id, patch }]);
    },
    [handleUpdateItems]
  );

  const handleDuplicateSelected = useCallback(() => {
    if (selectedItemIds.length === 0) return;
    commitProject((prev) => {
      const targets = prev.items.filter((i) => selectedItemIds.includes(i.id));
      let maxZ = Math.max(0, ...prev.items.map((i) => i.zIndex));
      const newIds: string[] = [];
      const newGroupId =
        targets.length > 1 ? `grp-${Date.now().toString(36)}` : undefined;

      const copies: BoardItem[] = targets.map((orig) => {
        maxZ++;
        const id = `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        newIds.push(id);
        return {
          ...orig,
          id,
          groupId: orig.groupId ? newGroupId : undefined,
          name: `${orig.name} copy`,
          x: orig.x + 32,
          y: orig.y + 32,
          zIndex: maxZ,
          trackColor: pickTrackColor(maxZ),
        };
      });
      setSelectedItemIds(newIds);
      return { ...prev, items: [...prev.items, ...copies] };
    });
  }, [selectedItemIds, commitProject]);

  const handleDeleteSelected = useCallback(() => {
    if (selectedItemIds.length === 0) return;
    commitProject((prev) => ({
      ...prev,
      items: prev.items.filter((i) => !selectedItemIds.includes(i.id)),
    }));
    setSelectedItemIds([]);
  }, [selectedItemIds, commitProject]);

  const handleGroupSelected = useCallback(() => {
    if (selectedItemIds.length < 2) return;
    const gid = `grp-${Date.now().toString(36)}`;
    commitProject((prev) => ({
      ...prev,
      items: prev.items.map((it) =>
        selectedItemIds.includes(it.id) ? { ...it, groupId: gid } : it
      ),
    }));
    flashToast(`Grouped ${selectedItemIds.length} items`);
  }, [selectedItemIds, commitProject, flashToast]);

  const handleUngroupSelected = useCallback(() => {
    if (selectedItemIds.length === 0) return;
    commitProject((prev) => ({
      ...prev,
      items: prev.items.map((it) =>
        selectedItemIds.includes(it.id) ? { ...it, groupId: undefined } : it
      ),
    }));
    flashToast('Ungrouped items');
  }, [selectedItemIds, commitProject, flashToast]);

  const handleCascadeSelectedTiming = useCallback(() => {
    if (selectedItemIds.length < 2) return;
    commitProject((prev) => {
      const chosen = prev.items
        .filter((i) => selectedItemIds.includes(i.id))
        .sort((a, b) => a.x - b.x || a.y - b.y);
      const baseStart = Math.round(currentTime * 10) / 10;
      const startMap = new Map<string, number>();
      let cursor = baseStart;
      for (const it of chosen) {
        startMap.set(it.id, Math.min(prev.duration - 0.5, Math.round(cursor * 20) / 20));
        cursor += Math.max(0.35, it.drawDuration * 0.65);
      }
      return {
        ...prev,
        items: prev.items.map((it) =>
          startMap.has(it.id) ? { ...it, startTime: startMap.get(it.id)! } : it
        ),
      };
    });
    flashToast('Cascaded draw sequence');
  }, [selectedItemIds, currentTime, commitProject, flashToast]);

  const handleScaleItems = useCallback(
    (scope: 'all' | 'selected', factor: number) => {
      commitProject((prev) => {
        const targets =
          scope === 'all'
            ? prev.items.filter((i) => !i.locked)
            : prev.items.filter((i) => selectedItemIds.includes(i.id) && !i.locked);
        if (targets.length === 0) return prev;
        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;
        for (const t of targets) {
          minX = Math.min(minX, t.x);
          minY = Math.min(minY, t.y);
          maxX = Math.max(maxX, t.x + t.width);
          maxY = Math.max(maxY, t.y + t.height);
        }
        const cx = (minX + maxX) / 2;
        const cy = (minY + maxY) / 2;
        const ids = new Set(targets.map((t) => t.id));

        return {
          ...prev,
          items: prev.items.map((it) => {
            if (!ids.has(it.id)) return it;
            const newW = Math.max(24, Math.round(it.width * factor));
            const newH = Math.max(24, Math.round(it.height * factor));
            const itemCx = it.x + it.width / 2;
            const itemCy = it.y + it.height / 2;
            const nextCx = cx + (itemCx - cx) * factor;
            const nextCy = cy + (itemCy - cy) * factor;
            return {
              ...it,
              x: Math.round(nextCx - newW / 2),
              y: Math.round(nextCy - newH / 2),
              width: newW,
              height: newH,
              ...(it.fontSize
                ? { fontSize: Math.max(14, Math.round(it.fontSize * factor)) }
                : {}),
            };
          }),
        };
      });
    },
    [selectedItemIds, commitProject]
  );

  const handleAlignSelected = useCallback(
    (axis: 'left' | 'center-x' | 'right' | 'top' | 'center-y' | 'bottom') => {
      commitProject((prev) => {
        const targets = prev.items.filter((i) => selectedItemIds.includes(i.id) && !i.locked);
        if (targets.length < 2) return prev;
        const minX = Math.min(...targets.map((t) => t.x));
        const maxX = Math.max(...targets.map((t) => t.x + t.width));
        const minY = Math.min(...targets.map((t) => t.y));
        const maxY = Math.max(...targets.map((t) => t.y + t.height));
        const midX = (minX + maxX) / 2;
        const midY = (minY + maxY) / 2;
        const ids = new Set(targets.map((t) => t.id));

        return {
          ...prev,
          items: prev.items.map((it) => {
            if (!ids.has(it.id)) return it;
            if (axis === 'left') return { ...it, x: minX };
            if (axis === 'right') return { ...it, x: maxX - it.width };
            if (axis === 'center-x') return { ...it, x: Math.round(midX - it.width / 2) };
            if (axis === 'top') return { ...it, y: minY };
            if (axis === 'bottom') return { ...it, y: maxY - it.height };
            return { ...it, y: Math.round(midY - it.height / 2) };
          }),
        };
      });
    },
    [selectedItemIds, commitProject]
  );

  const handleReorderLayer = useCallback(
    (id: string, dir: 'up' | 'down') => {
      commitProject((prev) => {
        const sorted = [...prev.items].sort((a, b) => a.zIndex - b.zIndex);
        const idx = sorted.findIndex((i) => i.id === id);
        if (idx < 0) return prev;
        const swapIdx = dir === 'up' ? idx + 1 : idx - 1;
        if (swapIdx < 0 || swapIdx >= sorted.length) return prev;
        const tmp = sorted[idx].zIndex;
        sorted[idx] = { ...sorted[idx], zIndex: sorted[swapIdx].zIndex };
        sorted[swapIdx] = { ...sorted[swapIdx], zIndex: tmp };
        return { ...prev, items: sorted };
      });
    },
    [commitProject]
  );

  // ==================== CAMERA KEYFRAME CONTROLS ====================

  /** Upsert a Camera Keyframe near currentTime (used when dragging the Camera Frame or Zoom sliders) */
  const handleUpdateCameraLive = useCallback(
    (patch: Partial<EvaluatedCameraState>, commit = false) => {
      const updater = (prev: BoardProject): BoardProject => {
        const curCam = evaluateCameraAt(prev, currentTime);
        const merged = { ...curCam, ...patch };
        const t = Math.round(currentTime * 20) / 20;
        const existingIdx = (prev.cameraKeyframes || []).findIndex(
          (k) => Math.abs(k.time - t) < 0.16
        );

        let nextKfs: CameraKeyframe[];
        if (existingIdx >= 0) {
          nextKfs = prev.cameraKeyframes.map((k, idx) =>
            idx === existingIdx ? { ...k, ...merged } : k
          );
          setSelectedCameraKfId(prev.cameraKeyframes[existingIdx].id);
        } else {
          const newKf: CameraKeyframe = {
            id: `cam-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            time: t,
            x: Math.round(merged.x),
            y: Math.round(merged.y),
            zoom: Math.round(merged.zoom * 100) / 100,
            rotation: Math.round(merged.rotation),
            easing: 'smooth',
            label: `Shot ${(prev.cameraKeyframes?.length || 0) + 1}`,
          };
          nextKfs = [...(prev.cameraKeyframes || []), newKf];
          setSelectedCameraKfId(newKf.id);
        }
        return {
          ...prev,
          cameraEnabled: true,
          autoFollowCamera: false,
          cameraKeyframes: nextKfs,
        };
      };

      if (commit) commitProject(updater);
      else updateProjectLive(updater);
    },
    [currentTime, commitProject, updateProjectLive]
  );

  const handleAddCameraKfAtCurrent = useCallback(() => {
    handleUpdateCameraLive({}, true);
    flashToast(`Added Camera Keyframe @ ${currentTime.toFixed(1)}s`);
  }, [handleUpdateCameraLive, currentTime, flashToast]);

  const handleFocusCameraOnSelected = useCallback(() => {
    if (!project || selectedItemIds.length === 0) return;
    const targets = project.items.filter((i) => selectedItemIds.includes(i.id));
    if (targets.length === 0) return;
    const shot = computeFocusCameraForItems(project, targets);
    handleUpdateCameraLive(shot, true);
    flashToast(`Focused Camera (${shot.zoom.toFixed(1)}×) @ ${currentTime.toFixed(1)}s`);
  }, [project, selectedItemIds, handleUpdateCameraLive, currentTime, flashToast]);

  const handleResetCameraOverview = useCallback(() => {
    if (!project) return;
    const { worldWidth, worldHeight } = getBoardWorldSize(project);
    handleUpdateCameraLive(
      {
        x: worldWidth / 2,
        y: worldHeight / 2,
        zoom: 1 / Math.max(1, project.boardScale || 1),
        rotation: 0,
      },
      true
    );
    flashToast('Camera reset to Full Board Overview');
  }, [project, handleUpdateCameraLive, flashToast]);

  const handleMoveCameraKf = useCallback(
    (kfId: string, newTime: number) => {
      updateProjectLive((prev) => ({
        ...prev,
        cameraKeyframes: prev.cameraKeyframes.map((k) =>
          k.id === kfId ? { ...k, time: Math.max(0, Math.min(prev.duration, newTime)) } : k
        ),
      }));
    },
    [updateProjectLive]
  );

  const handleUpdateCameraKf = useCallback(
    (kfId: string, patch: Partial<CameraKeyframe>) => {
      commitProject((prev) => ({
        ...prev,
        cameraKeyframes: prev.cameraKeyframes.map((k) =>
          k.id === kfId ? { ...k, ...patch } : k
        ),
      }));
    },
    [commitProject]
  );

  const handleDeleteCameraKf = useCallback(
    (kfId: string) => {
      commitProject((prev) => ({
        ...prev,
        cameraKeyframes: prev.cameraKeyframes.filter((k) => k.id !== kfId),
      }));
      setSelectedCameraKfId((cur) => (cur === kfId ? null : cur));
    },
    [commitProject]
  );

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;

      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedItemIds.length > 0) {
        e.preventDefault();
        handleDeleteSelected();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd' && selectedItemIds.length > 0) {
        e.preventDefault();
        handleDuplicateSelected();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'g') {
        e.preventDefault();
        if (e.shiftKey) handleUngroupSelected();
        else handleGroupSelected();
      } else if (e.key.toLowerCase() === 'v') {
        setTool('select');
      } else if (e.key.toLowerCase() === 'h') {
        setTool('hand');
      } else if (e.key.toLowerCase() === 'p') {
        setTool('pen');
      } else if (e.key.toLowerCase() === 'c') {
        setTool('camera');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    selectedItemIds,
    handleDeleteSelected,
    handleDuplicateSelected,
    handleGroupSelected,
    handleUngroupSelected,
    handleUndo,
    handleRedo,
  ]);

  // Add Premade SVG Asset (lands right inside the current Camera view center!)
  const handleAddPremadeAsset = useCallback(
    (asset: PremadeBoardAsset) => {
      if (!project) return;
      const curCam = evaluateCameraAt(project, currentTime);
      const bgDef = BOARD_BG_STYLES[project.background];
      const ink = bgDef.ink;
      const maxZ = Math.max(0, ...project.items.map((i) => i.zIndex));
      const jitter = ((project.items.length * 37) % 80) - 40;

      let chosenColor = asset.category === 'pointers' ? '#E8491D' : ink;
      if (asset.brandColor) {
        const hex = asset.brandColor.replace('#', '');
        const r = parseInt(hex.slice(0, 2), 16) || 0;
        const g = parseInt(hex.slice(2, 4), 16) || 0;
        const b = parseInt(hex.slice(4, 6), 16) || 0;
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const darkBoard = ['carbon', 'chalkboard', 'blueprint'].includes(project.background);
        chosenColor = darkBoard && lum < 55 ? ink : !darkBoard && lum > 220 ? ink : asset.brandColor;
      }

      const item = createSvgBoardItem(asset.svg, {
        name: asset.name,
        sourceTag: 'premade',
        x: curCam.x + jitter,
        y: curCam.y + jitter * 0.6,
        width: Math.round(asset.defaultWidth / Math.max(0.8, Math.min(2.2, curCam.zoom))),
        height: Math.round(asset.defaultHeight / Math.max(0.8, Math.min(2.2, curCam.zoom))),
        startTime: Math.min(Math.max(0, Math.round(currentTime * 10) / 10), project.duration - 1),
        boardDuration: project.duration,
        zIndex: maxZ + 1,
        strokeColor: chosenColor,
        entranceStyle: asset.recommendedEntrance ?? 'hand-sketch',
      });
      commitProject((prev) => ({ ...prev, items: [...prev.items, item] }));
      setSelectedItemIds([item.id]);
      setTool('select');
    },
    [project, currentTime, commitProject]
  );

  // Add Text Layer
  const handleAddText = useCallback(
    (preset: { text: string; fontFamily: 'hand' | 'sans' | 'mono'; fontSize: number }) => {
      if (!project) return;
      const curCam = evaluateCameraAt(project, currentTime);
      const ink = BOARD_BG_STYLES[project.background].ink;
      const maxZ = Math.max(0, ...project.items.map((i) => i.zIndex));
      const item = createTextBoardItem({
        text: preset.text,
        x: curCam.x,
        y: curCam.y - 60,
        startTime: Math.min(Math.max(0, Math.round(currentTime * 10) / 10), project.duration - 1),
        boardDuration: project.duration,
        zIndex: maxZ + 1,
        color: ink,
        fontFamily: preset.fontFamily,
        fontSize: preset.fontSize,
      });
      commitProject((prev) => ({ ...prev, items: [...prev.items, item] }));
      setSelectedItemIds([item.id]);
      setTool('select');
    },
    [project, currentTime, commitProject]
  );

  // Upload Picture or SVG
  const handleUploadFile = useCallback(
    async (file: File, dropX?: number, dropY?: number) => {
      if (!project) return;
      const curCam = evaluateCameraAt(project, currentTime);
      const ink = BOARD_BG_STYLES[project.background].ink;
      const cx = dropX ?? curCam.x;
      const cy = dropY ?? curCam.y;
      const maxZ = Math.max(0, ...project.items.map((i) => i.zIndex));

      const isSvg = file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg');
      if (isSvg) {
        const text = await file.text();
        const item = createSvgBoardItem(text, {
          name: file.name.replace(/\.svg$/i, ''),
          sourceTag: 'upload-svg',
          x: cx,
          y: cy,
          width: 280,
          height: 240,
          startTime: Math.min(Math.max(0, Math.round(currentTime * 10) / 10), project.duration - 1),
          boardDuration: project.duration,
          zIndex: maxZ + 1,
          strokeColor: ink,
          entranceStyle: 'draw',
        });
        commitProject((prev) => ({ ...prev, items: [...prev.items, item] }));
        setSelectedItemIds([item.id]);
        flashToast(`Added ${item.name} to Board`);
        return;
      }

      if (!file.type.startsWith('image/')) {
        flashToast('Upload a PNG, JPG, WebP, or SVG');
        return;
      }

      setIsTracing(true);
      try {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error('Failed to read image'));
          reader.readAsDataURL(file);
        });

        if (uploadMode === 'as-is') {
          const natural = await new Promise<{ w: number; h: number }>((resolve) => {
            const im = new Image();
            im.onload = () => resolve({ w: im.naturalWidth || 320, h: im.naturalHeight || 240 });
            im.onerror = () => resolve({ w: 320, h: 240 });
            im.src = dataUrl;
          });
          const item = createImageBoardItem({
            name: file.name.replace(/\.[^/.]+$/, ''),
            imageUrl: dataUrl,
            naturalWidth: natural.w,
            naturalHeight: natural.h,
            x: cx,
            y: cy,
            startTime: Math.min(Math.max(0, Math.round(currentTime * 10) / 10), project.duration - 1),
            boardDuration: project.duration,
            zIndex: maxZ + 1,
            strokeColor: ink,
          });
          commitProject((prev) => ({ ...prev, items: [...prev.items, item] }));
          setSelectedItemIds([item.id]);
          flashToast(`Added ${item.name} As-Is`);
          return;
        }

        const traceCfg = {
          ...DEFAULT_TRACE_SETTINGS,
          ...getPresetTracePatch(uploadMode),
          quality: 'hd' as const,
        };
        const { svg } = await traceRasterImageToSvg(dataUrl, traceCfg);
        const item = createSvgBoardItem(svg, {
          name: file.name.replace(/\.[^/.]+$/, ''),
          sourceTag: 'upload-image',
          x: cx,
          y: cy,
          width: 340,
          height: 260,
          startTime: Math.min(Math.max(0, Math.round(currentTime * 10) / 10), project.duration - 1),
          boardDuration: project.duration,
          zIndex: maxZ + 1,
          strokeColor: ink,
          entranceStyle: uploadMode === 'handdrawn' ? 'hand-sketch' : 'draw',
          rawImageUrl: dataUrl,
        });
        commitProject((prev) => ({ ...prev, items: [...prev.items, item] }));
        setSelectedItemIds([item.id]);
        flashToast(`Traced ${item.name} onto Board`);
      } catch {
        flashToast('Could not process image');
      } finally {
        setIsTracing(false);
      }
    },
    [project, currentTime, uploadMode, commitProject, flashToast]
  );

  const handleConvertImageMode = useCallback(
    async (itemId: string, targetMode: BoardUploadMode) => {
      if (!project) return;
      const existing = project.items.find((i) => i.id === itemId);
      if (!existing || !existing.rawImageUrl) return;

      if (targetMode === 'as-is') {
        commitProject((prev) => ({
          ...prev,
          items: prev.items.map((it) =>
            it.id === itemId
              ? {
                  ...it,
                  kind: 'image',
                  imageUrl: it.rawImageUrl,
                  entranceStyle: 'pop',
                  penTip: 'none',
                  sketchJitter: false,
                }
              : it
          ),
        }));
        flashToast('Switched to original image');
        return;
      }

      setIsTracing(true);
      try {
        const traceCfg = {
          ...DEFAULT_TRACE_SETTINGS,
          ...getPresetTracePatch(targetMode),
          quality: 'hd' as const,
        };
        const { svg } = await traceRasterImageToSvg(existing.rawImageUrl, traceCfg);
        const rebuilt = createSvgBoardItem(svg, {
          name: existing.name,
          sourceTag: 'upload-image',
          x: existing.x + existing.width / 2,
          y: existing.y + existing.height / 2,
          width: existing.width,
          height: existing.height,
          startTime: existing.startTime,
          boardDuration: project.duration,
          zIndex: existing.zIndex,
          strokeColor: existing.strokeColor,
          entranceStyle: targetMode === 'handdrawn' ? 'hand-sketch' : 'draw',
          rawImageUrl: existing.rawImageUrl,
        });
        commitProject((prev) => ({
          ...prev,
          items: prev.items.map((it) =>
            it.id === itemId
              ? {
                  ...it,
                  kind: 'svg',
                  viewBox: rebuilt.viewBox,
                  paths: rebuilt.paths,
                  entranceStyle: targetMode === 'handdrawn' ? 'hand-sketch' : 'draw',
                  penTip: targetMode === 'handdrawn' ? 'stylus' : 'dot',
                  sketchJitter: targetMode === 'handdrawn',
                  lineJoin: targetMode === 'crisp' ? 'miter' : 'round',
                  strokeWidth: 2.2,
                }
              : it
          ),
        }));
        flashToast(`Converted to TraceMotion (${targetMode})`);
      } catch {
        flashToast('Could not trace image');
      } finally {
        setIsTracing(false);
      }
    },
    [project, commitProject, flashToast]
  );

  // Freehand Pen Stroke -> Animated Board Layer
  const handleCreateFreehandPath = useCallback(
    (pts: { x: number; y: number }[]) => {
      if (!project || pts.length < 3) return;
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const p of pts) {
        minX = Math.min(minX, p.x);
        minY = Math.min(minY, p.y);
        maxX = Math.max(maxX, p.x);
        maxY = Math.max(maxY, p.y);
      }
      const pad = 12;
      const w = Math.max(36, maxX - minX + pad * 2);
      const h = Math.max(36, maxY - minY + pad * 2);

      const local = pts.map((p) => ({ x: p.x - minX + pad, y: p.y - minY + pad }));
      const cmds = [`M${local[0].x.toFixed(1)} ${local[0].y.toFixed(1)}`];
      for (let i = 1; i < local.length - 1; i++) {
        const mx = (local[i].x + local[i + 1].x) / 2;
        const my = (local[i].y + local[i + 1].y) / 2;
        cmds.push(`Q${local[i].x.toFixed(1)} ${local[i].y.toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`);
      }
      const last = local[local.length - 1];
      cmds.push(`L${last.x.toFixed(1)} ${last.y.toFixed(1)}`);

      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w.toFixed(1)} ${h.toFixed(1)}"><path d="${cmds.join(' ')}" fill="none" stroke="currentColor" stroke-width="5"/></svg>`;
      const maxZ = Math.max(0, ...project.items.map((i) => i.zIndex));
      const item = createSvgBoardItem(svg, {
        name: `Sketch #${project.items.filter((i) => i.sourceTag === 'freehand').length + 1}`,
        sourceTag: 'freehand',
        x: minX - pad + w / 2,
        y: minY - pad + h / 2,
        width: w,
        height: h,
        startTime: Math.min(Math.max(0, Math.round(currentTime * 10) / 10), project.duration - 1),
        boardDuration: project.duration,
        zIndex: maxZ + 1,
        strokeColor: '#E8491D',
        entranceStyle: 'hand-sketch',
      });
      item.strokeWidth = 4.5;
      commitProject((prev) => ({ ...prev, items: [...prev.items, item] }));
      setSelectedItemIds([item.id]);
    },
    [project, currentTime, commitProject]
  );

  const handleUploadAudio = useCallback(
    (file: File) => {
      const url = URL.createObjectURL(file);
      const probe = new Audio(url);
      probe.onloadedmetadata = () => {
        const dur = Number.isFinite(probe.duration) ? probe.duration : 10;
        commitProject((prev) => ({
          ...prev,
          duration: Math.max(prev.duration, Math.ceil(dur)),
          audio: { name: file.name, url, duration: dur, volume: 0.9, muted: false },
        }));
        flashToast(`Added voiceover: ${file.name}`);
      };
    },
    [commitProject, flashToast]
  );

  // Import Uploaded Video (MP4 / WebM / MOV) with Seek & Jump Stops
  const handleUploadVideoFile = useCallback(
    async (file: File, dropX?: number, dropY?: number) => {
      if (!project) return;
      const curCam = evaluateCameraAt(project, currentTime);
      const ink = BOARD_BG_STYLES[project.background].ink;
      const cx = dropX ?? curCam.x;
      const cy = dropY ?? curCam.y;
      const maxZ = Math.max(0, ...project.items.map((i) => i.zIndex));

      setIsImportingVideo(true);
      try {
        const videoData = await importVideoFile(file);
        const item = createVideoBoardItem({
          video: videoData,
          x: cx,
          y: cy,
          startTime: Math.min(Math.max(0, Math.round(currentTime * 10) / 10), project.duration - 1),
          boardDuration: project.duration,
          zIndex: maxZ + 1,
          strokeColor: ink,
        });
        commitProject((prev) => ({ ...prev, items: [...prev.items, item] }));
        setSelectedItemIds([item.id]);
        setTool('select');
        flashToast(`Imported video (${videoData.videoDuration.toFixed(1)}s)`);
      } catch {
        flashToast('Could not load video file');
      } finally {
        setIsImportingVideo(false);
      }
    },
    [project, currentTime, commitProject, flashToast]
  );

  // Import Real Documents (PDF, DOCX, TXT/MD, Multi-Image Deck)
  const handleUploadDocumentFiles = useCallback(
    async (files: File[], dropX?: number, dropY?: number) => {
      if (!project || files.length === 0) return;
      const curCam = evaluateCameraAt(project, currentTime);
      const ink = BOARD_BG_STYLES[project.background].ink;
      const cx = dropX ?? curCam.x;
      const cy = dropY ?? curCam.y;
      const maxZ = Math.max(0, ...project.items.map((i) => i.zIndex));

      try {
        let docData;
        const first = files[0];
        const lower = first.name.toLowerCase();

        if (files.length > 1 && files.every((f) => f.type.startsWith('image/'))) {
          setDocImportStatus(`Loading ${files.length} pages…`);
          docData = await importImagesAsDocument(files);
        } else if (lower.endsWith('.pdf') || first.type === 'application/pdf') {
          setDocImportStatus('Reading PDF…');
          docData = await importPdfDocument(first, (cur, total) =>
            setDocImportStatus(`Rendering page ${cur}/${total}…`)
          );
        } else if (lower.endsWith('.docx')) {
          setDocImportStatus('Parsing Word doc…');
          docData = await importDocxDocument(first);
        } else if (
          lower.endsWith('.txt') ||
          lower.endsWith('.md') ||
          lower.endsWith('.csv') ||
          lower.endsWith('.json') ||
          first.type.startsWith('text/')
        ) {
          setDocImportStatus('Paginating document…');
          docData = await importTextDocument(first);
        } else if (first.type.startsWith('image/')) {
          setDocImportStatus('Creating page…');
          docData = await importImagesAsDocument([first]);
        } else {
          flashToast('Use PDF, DOCX, TXT, MD, or images');
          return;
        }

        const item = createDocumentBoardItem({
          doc: docData,
          x: cx,
          y: cy,
          startTime: Math.min(Math.max(0, Math.round(currentTime * 10) / 10), project.duration - 1),
          boardDuration: project.duration,
          zIndex: maxZ + 1,
          strokeColor: ink,
        });

        commitProject((prev) => ({ ...prev, items: [...prev.items, item] }));
        setSelectedItemIds([item.id]);
        setTool('select');
        flashToast(`Imported ${docData.pages.length}-page document`);
      } catch {
        flashToast('Could not import document');
      } finally {
        setDocImportStatus(null);
      }
    },
    [project, currentTime, commitProject, flashToast]
  );

  const handleAddSampleDocument = useCallback(() => {
    if (!project) return;
    const curCam = evaluateCameraAt(project, currentTime);
    const ink = BOARD_BG_STYLES[project.background].ink;
    const maxZ = Math.max(0, ...project.items.map((i) => i.zIndex));
    const docData = createSampleDocumentData();
    const item = createDocumentBoardItem({
      doc: docData,
      x: curCam.x,
      y: curCam.y,
      startTime: Math.min(Math.max(0, Math.round(currentTime * 10) / 10), project.duration - 1),
      boardDuration: project.duration,
      zIndex: maxZ + 1,
      strokeColor: ink,
    });
    commitProject((prev) => ({ ...prev, items: [...prev.items, item] }));
    setSelectedItemIds([item.id]);
    setTool('select');
    flashToast('Loaded 10-page Sample Dossier');
  }, [project, currentTime, commitProject, flashToast]);

  const handleChangeAspectRatio = useCallback(
    (ratio: BoardAspectRatio, reflowMode: 'intelligent' | 'fit' | 'vertical-stack' | 'keep') => {
      commitProject((prev) => {
        if (reflowMode === 'keep') {
          return { ...prev, aspectRatio: ratio };
        }
        return reflowProjectToAspectRatio(prev, ratio, reflowMode);
      });
      flashToast(
        reflowMode === 'vertical-stack'
          ? `Stacked layout & camera for ${ratio}`
          : reflowMode === 'intelligent'
            ? `Intelligently reflowed layout & camera to ${ratio}`
            : reflowMode === 'fit'
              ? `Reflowed board to ${ratio}`
              : `Changed ratio to ${ratio} (no reflow)`
      );
    },
    [commitProject, flashToast]
  );

  const handleSaveToCloud = async () => {
    if (!project) return;
    try {
      const res = await fetch('/api/account/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ project }),
      });
      if (res.status === 401) {
        flashToast('Sign in to save encrypted boards to Cloud');
        router.push('/login?callbackUrl=/board');
        return;
      }
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        flashToast(data.error || 'Could not save to cloud');
        return;
      }
      flashToast('Saved encrypted board to Cloud!');
    } catch {
      flashToast('Cloud save failed');
    }
  };

  const handleSaveProject = () => {
    if (!project) return;
    const serializable = { ...project, audio: null };
    const blob = new Blob([JSON.stringify(serializable, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name.replace(/\s+/g, '-').toLowerCase()}.tracemotion.json`;
    a.click();
    URL.revokeObjectURL(url);
    flashToast('Saved Board project');
  };

  const handleImportProject = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text()) as BoardProject;
      if (parsed && Array.isArray(parsed.items)) {
        setProject({
          ...parsed,
          boardScale: parsed.boardScale || 1,
          cameraKeyframes: parsed.cameraKeyframes || [],
          cameraEnabled: parsed.cameraEnabled ?? true,
          autoFollowCamera: parsed.autoFollowCamera ?? false,
        });
        setSelectedItemIds([]);
        setCurrentTime(0);
        flashToast(`Loaded ${parsed.name}`);
      }
    } catch {
      flashToast('Invalid project file');
    }
  };

  if (!project) {
    return (
      <div className="flex min-h-screen items-center justify-center font-mono text-xs text-[var(--text-secondary)]">
        Initializing Board &amp; Camera Rig…
      </div>
    );
  }

  const selectedItems = project.items.filter((i) => selectedItemIds.includes(i.id));

  const timelineElement = (
    <BoardTimeline
      project={project}
      currentTime={currentTime}
      isPlaying={isPlaying}
      loop={loop}
      playbackRate={playbackRate}
      selectedItemIds={selectedItemIds}
      selectedCameraKfId={selectedCameraKfId}
      showCameraTrack={showCameraTrack}
      trackHeight={timelineHeight}
      dock={dock}
      onSeek={handleSeek}
      onTogglePlay={() => setIsPlaying((p) => !p)}
      onToggleLoop={() => setLoop((l) => !l)}
      onPlaybackRateChange={setPlaybackRate}
      onSelectItems={setSelectedItemIds}
      onUpdateItem={handleUpdateItem}
      onSelectCameraKf={(kfId, t) => {
        setSelectedCameraKfId(kfId);
        handleSeek(t);
      }}
      onMoveCameraKf={handleMoveCameraKf}
      onAddCameraKfAtCurrent={handleAddCameraKfAtCurrent}
      onExtendDuration={(delta) =>
        commitProject((prev) => ({
          ...prev,
          duration: Math.min(90, prev.duration + delta),
          items: prev.items.map((i) =>
            i.endTime >= prev.duration - 0.1 ? { ...i, endTime: prev.duration + delta } : i
          ),
        }))
      }
      onDockChange={setDock}
      onUploadAudio={handleUploadAudio}
      onToggleMuteAudio={() =>
        updateProjectLive((prev) =>
          prev.audio ? { ...prev, audio: { ...prev.audio, muted: !prev.audio.muted } } : prev
        )
      }
      onRemoveAudio={() => updateProjectLive((prev) => ({ ...prev, audio: null }))}
    />
  );

  const boardCanvasEl = (
    <BoardCanvas
      project={project}
      currentTime={currentTime}
      isPlaying={isPlaying}
      selectedItemIds={selectedItemIds}
      tool={tool}
      penColor="#E8491D"
      penStrokeWidth={5}
      overlayPrefs={overlayPrefs}
      onSelectItems={setSelectedItemIds}
      onUpdateItems={handleUpdateItems}
      onDuplicateSelected={handleDuplicateSelected}
      onDeleteSelected={handleDeleteSelected}
      onReorderLayer={handleReorderLayer}
      onGroupSelected={handleGroupSelected}
      onUngroupSelected={handleUngroupSelected}
      onCascadeSelectedTiming={handleCascadeSelectedTiming}
      onFocusCameraOnSelected={handleFocusCameraOnSelected}
      onUpdateCameraLive={handleUpdateCameraLive}
      onSelectCameraKeyframe={(kfId, t) => {
        setSelectedCameraKfId(kfId);
        handleSeek(t);
      }}
      onCreateFreehandPath={handleCreateFreehandPath}
      onDropFiles={(files, bx, by) => {
        const list = Array.from(files);
        if (list.length === 0) return;
        const firstLower = list[0].name.toLowerCase();
        if (
          list[0].type.startsWith('video/') ||
          firstLower.endsWith('.mp4') ||
          firstLower.endsWith('.webm') ||
          firstLower.endsWith('.mov') ||
          firstLower.endsWith('.m4v')
        ) {
          handleUploadVideoFile(list[0], bx, by);
        } else if (
          firstLower.endsWith('.pdf') ||
          firstLower.endsWith('.docx') ||
          firstLower.endsWith('.txt') ||
          firstLower.endsWith('.md') ||
          list.length > 1
        ) {
          handleUploadDocumentFiles(list, bx, by);
        } else {
          handleUploadFile(list[0], bx, by);
        }
      }}
    />
  );

  const isPipLayout =
    viewMode === 'split' &&
    (splitLayout === 'pip-tr' || splitLayout === 'pip-br' || splitLayout === 'pip-tl');

  const isVerticalSplit =
    viewMode === 'split' && (splitLayout === 'board-top' || splitLayout === 'camera-top');

  const swapSplitOrder = () => {
    setSplitLayout((cur) => {
      if (cur === 'board-left') return 'camera-left';
      if (cur === 'camera-left') return 'board-left';
      if (cur === 'board-top') return 'camera-top';
      if (cur === 'camera-top') return 'board-top';
      if (cur === 'pip-tr') return 'pip-br';
      if (cur === 'pip-br') return 'pip-tl';
      return 'pip-tr';
    });
  };

  return (
    <div
      className="flex h-screen flex-col overflow-hidden bg-[var(--bg-page)]"
      onPointerDown={() => {
        if (fileMenuOpen) setFileMenuOpen(false);
        if (guidesMenuOpen) setGuidesMenuOpen(false);
      }}
    >
      {/* Hidden Project Import Input */}
      <input
        ref={importProjectRef}
        type="file"
        accept=".json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleImportProject(f);
          e.target.value = '';
        }}
      />

      {/* Ultra-Calm Studio Header Bar */}
      <header className="z-40 shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="flex h-11 items-center justify-between gap-2 px-3">
          {/* Left: Brand + Mode Switcher + File Menu */}
          <div className="flex items-center gap-2">
            <Link href="/" className="flex items-center gap-1.5">
              <div className="flex h-6 w-6 items-center justify-center rounded-md bg-[var(--accent)] text-white">
                <Compass className="h-3.5 w-3.5" />
              </div>
              <span className="hidden text-xs font-extrabold tracking-tight text-[var(--text-primary)] sm:inline">
                Trace<span className="text-[var(--accent)]">Motion</span>
              </span>
            </Link>

            <div className="flex items-center gap-0.5 rounded-lg bg-[var(--bg-surface-muted)] p-0.5">
              <Link
                href="/"
                className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <Sparkles className="h-3 w-3" /> Studio
              </Link>
              <span className="inline-flex items-center gap-1 rounded-md bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-primary)] shadow-xs">
                <Clapperboard className="h-3 w-3 text-[var(--accent)]" /> Board
              </span>
            </div>

            {/* File Dropdown Menu */}
            <div className="relative" onPointerDown={(e) => e.stopPropagation()}>
              <button
                onClick={() => setFileMenuOpen((v) => !v)}
                className={`inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-medium transition ${
                  fileMenuOpen
                    ? 'bg-[var(--bg-surface-muted)] text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span>File</span>
                <ChevronDown className="h-3 w-3 opacity-70" />
              </button>

              {fileMenuOpen && (
                <div className="studio-card absolute left-0 top-8 z-50 w-52 rounded-xl p-1.5 text-[11px] shadow-xl">
                  <button
                    onClick={() => {
                      const next = buildStarterProject('blank');
                      commitProject(() => next);
                      setSelectedItemIds([]);
                      setCurrentTime(0);
                      setFileMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]"
                  >
                    <FilePlus2 className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                    New Blank Board
                  </button>
                  <button
                    onClick={() => {
                      const next = buildStarterProject('explainer');
                      commitProject(() => next);
                      setSelectedItemIds([]);
                      setCurrentTime(0);
                      setIsPlaying(true);
                      setFileMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]"
                  >
                    <Clapperboard className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                    YouTube 16:9 Starter
                  </button>
                  <button
                    onClick={() => {
                      const next = buildStarterProject('shorts');
                      commitProject(() => next);
                      setSelectedItemIds([]);
                      setCurrentTime(0);
                      setIsPlaying(true);
                      setFileMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]"
                  >
                    <Clapperboard className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                    Shorts 9:16 Starter
                  </button>
                  <div className="my-1 h-px bg-[var(--border-subtle)]" />
                  <button
                    onClick={() => {
                      importProjectRef.current?.click();
                      setFileMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]"
                  >
                    <FolderOpen className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                    Open Project (.json)
                  </button>
                  <button
                    onClick={() => {
                      handleSaveToCloud();
                      setFileMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 font-semibold text-[var(--accent)] hover:bg-[var(--bg-surface-muted)]"
                  >
                    <CloudUpload className="h-3.5 w-3.5" />
                    Save to Cloud (Encrypted)
                  </button>
                  <button
                    onClick={() => {
                      handleSaveProject();
                      setFileMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]"
                  >
                    <Save className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                    Save Project (.json)
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Center: Quiet Tool Strip (Select / Pan / Draw / Cam + Undo/Redo) */}
          <div className="flex items-center gap-1.5">
            <div className="flex items-center gap-0.5 rounded-lg bg-[var(--bg-surface-muted)] p-0.5">
              {(
                [
                  { id: 'select', label: 'Select', icon: MousePointer2, tip: 'Select / Marquee (V)' },
                  { id: 'hand', label: 'Pan', icon: Hand, tip: 'Pan Infinite Pasteboard (H)' },
                  { id: 'pen', label: 'Draw', icon: Pencil, tip: 'Freehand Sketch Pen (P)' },
                  { id: 'camera', label: 'Cam', icon: Video, tip: 'Move Camera Frame (C)' },
                ] as { id: BoardTool; label: string; icon: typeof MousePointer2; tip: string }[]
              ).map(({ id, label, icon: Icon, tip }) => (
                <button
                  key={id}
                  onClick={() => setTool(id)}
                  title={tip}
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition ${
                    tool === id
                      ? id === 'camera' || id === 'pen'
                        ? 'bg-[var(--accent)] text-white'
                        : 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="hidden lg:inline">{label}</span>
                </button>
              ))}
            </div>

            <div className="hidden items-center gap-0.5 sm:flex">
              <button
                onClick={handleUndo}
                disabled={historyPast.length === 0}
                title="Undo (Ctrl+Z)"
                className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)] disabled:opacity-30"
              >
                <Undo2 className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={handleRedo}
                disabled={historyFuture.length === 0}
                title="Redo (Ctrl+Shift+Z)"
                className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)] disabled:opacity-30"
              >
                <Redo2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Right: Panel Toggles + Theme + Export Studio Button */}
          <div className="flex items-center gap-1">
            <div className="hidden items-center gap-0.5 md:flex">
              <button
                onClick={() => setShowLeftPanel((v) => !v)}
                title={showLeftPanel ? 'Hide Library' : 'Show Library'}
                className={`rounded-lg p-1.5 transition ${
                  showLeftPanel
                    ? 'bg-[var(--bg-surface-muted)] text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <PanelLeft className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => setShowTimeline((v) => !v)}
                title={showTimeline ? 'Hide Timeline' : 'Show Timeline'}
                className={`rounded-lg p-1.5 transition ${
                  showTimeline
                    ? 'bg-[var(--bg-surface-muted)] text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <PanelBottom className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => setShowRightPanel((v) => !v)}
                title={showRightPanel ? 'Hide Inspector' : 'Show Inspector'}
                className={`rounded-lg p-1.5 transition ${
                  showRightPanel
                    ? 'bg-[var(--bg-surface-muted)] text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <PanelRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="hidden h-4 w-px bg-[var(--border-subtle)] md:block" />

            <button
              onClick={() => setIsDarkTheme((d) => !d)}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)]"
              title="Toggle Light / Dark Mode"
            >
              {isDarkTheme ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>

            <button
              onClick={() => {
                setIsPlaying(false);
                setExportModalOpen(true);
              }}
              className="ml-0.5 inline-flex h-7 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 text-[11px] font-bold text-white transition hover:bg-[var(--accent-hover)]"
            >
              <Download className="h-3.5 w-3.5" />
              Export
            </button>

            <AccountNavPill />
          </div>
        </div>
      </header>

      {/* Full-Bleed Edge-to-Edge Studio Body with Stretchable Panels */}
      <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {showTimeline && dock === 'top' && (
          <div className="shrink-0">
            {timelineElement}
            <div
              onPointerDown={(e) => {
                e.preventDefault();
                setActiveResize({
                  axis: 'timeline-top',
                  startPos: e.clientY,
                  origSize: timelineHeight,
                });
              }}
              onDoubleClick={() => setTimelineHeight(152)}
              title="Drag to resize timeline (double-click to reset)"
              className="group relative h-1.5 cursor-row-resize border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] transition hover:bg-[var(--accent)]/35"
            >
              <div className="mx-auto mt-0.5 h-0.5 w-10 rounded-full bg-[var(--border-strong)] opacity-40 transition group-hover:bg-[var(--accent)] group-hover:opacity-100" />
            </div>
          </div>
        )}

        <div className="flex min-h-0 flex-1 overflow-hidden">
          {/* Stretchable Left Library Rail */}
          {showLeftPanel && (
            <>
              <aside
                style={{ width: `${leftWidth}px` }}
                className="hidden shrink-0 overflow-hidden md:block"
              >
                <BoardLibraryPanel
                  isTracing={isTracing}
                  isImportingVideo={isImportingVideo}
                  docImportStatus={docImportStatus}
                  uploadMode={uploadMode}
                  documents={project.items.filter((it) => it.kind === 'document')}
                  videos={project.items.filter((it) => it.kind === 'video')}
                  selectedItemIds={selectedItemIds}
                  onUploadModeChange={setUploadMode}
                  onAddPremadeAsset={handleAddPremadeAsset}
                  onAddText={handleAddText}
                  onUploadFile={(f) => handleUploadFile(f)}
                  onUploadVideoFile={(f) => handleUploadVideoFile(f)}
                  onUploadDocumentFiles={(files) => handleUploadDocumentFiles(files)}
                  onAddSampleDocument={handleAddSampleDocument}
                  onSelectDocument={(id) => setSelectedItemIds([id])}
                  onToggleDocumentEnabled={(id, visible) =>
                    commitProject((prev) => ({
                      ...prev,
                      items: prev.items.map((it) => (it.id === id ? { ...it, visible } : it)),
                    }))
                  }
                  onLoadStarterScene={(preset) => {
                    const next = buildStarterProject(preset);
                    commitProject(() => next);
                    setSelectedItemIds([]);
                    setCurrentTime(0);
                    setIsPlaying(true);
                  }}
                />
              </aside>
              <div
                onPointerDown={(e) => {
                  e.preventDefault();
                  setActiveResize({
                    axis: 'left',
                    startPos: e.clientX,
                    origSize: leftWidth,
                  });
                }}
                onDoubleClick={() => setLeftWidth(248)}
                title="Drag to stretch Library panel (double-click to reset)"
                className="hidden w-1 shrink-0 cursor-col-resize bg-[var(--border-subtle)] transition hover:bg-[var(--accent)] md:block"
              />
            </>
          )}

          {/* Expansive Center Viewport */}
          <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden bg-[var(--bg-surface-muted)]">
            {/* Whisper-Quiet Floating Top-Left View & Guides Bar */}
            <div className="pointer-events-none absolute top-3 left-3 right-3 z-30 flex flex-wrap items-center justify-between gap-2">
              <div className="pointer-events-auto flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/92 p-1 shadow-sm backdrop-blur-md">
                {/* View Mode */}
                <div className="flex rounded-lg bg-[var(--bg-surface-muted)] p-0.5 text-[10px] font-semibold">
                  {(
                    [
                      { id: 'board', label: 'Board' },
                      { id: 'split', label: 'Board + Cam' },
                      { id: 'camera', label: 'Camera' },
                    ] as { id: BoardViewMode; label: string }[]
                  ).map((m) => (
                    <button
                      key={m.id}
                      onClick={() => setViewMode(m.id)}
                      className={`rounded-md px-2 py-0.5 transition ${
                        viewMode === m.id
                          ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                {/* Split Arrangement Icons */}
                {viewMode === 'split' && (
                  <div className="flex items-center gap-0.5 border-l border-[var(--border-subtle)] pl-1">
                    <button
                      onClick={() => setSplitLayout('pip-tr')}
                      title="Draggable floating Camera monitor"
                      className={`rounded-md p-1 ${isPipLayout ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}
                    >
                      <PictureInPicture2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => setSplitLayout('board-left')}
                      title="Side-by-side Split"
                      className={`rounded-md p-1 ${
                        splitLayout === 'board-left' || splitLayout === 'camera-left'
                          ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <Columns2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => setSplitLayout('board-top')}
                      title="Stacked Top/Bottom Split"
                      className={`rounded-md p-1 ${isVerticalSplit ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}
                    >
                      <Rows2 className="h-3.5 w-3.5" />
                    </button>
                    {!isPipLayout && (
                      <button
                        onClick={swapSplitOrder}
                        title="Swap Board & Camera position"
                        className="rounded-md p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      >
                        <ArrowLeftRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                )}

                {/* Guides / Overlays Dim & Hide Popover Button */}
                <div
                  className="relative border-l border-[var(--border-subtle)] pl-1"
                  onPointerDown={(e) => e.stopPropagation()}
                >
                  <button
                    onClick={() => setGuidesMenuOpen((o) => !o)}
                    title="Show, Dim, or Hide Camera path, frame, and grids"
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold transition ${
                      guidesMenuOpen
                        ? 'bg-[var(--accent)] text-white'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Eye className="h-3 w-3" />
                    Guides
                  </button>

                  {guidesMenuOpen && (
                    <div
                      onPointerDown={(e) => e.stopPropagation()}
                      className="studio-card absolute left-0 top-8 z-50 w-56 space-y-2.5 rounded-2xl p-3 text-[11px]"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[var(--text-primary)]">Keyframes</span>
                        <div className="flex rounded-lg bg-[var(--bg-surface-muted)] p-0.5 text-[9.5px] font-bold">
                          {(['show', 'dim', 'hide'] as OverlayVisibility[]).map((v) => (
                            <button
                              key={v}
                              onClick={() => setOverlayPrefs((p) => ({ ...p, cameraPath: v }))}
                              className={`rounded-md px-1.5 py-0.5 capitalize ${
                                overlayPrefs.cameraPath === v
                                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                                  : 'text-[var(--text-secondary)]'
                              }`}
                            >
                              {v}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[var(--text-primary)]">Cam Frame</span>
                        <div className="flex rounded-lg bg-[var(--bg-surface-muted)] p-0.5 text-[9.5px] font-bold">
                          {(['show', 'dim', 'hide'] as OverlayVisibility[]).map((v) => (
                            <button
                              key={v}
                              onClick={() => setOverlayPrefs((p) => ({ ...p, cameraFrame: v }))}
                              className={`rounded-md px-1.5 py-0.5 capitalize ${
                                overlayPrefs.cameraFrame === v
                                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                                  : 'text-[var(--text-secondary)]'
                              }`}
                            >
                              {v}
                            </button>
                          ))}
                        </div>
                      </div>

                      <button
                        onClick={() =>
                          setOverlayPrefs((p) => ({ ...p, pasteboardGrid: !p.pasteboardGrid }))
                        }
                        className="flex w-full items-center justify-between rounded-lg bg-[var(--bg-elevated)] px-2.5 py-1.5 font-semibold text-[var(--text-primary)]"
                      >
                        <span>Outer Grid</span>
                        <span className="font-mono text-[10px] text-[var(--accent)]">
                          {overlayPrefs.pasteboardGrid ? 'ON' : 'OFF'}
                        </span>
                      </button>

                      <button
                        onClick={() => setShowCameraTrack((v) => !v)}
                        className="flex w-full items-center justify-between rounded-lg bg-[var(--bg-elevated)] px-2.5 py-1.5 font-semibold text-[var(--text-primary)]"
                      >
                        <span>Timeline Cam Row</span>
                        <span className="font-mono text-[10px] text-[var(--accent)]">
                          {showCameraTrack ? 'ON' : 'OFF'}
                        </span>
                      </button>

                      <button
                        onClick={() =>
                          setOverlayPrefs((p) => ({ ...p, boardLabel: !p.boardLabel }))
                        }
                        className="flex w-full items-center justify-between rounded-lg bg-[var(--bg-elevated)] px-2.5 py-1.5 font-semibold text-[var(--text-primary)]"
                      >
                        <span>Board Header Label</span>
                        <span className="font-mono text-[10px] text-[var(--accent)]">
                          {overlayPrefs.boardLabel ? 'ON' : 'OFF'}
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Main Viewport Content */}
            <div className="relative flex-1 overflow-hidden">
              {viewMode === 'board' && boardCanvasEl}

              {viewMode === 'camera' && (
                <BoardCameraMonitor
                  project={project}
                  currentTime={currentTime}
                  isPlaying={isPlaying}
                  isCameraOnly
                  onExitCameraOnly={() => setViewMode('split')}
                />
              )}

              {viewMode === 'split' && isPipLayout && (
                <div className="relative h-full w-full">
                  {boardCanvasEl}
                  <BoardCameraMonitor
                    project={project}
                    currentTime={currentTime}
                    isPlaying={isPlaying}
                    compact
                    draggablePip
                    onClosePip={() => setViewMode('board')}
                    onExpandCamera={() => setViewMode('camera')}
                  />
                </div>
              )}

              {viewMode === 'split' && !isPipLayout && (
                <div
                  className={`grid h-full w-full gap-px bg-[var(--border-strong)] ${
                    isVerticalSplit ? 'grid-rows-2 grid-cols-1' : 'grid-cols-2 grid-rows-1'
                  }`}
                >
                  {splitLayout === 'camera-left' || splitLayout === 'camera-top' ? (
                    <>
                      <div className="overflow-hidden bg-[var(--bg-surface-muted)]">
                        <BoardCameraMonitor
                          project={project}
                          currentTime={currentTime}
                          isPlaying={isPlaying}
                          onExpandCamera={() => setViewMode('camera')}
                        />
                      </div>
                      <div className="overflow-hidden">{boardCanvasEl}</div>
                    </>
                  ) : (
                    <>
                      <div className="overflow-hidden">{boardCanvasEl}</div>
                      <div className="overflow-hidden bg-[var(--bg-surface-muted)]">
                        <BoardCameraMonitor
                          project={project}
                          currentTime={currentTime}
                          isPlaying={isPlaying}
                          onExpandCamera={() => setViewMode('camera')}
                        />
                      </div>
                    </>
                  )}
                </div>
              )}

              {showTimeline && dock === 'overlay' && (
                <div className="absolute right-3 bottom-3 left-3 z-40">
                  <div
                    onPointerDown={(e) => {
                      e.preventDefault();
                      setActiveResize({
                        axis: 'timeline-bottom',
                        startPos: e.clientY,
                        origSize: timelineHeight,
                      });
                    }}
                    onDoubleClick={() => setTimelineHeight(152)}
                    title="Drag to stretch overlay timeline"
                    className="mx-auto mb-1 h-1.5 w-14 cursor-row-resize rounded-full bg-[var(--border-strong)]/70 transition hover:bg-[var(--accent)]"
                  />
                  {timelineElement}
                </div>
              )}
            </div>
          </div>

          {/* Stretchable Right Inspector Rail */}
          {showRightPanel && (
            <>
              <div
                onPointerDown={(e) => {
                  e.preventDefault();
                  setActiveResize({
                    axis: 'right',
                    startPos: e.clientX,
                    origSize: rightWidth,
                  });
                }}
                onDoubleClick={() => setRightWidth(264)}
                title="Drag to stretch Inspector panel (double-click to reset)"
                className="hidden w-1 shrink-0 cursor-col-resize bg-[var(--border-subtle)] transition hover:bg-[var(--accent)] md:block"
              />
              <aside
                style={{ width: `${rightWidth}px` }}
                className="hidden shrink-0 overflow-hidden md:block"
              >
                <BoardInspectorPanel
                  project={project}
                  currentTime={currentTime}
                  selectedItems={selectedItems}
                  selectedCameraKfId={selectedCameraKfId}
                  isConvertingImage={isTracing}
                  onUpdateProject={(patch) => commitProject((prev) => ({ ...prev, ...patch }))}
                  onChangeAspectRatio={handleChangeAspectRatio}
                  onUpdateItem={handleUpdateItem}
                  onScaleItems={handleScaleItems}
                  onAlignSelected={handleAlignSelected}
                  onGroupSelected={handleGroupSelected}
                  onUngroupSelected={handleUngroupSelected}
                  onCascadeSelectedTiming={handleCascadeSelectedTiming}
                  onToggleLockSelected={(lock) =>
                    commitProject((prev) => ({
                      ...prev,
                      items: prev.items.map((it) =>
                        selectedItemIds.includes(it.id) ? { ...it, locked: lock } : it
                      ),
                    }))
                  }
                  onConvertImageMode={handleConvertImageMode}
                  onDuplicateSelected={handleDuplicateSelected}
                  onDeleteSelected={handleDeleteSelected}
                  onUpdateCameraLive={handleUpdateCameraLive}
                  onAddCameraKfAtCurrent={handleAddCameraKfAtCurrent}
                  onUpdateCameraKf={handleUpdateCameraKf}
                  onDeleteCameraKf={handleDeleteCameraKf}
                  onSelectCameraKf={(kfId, t) => {
                    setSelectedCameraKfId(kfId);
                    handleSeek(t);
                  }}
                  onFocusCameraOnSelected={handleFocusCameraOnSelected}
                  onResetCameraOverview={handleResetCameraOverview}
                />
              </aside>
            </>
          )}
        </div>

        {showTimeline && dock === 'bottom' && (
          <div className="shrink-0">
            <div
              onPointerDown={(e) => {
                e.preventDefault();
                setActiveResize({
                  axis: 'timeline-bottom',
                  startPos: e.clientY,
                  origSize: timelineHeight,
                });
              }}
              onDoubleClick={() => setTimelineHeight(152)}
              title="Drag to stretch timeline height (double-click to reset)"
              className="group relative h-1.5 cursor-row-resize border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] transition hover:bg-[var(--accent)]/35"
            >
              <div className="mx-auto mt-0.5 h-0.5 w-10 rounded-full bg-[var(--border-strong)] opacity-40 transition group-hover:bg-[var(--accent)] group-hover:opacity-100" />
            </div>
            {timelineElement}
          </div>
        )}
      </main>

      {/* Multi-Format Export Studio Modal */}
      <BoardExportModal
        open={exportModalOpen}
        project={project}
        currentTime={currentTime}
        onClose={() => setExportModalOpen(false)}
        onExportSuccess={flashToast}
      />

      {toast && (
        <div className="fixed right-5 bottom-5 z-50 rounded-xl bg-[var(--text-primary)] px-4 py-2 text-xs font-bold text-[var(--bg-surface)] shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
}
