import { AnimationConfig, ExportFormat, ParsedSvgDoc, UseCaseId } from '@/types/motion';
import { computeLocalStrokeWidth, EASING_MAP, sortPathsForOrder } from './presets';

function toPascalCase(raw: string): string {
  const cleaned = raw
    .replace(/\.[^/.]+$/, '')
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join('');
  return cleaned ? `${cleaned}Motion` : 'BrandMotion';
}

function getOrderedActivePaths(doc: ParsedSvgDoc, config: AnimationConfig) {
  const center = {
    x: doc.viewBox.x + doc.viewBox.width / 2,
    y: doc.viewBox.y + doc.viewBox.height / 2,
  };
  return sortPathsForOrder(
    doc.paths.filter((p) => p.included),
    config.drawOrder,
    center
  );
}

function getStaggerMs(index: number, clusterIndex: number, config: AnimationConfig): number {
  if (config.staggerMode === 'none' || config.stagger <= 0) return 0;
  return config.staggerMode === 'cluster'
    ? clusterIndex * config.stagger
    : index * config.stagger;
}

function buildDashValues(length: number, config: AnimationConfig) {
  const safeLen = Math.max(10, Math.ceil(length));
  if (config.dashMode === 'segments') {
    const seg = Math.max(20, Math.round(safeLen / Math.max(1.5, config.segmentCount * 1.4)));
    return {
      dasharray: `${seg} ${Math.round(seg * 0.55)}`,
      startOffset: config.reverse ? -seg * 2 : seg * 2,
      endOffset: 0,
    };
  }
  return {
    dasharray: `${safeLen}`,
    startOffset: config.reverse ? -safeLen : safeLen,
    endOffset: 0,
  };
}

function getAnimationTiming(config: AnimationConfig) {
  const easing = EASING_MAP[config.easingPreset]?.css || 'ease-in-out';
  if (config.playback === 'loop') return `${config.duration}s ${easing} infinite`;
  if (config.playback === 'pingpong') return `${config.duration}s ${easing} infinite alternate`;
  return `${config.duration}s ${easing} forwards`;
}

