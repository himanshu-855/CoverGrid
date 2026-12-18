import { Suspense } from "react";
import { AppSidebar } from "@/components/app-sidebar";

export const instant = false;

export default function AppLayout({ children }: LayoutProps<"/app">) {
  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <AppSidebar />
      <main className="flex-1 overflow-x-auto p-6">
        <Suspense
          fallback={
            <div className="text-sm text-muted-foreground">Loading...</div>
          }
        >
          {children}
        </Suspense>
      </main>
    </div>
  );
}
