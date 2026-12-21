"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { LogoMark } from "@/components/brand/logo-mark";
import { useLenisScroll } from "@/components/lenis-provider";
import { cn } from "@/lib/utils";

const GITHUB_URL = "https://github.com/himanshu-855/CoverGrid";
const GITHUB_DISPLAY = "github.com/himanshu-855/CoverGrid";
const README_URL = `${GITHUB_URL}#readme`;

const FOOTER_NAV = [
  { label: "How it works", href: "#how-it-works", anchorId: "how-it-works" },
  { label: "Features", href: "#features", anchorId: "features" },
  { label: "FAQ", href: "#faq", anchorId: "faq" },
  { label: "Open the app", href: "/app", anchorId: null },
] as const;

export function LandingFooter() {
  const footerRef = useRef<HTMLElement>(null);
  const [inView, setInView] = useState(true);
  const { scrollToId } = useLenisScroll();

  useEffect(() => {
    const node = footerRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        setInView(entries[0]?.isIntersecting ?? true);
      },
      { threshold: 0.01 }
    );
    io.observe(node);
    return () => io.disconnect();
  }, []);

  const playState = inView ? "running" : "paused";

  return (
    <footer ref={footerRef} className="px-3 pb-3 lg:px-6 lg:pb-6">
      <div className="relative flex min-h-[640px] flex-col justify-between overflow-hidden rounded-[28px] border border-[rgba(255,240,244,0.10)] bg-[#0b0204] text-[#fff0f4] lg:min-h-[720px]">
        {/* CSS-only drifting glows & vignette */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          {/* Indigo glow near centre */}
          <div
            className="animate-cg-glow-a absolute top-[22%] left-[28%] h-[420px] w-[520px] rounded-full blur-[60px]"
            style={{
              background:
                "radial-gradient(circle, rgba(60,50,170,0.35) 0%, transparent 70%)",
              animationPlayState: playState,
            }}
          />
          {/* Magenta glow lower right */}
          <div
            className="animate-cg-glow-b absolute right-[-6%] bottom-[-12%] h-[460px] w-[560px] rounded-full blur-[60px]"
            style={{
              background:
                "radial-gradient(circle, rgba(170,25,110,0.45) 0%, transparent 70%)",
              animationPlayState: playState,
            }}
          />
          {/* Red glow lower left */}
          <div
            className="animate-cg-glow-a absolute bottom-[-14%] left-[-6%] h-[440px] w-[520px] rounded-full blur-[60px]"
            style={{
              background:
                "radial-gradient(circle, rgba(250,15,66,0.40) 0%, transparent 70%)",
              animationPlayState: playState,
            }}
          />
          {/* Faint vignette */}
          <div
            className="absolute inset-0"
            style={{
              background:
                "radial-gradient(circle at 50% 45%, transparent 45%, rgba(11,2,4,0.65) 100%)",
            }}
          />
        </div>

        {/* Content Box */}
        <div
          className="relative z-10 flex flex-1 flex-col justify-between p-7 lg:p-16"
          style={{ containerType: "inline-size" }}
        >
          <div>
            {/* Top label */}
            <div className="inline-flex items-center gap-2">
              <LogoMark size={14} variant="inverse" />
              <span className="text-[13px] font-medium text-[rgba(255,240,244,0.85)]">
                Open source
              </span>
            </div>

            {/* Two-tone heading */}
            <h2 className="mt-6 text-[28px] font-medium leading-[1.15] tracking-[-0.02em] lg:text-[40px]">
              <span className="block max-w-[22ch] text-[#fff0f4]">
                Want to see every brand covered?
              </span>
              <span className="mt-1 block max-w-[22ch] text-[rgba(255,240,244,0.55)]">
                Generate a roster, read the gaps and fix changes in one click.
              </span>
            </h2>

            {/* Source link + Footer nav */}
            <div className="mt-12 flex flex-col justify-between gap-8 lg:mt-24 lg:flex-row lg:items-end">
              <div className="space-y-1.5">
                <p className="text-xs text-[rgba(255,240,244,0.55)]">
                  Source code at:
                </p>
                <a
                  href={GITHUB_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="group inline-flex min-h-[44px] items-center gap-1.5 rounded-[4px] text-base font-medium text-[#fff0f4] decoration-1 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fff0f4] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b0204] lg:min-h-0"
                >
                  <span>{GITHUB_DISPLAY}</span>
                  <ArrowUpRight
                    className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transition-none"
                    aria-hidden="true"
                  />
                </a>
              </div>

              <nav
                aria-label="Footer"
                className="flex flex-wrap items-center gap-x-7 gap-y-2"
              >
                {FOOTER_NAV.map((item) =>
                  item.anchorId ? (
                    <a
                      key={item.label}
                      href={item.href}
                      onClick={(e) => {
                        e.preventDefault();
                        scrollToId(item.anchorId);
                      }}
                      className="inline-flex min-h-[44px] items-center rounded-[4px] text-base text-[#fff0f4] decoration-1 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fff0f4] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b0204] lg:min-h-0"
                    >
                      {item.label}
                    </a>
                  ) : (
                    <Link
                      key={item.label}
                      href={item.href}
                      className="inline-flex min-h-[44px] items-center rounded-[4px] text-base text-[#fff0f4] decoration-1 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fff0f4] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b0204] lg:min-h-0"
                    >
                      {item.label}
                    </Link>
                  )
                )}
              </nav>
            </div>
          </div>

          <div className="mt-14 space-y-6 lg:mt-20">
            {/* Full-width flat wordmark */}
            <div
              aria-hidden="true"
              className="flex w-full items-center justify-between select-none leading-none"
              style={{ fontSize: "calc(100cqw / 6.1)" }}
            >
              <LogoMark
                variant="inverse"
                className="h-[0.78em] w-[0.78em] shrink-0"
              />
              <span
                className={cn(
                  "font-sans font-extrabold tracking-[-0.05em] text-[#fff0f4]"
                )}
              >
                CoverGrid
              </span>
            </div>

            {/* Bottom bar */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[rgba(255,240,244,0.10)] pt-5 text-xs text-[rgba(255,240,244,0.55)]">
              <div className="flex flex-wrap items-center gap-4">
                <span>&copy; 2026 CoverGrid. All rights reserved.</span>
                {/* PLACEHOLDER: Built by <name> — <a href="https://www.linkedin.com/in/...">LinkedIn</a> */}
              </div>
              <div className="flex items-center gap-5">
                <a
                  href={GITHUB_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-[4px] text-[rgba(255,240,244,0.55)] hover:text-[#fff0f4] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fff0f4] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b0204]"
                >
                  GitHub
                </a>
                <a
                  href={README_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-[4px] text-[rgba(255,240,244,0.55)] hover:text-[#fff0f4] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fff0f4] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b0204]"
                >
                  README
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
