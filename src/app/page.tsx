import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-8 text-center">
      <h1 className="text-3xl font-semibold tracking-tight">CoverGrid</h1>
      <p className="text-muted-foreground">
        Every brand covered, every day.
      </p>
      <Button nativeButton={false} render={<Link href="/app" />}>
        Open App
      </Button>
    </main>
  );
}
