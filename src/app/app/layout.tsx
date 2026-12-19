import { Suspense } from "react";
import { AppSidebar, MobileNavBar } from "@/components/app-sidebar";
import { LenisProvider } from "@/components/lenis-provider";

export const instant = false;

export default function AppLayout({ children }: LayoutProps<"/app">) {
  return (
    <LenisProvider>
      <div className="flex min-h-screen flex-col bg-background text-foreground lg:flex-row">
        <MobileNavBar />
        <AppSidebar />
        <main className="min-w-0 flex-1 overflow-x-clip px-4 py-5 md:px-6 lg:px-8 lg:py-6">
          <div className="mx-auto max-w-[1440px]">
            <Suspense
              fallback={
                <div className="text-sm text-muted-foreground">Loading...</div>
              }
            >
              {children}
            </Suspense>
          </div>
        </main>
      </div>
    </LenisProvider>
  );
}
