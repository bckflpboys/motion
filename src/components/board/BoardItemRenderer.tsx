'use client';

import React, { useEffect, useRef } from 'react';
import { BoardItem } from '@/types/board';
import { EvaluatedItemState, getPathProgress } from '@/lib/boardEngine';

export function BoardSvgItemPaths({
  item,
  drawProgress,
  idPrefix = 'b',
}: {
  item: BoardItem;
  drawProgress: number;
  idPrefix?: string;
}) {
  const pathRefs = useRef<(SVGPathElement | null)[]>([]);
  const tipOuterRef = useRef<SVGGElement | null>(null);
  const tipInnerRef = useRef<SVGGElement | null>(null);

  const vb = item.viewBox;
  const fitScale = Math.min(
    item.width / Math.max(1, vb.width),
    item.height / Math.max(1, vb.height)
  );
  const offsetX = -(vb.width * fitScale) / 2 - vb.x * fitScale;
  const offsetY = -(vb.height * fitScale) / 2 - vb.y * fitScale;

  useEffect(() => {
    const outer = tipOuterRef.current;
    const inner = tipInnerRef.current;
    if (!outer || !inner) return;

    if (item.penTip === 'none' || drawProgress <= 0.01 || drawProgress >= 0.995) {
      outer.style.display = 'none';
      return;
    }

    for (let i = item.paths.length - 1; i >= 0; i--) {
      const pProg = getPathProgress(i, item.paths.length, drawProgress, item.sequential);
      if (pProg > 0.01 && pProg < 0.995) {
        const el = pathRefs.current[i];
        if (el) {
          try {
            const len = el.getTotalLength();
            const pt = el.getPointAtLength(len * pProg);
            const t = item.paths[i].transform;
            if (t) outer.setAttribute('transform', t);
            else outer.removeAttribute('transform');
            inner.setAttribute('transform', `translate(${pt.x}, ${pt.y})`);
            outer.style.display = '';
            return;
          } catch {
            // ignore
          }
        }
        break;
      }
    }
    outer.style.display = 'none';
  }, [drawProgress, item.paths, item.penTip, item.sequential]);

  const baseSw = item.strokeWidth / Math.max(0.25, fitScale);

  return (
    <g transform={`translate(${offsetX}, ${offsetY}) scale(${fitScale})`}>
      {item.paths.map((p, idx) => {
        const pProg = getPathProgress(idx, item.paths.length, drawProgress, item.sequential);
        const safeLen = Math.max(10, p.length);
        const scaleMatch = p.transform?.match(/scale\(\s*([+-]?[\d.]+)/i);
        const tScale = scaleMatch ? Math.max(0.001, Math.abs(parseFloat(scaleMatch[1]))) : 1;
        const localSw = baseSw / tScale;

        const seg = Math.max(16, safeLen / 4.2);
        const dashArray =
          item.entranceStyle === 'dash-chase' ? `${seg} ${seg * 0.55}` : `${safeLen}`;
        const dashOffset =
          item.entranceStyle === 'dash-chase'
            ? seg * 2 * (1 - pProg)
            : safeLen * (1 - pProg);

        const fillOpacity =
          item.entranceStyle === 'draw-fill' && pProg > 0.65
            ? Math.min(0.9, ((pProg - 0.65) / 0.35) * 0.9)
            : 0;

        return (
          <React.Fragment key={`${idPrefix}-${idx}`}>
            {item.ghostGuide && (
              <path
                d={p.d}
                transform={p.transform}
                fill="none"
                stroke={item.strokeColor}
                strokeOpacity={0.16}
                strokeWidth={localSw * 0.7}
                strokeLinecap="round"
                strokeLinejoin={item.lineJoin}
              />
            )}
            <path
              ref={(node) => {
                pathRefs.current[idx] = node;
              }}
              d={p.d}
              transform={p.transform}
              fill={item.entranceStyle === 'draw-fill' ? item.fillColor : 'none'}
              fillOpacity={fillOpacity}
              stroke={item.strokeColor}
              strokeWidth={localSw}
              strokeLinecap="round"
              strokeLinejoin={item.lineJoin}
              strokeMiterlimit={4}
              strokeDasharray={dashArray}
              strokeDashoffset={dashOffset}
              opacity={pProg > 0.002 ? 1 : 0}
            />
          </React.Fragment>
        );
      })}

      {item.penTip !== 'none' && (
        <g ref={tipOuterRef} style={{ display: 'none' }} pointerEvents="none">
          <g ref={tipInnerRef}>
            {item.penTip === 'stylus' ? (
              <g>
                <path
                  d={`M0 0 L${baseSw * 4.5} ${-baseSw * 2.2} L${baseSw * 2.6} ${-baseSw * 4.5} Z`}
                  fill="#E8491D"
                  stroke="#141412"
                  strokeWidth={baseSw * 0.45}
                />
                <circle r={baseSw * 0.75} fill="#141412" />
              </g>
            ) : item.penTip === 'spark' ? (
              <>
                <circle r={baseSw * 2.6} fill={item.strokeColor} opacity="0.28" />
                <circle r={baseSw * 1.2} fill="#FFFFFF" />
              </>
            ) : item.penTip === 'crosshair' ? (
              <g stroke={item.strokeColor} strokeWidth={baseSw * 0.7}>
                <line x1={-baseSw * 3} y1="0" x2={baseSw * 3} y2="0" />
                <line x1="0" y1={-baseSw * 3} x2="0" y2={baseSw * 3} />
                <circle r={baseSw} fill="none" />
              </g>
            ) : (
              <circle r={baseSw * 1.5} fill={item.strokeColor} />
            )}
          </g>
        </g>
      )}
    </g>
  );
}

/** Render the inner visual content of any BoardItem (Image, Multi-line Text, or Vector SVG) */
export function BoardItemVisual({
  item,
  state,
  forceFull = false,
  hideText = false,
  clipPrefix = 'clip',
}: {
  item: BoardItem;
  state: EvaluatedItemState;
  forceFull?: boolean;
  hideText?: boolean;
  clipPrefix?: string;
}) {
  const prog = forceFull ? 1 : state.drawProgress;

  if (item.kind === 'image' && item.imageUrl) {
    const clipId = `${clipPrefix}-${item.id}`;
    return (
      <g>
        <defs>
          <clipPath id={clipId}>
            <rect
              x={-item.width / 2}
              y={-item.height / 2}
              width={
                !forceFull && item.entranceStyle === 'wipe-right'
                  ? item.width * prog
                  : item.width
              }
              height={item.height}
              rx={item.borderRadius ?? 0}
              ry={item.borderRadius ?? 0}
            />
          </clipPath>
        </defs>
        <image
          href={item.imageUrl}
          x={-item.width / 2}
          y={-item.height / 2}
          width={item.width}
          height={item.height}
          preserveAspectRatio="none"
          clipPath={`url(#${clipId})`}
        />
        {item.sketchFrame && (
          <rect
            x={-item.width / 2}
            y={-item.height / 2}
            width={item.width}
            height={item.height}
            rx={item.borderRadius ?? 0}
            fill="none"
            stroke={item.strokeColor}
            strokeWidth={Math.max(2, item.strokeWidth)}
          />
        )}
      </g>
    );
  }

  if (item.kind === 'text') {
    if (hideText) return null;
    const rawText = forceFull
      ? item.text || ''
      : item.entranceStyle === 'typewriter'
        ? (item.text || '').slice(0, Math.ceil((item.text || '').length * prog))
        : item.text || '';
    const lines = rawText.split('\n');
    const fSize = item.fontSize || 52;
    const lineH = fSize * 1.18;
    const startY = -((lines.length - 1) * lineH) / 2;
    const tx =
      item.textAlign === 'left'
        ? -item.width / 2 + 8
        : item.textAlign === 'right'
          ? item.width / 2 - 8
          : 0;
    const anchor =
      item.textAlign === 'left' ? 'start' : item.textAlign === 'right' ? 'end' : 'middle';

    return (
      <text
        x={tx}
        textAnchor={anchor}
        dominantBaseline="central"
        fill={item.strokeColor}
        fontSize={fSize}
        fontWeight="700"
        style={{
          fontFamily:
            item.fontFamily === 'hand'
              ? 'var(--font-hand), cursive'
              : item.fontFamily === 'mono'
                ? 'var(--font-mono), monospace'
                : 'var(--font-sans), sans-serif',
        }}
      >
        {lines.map((line, lIdx) => (
          <tspan key={lIdx} x={tx} y={startY + lIdx * lineH}>
            {line || ' '}
          </tspan>
        ))}
      </text>
    );
  }

  return <BoardSvgItemPaths item={item} drawProgress={prog} idPrefix={clipPrefix} />;
}

