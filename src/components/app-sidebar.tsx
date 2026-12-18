"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

interface NavItem {
  label: string;
  href: string;
}

const navItems: NavItem[] = [
  { label: "Dashboard", href: "/app" },
  { label: "Roster", href: "/app/roster" },
];

const teamItems: NavItem[] = [
  { label: "Employees", href: "/app/team/employees" },
  { label: "Pods", href: "/app/team/pods" },
];

const configItems: NavItem[] = [
  { label: "Brands & Processes", href: "/app/brands" },
  { label: "Assignments", href: "/app/assignments" },
  { label: "Holidays", href: "/app/holidays" },
  { label: "Leaves", href: "/app/leaves" },
];

function SidebarLink({ item, pathname }: { item: NavItem; pathname: string }) {
  const isActive =
    item.href === "/app"
      ? pathname === "/app"
      : pathname === item.href || pathname.startsWith(`${item.href}/`);

  return (
    <Link
      href={item.href}
      className={cn(
        "block rounded-md px-3 py-2 text-sm font-medium",
        isActive
          ? "bg-secondary text-secondary-foreground"
          : "text-muted-foreground hover:bg-muted hover:text-foreground"
      )}
    >
      {item.label}
    </Link>
  );
}

export function AppSidebar() {
  const pathname = usePathname();

  return (
    <aside className="flex w-60 shrink-0 flex-col border-r bg-background">
      <div className="border-b px-4 py-4">
        <Link href="/app" className="text-lg font-semibold tracking-tight">
          CoverGrid
        </Link>
      </div>
      <nav className="flex-1 space-y-6 p-3" aria-label="Main navigation">
        <div className="space-y-1">
          {navItems.map((item) => (
            <SidebarLink key={item.href} item={item} pathname={pathname} />
          ))}
        </div>

        <div className="space-y-1">
          <div className="px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Team
          </div>
          {teamItems.map((item) => (
            <SidebarLink key={item.href} item={item} pathname={pathname} />
          ))}
        </div>

        <div className="space-y-1">
          <div className="px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Operations
          </div>
          {configItems.map((item) => (
            <SidebarLink key={item.href} item={item} pathname={pathname} />
          ))}
        </div>
      </nav>
    </aside>
  );
}
