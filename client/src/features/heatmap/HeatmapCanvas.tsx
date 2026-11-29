import { useEffect, useMemo, useRef, useState } from 'react';
import type { HeatmapPoint } from '@/types/analytics';
import { formatLocalDateTime, shortenSessionId } from '@/utils/format';

export type HeatmapDisplayMode = 'density' | 'dots';

function createThermalPalette(): Uint8ClampedArray {
  const palette = new Uint8ClampedArray(256 * 4);
  const stops: Array<{ pos: number; rgb: [number, number, number]; alpha: number }> = [
    { pos: 0.0, rgb: [79, 70, 229], alpha: 0 },
    { pos: 0.18, rgb: [79, 70, 229], alpha: 115 },
    { pos: 0.42, rgb: [6, 182, 212], alpha: 165 },
    { pos: 0.65, rgb: [16, 185, 129], alpha: 195 },
    { pos: 0.84, rgb: [245, 158, 11], alpha: 225 },
    { pos: 1.0, rgb: [220, 38, 38], alpha: 245 },
  ];

  for (let i = 0; i < 256; i += 1) {
    const t = i / 255;
    let lower = stops[0];
    let upper = stops[stops.length - 1];
    for (let s = 0; s < stops.length - 1; s += 1) {
      if (t >= stops[s].pos && t <= stops[s + 1].pos) {
        lower = stops[s];
        upper = stops[s + 1];
        break;
      }
    }
    const span = upper.pos - lower.pos || 1;
    const ratio = (t - lower.pos) / span;
    const idx = i * 4;
    palette[idx] = Math.round(lower.rgb[0] + (upper.rgb[0] - lower.rgb[0]) * ratio);
    palette[idx + 1] = Math.round(
      lower.rgb[1] + (upper.rgb[1] - lower.rgb[1]) * ratio
    );
    palette[idx + 2] = Math.round(
      lower.rgb[2] + (upper.rgb[2] - lower.rgb[2]) * ratio
    );
    palette[idx + 3] = Math.round(lower.alpha + (upper.alpha - lower.alpha) * ratio);
  }
  return palette;
}

const THERMAL_PALETTE = createThermalPalette();

