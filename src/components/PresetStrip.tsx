'use client';

import React from 'react';
import { AnimationConfig, ParsedSvgDoc } from '@/types/motion';
import { MOTION_PRESETS, MotionPreset } from '@/lib/presets';
import MotionSvgRenderer from './MotionSvgRenderer';

interface PresetStripProps {
  doc: ParsedSvgDoc;
  config: AnimationConfig;
  onSelectPreset: (preset: MotionPreset) => void;
}

export default function PresetStrip({ doc, config, onSelectPreset }: PresetStripProps) {
  return (
    <div className="studio-scroll flex gap-2.5 overflow-x-auto pb-2">
      {MOTION_PRESETS.map((preset) => {
        const active = config.presetId === preset.id;
        const previewConfig: AnimationConfig = {
          ...config,
          ...preset.config,
          playback: 'loop',
          duration: 2.2,
          glowIntensity: 3,
        };

        return (
          <button
            key={preset.id}
            onClick={() => onSelectPreset(preset)}
            className={`group flex min-w-[152px] shrink-0 items-center gap-3 rounded-2xl border p-2.5 text-left transition-all ${
              active
                ? 'border-violet-400/70 bg-gradient-to-b from-violet-500/20 to-violet-500/5 shadow-[0_0_28px_rgba(168,85,247,0.22)]'
                : 'border-white/[0.08] bg-[#0D0D14] hover:border-white/20 hover:bg-white/[0.04]'
            }`}
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-black/60 p-1.5 ring-1 ring-white/10">
              <MotionSvgRenderer
                doc={doc}
                config={previewConfig}
                disableGlow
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
                <span className="truncate text-xs font-bold text-white">{preset.name}</span>
              </div>
              <span className="mt-0.5 block truncate text-[10px] text-zinc-400">
                {preset.badge}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