/** Generate a standalone self-animating .svg file with Ghost Blueprint & Pen-Tip support */
export function generateStandaloneSvg(doc: ParsedSvgDoc, config: AnimationConfig): string {
  const active = getOrderedActivePaths(doc, config);
  const vb = doc.viewBox;
  const vbSize = Math.max(vb.width, vb.height);
  const uid = 'tm';
  const strokeRef = config.useGradient ? `url(#${uid}-grad)` : config.strokeColor;
  const solidColor = config.useGradient ? config.gradientFrom : config.strokeColor;
  const timing = getAnimationTiming(config);
  const clusterOrder = Array.from(new Set(active.map((p) => p.clusterId)));

  const pathRules: string[] = [];
  const ghostEls: string[] = [];
  const pathEls: string[] = [];

  active.forEach((p, i) => {
    const cIdx = clusterOrder.indexOf(p.clusterId);
    const delayMs = getStaggerMs(i, cIdx, config);
    const dash = buildDashValues(p.length, config);
    const sw = computeLocalStrokeWidth(config.strokeWidth, vbSize, p.transform);
    const cls = `${uid}-p-${i}`;

    const fillAnim = config.fillReveal
      ? `, ${uid}-fill ${Math.max(0.4, config.duration * 0.45).toFixed(2)}s ease-out ${(delayMs / 1000 + config.duration * 0.65).toFixed(2)}s forwards`
      : '';

    pathRules.push(
      `  .${cls} { stroke-dasharray: ${dash.dasharray}; stroke-dashoffset: ${dash.startOffset}; animation: ${uid}-draw-${i} ${timing} ${delayMs}ms${fillAnim}; }`
    );
    pathRules.push(
      `  @keyframes ${uid}-draw-${i} { from { stroke-dashoffset: ${dash.startOffset}; } to { stroke-dashoffset: ${dash.endOffset}; } }`
    );

    const tAttr = p.transform ? ` transform="${p.transform}"` : '';
    if (config.ghostGuide) {
      ghostEls.push(
        `    <path d="${p.d}"${tAttr} stroke="${solidColor}" stroke-width="${(sw * 0.72).toFixed(2)}" stroke-linecap="${config.lineCap}" stroke-linejoin="${config.lineJoin}" fill="none" />`
      );
    }

    pathEls.push(
      `    <path class="${cls}" d="${p.d}"${tAttr} stroke="${strokeRef}" stroke-width="${sw}" stroke-linecap="${config.lineCap}" stroke-linejoin="${config.lineJoin}" stroke-miterlimit="4" fill="${config.fillReveal ? config.fillColor : 'none'}" fill-opacity="0" />`
    );

    if (config.penTip !== 'none' && config.dashMode === 'exact' && i < 12) {
      const r = Math.max(sw * 1.4, 2.2).toFixed(1);
      pathEls.push(
        `    <g${tAttr}><circle r="${r}" fill="${solidColor}"><animateMotion dur="${config.duration}s" begin="${(delayMs / 1000).toFixed(2)}s" repeatCount="${config.playback === 'once' ? '1' : 'indefinite'}" keyPoints="${config.reverse ? '1;0' : '0;1'}" keyTimes="0;1" path="${p.d}" /></circle></g>`
      );
    }
  });

  const fillKeyframes = config.fillReveal
    ? `  @keyframes ${uid}-fill { to { fill-opacity: 1; } }\n`
    : '';

  const defsParts: string[] = [];
  if (config.useGradient) {
    defsParts.push(
      `    <linearGradient id="${uid}-grad" x1="0%" y1="0%" x2="100%" y2="100%">\n      <stop offset="0%" stop-color="${config.gradientFrom}" />\n      <stop offset="100%" stop-color="${config.gradientTo}" />\n    </linearGradient>`
    );
  }
  if (config.glowIntensity > 0) {
    defsParts.push(
      `    <filter id="${uid}-glow" x="-30%" y="-30%" width="160%" height="160%">\n      <feDropShadow dx="0" dy="0" stdDeviation="${(config.glowIntensity * 0.42).toFixed(1)}" flood-color="${solidColor}" flood-opacity="0.55" />\n    </filter>`
    );
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.x} ${vb.y} ${vb.width} ${vb.height}" width="180" height="180">
  <style>
${fillKeyframes}${pathRules.join('\n')}
  </style>
${defsParts.length > 0 ? `  <defs>\n${defsParts.join('\n')}\n  </defs>\n` : ''}${
    ghostEls.length > 0
      ? `  <g opacity="${config.ghostOpacity}">\n${ghostEls.join('\n')}\n  </g>\n`
      : ''
  }  <g${config.glowIntensity > 0 ? ` filter="url(#${uid}-glow)"` : ''}>
${pathEls.join('\n')}
  </g>
</svg>`;
}

/** Generate a drop-in, zero-dependency React / Next.js component (.tsx) with mount/hover/click/active/scroll triggers */
export function generateReactComponent(doc: ParsedSvgDoc, config: AnimationConfig): string {
  const componentName = toPascalCase(doc.name);
  const active = getOrderedActivePaths(doc, config);
  const vb = doc.viewBox;
  const vbSize = Math.max(vb.width, vb.height);
  const timing = getAnimationTiming(config);
  const clusterOrder = Array.from(new Set(active.map((p) => p.clusterId)));
  const solidColor = config.useGradient ? config.gradientFrom : config.strokeColor;

  const pathData = active.map((p, i) => {
    const cIdx = clusterOrder.indexOf(p.clusterId);
    const dash = buildDashValues(p.length, config);
    return {
      d: p.d,
      transform: p.transform || '',
      sw: computeLocalStrokeWidth(config.strokeWidth, vbSize, p.transform),
      dasharray: dash.dasharray,
      startOffset: dash.startOffset,
      delayMs: getStaggerMs(i, cIdx, config),
    };
  });

  return `'use client';

import React, { useId, useState, useEffect, useRef } from 'react';

export interface ${componentName}Props {
  /** 'mount' | 'hover' | 'click' | 'active' (loading prop) | 'scroll' (reveals when scrolled into view) */
  trigger?: 'mount' | 'hover' | 'click' | 'active' | 'scroll';
  active?: boolean;
  size?: number | string;
  color?: string;
  className?: string;
  onComplete?: () => void;
}

const PATHS = ${JSON.stringify(pathData, null, 2)};

export default function ${componentName}({
  trigger = '${config.trigger}',
  active = true,
  size = 110,
  color,
  className = '',
  onComplete,
}: ${componentName}Props) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9]/g, '');
  const hostRef = useRef<HTMLSpanElement>(null);
  const [runCount, setRunCount] = useState(
    trigger === 'mount' || (trigger === 'active' && active) ? 1 : 0
  );

  useEffect(() => {
    if (trigger === 'active') {
      setRunCount(active ? (c) => c + 1 : 0);
    }
  }, [active, trigger]);

  useEffect(() => {
    if (trigger !== 'scroll' || !hostRef.current) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setRunCount((c) => c + 1);
          io.disconnect();
        }
      },
      { threshold: 0.35 }
    );
    io.observe(hostRef.current);
    return () => io.disconnect();
  }, [trigger]);

  useEffect(() => {
    if (runCount === 0 || !onComplete) return;
    const totalMs = ${Math.round(config.duration * 1000)} + Math.max(...PATHS.map((p) => p.delayMs), 0);
    const t = setTimeout(onComplete, totalMs);
    return () => clearTimeout(t);
  }, [runCount, onComplete]);

  const isPlaying = trigger === 'active' ? active : runCount > 0;
  const strokeRef = color ? color : ${config.useGradient ? `\`url(#\${uid}-grad)\`` : `'${config.strokeColor}'`};

  return (
    <span
      ref={hostRef}
      className={className}
      style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: trigger === 'click' ? 'pointer' : undefined }}
      onMouseEnter={trigger === 'hover' ? () => setRunCount((c) => c + 1) : undefined}
      onClick={trigger === 'click' ? () => setRunCount((c) => c + 1) : undefined}
    >
      <svg
        key={runCount}
        xmlns="http://www.w3.org/2000/svg"
        viewBox="${vb.x} ${vb.y} ${vb.width} ${vb.height}"
        width={size}
        height={size}
        style={{ overflow: 'visible' }}
      >
        <style>{\`
          \${PATHS.map((p, i) => \`
            @keyframes \${uid}-d-\${i} {
              from { stroke-dashoffset: \${p.startOffset}; }
              to { stroke-dashoffset: 0; }
            }
          \`).join('')}
          ${config.fillReveal ? `@keyframes \${uid}-fill { to { fill-opacity: 1; } }` : ''}
        \`}</style>
        <defs>
          ${
            config.useGradient
              ? `<linearGradient id={\`\${uid}-grad\`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="${config.gradientFrom}" />
            <stop offset="100%" stopColor="${config.gradientTo}" />
          </linearGradient>`
              : ''
          }
          ${
            config.glowIntensity > 0
              ? `<filter id={\`\${uid}-glow\`} x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="0" stdDeviation="${(config.glowIntensity * 0.42).toFixed(1)}" floodColor={color || '${solidColor}'} floodOpacity="0.55" />
          </filter>`
              : ''
          }
        </defs>
        ${
          config.ghostGuide
            ? `<g opacity={${config.ghostOpacity}}>
          {PATHS.map((p, i) => (
            <path key={\`g-\${i}\`} d={p.d} transform={p.transform || undefined} fill="none" stroke={color || '${solidColor}'} strokeWidth={p.sw * 0.72} strokeLinecap="${config.lineCap}" strokeLinejoin="${config.lineJoin}" />
          ))}
        </g>`
            : ''
        }
        <g filter={${config.glowIntensity > 0 ? `\`url(#\${uid}-glow)\`` : 'undefined'}}>
          {PATHS.map((p, i) => (
            <path
              key={i}
              d={p.d}
              transform={p.transform || undefined}
              fill="${config.fillReveal ? config.fillColor : 'none'}"
              fillOpacity={0}
              stroke={strokeRef}
              strokeWidth={p.sw}
              strokeLinecap="${config.lineCap}"
              strokeLinejoin="${config.lineJoin}"
              strokeMiterlimit={4}
              style={{
                strokeDasharray: p.dasharray,
                strokeDashoffset: isPlaying ? p.startOffset : 0,
                animation: isPlaying
                  ? \`\${uid}-d-\${i} ${timing} \${p.delayMs}ms${config.fillReveal ? `, \${uid}-fill ${Math.max(0.4, config.duration * 0.45).toFixed(2)}s ease-out \${(p.delayMs / 1000 + config.duration * 0.65).toFixed(2)}s forwards` : ''}\`
                  : 'none',
              }}
            />
          ))}
        </g>
      </svg>
    </span>
  );
}
`;
}

export function generateHtmlSnippet(doc: ParsedSvgDoc, config: AnimationConfig): string {
  const svg = generateStandaloneSvg(doc, config);
  return `<!-- Supports data-trigger="mount" | "hover" | "click" | "scroll" -->
<div class="tm-wrapper" data-trigger="${config.trigger}" style="display:inline-flex;cursor:pointer;">
${svg}
</div>

<script>
  document.querySelectorAll('.tm-wrapper').forEach((el) => {
    const replay = () => {
      const svg = el.querySelector('svg');
      if (!svg) return;
      svg.replaceWith(svg.cloneNode(true));
    };
    const mode = el.dataset.trigger;
    if (mode === 'click') el.addEventListener('click', replay);
    if (mode === 'hover') el.addEventListener('mouseenter', replay);
    if (mode === 'scroll') {
      const io = new IntersectionObserver((entries) => {
        if (entries[0]?.isIntersecting) { replay(); io.disconnect(); }
      }, { threshold: 0.35 });
      io.observe(el);
    }
  });
</script>`;
}

export function generateWebComponent(doc: ParsedSvgDoc, config: AnimationConfig): string {
  const svg = generateStandaloneSvg(doc, config).replace(/`/g, '\\`');
  return `// Save as trace-motion.js -> <script src="./trace-motion.js"></script>
// Usage: <trace-motion trigger="${config.trigger}" size="110"></trace-motion>

class TraceMotionElement extends HTMLElement {
  connectedCallback() {
    this.attachShadow({ mode: 'open' });
    this.render();
    const trigger = this.getAttribute('trigger') || '${config.trigger}';
    if (trigger === 'click') this.addEventListener('click', () => this.play());
    if (trigger === 'hover') this.addEventListener('mouseenter', () => this.play());
  }
  play() { this.render(); }
  render() {
    const size = this.getAttribute('size') || '120';
    this.shadowRoot.innerHTML = \`
      <style>:host { display: inline-flex; width: \${size}px; height: \${size}px; } svg { width: 100%; height: 100%; }</style>
      ${svg}
    \`;
  }
}

if (!customElements.get('trace-motion')) {
  customElements.define('trace-motion', TraceMotionElement);
}
`;
}

export function generateUseCaseTemplateCode(
  doc: ParsedSvgDoc,
  config: AnimationConfig,
  useCase: UseCaseId
): string {
  const name = toPascalCase(doc.name);
  const componentImport = `import ${name} from './${name}'; // Export from the "React .tsx" tab (tuned at ${config.duration}s · ${config.playback})`;

  switch (useCase) {
    case 'button':
      return `'use client';
import { useState } from 'react';
${componentImport}

export function PayNowButton({ onPay }: { onPay: () => Promise<void> }) {
  const [loading, setLoading] = useState(false);
  const handleClick = async () => {
    setLoading(true);
    try { await onPay(); } finally { setLoading(false); }
  };

  return (
    <button
      onClick={handleClick}
      disabled={loading}
      className="inline-flex h-12 min-w-[180px] items-center justify-center rounded-xl bg-[#E8491D] px-6 font-bold text-white transition hover:bg-[#D13B12]"
    >
      {loading ? <${name} trigger="active" active={loading} size={32} color="#ffffff" /> : 'Pay Now'}
    </button>
  );
}
`;
    case 'splash':
      return `'use client';
import { useEffect, useState } from 'react';
${componentImport}

export function BrandSplashScreen({ onReady }: { onReady?: () => void }) {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => { setVisible(false); onReady?.(); }, ${Math.round(config.duration * 1000 + 800)});
    return () => clearTimeout(t);
  }, [onReady]);
  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#101114]">
      <${name} trigger="mount" size={140} />
    </div>
  );
}
`;
    case 'processing':
      return `'use client';
${componentImport}

export function ProcessingModal({ open, status }: { open: boolean; status: 'processing' | 'done' }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-md">
      <div className="flex w-80 flex-col items-center rounded-3xl bg-[#16171B] p-8 text-center shadow-2xl">
        <${name} trigger="active" active={status === 'processing'} size={100} />
        <p className="mt-4 text-sm font-semibold text-white">
          {status === 'processing' ? 'Confirming transaction…' : 'Payment confirmed'}
        </p>
      </div>
    </div>
  );
}
`;
    case 'overlay':
      return `'use client';
${componentImport}

export function RouteTransitionOverlay({ loading }: { loading: boolean }) {
  if (!loading) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#F4F1EA]/85 backdrop-blur-md dark:bg-[#0E0F11]/85">
      <${name} trigger="active" active={loading} size={92} />
    </div>
  );
}
`;
    case 'hover-badge':
      return `'use client';
${componentImport}

export function InteractiveBrandBadge() {
  return (
    <div className="inline-flex items-center gap-3 rounded-2xl border border-black/10 bg-white px-4 py-2.5 shadow-sm">
      <${name} trigger="hover" size={40} />
      <span className="text-sm font-bold">Hover to Sketch</span>
    </div>
  );
}
`;
    case 'hero':
    default:
      return `'use client';
${componentImport}

export function HeroBrandReveal() {
  return (
    <section className="flex min-h-[70vh] flex-col items-center justify-center text-center">
      <${name} trigger="scroll" size={160} />
      <h1 className="mt-6 text-4xl font-extrabold tracking-tight">Built to Move</h1>
    </section>
  );
}
`;
  }
}

export function generateCodeForFormat(
  doc: ParsedSvgDoc,
  config: AnimationConfig,
  format: ExportFormat,
  useCase: UseCaseId
): { code: string; filename: string; lang: string } {
  const baseName = toPascalCase(doc.name);
  switch (format) {
    case 'svg':
      return {
        code: generateStandaloneSvg(doc, config),
        filename: `${baseName.toLowerCase()}.svg`,
        lang: 'svg',
      };
    case 'html':
      return {
        code: generateHtmlSnippet(doc, config),
        filename: `${baseName.toLowerCase()}.html`,
        lang: 'html',
      };
    case 'webcomponent':
      return {
        code: generateWebComponent(doc, config),
        filename: `${baseName.toLowerCase()}-element.js`,
        lang: 'js',
      };
    case 'template':
      return {
        code: generateUseCaseTemplateCode(doc, config, useCase),
        filename: `${baseName}${useCase.charAt(0).toUpperCase() + useCase.slice(1)}.tsx`,
        lang: 'tsx',
      };
    case 'react':
    default:
      return {
        code: generateReactComponent(doc, config),
        filename: `${baseName}.tsx`,
        lang: 'tsx',
      };
  }
}
