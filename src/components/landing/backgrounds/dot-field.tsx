"use client";

import { useCallback, useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { useCanvasRaf } from "./use-canvas-raf";

interface DotFieldProps {
  gap?: number;
  speed?: number;
  className?: string;
}

export function DotField({
  gap = 22,
  speed = 1,
  className,
}: DotFieldProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gapRef = useRef(gap);
  const speedRef = useRef(speed);

  useEffect(() => {
    gapRef.current = gap;
    speedRef.current = speed;
  }, [gap, speed]);

  // Store viewport-relative pointer coordinates so scrolling under a still mouse stays accurate.
  const pointerRef = useRef<{
    clientX: number;
    clientY: number;
    inside: boolean;
    strength: number;
  }>({
    clientX: 0,
    clientY: 0,
    inside: false,
    strength: 0,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    if (!host) return;

    const onMove = (e: PointerEvent) => {
      pointerRef.current.clientX = e.clientX;
      pointerRef.current.clientY = e.clientY;
      pointerRef.current.inside = true;
    };

    const onLeave = () => {
      pointerRef.current.inside = false;
    };

    host.addEventListener("pointermove", onMove, { passive: true });
    host.addEventListener("pointerleave", onLeave, { passive: true });

    return () => {
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  const draw = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      width: number,
      height: number,
      elapsedMs: number
    ) => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      ctx.clearRect(0, 0, width, height);

      const effectiveGap = width < 640 ? 28 : gapRef.current;
      const t = (elapsedMs * 0.001) * speedRef.current;

      // Ease cursor swell strength in/out smoothly
      const ptr = pointerRef.current;
      const targetStrength = ptr.inside ? 1 : 0;
      ptr.strength += (targetStrength - ptr.strength) * 0.12;
      if (ptr.strength < 0.005 && !ptr.inside) {
        ptr.strength = 0;
      }

      let localX = -9999;
      let localY = -9999;
      if (ptr.strength > 0) {
        const rect = canvas.getBoundingClientRect();
        localX = ptr.clientX - rect.left;
        localY = ptr.clientY - rect.top;
      }

      const cols = Math.floor(width / effectiveGap) + 1;
      const rows = Math.floor(height / effectiveGap) + 1;
      const offsetX = (width - (cols - 1) * effectiveGap) * 0.5;
      const offsetY = (height - (rows - 1) * effectiveGap) * 0.5;

      const influenceRadius = 150;

      for (let r = 0; r < rows; r += 1) {
        const y = offsetY + r * effectiveGap;
        const normY = Math.min(1, Math.max(0, y / height));
        const falloff = (1 - normY) * (1 - normY);
        if (falloff <= 0.01) continue;

        for (let c = 0; c < cols; c += 1) {
          const x = offsetX + c * effectiveGap;
          const idx = r * cols + c;

          const wave1 = Math.sin(x * 0.015 + t * 0.95 + y * 0.007);
          const wave2 = Math.cos(y * 0.018 - t * 0.65 + x * 0.005);
          const wave = (wave1 + wave2) * 0.5; // [-1, 1]

          let prox = 0;
          if (ptr.strength > 0) {
            const dx = x - localX;
            const dy = y - localY;
            const distSq = dx * dx + dy * dy;
            if (distSq < influenceRadius * influenceRadius) {
              const dist = Math.sqrt(distSq);
              prox = Math.pow(1 - dist / influenceRadius, 1.5) * ptr.strength;
            }
          }

          const radius = 0.9 + (wave + 1) * 0.55 + prox * 1.4;
          const isDarkAccent = idx % 11 === 4;

          const baseAlpha = isDarkAccent
            ? 0.08 + (wave + 1) * 0.04
            : 0.14 + (wave + 1) * 0.07;
          const alpha = Math.min(0.65, (baseAlpha + prox * 0.34) * falloff);

          ctx.beginPath();
          ctx.arc(x, y, radius, 0, Math.PI * 2);
          ctx.fillStyle = isDarkAccent
            ? `rgba(15, 0, 3, ${alpha.toFixed(3)})`
            : `rgba(250, 15, 66, ${alpha.toFixed(3)})`;
          ctx.fill();
        }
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