export function HeatmapCanvas({
  points,
  width,
  height,
  mode,
  opacity,
  onSelectSession,
}: {
  points: HeatmapPoint[];
  width: number;
  height: number;
  mode: HeatmapDisplayMode;
  opacity: number;
  onSelectSession?: (sessionId: string) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hovered, setHovered] = useState<{
    point: HeatmapPoint;
    displayX: number;
    displayY: number;
  } | null>(null);

  const safeWidth = Math.max(100, Math.round(width));
  const safeHeight = Math.max(100, Math.round(height));

  const mappedPoints = useMemo(
    () =>
      points.map((pt) => ({
        point: pt,
        cx: Math.max(0, Math.min(safeWidth, pt.normalized_x * safeWidth)),
        cy: Math.max(0, Math.min(safeHeight, pt.normalized_y * safeHeight)),
      })),
    [points, safeWidth, safeHeight]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, safeWidth, safeHeight);
    if (mappedPoints.length === 0) return;

    if (mode === 'dots') {
      const radius = Math.max(4.5, Math.min(7, safeWidth * 0.0055));
      for (const item of mappedPoints) {
        ctx.beginPath();
        ctx.arc(item.cx, item.cy, radius, 0, Math.PI * 2);
        ctx.fillStyle = item.point.is_synthetic
          ? 'rgba(217, 119, 6, 0.85)'
          : 'rgba(79, 70, 229, 0.85)';
        ctx.fill();
        ctx.lineWidth = 1.75;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
        ctx.stroke();
      }
      return;
    }

    // Density heatmap: accumulate radial kernels on offscreen canvas then colorize.
    const offscreen = document.createElement('canvas');
    offscreen.width = safeWidth;
    offscreen.height = safeHeight;
    const offCtx = offscreen.getContext('2d');
    if (!offCtx) return;

    // Pre-render one radial kernel stamp so plotting thousands of clicks stays O(n) drawImage calls.
    const kernelRadius = Math.max(22, Math.min(44, Math.round(safeWidth * 0.032)));
    const singleAlpha = mappedPoints.length === 1 ? 0.85 : mappedPoints.length < 5 ? 0.65 : 0.45;
    const stampSize = kernelRadius * 2;
    const stamp = document.createElement('canvas');
    stamp.width = stampSize;
    stamp.height = stampSize;
    const stampCtx = stamp.getContext('2d');
    if (stampCtx) {
      const grad = stampCtx.createRadialGradient(
        kernelRadius,
        kernelRadius,
        0,
        kernelRadius,
        kernelRadius,
        kernelRadius
      );
      grad.addColorStop(0, `rgba(0, 0, 0, ${singleAlpha})`);
      grad.addColorStop(0.55, `rgba(0, 0, 0, ${singleAlpha * 0.42})`);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      stampCtx.fillStyle = grad;
      stampCtx.fillRect(0, 0, stampSize, stampSize);

      for (const item of mappedPoints) {
        offCtx.drawImage(stamp, item.cx - kernelRadius, item.cy - kernelRadius);
      }
    }

    const imageData = offCtx.getImageData(0, 0, safeWidth, safeHeight);
    const data = imageData.data;

    let maxAlpha = 0;
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] > maxAlpha) {
        maxAlpha = data[i];
      }
    }

    if (maxAlpha > 0) {
      for (let i = 0; i < data.length; i += 4) {
        const rawAlpha = data[i + 3];
        if (rawAlpha === 0) continue;
        const normalized = Math.min(255, Math.round((rawAlpha / maxAlpha) * 255));
        const pIdx = normalized * 4;
        data[i] = THERMAL_PALETTE[pIdx];
        data[i + 1] = THERMAL_PALETTE[pIdx + 1];
        data[i + 2] = THERMAL_PALETTE[pIdx + 2];
        data[i + 3] = THERMAL_PALETTE[pIdx + 3];
      }
      ctx.putImageData(imageData, 0, 0);
    }

    // Add subtle crisp center pins so individual click coordinates remain verifiable.
    for (const item of mappedPoints) {
      ctx.beginPath();
      ctx.arc(item.cx, item.cy, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.fill();
    }
  }, [mappedPoints, safeWidth, safeHeight, mode]);

  const handlePointerMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || mappedPoints.length === 0) {
      setHovered(null);
      return;
    }

    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const scaleX = safeWidth / rect.width;
    const scaleY = safeHeight / rect.height;
    const targetX = (e.clientX - rect.left) * scaleX;
    const targetY = (e.clientY - rect.top) * scaleY;
    const thresholdSq = Math.pow(18 * Math.max(scaleX, 1), 2);

    let closest: { point: HeatmapPoint; cx: number; cy: number; distSq: number } | null =
      null;

    for (const item of mappedPoints) {
      const dx = item.cx - targetX;
      const dy = item.cy - targetY;
      const distSq = dx * dx + dy * dy;
      if (distSq <= thresholdSq && (!closest || distSq < closest.distSq)) {
        closest = { ...item, distSq };
      }
    }

    if (closest) {
      setHovered({
        point: closest.point,
        displayX: (closest.cx / safeWidth) * 100,
        displayY: (closest.cy / safeHeight) * 100,
      });
    } else {
      setHovered(null);
    }
  };

  return (
    <div className="relative h-full w-full">
      <canvas
        ref={canvasRef}
        width={safeWidth}
        height={safeHeight}
        style={{ opacity: opacity / 100 }}
        onMouseMove={handlePointerMove}
        onMouseLeave={() => setHovered(null)}
        onClick={() => {
          if (hovered && onSelectSession) {
            onSelectSession(hovered.point.session_id);
          }
        }}
        data-testid="heatmap-canvas"
        className="block h-full w-full cursor-crosshair"
      />

      {hovered && (
        <div
          style={{
            left: `${Math.min(78, Math.max(4, hovered.displayX))}%`,
            top: `${Math.min(82, Math.max(4, hovered.displayY))}%`,
          }}
          className="pointer-events-none absolute z-20 w-56 -translate-y-full rounded-lg border border-gray-700 bg-gray-900/95 p-2.5 text-[11px] text-white shadow-lg"
        >
          <div className="flex items-center justify-between gap-2 font-medium">
            <span>
              {hovered.point.metadata?.track_id
                ? hovered.point.metadata.track_id
                : hovered.point.metadata?.element_tag
                  ? `<${hovered.point.metadata.element_tag}>`
                  : 'Click event'}
            </span>
            <span className="rounded bg-white/15 px-1.5 py-0.5 text-[10px] capitalize">
              {hovered.point.metadata?.device ?? 'desktop'}
            </span>
          </div>
          <div className="mt-1 space-y-0.5 text-gray-300 tabular-nums">
            <div>
              Coords: ({hovered.point.x}, {hovered.point.y}) ·{' '}
              {(hovered.point.normalized_x * 100).toFixed(1)}%,{' '}
              {(hovered.point.normalized_y * 100).toFixed(1)}%
            </div>
            <div>
              Session:{' '}
              <span className="font-mono text-indigo-300">
                {shortenSessionId(hovered.point.session_id)}
              </span>
            </div>
            <div className="text-[10px] text-gray-400">
              {formatLocalDateTime(hovered.point.timestamp)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

