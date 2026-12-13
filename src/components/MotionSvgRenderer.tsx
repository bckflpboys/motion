'use client';

import React, { useId, useMemo, useState } from 'react';
import { AnimationConfig, ParsedSvgDoc } from '@/types/motion';
import { computeLocalStrokeWidth, EASING_MAP, sortPathsForOrder } from '@/lib/presets';

export interface MotionSvgRendererProps {
  doc: ParsedSvgDoc;
  config: AnimationConfig;
  replayKey?: number;
  playing?: boolean;
  scrubProgress?: number | null;
  /** Interactive path-picking mode (toggle include/exclude) */
  pickMode?: boolean;
  /** Interactive draw-order painter mode (click paths 1, 2, 3...) */
  orderMode?: boolean;
  /** Display numbered sequence badges at path centroids */
  showOrderBadges?: boolean;
  showExcluded?: boolean;
  hoveredPathId?: string | null;
  hoveredClusterId?: string | null;
  onPathClick?: (pathId: string) => void;
  onPathHover?: (pathId: string | null) => void;
  overrideColor?: string;
  disableGlow?: boolean;
  disablePenTip?: boolean;
  size?: number | string;
  className?: string;
  interactiveTrigger?: 'mount' | 'hover' | 'click' | 'active';
}

export default function MotionSvgRenderer({
  doc,
  config,
  replayKey = 0,
  playing = true,
  scrubProgress = null,
  pickMode = false,
  orderMode = false,
  showOrderBadges = false,
  showExcluded = false,
  hoveredPathId = null,
  hoveredClusterId = null,
  onPathClick,
  onPathHover,
  overrideColor,
  disableGlow = false,
  disablePenTip = false,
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

  const accentSolid =
    overrideColor || (config.useGradient ? config.gradientFrom : config.strokeColor);

  const isScrubbing = scrubProgress !== null && scrubProgress !== undefined;
  const isInteractiveEdit = pickMode || orderMode;

  const styleCss = useMemo(() => {
    if (isScrubbing) return '';
    const rules: string[] = [];
    for (const p of doc.paths) {
      if (!p.included) continue;
      const safeLen = Math.max(10, Math.ceil(p.length));
      const baseOffset =
        config.dashMode === 'segments'
          ? Math.max(20, Math.round(safeLen / Math.max(1.5, config.segmentCount * 1.4))) * 2
          : safeLen;
      const startOffset = config.reverse ? -baseOffset : baseOffset;

      rules.push(
        `@keyframes ${uid}-d-${p.index} { from { stroke-dashoffset: ${startOffset}; } to { stroke-dashoffset: 0; } }`
      );
    }
    if (config.fillReveal) {
      rules.push(`@keyframes ${uid}-fill { from { fill-opacity: 0; } to { fill-opacity: 0.92; } }`);
    }
    if (config.penTip !== 'none') {
      rules.push(
        `@keyframes ${uid}-tip-vis { 0% { opacity: 0; } 4% { opacity: 1; } 94% { opacity: 1; } 100% { opacity: 0; } }`
      );
    }
    return rules.join('\n');
  }, [
    doc.paths,
    config.dashMode,
    config.segmentCount,
    config.fillReveal,
    config.reverse,
    config.penTip,
    uid,
    isScrubbing,
  ]);

  const effectiveKey = `${replayKey}-${localReplay}-${config.presetId}-${config.dashMode}-${config.playback}-${config.drawOrder}-${config.reverse}-${config.penTip}`;

  const handleInteraction = (type: 'hover' | 'click') => {
    if (isInteractiveEdit) return;
    if (interactiveTrigger === type) {
      setLocalReplay((c) => c + 1);
    }
  };

  // Show live pen-tip followers on up to 16 major paths to keep DOM silky-smooth
  const showPenTip =
    !disablePenTip &&
    !isScrubbing &&
    !isInteractiveEdit &&
    playing &&
    config.penTip !== 'none' &&
    config.dashMode === 'exact';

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
              floodColor={accentSolid}
              floodOpacity="0.55"
            />
          </filter>
        )}
      </defs>

      {/* Architectural Ghost Blueprint Underlay */}
      {config.ghostGuide && !isInteractiveEdit && (
        <g opacity={config.ghostOpacity}>
          {doc.paths.map((p) => {
            if (!p.included) return null;
            const sw = computeLocalStrokeWidth(config.strokeWidth, vbSize, p.transform);
            return (
              <path
                key={`ghost-${p.id}`}
                d={p.d}
                transform={p.transform}
                fill="none"
                stroke={accentSolid}
                strokeWidth={sw * 0.72}
                strokeLinecap={config.lineCap}
                strokeLinejoin={config.lineJoin}
                strokeMiterlimit={4}
              />
            );
          })}
        </g>
      )}

      {/* Main Animated Stroke Layer */}
      <g filter={!disableGlow && config.glowIntensity > 0 ? `url(#${uid}-glow)` : undefined}>
        {doc.paths.map((p) => {
          const isHighlighted =
            hoveredPathId === p.id ||
            (hoveredClusterId !== null && p.clusterId === hoveredClusterId);

          if (!p.included && !showExcluded && !isHighlighted) {
            return null;
          }

          const sw = computeLocalStrokeWidth(config.strokeWidth, vbSize, p.transform);
          const safeLen = Math.max(10, Math.ceil(p.length));

          if (!p.included) {
            return (
              <path
                key={p.id}
                d={p.d}
                transform={p.transform}
                fill="none"
                stroke={isHighlighted ? '#E8491D' : 'rgba(138,134,124,0.32)'}
                strokeWidth={isHighlighted ? sw * 1.45 : sw * 0.75}
                strokeDasharray={`${Math.max(4, sw * 1.6)} ${Math.max(4, sw * 1.6)}`}
                strokeLinecap="round"
                style={{
                  cursor: pickMode ? 'pointer' : undefined,
                  transition: 'stroke 150ms ease, stroke-width 150ms ease',
                }}
                onMouseEnter={isInteractiveEdit || onPathHover ? () => onPathHover?.(p.id) : undefined}
                onMouseLeave={isInteractiveEdit || onPathHover ? () => onPathHover?.(null) : undefined}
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
          const baseOffset = config.dashMode === 'segments' ? seg * 2 : safeLen;
          const startOffset = config.reverse ? -baseOffset : baseOffset;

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

          const shouldAttachTip = showPenTip && rank < 16;
          const tipRadius = Math.max(sw * 1.4, 2.2);

          return (
            <React.Fragment key={p.id}>
              <path
                d={p.d}
                transform={p.transform}
                fill={config.fillReveal ? overrideColor || config.fillColor : 'none'}
                fillOpacity={fillOpacity}
                stroke={isHighlighted ? '#0F62FE' : strokeRef}
                strokeWidth={isHighlighted ? sw * 1.5 : sw}
                strokeLinecap={config.lineCap}
                strokeLinejoin={config.lineJoin}
                strokeMiterlimit={4}
                style={{
                  strokeDasharray: dasharray,
                  strokeDashoffset,
                  animation:
                    animationValue === 'none'
                      ? 'none'
                      : playing
                        ? animationValue
                        : `${animationValue} paused`,
                  cursor: isInteractiveEdit ? 'pointer' : undefined,
                  opacity: (hoveredPathId || hoveredClusterId) && !isHighlighted ? 0.28 : 1,
                  transition: 'opacity 140ms ease, stroke 140ms ease',
                }}
                onMouseEnter={isInteractiveEdit || onPathHover ? () => onPathHover?.(p.id) : undefined}
                onMouseLeave={isInteractiveEdit || onPathHover ? () => onPathHover?.(null) : undefined}
                onClick={
                  isInteractiveEdit
                    ? (e) => {
                        e.stopPropagation();
                        onPathClick?.(p.id);
                      }
                    : undefined
                }
              />

              {/* Live Pen-Tip / Spark / CAD Crosshair Follower */}
              {shouldAttachTip && (
                <g transform={p.transform}>
                  <g
                    style={{
                      opacity: 0,
                      animation: `${uid}-tip-vis ${config.duration}s linear ${delayMs}ms ${
                        config.playback === 'once' ? 'forwards' : 'infinite'
                      }`,
                    }}
                  >
                    {config.penTip === 'dot' && (
                      <circle r={tipRadius} fill={accentSolid} />
                    )}
                    {config.penTip === 'spark' && (
                      <>
                        <circle r={tipRadius * 2.2} fill={accentSolid} opacity="0.28" />
                        <circle r={tipRadius * 1.15} fill="#FFFFFF" />
                      </>
                    )}
                    {config.penTip === 'crosshair' && (
                      <g stroke={accentSolid} strokeWidth={Math.max(sw * 0.7, 1)}>
                        <line x1={-tipRadius * 2.4} y1="0" x2={tipRadius * 2.4} y2="0" />
                        <line x1="0" y1={-tipRadius * 2.4} x2="0" y2={tipRadius * 2.4} />
                        <circle r={tipRadius * 0.9} fill="none" />
                      </g>
                    )}
                    <animateMotion
                      dur={`${config.duration}s`}
                      begin={`${(delayMs / 1000).toFixed(3)}s`}
                      repeatCount={config.playback === 'once' ? '1' : 'indefinite'}
                      keyPoints={config.reverse ? '1;0' : '0;1'}
                      keyTimes="0;1"
                      calcMode="linear"
                      path={p.d}
                    />
                  </g>
                </g>
              )}
            </React.Fragment>
          );
        })}
      </g>

      {/* Sequence Order Badges on Canvas (for Click-to-Order Painter!) */}
      {(showOrderBadges || orderMode) && (
        <g pointerEvents="none">
          {doc.paths
            .filter((p) => p.included)
            .slice(0, 32)
            .map((p) => {
              const rank = (orderInfo.rankMap.get(p.id) ?? 0) + 1;
              const isCustomSet = p.customOrder !== undefined;
              const badgeR = Math.max(7, vbSize * 0.024);
              return (
                <g
                  key={`badge-${p.id}`}
                  transform={`translate(${p.centroid.x}, ${p.centroid.y})`}
                >
                  <circle
                    r={badgeR}
                    fill={isCustomSet ? '#E8491D' : '#141412'}
                    stroke="#FFFFFF"
                    strokeWidth={badgeR * 0.18}
                  />
                  <text
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill="#FFFFFF"
                    fontSize={badgeR * 1.05}
                    fontFamily="monospace"
                    fontWeight="700"
                  >
                    {rank}
                  </text>
                </g>
              );
            })}
        </g>
      )}
    </svg>
  );
}
