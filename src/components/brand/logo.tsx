import { LogoMark, type LogoVariant } from "./logo-mark";
import { cn } from "@/lib/utils";

interface LogoProps {
  size?: number;
  variant?: LogoVariant;
  className?: string;
}

export function Logo({ size = 28, variant = "color", className }: LogoProps) {
  const textColor =
    variant === "inverse" ? "text-[#fff0f4]" : "text-[#0f0003]";
  const textSize =
    size >= 36 ? "text-2xl" : size >= 28 ? "text-xl" : "text-lg";

  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark size={size} variant={variant} />
      <span
        className={cn(
          "font-sans font-extrabold tracking-[-0.03em] leading-none",
          textSize,
          textColor
        )}
      >
        CoverGrid
      </span>
    </span>
  );
}
