"use client";

import type { ReactNode } from "react";
import { useLenisScroll } from "@/components/lenis-provider";
import { Button } from "@/components/ui/button";

export function ScrollToButton({
  targetId,
  children,
}: {
  targetId: string;
  children: ReactNode;
}) {
  const { scrollToId } = useLenisScroll();

  return (
    <Button
      type="button"
      variant="outline"
      size="lg"
      onClick={() => scrollToId(targetId)}
    >
      {children}
    </Button>
  );
}
