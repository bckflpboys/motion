import { AnimationConfig, ParsedSvgDoc } from '@/types/motion';
import { computeLocalStrokeWidth, sortPathsForOrder } from './presets';

/**
 * Render the animated SVG frame-by-frame onto a high-res offscreen HTML5 Canvas
 * and export a real downloadable 60fps WebM video clip.
 * Correctly resolves relative SVG transforms (including Potrace scale/flip matrices).
 */
export async function exportMotionVideoWebm(
  doc: ParsedSvgDoc,
  config: AnimationConfig,
  options: { background?: string; width?: number; height?: number } = {}
): Promise<void> {
  const width = options.width ?? 1080;
  const height = options.height ?? 680;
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

  // Measure relative element transforms cleanly (immune to offscreen CSS left/top!)
  const svgNS = 'http://www.w3.org/2000/svg';
  const scratch = document.createElementNS(svgNS, 'svg');
  scratch.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.width} ${vb.height}`);
  scratch.setAttribute('width', String(vb.width));
  scratch.setAttribute('height', String(vb.height));
  scratch.style.position = 'fixed';
  scratch.style.left = '-99999px';
  scratch.style.top = '-99999px';
  scratch.style.visibility = 'hidden';
  document.body.appendChild(scratch);

  const rootCtmInv = scratch.getCTM()?.inverse() || new DOMMatrix();

  const pathNodes = active.map((p) => {
    const el = document.createElementNS(svgNS, 'path');
    el.setAttribute('d', p.d);
    if (p.transform) el.setAttribute('transform', p.transform);
    scratch.appendChild(el);

    const elCtm = el.getCTM();
    // Pure local-to-viewBox matrix (removes offscreen -99999px & viewport offsets completely!)
    const relMatrix = p.transform && elCtm ? rootCtmInv.multiply(elCtm) : null;

    return { p, el, relMatrix, path2d: new Path2D(p.d) };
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

  const cycleMs = config.duration * 1000;
  const totalMs =
    config.playback === 'pingpong'
      ? Math.min(9000, cycleMs * 2 + maxDelayMs + 400)
      : Math.min(8000, cycleMs + maxDelayMs + 700);

  // Fit SVG viewBox nicely inside the video frame with generous padding
  const pad = 84;
  const scale = Math.min((width - pad * 2) / vb.width, (height - pad * 2) / vb.height);
  const offsetX = (width - vb.width * scale) / 2 - vb.x * scale;
  const offsetY = (height - vb.height * scale) / 2 - vb.y * scale;

  // Pick best supported WebM codec
  const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
    ? 'video/webm;codecs=vp9'
    : MediaRecorder.isTypeSupported('video/webm;codecs=vp8')
      ? 'video/webm;codecs=vp8'
      : 'video/webm';

  const stream = canvas.captureStream(60);
  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: 6_000_000,
  });
  const chunks: BlobPart[] = [];

  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const done = new Promise<void>((resolve) => {
    recorder.onstop = () => {
      if (scratch.parentNode) document.body.removeChild(scratch);
      stream.getTracks().forEach((t) => t.stop());
      const blob = new Blob(chunks, { type: 'video/webm' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${doc.name.replace(/\.[^/.]+$/, '').replace(/\s+/g, '-').toLowerCase()}-motion.webm`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      resolve();
    };
  });

  const ease = (t: number) => {
    if (config.easingPreset === 'linear') return t;
    if (config.easingPreset === 'snappy') return 1 - Math.pow(1 - t, 3);
    if (config.easingPreset === 'expo') {
      return t === 0 ? 0 : t === 1 ? 1 : t < 0.5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2;
    }
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  };

  const solidColor = config.useGradient ? config.gradientFrom : config.strokeColor;

  const renderAt = (elapsed: number) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    pathNodes.forEach(({ p, el, relMatrix, path2d }, idx) => {
      const cIdx = clusterOrder.indexOf(p.clusterId);
      const delayMs =
        config.staggerMode === 'none'
          ? 0
          : config.staggerMode === 'cluster'
            ? cIdx * config.stagger
            : idx * config.stagger;

      const localTime = elapsed - delayMs;
      let rawProg = 0;
      if (localTime > 0) {
        if (config.playback === 'pingpong') {
          const cyclePos = (localTime / cycleMs) % 2;
          rawProg = cyclePos <= 1 ? cyclePos : 2 - cyclePos;
        } else if (config.playback === 'loop') {
          rawProg = (localTime / cycleMs) % 1;
        } else {
          rawProg = Math.min(1, localTime / cycleMs);
        }
      }
      const prog = ease(Math.max(0, Math.min(1, rawProg)));

      const sw = computeLocalStrokeWidth(config.strokeWidth, vbSize, p.transform);
      const safeLen = Math.max(10, p.length);

      ctx.save();
      if (relMatrix) {
        ctx.transform(
          relMatrix.a,
          relMatrix.b,
          relMatrix.c,
          relMatrix.d,
          relMatrix.e,
          relMatrix.f
        );
      }

      // Compute gradient in local space so Potrace scale(0.1,-0.1) renders correctly!
      let strokeStyle: string | CanvasGradient = config.strokeColor;
      if (config.useGradient) {
        const invScale = relMatrix ? 1 / Math.max(0.001, Math.hypot(relMatrix.a, relMatrix.b)) : 1;
        const g = ctx.createLinearGradient(
          vb.x * invScale,
          vb.y * invScale,
          (vb.x + vb.width) * invScale,
          (vb.y + vb.height) * invScale
        );
        g.addColorStop(0, config.gradientFrom);
        g.addColorStop(1, config.gradientTo);
        strokeStyle = g;
      }

      // Ghost Blueprint Underlay
      if (config.ghostGuide) {
        ctx.save();
        ctx.strokeStyle = solidColor;
        ctx.globalAlpha = config.ghostOpacity;
        ctx.lineWidth = sw * 0.72;
        ctx.lineCap = config.lineCap;
        ctx.lineJoin = config.lineJoin;
        ctx.setLineDash([]);
        ctx.stroke(path2d);
        ctx.restore();
      }

      if (prog > 0.001) {
        ctx.save();
        if (config.glowIntensity > 0) {
          ctx.shadowColor = solidColor;
          ctx.shadowBlur = config.glowIntensity * 1.4;
        }
        ctx.strokeStyle = strokeStyle;
        ctx.lineWidth = sw;
        ctx.lineCap = config.lineCap;
        ctx.lineJoin = config.lineJoin;
        ctx.miterLimit = 4;

        if (config.dashMode === 'segments') {
          const seg = Math.max(20, Math.round(safeLen / Math.max(1.5, config.segmentCount * 1.4)));
          const gap = Math.round(seg * 0.55);
          ctx.setLineDash([seg, gap]);
          const startOff = seg * 2;
          ctx.lineDashOffset = config.reverse
            ? -startOff * (1 - prog)
            : startOff * (1 - prog);
        } else {
          ctx.setLineDash([safeLen, safeLen]);
          ctx.lineDashOffset = config.reverse
            ? -safeLen * (1 - prog)
            : safeLen * (1 - prog);
        }

        ctx.stroke(path2d);

        if (config.fillReveal && prog > 0.65) {
          ctx.shadowBlur = 0;
          ctx.fillStyle = config.fillColor;
          ctx.globalAlpha = Math.min(0.92, ((prog - 0.65) / 0.35) * 0.92);
          ctx.fill(path2d);
        }
        ctx.restore();

        // Live Pen Tip Marker
        if (config.penTip !== 'none' && config.dashMode === 'exact' && prog > 0.01 && prog < 0.99 && idx < 16) {
          const tipLen = config.reverse ? safeLen * (1 - prog) : safeLen * prog;
          const pt = el.getPointAtLength(tipLen);
          const tipR = Math.max(sw * 1.4, 2.2);
          ctx.save();
          ctx.setLineDash([]);
          if (config.penTip === 'dot') {
            ctx.fillStyle = solidColor;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, tipR, 0, Math.PI * 2);
            ctx.fill();
          } else if (config.penTip === 'spark') {
            ctx.fillStyle = solidColor;
            ctx.globalAlpha = 0.3;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, tipR * 2.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, tipR * 1.15, 0, Math.PI * 2);
            ctx.fill();
          } else if (config.penTip === 'crosshair') {
            ctx.strokeStyle = solidColor;
            ctx.lineWidth = Math.max(sw * 0.7, 1);
            ctx.beginPath();
            ctx.moveTo(pt.x - tipR * 2.4, pt.y);
            ctx.lineTo(pt.x + tipR * 2.4, pt.y);
            ctx.moveTo(pt.x, pt.y - tipR * 2.4);
            ctx.lineTo(pt.x, pt.y + tipR * 2.4);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, tipR * 0.9, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      ctx.restore();
    });

    ctx.restore();
  };

  // Paint initial frame before starting MediaRecorder so frame 0 is never blank
  renderAt(0);
  recorder.start(100);
  const startTime = performance.now();

  const step = (now: number) => {
    const elapsed = now - startTime;
    renderAt(elapsed);

    if (elapsed < totalMs) {
      requestAnimationFrame(step);
    } else {
      // Hold final crisp frame briefly before finishing
      renderAt(totalMs);
      setTimeout(() => {
        if (recorder.state !== 'inactive') recorder.stop();
      }, 120);
    }
  };

  requestAnimationFrame(step);
  await done;
}
