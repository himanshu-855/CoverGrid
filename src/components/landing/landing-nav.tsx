"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Menu } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { useLenisScroll } from "@/components/lenis-provider";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

const GITHUB_URL = "https://github.com/himanshu-855/CoverGrid";

const NAV_LINKS = [
  { label: "How it works", id: "how-it-works" },
  { label: "Features", id: "features" },
  { label: "FAQ", id: "faq" },
] as const;

export function LandingNav() {
  const [open, setOpen] = useState(false);
  const { scrollToId, subscribeScroll } = useLenisScroll();
  const headerRef = useRef<HTMLElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let pending = false;
    let latestScroll = 0;
    let latestProgress = 0;

    const apply = () => {
      pending = false;
      const header = headerRef.current;
      const bar = progressRef.current;
      if (header) {
        if (latestScroll > 24) {
          header.classList.add("border-b", "border-border", "bg-background");
          header.classList.remove("bg-background/85");
        } else {
          header.classList.remove("border-b", "border-border", "bg-background");
          header.classList.add("bg-background/85");
        }
      }
      if (bar) {
        bar.style.transform = `scaleX(${latestProgress.toFixed(4)})`;
      }
    };

    const unsub = subscribeScroll((sample) => {
      latestScroll = sample.scroll;
      latestProgress = sample.progress;
      if (!pending) {
        pending = true;
        window.requestAnimationFrame(apply);
      }
    });

    return () => {
      unsub();
    };
  }, [subscribeScroll]);

  function handleAnchor(e: React.MouseEvent<HTMLAnchorElement>, id: string) {
    e.preventDefault();
    setOpen(false);
    scrollToId(id);
  }

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-40 bg-background/85 transition-colors duration-200"
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="inline-flex rounded-[4px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-1"
        >
          <Logo size={26} />
        </Link>

        {/* Desktop nav */}
        <nav
          aria-label="Landing navigation"
          className="hidden items-center gap-6 lg:flex"
        >
          {NAV_LINKS.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              onClick={(e) => handleAnchor(e, item.id)}
              className="rounded-[4px] px-1 py-0.5 text-sm font-medium text-foreground hover:text-[#b90830] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-1"
            >
              {item.label}
            </a>
          ))}
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noreferrer"
            className="rounded-[4px] px-1 py-0.5 text-sm font-medium text-foreground hover:text-[#b90830] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-1"
          >
            GitHub
          </a>
          <Button nativeButton={false} render={<Link href="/app" />}>
            Open the app
          </Button>
        </nav>

        {/* Mobile / Tablet nav */}
        <div className="flex items-center gap-2 lg:hidden">
          <Button
            size="sm"
            nativeButton={false}
            render={<Link href="/app" />}
          >
            Open the app
          </Button>
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger
              render={
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="Open navigation menu"
                >
                  <Menu className="h-5 w-5" />
                </Button>
              }
            />
            <SheetContent
              side="right"
              data-lenis-prevent
              className="w-72 border-l border-border bg-card p-0 shadow-none"
            >
              <SheetHeader className="border-b border-border px-4 py-4">
                <SheetTitle className="text-left">
                  <Logo size={24} />
                </SheetTitle>
              </SheetHeader>
              <nav
                aria-label="Mobile navigation"
                className="flex flex-col gap-1 p-4"
              >
                {NAV_LINKS.map((item) => (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    onClick={(e) => handleAnchor(e, item.id)}
                    className="flex min-h-10 items-center rounded-[4px] px-3 py-2 text-sm font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-1"
                  >
                    {item.label}
                  </a>
                ))}
                <a
                  href={GITHUB_URL}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => setOpen(false)}
                  className="flex min-h-10 items-center rounded-[4px] px-3 py-2 text-sm font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-1"
                >
                  GitHub
                </a>
                <div className="pt-3">
                  <Button
                    className="w-full"
                    nativeButton={false}
                    render={<Link href="/app" onClick={() => setOpen(false)} />}
                  >
                    Open the app
                  </Button>
                </div>
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-0 bottom-0 left-0 h-[2px] overflow-hidden"
      >
        <div
          ref={progressRef}
          className="h-full w-full origin-left bg-primary"
          style={{ transform: "scaleX(0)" }}
        />
      </div>
    </header>
  );
}
