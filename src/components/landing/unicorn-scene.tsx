"use client";

import { lazy, Suspense, useEffect, useRef, useState } from "react";
import type { UnicornStudioScene } from "unicornstudio-react";
import { DotField } from "./backgrounds/dot-field";
import { useMotionControl } from "./backgrounds/use-canvas-raf";

const LazyUnicorn = lazy(() => import("unicornstudio-react"));

const PROJECT_ID = process.env.NEXT_PUBLIC_UNICORN_PROJECT_ID?.trim() ?? "";

interface UnicornSceneWrapperProps {
  className?: string;
}

export function UnicornSceneWrapper({ className }: UnicornSceneWrapperProps) {
  const { paused } = useMotionControl();
  const [eligible, setEligible] = useState(false);
  const [failed, setFailed] = useState(false);
  const sceneRef = useRef<UnicornStudioScene | null>(null);

  useEffect(() => {
    if (!PROJECT_ID) return;

    const mqMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mqDesktop = window.matchMedia("(min-width: 768px)");

    const update = () => {
      setEligible(!mqMotion.matches && mqDesktop.matches);
    };
    update();

    mqMotion.addEventListener("change", update);
    mqDesktop.addEventListener("change", update);
    return () => {
      mqMotion.removeEventListener("change", update);
      mqDesktop.removeEventListener("change", update);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (sceneRef.current && typeof sceneRef.current.destroy === "function") {
        sceneRef.current.destroy();
        sceneRef.current = null;
      }
    };
  }, []);

  if (!PROJECT_ID || !eligible || failed) {
    return <DotField className={className} />;
  }

  return (
    <div
      aria-hidden="true"
      className={
        className ??
        "pointer-events-none absolute inset-0 h-full w-full overflow-hidden"
      }
    >
      <Suspense fallback={<DotField />}>
        <LazyUnicorn
          projectId={PROJECT_ID}
          width="100%"
          height="100%"
          scale={0.75}
          dpi={1}
          fps={30}
          lazyLoad
          paused={paused}
          sceneRef={sceneRef}
          onError={() => setFailed(true)}
          className="pointer-events-none h-full w-full"
        />
      </Suspense>
    </div>
  );
}
