"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FileText } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { PanelSectionCard } from "@/components/entries/panel-section-card";
import { DocumentsTable } from "./documents-table";
import { AddDocPartitionControl } from "./add-doc-partition-control";
import { ManageEntitiesDialog } from "./manage-entities-dialog";
import { DocumentStatusSummary } from "./document-status-summary";
import { computePartitionStatusCounts } from "@/lib/documents/partition-status-counts";
import { computeDocumentAlertCounts } from "@/lib/documents/document-alert-counts";
import { deleteDocPartition } from "@/lib/actions/delete-doc-partition";
import { DOC_MANAGE_PARTITIONS_BUTTON_LABEL, DOC_MANAGE_PARTITIONS_DIALOG_TITLE } from "@/lib/constants/documents";
import type { DocPartition } from "@/lib/supabase/queries/documents";
import { cn } from "@/lib/utils";

type DocumentsPageClientProps = {
  partitions: DocPartition[];
  warnDays: number;
  editable: boolean;
  isAdmin: boolean;
};

export function DocumentsPageClient({ partitions, warnDays, editable, isAdmin }: DocumentsPageClientProps) {
  const router = useRouter();
  const [activePartitionId, setActivePartitionId] = useState(partitions[0]?.id ?? "");
  const [isManagePartitionsDialogOpen, setIsManagePartitionsDialogOpen] = useState(false);

  function handlePartitionCreated(partitionId: string) {
    setActivePartitionId(partitionId);
    router.refresh();
  }

  function handlePartitionDeleted(deletedPartitionId: string) {
    const remainingPartitions = partitions.filter((partition) => partition.id !== deletedPartitionId);
    if (activePartitionId === deletedPartitionId) {
      setActivePartitionId(remainingPartitions[0]?.id ?? "");
    }
  }

  const documentAlertCounts = computeDocumentAlertCounts(partitions, warnDays);

  return (
    <Tabs
      value={activePartitionId}
      onValueChange={setActivePartitionId}
      orientation="vertical"
      className="flex-row items-start gap-4"
    >
      <div className="flex w-52 shrink-0 flex-col gap-2">
        <TabsList className="h-fit w-full flex-col items-stretch gap-px rounded-none border border-border bg-card p-0">
          <span className="px-4.5 pt-2.5 pb-2.5 font-mono text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
            Partitions
          </span>
          {partitions.map((partition) => {
            const partitionCounts = computePartitionStatusCounts(partition, warnDays);
            return (
              <TabsTrigger
                key={partition.id}
                value={partition.id}
                className={cn(
                  "h-auto flex-col items-stretch gap-1 rounded-none border-0 border-l-2 border-l-transparent px-4.5 py-2.5 text-[13px] font-medium text-muted-foreground shadow-none",
                  "data-[state=active]:border-l-primary data-[state=active]:bg-primary/9 data-[state=active]:font-semibold data-[state=active]:text-foreground data-[state=active]:shadow-none",
                  "dark:data-[state=active]:border-l-primary dark:data-[state=active]:bg-primary/9",
                )}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="truncate">{partition.name}</span>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span
                      aria-hidden="true"
                      className={cn(
                        "rounded-full bg-muted px-2 py-0.5 font-mono text-[11px] text-muted-foreground",
                        activePartitionId === partition.id && "bg-primary/15 text-primary",
                      )}
                    >
                      {partition.rows.length}
                    </span>
                  </div>
                </div>
                {(partitionCounts.expiredCount > 0 || partitionCounts.warningCount > 0) && (
                  <div className="flex w-full gap-2 font-mono text-[10.5px]">
                    {partitionCounts.expiredCount > 0 && (
                      <span className="text-destructive">{partitionCounts.expiredCount} expired</span>
                    )}
                    {partitionCounts.warningCount > 0 && (
                      <span className="text-warning">{partitionCounts.warningCount} warning</span>
                    )}
                  </div>
                )}
              </TabsTrigger>
            );
          })}
        </TabsList>
        {editable && <AddDocPartitionControl onCreated={handlePartitionCreated} />}
        {isAdmin && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setIsManagePartitionsDialogOpen(true)}
          >
            {DOC_MANAGE_PARTITIONS_BUTTON_LABEL}
          </Button>
        )}
      </div>
      {isAdmin && (
        <ManageEntitiesDialog
          open={isManagePartitionsDialogOpen}
          onOpenChange={setIsManagePartitionsDialogOpen}
          title={DOC_MANAGE_PARTITIONS_DIALOG_TITLE}
          entities={partitions.map((partition) => ({ id: partition.id, label: partition.name }))}
          entityNoun="partition"
          onDelete={(partitionId) => deleteDocPartition({ partitionId })}
          onDeleted={handlePartitionDeleted}
        />
      )}

      <div className="min-w-0 flex-1">
        <DocumentStatusSummary
          expiredCount={documentAlertCounts.expiredCount}
          warningCount={documentAlertCounts.warningCount}
          okCount={documentAlertCounts.okCount}
        />
        {partitions.map((partition) => (
          <TabsContent key={partition.id} value={partition.id} className="min-w-0">
            <PanelSectionCard icon={FileText} title={partition.name} meta={`${partition.rows.length} rows`}>
              <DocumentsTable partition={partition} warnDays={warnDays} editable={editable} isAdmin={isAdmin} />
            </PanelSectionCard>
          </TabsContent>
        ))}
      </div>
    </Tabs>
  );
}
