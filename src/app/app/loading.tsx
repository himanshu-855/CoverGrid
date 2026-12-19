import { Card, CardContent } from "@/components/ui/card";

export default function AppLoading() {
  return (
    <div className="space-y-4 p-2">
      <div className="h-7 w-48 rounded bg-muted" />
      <Card>
        <CardContent className="py-12 text-center text-sm text-muted-foreground">
          Loading CoverGrid data...
        </CardContent>
      </Card>
    </div>
  );
}
