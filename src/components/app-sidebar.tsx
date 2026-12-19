"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Building2,
  CalendarDays,
  CalendarOff,
  Grid3X3,
  LayoutDashboard,
  Menu,
  Network,
  PlaneTakeoff,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

const overviewItems: NavItem[] = [
  { label: "Dashboard", href: "/app", icon: LayoutDashboard },
  { label: "Roster", href: "/app/roster", icon: CalendarDays },
];

const teamItems: NavItem[] = [
  { label: "Employees", href: "/app/team/employees", icon: Users },
  { label: "Pods", href: "/app/team/pods", icon: Network },
];

const operationsItems: NavItem[] = [
  { label: "Brands & Processes", href: "/app/brands", icon: Building2 },
  { label: "Assignments", href: "/app/assignments", icon: Grid3X3 },
  { label: "Holidays", href: "/app/holidays", icon: CalendarOff },
  { label: "Leaves", href: "/app/leaves", icon: PlaneTakeoff },
];

function SidebarLink({
  item,
  pathname,
  onNavigate,
}: {
  item: NavItem;
  pathname: string;
  onNavigate?: () => void;
}) {
  const isActive =
    item.href === "/app"
      ? pathname === "/app"
      : pathname === item.href || pathname.startsWith(`${item.href}/`);
  const Icon = item.icon;

  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      className={cn(
        "flex min-h-10 items-center gap-2.5 rounded-[4px] border px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-1 lg:min-h-0",
        isActive
          ? "border-primary bg-primary text-primary-foreground"
          : "border-transparent text-muted-foreground hover:border-border hover:bg-background hover:text-foreground"
      )}
    >
      <Icon className="h-4 w-4 shrink-0" />
      <span>{item.label}</span>
    </Link>
  );
}

function SidebarNav({
  pathname,
  onNavigate,
}: {
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <nav className="flex-1 space-y-6 p-3" aria-label="Main navigation">
      <div className="space-y-1">
        <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          Overview
        </div>
        {overviewItems.map((item) => (
          <SidebarLink
            key={item.href}
            item={item}
            pathname={pathname}
            onNavigate={onNavigate}
          />
        ))}
      </div>

      <div className="space-y-1">
        <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          Team
        </div>
        {teamItems.map((item) => (
          <SidebarLink
            key={item.href}
            item={item}
            pathname={pathname}
            onNavigate={onNavigate}
          />
        ))}
      </div>

      <div className="space-y-1">
        <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          Operations
        </div>
        {operationsItems.map((item) => (
          <SidebarLink
            key={item.href}
            item={item}
            pathname={pathname}
            onNavigate={onNavigate}
          />
        ))}
      </div>
    </nav>
  );
}

export function AppSidebar() {
  const pathname = usePathname();

  return (
    <aside className="hidden w-64 shrink-0 flex-col border-r border-border bg-card lg:flex">
      <div className="border-b border-border px-4 py-5">
        <Link
          href="/app"
          className="block rounded-[4px] text-xl font-extrabold tracking-[-0.03em] text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-1"
        >
          CoverGrid
        </Link>
        <p className="mt-1 text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
          Every brand covered, every day.
        </p>
      </div>
      <SidebarNav pathname={pathname} />
    </aside>
  );
}

export function MobileNavBar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <header className="flex items-center justify-between border-b border-border bg-card px-4 py-3 lg:hidden">
      <div>
        <Link
          href="/app"
          className="block rounded-[4px] text-lg font-extrabold tracking-[-0.03em] text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-1"
        >
          CoverGrid
        </Link>
        <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
          Every brand covered, every day.
        </p>
      </div>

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
          side="left"
          data-lenis-prevent
          className="w-72 border-r border-border bg-card p-0 shadow-none"
        >
          <SheetHeader className="border-b border-border px-4 py-4">
            <SheetTitle className="text-left text-xl font-extrabold tracking-[-0.03em]">
              CoverGrid
            </SheetTitle>
            <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
              Every brand covered, every day.
            </p>
          </SheetHeader>
          <SidebarNav
            pathname={pathname}
            onNavigate={() => setOpen(false)}
          />
        </SheetContent>
      </Sheet>
    </header>
  );
}
