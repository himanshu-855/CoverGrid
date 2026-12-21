"use client";

import { Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMotionControl } from "./use-canvas-raf";

export function MotionToggle() {
  const { paused, togglePaused } = useMotionControl();

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      aria-pressed={paused}
      onClick={togglePaused}
      className="bg-card"
    >
      {paused ? (
        <>
          <Play className="mr-1.5 h-3.5 w-3.5" />
          Play motion
        </>
      ) : (
        <>
          <Pause className="mr-1.5 h-3.5 w-3.5" />
          Pause motion
        </>
      )}
    </Button>
  );
}
