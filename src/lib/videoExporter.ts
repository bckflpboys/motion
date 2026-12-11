import { AnimationConfig, ParsedSvgDoc } from '@/types/motion';
import { computeLocalStrokeWidth, sortPathsForOrder } from './presets';

/**
 * Render the animated SVG frame-by-frame onto a high-res offscreen HTML5 Canvas
 * and export either a transparent PNG snapshot or a real downloadable WebM video clip!
 */
export async function exportMotionVideoWebm(
  doc: ParsedSvgDoc,
  config: AnimationConfig,
  options: { background?: string; width?: number; height?: number } = {}
): Promise<void> {
  const width = options.width ?? 960;
  const height = options.height ?? 600;
  const bg = options.background ?? '#101114';

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable.');

  const vb = doc.viewBox;
  const vbSize = Math.max(vb.width, vb.height);
  const center = { x: vb.x + vb.width / 2, y: vb.y + vb.height / 2 };
  const active = sortPathsForOrder(
    doc.paths.filter((p) => p.included),
    config.drawOrder,
    center
  );

  // Measure path coordinates via hidden SVG for exact Canvas Path2D & pen tip
  const svgNS = 'http://www.w3.org/2000/svg';
  const scratch = document.createElementNS(svgNS, 'svg');
  scratch.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.width} ${vb.height}`);
  scratch.style.position = 'fixed';
  scratch.style.left = '-99999px';
  document.body.appendChild(scratch);

  const pathNodes = active.map((p) => {
    const el = document.createElementNS(svgNS, 'path');
    el.setAttribute('d', p.d);
    if (p.transform) el.setAttribute('transform', p.transform);
    scratch.appendChild(el);
    return { p, el, path2d: new Path2D(p.d) };
  });

  const clusterOrder = Array.from(new Set(active.map((p) => p.clusterId)));
  const maxDelayMs = active.reduce((max, p, idx) => {
    const cIdx = clusterOrder.indexOf(p.clusterId);
    const d =
      config.staggerMode === 'none'
        ? 0
        : config.staggerMode === 'cluster'
          ? cIdx * config.stagger
          : idx * config.stagger;
    return Math.max(max, d);
  }, 0);

  const totalMs = Math.min(8000, config.duration * 1000 + maxDelayMs + 700);
  const stream = canvas.captureStream(60);
  const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
    ? 'video/webm;codecs=vp9'
    : 'video/webm';
  const recorder = new MediaRecorder(stream, { mimeType });
  const chunks: BlobPart[] = [];

  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  const done = new Promise<void>((resolve) => {
    recorder.onstop = () => {
      document.body.removeChild(scratch);
      const blob = new Blob(chunks, { type: 'video/webm' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${doc.name.replace(/\.[^/.]+$/, '').replace(/\s+/g, '-').toLowerCase()}-motion.webm`;
      a.click();
      URL.revokeObjectURL(url);
      resolve();
    };
  });

  // Fit SVG viewBox nicely inside the video frame with generous margin
  const pad = 72;
  const scale = Math.min((width - pad * 2) / vb.width, (height - pad * 2) / vb.height);
  const offsetX = (width - vb.width * scale) / 2 - vb.x * scale;
  const offsetY = (height - vb.height * scale) / 2 - vb.y * scale;

  recorder.start();
  const startTime = performance.now();

  const easeInOut = (t: number) =>
    t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

  const drawFrame = (now: number) => {
    const elapsed = now - startTime;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    const strokeStyle = config.useGradient
      ? (() => {
          const g = ctx.createLinearGradient(vb.x, vb.y, vb.x + vb.width, vb.y + vb.height);
          g.addColorStop(0, config.gradientFrom);
          g.addColorStop(1, config.gradientTo);
          return g;
        })()
      : config.strokeColor;

    pathNodes.forEach(({ p, el, path2d }, idx) => {
      const cIdx = clusterOrder.indexOf(p.clusterId);
      const delayMs =
        config.staggerMode === 'none'
          ? 0
          : config.staggerMode === 'cluster'
            ? cIdx * config.stagger
            : idx * config.stagger;

      const rawProg = Math.max(0, Math.min(1, (elapsed - delayMs) / (config.duration * 1000)));
      const prog = easeInOut(rawProg);
      const sw = computeLocalStrokeWidth(config.strokeWidth, vbSize, p.transform);
      const safeLen = Math.max(10, p.length);

      ctx.save();
      if (p.transform) {
        const ctm = el.getCTM();
        if (ctm) ctx.transform(ctm.a, ctm.b, ctm.c, ctm.d, ctm.e, ctm.f);
      }

      // Optional Ghost Blueprint Underlay
      if (config.ghostGuide) {
        ctx.save();
        ctx.strokeStyle = config.strokeColor;
        ctx.globalAlpha = config.ghostOpacity;
        ctx.lineWidth = sw * 0.8;
        ctx.setLineDash([]);
        ctx.stroke(path2d);
        ctx.restore();
      }

      if (prog > 0) {
        ctx.strokeStyle = strokeStyle;
        ctx.lineWidth = sw;
        ctx.lineCap = config.lineCap;
        ctx.lineJoin = config.lineJoin;
        ctx.setLineDash([safeLen, safeLen]);
        ctx.lineDashOffset = config.reverse ? -safeLen * (1 - prog) : safeLen * (1 - prog);
        ctx.stroke(path2d);

        if (config.fillReveal && prog > 0.65) {
          ctx.fillStyle = config.fillColor;
          ctx.globalAlpha = Math.min(0.92, ((prog - 0.65) / 0.35) * 0.92);
          ctx.fill(path2d);
        }

        // Live Pen Tip Marker
        if (config.penTip !== 'none' && prog > 0.01 && prog < 0.99) {
          const tipLen = config.reverse ? safeLen * (1 - prog) : safeLen * prog;
          const pt = el.getPointAtLength(tipLen);
          ctx.setLineDash([]);
          ctx.fillStyle = config.useGradient ? config.gradientTo : config.strokeColor;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, sw * 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    });

    ctx.restore();

    if (elapsed < totalMs) {
      requestAnimationFrame(drawFrame);
    } else {
      recorder.stop();
    }
  };

  requestAnimationFrame(drawFrame);
  await done;
}

