# CoverGrid Design System

## Identity & Direction
- **Product**: CoverGrid — Smart Roster Management System (*"Every brand covered, every day."*)
- **Theme**: Light theme only. Bold, editorial, high-contrast operational UI: heavy tight-tracked headings, small uppercase wide-tracked labels, hard 1px borders, zero soft shadows, 4px corners, and tabular numbers.
- **Typography**: `Inter` via `next/font/google` (`--font-inter`), mapped to `--font-sans` and `--font-heading` with `ui-sans-serif, system-ui, -apple-system, sans-serif` fallback.

## Palette & Tokens (`src/app/globals.css`)
- **Text (`--text` / `--foreground`)**: `#0f0003`
- **Background (`--background`)**: `#fff0f4`
- **Surface (`--surface` / `--card` / `--popover`)**: `#ffffff`
- **Primary (`--primary`)**: `#fa0f42` (`--primary-foreground`: `#0f0003` for 5.11:1 contrast)
- **Primary Text Link**: `#b90830` (used strictly for red text links on light `#ffffff` / `#fff0f4` surfaces)
- **Secondary (`--secondary`)**: `#85fc83` (`--secondary-foreground`: `#0f0003`)
- **Accent (`--accent`)**: `#46fbce` (`--accent-foreground`: `#0f0003`)
- **Border (`--border`)**: `color-mix(in srgb, #0f0003 12%, #fff0f4)`
- **Input Border (`--input`)**: `rgba(15, 0, 3, 0.42)` (3.02:1 on white)
- **Muted Surface (`--muted`)**: `#f7e4ea`
- **Muted Text (`--muted-foreground`)**: `rgba(15, 0, 3, 0.62)`
- **Radius (`--radius`)**: `4px` (`--radius-sm: 2px`, `--radius-md: 4px`, `--radius-lg: 4px`, `--radius-xl: 6px`). *Exception:* the dark landing footer panel uses `border-radius: 28px` as the single deliberate exception to the `4px` radius rule.
- **Shadows**: None (`shadow-none`); hierarchy relies on surface contrast and hard `1px` borders.

## Semantic Status Colours
Kept strictly separate from `--primary` (`#fa0f42`):
- **Gap / Danger (`--status-gap` / `--destructive`)**: `#c1121f` (`--destructive-foreground`: `#ffffff`)
- **Tight / Warning (`--status-tight`)**: `#f59e0b` (amber dot/border with `#92400e` text on `#f59e0b/15` chip)
- **Covered (`--status-covered` / `--status-covered-text`)**: `#85fc83` fill with `#14532d` text
- **Work (`WORK`)**: `#ffffff` (`bg-card`) with `#0f0003` text
- **Weekly Off (`WEEKLY_OFF`)**: `#e5e7eb` fill with `#374151` text
- **Leave (`LEAVE`)**: `#dbeafe` fill with `#1e3a8a` text
- **Comp-off (`COMP_OFF`)**: `#46fbce` fill with `#0f0003` text
- **Holiday (`HOLIDAY`)**: `#ede9fe` fill with `#5b21b6` text

## Usage Rules
1. **`--primary` (`#fa0f42`) is strictly for buttons, links, and active navigation** — never for gap states or error indicators. Use `#fa0f42` as a fill with `#0f0003` text (`5.11:1`), and use `#b90830` for text-only red links on light surfaces.
2. **Never use `--secondary` (`#85fc83`) or `--accent` (`#46fbce`) as text colour on a light background**; use them only as fills with dark text (`#0f0003` or `#14532d`).
3. **All text pairings must meet at least `4.5:1` contrast** (`3:1` for large text 18px+ and non-text UI boundaries/focus indicators).
4. **No animations on roster grid cells**; card/tab transitions respect `prefers-reduced-motion`.
