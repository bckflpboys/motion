'use client';

import React, { useId, useMemo, useState } from 'react';
import { AnimationConfig, ParsedSvgDoc } from '@/types/motion';
import { computeLocalStrokeWidth, EASING_MAP, sortPathsForOrder } from '@/lib/presets';

export interface MotionSvgRendererProps {
  doc: ParsedSvgDoc;
  config: AnimationConfig;
  /** Increment to force replay from 0 */
  replayKey?: number;
  /** Whether animation is actively running (for pause/play or active trigger) */
  playing?: boolean;
  /** Manual scrub progress 0..1 (overrides CSS animation while scrubbing) */
  scrubProgress?: number | null;
  /** Interactive path-picking mode on canvas */
  pickMode?: boolean;
  /** Show excluded paths as faint dashed ghosts */
  showExcluded?: boolean;
  /** Highlight a specific path ID (e.g. from sidebar hover) */
  hoveredPathId?: string | null;
  /** Highlight all paths in a cluster ID */
  hoveredClusterId?: string | null;
  onPathClick?: (pathId: string) => void;
  onPathHover?: (pathId: string | null) => void;
  /** Override stroke color (useful for buttons / light backdrops) */
  overrideColor?: string;
  /** Disable glow filter for tiny thumbnails if desired */
  disableGlow?: boolean;
  size?: number | string;
  className?: string;
  /** Optional trigger override for interactive preview */
  interactiveTrigger?: 'mount' | 'hover' | 'click' | 'active';
}

