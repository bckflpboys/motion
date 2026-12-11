'use client';

import React from 'react';
import { AnimationConfig, ParsedSvgDoc } from '@/types/motion';
import { MOTION_PRESETS, MotionPreset } from '@/lib/presets';
import MotionSvgRenderer from './MotionSvgRenderer';

interface PresetStripProps {
  doc: ParsedSvgDoc;
  config: AnimationConfig;
  isDarkTheme: boolean;
  onSelectPreset: (preset: MotionPreset) => void;
}

export default function PresetStrip({
  doc,
  config,
  isDarkTheme,
  onSelectPreset,
}: PresetStripProps) {
  return (
    <div className="studio-scroll flex gap-2.5 overflow-x-auto pb-2">
      {MOTION_PRESETS.map((preset) => {
        const active = config.presetId === preset.id;
        const previewConfig: AnimationConfig = {
          ...config,
          ...preset.config,
          playback: 'loop',
          duration: 2.2,
          glowIntensity: 0,
          penTip: 'none',
        };

        const needsContrastFlip =
          isDarkTheme &&
          !previewConfig.useGradient &&
          previewConfig.strokeColor.toLowerCase() === '#141412';

        return (
          <button
            key={preset.id}
            onClick={() => onSelectPreset(preset)}
            className={`group flex min-w-[156px] shrink-0 items-center gap-3 rounded-2xl border p-2.5 text-left transition-all ${
              active
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] shadow-sm'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
            }`}
          >
            <div className="studio-inset flex h-11 w-11 shrink-0 items-center justify-center rounded-xl p-1.5">
              <MotionSvgRenderer
                doc={doc}
                config={previewConfig}
                overrideColor={needsContrastFlip ? '#F4F1EA' : undefined}
                disableGlow
                disablePenTip
                size={34}
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{
                    background: `linear-gradient(135deg, ${preset.accent}, ${preset.accentTo})`,
                  }}
                />
                <span className="truncate text-xs font-bold text-[var(--text-primary)]">
                  {preset.name}
                </span>
              </div>
              <span className="mt-0.5 block truncate font-mono text-[10px] text-[var(--text-secondary)]">
                {preset.badge}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
