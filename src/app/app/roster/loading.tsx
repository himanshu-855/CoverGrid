import { Card, CardContent } from "@/components/ui/card";

export default function RosterLoading() {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="h-8 w-32 rounded bg-muted" />
        <div className="h-8 w-40 rounded bg-muted" />
      </div>
      <Card>
        <CardContent className="py-12 text-center text-sm text-muted-foreground">
          Loading roster and running validation...
        </CardContent>
      </Card>
    </div>
  );
}
