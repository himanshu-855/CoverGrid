import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

interface EmptyStateProps {
  icon: LucideIcon;
  message: string;
  action?: ReactNode;
}

export function EmptyState({ icon: Icon, message, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-[4px] border border-border bg-card px-6 py-12 text-center">
      <div className="flex h-10 w-10 items-center justify-center rounded-[4px] border border-border bg-background text-muted-foreground">
        <Icon className="h-5 w-5" />
      </div>
      <p className="text-sm text-muted-foreground">{message}</p>
      {action && <div>{action}</div>}
    </div>
  );
}
