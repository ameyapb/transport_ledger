import { Button } from "@/components/ui/button";

type DashboardEmptyStateProps = {
  onNewEntry: () => void;
  canCreateEntry: boolean;
};

export function DashboardEmptyState({ onNewEntry, canCreateEntry }: DashboardEmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 border border-border bg-card p-12 text-center">
      <p className="text-sm text-muted-foreground">No shipments yet.</p>
      {canCreateEntry && <Button onClick={onNewEntry}>+ New Entry</Button>}
    </div>
  );
}
