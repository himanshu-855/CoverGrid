"use client";

import { useCallback, useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { useCanvasRaf } from "./use-canvas-raf";

interface ContourLinesProps {
  seed?: number;
  className?: string;
}

export function ContourLines({ seed = 0, className }: ContourLinesProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const seedRef = useRef(seed);

  useEffect(() => {
    seedRef.current = seed;
  }, [seed]);

  const draw = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      width: number,
      height: number,
      elapsedMs: number
    ) => {
      ctx.clearRect(0, 0, width, height);

      const lineCount = width < 640 ? 22 : 34;
      const t = elapsedMs * 0.0006;
      const s = seedRef.current;

      ctx.lineWidth = 1;
      const stepX = Math.max(8, Math.floor(width / 28));

      for (let i = 0; i < lineCount; i += 1) {
        const ratio = (i + 0.5) / lineCount;
        const baseY = ratio * height;
        const alpha = 0.13 + ((i % 5) / 4) * 0.12; // 0.13 .. 0.25

        ctx.strokeStyle = `rgba(250, 15, 66, ${alpha.toFixed(3)})`;
        ctx.beginPath();

        for (let x = 0; x <= width + stepX; x += stepX) {
          const clampedX = Math.min(x, width);
          const nx = clampedX / Math.max(1, width);
          const bend =
            Math.sin(nx * 4.2 + t * 1.1 + s + i * 0.24) * 5.5 +
            Math.cos(nx * 7.5 - t * 0.8 + s * 1.7 + i * 0.13) * 3.0 +
            Math.sin(nx * 2.1 + t * 0.55 - s * 0.6 + ratio * 3.0) * 4.0;

          const y = baseY + bend;
          if (x === 0) {
            ctx.moveTo(clampedX, y);
          } else {
            ctx.lineTo(clampedX, y);
          }
        }
        ctx.stroke();
      }
    },
    []
  );

  useCanvasRaf(canvasRef, draw);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 h-full w-full",
        className
      )}
    />
  );
}