export default function MotionSvgRenderer({
  doc,
  config,
  replayKey = 0,
  playing = true,
  scrubProgress = null,
  pickMode = false,
  showExcluded = false,
  hoveredPathId = null,
  hoveredClusterId = null,
  onPathClick,
  onPathHover,
  overrideColor,
  disableGlow = false,
  size = '100%',
  className = '',
  interactiveTrigger,
}: MotionSvgRendererProps) {
  const rawId = useId();
  const uid = useMemo(() => `tm${rawId.replace(/[^a-zA-Z0-9]/g, '')}`, [rawId]);
  const [localReplay, setLocalReplay] = useState(0);

  const vb = doc.viewBox;
  const vbSize = Math.max(vb.width, vb.height);
  const center = useMemo(
    () => ({ x: vb.x + vb.width / 2, y: vb.y + vb.height / 2 }),
    [vb.x, vb.y, vb.width, vb.height]
  );

  // Build ordered rank map for included paths
  const orderInfo = useMemo(() => {
    const active = sortPathsForOrder(
      doc.paths.filter((p) => p.included),
      config.drawOrder,
      center
    );
    const rankMap = new Map<string, number>();
    const clusterOrder: string[] = [];
    active.forEach((p, idx) => {
      rankMap.set(p.id, idx);
      if (!clusterOrder.includes(p.clusterId)) clusterOrder.push(p.clusterId);
    });
    return { rankMap, clusterOrder, count: active.length };
  }, [doc.paths, config.drawOrder, center]);

  const easingCss = EASING_MAP[config.easingPreset]?.css || 'ease-in-out';
  const playbackSuffix =
    config.playback === 'loop'
      ? 'infinite'
      : config.playback === 'pingpong'
        ? 'infinite alternate'
        : 'forwards';

  const strokeRef = overrideColor
    ? overrideColor
    : config.useGradient
      ? `url(#${uid}-grad)`
      : config.strokeColor;

  const isScrubbing = scrubProgress !== null && scrubProgress !== undefined;

  // Build scoped CSS keyframes for every included path
  const styleCss = useMemo(() => {
    if (isScrubbing) return '';
    const rules: string[] = [];
    for (const p of doc.paths) {
      if (!p.included) continue;
      const safeLen = Math.max(10, Math.ceil(p.length));
      const startOffset =
        config.dashMode === 'segments'
          ? Math.max(20, Math.round(safeLen / Math.max(1.5, config.segmentCount * 1.4))) * 2
          : safeLen;

      rules.push(
        `@keyframes ${uid}-d-${p.index} { from { stroke-dashoffset: ${startOffset}; } to { stroke-dashoffset: 0; } }`
      );
    }
    if (config.fillReveal) {
      rules.push(`@keyframes ${uid}-fill { from { fill-opacity: 0; } to { fill-opacity: 0.92; } }`);
    }
    return rules.join('\n');
  }, [doc.paths, config.dashMode, config.segmentCount, config.fillReveal, uid, isScrubbing]);

  const effectiveKey = `${replayKey}-${localReplay}-${config.presetId}-${config.dashMode}-${config.playback}-${config.drawOrder}`;

  const handleInteraction = (type: 'hover' | 'click') => {
    if (pickMode) return;
    if (interactiveTrigger === type) {
      setLocalReplay((c) => c + 1);
    }
  };

  return (
    <svg
      key={isScrubbing ? 'scrub' : effectiveKey}
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`${vb.x} ${vb.y} ${vb.width} ${vb.height}`}
      width={size}
      height={size}
      className={className}
      style={{ overflow: 'visible' }}
      onMouseEnter={() => handleInteraction('hover')}
      onClick={() => handleInteraction('click')}
    >
      {styleCss && <style>{styleCss}</style>}
      <defs>
        {config.useGradient && !overrideColor && (
          <linearGradient id={`${uid}-grad`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={config.gradientFrom} />
            <stop offset="100%" stopColor={config.gradientTo} />
          </linearGradient>
        )}
        {!disableGlow && config.glowIntensity > 0 && (
          <filter id={`${uid}-glow`} x="-35%" y="-35%" width="170%" height="170%">
            <feDropShadow
              dx="0"
              dy="0"
              stdDeviation={(config.glowIntensity * 0.42).toFixed(1)}
              floodColor={overrideColor || (config.useGradient ? config.gradientFrom : config.strokeColor)}
              floodOpacity="0.65"
            />
          </filter>
        )}
      </defs>

      <g filter={!disableGlow && config.glowIntensity > 0 ? `url(#${uid}-glow)` : undefined}>
        {doc.paths.map((p) => {
          const isHighlighted =
            hoveredPathId === p.id || (hoveredClusterId !== null && p.clusterId === hoveredClusterId);

          if (!p.included && !showExcluded && !isHighlighted) {
            return null;
          }

          const sw = computeLocalStrokeWidth(config.strokeWidth, vbSize, p.transform);
          const safeLen = Math.max(10, Math.ceil(p.length));

          // Ghost rendering for excluded paths when inspecting or picking
          if (!p.included) {
            return (
              <path
                key={p.id}
                d={p.d}
                transform={p.transform}
                fill="none"
                stroke={isHighlighted ? '#F59E0B' : 'rgba(255,255,255,0.22)'}
                strokeWidth={isHighlighted ? sw * 1.45 : sw * 0.75}
                strokeDasharray={`${Math.max(4, sw * 1.6)} ${Math.max(4, sw * 1.6)}`}
                strokeLinecap="round"
                style={{
                  cursor: pickMode ? 'pointer' : undefined,
                  transition: 'stroke 150ms ease, stroke-width 150ms ease',
                }}
                onMouseEnter={pickMode || onPathHover ? () => onPathHover?.(p.id) : undefined}
                onMouseLeave={pickMode || onPathHover ? () => onPathHover?.(null) : undefined}
                onClick={
                  pickMode
                    ? (e) => {
                        e.stopPropagation();
                        onPathClick?.(p.id);
                      }
                    : undefined
                }
              />
            );
          }

          const rank = orderInfo.rankMap.get(p.id) ?? 0;
          const clusterIdx = Math.max(0, orderInfo.clusterOrder.indexOf(p.clusterId));
          const delayMs =
            config.staggerMode === 'none'
              ? 0
              : config.staggerMode === 'cluster'
                ? clusterIdx * config.stagger
                : rank * config.stagger;

          const seg = Math.max(
            20,
            Math.round(safeLen / Math.max(1.5, config.segmentCount * 1.4))
          );
          const dasharray =
            config.dashMode === 'segments' ? `${seg} ${Math.round(seg * 0.55)}` : `${safeLen}`;
          const startOffset = config.dashMode === 'segments' ? seg * 2 : safeLen;

          let strokeDashoffset: number = startOffset;
          let fillOpacity = 0;
          let animationValue = 'none';

          if (isScrubbing) {
            const totalDurationMs =
              config.duration * 1000 +
              (config.staggerMode === 'none'
                ? 0
                : config.stagger *
                  Math.max(
                    0,
                    (config.staggerMode === 'cluster'
                      ? orderInfo.clusterOrder.length
                      : orderInfo.count) - 1
                  ));
            const currentMs = (scrubProgress ?? 0) * Math.max(1, totalDurationMs);
            const localProgress = Math.max(
              0,
              Math.min(1, (currentMs - delayMs) / Math.max(1, config.duration * 1000))
            );
            strokeDashoffset = startOffset * (1 - localProgress);
            fillOpacity =
              config.fillReveal && localProgress > 0.65
                ? Math.min(0.92, ((localProgress - 0.65) / 0.35) * 0.92)
                : 0;
          } else {
            const fillAnim = config.fillReveal
              ? `, ${uid}-fill ${Math.max(0.35, config.duration * 0.45).toFixed(2)}s ease-out ${(delayMs / 1000 + config.duration * 0.65).toFixed(2)}s forwards`
              : '';
            animationValue = `${uid}-d-${p.index} ${config.duration}s ${easingCss} ${delayMs}ms ${playbackSuffix}${fillAnim}`;
          }

          return (
            <path
              key={p.id}
              d={p.d}
              transform={p.transform}
              fill={config.fillReveal ? overrideColor || config.fillColor : 'none'}
              fillOpacity={fillOpacity}
              stroke={isHighlighted ? '#22D3EE' : strokeRef}
              strokeWidth={isHighlighted ? sw * 1.45 : sw}
              strokeLinecap={config.lineCap}
              strokeLinejoin={config.lineJoin}
              strokeMiterlimit={4}
              style={{
                strokeDasharray: dasharray,
                strokeDashoffset,
                animation: animationValue,
                animationPlayState: playing ? 'running' : 'paused',
                cursor: pickMode ? 'pointer' : undefined,
                opacity:
                  (hoveredPathId || hoveredClusterId) && !isHighlighted ? 0.3 : 1,
                transition: 'opacity 140ms ease, stroke 140ms ease',
              }}
              onMouseEnter={pickMode || onPathHover ? () => onPathHover?.(p.id) : undefined}
              onMouseLeave={pickMode || onPathHover ? () => onPathHover?.(null) : undefined}
              onClick={
                pickMode
                  ? (e) => {
                      e.stopPropagation();
                      onPathClick?.(p.id);
                    }
                  : undefined
              }
            />
          );
        })}
      </g>
    </svg>
  );
}

