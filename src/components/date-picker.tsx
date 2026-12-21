"use client";

import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import {
  buildCalendarMonthGrid,
  formatMonthLabel,
  getUtcCurrentMonthStr,
  getUtcTodayStr,
  isDateOutOfRange,
  isValidDateStr,
  parseMonthStr,
  shiftMonthStr,
  WEEKDAY_HEADERS_MON_FIRST,
} from "@/lib/picker-utils";

interface DatePickerProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  min?: string;
  max?: string;
  className?: string;
  "aria-label"?: string;
}

const emptySubscribe = () => () => {};
const getEmptySnapshot = () => "";

export function DatePicker({
  id,
  value,
  onChange,
  placeholder = "YYYY-MM-DD",
  min,
  max,
  className,
  "aria-label": ariaLabel = "Select date",
}: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const todayStr = useSyncExternalStore(
    emptySubscribe,
    getUtcTodayStr,
    getEmptySnapshot
  );
  const triggerRef = useRef<HTMLButtonElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  const initialViewMonth = isValidDateStr(value)
    ? value.slice(0, 7)
    : "2026-12";
  const [viewMonth, setViewMonth] = useState<string>(initialViewMonth);

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      if (isValidDateStr(value)) {
        setViewMonth(value.slice(0, 7));
      } else {
        setViewMonth(getUtcCurrentMonthStr());
      }
    }
    setOpen(nextOpen);
  }

  const parsedView = parseMonthStr(viewMonth) ?? { year: 2026, month: 12 };
  const cells = useMemo(
    () => buildCalendarMonthGrid(parsedView.year, parsedView.month),
    [parsedView.year, parsedView.month]
  );

  function closeAndFocusTrigger() {
    setOpen(false);
    window.requestAnimationFrame(() => {
      triggerRef.current?.focus();
    });
  }

  function handleSelect(dateStr: string) {
    if (!isValidDateStr(dateStr)) return;
    if (isDateOutOfRange(dateStr, min, max)) return;
    onChange(dateStr);
    closeAndFocusTrigger();
  }

  function handleKeyDown(e: React.KeyboardEvent, dayNum: number) {
    let delta = 0;
    if (e.key === "ArrowRight") delta = 1;
    else if (e.key === "ArrowLeft") delta = -1;
    else if (e.key === "ArrowDown") delta = 7;
    else if (e.key === "ArrowUp") delta = -7;
    else if (e.key === "Escape") {
      e.preventDefault();
      closeAndFocusTrigger();
      return;
    }

    if (delta === 0) return;
    e.preventDefault();
    const targetDay = dayNum + delta;
    const btn = gridRef.current?.querySelector<HTMLButtonElement>(
      `[data-day-num="${targetDay}"]`
    );
    if (btn && !btn.disabled) {
      btn.focus();
    }
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger
        render={
          <Button
            ref={triggerRef}
            id={id}
            type="button"
            variant="outline"
            aria-label={ariaLabel}
            className={cn(
              "justify-start gap-2 rounded-[4px] border-border bg-card font-mono text-sm font-normal text-foreground shadow-none hover:bg-muted",
              !value && "text-muted-foreground",
              className
            )}
          >
            <Calendar className="h-4 w-4 shrink-0 text-muted-foreground" />
            <span className="truncate">{value || placeholder}</span>
          </Button>
        }
      />
      <PopoverContent
        align="start"
        data-lenis-prevent
        className="w-72 rounded-[4px] border border-border bg-card p-3 shadow-none"
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            closeAndFocusTrigger();
          }
        }}
      >
        {/* Month Header (changing view month never mutates value) */}
        <div className="flex items-center justify-between border-b border-border pb-2">
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label="Previous month"
            onClick={() => setViewMonth((m) => shiftMonthStr(m, -1))}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="text-sm font-bold tracking-tight">
            {formatMonthLabel(viewMonth)}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label="Next month"
            onClick={() => setViewMonth((m) => shiftMonthStr(m, 1))}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>

        {/* Weekday Headers (Monday first) */}
        <div className="grid grid-cols-7 gap-1 pt-1 text-center text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {WEEKDAY_HEADERS_MON_FIRST.map((wd) => (
            <div key={wd} className="py-1">
              {wd}
            </div>
          ))}
        </div>

        {/* Day Grid */}
        <div ref={gridRef} className="grid grid-cols-7 gap-1">
          {cells.map((cell, idx) => {
            if (!cell.date || cell.day === null) {
              return <div key={`blank-${idx}`} className="h-8" />;
            }

            const dateStr = cell.date;
            const isSelected = value === dateStr;
            const isToday = todayStr === dateStr;
            const disabled = isDateOutOfRange(dateStr, min, max);

            return (
              <button
                key={dateStr}
                type="button"
                data-day-num={cell.day}
                disabled={disabled}
                onClick={() => handleSelect(dateStr)}
                onKeyDown={(e) => handleKeyDown(e, cell.day!)}
                className={cn(
                  "flex h-8 w-full items-center justify-center rounded-[4px] border text-xs font-mono transition-colors focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-1 focus-visible:outline-none",
                  isSelected
                    ? "border-primary bg-primary font-semibold text-primary-foreground"
                    : isToday
                      ? "border-foreground/60 bg-card font-semibold text-foreground hover:bg-muted"
                      : "border-transparent bg-card text-foreground hover:border-border hover:bg-muted",
                  disabled &&
                    "cursor-not-allowed opacity-35 hover:border-transparent hover:bg-card"
                )}
              >
                {cell.day}
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
