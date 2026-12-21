"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { Calendar, ChevronLeft, ChevronRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import {
  formatMonthLabel,
  getUtcCurrentMonthStr,
  isMonthOutOfRange,
  MONTH_NAMES_SHORT,
  parseMonthStr,
  toMonthStr,
} from "@/lib/picker-utils";

interface MonthPickerProps {
  value: string;
  onChange: (value: string) => void;
  allowClear?: boolean;
  placeholder?: string;
  min?: string;
  max?: string;
  className?: string;
  "aria-label"?: string;
}

const emptySubscribe = () => () => {};
const getEmptySnapshot = () => "";

export function MonthPicker({
  value,
  onChange,
  allowClear = false,
  placeholder = "All months",
  min,
  max,
  className,
  "aria-label": ariaLabel = "Select month",
}: MonthPickerProps) {
  const [open, setOpen] = useState(false);
  const currentMonthStr = useSyncExternalStore(
    emptySubscribe,
    getUtcCurrentMonthStr,
    getEmptySnapshot
  );
  const triggerRef = useRef<HTMLButtonElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  const parsedValue = parseMonthStr(value);
  const [viewYear, setViewYear] = useState<number>(
    parsedValue?.year ?? 2026
  );

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      const parsed = parseMonthStr(value) ?? parseMonthStr(currentMonthStr);
      if (parsed) setViewYear(parsed.year);
    }
    setOpen(nextOpen);
  }

  function closeAndFocusTrigger() {
    setOpen(false);
    window.requestAnimationFrame(() => {
      triggerRef.current?.focus();
    });
  }

  function handleSelect(monthIndex1Based: number) {
    if (isMonthOutOfRange(viewYear, monthIndex1Based, min, max)) return;
    onChange(toMonthStr(viewYear, monthIndex1Based));
    closeAndFocusTrigger();
  }

  function handleClear() {
    onChange("");
    closeAndFocusTrigger();
  }

  function handleKeyDown(e: React.KeyboardEvent, monthIndex0Based: number) {
    let nextIdx: number | null = null;
    if (e.key === "ArrowRight") nextIdx = monthIndex0Based + 1;
    else if (e.key === "ArrowLeft") nextIdx = monthIndex0Based - 1;
    else if (e.key === "ArrowDown") nextIdx = monthIndex0Based + 3;
    else if (e.key === "ArrowUp") nextIdx = monthIndex0Based - 3;
    else if (e.key === "Escape") {
      e.preventDefault();
      closeAndFocusTrigger();
      return;
    }

    if (nextIdx === null) return;
    e.preventDefault();
    if (nextIdx < 0 || nextIdx > 11) return;
    const btn = gridRef.current?.querySelector<HTMLButtonElement>(
      `[data-month-idx="${nextIdx}"]`
    );
    if (btn && !btn.disabled) {
      btn.focus();
    }
  }

  const label = value ? formatMonthLabel(value) : placeholder;

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger
        render={
          <Button
            ref={triggerRef}
            type="button"
            variant="outline"
            aria-label={ariaLabel}
            className={cn(
              "justify-start gap-2 rounded-[4px] border-border bg-card font-medium text-foreground shadow-none hover:bg-muted",
              !value && "text-muted-foreground",
              className
            )}
          >
            <Calendar className="h-4 w-4 shrink-0 text-muted-foreground" />
            <span className="truncate">{label}</span>
          </Button>
        }
      />
      <PopoverContent
        align="start"
        data-lenis-prevent
        className="w-64 rounded-[4px] border border-border bg-card p-3 shadow-none"
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            closeAndFocusTrigger();
          }
        }}
      >
        {/* Year Header */}
        <div className="flex items-center justify-between border-b border-border pb-2">
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label="Previous year"
            onClick={() => setViewYear((y) => y - 1)}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="text-sm font-bold tracking-tight">{viewYear}</span>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label="Next year"
            onClick={() => setViewYear((y) => y + 1)}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>

        {/* 4x3 Month Grid */}
        <div ref={gridRef} className="grid grid-cols-3 gap-1.5 pt-1">
          {MONTH_NAMES_SHORT.map((shortName, idx) => {
            const monthNum = idx + 1;
            const candidate = toMonthStr(viewYear, monthNum);
            const isSelected = value === candidate;
            const isCurrent = currentMonthStr === candidate;
            const disabled = isMonthOutOfRange(viewYear, monthNum, min, max);

            return (
              <button
                key={shortName}
                type="button"
                data-month-idx={idx}
                disabled={disabled}
                onClick={() => handleSelect(monthNum)}
                onKeyDown={(e) => handleKeyDown(e, idx)}
                className={cn(
                  "rounded-[4px] border px-2 py-1.5 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-1 focus-visible:outline-none",
                  isSelected
                    ? "border-primary bg-primary text-primary-foreground"
                    : isCurrent
                      ? "border-foreground/50 bg-card text-foreground hover:bg-muted"
                      : "border-transparent bg-card text-foreground hover:border-border hover:bg-muted",
                  disabled &&
                    "cursor-not-allowed opacity-35 hover:border-transparent hover:bg-card"
                )}
              >
                {shortName}
              </button>
            );
          })}
        </div>

        {allowClear && value && (
          <div className="border-t border-border pt-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 w-full justify-center gap-1 text-xs"
              onClick={handleClear}
            >
              <X className="h-3.5 w-3.5" />
              Clear
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
