'use client';

import React, { useEffect, useRef } from 'react';
import { BoardItem } from '@/types/board';
import { EvaluatedItemState, getPathProgress } from '@/lib/boardEngine';
import { computeDocumentVisualFrame } from '@/lib/documentEngine';
import { evaluateVideoStopState, formatVideoTime } from '@/lib/videoBoardEngine';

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

function BoardVideoVisual({
  item,
  currentTime,
  drawProgress,
  forceFull,
  clipPrefix,
  isBoardPlaying = false,
  muteAudio = false,
}: {
  item: BoardItem;
  currentTime: number;
  drawProgress: number;
  forceFull: boolean;
  clipPrefix: string;
  isBoardPlaying?: boolean;
  muteAudio?: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const video = item.videoData!;
  const localTime = Math.max(0, currentTime - item.startTime);
  const evalVid = evaluateVideoStopState(video, localTime);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;

    el.muted = muteAudio || video.muted || !evalVid.isPlayingClip;
    el.volume = Math.max(0, Math.min(1, video.volume ?? 0.9));

    const target = evalVid.sourceTime;
    const diff = Math.abs(el.currentTime - target);

    if (isBoardPlaying && evalVid.isPlayingClip) {
      el.playbackRate = Math.max(0.25, Math.min(4, evalVid.playbackRate || 1));
      if (diff > 0.32 && !el.seeking) {
        try {
          el.currentTime = target;
        } catch {
          // ignore before metadata
        }
      }
      if (el.paused) {
        el.play().catch(() => {});
      }
    } else {
      if (!el.paused) el.pause();
      // Smooth scrub during seek or paused scrubbing without thrashing decoder
      const threshold = evalVid.mode === 'seek' ? 0.07 : 0.04;
      if ((diff > threshold && !el.seeking) || diff > 0.7) {
        try {
          el.currentTime = target;
        } catch {
          // ignore before metadata
        }
      }
    }
  }, [
    evalVid.sourceTime,
    evalVid.isPlayingClip,
    evalVid.playbackRate,
    evalVid.mode,
    isBoardPlaying,
    muteAudio,
    video.muted,
    video.volume,
  ]);

  const clipId = `${clipPrefix}-vid-${item.id}`;
  const shadowId = `${clipPrefix}-vid-sh-${item.id}`;
  const radius = item.borderRadius ?? 12;
  const clipW =
    !forceFull && item.entranceStyle === 'wipe-right' ? item.width * drawProgress : item.width;
  const hw = item.width / 2;
  const hh = item.height / 2;

  const progressRatio = Math.max(
    0,
    Math.min(1, evalVid.sourceTime / Math.max(0.1, video.videoDuration || 1))
  );
  const isSeeking = evalVid.mode === 'seek';
  const seekForward = evalVid.seekRate >= 0;
  const seekMult = Math.max(1, Math.abs(evalVid.seekRate));
  const hudText = isSeeking
    ? seekForward
      ? `FF ${seekMult.toFixed(1)}× »`
      : `« REW ${seekMult.toFixed(1)}×`
    : formatVideoTime(evalVid.sourceTime);

  return (
    <g transform={evalVid.effectScale !== 1 ? `scale(${evalVid.effectScale.toFixed(4)})` : undefined}>
      <defs>
        <clipPath id={clipId}>
          <rect x={-hw} y={-hh} width={clipW} height={item.height} rx={radius} ry={radius} />
        </clipPath>
        {video.frameShadow && (
          <filter id={shadowId} x="-12%" y="-12%" width="124%" height="128%">
            <feDropShadow dx="0" dy="8" stdDeviation="8" floodColor="#000000" floodOpacity="0.22" />
          </filter>
        )}
      </defs>

      {video.frameShadow && (
        <rect
          x={-hw}
          y={-hh}
          width={item.width}
          height={item.height}
          rx={radius}
          fill="#111214"
          filter={`url(#${shadowId})`}
        />
      )}

      <g clipPath={`url(#${clipId})`}>
        <foreignObject x={-hw} y={-hh} width={item.width} height={item.height}>
          <video
            ref={videoRef}
            src={video.videoUrl}
            poster={video.posterUrl}
            playsInline
            preload="auto"
            muted={muteAudio || video.muted}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              display: 'block',
              pointerEvents: 'none',
              backgroundColor: '#0E0F11',
            }}
          />
        </foreignObject>

        {/* Optional brief flash overlay during Flash Seek / Whip FF */}
        {evalVid.flashOpacity > 0.01 && (
          <rect
            x={-hw}
            y={-hh}
            width={item.width}
            height={item.height}
            fill="#FFFFFF"
            opacity={evalVid.flashOpacity}
            pointerEvents="none"
          />
        )}

        {/* Sleek bottom video scrub progress bar */}
        {video.showTimeHud && (
          <g pointerEvents="none">
            <rect
              x={-hw}
              y={hh - 4}
              width={item.width}
              height={4}
              fill="rgba(0,0,0,0.45)"
            />
            <rect
              x={-hw}
              y={hh - 4}
              width={item.width * progressRatio}
              height={4}
              fill={isSeeking ? '#E8491D' : '#FFFFFF'}
            />
          </g>
        )}
      </g>

      {item.sketchFrame && (
        <rect
          x={-hw}
          y={-hh}
          width={item.width}
          height={item.height}
          rx={radius}
          fill="none"
          stroke={item.strokeColor}
          strokeWidth={Math.max(2, item.strokeWidth)}
          pointerEvents="none"
        />
      )}

      {/* Timecode / FF>> / <<REW HUD Pill */}
      {video.showTimeHud && (
        <g transform={`translate(${hw - 50}, ${hh - 22})`} pointerEvents="none">
          <rect
            x={-44}
            y={-11}
            width={88}
            height={22}
            rx={11}
            fill={isSeeking ? '#E8491D' : 'rgba(18,18,20,0.8)'}
          />
          <text
            x={0}
            y={1}
            textAnchor="middle"
            dominantBaseline="central"
            fill="#FFFFFF"
            fontSize={10}
            fontWeight="700"
            fontFamily="monospace"
          >
            {hudText}
          </text>
        </g>
      )}
    </g>
  );
}

/** Render the inner visual content of any BoardItem (Video, Document, Image, Multi-line Text, or Vector SVG) */
export function BoardItemVisual({
  item,
  state,
  currentTime = 0,
  isBoardPlaying = false,
  muteAudio = false,
  forceFull = false,
  hideText = false,
  clipPrefix = 'clip',
}: {
  item: BoardItem;
  state: EvaluatedItemState;
  currentTime?: number;
  isBoardPlaying?: boolean;
  muteAudio?: boolean;
  forceFull?: boolean;
  hideText?: boolean;
  clipPrefix?: string;
}) {
  const prog = forceFull ? 1 : state.drawProgress;

  if (item.kind === 'video' && item.videoData) {
    return (
      <BoardVideoVisual
        item={item}
        currentTime={currentTime}
        drawProgress={prog}
        forceFull={forceFull}
        clipPrefix={clipPrefix}
        isBoardPlaying={isBoardPlaying}
        muteAudio={muteAudio}
      />
    );
  }

  if (item.kind === 'document' && item.documentData) {
    const doc = item.documentData;
    const localTime = Math.max(0, currentTime - item.startTime);
    const frame = computeDocumentVisualFrame(doc, localTime, item.width, item.height, prog);
    const clipId = `${clipPrefix}-doc-${item.id}`;
    const shadowId = `${clipPrefix}-doc-sh-${item.id}`;

    const content = (
      <g>
        {/* Detective red yarn threads connecting pinned pages */}
        {frame.yarnLines.map((yarn, idx) => {
          const ex = yarn.x1 + (yarn.x2 - yarn.x1) * yarn.progress;
          const ey = yarn.y1 + (yarn.y2 - yarn.y1) * yarn.progress;
          return (
            <line
              key={`yarn-${idx}`}
              x1={yarn.x1}
              y1={yarn.y1}
              x2={ex}
              y2={ey}
              stroke="#E8491D"
              strokeWidth={3}
              strokeLinecap="round"
            />
          );
        })}

        {/* Animated document pages */}
        {frame.cards.map((card) => {
          const hw = card.width / 2;
          const hh = card.height / 2;
          const transforms = [
            `translate(${card.x.toFixed(2)}, ${card.y.toFixed(2)})`,
            card.rotation ? `rotate(${card.rotation.toFixed(2)})` : '',
            card.skewY ? `skewY(${card.skewY.toFixed(2)})` : '',
            `scale(${card.scaleX.toFixed(4)}, ${card.scaleY.toFixed(4)})`,
          ]
            .filter(Boolean)
            .join(' ');

          return (
            <g key={card.key} transform={transforms} opacity={card.opacity}>
              <rect
                x={-hw}
                y={-hh}
                width={card.width}
                height={card.height}
                rx={4}
                fill="#FFFFFF"
                filter={doc.paperShadow ? `url(#${shadowId})` : undefined}
              />
              <image
                href={card.dataUrl}
                x={-hw}
                y={-hh}
                width={card.width}
                height={card.height}
                preserveAspectRatio="none"
              />
              <rect
                x={-hw}
                y={-hh}
                width={card.width}
                height={card.height}
                rx={3}
                fill="none"
                stroke="rgba(20,20,18,0.18)"
                strokeWidth={1.2}
              />
              {card.foldShade > 0.01 && (
                <rect
                  x={-hw}
                  y={-hh}
                  width={card.width}
                  height={card.height}
                  fill="#000000"
                  opacity={Math.min(0.45, card.foldShade)}
                  pointerEvents="none"
                />
              )}
              {card.pinColor && (
                <g transform={`translate(0, ${-hh + 10})`}>
                  <circle r={6.5} fill={card.pinColor} stroke="#FFFFFF" strokeWidth={1.6} />
                  <circle r={2} cx={-1.8} cy={-1.8} fill="#FFFFFF" opacity={0.65} />
                </g>
              )}
            </g>
          );
        })}
      </g>
    );

    return (
      <g>
        <defs>
          {frame.clipToItemBounds && (
            <clipPath id={clipId}>
              <rect
                x={-item.width / 2}
                y={-item.height / 2}
                width={item.width}
                height={item.height}
                rx={item.borderRadius ?? 8}
              />
            </clipPath>
          )}
          {doc.paperShadow && (
            <filter id={shadowId} x="-15%" y="-15%" width="130%" height="135%">
              <feDropShadow dx="0" dy="6" stdDeviation="7" floodColor="#000000" floodOpacity="0.2" />
            </filter>
          )}
        </defs>

        {frame.clipToItemBounds ? <g clipPath={`url(#${clipId})`}>{content}</g> : content}

        {/* Crisp Page Number Pill */}
        {doc.showPageBadge && frame.totalPages > 1 && (
          <g
            transform={`translate(${item.width / 2 - 44}, ${item.height / 2 - 19})`}
            pointerEvents="none"
          >
            <rect
              x={-34}
              y={-11}
              width={68}
              height={22}
              rx={11}
              fill="rgba(20,20,18,0.8)"
            />
            <text
              x={0}
              y={1}
              textAnchor="middle"
              dominantBaseline="central"
              fill="#FFFFFF"
              fontSize={10.5}
              fontWeight="700"
              fontFamily="monospace"
            >
              p.{frame.activePageNumber}/{frame.totalPages}
            </text>
          </g>
        )}
      </g>
    );
  }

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

